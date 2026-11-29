// =============================================================================
// komerza-delivery — Supabase Edge Function (Komerza "Dynamic Delivery")
//
// Komerza calls this when an order is paid. For each unit bought we create a
// licence key and return it (Komerza shows it on the order page and emails it).
//
// If the buyer paid with the same email as their Lithium (Discord) account,
// the plan is activated straight away, the Discord role is given and the bot
// DMs them — no key to type. Otherwise they redeem the emailed key on the
// dashboard.
//
// One URL per product variant in Komerza, with the plan at the end:
//   https://<project>.supabase.co/functions/v1/komerza-delivery?plan=starter
//   …?plan=pro   …?plan=lifetime
// or, if the query string gets dropped:
//   https://<project>.supabase.co/functions/v1/komerza-delivery/starter   …/pro   …/lifetime
//
// Secrets: KOMERZA_WEBHOOK_SECRETS (comma-separated if each variant has its
//          own), plus the Discord secrets used by the other functions.
// Deploy with JWT verification OFF; the X-Signature check keeps it private.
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
const PLAN_NAMES: Record<string, string> = { starter: "Starter", pro: "Pro", lifetime: "Lifetime" };
const VIOLET = 0x8b5cf6;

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
  for (const [other, roleId] of Object.entries(ROLES)) {
    if (other !== plan && roleId) {
      await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${roleId}`, { method: "DELETE" });
    }
  }
  const add = await discord(`/guilds/${GUILD_ID}/members/${discordId}/roles/${ROLES[plan]}`, { method: "PUT" });
  return add.status === 204 ? "added" : "failed";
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
  if (!channel.ok) return false;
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
    button: { label: "Open dashboard", url: `${SITE_URL}/account.html` },
  };
}
// ---------------------------------------------------------------------------

const PLANS = new Set(["starter", "pro", "lifetime"]);
const SECRETS = (Deno.env.get("KOMERZA_WEBHOOK_SECRETS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison of two hex strings (case-insensitive). */
function sameHex(a: string, b: string): boolean {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signatureOk(raw: string, header: string | null): Promise<boolean> {
  if (!header || SECRETS.length === 0) return false;
  const given = header.trim().replace(/^sha256=/i, "");
  for (const secret of SECRETS) {
    if (sameHex(await hmacHex(secret, raw), given)) return true;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await signatureOk(raw, req.headers.get("X-Signature")))) {
    return new Response("Invalid signature", { status: 401 });
  }

  // Plan from ?plan=pro, or from the path: /komerza-delivery/pro
  const reqUrl = new URL(req.url);
  const lastSegment = reqUrl.pathname.split("/").filter(Boolean).pop() ?? "";
  const plan = (reqUrl.searchParams.get("plan") ?? (PLANS.has(lastSegment.toLowerCase()) ? lastSegment : ""))
    .toLowerCase();
  if (!PLANS.has(plan)) {
    console.error("komerza-delivery: missing or unknown ?plan= in the webhook URL");
    return new Response("Unknown plan", { status: 400 });
  }

  let payload: {
    lineItemId?: string;
    quantity?: number;
    order?: { id?: string; customer?: { email?: string } };
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const lineItem = String(payload.lineItemId ?? "");
  const quantity = Math.max(1, Math.min(100, Number(payload.quantity) || 1));
  const email = payload.order?.customer?.email ?? null;
  if (!lineItem) return new Response("Missing lineItemId", { status: 400 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // 1) Keys for this order line (same keys again if Komerza retries)
  const { data, error } = await admin.rpc("issue_license_keys", {
    p_plan: plan,
    p_count: quantity,
    p_line_item: lineItem,
    p_order: payload.order?.id ?? null,
    p_email: email,
  });
  if (error) {
    console.error("issue_license_keys failed", error);
    return new Response("Could not issue keys", { status: 500 }); // Komerza retries
  }
  const keys = (data as unknown[]).map((row) =>
    typeof row === "string" ? row : (row as Record<string, string>).issue_license_keys
  );

  // 2) Buyer has a Lithium account with this email? Activate it for them now.
  const activated = new Set<string>();
  let account: { user_id: string; discord_id: string } | null = null;
  let result: { plan: string; expires: string | null } | null = null;

  if (email) {
    const { data: found } = await admin.rpc("find_discord_user_by_email", { p_email: email });
    account = Array.isArray(found) && found.length ? found[0] : null;
  }
  if (account?.discord_id) {
    for (const key of keys) {
      const { data: r, error: e } = await admin.rpc("redeem_license_key", {
        p_key: key,
        p_user: account.user_id,
        p_discord: account.discord_id,
      });
      if (!e) {
        const row = Array.isArray(r) ? r[0] : r;
        result = { plan: row.r_plan, expires: row.r_expires_at ?? null };
        activated.add(key);
      } else if (e.message.includes("KEY_USED")) {
        // Komerza retry: this key was already activated for them on the first try.
        const { data: k } = await admin.from("license_keys").select("redeemed_by").eq("key", key).maybeSingle();
        if (k?.redeemed_by === account.user_id) activated.add(key);
      }
      // ALREADY_LIFETIME: leave the key unused so they can keep or gift it.
    }
  }

  // 3) Role + DM in the background so Komerza gets its answer quickly.
  if (account?.discord_id && result) {
    const { discord_id, user_id } = account;
    const { plan: finalPlan, expires } = result;
    background((async () => {
      const role = await giveRole(discord_id, finalPlan);
      if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user_id);
      const msg = activatedMessage(finalPlan, expires, role);
      await dm(discord_id, msg.embed, msg.button);
    })());
  }

  const items = keys.map((key) =>
    activated.has(key)
      ? `${key} (already activated on your Lithium account. Nothing else to do.)`
      : `${key} (redeem it at ${SITE_URL}/account.html while signed in with Discord)`
  );
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
