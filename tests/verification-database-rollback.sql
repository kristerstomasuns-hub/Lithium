begin;
do $$
declare a uuid;d text;ch uuid;job public.verification_jobs;again public.verification_jobs;nonce text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');ev jsonb;failed boolean:=false;
begin
 select user_id,discord_id into a,d from public.find_discord_user_by_id((select user_id from auth.identities where provider='discord' limit 1));
 if a is null then raise exception 'No linked account available for rollback-only proof';end if;
 -- Exercise all mutations as the actual runtime role, rather than the CLI administrator.
 perform set_config('role','service_role',true);
 if not has_function_privilege(current_user,'public.start_verification_challenge(text,text,text,text,text,timestamptz)','execute') or not has_function_privilege(current_user,'public.claim_verification_challenge(text,text,text,jsonb,text)','execute') or not has_function_privilege(current_user,'public.verification_cleanup()','execute') then raise exception 'Runtime RPC access missing';end if;
 if has_function_privilege('authenticated','public.start_verification_challenge(text,text,text,text,text,timestamptz)','execute') or has_function_privilege('anon','public.claim_verification_challenge(text,text,text,jsonb,text)','execute') then raise exception 'Browser RPC access must be denied';end if;
 delete from public.verification_bindings where account_id=a or discord_id=d;
 insert into public.verification_policy(guild_id,policy,policy_hash) values('1522242278624727041',jsonb_build_object('enabled',true,'role','1524158831540572441','antiVpn',false,'antiProxy',false,'antiTor',false,'antiHosting',false,'antiAlt',true,'minAccountAge',false),repeat('d',64)) on conflict(guild_id) do update set policy=excluded.policy,policy_hash=excluded.policy_hash;
 ch:=public.start_verification_challenge('1522242278624727041',d,'1524158831540572441',nonce,repeat('d',64),now()+interval '9 minutes');
 begin perform public.start_verification_challenge('1522242278624727041',d,'1524158831540572441',repeat('c',64),repeat('d',64),now()+interval '9 minutes');exception when others then failed:=true;end;
 if not failed then raise exception 'Durable rate limit failed';end if;
 ev:=jsonb_build_object('account_id',a,'linked_discord_id',d,'linked_account_verified',true,'single_use_claimed',true,'vpn',false,'proxy',false,'tor',false,'hosting',false,'account_conflict',false,'device_conflict',false,'_ip_hmac',nonce,'network_checked',true);
 failed:=false;
 begin perform public.claim_verification_challenge(nonce,'111111111111111111','approved',ev,gen_random_uuid()::text);exception when others then failed:=true;end;
 if not failed then raise exception 'Wrong identity accepted';end if;
 job:=public.claim_verification_challenge(nonce,d,'approved',ev,gen_random_uuid()::text);
 if job.status<>'approved' or job.evidence?'_ip_hmac' then raise exception 'Approval sanitization failed';end if;
 again:=public.claim_verification_challenge(nonce,d,'approved',ev,gen_random_uuid()::text);
 if again.id is not null then raise exception 'Replay accepted';end if;
 if (select count(*) from public.verification_jobs where challenge_id=ch)<>1 then raise exception 'Duplicate job';end if;

 -- A fresh browser with no device cookie still hits a previous network association.
 update verification_challenges set created_at=now()-interval '30 seconds' where id=ch;
 nonce:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into verification_assoc(assoc_type,assoc_hmac,account_id,discord_id) values('ip',nonce,gen_random_uuid(),'111111111111111111');
 ch:=public.start_verification_challenge('1522242278624727041',d,'1524158831540572441',nonce,repeat('d',64),now()+interval '9 minutes');
 ev:=ev||jsonb_build_object('_ip_hmac',nonce);
 job:=public.claim_verification_challenge(nonce,d,'approved',ev,gen_random_uuid()::text);
 if job.status<>'blocked' or job.evidence->'network_conflict'<>'true'::jsonb or not(job.evidence->'reasons'?'network_reused') then raise exception 'Cleared-cookie network bypass';end if;
 -- A provider hosting detection must block even if vpn/proxy are false.
 update verification_challenges set created_at=now()-interval '30 seconds' where id=ch;
 update verification_policy set policy=jsonb_set(policy,'{antiHosting}','true') where guild_id='1522242278624727041';
 nonce:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ch:=public.start_verification_challenge('1522242278624727041',d,'1524158831540572441',nonce,repeat('d',64),now()+interval '9 minutes');
 ev:=ev||jsonb_build_object('_ip_hmac',nonce,'hosting',true);
 job:=public.claim_verification_challenge(nonce,d,'approved',ev,gen_random_uuid()::text);
 if job.status<>'blocked' or not(job.evidence->'reasons'?'hosting') then raise exception 'Hosting-only bypass';end if;
 -- Re-linking a website account cannot erase its previous Discord binding.
 update verification_challenges set created_at=now()-interval '30 seconds' where id=ch;
 insert into verification_bindings(account_id,discord_id) values(a,'111111111111111111');
 nonce:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ch:=public.start_verification_challenge('1522242278624727041',d,'1524158831540572441',nonce,repeat('d',64),now()+interval '9 minutes');
 ev:=ev||jsonb_build_object('_ip_hmac',nonce,'hosting',false);
 job:=public.claim_verification_challenge(nonce,d,'approved',ev,gen_random_uuid()::text);
 if job.status<>'blocked' or job.evidence->'account_conflict'<>'true'::jsonb then raise exception 'Account relink bypass';end if;
 if exists(select 1 from verification_jobs where evidence?'_ip_hmac') then raise exception 'Private network hash leaked';end if;
 if (select count(*) from verification_audit where discord_id=d and event='decision' and created_at>=transaction_timestamp())<4 then raise exception 'Decision audit missing';end if;
end;$$;
rollback;
select 'PASS: service-role atomic approval, cleared-cookie network reuse, hosting denial, relink denial, audit, replay, rate limit and private-hash stripping (all fixtures rolled back)' as result;