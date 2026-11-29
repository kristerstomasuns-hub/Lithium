// =============================================================================
// sync-roles — Supabase Edge Function, run on a schedule (every 15–60 minutes)
//
//  1. Plans that have run out: removes the Discord plan roles and deletes the
//     entitlement row (history stays in `redemptions`).
//  2. Active plans whose role isn't given yet (e.g. the buyer joined the Discord
//     server after redeeming): gives the role now.
//
// Call with header  x-cron-secret: <CRON_SECRET>
// Secrets: CRON_SECRET, DISCORD_BOT_TOKEN, DISCORD_GUILD_ID,
//          DISCORD_ROLE_STARTER, DISCORD_ROLE_PRO, DISCORD_ROLE_LIFETIME
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

const DISCORD_API = "https://discord.com/api/v10";
const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
const GUILD_ID = Deno.env.get("DISCORD_GUILD_ID") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const ROLES: Record<string, string> = {
  starter: Deno.env.get("DISCORD_ROLE_STARTER") ?? "",
  pro: Deno.env.get("DISCORD_ROLE_PRO") ?? "",
  lifetime: Deno.env.get("DISCORD_ROLE_LIFETIME") ?? "",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function discord(path: string, method: string): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(DISCORD_API + path, {
      method,
      headers: { Authorization: `Bot ${BOT_TOKEN}`, "X-Audit-Log-Reason": "Lithium licence" },
    });
    if (res.status !== 429) return res;
    const wait = Number((await res.json().catch(() => ({})))?.retry_after ?? 1);
    await sleep(Math.min(10, wait) * 1000 + 100);
  }
  return new Response(null, { status: 429 });
}

/** 204 = done, 404 = member/role already gone. Both count as success. */
const ok = (res: Response) => res.status === 204 || res.status === 404;

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!BOT_TOKEN || !GUILD_ID) return new Response("Discord not configured", { status: 500 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const now = new Date().toISOString();
  let removed = 0, granted = 0, failed = 0;

  // 1) Expired plans → remove roles
  const { data: expired } = await admin
    .from("entitlements")
    .select("user_id, discord_id")
    .not("expires_at", "is", null)
    .lte("expires_at", now)
    .limit(200);

  for (const e of expired ?? []) {
    let allGone = true;
    for (const roleId of Object.values(ROLES)) {
      if (!roleId) continue;
      const res = await discord(`/guilds/${GUILD_ID}/members/${e.discord_id}/roles/${roleId}`, "DELETE");
      if (!ok(res)) allGone = false;
    }
    if (allGone) {
      await admin.from("entitlements").delete().eq("user_id", e.user_id).lte("expires_at", now);
      removed++;
    } else {
      failed++;
    }
  }

  // 2) Active plans without their role yet → try again
  const { data: pending } = await admin
    .from("entitlements")
    .select("user_id, discord_id, plan, expires_at")
    .eq("role_synced", false)
    .or(`expires_at.is.null,expires_at.gt.${now}`)
    .limit(200);

  for (const p of pending ?? []) {
    const roleId = ROLES[p.plan];
    if (!roleId) continue;
    const res = await discord(`/guilds/${GUILD_ID}/members/${p.discord_id}/roles/${roleId}`, "PUT");
    if (res.status === 204) {
      await admin.from("entitlements").update({ role_synced: true }).eq("user_id", p.user_id);
      granted++;
    }
    // 404 = not in the server yet; we'll try again next run.
  }

  return new Response(JSON.stringify({ removed, granted, failed }), {
    headers: { "Content-Type": "application/json" },
  });
});
