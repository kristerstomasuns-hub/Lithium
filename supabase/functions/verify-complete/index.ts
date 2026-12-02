import {createClient} from 'jsr:@supabase/supabase-js@2.120.0';
import {readBody,sha256,validPolicy,policyHash,trustedIp,networkCheck,networkIdentity,hmac,oldEnough} from '../_shared/verification-security.ts';
const SB_URL=Deno.env.get('SUPABASE_URL')!,SERVICE_KEY=(Deno.env.get('VERIFY_DATABASE_KEY')??Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const ORIGIN=Deno.env.get('VERIFY_ORIGIN')??'https://lithium-exec.com',GUILD=Deno.env.get('VERIFY_GUILD_ID')??'1522242278624727041';
const SECRET=Deno.env.get('VERIFY_ASSOC_SECRET')??'',PROVIDER_KEY=Deno.env.get('PROXYCHECK_API_KEY')??'';
const IP_READY=Deno.env.get('VERIFY_TRUSTED_IP_HEADER')==='cf-connecting-ip';
const sb=createClient(SB_URL,SERVICE_KEY,{auth:{persistSession:false}});
const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':ORIGIN,'access-control-allow-credentials':'true','access-control-allow-headers':'authorization,content-type,apikey','access-control-allow-methods':'POST,OPTIONS',vary:'origin'};
const json=(body:unknown,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...extra}});
Deno.serve(async req=>{
 if(req.headers.get('origin')!==ORIGIN)return json({error:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return json({error:'method'},405);
 const token=req.headers.get('authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1];if(!token)return json({error:'auth'},401);
 try{
  const {data:auth,error:authError}=await sb.auth.getUser(token);if(authError||!auth.user)return json({error:'auth'},401);
  const account=auth.user.id,body=await readBody(req),challenge=body?.challenge;
  if(typeof challenge!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(challenge)||body.action&&!['status','complete'].includes(body.action)||Object.keys(body).some(k=>!['challenge','action','cookie_probe'].includes(k)))return json({error:'bad'},400);
  const {data:links,error:linkError}=await sb.rpc('find_discord_user_by_id',{p_user:account});if(linkError)return json({status:'unavailable'},503);
  if(!Array.isArray(links)||links.length!==1||links[0].user_id!==account||!/^\d{17,20}$/.test(links[0].discord_id||'')){await sb.from('verification_audit').insert({event:'attempt',guild_id:GUILD,outcome:'failed',detail:{reasons:['needs_link']}});return json({status:'needs_link'});}
  const discord=links[0].discord_id,hash=await sha256(challenge);
  const fail=async(status:string,http=200)=>{await sb.from('verification_audit').insert({event:'attempt',guild_id:GUILD,discord_id:discord,outcome:'failed',detail:{reasons:[status]}});return json({status},http);};
  const {data:ch,error:chError}=await sb.from('verification_challenges').select('id,discord_id,guild_id,role_id,status,expires_at,policy_hash').eq('challenge_hash',hash).maybeSingle();
  if(chError)return fail('unavailable',503);if(!ch||ch.guild_id!==GUILD)return fail('expired');
  if(ch.discord_id!==discord)return fail('wrong_account');
  if(ch.status==='claimed'){
   const {data:job,error}=await sb.from('verification_jobs').select('status,evidence,acknowledged_at,expires_at').eq('challenge_id',ch.id).eq('guild_id',GUILD).maybeSingle();
   if(error)return fail('unavailable',503);if(!job||job.evidence?.account_id!==account)return fail('expired');
   if(job.acknowledged_at&&job.status==='approved')return json({status:'verified'});
   if(Date.parse(job.expires_at)<=Date.now())return fail('expired');
   return json({status:job.status==='approved'?'pending_role':job.status});
  }
  if(ch.status!=='active'||Date.parse(ch.expires_at)<=Date.now())return fail('expired');
  const {data:pol,error:polError}=await sb.from('verification_policy').select('policy,policy_hash').eq('guild_id',GUILD).maybeSingle();
  if(polError)return fail('unavailable',503);
  if(!pol||!validPolicy(pol.policy)||!pol.policy.enabled)return fail('disabled');
  const policy=pol.policy;if(ch.policy_hash!==pol.policy_hash||await policyHash(policy)!==pol.policy_hash||ch.role_id!==policy.role)return fail('expired');
  if(body.action==='status')return json({status:'awaiting_confirmation'});
  const {data:attempt,error:attemptError}=await sb.rpc('reserve_verification_attempt',{p_challenge:hash,p_discord:discord});
  if(attemptError)return fail('unavailable',503);if(attempt!==true)return fail('rate_limited',429);
  const needNet=policy.antiVpn||policy.antiProxy||policy.antiTor||policy.antiHosting||policy.antiAlt;
  let net={vpn:false,proxy:false,tor:false,hosting:false};const ip=IP_READY?trustedIp(req):null;
  if(needNet){
   if(!PROVIDER_KEY||!ip)return fail('unavailable',503);
   const {data:budget,error:budgetError}=await sb.rpc('reserve_verification_network_call');if(budgetError)return fail('unavailable',503);if(budget!==true)return fail('rate_limited',429);
   const checked=await networkCheck(ip,PROVIDER_KEY);if(!checked)return fail('unavailable',503);net=checked;
  }
  let status='approved';if(policy.antiVpn&&net.vpn||policy.antiProxy&&net.proxy||policy.antiTor&&net.tor||policy.antiHosting&&net.hosting)status='blocked';
  if(status==='approved'&&policy.minAccountAge&&!oldEnough(discord))status='review';
  const evidence={account_id:account,linked_discord_id:discord,linked_account_verified:true,single_use_claimed:true,...net,network_checked:needNet,account_conflict:false,device_conflict:false,...(policy.antiAlt&&ip?{_ip_hmac:await hmac(SECRET,'ip:'+networkIdentity(ip))}:{})};
  const {data:job,error:claimError}=await sb.rpc('claim_verification_challenge',{p_challenge_hash:hash,p_linked_discord:discord,p_status:status,p_evidence:evidence,p_job_id:crypto.randomUUID()});
  if(claimError)return fail('unavailable',503);if(!job)return fail('expired');
  return json({status:job.status==='approved'?'pending_role':job.status});
 }catch{return json({status:'unavailable'},503);}
});