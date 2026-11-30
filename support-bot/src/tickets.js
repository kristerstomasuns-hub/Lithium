// Ticket logic: open (form → private channel), AI answers to normal typing, staff takeover, close with transcript.
// The ticket's state lives in its channel topic ("lithium-ticket:<ownerId>:ai=on|off"), so no database is needed
// and the bot can restart at any time without losing anything.
import { Routes } from "@discordjs/core";
import { config } from "./config.js";
import { askAI } from "./ai.js";
import { accountSummary } from "./account.js";
import {
  FLAGS, STYLE, GREY, BLURPLE, PROBLEMS, text, sep, row, card, v2, v2Private, notice, ts, textsOf, field,
  ticketModal, ticketButtons, supportPanel,
} from "./ui.js";

/** @type {import("@discordjs/rest").REST} */
let rest;
let botId = "";
export function initTickets(r) { rest = r; }
export function setBotUser(id) { botId = id; }

// ---------------------------------------------------------------------------
// Ticket state (cached from the gateway, refreshed from the API when unsure)
// ---------------------------------------------------------------------------
const TOPIC = /^lithium-ticket:(\d{5,25}):ai=(on|off)/;
const topicText = (t) => `lithium-ticket:${t.owner}:ai=${t.ai ? "on" : "off"}`;
const parseTopic = (topic) => {
  const m = TOPIC.exec(topic ?? "");
  return m ? { owner: m[1], ai: m[2] === "on" } : null;
};
const topics = new Map(); // channelId -> topic string

export function rememberChannel(ch) {
  if (!ch?.id) return;
  if (ch.topic && TOPIC.test(ch.topic)) topics.set(ch.id, ch.topic);
  else topics.delete(ch.id);
}
export function forgetChannel(id) { topics.delete(id); }

async function ticketOf(channelId, fresh = false) {
  if (!fresh && topics.has(channelId)) return parseTopic(topics.get(channelId));
  try {
    const ch = await rest.get(Routes.channel(channelId));
    rememberChannel(ch);
    return parseTopic(ch.topic);
  } catch {
    return null;
  }
}

async function setAi(channelId, t, on) {
  if (t.ai === on) return;
  const topic = topicText({ ...t, ai: on });
  topics.set(channelId, topic);
  await rest.patch(Routes.channel(channelId), { body: { topic } }).catch((e) => console.error("[topic]", e.message));
}

function openTicketOf(userId) {
  for (const [id, topic] of topics) if (parseTopic(topic)?.owner === userId) return id;
  return null;
}

const isStaffMember = (member) => {
  const roles = member?.roles ?? [];
  let perms = 0n;
  try { perms = BigInt(member?.permissions ?? "0"); } catch { /* no perms on message events */ }
  return (!!config.staffRole && roles.includes(config.staffRole)) || (perms & 0x8n) !== 0n || (perms & 0x20n) !== 0n;
};

// ---------------------------------------------------------------------------
// Interaction helpers
// ---------------------------------------------------------------------------
const reply = (i, data) => rest.post(Routes.interactionCallback(i.id, i.token), { body: { type: 4, data } });
const showModal = (i, data) => rest.post(Routes.interactionCallback(i.id, i.token), { body: { type: 9, data } });
const deferPrivate = (i) => rest.post(Routes.interactionCallback(i.id, i.token), { body: { type: 5, data: { flags: FLAGS.EPHEMERAL } } });

