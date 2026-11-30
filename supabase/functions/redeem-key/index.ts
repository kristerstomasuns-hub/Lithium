// =============================================================================
// redeem-key — Supabase Edge Function
//
// POST { key: "LITH-XXXXX-XXXXX-XXXXX-XXXXX", provider_token?: string }
//   → redeems the key for the signed-in user, gives their Discord role and
//     DMs them a confirmation.
// POST { action: "sync", provider_token?: string }
//   → re-tries giving the role for the user's current plan.
//
// Always answers HTTP 200 with JSON: { ok: true, ... } or { ok: false, error, message }.
//
// Secrets: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_ROLE_STARTER,
//          DISCORD_ROLE_PRO, DISCORD_ROLE_LIFETIME, (optional) SITE_URL
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const background = (p: Promise<unknown>) =>
  typeof EdgeRuntime !== "undefined" ? EdgeRuntime.waitUntil(p) : p.catch(() => {});

// ---------------------------------------------------------------------------
// Discord helpers (the same block is used in all three functions)
// ---------------------------------------------------------------------------
const DISCORD_API = Deno.env.get("DISCORD_API_BASE") ?? "https://discord.com/api/v10";
const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
const GUILD_ID = Deno.env.get("DISCORD_GUILD_ID") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://lithium-exec.com").replace(/\/+$/, "");
const ROLES: Record<string, string> = {
  starter: Deno.env.get("DISCORD_ROLE_STARTER") ?? "",
  pro: Deno.env.get("DISCORD_ROLE_PRO") ?? "",
  lifetime: Deno.env.get("DISCORD_ROLE_LIFETIME") ?? "",
};
const PLAN_NAMES: Record<string, string> = { starter: "Starter", pro: "Pro", lifetime: "Lifetime", free: "Free" };
const VIOLET = 0xd7263d; // Lithium crimson

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function discord(path: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(DISCORD_API + path, {
      ...init,
      headers: {
        Authorization: `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json",
        "X-Audit-Log-Reason": "Lithium licence",
        ...(init.headers ?? {}),
      },
    });
    if (res.status !== 429) return res;
    const wait = Number((await res.clone().json().catch(() => ({})))?.retry_after ?? 1);
    await sleep(Math.min(10, wait) * 1000 + 100);
  }
  return new Response(null, { status: 429 });
}

type RoleResult = "added" | "not_in_server" | "not_configured" | "failed";

/** Gives the member exactly the role for `plan` (removing the other plan
 *  roles). Adds them to the server first when we have their OAuth token. */
async function giveRole(discordId: string, plan: string, accessToken?: string): Promise<RoleResult> {
  if (!BOT_TOKEN || !GUILD_ID || !ROLES[plan]) {
    console.error("giveRole: not configured", { bot: !!BOT_TOKEN, guild: !!GUILD_ID, plan, role: !!ROLES[plan] });
    return "not_configured";
  }
  const member = await discord(`/guilds/${GUILD_ID}/members/${discordId}`);
  if (member.status === 404) {
    if (!accessToken) { console.warn("giveRole: member not in server", discordId); return "not_in_server"; }
    const join = await discord(`/guilds/${GUILD_ID}/members/${discordId}`, {
      method: "PUT",
      body: JSON.stringify({ access_token: accessToken, roles: [ROLES[plan]] }),
    });
    if (join.status === 201) return "added";
    if (join.status !== 204) {
      console.error("giveRole: join failed", discordId, join.status, await join.text().catch(() => ""));
      return "not_in_server";
    }
  } else if (!member.ok) {
    console.error("giveRole: member lookup failed", discordId, member.status, await member.text().catch(() => ""));
    return "failed";
  }
  for (const [other, roleId] of Object.entries(ROLES)) {
    if (other !== plan && roleId) {
      await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${roleId}`, { method: "DELETE" });
    }
  }
  const add = await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${ROLES[plan]}`, { method: "PUT" });
  if (add.status === 204) return "added";
  console.error("giveRole: add role failed (is the bot's role above the plan roles?)", discordId, plan, add.status, await add.text().catch(() => ""));
  return "failed";
}

/** Removes every plan role. True when they're all gone (or the member left). */
async function removeRoles(discordId: string): Promise<boolean> {
  let allGone = true;
  for (const roleId of Object.values(ROLES)) {
    if (!roleId) continue;
    const res = await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${roleId}`, { method: "DELETE" });
    if (res.status !== 204 && res.status !== 404) allGone = false;
  }
  return allGone;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Sends a DM with an embed and a link button. False if their DMs are closed. */
async function dm(
  discordId: string,
  embed: { title: string; description: string; color?: number },
  button?: { label: string; url: string },
): Promise<boolean> {
  if (!BOT_TOKEN) return false;
  const channel = await discord("/users/@me/channels", {
    method: "POST",
    body: JSON.stringify({ recipient_id: discordId }),
  });
  if (!channel.ok) {
    console.error("Discord open-DM failed", channel.status, await channel.text().catch(() => ""));
    return false;
  }
  const { id } = await channel.json();
  const res = await discord(`/channels/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({
      embeds: [{ color: VIOLET, footer: { text: "Lithium" }, timestamp: new Date().toISOString(), ...embed }],
      components: button
        ? [{ type: 1, components: [{ type: 2, style: 5, label: button.label, url: button.url }] }]
        : [],
    }),
  });
  if (!res.ok) console.error("Discord send-DM failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}

function activatedMessage(plan: string, expiresAt: string | null, role: RoleResult) {
  const name = PLAN_NAMES[plan] ?? plan;
  const until = expiresAt ? `It's active until **${fmtDate(expiresAt)}**.` : "It never expires.";
  const roleLine = role === "added"
    ? `You now have the **${name}** role in our server.`
    : "Your role will be added as soon as you're in our server.";
  return {
    embed: { title: `✅ ${name} activated`, description: `Thanks for your purchase! ${until}\n${roleLine}` },
    button: { label: "Open dashboard", url: `${SITE_URL}/dashboard` },
  };
}
// ---------------------------------------------------------------------------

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
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

const MESSAGES: Record<string, string> = {
  KEY_INVALID: "That key doesn't exist. Check it against your Discord DM or the receipt email.",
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, "SERVER");

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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
  const expiresAt = (row.r_expires_at as string | null) ?? null;

  const role = await giveRole(discordId, plan, accessToken);
  if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user.id);

  const msg = activatedMessage(plan, expiresAt, role);
  background(dm(discordId, msg.embed, msg.button));

  return reply(req, {
    ok: true,
    plan,
    plan_name: PLAN_NAMES[plan],
    expires_at: expiresAt,
    previous_plan: row.r_previous_plan,
    role,
  });
});
