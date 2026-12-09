# Lithium Support bot

A separate, always-on Discord bot for support tickets. It runs next to your Lithium bot, which keeps doing keys, roles and the account panel.

**How it works for customers**

1. They press **Open ticket** on the support panel and fill in a short form: problem type, what happened, optional screenshots or log files, and whether to share their plan and PC status.
2. A private channel `ticket-<name>` opens that only they and your staff can see.
3. The AI answers within seconds. They just keep typing normally, and it answers each time (it waits a few seconds so two quick messages get one answer).
4. **Talk to a human** pings your staff role and switches the AI off. The AI also goes quiet as soon as a staff member types in the ticket.
5. **Close ticket** deletes the channel and posts a full transcript (`.txt`) to your log channel.

Each person can have one open ticket at a time. The AI stops after 20 answers per ticket (configurable) and hands over to staff. It reads your plan and PC data read-only and can never change keys, plans or HWIDs.

## 1. Create the bot in Discord (5 min)

1. Go to <https://discord.com/developers/applications>, click **New Application**, and name it, for example "Lithium Support".
2. **General Information:** copy the **Application ID**. Leave **Interactions Endpoint URL** empty: this bot gets clicks over its live connection.
3. **Bot:** click **Reset Token** and copy the token. Under **Privileged Gateway Intents**, turn on **Message Content Intent**.
4. **OAuth2 → URL Generator:** tick the `bot` and `applications.commands` scopes. Under bot permissions, tick **Manage Channels**, **View Channels**, **Send Messages**, **Embed Links**, **Attach Files** and **Read Message History**. Open the generated URL and add the bot to your server.
5. In your server:
   - Make a **Support Staff** role.
   - Make a **Tickets** category.
   - Make a staff-only **#ticket-logs** channel that the bot can see.
   - Copy their IDs: turn on Developer Mode in Discord settings, then right-click and choose **Copy ID**.

## 2. Get an AI key

- **DeepSeek (cheapest):** <https://platform.deepseek.com> → API keys. Keep the defaults `AI_BASE_URL=https://api.deepseek.com` and `AI_MODEL=deepseek-chat`.
- **OpenAI:** <https://platform.openai.com> → API keys. Set `AI_BASE_URL=https://api.openai.com/v1` and `AI_MODEL=gpt-4o-mini`.

Set a monthly spending limit in the provider's dashboard. Without `AI_API_KEY` the bot still works, but tickets just wait for staff.

## 3. Deploy on Northflank

1. Northflank → your project → **Create service → Combined service** (build and deploy from Git).
2. Pick this repository and branch. Under **Build settings**, choose **Dockerfile**, set the **build context** to `/support-bot` and the **Dockerfile location** to `/support-bot/Dockerfile`.
3. **Environment:** add the variables from `.env.example`. Mark `DISCORD_TOKEN`, `AI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as secrets.
4. **Ports (optional):** add port `8080` (HTTP, not public) with `PORT=8080`, and a health check on `/`. It answers `ok` once the bot is connected.
5. Use the smallest compute plan and 1 instance. **Don't run 2 instances**, or every message gets answered twice.
6. Deploy. The logs should show `Logged in as …` and `/support-panel is registered`.

## 4. Post the panel

In the channel where people should open tickets, type `/support-panel` (you need Manage Server).

## Teaching the AI

Edit `knowledge.md`: your known fixes, antivirus steps, common errors. The AI reads it before every answer, and redeploying picks up changes. For quick changes without a redeploy, put extra notes in the `SUPPORT_NOTES` variable.

## Run it on your own PC (testing)

```bash
cd support-bot
cp .env.example .env    # fill in the values
npm install
npm run dev
```

Only run one copy at a time (your PC or Northflank), never both.
