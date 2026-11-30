// =============================================================================
// discord-interactions — Supabase Edge Function (Discord "Interactions Endpoint")
//
// Powers the account panel: Link · Purchase · Redeem · Reset · Stats buttons,
// and the admin-only /panel command that posts the panel in a channel.
//
// Setup:
//  1. Deploy with JWT verification OFF.
//  2. Secrets: DISCORD_PUBLIC_KEY, DISCORD_APP_ID (+ the Discord secrets the
//     other functions already use).
//  3. Discord Developer Portal → General Information → Interactions Endpoint URL:
//     https://<project>.supabase.co/functions/v1/discord-interactions
//  4. Register /panel once by opening in a browser:
//     https://<project>.supabase.co/functions/v1/discord-interactions?setup=<CRON_SECRET>
//  5. Type /panel in the channel where the panel should live.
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


const PUBLIC_KEY = Deno.env.get("DISCORD_PUBLIC_KEY") ?? "";
const APP_ID = Deno.env.get("DISCORD_APP_ID") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const PANEL_IMAGE = `${SITE_URL}/logo-server.png`;
/* "Link" opens Discord's authorize screen for our app (via Supabase) and lands
   the user on their dashboard signed in, with their account created/linked. */
const LINK_URL = `${Deno.env.get("SUPABASE_URL")}/auth/v1/authorize?provider=discord` +
  `&redirect_to=${encodeURIComponent(`${SITE_URL}/account.html`)}` +
  `&scopes=${encodeURIComponent("identify email guilds.join")}`;
const EPHEMERAL = 64;

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

// ---------------------------------------------------------------------------
// Signature check (Discord requires this, and rejects the URL without it)
// ---------------------------------------------------------------------------
function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

let publicKeyPromise: Promise<CryptoKey> | null = null;
async function verify(req: Request, raw: string): Promise<boolean> {
  const sig = req.headers.get("X-Signature-Ed25519") ?? "";
  const ts = req.headers.get("X-Signature-Timestamp") ?? "";
  if (!PUBLIC_KEY || !/^[0-9a-f]{128}$/i.test(sig) || !ts) return false;
  publicKeyPromise ??= crypto.subtle.importKey("raw", hexToBytes(PUBLIC_KEY), { name: "Ed25519" }, false, ["verify"]);
  try {
    return await crypto.subtle.verify(
      "Ed25519",
      await publicKeyPromise,
      hexToBytes(sig),
      new TextEncoder().encode(ts + raw),
    );
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

type Embed = { title?: string; description?: string; color?: number; fields?: unknown[]; thumbnail?: unknown; footer?: unknown };
type Button = { label: string; url?: string; custom_id?: string; style?: number; emoji?: unknown };

function row(buttons: Button[]) {
  return {
    type: 1,
    components: buttons.map((b) =>
      b.url
        ? { type: 2, style: 5, label: b.label, url: b.url, emoji: b.emoji }
        : { type: 2, style: b.style ?? 3, label: b.label, custom_id: b.custom_id, emoji: b.emoji }
    ),
  };
}

function privateReply(embed: Embed, buttons: Button[] = []) {
  return json({
    type: 4,
    data: { flags: EPHEMERAL, embeds: [{ color: VIOLET, ...embed }], components: buttons.length ? [row(buttons)] : [] },
  });
}

/** For slower work: show "thinking…" now, then fill in the answer. */
function deferPrivate(token: string, work: () => Promise<{ embed: Embed; buttons?: Button[] }>) {
  background((async () => {
    let result: { embed: Embed; buttons?: Button[] };
    try {
      result = await work();
    } catch (e) {
      console.error("panel action failed", e);
      result = { embed: { title: "Something went wrong", description: "Try again in a minute." } };
    }
    await discord(`/webhooks/${APP_ID}/${token}/messages/@original`, {
      method: "PATCH",
      body: JSON.stringify({
        embeds: [{ color: VIOLET, ...result.embed }],
        components: result.buttons?.length ? [row(result.buttons)] : [],
      }),
    });
  })());
  return json({ type: 5, data: { flags: EPHEMERAL } });
}

// ---------------------------------------------------------------------------
// Account helpers
// ---------------------------------------------------------------------------
async function accountFor(discordId: string): Promise<string | null> {
  const { data } = await admin.rpc("find_user_by_discord_id", { p_discord: discordId });
  return Array.isArray(data) && data.length ? data[0].user_id : null;
}

const signInButton: Button = { label: "Sign in on the website", url: `${SITE_URL}/login` };
const noAccount = {
  embed: {
    title: "No Lithium account yet",
    description: "Sign in on the website with this Discord account once. Your account is created automatically, then come back here.",
  },
  buttons: [signInButton],
};

function daysLeft(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

function untilText(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h` : `${Math.max(1, h)}h`;
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------
function panelMessage() {
  return {
    embeds: [{
      color: VIOLET,
      title: "Lithium Account",
      description:
        "Manage your Lithium account from Discord.\n\n" +
        "**Link** connect Discord • **Purchase** buy access • **Redeem** activate a key\n" +
        "**Reset** reset your HWID • **Stats** view your plan",
      thumbnail: { url: PANEL_IMAGE },
    }],
    components: [row([
      { label: "Link", url: LINK_URL },
      { label: "Purchase", url: `${SITE_URL}/#pricing` },
      { label: "Redeem", custom_id: "panel:redeem" },
      { label: "Reset", custom_id: "panel:reset" },
      { label: "Stats", custom_id: "panel:stats" },
    ])],
  };
}

