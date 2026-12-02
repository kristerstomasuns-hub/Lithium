begin;
alter table public.verification_challenges add column if not exists attempts integer not null default 0;
alter table public.verification_challenges add column if not exists last_attempt_at timestamptz;
create table if not exists public.verification_network_quota(day date primary key, calls integer not null default 0 check(calls between 0 and 1000));
alter table public.verification_network_quota enable row level security;
revoke all on public.verification_network_quota from public,anon,authenticated;
grant all on public.verification_network_quota to service_role;
create or replace function public.reserve_verification_network_call() returns boolean language plpgsql security definer set search_path=public as $$
declare d date:=(now() at time zone 'UTC')::date; n integer;
begin
 insert into verification_network_quota(day,calls) values(d,0) on conflict do nothing;
 update verification_network_quota set calls=calls+1 where day=d and calls<1000 returning calls into n;
 return n is not null;
end;$$;
create or replace function public.reserve_verification_attempt(p_challenge text,p_discord text) returns boolean language plpgsql security definer set search_path=public as $$
declare n integer;
begin
 update verification_challenges set attempts=attempts+1,last_attempt_at=now()
 where challenge_hash=p_challenge and discord_id=p_discord and status='active' and expires_at>now() and attempts<10
 and (last_attempt_at is null or last_attempt_at<now()-interval '5 seconds') returning attempts into n;
 return n is not null;
end;$$;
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
 return v_id;
end;$$;
create or replace function public.claim_verification_challenge(p_challenge_hash text,p_linked_discord text,p_status text,p_evidence jsonb,p_job_id text) returns public.verification_jobs language plpgsql security definer set search_path=public as $$
declare ch public.verification_challenges;job public.verification_jobs;pol public.verification_policy;account uuid;dev text;ip text;conflict boolean;outcome text:=p_status;ev jsonb:=p_evidence-'_device_hmac'-'_ip_hmac';flag text;binding text;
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
 if pol.policy->>'minAccountAge'='true' and now()-to_timestamp(((floor(p_linked_discord::numeric/4194304)::bigint)+1420070400000)/1000.0)<interval '7 days' then outcome:='review';end if;
 foreach flag in array array['Vpn','Proxy','Tor','Hosting'] loop
  if pol.policy->>('anti'||flag)='true' and p_evidence->lower(flag) is distinct from 'false'::jsonb then outcome:='blocked';end if;
 end loop;
 if pol.policy->>'antiAlt'='true' then
  dev:=p_evidence->>'_device_hmac';ip:=p_evidence->>'_ip_hmac';
  if dev is null or dev !~ '^[a-f0-9]{64}$' or ip is not null and ip !~ '^[a-f0-9]{64}$' then raise exception 'device proof missing';end if;
  perform pg_advisory_xact_lock(hashtextextended('verification-device:'||dev,0));
  select exists(select 1 from verification_assoc where assoc_type='device' and assoc_hmac=dev and account_id<>account and seen_at>now()-interval '30 days') into conflict;
  ev:=jsonb_set(jsonb_set(ev,'{device_conflict}',to_jsonb(conflict)),'{account_conflict}','false'::jsonb);
  if conflict and outcome='approved' then outcome:='review';end if;
  if outcome<>'blocked' then
   insert into verification_assoc(assoc_type,assoc_hmac,account_id) values('device',dev,account) on conflict(assoc_type,assoc_hmac,account_id) do update set seen_at=now();
   if ip is not null then insert into verification_assoc(assoc_type,assoc_hmac,account_id) values('ip',ip,account) on conflict(assoc_type,assoc_hmac,account_id) do update set seen_at=now();end if;
  end if;
 end if;
 update verification_challenges set status='claimed',claimed_at=now() where id=ch.id;
 insert into verification_jobs(id,challenge_id,guild_id,discord_id,role_id,policy_hash,status,evidence,created_at,expires_at)
 values(p_job_id,ch.id,ch.guild_id,ch.discord_id,ch.role_id,ch.policy_hash,outcome,ev,now(),least(ch.expires_at,now()+interval '10 minutes')) returning * into job;
 return job;
end;$$;
revoke all on function public.reserve_verification_network_call(),public.reserve_verification_attempt(text,text) from public,anon,authenticated;
grant execute on function public.reserve_verification_network_call(),public.reserve_verification_attempt(text,text) to service_role;
commit;