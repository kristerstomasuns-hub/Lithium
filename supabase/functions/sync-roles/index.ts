// =============================================================================
// sync-roles — Supabase Edge Function, run on a schedule (every 10 minutes)
//
//  1. Plans ending within 3 days: DM a renewal reminder (once).
//  2. Plans that have run out: remove the Discord roles, DM that it ended, and
//     delete the entitlement row (history stays in `redemptions`).
//  3. Active plans whose role isn't given yet (e.g. the buyer joined the server
//     after paying): give the role now.
//
// Keeps Discord roles matching plans (the database is the source of truth):
//   reminders → expired plans → missing roles → removed plans → roles taken away
//   in Discord → roles held without a plan. Run it every 10 minutes.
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

const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const REMIND_BEFORE_DAYS = 3;

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || !sameSecret(req.headers.get("x-cron-secret") ?? "", CRON_SECRET)) {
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

  let notInServer = 0;
  for (const p of pending ?? []) {
    const r = await giveRole(p.discord_id, p.plan);
    if (r === "added") {
      await admin.from("entitlements").update({ role_synced: true }).eq("user_id", p.user_id);
      granted++;
    } else if (r === "not_in_server") notInServer++;
    else failed++;
  }

  // Re-checks the database right before a role is taken away, so a key
  // redeemed while this job runs is never undone.
  const stillActive = async (discordId: string): Promise<string | null> => {
    const { data } = await admin
      .from("entitlements")
      .select("plan")
      .eq("discord_id", discordId)
      .neq("plan", "free")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .limit(1);
    return data && data.length ? data[0].plan as string : null;
  };

  // Active plans by Discord ID (the source of truth for steps 4-6).
  const { data: activeRows } = await admin
    .from("entitlements")
    .select("discord_id, plan")
    .neq("plan", "free")
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .limit(10000);
  const activePlan = new Map<string, string>();
  for (const r of activeRows ?? []) if (r.discord_id) activePlan.set(r.discord_id, r.plan);

  // 4) Plans that were removed (ended by an admin, deleted in the table editor…)
  //    → take the role away, unless they've redeemed a new plan since.
  let unlinked = 0;
  const { data: queue } = await admin.from("role_removals").select("discord_id").limit(200);
  for (const q of queue ?? []) {
    const nowActive = activePlan.has(q.discord_id) || !!(await stillActive(q.discord_id));
    if (nowActive) activePlan.set(q.discord_id, activePlan.get(q.discord_id) ?? "");
    if (nowActive || (await removeRoles(q.discord_id))) {
      await admin.from("role_removals").delete().eq("discord_id", q.discord_id);
      if (!activePlan.has(q.discord_id)) unlinked++;
    } else {
      failed++;
    }
  }

  // 5) Active plan but the role was taken away in Discord → give it back.
  //    Checks every active plan on each run (up to 500, oldest-checked first).
  let restored = 0;
  const { data: toCheck } = await admin
    .from("entitlements")
    .select("user_id, discord_id, plan")
    .neq("plan", "free")
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order("role_checked_at", { ascending: true, nullsFirst: true })
    .limit(500);
  for (const c of toCheck ?? []) {
    const roleId = ROLES[c.plan];
    if (roleId) {
      const res = await discord(`/guilds/${GUILD_ID}/members/${c.discord_id}`);
      if (res.ok) {
        const member = await res.json().catch(() => null) as { roles?: string[] } | null;
        if (member && !(member.roles ?? []).includes(roleId)) {
          if ((await giveRole(c.discord_id, c.plan)) === "added") {
            restored++;
            await admin.from("entitlements").update({ role_synced: true }).eq("user_id", c.user_id);
          }
        } else if (member) {
          await admin.from("entitlements").update({ role_synced: true }).eq("user_id", c.user_id).eq("role_synced", false);
        }
      }
    }
    await admin.from("entitlements").update({ role_checked_at: nowIso }).eq("user_id", c.user_id);
  }

  // 6) Members who hold a plan role without that plan → remove it.
  //    Needs "Server Members Intent" switched on for the bot in the Discord
  //    Developer Portal; without it Discord answers 403 and this step is skipped.
  let stripped = 0;
  let membersScan = "ok";
  const planRoleIds = new Set(Object.values(ROLES).filter(Boolean));
  let after = "0";
  scan: for (let page = 0; page < 10; page++) {
    const res = await discord(`/guilds/${GUILD_ID}/members?limit=1000&after=${after}`);
    if (!res.ok) { membersScan = `skipped (${res.status})`; break; }
    const members = await res.json().catch(() => []) as Array<{ user?: { id: string; bot?: boolean }; roles?: string[] }>;
    for (const m of members) {
      const id = m.user?.id;
      if (!id || m.user?.bot) continue;
      const held = (m.roles ?? []).filter((r) => planRoleIds.has(r));
      if (!held.length) continue;
      let plan = activePlan.get(id);
      if (!plan) plan = (await stillActive(id)) ?? undefined;
      const shouldHave = plan ? ROLES[plan] : "";
      if (!shouldHave) {
        if (await removeRoles(id)) stripped++;
      } else if (held.some((r) => r !== shouldHave)) {
        if ((await giveRole(id, plan!)) === "added") stripped++; // removes the wrong plan role
      }
      if (stripped >= 50) break scan; // spread big clean-ups over several runs
    }
    if (members.length < 1000) break;
    after = members[members.length - 1].user?.id ?? after;
  }

  return new Response(JSON.stringify({ reminded, removed, granted, notInServer, unlinked, restored, stripped, failed, membersScan }), {
    headers: { "Content-Type": "application/json" },
  });
});
