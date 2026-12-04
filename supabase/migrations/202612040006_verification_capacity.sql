begin;
create table public.verification_verified_members(guild_id text not null,discord_id text not null,role_id text not null,network_hmac text not null,ip_encrypted text,verified_at timestamptz not null default now(),primary key(guild_id,discord_id));
create index verification_verified_network on public.verification_verified_members(guild_id,network_hmac);
create table public.verification_attempt_budget(scope text not null,subject text not null,day date not null,calls integer not null default 0,primary key(scope,subject,day));
create table public.verification_request_budget(account_id uuid primary key,window_at timestamptz not null,calls integer not null);
alter table public.verification_jobs add column network_hmac text;
alter table public.verification_jobs add column ip_encrypted text;
alter table public.verification_challenges add column network_hmac text;
alter table public.verification_challenges add column attempt_account uuid;
alter table public.verification_verified_members enable row level security;
alter table public.verification_attempt_budget enable row level security;
alter table public.verification_request_budget enable row level security;
revoke all on public.verification_verified_members,public.verification_attempt_budget,public.verification_request_budget from public,anon,authenticated;
grant select,insert,update,delete on public.verification_verified_members,public.verification_attempt_budget,public.verification_request_budget to service_role;
create or replace function public.verification_request_allowed(p_account uuid) returns boolean language plpgsql security definer set search_path=public as $$
declare n integer;
begin
 insert into verification_request_budget values(p_account,now(),1) on conflict(account_id) do update set window_at=case when verification_request_budget.window_at<now()-interval '1 minute' then now() else verification_request_budget.window_at end,calls=case when verification_request_budget.window_at<now()-interval '1 minute' then 1 else verification_request_budget.calls+1 end returning calls into n;
 return n<=60;
end;$$;
create or replace function public.verification_fail_challenge(p_hash text,p_discord text,p_reason text) returns boolean language plpgsql security definer set search_path=public as $$
declare ch public.verification_challenges;
begin
 update verification_challenges set status='expired' where challenge_hash=p_hash and discord_id=p_discord and status='active' returning * into ch;
 if ch.id is null then return false;end if;
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('decision',ch.guild_id,ch.discord_id,'failed',jsonb_build_object('reasons',jsonb_build_array(p_reason)));
 return true;
end;$$;
create or replace function public.reserve_verification_completion(p_hash text,p_discord text,p_account uuid,p_network text) returns text language plpgsql security definer set search_path=public as $$
declare ch public.verification_challenges;d date:=(now() at time zone 'UTC')::date;n integer;a integer;
begin
 if p_network !~ '^[a-f0-9]{64}$' then return 'unavailable';end if;
 select * into ch from verification_challenges where challenge_hash=p_hash and discord_id=p_discord and status='active' and expires_at>now() for update;
 if ch.id is null then return 'expired';end if;
 if ch.attempts>0 then return 'in_progress';end if;
 perform pg_advisory_xact_lock(hashtextextended('verification-budget-network:'||p_network,0));
 perform pg_advisory_xact_lock(hashtextextended('verification-budget-account:'||p_account::text,0));
 if exists(select 1 from verification_verified_members where guild_id=ch.guild_id and discord_id=p_discord) then perform verification_fail_challenge(p_hash,p_discord,'already_verified');return 'already_verified';end if;
 insert into verification_attempt_budget values('network',p_network,d,0) on conflict do nothing;
 insert into verification_attempt_budget values('account',p_account::text,d,0) on conflict do nothing;
 select calls into n from verification_attempt_budget where scope='network' and subject=p_network and day=d;
 select calls into a from verification_attempt_budget where scope='account' and subject=p_account::text and day=d;
 if n>=5 or a>=5 then perform verification_fail_challenge(p_hash,p_discord,'daily_limit');return 'daily_limit';end if;
 update verification_attempt_budget set calls=calls+1 where day=d and (scope='network' and subject=p_network or scope='account' and subject=p_account::text);
 update verification_challenges set attempts=1,last_attempt_at=now(),network_hmac=p_network,attempt_account=p_account where id=ch.id;
 return 'reserved';
