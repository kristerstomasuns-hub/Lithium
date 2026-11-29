// =============================================================================
// redeem-key — Supabase Edge Function
//
// POST { key: "LITH-XXXXX-XXXXX-XXXXX-XXXXX", provider_token?: string }
//   → redeems the key for the signed-in user and gives their Discord role.
// POST { action: "sync", provider_token?: string }
//   → re-tries giving the role for the user's current plan (e.g. after they
//     joined the Discord server).
//
// Always answers HTTP 200 with JSON: { ok: true, ... } or { ok: false, error, message }.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   DISCORD_BOT_TOKEN, DISCORD_GUILD_ID,
//   DISCORD_ROLE_STARTER, DISCORD_ROLE_PRO, DISCORD_ROLE_LIFETIME
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://lithium-exec.com",
  "https://www.lithium-exec.com",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
];

const PLAN_NAMES: Record<string, string> = { starter: "Starter", pro: "Pro", lifetime: "Lifetime" };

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
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------------------
// Discord
// ---------------------------------------------------------------------------
const DISCORD_API = "https://discord.com/api/v10";
const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
const GUILD_ID = Deno.env.get("DISCORD_GUILD_ID") ?? "";
const ROLES: Record<string, string> = {
  starter: Deno.env.get("DISCORD_ROLE_STARTER") ?? "",
  pro: Deno.env.get("DISCORD_ROLE_PRO") ?? "",
  lifetime: Deno.env.get("DISCORD_ROLE_LIFETIME") ?? "",
};

function discord(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(DISCORD_API + path, {
    ...init,
    headers: {
      Authorization: `Bot ${BOT_TOKEN}`,
      "Content-Type": "application/json",
      "X-Audit-Log-Reason": "Lithium licence",
      ...(init.headers ?? {}),
    },
  });
}

type RoleResult = "added" | "not_in_server" | "not_configured" | "failed";

/** Makes sure the member has exactly the role for `plan`. Adds them to the
 *  server first when we have their OAuth token (guilds.join scope). */
async function giveRole(discordId: string, plan: string, accessToken?: string): Promise<RoleResult> {
  if (!BOT_TOKEN || !GUILD_ID || !ROLES[plan]) return "not_configured";

  const member = await discord(`/guilds/${GUILD_ID}/members/${discordId}`);
  if (member.status === 404) {
    if (!accessToken) return "not_in_server";
    const join = await discord(`/guilds/${GUILD_ID}/members/${discordId}`, {
      method: "PUT",
      body: JSON.stringify({ access_token: accessToken, roles: [ROLES[plan]] }),
    });
    if (join.status === 201) return "added";
    if (join.status !== 204) return "not_in_server";
  } else if (!member.ok) {
    return "failed";
  }

  // Remove the other plan roles, then add this plan's role.
  for (const [other, roleId] of Object.entries(ROLES)) {
    if (other !== plan && roleId) {
      await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${roleId}`, { method: "DELETE" });
    }
  }
  const add = await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${ROLES[plan]}`, { method: "PUT" });
  return add.status === 204 ? "added" : "failed";
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------
const MESSAGES: Record<string, string> = {
  KEY_INVALID: "That key doesn't exist. Check it against the email from your purchase.",
  KEY_USED: "That key has already been redeemed.",
  ALREADY_LIFETIME: "You already have Lifetime access, so your key wasn't used. Keep it or give it to a friend.",
  NOT_SIGNED_IN: "Your session expired. Sign in again and retry.",
  NO_DISCORD: "This account isn't linked to Discord. Sign out and sign in with Discord.",
  BAD_KEY_FORMAT: "Keys look like LITH-XXXXX-XXXXX-XXXXX-XXXXX.",
  NO_PLAN: "You don't have an active plan yet. Redeem a key first.",
  SERVER: "Something went wrong on our side. Try again in a minute.",
};

function fail(req: Request, code: string): Response {
  return reply(req, { ok: false, error: code, message: MESSAGES[code] ?? MESSAGES.SERVER });
}

function discordIdOf(user: {
  id: string;
  identities?: Array<{ provider: string; id?: string; identity_data?: Record<string, unknown> }>;
  user_metadata?: Record<string, unknown>;
}): string | null {
  const identity = (user.identities ?? []).find((i) => i.provider === "discord");
  const candidates = [
    identity?.identity_data?.provider_id,
    identity?.identity_data?.sub,
    user.user_metadata?.provider_id,
    user.user_metadata?.sub,
    identity?.id,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && /^\d{15,22}$/.test(c)) return c;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, "SERVER");

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Who is calling?
  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData?.user) return fail(req, "NOT_SIGNED_IN");
  const user = userData.user;
  const discordId = discordIdOf(user);
  if (!discordId) return fail(req, "NO_DISCORD");

  let body: { key?: string; action?: string; provider_token?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const accessToken = typeof body.provider_token === "string" && body.provider_token.length < 200
    ? body.provider_token
    : undefined;

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // --- Retry giving the role for the current plan ---------------------------
  if (body.action === "sync") {
    const { data: ent } = await admin
      .from("entitlements")
      .select("plan, expires_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!ent || (ent.expires_at && new Date(ent.expires_at) <= new Date())) return fail(req, "NO_PLAN");
    const role = await giveRole(discordId, ent.plan, accessToken);
    if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user.id);
    return reply(req, { ok: true, plan: ent.plan, plan_name: PLAN_NAMES[ent.plan], expires_at: ent.expires_at, role });
  }

  // --- Redeem a key -----------------------------------------------------------
  const key = String(body.key ?? "").toUpperCase().replace(/\s+/g, "");
  if (!/^LITH(-[A-Z0-9]{5}){4}$/.test(key)) return fail(req, "BAD_KEY_FORMAT");

  const { data, error } = await admin.rpc("redeem_license_key", {
    p_key: key,
    p_user: user.id,
    p_discord: discordId,
  });
  if (error) {
    const code = ["KEY_INVALID", "KEY_USED", "ALREADY_LIFETIME"].find((c) => error.message.includes(c));
    if (!code) console.error("redeem_license_key failed", error);
    return fail(req, code ?? "SERVER");
  }
  const row = Array.isArray(data) ? data[0] : data;
  const plan = row.r_plan as string;

  const role = await giveRole(discordId, plan, accessToken);
  if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user.id);

  return reply(req, {
    ok: true,
    plan,
    plan_name: PLAN_NAMES[plan],
    expires_at: row.r_expires_at,
    previous_plan: row.r_previous_plan,
    role,
  });
});
