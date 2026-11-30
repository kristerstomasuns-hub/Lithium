// =============================================================================
// komerza-delivery — Supabase Edge Function (Komerza "Dynamic Delivery")
//
// Komerza calls this when an order is paid. For each unit bought we create a
// licence key and return it (Komerza shows it on the order page and emails it).
//
// If the buyer paid with the same email as their Lithium (Discord) account,
// the bot also DMs them the key. Either way they redeem it on the dashboard,
// which starts the plan and gives the Discord role. Unused keys never expire,
// so a key can also be gifted.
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

const PLANS = new Set(["starter", "pro", "lifetime"]);
const SALES_CHANNEL_ID = Deno.env.get("DISCORD_SALES_CHANNEL_ID") ?? "1542554204307193977";

function maskEmail(email: string | null): string {
  if (!email) return "unknown";
  const at = email.indexOf("@");
  return at > 1 ? email[0] + "•••" + email.slice(at) : email;
}

function money(amount: unknown, currency: unknown): string {
  const n = Number(amount);
  if (!isFinite(n)) return "—";
  const cur = String(currency || "USD").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n);
  } catch {
    return `${n.toFixed(2)} ${cur}`;
  }
}

/** Posts a "new purchase" message to the sales channel. */
async function announceSale(info: {
  plan: string;
  quantity: number;
  discordId: string | null;
  email: string | null;
  total: unknown;
  currency: unknown;
  orderId: string | null;
}): Promise<boolean> {
  if (!BOT_TOKEN || !SALES_CHANNEL_ID) return false;
  const name = PLAN_NAMES[info.plan] ?? info.plan;
  const buyer = info.discordId ? `<@${info.discordId}>` : `Not linked (${maskEmail(info.email)})`;
  const unix = Math.floor(Date.now() / 1000);
  // Discord shows <t:…> in each reader's own time zone.
  const when = `<t:${unix}:f> (<t:${unix}:R>)`;
  const plural = info.quantity > 1 ? ` × ${info.quantity}` : "";
  const res = await discord(`/channels/${SALES_CHANNEL_ID}/messages`, {
    method: "POST",
    body: JSON.stringify({
      allowed_mentions: { parse: [] }, // show the name, don't ping anyone
      content: `🛒 ${buyer} bought **${name}**${plural} · <t:${unix}:f>`,
      embeds: [{
        title: "🛒 New purchase",
        color: VIOLET,
        fields: [
          { name: "Buyer", value: buyer, inline: true },
          { name: "Plan", value: `${name}${plural}`, inline: true },
          { name: "Paid", value: money(info.total, info.currency), inline: true },
          { name: "When", value: when, inline: false },
          { name: "Order", value: info.orderId ? `\`${info.orderId}\`` : "—", inline: false },
        ],
        footer: { text: "Lithium" },
        timestamp: new Date().toISOString(),
      }],
    }),
  });
  if (!res.ok) console.error("Sales channel post failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}
const DURATIONS: Record<string, string> = { starter: "7-day", pro: "30-day", lifetime: "lifetime" };

function keyMessage(plan: string, keys: string[]) {
  const name = PLAN_NAMES[plan] ?? plan;
  const list = keys.map((k) => "`" + k + "`").join("\n");
  return {
    embed: {
      title: `🎉 Thanks for buying ${name}!`,
      description:
        `Here's your key${keys.length > 1 ? "s" : ""}:\n${list}\n\n` +
        `Redeem it on your dashboard to start your ${DURATIONS[plan] ?? ""} plan and get the **${name}** role. ` +
        "Keys don't expire until they're redeemed, so you can also gift one.",
    },
    button: { label: "Redeem now", url: `${SITE_URL}/dashboard` },
  };
}
const SECRETS = (Deno.env.get("KOMERZA_WEBHOOK_SECRETS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** Komerza metadata may arrive as an object or as a JSON string. */
function readMeta(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object") return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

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

  type Meta = Record<string, unknown> | string | null | undefined;
  let payload: {
    lineItemId?: string;
    quantity?: number;
    metadata?: Meta;
    order?: {
      id?: string;
      totalPrice?: number | string;
      currency?: string;
      customer?: { email?: string; name?: string };
      metadata?: Meta;
    };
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

  // 2) Who bought it? First the Lithium account our checkout button tagged the
  //    order with (metadata), then the buyer's email. DM them the key(s).
  const meta = readMeta(payload.metadata) ?? readMeta(payload.order?.metadata);
  console.log("komerza-delivery order", payload.order?.id, "metadata:", meta ? Object.keys(meta).join(",") : "none");
  let account: { user_id: string; discord_id: string } | null = null;
  const taggedUser = typeof meta?.lithium_user === "string" ? meta.lithium_user : "";
  if (/^[0-9a-f-]{36}$/i.test(taggedUser)) {
    const { data: found, error: e } = await admin.rpc("find_discord_user_by_id", { p_user: taggedUser });
    if (e) console.error("find_discord_user_by_id failed (re-run the SQL file?)", e.message);
    account = Array.isArray(found) && found.length ? found[0] : null;
  }
  if (!account && email) {
    const { data: found, error: e } = await admin.rpc("find_discord_user_by_email", { p_email: email });
    if (e) console.error("find_discord_user_by_email failed (re-run the SQL file?)", e.message);
    account = Array.isArray(found) && found.length ? found[0] : null;
  }
  console.log("komerza-delivery buyer:", account ? `discord ${account.discord_id}` : "not matched to an account");
  if (account?.user_id) {
    // Remember who bought these keys, so unused ones show on their dashboard.
    const { error: e } = await admin.from("license_keys").update({ buyer_user: account.user_id }).in("key", keys).is("buyer_user", null);
    if (e) console.error("saving buyer_user failed (re-run the SQL file?)", e.message);
  }
  if (account?.discord_id) {
    const discordId = account.discord_id;
    background((async () => {
      // Claim keys not DMed yet, so a Komerza retry never DMs twice.
      const { data: claimed, error: claimError } = await admin
        .from("license_keys")
        .update({ dm_sent_at: new Date().toISOString() })
        .in("key", keys)
        .is("dm_sent_at", null)
        .select("key");
      if (claimError) console.error("marking key as DMed failed (re-run the SQL file?)", claimError.message);
      const toSend = (claimed ?? []).map((k: { key: string }) => k.key);
      if (!toSend.length) return;
      const msg = keyMessage(plan, toSend);
      const sent = await dm(discordId, msg.embed, msg.button);
      console.log("komerza-delivery DM to", discordId, sent ? "sent" : "FAILED (bot token, not in a shared server, or DMs closed)");
      if (!sent) {
        // DMs closed: un-claim so it isn't marked as delivered.
        await admin.from("license_keys").update({ dm_sent_at: null }).in("key", toSend);
      }
    })());
  }

  // 3) Tell the team in the sales channel (once per order line).
  background((async () => {
    const { data: claimed, error: claimError } = await admin
      .from("license_keys")
      .update({ sale_announced_at: new Date().toISOString() })
      .eq("key", keys[0])
      .is("sale_announced_at", null)
      .select("key");
    if (claimError) {
      console.error("Sales post skipped: re-run the SQL file (sale_announced_at missing?)", claimError.message);
      return;
    }
    if (!claimed?.length) {
      console.log("Sales post: already announced for this order");
      return;
    }
    const ok = await announceSale({
      plan,
      quantity,
      discordId: account?.discord_id ?? null,
      email,
      total: payload.order?.totalPrice,
      currency: payload.order?.currency,
      orderId: payload.order?.id ?? null,
    });
    console.log("Sales post to channel", SALES_CHANNEL_ID, ok ? "sent" : "FAILED");
    if (!ok) await admin.from("license_keys").update({ sale_announced_at: null }).eq("key", keys[0]);
  })());

  const items = keys.map((key) => `${key} (redeem it at ${SITE_URL}/dashboard while signed in with Discord)`);
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
