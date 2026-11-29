// =============================================================================
// sync-roles — Supabase Edge Function, run on a schedule (every 15 minutes)
//
//  1. Plans ending within 3 days: DM a renewal reminder (once).
//  2. Plans that have run out: remove the Discord roles, DM that it ended, and
//     delete the entitlement row (history stays in `redemptions`).
//  3. Active plans whose role isn't given yet (e.g. the buyer joined the server
//     after paying): give the role now.
//
// Call with header  x-cron-secret: <CRON_SECRET>
// Secrets: CRON_SECRET + the Discord secrets used by the other functions.
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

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

const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const REMIND_BEFORE_DAYS = 3;

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!BOT_TOKEN || !GUILD_ID) return new Response("Discord not configured", { status: 500 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const now = new Date();
  const nowIso = now.toISOString();
  const soonIso = new Date(now.getTime() + REMIND_BEFORE_DAYS * 86400000).toISOString();
  let reminded = 0, removed = 0, granted = 0, failed = 0;

  // 1) Ending soon → one reminder
  const { data: ending } = await admin
    .from("entitlements")
    .select("user_id, discord_id, plan, expires_at")
    .is("reminded_at", null)
    .neq("plan", "free")
    .not("expires_at", "is", null)
    .gt("expires_at", nowIso)
    .lte("expires_at", soonIso)
    .limit(200);

  for (const e of ending ?? []) {
    const days = Math.max(1, Math.ceil((new Date(e.expires_at).getTime() - now.getTime()) / 86400000));
    const name = PLAN_NAMES[e.plan] ?? e.plan;
    await dm(
      e.discord_id,
      {
        title: `⏳ Your ${name} plan ends in ${days} day${days === 1 ? "" : "s"}`,
        description: `It ends on **${fmtDate(e.expires_at)}**. Renew before then to keep access and your **${name}** role.`,
      },
      { label: "Renew", url: `${SITE_URL}/#pricing` },
    );
    await admin.from("entitlements").update({ reminded_at: nowIso }).eq("user_id", e.user_id);
    reminded++;
  }

  // 2) Expired → remove roles, DM, delete
  const { data: expired } = await admin
    .from("entitlements")
    .select("user_id, discord_id, plan")
    .not("expires_at", "is", null)
    .lte("expires_at", nowIso)
    .limit(200);

  for (const e of expired ?? []) {
    if (e.plan === "free") {
      // Free plans have no role and no "ended" DM: just clear them.
      await admin.from("entitlements").delete().eq("user_id", e.user_id).lte("expires_at", nowIso);
      removed++;
      continue;
    }
    if (await removeRoles(e.discord_id)) {
      const { count } = await admin
        .from("entitlements")
        .delete({ count: "exact" })
        .eq("user_id", e.user_id)
        .lte("expires_at", nowIso);
      if (count) {
        const name = PLAN_NAMES[e.plan] ?? e.plan;
        await dm(
          e.discord_id,
          {
            title: `Your ${name} plan has ended`,
            description: "Your plan role was removed. You can renew anytime and it comes straight back.",
          },
          { label: "Renew", url: `${SITE_URL}/#pricing` },
        );
      }
      removed++;
    } else {
      failed++;
    }
  }

  // 3) Active but role not given yet → try again
  const { data: pending } = await admin
    .from("entitlements")
    .select("user_id, discord_id, plan")
    .eq("role_synced", false)
    .neq("plan", "free")
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .limit(200);

  for (const p of pending ?? []) {
    if ((await giveRole(p.discord_id, p.plan)) === "added") {
      await admin.from("entitlements").update({ role_synced: true }).eq("user_id", p.user_id);
      granted++;
    }
  }

  return new Response(JSON.stringify({ reminded, removed, granted, failed }), {
    headers: { "Content-Type": "application/json" },
  });
});