end;$$;
create or replace function public.claim_verification_challenge(p_challenge_hash text,p_linked_discord text,p_status text,p_evidence jsonb,p_job_id text) returns public.verification_jobs language plpgsql security definer set search_path=public as $$
declare ch public.verification_challenges;job public.verification_jobs;pol public.verification_policy;account uuid;binding text;outcome text:=p_status;reasons jsonb:='[]';ev jsonb:=p_evidence-'_ip_hmac'-'_device_hmac'-'_ip_encrypted';flag text;used integer;
begin
 if p_status not in ('approved','review','blocked') or p_job_id !~ '^[-a-zA-Z0-9_]{16,80}$' then raise exception 'invalid decision';end if;
 select * into ch from verification_challenges where challenge_hash=p_challenge_hash and status='active' and expires_at>now() for update;
 if ch.id is null then return null;end if;
 select * into pol from verification_policy where guild_id=ch.guild_id for share;
 if pol.policy_hash is distinct from ch.policy_hash or pol.policy->>'enabled' is distinct from 'true' or pol.policy->>'role' is distinct from ch.role_id then raise exception 'policy changed';end if;
 account:=(p_evidence->>'account_id')::uuid;
 select discord_id into binding from public.find_discord_user_by_id(account);
 if ch.discord_id is distinct from p_linked_discord or binding is distinct from p_linked_discord or p_evidence->>'linked_discord_id' is distinct from p_linked_discord or p_evidence->'linked_account_verified' is distinct from 'true'::jsonb or p_evidence->'single_use_claimed' is distinct from 'true'::jsonb then raise exception 'unverified identity';end if;
 if ch.attempts<>1 or ch.attempt_account is distinct from account or ch.network_hmac is null or ch.network_hmac is distinct from p_evidence->>'_ip_hmac' then raise exception 'attempt not reserved';end if;
 perform pg_advisory_xact_lock(hashtextextended('verification-capacity:'||ch.guild_id||':'||ch.network_hmac,0));
 perform pg_advisory_xact_lock(hashtextextended('verification-member:'||ch.guild_id||':'||p_linked_discord,0));
 if exists(select 1 from verification_jobs where guild_id=ch.guild_id and discord_id=p_linked_discord and status='approved' and acknowledged_at is null and expires_at>now()) then outcome:='blocked';reasons:=reasons||jsonb_build_array('already_pending');end if;
 if exists(select 1 from verification_verified_members where guild_id=ch.guild_id and discord_id=p_linked_discord) then outcome:='blocked';reasons:=reasons||jsonb_build_array('already_verified');end if;
 if pol.policy->>'minAccountAge'='true' and now()-to_timestamp(((floor(p_linked_discord::numeric/4194304)::bigint)+1420070400000)/1000.0)<interval '7 days' then outcome:='blocked';reasons:=reasons||jsonb_build_array('account_too_new');end if;
 foreach flag in array array['Vpn','Proxy','Tor','Hosting'] loop
 if pol.policy->>('anti'||flag)='true' and p_evidence->lower(flag) is distinct from 'false'::jsonb then outcome:='blocked';reasons:=reasons||jsonb_build_array(lower(flag));end if;
 end loop;
 select count(*) into used from (select discord_id from verification_verified_members where guild_id=ch.guild_id and network_hmac=ch.network_hmac union select discord_id from verification_jobs where guild_id=ch.guild_id and network_hmac=ch.network_hmac and status='approved' and acknowledged_at is null and expires_at>now()) identities;
 if used>=3 then outcome:='blocked';reasons:=reasons||jsonb_build_array('network_capacity');end if;
 if outcome='review' then outcome:='blocked';end if;
 ev:=ev||jsonb_build_object('reasons',reasons,'network_observed',true,'network_capacity_checked',true,'network_conflict',false,'account_conflict',false,'device_conflict',false,'cookie_used',false);
 update verification_challenges set status='claimed',claimed_at=now() where id=ch.id;
 insert into verification_jobs(id,challenge_id,guild_id,discord_id,role_id,policy_hash,status,evidence,created_at,expires_at,network_hmac,ip_encrypted) values(p_job_id,ch.id,ch.guild_id,ch.discord_id,ch.role_id,ch.policy_hash,outcome,ev,now(),least(ch.expires_at,now()+interval '10 minutes'),ch.network_hmac,case when outcome='approved' then p_evidence->>'_ip_encrypted' else null end) returning * into job;
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('decision',ch.guild_id,ch.discord_id,outcome,jsonb_build_object('reasons',reasons));
 return job;
