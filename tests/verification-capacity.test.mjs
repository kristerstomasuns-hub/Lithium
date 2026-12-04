import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {requestGate,networkCheck,encryptVerificationIp} from '../supabase/functions/_shared/verification-security.ts';
const modulePath=process.env.PGLITE_MODULE;
test('ingress guard rejects bursts and permits next window',()=>{const key='test-'+crypto.randomUUID();assert.equal(requestGate(key,2,1000),true);assert.equal(requestGate(key,2,1001),true);assert.equal(requestGate(key,2,1002),false);assert.equal(requestGate(key,2,61000),true);});
test('provider cancellation bounds stalled request',async()=>{const started=Date.now();assert.equal(await networkCheck('8.8.8.8','fixture',async(_url,{signal})=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason));})),null);assert.ok(Date.now()-started<5500);});
test('IP storage is authenticated, randomized and scoped to member',async()=>{
 const secret='x'.repeat(32),subject='guild:member',ip='8.8.8.8';const one=JSON.parse(await encryptVerificationIp(secret,ip,subject)),two=JSON.parse(await encryptVerificationIp(secret,ip,subject));assert.notEqual(one.data,two.data);
 const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lithium-ip-storage:'+secret)),'AES-GCM',false,['decrypt']);
 const input={name:'AES-GCM',iv:Buffer.from(one.iv,'base64'),additionalData:new TextEncoder().encode(subject)};
 assert.equal(new TextDecoder().decode(await crypto.subtle.decrypt(input,key,Buffer.from(one.data,'base64'))),ip);
 await assert.rejects(crypto.subtle.decrypt({...input,additionalData:new TextEncoder().encode('different-member')},key,Buffer.from(one.data,'base64')));
});
test('PostgreSQL capacity, durable budgets, terminal failure, ack registry and cleanup', {skip:!modulePath},async()=>{
 const {PGlite}=await import(pathToFileURL(modulePath));const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table verification_policy(guild_id text primary key,policy jsonb,policy_hash text,updated_at timestamptz);
 create table verification_challenges(id uuid primary key default gen_random_uuid(),guild_id text,discord_id text,role_id text,challenge_hash text unique,policy_hash text,status text default 'active',expires_at timestamptz,created_at timestamptz default now(),claimed_at timestamptz,attempts integer default 0,last_attempt_at timestamptz);
 create table verification_jobs(id text primary key,challenge_id uuid references verification_challenges(id) on delete cascade,guild_id text,discord_id text,role_id text,policy_hash text,status text,evidence jsonb,created_at timestamptz,expires_at timestamptz,acknowledged_at timestamptz);
 create table verification_assoc(assoc_type text,assoc_hmac text,account_id uuid,discord_id text,seen_at timestamptz default now());
 create table verification_bindings(account_id uuid,discord_id text,seen_at timestamptz default now());
 create table verification_audit(id bigserial primary key,event text,guild_id text,discord_id text,outcome text,detail jsonb,created_at timestamptz default now());
 create table verification_network_quota(day date,calls integer);
 create table fixture_identity(account_id uuid,discord_id text);
 create function find_discord_user_by_id(p_user uuid) returns table(user_id uuid,discord_id text) language sql as $$select account_id,discord_id from fixture_identity where account_id=p_user$$;
 create function audit_verification_role_granted() returns trigger language plpgsql as $$begin return new;end;$$;
 create trigger verification_role_granted_audit after update of acknowledged_at on verification_jobs for each row execute function audit_verification_role_granted();`);
 await db.exec(await readFile(new URL('../supabase/migrations/202612040006_verification_capacity.sql',import.meta.url),'utf8'));
 await db.query(`insert into verification_policy values('guild',$1,'policy',now())`,[{enabled:true,role:'123456789012345678',antiVpn:true,antiProxy:true,antiTor:true,antiHosting:true,antiAlt:true,minAccountAge:false}]);
 let number=0;
 const attempt=async(network,{bad=false,account=null}={})=>{number++;account??=crypto.randomUUID();const discord='12345678901234'+String(number).padStart(4,'0'),hash=String(number).padStart(64,'a');await db.query('insert into fixture_identity values($1,$2)',[account,discord]);await db.query(`insert into verification_challenges(guild_id,discord_id,role_id,challenge_hash,policy_hash,expires_at) values('guild',$1,'123456789012345678',$2,'policy',now()+interval '10 minutes')`,[discord,hash]);const reserved=(await db.query('select reserve_verification_completion($1,$2,$3,$4) value',[hash,discord,account,network])).rows[0].value;let job=null;if(reserved==='reserved'){const ev={account_id:account,linked_discord_id:discord,linked_account_verified:true,single_use_claimed:true,vpn:bad,proxy:false,tor:false,hosting:false,_ip_hmac:network,_ip_encrypted:'encrypted-fixture'};job=(await db.query('select * from claim_verification_challenge($1,$2,$3,$4,$5)',[hash,discord,bad?'blocked':'approved',ev,crypto.randomUUID()])).rows[0];}return {reserved,job,account,discord,hash};};
 const network='a'.repeat(64),failed=await attempt(network,{bad:true});assert.equal(failed.job.status,'blocked');assert.equal(failed.job.ip_encrypted,null);assert.equal(Object.hasOwn(failed.job.evidence,'_ip_encrypted'),false);assert.equal((await db.query('select count(*)::int n from verification_verified_members')).rows[0].n,0);
 const successes=[];for(let i=0;i<3;i++){const a=await attempt(network);assert.equal(a.job.status,'approved');successes.push(a);}
 const fourth=await attempt(network);assert.equal(fourth.job.status,'blocked');assert.deepEqual(fourth.job.evidence.reasons,['network_capacity']);assert.equal((await attempt(network)).reserved,'daily_limit');
 const first=successes[0];await db.query('update verification_jobs set acknowledged_at=now() where id=$1',[first.job.id]);assert.equal((await db.query('select count(*)::int n from verification_verified_members')).rows[0].n,1);assert.equal((await db.query('select ip_encrypted from verification_verified_members')).rows[0].ip_encrypted,'encrypted-fixture');
 assert.equal((await db.query('select reserve_verification_completion($1,$2,$3,$4) value',[first.hash,first.discord,first.account,network])).rows[0].value,'expired');
 await db.query('select verification_remove_member($1,$2)',['guild',first.discord]);assert.equal((await db.query('select count(*)::int n from verification_verified_members')).rows[0].n,0);
 const cleanNetwork='b'.repeat(64),x=await attempt(cleanNetwork,{bad:true});const logBefore=(await db.query('select count(*)::int n from verification_audit')).rows[0].n;await db.query('select verification_fail_challenge($1,$2,$3)',[x.hash,x.discord,'unavailable']);assert.equal((await db.query('select count(*)::int n from verification_audit')).rows[0].n,logBefore);
 const member='888888888888888888',acct=crypto.randomUUID(),hash='f'.repeat(64);await db.query('insert into fixture_identity values($1,$2)',[acct,member]);await db.query(`insert into verification_challenges(guild_id,discord_id,role_id,challenge_hash,policy_hash,expires_at) values('guild',$1,'123456789012345678',$2,'policy',now()+interval '10 minutes')`,[member,hash]);await db.query('select verification_fail_challenge($1,$2,$3)',[hash,member,'unavailable']);await db.query('select verification_fail_challenge($1,$2,$3)',[hash,member,'unavailable']);assert.equal((await db.query('select count(*)::int n from verification_audit where discord_id=$1',[member])).rows[0].n,1);
 for(let i=0;i<60;i++)assert.equal((await db.query('select verification_request_allowed($1) ok',[acct])).rows[0].ok,true);assert.equal((await db.query('select verification_request_allowed($1) ok',[acct])).rows[0].ok,false);
 await db.exec('select verification_cleanup()');
 }finally{await db.close();}
});
