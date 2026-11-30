// =============================================================================
// discord-interactions — Supabase Edge Function (Discord "Interactions Endpoint")
//
// The Lithium panel (Components V2) and support tickets:
//   /panel (admins)      posts the panel: help menu + Redeem · My account · Open ticket · Website
//   My account           private card: plan, time left, PC, with Renew / Reset HWID
//   Redeem key           pop-up form for a key
//   Open ticket          pop-up form (problem type, description, files, consent)
//                        → private ticket channel, first answer from the AI (if set up)
//   In a ticket          Reply (talk to the AI) · Talk to a human · Close ticket
// Buttons from the old panel (panel:redeem / panel:reset / panel:stats / panel:link) still work.
//
// Setup:
//  1. Deploy with JWT verification OFF.
//  2. Secrets: DISCORD_PUBLIC_KEY, DISCORD_APP_ID (+ the Discord secrets the other functions use).
//     Tickets (optional):
//       DISCORD_TICKET_CATEGORY_ID   category new ticket channels go in
//       DISCORD_STAFF_ROLE_ID        role that sees every ticket and gets pinged for "Talk to a human"
//       DISCORD_TICKET_LOG_ID        channel that gets a transcript when a ticket closes
//     AI answers (optional; without these a ticket just waits for staff):
//       AI_API_KEY                   key for an OpenAI-compatible API (DeepSeek, OpenAI, …)
//       AI_BASE_URL                  default https://api.deepseek.com
//       AI_MODEL                     default deepseek-chat
//       AI_MAX_REPLIES               AI answers per ticket, default 15
//       SUPPORT_NOTES                optional extra product notes / known fixes for the AI
//  3. The bot needs Manage Channels (for tickets) on top of Manage Roles.
//  4. Developer Portal → General Information → Interactions Endpoint URL:
//     https://<project>.supabase.co/functions/v1/discord-interactions
//  5. Register /panel once by opening in a browser:
//     https://<project>.supabase.co/functions/v1/discord-interactions?setup=<CRON_SECRET>
//  6. Type /panel in the channel where the panel should live.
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
const DISCORD_INVITE = Deno.env.get("DISCORD_INVITE") ?? "https://discord.gg/projectlithium";
/* "Link" opens Discord's authorize screen for our app (via Supabase) and lands
   the user on their dashboard signed in, with their account created/linked. */
const LINK_URL = `${Deno.env.get("SUPABASE_URL")}/auth/v1/authorize?provider=discord` +
  `&redirect_to=${encodeURIComponent(`${SITE_URL}/account.html`)}` +
  `&scopes=${encodeURIComponent("identify email guilds.join")}`;

const TICKET_CATEGORY = Deno.env.get("DISCORD_TICKET_CATEGORY_ID") ?? "";
const STAFF_ROLE = Deno.env.get("DISCORD_STAFF_ROLE_ID") ?? "";
const TICKET_LOG = Deno.env.get("DISCORD_TICKET_LOG_ID") ?? "";
const AI_KEY = Deno.env.get("AI_API_KEY") ?? "";
const AI_BASE = (Deno.env.get("AI_BASE_URL") ?? "https://api.deepseek.com").replace(/\/+$/, "");
const AI_MODEL = Deno.env.get("AI_MODEL") ?? "deepseek-chat";
const AI_MAX_REPLIES = Number(Deno.env.get("AI_MAX_REPLIES") ?? "15") || 15;
const SUPPORT_NOTES = Deno.env.get("SUPPORT_NOTES") ?? "";

const EPHEMERAL = 64;
const V2 = 1 << 15; // IS_COMPONENTS_V2
const TOPIC_PREFIX = "lithium-ticket";

// Component types
const C = {
  ROW: 1, BUTTON: 2, STRING_SELECT: 3, TEXT_INPUT: 4, SECTION: 9, TEXT: 10, THUMB: 11,
  GALLERY: 12, FILE: 13, SEPARATOR: 14, CONTAINER: 17, LABEL: 18, UPLOAD: 19, RADIO: 21, CHECKBOX: 23,
} as const;
const STYLE = { PRIMARY: 1, SECONDARY: 2, SUCCESS: 3, DANGER: 4, LINK: 5 } as const;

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
    return await crypto.subtle.verify("Ed25519", await publicKeyPromise, hexToBytes(sig), new TextEncoder().encode(ts + raw));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Components V2 building blocks
// ---------------------------------------------------------------------------
// deno-lint-ignore no-explicit-any
type Comp = Record<string, any>;
type Btn = { label: string; id?: string; url?: string; style?: number; emoji?: string; disabled?: boolean };

