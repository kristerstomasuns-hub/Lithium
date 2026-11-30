// Lithium: free 24-hour keys earned through two ad checkpoints.
//
// Two routes, the user picks one:
//   Work.ink  = 1 checkpoint
//   LootLabs  = 2 checkpoints (the same link twice, or LOOTLABS_LINK_2 for the second)
//
// Calls from /free while signed in with Discord (Verify JWT stays ON):
//   POST { action: "status" }                         -> progress on both routes
//   POST { action: "start", step: "workink" }         -> { url } to the Work.ink link
//   POST { action: "verify", step: "workink", token }   (Work.ink sends them back with ?wk={TOKEN})
//   POST { action: "start", step: "lootlabs" }        -> { url } LootLabs link with an encrypted one-time return URL
//   POST { action: "verify", step: "lootlabs", nonce }  (LootLabs sends them back with ?ll=NONCE)
//   POST { action: "claim" }                          -> { key, expires_at } once a route is finished
//
// Secrets (Edge Functions → Secrets):
//   WORKINK_LINK        your Work.ink link, e.g. https://work.ink/xxxx/lithium-free
//                       (its destination must be https://lithium-exec.com/free?wk={TOKEN}, Key System on)
//   WORKINK_LINK_ID     REQUIRED with WORKINK_LINK: the numeric link ID. Without it the Work.ink route stays off,
//                       because a token from any other Work.ink link would otherwise pass.
//                       Don't know it? Set it to  find , finish your Work.ink link once, and the
//                       function logs the number (no key is given in this mode).
//   LOOTLABS_LINK       your LootLabs link, e.g. https://loot-link.com/s?xxxx
//   LOOTLABS_LINK_2     optional: a second LootLabs link for step 2 (otherwise the first is reused)
//   LOOTLABS_API_TOKEN  your LootLabs API token (64 hex characters)
//   FREE_KEY_HOURS      optional, default 24
//   LOOTLABS_MIN_SECONDS optional, default 25 (a LootLabs run faster than this is rejected)

import { createClient } from "npm:@supabase/supabase-js@2";

const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://lithium-exec.com").replace(/\/+$/, "");
/** Cleans a link pasted into a secret: trims spaces/quotes/<>, adds https:// when missing. */
function cleanLink(raw: string | undefined): string {
  let v = String(raw ?? "").trim().replace(/^["'<\s]+|["'>\s]+$/g, "");
  if (!v) return "";
  if (v.startsWith("//")) v = "https:" + v;
  else if (!/^https?:\/\//i.test(v)) v = "https://" + v.replace(/^\/+/, "");
  try { return new URL(v).href; } catch { return ""; }
}

const WORKINK_LINK = cleanLink(Deno.env.get("WORKINK_LINK"));
const WORKINK_LINK_ID = (Deno.env.get("WORKINK_LINK_ID") ?? "").trim();
const WORKINK_API = Deno.env.get("WORKINK_API_BASE") ?? "https://work.ink";
const LOOTLABS_LINK = cleanLink(Deno.env.get("LOOTLABS_LINK"));
const LOOTLABS_LINK_2 = cleanLink(Deno.env.get("LOOTLABS_LINK_2"));
const LOOTLABS_TOKEN = Deno.env.get("LOOTLABS_API_TOKEN") ?? "";
const LOOTLABS_STEPS = 2;
const LOOTLABS_API = Deno.env.get("LOOTLABS_API_BASE") ?? "https://creators.lootlabs.gg";
const FREE_HOURS = Number(Deno.env.get("FREE_KEY_HOURS") ?? "24") || 24;
const LL_MIN_MS = (Number(Deno.env.get("LOOTLABS_MIN_SECONDS") ?? "25") || 25) * 1000;
const STEP_TTL_MS = 2 * 60 * 60 * 1000; // a finished checkpoint stays valid for 2 hours

const ALLOWED_ORIGINS = [
  "https://lithium-exec.com",
  "https://www.lithium-exec.com",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
];

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function reply(req: Request, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { ...cors(req), "Content-Type": "application/json" } });
}

const MESSAGES: Record<string, string> = {
  NOT_SIGNED_IN: "Sign in with Discord first.",
  NO_DISCORD: "Your account isn’t linked to Discord. Sign out and sign in with Discord again.",
  NOT_CONFIGURED: "Free keys aren’t set up yet. Check back soon.",
  PAID_ACTIVE: "You already have a paid plan, so you don’t need a free key.",
  FREE_ACTIVE: "Your free key still has more than an hour left. Come back when it’s nearly up.",
  WK_INVALID: "That checkpoint didn’t go through. Start checkpoint 1 again.",
  LL_INVALID: "That checkpoint didn’t go through. Start checkpoint 2 again.",
  LL_TOO_FAST: "That was too quick. Finish all the LootLabs steps, then try again.",
  NOT_DONE: "Finish Work.ink, or both LootLabs steps, first.",
  ROUTE_OFF: "That option isn’t available right now. Try the other one.",
  PROVIDER: "The checkpoint service didn’t respond. Try again in a minute.",
  SERVER: "Something went wrong on our side. Try again in a minute.",
};

function fail(req: Request, code: string): Response {
  return reply(req, { ok: false, code, message: MESSAGES[code] ?? MESSAGES.SERVER });
}

function discordIdOf(user: {
  identities?: Array<{ provider: string; id?: string; identity_data?: Record<string, unknown> }>;
  user_metadata?: Record<string, unknown>;
}): string | null {
  const identity = (user.identities ?? []).find((i) => i.provider === "discord");
  const candidates = [
    identity?.identity_data?.provider_id,
    identity?.identity_data?.sub,
    identity?.id,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && /^\d{15,22}$/.test(c)) return c;
  }
  return null;
}