async function handleButton(id: string, discordId: string, token: string): Promise<Response> {
  switch (id) {
    case "panel:link":
      return deferPrivate(token, async () => {
        const user = await accountFor(discordId);
        if (!user) {
          return {
            embed: {
              title: "Link your Discord",
              description: "Sign in on the website with Discord. That creates your Lithium account and links it to this Discord automatically.",
            },
            buttons: [signInButton],
          };
        }
        return {
          embed: { title: "✅ Linked", description: "This Discord is linked to your Lithium account." },
          buttons: [{ label: "Open dashboard", url: `${SITE_URL}/dashboard` }],
        };
      });

    case "panel:purchase":
      return privateReply(
        {
          title: "Purchase",
          description:
            "**Starter** $5 · 7 days\n**Pro** $10 · 30 days\n**Lifetime** $20 · forever\n\n" +
            "Checkout opens on the website. Your key is DMed to you after paying.",
        },
        [
          { label: "Starter", url: `${SITE_URL}/login?plan=starter` },
          { label: "Pro", url: `${SITE_URL}/login?plan=pro` },
          { label: "Lifetime", url: `${SITE_URL}/login?plan=lifetime` },
        ],
      );

    case "panel:redeem":
      return json({
        type: 9,
        data: {
          custom_id: "modal:redeem",
          title: "Redeem a key",
          components: [{
            type: 1,
            components: [{
              type: 4,
              custom_id: "key",
              label: "License key",
              style: 1,
              min_length: 20,
              max_length: 40,
              placeholder: "LITH-XXXXX-XXXXX-XXXXX-XXXXX",
              required: true,
            }],
          }],
        },
      });

    case "panel:reset":
      return deferPrivate(token, async () => {
        const user = await accountFor(discordId);
        if (!user) return noAccount;
        const { data, error } = await admin.rpc("reset_hwid_for", { p_user: user });
        const r = Array.isArray(data) ? data[0] : data;
        if (error || !r) throw error ?? new Error("no result");
        if (r.ok) {
          return {
            embed: {
              title: "✅ HWID reset",
              description: `Open Lithium on your new PC to link it. Next reset available in **3 days**.`,
            },
          };
        }
        const why: Record<string, string> = {
          COOLDOWN: `You can reset again in **${r.next_reset_at ? untilText(r.next_reset_at) : "a while"}**.`,
          NO_DEVICE: "No PC is linked yet, so there's nothing to reset.",
          NO_PLAN: "You need an active plan to reset your HWID.",
        };
        return { embed: { title: "Can't reset right now", description: why[r.reason] ?? "Try again later." } };
      });

    case "panel:stats":
      return deferPrivate(token, async () => {
        const user = await accountFor(discordId);
        if (!user) return noAccount;
        const { data: e } = await admin
          .from("entitlements")
          .select("plan, expires_at, role_synced, hwid_bound_at, hwid_reset_at")
          .eq("user_id", user)
          .maybeSingle();
        const active = e && (!e.expires_at || new Date(e.expires_at) > new Date());
        if (!active) {
          return {
            embed: { title: "Your stats", description: "**Plan:** none yet\nPick a plan with **Purchase**, or redeem a key with **Redeem**." },
          };
        }
        const name = PLAN_NAMES[e.plan] ?? e.plan;
        const fields = [
          { name: "Plan", value: name, inline: true },
          {
            name: "Ends",
            value: e.expires_at ? `${fmtDate(e.expires_at)} · ${daysLeft(e.expires_at)} days left` : "Never",
            inline: true,
          },
          { name: "Role", value: e.plan === "free" ? "None on Free" : e.role_synced ? `✅ ${name}` : "Pending", inline: true },
          { name: "PC (HWID)", value: e.hwid_bound_at ? `Linked since ${fmtDate(e.hwid_bound_at)}` : "Not linked yet", inline: true },
        ];
        if (e.hwid_reset_at) {
          const next = new Date(new Date(e.hwid_reset_at).getTime() + 3 * 86400000).toISOString();
          fields.push({
            name: "Next HWID reset",
            value: new Date(next) > new Date() ? `in ${untilText(next)}` : "Available now",
            inline: true,
          });
        }
        return { embed: { title: "Your stats", fields } };
      });
  }
  return privateReply({ title: "Unknown button" });
}