const text = (content: string): Comp => ({ type: C.TEXT, content });
const sep = (divider = true, spacing = 1): Comp => ({ type: C.SEPARATOR, divider, spacing });
function button(b: Btn): Comp {
  const base: Comp = { type: C.BUTTON, label: b.label, disabled: !!b.disabled };
  if (b.emoji) base.emoji = { name: b.emoji };
  return b.url ? { ...base, style: STYLE.LINK, url: b.url } : { ...base, style: b.style ?? STYLE.SECONDARY, custom_id: b.id };
}
const buttons = (list: Btn[]): Comp => ({ type: C.ROW, components: list.map(button) });
/** Text on the left, a button (or nothing) on the right. */
function section(lines: string[], accessory?: Btn): Comp {
  if (!accessory) return text(lines.join("\n"));
  return { type: C.SECTION, components: lines.slice(0, 3).map(text), accessory: button(accessory) };
}
const card = (children: Comp[], accent = VIOLET): Comp => ({ type: C.CONTAINER, accent_color: accent, components: children });

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

/** Private card shown only to the person who clicked. */
const privateCard = (children: Comp[], accent?: number) =>
  json({ type: 4, data: { flags: EPHEMERAL | V2, components: [card(children, accent)] } });

const notice = (title: string, body: string, extra: Comp[] = []) => [text(`### ${title}\n${body}`), ...extra];

/** For slower work: show "thinking…" now, then fill in a private card. */
function deferCard(token: string, work: () => Promise<Comp[]>) {
  background((async () => {
    let children: Comp[];
    try {
      children = await work();
    } catch (e) {
      console.error("panel action failed", e);
      children = notice("Something went wrong", "Try again in a minute.");
    }
    const body = JSON.stringify({ flags: V2, components: [card(children)] });
    const res = await discord(`/webhooks/${APP_ID}/${token}/messages/@original`, { method: "PATCH", body });
    if (!res.ok) {
      // Some clients/messages refuse the V2 flag on an edit: send a fresh private message instead.
      console.error("edit deferred reply failed", res.status, await res.text().catch(() => ""));
      await discord(`/webhooks/${APP_ID}/${token}`, { method: "POST", body: JSON.stringify({ flags: EPHEMERAL | V2, components: [card(children)] }) });
      await discord(`/webhooks/${APP_ID}/${token}/messages/@original`, { method: "DELETE" });
    }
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

type Ent = {
  plan: string; expires_at: string | null; role_synced: boolean;
  hwid_bound_at: string | null; hwid_reset_at: string | null; hwid_last_seen_at?: string | null;
};
async function entitlementFor(userId: string): Promise<Ent | null> {
  const { data } = await admin.from("entitlements")
    .select("plan, expires_at, role_synced, hwid_bound_at, hwid_reset_at, hwid_last_seen_at")
    .eq("user_id", userId).maybeSingle();
  const e = data as Ent | null;
  return e && (!e.expires_at || new Date(e.expires_at) > new Date()) ? e : null;
}

const noAccount = (): Comp[] => notice(
  "No Lithium account yet",
  "Sign in on the website with this Discord account once. Your account is created automatically, then come back here.",
  [buttons([{ label: "Sign in on the website", url: `${SITE_URL}/login`, emoji: "🌐" }])],
);

function daysLeft(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}
function untilText(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h` : `${Math.max(1, h)}h`;
}
const ts = (iso: string, style = "R") => `<t:${Math.floor(new Date(iso).getTime() / 1000)}:${style}>`;
const HWID_COOLDOWN_MS = 3 * 86400000;

// ---------------------------------------------------------------------------
// The panel (one shared message; everything personal is a private reply)
// ---------------------------------------------------------------------------
const HELP_OPTIONS = [
  { value: "account", label: "Check my plan", description: "Plan, time left and linked PC", emoji: { name: "📊" } },
  { value: "redeem", label: "Redeem a key", description: "Start or extend your plan", emoji: { name: "🔑" } },
  { value: "reset", label: "Reset my HWID", description: "Moving Lithium to another PC", emoji: { name: "💻" } },
  { value: "download", label: "Download Lithium", description: "Get the Windows app", emoji: { name: "⬇️" } },
  { value: "buy", label: "Buy a plan", description: "Starter, Pro or Lifetime", emoji: { name: "🛒" } },
  { value: "ticket", label: "Something else", description: "Open a support ticket", emoji: { name: "🎫" } },
];

function panelMessage(): Comp {
  return {
    flags: V2,
    components: [card([
      {
        type: C.SECTION,
        components: [
          text("# Lithium account"),
          text("Manage your plan, keys and PC from here. Everything you open below is only visible to you."),
        ],
        accessory: { type: C.THUMB, media: { url: PANEL_IMAGE }, description: "Lithium" },
      },
      sep(),
      {
        type: C.ROW,
        components: [{
          type: C.STRING_SELECT, custom_id: "panel:help", placeholder: "What do you need help with?",
          min_values: 1, max_values: 1, options: HELP_OPTIONS,
        }],
      },
      buttons([
        { label: "Redeem key", id: "panel:redeem", style: STYLE.PRIMARY, emoji: "🔑" },
        { label: "My account", id: "panel:stats", emoji: "📊" },
        { label: "Open ticket", id: "panel:ticket", emoji: "🎫" },
        { label: "Website", url: SITE_URL, emoji: "🌐" },
      ]),
      text("-# Lithium · support answers in a private ticket"),
    ])],
  };
}

/** The personal "My account" card. */
async function accountCard(discordId: string): Promise<Comp[]> {
  const user = await accountFor(discordId);
  if (!user) return noAccount();
  const e = await entitlementFor(user);
  if (!e) {
    return [
      text("### Your account\nNo active plan yet."),
      sep(),
      text("Pick a plan on the website, or redeem a key you already have."),
      buttons([
        { label: "Redeem key", id: "panel:redeem", style: STYLE.PRIMARY, emoji: "🔑" },
        { label: "See plans", url: `${SITE_URL}/#pricing`, emoji: "🛒" },
      ]),
    ];
  }
  const name = PLAN_NAMES[e.plan] ?? e.plan;
  const planLine = e.expires_at
    ? [`**${name}** · ${daysLeft(e.expires_at)} days left`, `-# Ends ${fmtDate(e.expires_at)} (${ts(e.expires_at)})`]
    : [`**${name}** · never expires`, "-# Lifetime access"];
  const renew: Btn | undefined = e.plan === "lifetime"
    ? undefined
    : { label: "Renew", url: `${SITE_URL}/login?plan=${encodeURIComponent(e.plan === "free" ? "pro" : e.plan)}`, emoji: "🔄" };

  let pcLines: string[];
  let resetBtn: Btn | undefined;
  if (!e.hwid_bound_at) {
    pcLines = ["**No PC linked yet**", "-# The first PC you open Lithium on gets linked"];
  } else {
    const next = e.hwid_reset_at ? new Date(e.hwid_reset_at).getTime() + HWID_COOLDOWN_MS : 0;
    const wait = next - Date.now();
    pcLines = [
      "**PC linked**",
      wait > 0
        ? `-# Next HWID reset ${ts(new Date(next).toISOString())}`
        : `-# Linked since ${fmtDate(e.hwid_bound_at)} · reset available now`,
    ];
    resetBtn = { label: "Reset HWID", id: "panel:reset", emoji: "🖥️", disabled: wait > 0 };
  }
  const roleLine = e.plan === "free" ? "No server role on the Free plan" : e.role_synced ? `**${name}** role in our server` : "Role pending: it's added within 10 minutes";

  return [
    text(`### Your account\n-# ${roleLine}`),
    sep(),
    section(planLine, renew),
    section(pcLines, resetBtn),
    sep(),
    buttons([
      { label: "Redeem key", id: "panel:redeem", emoji: "🔑" },
      { label: "Dashboard", url: `${SITE_URL}/dashboard`, emoji: "🌐" },
    ]),
  ];
}