function fresh(ts: string | null | undefined): boolean {
  return !!ts && Date.now() - new Date(ts).getTime() < STEP_TTL_MS;
}

function randomNonce(): string {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Work.ink: is this token real, from our link, and not used before? (deleted on check) */
async function workinkValid(token: string): Promise<"ok" | "invalid" | "provider"> {
  if (!/^[0-9a-f-]{20,64}$/i.test(token)) return "invalid";
  try {
    const res = await fetch(`${WORKINK_API}/_api/v2/token/isValid/${encodeURIComponent(token)}?deleteToken=1`);
    if (!res.ok) return res.status >= 500 ? "provider" : "invalid";
    const data = await res.json() as { valid?: boolean; info?: { linkId?: number | string; expiresAfter?: number } };
    if (!data.valid) return "invalid";
    if (WORKINK_LINK_ID.toLowerCase() === "find") {
      // Setup helper: log the real link ID, never accept the token.
      console.log(`Work.ink link ID for this token: ${data.info?.linkId}  -> set WORKINK_LINK_ID to this number`);
      return "invalid";
    }
    if (!WORKINK_LINK_ID || String(data.info?.linkId ?? "") !== WORKINK_LINK_ID) return "invalid";
    if (data.info?.expiresAfter && data.info.expiresAfter < Date.now()) return "invalid";
    return "ok";
  } catch (e) {
    console.error("work.ink check failed", e);
    return "provider";
  }
}

/** LootLabs: encrypt our one-time return URL so it can't be read or guessed. */
async function lootlabsEncrypt(destination: string): Promise<string | null> {
  try {
    const res = await fetch(`${LOOTLABS_API}/api/public/url_encryptor`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOOTLABS_TOKEN}` },
      body: JSON.stringify({ destination_url: destination, api_token: LOOTLABS_TOKEN }),
    });
    const data = await res.json().catch(() => null) as { type?: string; message?: string } | null;
    if (!res.ok || !data || (data.type !== "created" && data.type !== "fetched") || !data.message) {
      console.error("lootlabs encrypt failed", res.status, data);
      return null;
    }
    return data.message;
  } catch (e) {
    console.error("lootlabs encrypt failed", e);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, "SERVER");

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData?.user) return fail(req, "NOT_SIGNED_IN");
  const user = userData.user;
  const discordId = discordIdOf(user);
  if (!discordId) return fail(req, "NO_DISCORD");

  let body: { action?: string; step?: string; token?: string; nonce?: string } = {};
  try { body = await req.json(); } catch { body = {}; }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const wkOn = !!(WORKINK_LINK && WORKINK_LINK_ID);
  const llOn = !!(LOOTLABS_LINK && LOOTLABS_TOKEN);
  const configured = wkOn || llOn;

  const { data: cp } = await admin.from("free_checkpoints").select("*").eq("user_id", user.id).maybeSingle();
  const wkDone = fresh(cp?.wk_done_at);
  const llCount = fresh(cp?.ll_done_at) ? Math.min(LOOTLABS_STEPS, Number(cp?.ll_count ?? 0)) : 0;
  const llDone = llCount >= LOOTLABS_STEPS;
  const save = (fields: Record<string, unknown>) =>
    admin.from("free_checkpoints").upsert({ user_id: user.id, ...fields, updated_at: new Date().toISOString() });

  // Current plan decides whether a free key is allowed at all.
  const { data: ent } = await admin.from("entitlements").select("plan, expires_at").eq("user_id", user.id).maybeSingle();
  const active = !!ent && (!ent.expires_at || new Date(ent.expires_at) > new Date());
  const blocked = active && ent!.plan !== "free"
    ? "PAID_ACTIVE"
    : active && ent!.expires_at && new Date(ent!.expires_at).getTime() - Date.now() > 3600000
    ? "FREE_ACTIVE"
    : null;

  switch (body.action) {
    case "status":
      return reply(req, {
        ok: true,
        configured,
        blocked,
        blocked_message: blocked ? MESSAGES[blocked] : null,
        plan: active ? ent!.plan : null,
        expires_at: active ? ent!.expires_at : null,
        routes: { workink: wkOn, lootlabs: llOn },
        workink: wkDone,
        lootlabs: llCount,
        lootlabs_steps: LOOTLABS_STEPS,
        ready: wkDone || llDone,
        hours: FREE_HOURS,
      });

    case "start": {
      if (!configured) return fail(req, "NOT_CONFIGURED");
      if (blocked) return fail(req, blocked);
      if (body.step === "workink") {
        if (!wkOn) return fail(req, "ROUTE_OFF");
        console.log(`workink start -> ${new URL(WORKINK_LINK).host}${new URL(WORKINK_LINK).pathname}`);
        return reply(req, { ok: true, url: WORKINK_LINK });
      }
      if (body.step === "lootlabs") {
        if (!llOn) return fail(req, "ROUTE_OFF");
        const link = llCount >= 1 && LOOTLABS_LINK_2 ? LOOTLABS_LINK_2 : LOOTLABS_LINK;
        const nonce = randomNonce();
        const enc = await lootlabsEncrypt(`${SITE_URL}/free?ll=${nonce}`);
        if (!enc) return fail(req, "PROVIDER");
        const { error } = await save({ ll_nonce: nonce, ll_started_at: new Date().toISOString(), ll_count: llCount });
        if (error) { console.error("save failed", error.message); return fail(req, "SERVER"); }
        const sep = link.includes("?") ? "&" : "?";
        return reply(req, { ok: true, url: `${link}${sep}data=${encodeURIComponent(enc)}` });
      }
      return fail(req, "SERVER");
    }

    case "verify": {
      if (!configured) return fail(req, "NOT_CONFIGURED");
      if (body.step === "workink") {
        if (wkDone) return reply(req, { ok: true, step: "workink" });
        const r = await workinkValid(String(body.token ?? ""));
        if (r === "provider") return fail(req, "PROVIDER");
        if (r !== "ok") return fail(req, "WK_INVALID");
        await save({ wk_done_at: new Date().toISOString() });
        return reply(req, { ok: true, step: "workink", ready: true });
      }
      if (body.step === "lootlabs") {
        if (llDone) return reply(req, { ok: true, step: "lootlabs", count: llCount, ready: true });
        const nonce = String(body.nonce ?? "");
        if (!cp?.ll_nonce || nonce.length < 16 || nonce !== cp.ll_nonce) return fail(req, "LL_INVALID");
        if (!cp.ll_started_at || Date.now() - new Date(cp.ll_started_at).getTime() < LL_MIN_MS) {
          await save({ ll_nonce: null, ll_started_at: null });
          return fail(req, "LL_TOO_FAST");
        }
        const count = llCount + 1;
        await save({ ll_done_at: new Date().toISOString(), ll_nonce: null, ll_started_at: null, ll_count: count });
        return reply(req, { ok: true, step: "lootlabs", count, ready: count >= LOOTLABS_STEPS });
      }
      return fail(req, "SERVER");
    }

    case "claim": {
      if (blocked) return fail(req, blocked);
      if (!wkDone && !llDone) return fail(req, "NOT_DONE");
      const { data, error } = await admin.rpc("grant_free_key", { p_user: user.id, p_discord: discordId, p_hours: FREE_HOURS });
      if (error) {
        const code = ["PAID_ACTIVE", "FREE_ACTIVE"].find((c) => error.message.includes(c));
        if (!code) console.error("grant_free_key failed (re-run the SQL file?)", error.message);
        return fail(req, code ?? "SERVER");
      }
      const row = Array.isArray(data) ? data[0] : data;
      return reply(req, { ok: true, key: row.r_key, expires_at: row.r_expires_at });
    }
  }
  return fail(req, "SERVER");
});