async function finishPrivate(i, children) {
  try {
    await rest.patch(Routes.webhookMessage(config.appId, i.token), { body: { flags: FLAGS.V2, components: [card(children)] } });
  } catch (e) {
    // If an edit won't take the V2 flag, send a fresh private message and remove the "thinking…" one.
    console.error("[defer] edit failed, sending follow-up", e.message);
    await rest.post(Routes.webhook(config.appId, i.token), { body: v2Private(children) });
    await rest.delete(Routes.webhookMessage(config.appId, i.token)).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Interactions: /support-panel, buttons, the form
// ---------------------------------------------------------------------------
export async function onInteraction(i) {
  const user = i.member?.user ?? i.user;
  if (!user) return;

  // /support-panel → post the panel here (admins / Manage Server only)
  if (i.type === 2 && i.data?.name === "support-panel") {
    if (!isStaffMember(i.member)) return reply(i, v2Private(notice("Admins only", "Only staff can post the support panel.")));
    try {
      await rest.post(Routes.channelMessages(i.channel.id ?? i.channel_id), { body: supportPanel() });
      return reply(i, v2Private(notice("Panel posted ✅", "Run /support-panel again any time to post a fresh one.")));
    } catch (e) {
      console.error("[panel]", e.message);
      return reply(i, v2Private(notice("Couldn't post the panel", "Give the bot View Channel, Send Messages and Embed Links here.")));
    }
  }

  if (i.type === 3) {
    const id = i.data?.custom_id;
    if (id === "support:open") {
      const existing = openTicketOf(user.id);
      if (existing) return reply(i, v2Private(notice("You already have a ticket", `Continue in <#${existing}>.`)));
      return showModal(i, ticketModal());
    }
    if (id === "support:human" || id === "support:close" || id === "support:close-yes") return onTicketButton(i, id, user);
    return;
  }

  if (i.type === 5 && i.data?.custom_id === "support:form") {
    await deferPrivate(i);
    let children;
    try {
      children = await openTicket(i, user);
    } catch (e) {
      console.error("[open]", e);
      children = notice("Couldn't open a ticket", "Something went wrong. Try again in a minute.");
    }
    return finishPrivate(i, children);
  }
}

async function onTicketButton(i, id, user) {
  const channelId = i.channel?.id ?? i.channel_id;
  const t = await ticketOf(channelId, true);
  if (!t) return reply(i, v2Private(notice("Not a ticket", "This button only works inside a ticket.")));
  const allowed = t.owner === user.id || isStaffMember(i.member);
  if (!allowed) return reply(i, v2Private(notice("Not your ticket", "Only the ticket owner or staff can do that.")));

  if (id === "support:human") {
    await setAi(channelId, t, false);
    return reply(i, {
      ...v2([
        text(`### 🙋 A person will take over\n${config.staffRole ? `<@&${config.staffRole}> ` : ""}<@${t.owner}> asked for a human. The AI won't answer in this ticket any more.`),
        row([{ label: "Close ticket", id: "support:close", style: STYLE.DANGER, emoji: "🔒" }]),
      ]),
      allowed_mentions: { roles: config.staffRole ? [config.staffRole] : [] },
    });
  }

  if (id === "support:close") {
    return reply(i, v2Private([
      text("### Close this ticket?\nThe channel is deleted. Our team keeps a copy of the conversation."),
      row([{ label: "Yes, close it", id: "support:close-yes", style: STYLE.DANGER, emoji: "🔒" }]),
    ]));
  }

  if (id === "support:close-yes") {
    await reply(i, v2([text(`🔒 Closing this ticket… (closed by <@${user.id}>)`)], GREY, { allowed_mentions: { parse: [] } }));
    closeTicket(channelId, t, user.id).catch((e) => console.error("[close]", e));
  }
}

// ---------------------------------------------------------------------------
// Opening a ticket
// ---------------------------------------------------------------------------
const VIEW = 1n << 10n, SEND = 1n << 11n, EMBED = 1n << 14n, ATTACH = 1n << 15n, HISTORY = 1n << 16n, MANAGE_CH = 1n << 4n;
const MEMBER_ALLOW = String(VIEW | SEND | EMBED | ATTACH | HISTORY);

async function openTicket(i, user) {
  const existing = openTicketOf(user.id);
  if (existing) return notice("You already have a ticket", `Continue in <#${existing}>.`);

  const kind = String(field(i.data, "kind")?.value ?? "other");
  const details = String(field(i.data, "details")?.value ?? "").trim();
  const share = field(i.data, "share")?.value !== false;
  const fileIds = field(i.data, "files")?.values ?? [];
  const resolved = i.data?.resolved?.attachments ?? {};
  const problem = PROBLEMS[kind]?.label ?? "Something else";

  const slug = (user.username || "user").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "user";
  const overwrites = [
    { id: config.guildId, type: 0, deny: String(VIEW) },
    { id: user.id, type: 1, allow: MEMBER_ALLOW },
    { id: botId || config.appId, type: 1, allow: String(VIEW | SEND | EMBED | ATTACH | HISTORY | MANAGE_CH) },
  ];
  if (config.staffRole) overwrites.push({ id: config.staffRole, type: 0, allow: MEMBER_ALLOW });

  let channel;
  try {
    channel = await rest.post(Routes.guildChannels(config.guildId), {
      body: {
        name: `ticket-${slug}`,
        type: 0,
        topic: topicText({ owner: user.id, ai: !!config.aiKey }),
        parent_id: config.ticketCategory || undefined,
        permission_overwrites: overwrites,
      },
      reason: `Support ticket: ${problem}`,
    });
  } catch (e) {
    console.error("[open] create channel", e.message);
    const perms = /Missing Permissions|50013/.test(e.message);
    return notice("Couldn't open a ticket", perms
      ? "The support bot is missing the **Manage Channels** permission. Please tell a staff member."
      : "Something went wrong. Try again in a minute.");
  }
  rememberChannel(channel);

  // Copy the uploaded files in (the form's own links expire). Up to ~8 MB in total.
  const files = [];
  let total = 0;
  for (const id of fileIds.slice(0, 3)) {
    const a = resolved[id];
    if (!a?.url || total + (a.size ?? 0) > 8_000_000) continue;
    try {
      const res = await fetch(a.url);
      if (!res.ok) continue;
      const data = Buffer.from(await res.arrayBuffer());
      total += data.length;
      files.push({ name: String(a.filename ?? `file-${id}`).replace(/[^\w.\-]/g, "_"), data });
    } catch { /* skip that file */ }
  }

  const account = share ? await accountSummary(user.id) : null;
  const header = [
    text(`## 🎫 ${problem}\nOpened by <@${user.id}> ${ts(new Date())}`),
    sep(),
    text(`**What happened**\n${details.slice(0, 1500)}`),
  ];
  if (account) header.push(text(`-# Account: ${account}`));
  const images = files.filter((f) => /\.(png|jpe?g|gif|webp)$/i.test(f.name));
  const others = files.filter((f) => !images.includes(f));
  if (images.length) header.push({ type: 12, items: images.map((f) => ({ media: { url: `attachment://${f.name}` } })) });
  for (const f of others) header.push({ type: 13, file: { url: `attachment://${f.name}` } });
  header.push(
    sep(),
    text(config.aiKey
      ? "-# Our AI answers first: just type in this channel. Press **Talk to a human** any time."
      : "-# A staff member will answer here soon. You can add more details below."),
    ticketButtons(!!config.aiKey),
  );

  const ordered = [...images, ...others];
  await rest.post(Routes.channelMessages(channel.id), {
    body: {
      flags: FLAGS.V2,
      components: [card(header)],
      attachments: ordered.map((f, n) => ({ id: n, filename: f.name })),
      allowed_mentions: { users: [user.id] },
    },
    files: ordered.map((f) => ({ name: f.name, data: f.data })),
  });

  if (config.aiKey) {
    answerSoon(channel.id, 0);
  } else if (config.staffRole) {
    await rest.post(Routes.channelMessages(channel.id), {
      body: { content: `<@&${config.staffRole}> new ticket`, allowed_mentions: { roles: [config.staffRole] } },
    }).catch(() => {});
  }
  return notice("Ticket opened", `Head to <#${channel.id}>. Only you and our staff can see it.`);
}

// ---------------------------------------------------------------------------
// Messages typed in a ticket
// ---------------------------------------------------------------------------
export async function onMessage(m) {
  if (!m.guild_id || m.author?.bot || m.webhook_id) return;
  if (!topics.has(m.channel_id)) return; // not a ticket (ticket topics are cached from the gateway)
  const t = parseTopic(topics.get(m.channel_id));
  if (!t) return;

  // A staff member writing takes the ticket over: the AI goes quiet.
  if (m.author.id !== t.owner) {
    if (config.staffRole && m.member?.roles?.includes(config.staffRole)) await setAi(m.channel_id, t, false);
    return;
  }
  if (t.ai) answerSoon(m.channel_id);
}

const pending = new Map(); // channelId -> timer (waits until the customer stops typing)
const busy = new Set();

function answerSoon(channelId, delay = config.aiCooldownMs) {
  clearTimeout(pending.get(channelId));
  pending.set(channelId, setTimeout(() => {
    pending.delete(channelId);
    runAnswer(channelId).catch((e) => console.error("[answer]", e));
  }, delay));
}

async function runAnswer(channelId) {
  if (busy.has(channelId)) return answerSoon(channelId); // one answer at a time; try again shortly
  busy.add(channelId);
  const typing = setInterval(() => rest.post(Routes.channelTyping(channelId)).catch(() => {}), 8000);
  rest.post(Routes.channelTyping(channelId)).catch(() => {});
  try {
    const t = await ticketOf(channelId, true);
    if (!t?.ai) return;
    const { convo, aiCount } = await conversation(channelId, t.owner);
    if (!convo.length || convo[convo.length - 1].role !== "user") return; // nothing new to answer
    if (aiCount >= config.aiMaxReplies) {
      await setAi(channelId, t, false);
      await post(channelId, [
        text(`**Lithium AI**\nI've reached my limit for this ticket, so a person will take over.${config.staffRole ? ` <@&${config.staffRole}>` : ""}`),
        ticketButtons(false),
      ], BLURPLE, { roles: config.staffRole ? [config.staffRole] : [] });
      return;
    }
    const shared = convo[0]?.content.includes("Account:");
    const answer = await askAI(convo, shared ? await accountSummary(t.owner) : null);
    if (!answer) {
      await post(channelId, [
        text("**Lithium AI**\nI can't answer right now. Press **Talk to a human** and our team will help."),
        ticketButtons(true),
      ], BLURPLE);
      return;
    }
    await post(channelId, [
      text(`**Lithium AI**\n${answer.slice(0, 3600)}`),
      text("-# AI answer · reply in this channel, or press Talk to a human"),
      ticketButtons(true),
    ], BLURPLE);
  } finally {
    clearInterval(typing);
    busy.delete(channelId);
  }
}

const post = (channelId, children, accent, mentions = {}) =>
  rest.post(Routes.channelMessages(channelId), {
    body: { ...v2(children, accent), allowed_mentions: { parse: [], ...mentions } },
  });

/** Rebuilds the chat from the channel: the opening form, the customer's messages and the AI's answers. */
async function conversation(channelId, ownerId) {
  const msgs = (await rest.get(Routes.channelMessages(channelId), { query: new URLSearchParams({ limit: "100" }) })).reverse();
  const convo = [];
  let aiCount = 0;
  const push = (role, content) => {
    if (!content) return;
    const last = convo[convo.length - 1];
    if (last && last.role === role) last.content += "\n" + content; // merge back-to-back messages
    else convo.push({ role, content });
  };
  for (const m of msgs) {
    if (m.author?.id === botId || m.author?.id === config.appId) {
      const parts = textsOf(m.components);
      if (parts[0]?.startsWith("## 🎫")) {
        push("user", parts.filter((p) => !p.startsWith("-# Our AI") && !p.startsWith("-# A staff")).join("\n").replace(/\nOpened by <@\d+> <t:\d+:\w>/, "").replace(/^## 🎫 /, "Problem type: "));
      } else if (parts[0]?.startsWith("**Lithium AI**")) {
        aiCount++;
        push("assistant", parts[0].slice("**Lithium AI**".length).trim());
      }
    } else if (m.author?.id === ownerId) {
      const files = (m.attachments ?? []).map((a) => `[attached ${a.content_type?.startsWith("image/") ? "image" : "file"}: ${a.filename}]`);
      push("user", [m.content, ...files].filter(Boolean).join("\n"));
    }
  }
  return { convo, aiCount };
}

// ---------------------------------------------------------------------------
// Closing
// ---------------------------------------------------------------------------
async function closeTicket(channelId, t, closedBy) {
  if (config.logChannel) {
    try {
      const msgs = (await rest.get(Routes.channelMessages(channelId), { query: new URLSearchParams({ limit: "100" }) })).reverse();
      const lines = msgs.map((m) => {
        const when = m.timestamp ? new Date(m.timestamp).toISOString().replace("T", " ").slice(0, 16) : "";
        const who = m.author?.id === botId || m.author?.id === config.appId ? "Bot" : `${m.author?.username ?? "?"} (${m.author?.id})`;
        const body = [m.content, ...textsOf(m.components), ...(m.attachments ?? []).map((a) => `[file] ${a.url}`)].filter(Boolean).join("\n");
        return `[${when}] ${who}\n${body}`;
      });
      const name = `ticket-${t.owner}-${Date.now()}.txt`;
      await rest.post(Routes.channelMessages(config.logChannel), {
        body: {
          flags: FLAGS.V2,
          allowed_mentions: { parse: [] },
          attachments: [{ id: 0, filename: name }],
          components: [card([
            text(`### Ticket closed\nOwner <@${t.owner}> · closed by <@${closedBy}> ${ts(new Date())} · ${msgs.length} messages`),
            { type: 13, file: { url: `attachment://${name}` } },
          ], GREY)],
        },
        files: [{ name, data: Buffer.from(lines.join("\n\n"), "utf8") }],
      });
    } catch (e) {
      console.error("[close] transcript", e.message);
    }
  }
  await new Promise((r) => setTimeout(r, 2500));
  await rest.delete(Routes.channel(channelId), { reason: "Ticket closed" }).catch((e) => console.error("[close] delete", e.message));
  forgetChannel(channelId);
}
