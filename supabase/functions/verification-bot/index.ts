// verification-bot — service-only endpoint the Discord bot calls.
// Actions: status | start | poll | ack. Authenticated by constant-time
// comparison against the pinned bot credential fingerprint (gateway JWT check alone
// is insufficient — ordinary user JWTs also pass it). Never logs headers,
// bodies, tokens or challenge hashes.
import { createClient } from "jsr:@supabase/supabase-js@2.120.0";
import {botAuthed,validPolicy,policyHash,readBody,trustedIp,sha256} from '../_shared/verification-security.ts';

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (Deno.env.get("VERIFY_DATABASE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
const GUILD_ID = Deno.env.get("VERIFY_GUILD_ID") ?? "1522242278624727041";
const PROVIDER_KEY = Deno.env.get("PROXYCHECK_API_KEY") ?? "";
const BOT_DIGEST = Deno.env.get("VERIFY_BOT_KEY_SHA256") ?? "";
const ASSOC_SECRET = Deno.env.get("VERIFY_ASSOC_SECRET") ?? "";
const IP_READY = Deno.env.get("VERIFY_TRUSTED_IP_HEADER") === "cf-connecting-ip";
let lastCleanup=0;

const sb = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false } });

const J = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const FAIL = (status = 400) => new Response(JSON.stringify({ error: true }), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return FAIL(405);
  if (!await botAuthed(req,BOT_DIGEST)) return FAIL(401);

  let body: any;
  try { body = await readBody(req); } catch { return FAIL(400); }
  if (!body || typeof body !== "object") return FAIL(400);
  if (body.guild_id !== GUILD_ID) return FAIL(403);

  const action = body.action;
  try {
    if (action === "status") {
      if (!validPolicy(body.policy)) return FAIL(400);
      const h = await policyHash(body.policy);
      if (h !== body.policy_hash) return FAIL(400);
      const {error:policyError}=await sb.from("verification_policy").upsert({
        guild_id: GUILD_ID, policy: body.policy, policy_hash: h, updated_at: new Date().toISOString(),
      });
      const needsProvider = body.policy.antiVpn || body.policy.antiProxy || body.policy.antiTor || body.policy.antiHosting;
      const missing:string[]=[];
      if(policyError)missing.push('policy_storage');
      if(!/^\d{17,20}$/.test(body.policy.role))missing.push('verified_role');
      for(const table of ['verification_challenges','verification_jobs','verification_assoc','verification_audit','verification_bindings','verification_verified_members','verification_attempt_budget','verification_request_budget']){
        const {error}=await sb.from(table).select('*',{head:true}).limit(0);if(error)missing.push(table);
      }
      if(ASSOC_SECRET.length<32)missing.push('association_signing');
      if(!IP_READY)missing.push('trusted_ingress');
      if(needsProvider&&!PROVIDER_KEY)missing.push('proxycheck_key');
      if(Date.now()-lastCleanup>3600000){const {error}=await sb.rpc('verification_cleanup');if(!error)lastCleanup=Date.now();}
      const {data:stats,error:statsError}=await sb.rpc('verification_stats',{p_guild:GUILD_ID});if(statsError)missing.push('verification_stats');
      return J({ protocol: 1, ready:missing.length===0, policy_hash:h, missing,stats:statsError?null:stats });
    }

    if (action === "start") {
      if (!validPolicy(body.policy)) return FAIL(400);
      const h = await policyHash(body.policy);
      if (h !== body.policy_hash) return FAIL(400);
      if (body.policy.enabled !== true) return FAIL(409);
      if (body.role_id !== body.policy.role) return FAIL(400);
      const { data: cur } = await sb.from("verification_policy").select("policy_hash").eq("guild_id", GUILD_ID).maybeSingle();
      if (!cur || cur.policy_hash !== h) return FAIL(409);
      if (typeof body.discord_id !== "string" || !/^\d{17,20}$/.test(body.discord_id)) return FAIL(400);
      if (typeof body.challenge_hash !== "string" || !/^[a-f0-9]{64}$/.test(body.challenge_hash)) return FAIL(400);
      const exp = Date.parse(body.expires_at);
      if (!Number.isFinite(exp) || exp <= Date.now() || exp > Date.now() + 600000) return FAIL(400);
      const {data:member,error:memberError}=await sb.from('verification_verified_members').select('discord_id').eq('guild_id',GUILD_ID).eq('discord_id',body.discord_id).maybeSingle();
      if(memberError)return FAIL(503);if(member)return J({protocol:1,status:'already_verified'},409);
      const { error } = await sb.rpc("start_verification_challenge", {
        p_guild: GUILD_ID, p_discord: body.discord_id, p_role: body.role_id,
        p_hash: body.challenge_hash, p_policy_hash: h, p_expires: new Date(exp).toISOString(),
      });
      if (error) return FAIL(429); // rate-limited or invalid
      return J({ protocol: 1 });
    }

    if(action==='members'){
      if(body.after!==undefined&&(typeof body.after!=='string'||!/^\d{17,20}$/.test(body.after)))return FAIL(400);
      let q=sb.from('verification_verified_members').select('discord_id,role_id').eq('guild_id',GUILD_ID).order('discord_id').limit(100);
      if(body.after)q=q.gt('discord_id',body.after);
      const {data,error}=await q;if(error)return FAIL(503);return J({protocol:1,members:data??[],next_cursor:data?.length===100?data[data.length-1].discord_id:null});
    }
    if(action==='sync-member'){
      if(typeof body.discord_id!=='string'||!/^\d{17,20}$/.test(body.discord_id)||body.verified!==false)return FAIL(400);
      const {error}=await sb.rpc('verification_remove_member',{p_guild:GUILD_ID,p_discord:body.discord_id});
      if(error)return FAIL(503);return J({protocol:1});
    }
    if(action==='fail-job'){
      if(typeof body.job_id!=='string'||!/^[-a-zA-Z0-9_]{16,80}$/.test(body.job_id)||typeof body.policy_hash!=='string')return FAIL(400);
      const {error}=await sb.rpc('verification_fail_job',{p_guild:GUILD_ID,p_job:body.job_id,p_policy:body.policy_hash});if(error)return FAIL(503);return J({protocol:1});
    }
    if(action==='logs'){
      const {data,error}=await sb.from('verification_audit').select('id,event,discord_id,outcome,detail,created_at').eq('guild_id',GUILD_ID).is('notified_at',null).order('id',{ascending:true}).limit(25);
      if(error)return FAIL(503);return J({protocol:1,events:data??[]});
    }
    if(action==='logs-ack'){
      if(typeof body.event_id!=='string'||!/^\d{1,20}$/.test(body.event_id))return FAIL(400);
      const {error}=await sb.from('verification_audit').update({notified_at:new Date().toISOString()}).eq('id',body.event_id).eq('guild_id',GUILD_ID);if(error)return FAIL(503);return J({protocol:1});
    }
    if(action==='audit'){
      if(typeof body.discord_id!=='string'||!/^\d{17,20}$/.test(body.discord_id)||!['start_failed','role_failed','already_verified','cooldown','disabled'].includes(body.reason))return FAIL(400);
      const {error}=await sb.from('verification_audit').insert({event:'attempt',guild_id:GUILD_ID,discord_id:body.discord_id,outcome:'failed',detail:{reasons:[body.reason]}});if(error)return FAIL(503);return J({protocol:1});
    }
    if(action==='ingress-check'){
      const ip=trustedIp(req);return J({protocol:1,valid:!!ip,fingerprint:ip?await sha256(ip):null});
    }
    if (action === "poll") {
      if (typeof body.policy_hash !== "string") return FAIL(400);
      const {data:policy,error:policyError}=await sb.from('verification_policy').select('policy,policy_hash').eq('guild_id',GUILD_ID).maybeSingle();
      if(policyError)return FAIL(503);
      if(!policy||policy.policy_hash!==body.policy_hash||policy.policy?.enabled!==true)return FAIL(409);
      const { data, error } = await sb.from("verification_jobs")
        .select("id,guild_id,discord_id,role_id,policy_hash,status,evidence,created_at,expires_at")
        .eq("guild_id", GUILD_ID).eq("policy_hash", body.policy_hash)
        .eq("status", "approved").is("acknowledged_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true }).limit(10);
      if (error) return FAIL(500);
      return J({ protocol: 1, jobs: data ?? [] });
    }

    if (action === "ack") {
      if (typeof body.job_id !== "string" || !/^[-a-zA-Z0-9_]{16,80}$/.test(body.job_id)) return FAIL(400);
      if (typeof body.policy_hash !== "string") return FAIL(400);
      const {error}=await sb.from("verification_jobs").update({ acknowledged_at: new Date().toISOString() })
        .eq("id", body.job_id).eq("guild_id", GUILD_ID).eq("policy_hash", body.policy_hash)
        .eq("status", "approved").is("acknowledged_at", null).select("id,discord_id");
      if(error)return FAIL(503);
      const {data:job,error:lookupError}=await sb.from('verification_jobs').select('acknowledged_at').eq('id',body.job_id).eq('guild_id',GUILD_ID).eq('policy_hash',body.policy_hash).eq('status','approved').maybeSingle();
      if(lookupError)return FAIL(503);if(!job?.acknowledged_at)return FAIL(404);
      return J({ protocol: 1 }); // idempotent on retries
    }

    return FAIL(400);
  } catch {
    return FAIL(500);
  }
});
