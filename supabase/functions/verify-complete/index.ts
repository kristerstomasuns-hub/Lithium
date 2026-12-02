// verify-complete — customer-authenticated completion of a verification
// challenge. Validates the signed-in Supabase user with the auth server,
// derives their linked Discord identity server-side, runs enabled checks,
// and atomically records exactly one approved/review/blocked decision.
// Never trusts client-provided identity, IP, policy or success fields.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PROXYCHECK_KEY = Deno.env.get("PROXYCHECK_API_KEY") ?? "";
const ALLOW_ORIGIN = Deno.env.get("VERIFY_ORIGIN") ?? "https://lithium-exec.com";

const sb = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false } });

function cors(origin: string | null) {
  const o = origin === ALLOW_ORIGIN ? origin : ALLOW_ORIGIN;
  return {
    "access-control-allow-origin": o,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "authorization, content-type, apikey",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "origin",
  };
}

async function sha256Hex(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
let assocKey: CryptoKey | null = null;
async function hmacHex(v: string) {
  assocKey ??= await crypto.subtle.importKey("raw", new TextEncoder().encode(SERVICE_KEY + ":verify-assoc-v1"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", assocKey, new TextEncoder().encode(v));
  return [...new Uint8Array(s)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string | null {
  // Trust only the platform edge header; discard anything client-shaped.
  const xff = req.headers.get("x-forwarded-for");
  if (!xff) return null;
  const first = xff.split(",")[0].trim();
  if (!first || /[^0-9a-fA-F:.]/.test(first)) return null;
  return first.toLowerCase();
}

async function proxycheck(ip: string) {
  try {
    const u = `https://proxycheck.io/v2/${encodeURIComponent(ip)}?key=${encodeURIComponent(PROXYCHECK_KEY)}&vpn=3&asn=0&risk=0`;
    const r = await fetch(u, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return { ok: false };
    const j = await r.json();
    if (j.status !== "ok" && j.status !== "warning") return { ok: false };
    const rec = j[ip];
    if (!rec) return { ok: true, vpn: false, proxy: false, tor: false, hosting: false };
    const type = String(rec.type ?? "").toLowerCase();
    const isProxy = String(rec.proxy ?? "no").toLowerCase() === "yes";
    return {
      ok: true,
      proxy: isProxy,
      vpn: isProxy && type.includes("vpn"),
      tor: type.includes("tor"),
      hosting: type.includes("hosting") || type.includes("compromised"),
    };
  } catch {
    return { ok: false };
  }
}

async function assocConflict(type: string, hmac: string, account: string) {
  const { data } = await sb.from("verification_assoc").select("account_id")
    .eq("assoc_type", type).eq("assoc_hmac", hmac).neq("account_id", account).limit(1);
  return !!(data && data.length);
}
async function assocUpsert(type: string, hmac: string, account: string) {
  await sb.from("verification_assoc").upsert(
    { assoc_type: type, assoc_hmac: hmac, account_id: account, seen_at: new Date().toISOString() },
    { onConflict: "assoc_type,assoc_hmac,account_id" });
}

const json = (body: unknown, status: number, origin: string | null, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors(origin), ...extra } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: true }, 405, origin);

  // 1. Authenticate the customer with the auth server (never trust client UUID).
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return json({ error: "auth" }, 401, origin);
  const { data: ures, error: uerr } = await sb.auth.getUser(token);
  if (uerr || !ures?.user) return json({ error: "auth" }, 401, origin);
  const accountId = ures.user.id;

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad" }, 400, origin); }
  const challenge = body?.challenge;
  if (typeof challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return json({ error: "bad" }, 400, origin);

  try {
    // 2. Derive the account's linked Discord id server-side.
    const { data: link } = await sb.rpc("find_discord_user_by_id", { p_user: accountId });
    const linkedDiscord = Array.isArray(link) && link[0]?.discord_id ? String(link[0].discord_id) : null;
    if (!linkedDiscord) return json({ ok: false, status: "needs_link" }, 200, origin);

    // 3. Look up the live challenge (service-side; never exposed to the browser).
    const hash = await sha256Hex(challenge);
    const { data: ch } = await sb.from("verification_challenges")
      .select("discord_id,guild_id,role_id,status,expires_at")
      .eq("challenge_hash", hash).maybeSingle();
    if (!ch || ch.status !== "active" || Date.parse(ch.expires_at) <= Date.now())
      return json({ ok: false, status: "expired" }, 200, origin);
    if (ch.discord_id !== linkedDiscord) return json({ ok: false, status: "wrong_account" }, 200, origin);

    // 4. Load the service-authenticated policy for this guild.
    const { data: pol } = await sb.from("verification_policy").select("policy").eq("guild_id", ch.guild_id).maybeSingle();
    const policy = pol?.policy ?? {};

    // 5. Device cookie (first-party, HttpOnly). Generate if absent.
    const cookies = Object.fromEntries((req.headers.get("cookie") ?? "").split(";").map((c) => {
      const i = c.indexOf("="); return [c.slice(0, i).trim(), c.slice(i + 1).trim()];
    }).filter((p) => p[0]));
    let device = cookies["lithium_dev"];
    let setCookie = "";
    if (!device || !/^[A-Za-z0-9_-]{43}$/.test(device)) {
      device = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      setCookie = `lithium_dev=${device}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=34560000`;
    }

    // 6. Network checks (fail closed). Only run enabled ones; unavailable => cannot certify.
    const ip = clientIp(req);
    let vpn = false, proxy = false, tor = false, hosting = false, netOk = true;
    const needNet = policy.antiVpn || policy.antiProxy || policy.antiTor || policy.antiHosting;
    if (needNet) {
      if (!PROXYCHECK_KEY || !ip) netOk = false;
      else {
        const r = await proxycheck(ip);
        if (!r.ok) netOk = false;
        else { vpn = !!r.vpn; proxy = !!r.proxy; tor = !!r.tor; hosting = !!r.hosting; }
      }
    }

    // 7. Anti-alt (account/device). Shared IP alone never blocks; it's a review signal.
    let account_conflict = false, device_conflict = false;
    if (policy.antiAlt) {
      const devH = await hmacHex(device);
      device_conflict = await assocConflict("device", devH, accountId);
      await assocUpsert("device", devH, accountId);
      if (ip) {
        const ipH = await hmacHex(ip);
        const ipConf = await assocConflict("ip", ipH, accountId);
        await assocUpsert("ip", ipH, accountId);
        // treat IP overlap as a soft review signal, folded into device logic only
        account_conflict = account_conflict || (ipConf && device_conflict);
      }
    }

    // 8. Decide. Enabled positive detections block; unavailable enabled checks => review.
    let status = "approved";
    if (needNet) {
      if (!netOk) status = "review";
      else if ((policy.antiVpn && vpn) || (policy.antiProxy && proxy) || (policy.antiTor && tor) || (policy.antiHosting && hosting)) status = "blocked";
    }
    if (status === "approved" && policy.antiAlt && (account_conflict || device_conflict)) status = "review";

    const evidence = {
      account_id: accountId, linked_discord_id: linkedDiscord,
      linked_account_verified: true, single_use_claimed: true,
      vpn, proxy, tor, hosting, account_conflict, device_conflict,
    };

    // 9. Atomic claim + single decision (CAS; replay/two-tabs safe).
    const jobId = crypto.randomUUID();
    const { data: job, error: cerr } = await sb.rpc("claim_verification_challenge", {
      p_challenge_hash: hash, p_linked_discord: linkedDiscord,
      p_status: status, p_evidence: evidence, p_job_id: jobId,
    });
    if (cerr) return json({ ok: false, status: "error" }, 200, origin, setCookie ? { "set-cookie": setCookie } : {});
    if (!job) return json({ ok: false, status: "expired" }, 200, origin, setCookie ? { "set-cookie": setCookie } : {});

    await sb.from("verification_audit").insert({ event: "complete", guild_id: ch.guild_id, outcome: status, detail: { net: netOk } });

    return json({ ok: status === "approved", status }, 200, origin, setCookie ? { "set-cookie": setCookie } : {});
  } catch {
    return json({ error: "server" }, 500, origin);
  }
});
