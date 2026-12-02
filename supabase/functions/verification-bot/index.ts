// verification-bot — service-only endpoint the Discord bot calls.
// Actions: status | start | poll | ack. Authenticated by constant-time
// comparison against the project's service-role key (gateway JWT check alone
// is insufficient — ordinary user JWTs also pass it). Never logs headers,
// bodies, tokens or challenge hashes.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GUILD_ID = Deno.env.get("VERIFY_GUILD_ID") ?? "1522242278624727041";
const HAS_PROVIDER = !!Deno.env.get("PROXYCHECK_API_KEY");

const POLICY_KEYS = ["enabled","role","antiVpn","antiProxy","antiTor","antiHosting","antiAlt","minAccountAge"] as const;

const sb = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false } });

function ctEq(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length || ea.length === 0) return false;
  let r = 0;
  for (let i = 0; i < ea.length; i++) r |= ea[i] ^ eb[i];
  return r === 0;
}

function serviceAuthed(req: Request): boolean {
  const h = req.headers.get("authorization") ?? "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return !!m && ctEq(m[1].trim(), SERVICE_KEY);
}

async function policyHash(p: Record<string, unknown>): Promise<string> {
  const obj: Record<string, unknown> = {};
  for (const k of POLICY_KEYS) obj[k] = p[k];
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(obj)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function validPolicy(p: any): boolean {
  if (!p || typeof p !== "object") return false;
  for (const k of POLICY_KEYS) if (!(k in p)) return false;
  if (typeof p.role !== "string") return false;
  for (const k of POLICY_KEYS) if (k !== "role" && typeof p[k] !== "boolean") return false;
  return true;
}

const J = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const FAIL = (status = 400) => new Response(JSON.stringify({ error: true }), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return FAIL(405);
  if (!serviceAuthed(req)) return FAIL(401);

  let body: any;
  try { body = await req.json(); } catch { return FAIL(400); }
  if (!body || typeof body !== "object") return FAIL(400);
  if (body.guild_id !== GUILD_ID) return FAIL(403);

  const action = body.action;
  try {
    if (action === "status") {
      if (!validPolicy(body.policy)) return FAIL(400);
      const h = await policyHash(body.policy);
      if (h !== body.policy_hash) return FAIL(400);
      await sb.from("verification_policy").upsert({
        guild_id: GUILD_ID, policy: body.policy, policy_hash: h, updated_at: new Date().toISOString(),
      });
      const needsProvider = body.policy.antiVpn || body.policy.antiProxy || body.policy.antiTor || body.policy.antiHosting;
      const ready = !needsProvider || HAS_PROVIDER;
      return J({ protocol: 1, ready, policy_hash: h });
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
      const { error } = await sb.rpc("start_verification_challenge", {
        p_guild: GUILD_ID, p_discord: body.discord_id, p_role: body.role_id,
        p_hash: body.challenge_hash, p_policy_hash: h, p_expires: new Date(exp).toISOString(),
      });
      if (error) return FAIL(429); // rate-limited or invalid
      return J({ protocol: 1 });
    }

    if (action === "poll") {
      if (typeof body.policy_hash !== "string") return FAIL(400);
      sb.rpc("verification_cleanup").then(() => {}, () => {}); // opportunistic housekeeping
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
      await sb.from("verification_jobs").update({ acknowledged_at: new Date().toISOString() })
        .eq("id", body.job_id).eq("guild_id", GUILD_ID).eq("policy_hash", body.policy_hash)
        .eq("status", "approved").is("acknowledged_at", null);
      return J({ protocol: 1 }); // idempotent on retries
    }

    return FAIL(400);
  } catch {
    return FAIL(500);
  }
});
