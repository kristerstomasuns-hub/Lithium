import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import * as security from '../supabase/functions/_shared/verification-security.ts';
const source=await readFile(new URL('../supabase/functions/verify-complete/index.ts',import.meta.url),'utf8');
const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,''));
const guild='1522242278624727041',discord='863853067460018186',account='11111111-2222-4333-8444-555555555555';
const policy={enabled:true,role:'1524158831540572441',antiVpn:true,antiProxy:true,antiTor:true,antiHosting:true,antiAlt:true,minAccountAge:true};
const hash=await security.policyHash(policy);
async function fixture(options={}){
 const calls=[],writes=[];let handler,providerCalls=0;
 const challenge={id:'challenge',discord_id:discord,guild_id:guild,role_id:policy.role,status:'active',expires_at:new Date(Date.now()+60000).toISOString(),policy_hash:hash,attempts:0,...options.challenge};
 const sb={auth:{getUser:async token=>{calls.push(['auth',token]);return options.unauthenticated?{error:{},data:{user:null}}:{data:{user:{id:account,user_metadata:{discord_id:'999999999999999999'}}}};}},
  rpc:async(name,args)=>{calls.push([name,args]);if(name==='verification_request_allowed')return {data:true};if(name==='find_discord_user_by_id')return {data:options.links??[{user_id:account,discord_id:discord}]};if(name==='reserve_verification_completion')return {data:options.reservation??'reserved'};if(name==='reserve_verification_network_call')return {data:true};if(name==='verification_fail_challenge'){writes.push(name);return {data:true};}if(name==='claim_verification_challenge'){writes.push(name);return {data:{status:args.p_status}};}throw new Error('Unexpected RPC');},
  from:table=>{const chain={select(){return chain;},eq(){return chain;},async maybeSingle(){return {data:table==='verification_challenges'?challenge:table==='verification_policy'?{policy,policy_hash:hash}:options.job??null};}};return chain;}};
 const Deno={env:{get:name=>({SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'server-fixture',VERIFY_ASSOC_SECRET:'x'.repeat(32),PROXYCHECK_API_KEY:'provider-fixture',VERIFY_TRUSTED_IP_HEADER:'cf-connecting-ip'})[name]},serve:fn=>{handler=fn;}};
 const deps={...security,networkCheck:async()=>{providerCalls++;return options.providerError?null:{vpn:!!options.vpn,proxy:false,tor:false,hosting:false};}};
 new Function('createClient','Deno',...Object.keys(deps),code)(()=>sb,Deno,...Object.values(deps));
 const request=async(body={},headers={})=>{const r=await handler(new Request('https://fixture.invalid',{method:'POST',headers:{origin:'https://lithium-exec.com',authorization:'Bearer signed-in-user','content-type':'application/json','cf-connecting-ip':'8.8.8.8',...headers},body:JSON.stringify({challenge:'a'.repeat(43),action:'complete',...body})}));return {http:r.status,data:await r.json()};};
 return {request,calls,writes,providerCalls:()=>providerCalls};
}
test('browser-supplied identity and roles cannot override authenticated account binding',async()=>{
 for(const field of ['discord_id','account_id','role_id','success','evidence']){
  const f=await fixture();assert.equal((await f.request({[field]:'forged'})).http,400);assert.equal(f.providerCalls(),0);assert.equal(f.writes.length,0);
 }
 const wrong=await fixture({challenge:{discord_id:'333333333333333333'}});
 assert.equal((await wrong.request()).data.status,'wrong_account');assert.equal(wrong.providerCalls(),0);assert.equal(wrong.writes.length,0);
});
test('invalid sessions, cross-origin requests and unlinked accounts never run provider checks',async()=>{
 const invalid=await fixture({unauthenticated:true});assert.equal((await invalid.request()).http,401);
 const origin=await fixture();assert.equal((await origin.request({},{origin:'https://attacker.invalid'})).http,403);
 const unlinked=await fixture({links:[]});assert.equal((await unlinked.request()).data.status,'needs_link');
 for(const f of [invalid,origin,unlinked]){assert.equal(f.providerCalls(),0);assert.equal(f.writes.length,0);}
});
test('expired or changed-policy links cannot grant access',async()=>{
 for(const challenge of [{expires_at:new Date(Date.now()-1000).toISOString()},{policy_hash:'f'.repeat(64)},{guild_id:'other'},{role_id:'333333333333333333'}]){
  const f=await fixture({challenge});assert.equal((await f.request()).data.status,'expired');assert.equal(f.providerCalls(),0);assert.ok(!f.writes.includes('claim_verification_challenge'));
 }
});
test('status polling, duplicate tabs and exhausted budgets do not call the provider',async()=>{
 const status=await fixture();assert.equal((await status.request({action:'status'})).data.status,'awaiting_confirmation');
 const duplicate=await fixture({reservation:'in_progress'});assert.equal((await duplicate.request()).data.status,'pending_checks');
 const budget=await fixture({reservation:'daily_limit'});assert.equal((await budget.request()).http,429);
 for(const f of [status,duplicate,budget]){assert.equal(f.providerCalls(),0);assert.equal(f.writes.length,0);}
});
test('provider failure fails closed and network rejection does not become an approval',async()=>{
 const failure=await fixture({providerError:true});assert.equal((await failure.request()).http,503);assert.deepEqual(failure.writes,['verification_fail_challenge']);
 const vpn=await fixture({vpn:true});assert.equal((await vpn.request()).data.status,'blocked');assert.equal(vpn.calls.find(c=>c[0]==='claim_verification_challenge')[1].p_status,'blocked');
});
test('safe completion uses trusted account evidence and waits for actual bot acknowledgement',async()=>{
 const f=await fixture();assert.equal((await f.request()).data.status,'pending_role');assert.equal(f.providerCalls(),1);
 const evidence=f.calls.find(c=>c[0]==='claim_verification_challenge')[1].p_evidence;
 assert.equal(evidence.account_id,account);assert.equal(evidence.linked_discord_id,discord);assert.ok(evidence._ip_encrypted);
 for(const acknowledged of [false,true]){
  const status=await fixture({challenge:{status:'claimed'},job:{status:'approved',evidence:{account_id:account},acknowledged_at:acknowledged?'now':null,expires_at:new Date(Date.now()+60000).toISOString()}});
  assert.equal((await status.request({action:'status'})).data.status,acknowledged?'verified':'pending_role');assert.equal(status.providerCalls(),0);
 }
 const other=await fixture({challenge:{status:'claimed'},job:{status:'approved',evidence:{account_id:'other'},acknowledged_at:'now'}});
 assert.equal((await other.request()).data.status,'expired');
});