async function resetCard(discordId: string): Promise<Comp[]> {
  const user = await accountFor(discordId);
  if (!user) return noAccount();
  const { data, error } = await admin.rpc("reset_hwid_for", { p_user: user });
  const r = Array.isArray(data) ? data[0] : data;
  if (error || !r) throw error ?? new Error("no result");
  if (r.ok) return notice("✅ HWID reset", "Open Lithium on your new PC to link it. Your next reset is available in **3 days**.");
  const why: Record<string, string> = {
    COOLDOWN: `You can reset again in **${r.next_reset_at ? untilText(r.next_reset_at) : "a while"}**.`,
    NO_DEVICE: "No PC is linked yet, so there's nothing to reset.",
    NO_PLAN: "You need an active plan to reset your HWID.",
  };
  return notice("Can't reset right now", why[r.reason] ?? "Try again later.");
}

function redeemModal(): Comp {
  return {
    type: 9,
    data: {
      custom_id: "modal:redeem",
      title: "Redeem a key",
      components: [
        text("Your key is in your purchase DM or email. Time stacks on top of a plan you already have."),
        {
          type: C.LABEL, label: "License key", description: "Looks like LITH-XXXXX-XXXXX-XXXXX-XXXXX",
          component: {
            type: C.TEXT_INPUT, custom_id: "key", style: 1, min_length: 20, max_length: 40,
            placeholder: "LITH-XXXXX-XXXXX-XXXXX-XXXXX", required: true,
          },
        },
      ],
    },
  };
}