end;$$;
create or replace function public.audit_verification_role_granted() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.acknowledged_at is null and new.acknowledged_at is not null and new.status='approved' then
 if new.network_hmac is null then raise exception 'Network reservation missing';end if;
 perform pg_advisory_xact_lock(hashtextextended('verification-capacity:'||new.guild_id||':'||new.network_hmac,0));
 insert into verification_verified_members(guild_id,discord_id,role_id,network_hmac,ip_encrypted) values(new.guild_id,new.discord_id,new.role_id,new.network_hmac,new.ip_encrypted) on conflict(guild_id,discord_id) do update set role_id=excluded.role_id,network_hmac=excluded.network_hmac,ip_encrypted=excluded.ip_encrypted,verified_at=now();
 insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('role_granted',new.guild_id,new.discord_id,'verified',jsonb_build_object('reasons',jsonb_build_array('role_assigned')));
 end if;return new;
end;$$;
-- Only retained acknowledged successes with an exact historical account binding can be recovered.
insert into verification_verified_members(guild_id,discord_id,role_id,network_hmac,verified_at)
select distinct on(j.guild_id,j.discord_id) j.guild_id,j.discord_id,j.role_id,a.assoc_hmac,j.acknowledged_at
from verification_jobs j join verification_assoc a on a.assoc_type='ip' and a.account_id=(j.evidence->>'account_id')::uuid and a.discord_id=j.discord_id
where j.status='approved' and j.acknowledged_at is not null
order by j.guild_id,j.discord_id,j.acknowledged_at desc,a.seen_at desc on conflict do nothing;
create or replace function public.verification_remove_member(p_guild text,p_discord text) returns void language plpgsql security definer set search_path=public as $$
begin
 delete from verification_verified_members where guild_id=p_guild and discord_id=p_discord;
 update verification_jobs set status='blocked',ip_encrypted=null where guild_id=p_guild and discord_id=p_discord and acknowledged_at is null and status='approved';
 update verification_challenges set status='expired' where guild_id=p_guild and discord_id=p_discord and status='active';
end;$$;
create or replace function public.verification_fail_job(p_guild text,p_job text,p_policy text) returns void language plpgsql security definer set search_path=public as $$
declare job public.verification_jobs;
begin
 update verification_jobs set status='blocked',ip_encrypted=null where id=p_job and guild_id=p_guild and policy_hash=p_policy and status='approved' and acknowledged_at is null returning * into job;
 if job.id is not null then insert into verification_audit(event,guild_id,discord_id,outcome,detail) values('decision',job.guild_id,job.discord_id,'failed',jsonb_build_object('reasons',jsonb_build_array('role_failed')));end if;
end;$$;
revoke all on function public.verification_remove_member(text,text),public.verification_fail_job(text,text,text) from public,anon,authenticated;
grant execute on function public.verification_remove_member(text,text),public.verification_fail_job(text,text,text) to service_role;
-- Discard legacy unassigned approvals: they lack the new capacity reservation.
update verification_jobs set status='blocked',ip_encrypted=null where status='approved' and acknowledged_at is null;
create or replace function public.verification_cleanup() returns void language sql security definer set search_path=public as $$
 update verification_challenges set status='expired' where status='active' and expires_at<=now();
 delete from verification_challenges where created_at<now()-interval '1 day';
 delete from verification_jobs where created_at<now()-interval '1 day';
 delete from verification_assoc where seen_at<now()-interval '30 days';
 delete from verification_bindings where seen_at<now()-interval '30 days';
 delete from verification_audit where created_at<now()-interval '30 days';
 delete from verification_attempt_budget where day<(now() at time zone 'UTC')::date-2;
 delete from verification_request_budget where window_at<now()-interval '1 day';
 delete from verification_network_quota where day<(now() at time zone 'UTC')::date-2;
$$;
revoke all on function public.verification_request_allowed(uuid),public.verification_fail_challenge(text,text,text),public.reserve_verification_completion(text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.verification_request_allowed(uuid),public.verification_fail_challenge(text,text,text),public.reserve_verification_completion(text,text,uuid,text) to service_role;
create or replace function public.verification_stats(p_guild text) returns jsonb language sql security definer set search_path=public as $$
 select jsonb_build_object('day',(now() at time zone 'UTC')::date,'attempts_today',coalesce((select sum(calls) from verification_attempt_budget where scope='account' and day=(now() at time zone 'UTC')::date),0),'provider_calls_today',coalesce((select calls from verification_network_quota where day=(now() at time zone 'UTC')::date),0),'tracked_verified_members',(select count(*) from verification_verified_members where guild_id=p_guild),'pending_approvals',(select count(*) from verification_jobs where guild_id=p_guild and status='approved' and acknowledged_at is null and expires_at>now()));
$$;
revoke all on function public.verification_stats(text) from public,anon,authenticated;
grant execute on function public.verification_stats(text) to service_role;
commit;
