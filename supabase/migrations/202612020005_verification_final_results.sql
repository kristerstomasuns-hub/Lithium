begin;
create or replace function public.claim_verification_challenge(p_challenge_hash text,p_linked_discord text,p_status text,p_evidence jsonb,p_job_id text) returns public.verification_jobs language plpgsql security definer set search_path=public as $$
declare ch public.verification_challenges;job public.verification_jobs;pol public.verification_policy;account uuid;ip text;conflict boolean;network_conflict boolean;account_conflict boolean;reasons jsonb:='[]'::jsonb;outcome text:=p_status;ev jsonb:=p_evidence-'_device_hmac'-'_ip_hmac';flag text;binding text;
begin
 if p_status not in ('approved','review','blocked') or p_job_id !~ '^[-a-zA-Z0-9_]{16,80}$' then raise exception 'invalid decision';end if;
 select * into ch from verification_challenges where challenge_hash=p_challenge_hash and status='active' and expires_at>now() for update;
 if ch.id is null then return null;end if;
 if ch.discord_id is distinct from p_linked_discord then raise exception 'identity mismatch';end if;
 select * into pol from verification_policy where guild_id=ch.guild_id for share;
 if pol.policy_hash is distinct from ch.policy_hash or pol.policy->>'enabled' is distinct from 'true' or pol.policy->>'role' is distinct from ch.role_id then raise exception 'policy changed';end if;
 account:=(p_evidence->>'account_id')::uuid;
 select discord_id into binding from public.find_discord_user_by_id(account);
 if binding is distinct from p_linked_discord or p_evidence->>'linked_discord_id' is distinct from p_linked_discord or p_evidence->'linked_account_verified' is distinct from 'true'::jsonb or p_evidence->'single_use_claimed' is distinct from 'true'::jsonb then raise exception 'unverified identity';end if;
 if pol.policy->>'minAccountAge'='true' and now()-to_timestamp(((floor(p_linked_discord::numeric/4194304)::bigint)+1420070400000)/1000.0)<interval '7 days' then if outcome<>'blocked' then outcome:='review';end if;reasons:=reasons||jsonb_build_array('account_too_new');end if;
 foreach flag in array array['Vpn','Proxy','Tor','Hosting'] loop
  if pol.policy->>('anti'||flag)='true' and p_evidence->lower(flag) is distinct from 'false'::jsonb then outcome:='blocked';reasons:=reasons||jsonb_build_array(lower(flag));end if;
 end loop;
 if pol.policy->>'antiAlt'='true' then
  ip:=p_evidence->>'_ip_hmac';
  if ip is null or ip !~ '^[a-f0-9]{64}$' then raise exception 'trusted network proof missing';end if;
  -- Network first serializes cleared-cookie and concurrent attempts from the same connection.
  perform pg_advisory_xact_lock(hashtextextended('verification-network:'||ip,0));
  perform pg_advisory_xact_lock(hashtextextended('verification-account:'||account::text,0));
  perform pg_advisory_xact_lock(hashtextextended('verification-discord:'||p_linked_discord,0));
  select exists(select 1 from verification_assoc where assoc_type='ip' and assoc_hmac=ip and (account_id<>account or discord_id is not null and discord_id<>p_linked_discord) and seen_at>now()-interval '30 days') into network_conflict;
  select exists(select 1 from verification_bindings where (account_id=account and discord_id<>p_linked_discord or discord_id=p_linked_discord and account_id<>account) and seen_at>now()-interval '30 days') into account_conflict;
  ev:=ev||jsonb_build_object('device_conflict',false,'network_conflict',network_conflict,'account_conflict',account_conflict,'network_observed',true,'cookie_used',false);
  if network_conflict then reasons:=reasons||jsonb_build_array('network_reused');end if;
  if account_conflict then reasons:=reasons||jsonb_build_array('account_relinked');end if;
  if (network_conflict or account_conflict) and outcome='approved' then outcome:='review';end if;
  insert into verification_assoc(assoc_type,assoc_hmac,account_id,discord_id) values('ip',ip,account,p_linked_discord) on conflict(assoc_type,assoc_hmac,account_id) do update set seen_at=now(),discord_id=excluded.discord_id;
  insert into verification_bindings(account_id,discord_id) values(account,p_linked_discord) on conflict(account_id,discord_id) do update set seen_at=now();
 end if;
 if outcome='review' then outcome:='blocked';end if;
 ev:=ev||jsonb_build_object('reasons',reasons);
 update verification_challenges set status='claimed',claimed_at=now() where id=ch.id;
 insert into verification_jobs(id,challenge_id,guild_id,discord_id,role_id,policy_hash,status,evidence,created_at,expires_at)
 values(p_job_id,ch.id,ch.guild_id,ch.discord_id,ch.role_id,ch.policy_hash,outcome,ev,now(),least(ch.expires_at,now()+interval '10 minutes')) returning * into job;
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('decision',ch.guild_id,p_linked_discord,outcome,jsonb_build_object('reasons',reasons,'network_checked',p_evidence->'network_checked','vpn',p_evidence->'vpn','proxy',p_evidence->'proxy','tor',p_evidence->'tor','hosting',p_evidence->'hosting'));
 return job;
end;$$;

commit;