async function redeemCard(key: string, discordId: string): Promise<Comp[]> {
  const clean = key.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^LITH/, "");
  const full = clean.length === 20 ? "LITH-" + clean.match(/.{5}/g)!.join("-") : "";
  if (!full) return notice("That doesn't look like a key", "Keys look like `LITH-XXXXX-XXXXX-XXXXX-XXXXX`.");
  const user = await accountFor(discordId);
  if (!user) return noAccount();
  const { data, error } = await admin.rpc("redeem_license_key", { p_key: full, p_user: user, p_discord: discordId });
  if (error) {
    const msg: Record<string, string> = {
      KEY_INVALID: "That key doesn't exist. Check it against your purchase DM or email.",
      KEY_USED: "That key has already been redeemed.",
      ALREADY_LIFETIME: "You already have Lifetime, so the key wasn't used. Keep it or gift it.",
    };
    const code = Object.keys(msg).find((c) => error.message.includes(c));
    if (!code) console.error("redeem from panel failed", error.message);
    return notice("Couldn't redeem", code ? msg[code] : "Something went wrong. Try again in a minute.");
  }
  const r = Array.isArray(data) ? data[0] : data;
  const role = await giveRole(discordId, r.r_plan);
  if (role === "added") await admin.from("entitlements").update({ role_synced: true }).eq("user_id", user);
  const m = activatedMessage(r.r_plan, r.r_expires_at ?? null, role);
  return notice(m.embed.title, m.embed.description, [buttons([{ label: m.button.label, url: m.button.url, emoji: "🌐" }])]);
}

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------
const PROBLEMS: Record<string, { label: string; description: string }> = {
  app: { label: "App won't open or crashes", description: "Errors, freezes, antivirus" },
  key: { label: "Key or plan problem", description: "Redeem, expiry, HWID" },
  pay: { label: "Payment or checkout", description: "Paid but no key, refunds" },
  other: { label: "Something else", description: "Anything not listed" },
};

function ticketModal(): Comp {
  return {
    type: 9,
    data: {
      custom_id: "modal:ticket",
      title: "Open a support ticket",
      components: [
        {
          type: C.LABEL, label: "Problem type", description: "Pick the closest one",
          component: {
            type: C.RADIO, custom_id: "kind", required: true,
            options: Object.entries(PROBLEMS).map(([value, p]) => ({ value, ...p })),
          },
        },
        {
          type: C.LABEL, label: "Describe the problem", description: "What happened, and what you tried",
          component: {
            type: C.TEXT_INPUT, custom_id: "details", style: 2, min_length: 10, max_length: 1500, required: true,
            placeholder: "It closes right after I open it…",
          },
        },
        {
          type: C.LABEL, label: "Screenshot or log file", description: "Optional, up to 3 files",
          component: { type: C.UPLOAD, custom_id: "files", min_values: 0, max_values: 3, required: false },
        },
        {
          type: C.LABEL, label: "Share my plan and PC status",
          description: "Lets support (and the AI) see your plan and whether a PC is linked",
          component: { type: C.CHECKBOX, custom_id: "share", default: true },
        },
      ],
    },
  };
}

type Topic = { owner: string; ai: boolean };
const topicText = (t: Topic) => `${TOPIC_PREFIX}:${t.owner}:ai=${t.ai ? "on" : "off"}`;
function parseTopic(topic: string | null | undefined): Topic | null {
  const m = /^lithium-ticket:(\d{5,25}):ai=(on|off)/.exec(topic ?? "");
  return m ? { owner: m[1], ai: m[2] === "on" } : null;
}

async function openTicketFor(discordId: string): Promise<string | null> {
  const res = await discord(`/guilds/${GUILD_ID}/channels`);
  if (!res.ok) return null;
  const list = await res.json() as { id: string; topic?: string | null }[];
  return list.find((c) => parseTopic(c.topic)?.owner === discordId)?.id ?? null;
}

const VIEW = 1 << 10, SEND = 1 << 11, EMBED = 1 << 14, ATTACH = 1 << 15, HISTORY = 1 << 16;
const TICKET_ALLOW = String(VIEW | SEND | EMBED | ATTACH | HISTORY);

async function createTicketChannel(discordId: string, username: string, kind: string): Promise<{ id: string } | { error: string }> {
  const slug = (username || "user").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "user";
  const overwrites: Comp[] = [
    { id: GUILD_ID, type: 0, deny: String(VIEW) },
    { id: discordId, type: 1, allow: TICKET_ALLOW },
    { id: APP_ID, type: 1, allow: String(VIEW | SEND | EMBED | ATTACH | HISTORY | (1 << 4)) },
  ];
  if (STAFF_ROLE) overwrites.push({ id: STAFF_ROLE, type: 0, allow: TICKET_ALLOW });
  const res = await discord(`/guilds/${GUILD_ID}/channels`, {
    method: "POST",
    body: JSON.stringify({
      name: `ticket-${slug}`,
      type: 0,
      topic: topicText({ owner: discordId, ai: !!AI_KEY }),
      parent_id: TICKET_CATEGORY || undefined,
      permission_overwrites: overwrites,
    }),
    headers: { "X-Audit-Log-Reason": `Support ticket (${kind})` },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("create ticket channel failed", res.status, body);
    return { error: res.status === 403 ? "MISSING_PERMS" : "FAILED" };
  }
  return { id: (await res.json()).id };
}

/** Posts a V2 message; files (if any) are uploaded with it and shown in a gallery. */
async function postV2(channelId: string, components: Comp[], files: { name: string; data: Blob }[] = []): Promise<Response> {
  if (!files.length) {
    return discord(`/channels/${channelId}/messages`, { method: "POST", body: JSON.stringify({ flags: V2, components }) });
  }
  const form = new FormData();
  form.append("payload_json", JSON.stringify({
    flags: V2, components,
    attachments: files.map((f, i) => ({ id: i, filename: f.name })),
  }));
  files.forEach((f, i) => form.append(`files[${i}]`, f.data, f.name));
  return fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
    method: "POST", body: form, headers: { Authorization: `Bot ${BOT_TOKEN}` },
  });
}

