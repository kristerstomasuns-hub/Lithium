// All settings come from environment variables (set them in Northflank → Environment).
// Only DISCORD_TOKEN, DISCORD_APP_ID and DISCORD_GUILD_ID are required.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const env = (name, fallback = "") => (process.env[name] ?? fallback).trim();

export const config = {
  token: env("DISCORD_TOKEN"),
  appId: env("DISCORD_APP_ID"),
  guildId: env("DISCORD_GUILD_ID"),

  ticketCategory: env("TICKET_CATEGORY_ID"), // category new tickets go in (optional)
  staffRole: env("STAFF_ROLE_ID"), // sees every ticket, pinged on "Talk to a human" (optional but recommended)
  logChannel: env("TICKET_LOG_CHANNEL_ID"), // gets a transcript when a ticket closes (optional)

  aiKey: env("AI_API_KEY"), // without it, tickets just wait for staff
  aiBase: env("AI_BASE_URL", "https://api.deepseek.com").replace(/\/+$/, ""),
  aiModel: env("AI_MODEL", "deepseek-chat"),
  aiMaxReplies: Number(env("AI_MAX_REPLIES", "20")) || 20, // AI answers per ticket
  aiCooldownMs: (Number(env("AI_COOLDOWN_SECONDS", "4")) || 4) * 1000, // waits for the customer to stop typing

  supabaseUrl: env("SUPABASE_URL").replace(/\/+$/, ""), // optional: lets the AI see plan + PC status
  supabaseKey: env("SUPABASE_SERVICE_ROLE_KEY"),

  siteUrl: env("SITE_URL", "https://lithium-exec.com").replace(/\/+$/, ""),
  brandColor: parseInt(env("BRAND_COLOR", "d7263d").replace("#", ""), 16) || 0xd7263d,
  port: Number(env("PORT", "0")) || 0, // health check port (Northflank), optional
};

const missing = ["token", "appId", "guildId"].filter((k) => !config[k]);
if (missing.length) {
  console.error(`Missing required settings: ${missing.map((k) => ({ token: "DISCORD_TOKEN", appId: "DISCORD_APP_ID", guildId: "DISCORD_GUILD_ID" })[k]).join(", ")}`);
  process.exit(1);
}

/** Product notes the AI reads before every answer. Edit knowledge.md, or set SUPPORT_NOTES. */
export function loadKnowledge() {
  const here = dirname(fileURLToPath(import.meta.url));
  const file = join(here, "..", "knowledge.md");
  const fromFile = existsSync(file) ? readFileSync(file, "utf8") : "";
  return [fromFile.trim(), env("SUPPORT_NOTES")].filter(Boolean).join("\n\n");
}
