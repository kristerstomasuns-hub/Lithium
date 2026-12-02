begin;
alter table public.verification_assoc add column if not exists discord_id text;
alter table public.verification_audit add column if not exists notified_at timestamptz;
create table if not exists public.verification_bindings(account_id uuid not null,discord_id text not null,seen_at timestamptz not null default now(),primary key(account_id,discord_id));
alter table public.verification_bindings enable row level security;
revoke all on public.verification_bindings from public,anon,authenticated;
grant select,insert,update,delete on public.verification_bindings to service_role;
insert into public.verification_bindings(account_id,discord_id,seen_at) select (evidence->>'account_id')::uuid,discord_id,max(created_at) from public.verification_jobs where evidence->>'account_id' ~ '^[a-f0-9-]{36}$' group by evidence->>'account_id',discord_id on conflict(account_id,discord_id) do update set seen_at=greatest(verification_bindings.seen_at,excluded.seen_at);
create or replace function public.start_verification_challenge(p_guild text,p_discord text,p_role text,p_hash text,p_policy_hash text,p_expires timestamptz) returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; pol public.verification_policy;
begin
 if p_hash !~ '^[a-f0-9]{64}$' or p_policy_hash !~ '^[a-f0-9]{64}$' or p_discord !~ '^\d{17,20}$' or p_role !~ '^\d{17,20}$' then raise exception 'invalid challenge';end if;
 if p_expires<=now() or p_expires>now()+interval '10 minutes' then raise exception 'invalid expiry';end if;
 perform pg_advisory_xact_lock(hashtextextended('verification-start:'||p_guild||':'||p_discord,0));
 select * into pol from verification_policy where guild_id=p_guild for share;
 if pol.policy_hash is distinct from p_policy_hash or pol.policy->>'enabled' is distinct from 'true' or pol.policy->>'role' is distinct from p_role then raise exception 'policy changed';end if;
 if exists(select 1 from verification_challenges where guild_id=p_guild and discord_id=p_discord and created_at>now()-interval '25 seconds') then raise exception 'rate limited';end if;
 update verification_challenges set status='expired' where guild_id=p_guild and discord_id=p_discord and status='active';
 insert into verification_challenges(guild_id,discord_id,role_id,challenge_hash,policy_hash,expires_at) values(p_guild,p_discord,p_role,p_hash,p_policy_hash,p_expires) returning id into v_id;
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('start',p_guild,p_discord,'started',jsonb_build_object('reasons',jsonb_build_array('link_created')));
 return v_id;
end;$$;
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
 ev:=ev||jsonb_build_object('reasons',reasons);
 update verification_challenges set status='claimed',claimed_at=now() where id=ch.id;
 insert into verification_jobs(id,challenge_id,guild_id,discord_id,role_id,policy_hash,status,evidence,created_at,expires_at)
 values(p_job_id,ch.id,ch.guild_id,ch.discord_id,ch.role_id,ch.policy_hash,outcome,ev,now(),least(ch.expires_at,now()+interval '10 minutes')) returning * into job;
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('decision',ch.guild_id,p_linked_discord,outcome,jsonb_build_object('reasons',reasons,'network_checked',p_evidence->'network_checked','vpn',p_evidence->'vpn','proxy',p_evidence->'proxy','tor',p_evidence->'tor','hosting',p_evidence->'hosting'));
 return job;
end;$$;

revoke all on function public.claim_verification_challenge(text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.claim_verification_challenge(text,text,text,jsonb,text) to service_role;
create or replace function public.audit_verification_role_granted() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.acknowledged_at is null and new.acknowledged_at is not null and new.status='approved' then
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('role_granted',new.guild_id,new.discord_id,'verified',jsonb_build_object('reasons',jsonb_build_array('role_assigned')));
 end if;return new;
end;$$;
revoke all on function public.audit_verification_role_granted() from public,anon,authenticated;
drop trigger if exists verification_role_granted_audit on public.verification_jobs;
create trigger verification_role_granted_audit after update of acknowledged_at on public.verification_jobs for each row execute function public.audit_verification_role_granted();
create or replace function public.verification_cleanup() returns void language sql security definer set search_path=public as $$
 update verification_challenges set status='expired' where status='active' and expires_at<=now();
 delete from verification_challenges where created_at<now()-interval '1 day';
 delete from verification_jobs where created_at<now()-interval '1 day';
 delete from verification_assoc where seen_at<now()-interval '30 days';
 delete from verification_bindings where seen_at<now()-interval '30 days';
 delete from verification_audit where created_at<now()-interval '30 days';
$$;
revoke all on function public.verification_cleanup() from public,anon,authenticated;
grant execute on function public.verification_cleanup() to service_role;
delete from public.verification_bindings where seen_at<now()-interval '30 days';
commit;