const ticketButtons = (aiOn: boolean) => buttons([
  ...(aiOn ? [{ label: "Reply", id: "ticket:reply", style: STYLE.PRIMARY, emoji: "💬" } as Btn] : []),
  { label: "Talk to a human", id: "ticket:human", emoji: "🙋" },
  { label: "Close ticket", id: "ticket:close", style: STYLE.DANGER, emoji: "🔒" },
]);

function accountSummary(e: Ent | null, linked: boolean): string {
  if (!linked) return "No Lithium account linked to this Discord.";
  if (!e) return "Lithium account, no active plan.";
  const name = PLAN_NAMES[e.plan] ?? e.plan;
  const plan = e.expires_at ? `${name}, ends ${fmtDate(e.expires_at)} (${daysLeft(e.expires_at)} days left)` : `${name}, never expires`;
  const pc = e.hwid_bound_at
    ? `PC linked since ${fmtDate(e.hwid_bound_at)}${e.hwid_last_seen_at ? `, last used ${fmtDate(e.hwid_last_seen_at)}` : ""}`
    : "no PC linked yet";
  return `${plan}; ${pc}.`;
}

// deno-lint-ignore no-explicit-any
function field(i: any, customId: string): any {
  for (const top of i.data?.components ?? []) {
    const inner = top.component ?? top.components?.[0];
    if (inner?.custom_id === customId) return inner;
  }
  return null;
}

