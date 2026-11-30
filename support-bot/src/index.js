// Lithium Support: an always-on Discord bot for AI-first support tickets.
// Runs anywhere Node 20+ runs (Northflank, a VPS, your PC). See README.md.
import { createServer } from "node:http";
import { REST } from "@discordjs/rest";
import { WebSocketManager } from "@discordjs/ws";
import { Client, GatewayDispatchEvents, GatewayIntentBits, Routes } from "@discordjs/core";
import { config } from "./config.js";
import { initTickets, setBotUser, rememberChannel, forgetChannel, onInteraction, onMessage } from "./tickets.js";

const rest = new REST({ version: "10" }).setToken(config.token);
const gateway = new WebSocketManager({
  token: config.token,
  // Message Content is a privileged intent: switch it on in the Developer Portal → Bot.
  intents: GatewayIntentBits.Guilds | GatewayIntentBits.GuildMessages | GatewayIntentBits.MessageContent,
  rest,
});
const client = new Client({ rest, gateway });
initTickets(rest);

let ready = false;

client.once(GatewayDispatchEvents.Ready, async ({ data }) => {
  setBotUser(data.user.id);
  console.log(`Logged in as ${data.user.username} (${data.user.id})`);
  try {
    await rest.put(Routes.applicationGuildCommands(config.appId, config.guildId), {
      body: [{
        name: "support-panel",
        description: "Post the support ticket panel in this channel",
        type: 1,
        default_member_permissions: String(1 << 5), // Manage Server
        contexts: [0],
      }],
    });
    console.log("/support-panel is registered");
  } catch (e) {
    console.error("Couldn't register /support-panel:", e.message);
  }
  ready = true;
});

// Keep a cache of ticket channels (their topic holds the ticket's owner and AI state).
client.on(GatewayDispatchEvents.GuildCreate, ({ data }) => {
  if (data.id !== config.guildId) return;
  for (const ch of data.channels ?? []) rememberChannel(ch);
  console.log(`Watching ${data.name}`);
});
client.on(GatewayDispatchEvents.ChannelCreate, ({ data }) => rememberChannel(data));
client.on(GatewayDispatchEvents.ChannelUpdate, ({ data }) => rememberChannel(data));
client.on(GatewayDispatchEvents.ChannelDelete, ({ data }) => forgetChannel(data.id));

client.on(GatewayDispatchEvents.InteractionCreate, ({ data }) => {
  if (data.guild_id && data.guild_id !== config.guildId) return;
  onInteraction(data).catch((e) => console.error("[interaction]", e));
});
client.on(GatewayDispatchEvents.MessageCreate, ({ data }) => {
  if (data.guild_id !== config.guildId) return;
  onMessage(data).catch((e) => console.error("[message]", e));
});

// Optional health check for hosts that want an open port (Northflank: set PORT and a health check on /).
if (config.port) {
  createServer((_, res) => {
    res.writeHead(ready ? 200 : 503, { "Content-Type": "text/plain" });
    res.end(ready ? "ok" : "starting");
  }).listen(config.port, () => console.log(`Health check on :${config.port}`));
}

process.on("unhandledRejection", (e) => console.error("[unhandled]", e));
process.on("SIGTERM", async () => {
  await gateway.destroy().catch(() => {});
  process.exit(0);
});

await gateway.connect();