async function handleRedeem(key: string, discordId: string, token: string): Promise<Response> {
  return deferPrivate(token, async () => {
    const clean = key.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^LITH/, "");
    const full = clean.length === 20 ? "LITH-" + clean.match(/.{5}/g)!.join("-") : "";
    if (!full) {
      return { embed: { title: "That doesn't look like a key", description: "Keys look like `LITH-XXXXX-XXXXX-XXXXX-XXXXX`." } };
    }
    const user = await accountFor(discordId);
    if (!user) return noAccount;

    const { data, error } = await admin.rpc("redeem_license_key", { p_key: full, p_user: user, p_discord: discordId });
    if (error) {
      const msg: Record<string, string> = {
        KEY_INVALID: "That key doesn't exist. Check it against your purchase DM or email.",
        KEY_USED: "That key has already been redeemed.",
        ALREADY_LIFETIME: "You already have Lifetime, so the key wasn't used. Keep it or gift it.",
      };
      const code = Object.keys(msg).find((c) => error.message.includes(c));
      if (!code) console.error("redeem from panel failed", error.message);
      return { embed: { title: "Couldn't redeem", description: code ? msg[code] : "Something went wrong. Try again in a minute." } };
    }
    const r = Array.isArray(data) ? data[0] : data;
    const role = await giveRole(discordId, r.r_plan);
    if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user);
    const msg = activatedMessage(r.r_plan, r.r_expires_at ?? null, role);
    return { embed: msg.embed, buttons: [msg.button] };
  });
}

// ---------------------------------------------------------------------------
// One-time setup: register /panel (admin only)
// ---------------------------------------------------------------------------
async function registerCommands(): Promise<Response> {
  if (!APP_ID) return new Response("Set the DISCORD_APP_ID secret first.", { status: 500 });
  const res = await discord(`/applications/${APP_ID}/guilds/${GUILD_ID}/commands`, {
    method: "PUT",
    body: JSON.stringify([{
      name: "panel",
      description: "Post the Lithium account panel in this channel",
      type: 1,
      default_member_permissions: "8", // Administrator only
      dm_permission: false,
    }]),
  });
  const text = await res.text();
  return new Response(res.ok ? "✅ /panel registered. Type /panel in your server." : `Discord said ${res.status}: ${text}`, {
    status: res.ok ? 200 : 500,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

// ---------------------------------------------------------------------------
Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    if (CRON_SECRET && url.searchParams.get("setup") === CRON_SECRET) return await registerCommands();
    return new Response("Lithium interactions endpoint", { status: 200 });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await verify(req, raw))) return new Response("Invalid request signature", { status: 401 });

  const i = JSON.parse(raw);
  if (i.type === 1) return json({ type: 1 }); // PING

  const discordId: string = i.member?.user?.id ?? i.user?.id ?? "";

  // /panel → post the panel in this channel
  if (i.type === 2 && i.data?.name === "panel") {
    // Discord hides /panel from non-admins, but server admins can change that in
    // Integrations, so check here too: Administrator (0x8) or Manage Server (0x20).
    let perms = 0n;
    try { perms = BigInt(i.member?.permissions ?? "0"); } catch { perms = 0n; }
    if ((perms & 0x8n) === 0n && (perms & 0x20n) === 0n) {
      return privateReply({ title: "Admins only", description: "Only server admins can post the panel." });
    }
    const res = await discord(`/channels/${i.channel_id}/messages`, { method: "POST", body: JSON.stringify(panelMessage()) });
    if (!res.ok) console.error("posting panel failed", res.status, await res.text().catch(() => ""));
    return privateReply({
      title: res.ok ? "Panel posted ✅" : "Couldn't post the panel",
      description: res.ok
        ? "You can delete and re-post it anytime with /panel."
        : "Give the bot View Channel, Send Messages and Embed Links in this channel.",
    });
  }

  // Button clicks
  if (i.type === 3 && typeof i.data?.custom_id === "string") {
    return await handleButton(i.data.custom_id, discordId, i.token);
  }

  // Redeem pop-up submitted
  if (i.type === 5 && i.data?.custom_id === "modal:redeem") {
    const key = i.data.components?.[0]?.components?.[0]?.value ?? "";
    return await handleRedeem(String(key), discordId, i.token);
  }

  return privateReply({ title: "Not supported" });
});