// deno-lint-ignore no-explicit-any
async function handleTicketSubmit(i: any): Promise<Comp[]> {
  const discordId: string = i.member?.user?.id ?? i.user?.id ?? "";
  const username: string = i.member?.user?.username ?? i.user?.username ?? "user";
  if (!GUILD_ID || !i.guild_id) return notice("Open tickets in the server", "Use the panel in our Discord server.");

  const existing = await openTicketFor(discordId);
  if (existing) return notice("You already have a ticket", `Continue in <#${existing}>.`);

  const kind = String(field(i, "kind")?.value ?? "other");
  const details = String(field(i, "details")?.value ?? "").trim();
  const share = field(i, "share")?.value !== false;
  const fileIds: string[] = field(i, "files")?.values ?? [];
  const resolved = i.data?.resolved?.attachments ?? {};

  const made = await createTicketChannel(discordId, username, kind);
  if ("error" in made) {
    return notice("Couldn't open a ticket", made.error === "MISSING_PERMS"
      ? "The bot is missing the **Manage Channels** permission. Please tell a staff member."
      : "Something went wrong. Try again in a minute.");
  }
  const channelId = made.id;

  // Copy the uploaded files into the ticket (the modal's own links expire), max ~8 MB in total.
  const files: { name: string; data: Blob }[] = [];
  let total = 0;
  for (const id of fileIds.slice(0, 3)) {
    const a = resolved[id];
    if (!a?.url || total + (a.size ?? 0) > 8_000_000) continue;
    const r = await fetch(a.url).catch(() => null);
    if (!r?.ok) continue;
    const blob = await r.blob();
    total += blob.size;
    files.push({ name: String(a.filename ?? `file-${id}`).replace(/[^\w.\-]/g, "_"), data: blob });
  }

  const linked = await accountFor(discordId);
  const ent = linked ? await entitlementFor(linked) : null;
  const problem = PROBLEMS[kind]?.label ?? "Something else";
  const header: Comp[] = [
    text(`## 🎫 ${problem}\nOpened by <@${discordId}> ${ts(new Date().toISOString())}`),
    sep(),
    text(`**What happened**\n${details.slice(0, 1500)}`),
  ];
  if (share) header.push(text(`-# Account: ${accountSummary(ent, !!linked)}`));
  const images = files.filter((f) => /\.(png|jpe?g|gif|webp)$/i.test(f.name));
  const others = files.filter((f) => !images.includes(f));
  if (images.length) header.push({ type: C.GALLERY, items: images.map((f) => ({ media: { url: `attachment://${f.name}` } })) });
  for (const f of others) header.push({ type: C.FILE, file: { url: `attachment://${f.name}` } });
  header.push(sep(), text(AI_KEY
    ? "-# Our AI answers first. Use **Reply** to answer it, or **Talk to a human** any time."
    : "-# A staff member will answer here soon."), ticketButtons(!!AI_KEY));

  const first = await postV2(channelId, [card(header)], [...images, ...others]);
  if (!first.ok) console.error("ticket header failed", first.status, await first.text().catch(() => ""));

  if (AI_KEY) {
    background(aiAnswer(channelId, share ? accountSummary(ent, !!linked) : null));
  } else if (STAFF_ROLE) {
    await discord(`/channels/${channelId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: `<@&${STAFF_ROLE}> new ticket`, allowed_mentions: { roles: [STAFF_ROLE] } }),
    });
  }
  return notice("Ticket opened", `Head to <#${channelId}>. Only you and our staff can see it.`);
}

// ---- conversation stored in the channel itself (every message is the bot's own V2 card) ----
const USER_TAG = "**You wrote**";
const AI_TAG = "**Lithium AI**";

// deno-lint-ignore no-explicit-any
function textsOf(components: any[]): string[] {
  const out: string[] = [];
  for (const c of components ?? []) {
    if (c.type === C.TEXT && typeof c.content === "string") out.push(c.content);
    if (Array.isArray(c.components)) out.push(...textsOf(c.components));
  }
  return out;
}

async function history(channelId: string): Promise<{ role: "user" | "assistant"; content: string }[]> {
  const res = await discord(`/channels/${channelId}/messages?limit=50`);
  if (!res.ok) return [];
  // deno-lint-ignore no-explicit-any
  const msgs = (await res.json() as any[]).reverse();
  const out: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of msgs) {
    if (m.author?.id !== APP_ID) continue;
    const parts = textsOf(m.components ?? []);
    const joined = parts.join("\n");
    if (parts[0]?.startsWith("## 🎫")) {
      out.push({ role: "user", content: parts.filter((p) => !p.startsWith("-# Our AI") && !p.startsWith("-# A staff")).join("\n").replace(/<t:\d+:\w>/g, "") });
    } else if (joined.startsWith(USER_TAG)) {
      out.push({ role: "user", content: joined.slice(USER_TAG.length).trim() });
    } else if (joined.startsWith(AI_TAG)) {
      out.push({ role: "assistant", content: joined.slice(AI_TAG.length).replace(/\n-# .*$/s, "").trim() });
    }
  }
  return out;
}

function systemPrompt(account: string | null): string {
  return [
    "You are the support assistant for Lithium, a Windows desktop app sold through a Discord server and lithium-exec.com.",
    "Answer the customer's problem in this private ticket. Be short, friendly and practical: numbered steps when there are steps.",
    "Only help with Lithium (install, start-up errors, antivirus or SmartScreen warnings, keys, plans, HWID resets, payments).",
    "Politely decline anything unrelated. Never invent features, prices or policies; if unsure, suggest pressing 'Talk to a human'.",
    "Facts: plans are Starter (7 days), Pro (30 days) and Lifetime; keys look like LITH-XXXXX-XXXXX-XXXXX-XXXXX and are redeemed on the dashboard or with the Redeem key button;",
    "a plan works on one PC; the HWID can be reset once every 3 days from the panel or the dashboard; the app is for Windows 10 and 11 and isn't code-signed yet, so SmartScreen may warn once (More info → Run anyway);",
    "only download Lithium from the dashboard or the official Discord.",
    "Never ask for passwords, payment card details or license keys in full. Plain text only, no markdown headings.",
    account ? `Customer account: ${account}` : "The customer chose not to share account details.",
    SUPPORT_NOTES ? `Extra notes from the team:\n${SUPPORT_NOTES}` : "",
  ].filter(Boolean).join("\n");
}

/** `latest` is a reply that may not be saved in the channel yet (it is the interaction response). */
async function aiAnswer(channelId: string, account: string | null, latest?: string): Promise<void> {
  try {
    const convo = await history(channelId);
    const last = convo[convo.length - 1];
    if (latest && !(last?.role === "user" && last.content === latest)) convo.push({ role: "user", content: latest });
    if (convo.filter((m) => m.role === "assistant").length >= AI_MAX_REPLIES) {
      await postV2(channelId, [card([text(`${AI_TAG}\nI've reached my limit for this ticket. Press **Talk to a human** and our team will take over.`), ticketButtons(false)])]);
      return;
    }
    await discord(`/channels/${channelId}/typing`, { method: "POST" });
    const res = await fetch(`${AI_BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AI_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_MODEL, temperature: 0.3, max_tokens: 700,
        messages: [{ role: "system", content: systemPrompt(account) }, ...convo.slice(-16)],
      }),
    });
    const data = await res.json().catch(() => null);
    const answer: string = data?.choices?.[0]?.message?.content?.trim() ?? "";
    if (!res.ok || !answer) {
      console.error("AI request failed", res.status, JSON.stringify(data)?.slice(0, 500));
      await postV2(channelId, [card([text(`${AI_TAG}\nI couldn't answer just now. Press **Talk to a human** and our team will help.`), ticketButtons(true)])]);
      return;
    }
    await postV2(channelId, [card([
      text(`${AI_TAG}\n${answer.slice(0, 3500)}`),
      text("-# AI answer · press Reply to continue, or Talk to a human"),
      ticketButtons(true),
    ], 0x5865f2)]);
  } catch (e) {
    console.error("aiAnswer failed", e);
  }
}

function replyModal(): Comp {
  return {
    type: 9,
    data: {
      custom_id: "modal:reply",
      title: "Reply in your ticket",
      components: [{
        type: C.LABEL, label: "Your message",
        component: { type: C.TEXT_INPUT, custom_id: "msg", style: 2, min_length: 2, max_length: 1500, required: true },
      }],
    },
  };
}

// deno-lint-ignore no-explicit-any
async function channelTopic(channelId: string): Promise<Topic | null> {
  const res = await discord(`/channels/${channelId}`);
  if (!res.ok) return null;
  return parseTopic((await res.json()).topic);
}

// deno-lint-ignore no-explicit-any
function isStaff(i: any): boolean {
  const roles: string[] = i.member?.roles ?? [];
  let perms = 0n;
  try { perms = BigInt(i.member?.permissions ?? "0"); } catch { perms = 0n; }
  return (STAFF_ROLE && roles.includes(STAFF_ROLE)) || (perms & 0x8n) !== 0n || (perms & 0x20n) !== 0n;
}

// deno-lint-ignore no-explicit-any
async function handleTicketButton(id: string, i: any): Promise<Response> {
  const channelId: string = i.channel_id;
  const who: string = i.member?.user?.id ?? "";
  const topic = await channelTopic(channelId);
  if (!topic) return privateCard(notice("Not a ticket", "This button only works inside a ticket channel."));
  const owner = topic.owner === who;

  if (id === "ticket:reply") {
    if (!owner) return privateCard(notice("Only the ticket owner can reply to the AI", "Staff can type in the channel normally."));
    if (!topic.ai) return privateCard(notice("A human is handling this ticket", "Just type your message in the channel."));
    return json(replyModal());
  }

  if (id === "ticket:human") {
    if (!owner && !isStaff(i)) return privateCard(notice("Not your ticket", "Only the ticket owner or staff can do that."));
    if (topic.ai) {
      await discord(`/channels/${channelId}`, { method: "PATCH", body: JSON.stringify({ topic: topicText({ ...topic, ai: false }) }) });
    }
    return json({
      type: 4,
      data: {
        flags: V2,
        allowed_mentions: { roles: STAFF_ROLE ? [STAFF_ROLE] : [] },
        components: [card([
          text(`### 🙋 A human will take over\n${STAFF_ROLE ? `<@&${STAFF_ROLE}> ` : ""}<@${topic.owner}> asked for a person. From now on just type in this channel.`),
          buttons([{ label: "Close ticket", id: "ticket:close", style: STYLE.DANGER, emoji: "🔒" }]),
        ])],
      },
    });
  }

  if (id === "ticket:close") {
    if (!owner && !isStaff(i)) return privateCard(notice("Not your ticket", "Only the ticket owner or staff can close it."));
    return privateCard([
      text("### Close this ticket?\nThe channel is deleted. A copy is kept for our team."),
      buttons([{ label: "Yes, close it", id: "ticket:close-yes", style: STYLE.DANGER, emoji: "🔒" }]),
    ]);
  }

  if (id === "ticket:close-yes") {
    if (!owner && !isStaff(i)) return privateCard(notice("Not your ticket", "Only the ticket owner or staff can close it."));
    background((async () => {
      if (TICKET_LOG) {
        const convo = await history(channelId);
        const lines = convo.map((m) => `${m.role === "user" ? "Customer" : "AI"}: ${m.content}`).join("\n\n").slice(0, 3500);
        await postV2(TICKET_LOG, [card([
          text(`### Ticket closed\nOwner <@${topic.owner}> · closed by <@${who}> ${ts(new Date().toISOString())}`),
          sep(),
          text(lines || "-# No AI conversation in this ticket."),
        ], 0x4e5058)]);
      }
      await sleep(1500);
      await discord(`/channels/${channelId}`, { method: "DELETE", headers: { "X-Audit-Log-Reason": "Ticket closed" } });
    })());
    return json({ type: 4, data: { flags: V2, components: [card([text("🔒 Closing this ticket…")], 0x4e5058)] } });
  }
  return privateCard(notice("Unknown button", "Try again from the panel."));
}

// deno-lint-ignore no-explicit-any
async function handleReplySubmit(i: any): Promise<Response> {
  const channelId: string = i.channel_id;
  const who: string = i.member?.user?.id ?? "";
  const msg = String(field(i, "msg")?.value ?? "").trim();
  const topic = await channelTopic(channelId);
  if (!topic || topic.owner !== who) return privateCard(notice("Not your ticket", "Only the ticket owner can reply to the AI."));
  if (!msg) return privateCard(notice("Empty message", "Write something first."));
  background((async () => {
    const linked = await accountFor(who);
    const ent = linked ? await entitlementFor(linked) : null;
    const shared = (await history(channelId))[0]?.content.includes("Account:") ?? false;
    await aiAnswer(channelId, shared ? accountSummary(ent, !!linked) : null, msg);
  })());
  // The reply itself is posted as the interaction response, so it shows instantly.
  return json({ type: 4, data: { flags: V2, components: [card([text(`${USER_TAG}\n${msg}`)], 0x4e5058)] } });
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
// deno-lint-ignore no-explicit-any
async function handleComponent(i: any): Promise<Response> {
  const id: string = i.data.custom_id;
  const discordId: string = i.member?.user?.id ?? i.user?.id ?? "";
  const pick: string = id === "panel:help" ? String(i.data.values?.[0] ?? "") : "";

  if (id.startsWith("ticket:")) return await handleTicketButton(id, i);

  if (id === "panel:redeem" || pick === "redeem") return json(redeemModal());
  if (id === "panel:ticket" || pick === "ticket") return json(ticketModal());
  if (id === "panel:stats" || pick === "account") return deferCard(i.token, () => accountCard(discordId));
  if (id === "panel:reset" || pick === "reset") return deferCard(i.token, () => resetCard(discordId));
  if (pick === "download") {
    return privateCard(notice("Download Lithium", "Get the Windows app from your dashboard. Only download it there or from this server.", [
      buttons([{ label: "Open dashboard", url: `${SITE_URL}/dashboard?tab=download`, emoji: "⬇️" }]),
    ]));
  }
  if (id === "panel:purchase" || pick === "buy") {
    return privateCard([
      text("### Plans\n**Starter** · $5 for 7 days\n**Pro** · $10 for 30 days\n**Lifetime** · $20, never expires\n-# Checkout opens on the website. Your key is DMed to you after paying."),
      buttons([
        { label: "Starter", url: `${SITE_URL}/login?plan=starter` },
        { label: "Pro", url: `${SITE_URL}/login?plan=pro`, emoji: "⭐" },
        { label: "Lifetime", url: `${SITE_URL}/login?plan=lifetime` },
      ]),
    ]);
  }
  if (id === "panel:link") {
    return deferCard(i.token, async () => {
      const user = await accountFor(discordId);
      if (!user) return notice("Link your Discord", "Sign in on the website with Discord. That creates your Lithium account and links it automatically.", [
        buttons([{ label: "Sign in", url: LINK_URL, emoji: "🌐" }]),
      ]);
      return notice("✅ Linked", "This Discord is linked to your Lithium account.", [buttons([{ label: "Open dashboard", url: `${SITE_URL}/dashboard`, emoji: "🌐" }])]);
    });
  }
  return privateCard(notice("Unknown option", "Try again from the panel."));
}

// deno-lint-ignore no-explicit-any
async function handleModal(i: any): Promise<Response> {
  const id: string = i.data.custom_id;
  const discordId: string = i.member?.user?.id ?? i.user?.id ?? "";
  if (id === "modal:redeem") {
    // New forms wrap the box in a Label; the old panel's form used an Action Row.
    const key = String(field(i, "key")?.value ?? "");
    return deferCard(i.token, () => redeemCard(key, discordId));
  }
  if (id === "modal:ticket") return deferCard(i.token, () => handleTicketSubmit(i));
  if (id === "modal:reply") return await handleReplySubmit(i);
  return privateCard(notice("Not supported", "Try again from the panel."));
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
  const body = await res.text();
  return new Response(res.ok ? "✅ /panel registered. Type /panel in your server." : `Discord said ${res.status}: ${body}`, {
    status: res.ok ? 200 : 500,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

// ---------------------------------------------------------------------------
export async function handle(i: Comp): Promise<Response> {
  if (i.type === 1) return json({ type: 1 }); // PING

  // /panel → post the panel in this channel
  if (i.type === 2 && i.data?.name === "panel") {
    // Discord hides /panel from non-admins, but server admins can change that in
    // Integrations, so check here too: Administrator (0x8) or Manage Server (0x20).
    let perms = 0n;
    try { perms = BigInt(i.member?.permissions ?? "0"); } catch { perms = 0n; }
    if ((perms & 0x8n) === 0n && (perms & 0x20n) === 0n) {
      return privateCard(notice("Admins only", "Only server admins can post the panel."));
    }
    const res = await discord(`/channels/${i.channel_id}/messages`, { method: "POST", body: JSON.stringify(panelMessage()) });
    if (!res.ok) console.error("posting panel failed", res.status, await res.text().catch(() => ""));
    return privateCard(res.ok
      ? notice("Panel posted ✅", "You can delete and re-post it anytime with /panel.")
      : notice("Couldn't post the panel", "Give the bot View Channel, Send Messages and Embed Links in this channel."));
  }

  if (i.type === 3 && typeof i.data?.custom_id === "string") return await handleComponent(i);
  if (i.type === 5 && typeof i.data?.custom_id === "string") return await handleModal(i);
  return privateCard(notice("Not supported", "Try again from the panel."));
}

if (import.meta.main) {
  Deno.serve(async (req) => {
    const url = new URL(req.url);
    if (req.method === "GET") {
      if (CRON_SECRET && url.searchParams.get("setup") === CRON_SECRET) return await registerCommands();
      return new Response("Lithium interactions endpoint", { status: 200 });
    }
    if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
    const raw = await req.text();
    if (!(await verify(req, raw))) return new Response("Invalid request signature", { status: 401 });
    return await handle(JSON.parse(raw));
  });
}
