# Lithium: accounts, keys and Discord roles

How it works once set up:

1. A visitor picks a plan → signs in with Discord → lands on **account.html** with that plan selected. The page tells them which email to pay with (the one on their Discord account).
2. **Checkout →** opens the Komerza product page for that plan.
3. After payment Komerza calls `komerza-delivery`, which creates a key in Supabase. Komerza shows it on the order page and emails it. **If the buyer paid with their Discord account's email, the bot also DMs them the key** ("🎉 Thanks for buying Pro! Here's your key … Redeem now").
   The buyer pastes the key into **Redeem a key** on the dashboard, which starts the plan, gives the Discord role and DMs a confirmation. Unused keys never expire, so keys can be gifted.
4. The plan clock starts when the key is redeemed: Starter 7 days, Pro 30 days, Lifetime never expires; extra keys stack onto the remaining time.
5. `sync-roles` runs every 10 minutes: re-checks every plan role against the database, DMs a reminder 3 days before a plan ends, removes the role and DMs "your plan has ended" when it does, and gives roles to anyone who joined the server late.

The bot can only DM people who share a server with it and allow DMs; sign-in adds buyers to your server automatically, and the dashboard and email still work if a DM can't be delivered.

Everything secret (bot token, webhook secret) lives in Supabase. The website only has public values.

---

## 1. Database (2 min)

Supabase → **SQL Editor** → New query → paste all of `supabase/migrations/001_licenses.sql` → **Run**.

## 2. Discord bot (5 min)

1. Discord Developer Portal → your app (the one used for sign-in is fine) → **Bot** → **Reset Token** → copy it. Never put it on the website.
2. **OAuth2 → URL Generator**: scopes `bot`; permissions **Manage Roles** and **Create Instant Invite**. Open the URL and add the bot to your server.
3. Give the bot **View Channel**, **Send Messages** and **Embed Links** in your sales channel (it posts "🛒 New purchase" there).
4. In your server: create roles **Starter**, **Pro**, **Lifetime**. In Server Settings → Roles, **drag the bot's role above these three** (Discord blocks it otherwise).
5. Turn on Developer Mode (User Settings → Advanced). Right-click your server → **Copy Server ID**; right-click each role → **Copy Role ID**.

## 3. Edge Functions (5 min)

With the Supabase CLI (`npm i -g supabase`), from the `lithium-website` folder:

```bash
supabase login
supabase link --project-ref osavauxqnqfecpxahwgp
supabase functions deploy redeem-key
supabase functions deploy komerza-delivery --no-verify-jwt
supabase functions deploy sync-roles --no-verify-jwt
```

(Or create each function in Supabase → **Edge Functions → Deploy a new function → Via editor**, paste the file, and turn **Verify JWT** off for `komerza-delivery` and `sync-roles`.)

Then Supabase → **Edge Functions → Secrets**, add:

| Name | Value |
| --- | --- |
| `DISCORD_BOT_TOKEN` | bot token from step 2 |
| `DISCORD_GUILD_ID` | server ID |
| `DISCORD_ROLE_STARTER` | Starter role ID |
| `DISCORD_ROLE_PRO` | Pro role ID |
| `DISCORD_ROLE_LIFETIME` | Lifetime role ID |
| `KOMERZA_WEBHOOK_SECRETS` | Komerza webhook secret(s) from step 4, comma-separated if each variant has its own |
| `CRON_SECRET` | any long random string you make up |
| `SITE_URL` | optional, defaults to `https://lithium-exec.com` (used in DM buttons) |
| `DISCORD_SALES_CHANNEL_ID` | optional, defaults to `1542554204307193977`; the channel where the bot posts each purchase |

## 4. Komerza (5 min)

For each plan variant (Starter / Pro / Lifetime):

1. Delivery method: **Dynamic Delivery**.
2. Webhook URL (note the plan at the end):
   - `https://osavauxqnqfecpxahwgp.supabase.co/functions/v1/komerza-delivery?plan=starter`
   - `…/komerza-delivery?plan=pro`
   - `…/komerza-delivery?plan=lifetime`
   (If Komerza drops the `?plan=` part, use `…/komerza-delivery/starter`, `…/pro`, `…/lifetime` instead.)
3. Generate the webhook secret → add it to `KOMERZA_WEBHOOK_SECRETS`.
4. Optional: also add **Instructions** delivery: "Redeem your key at https://lithium-exec.com/account.html".

Then put each variant's public checkout link into `komerza-config.js`. The **Checkout** button turns on automatically.

## 5. Schedule role clean-up (2 min)

Supabase → **Integrations → Cron** → enable → **Create job**:
- Schedule: every 10 minutes (`*/10 * * * *`)
- Type: **Supabase Edge Function** → `sync-roles`, method POST
- Header: `x-cron-secret` = your `CRON_SECRET`

## 6. Test

1. SQL Editor: `select * from generate_license_keys('starter', 1, 'test');` copy the key.
2. Sign in on the site → Redeem the key → you should see "Starter activated" and get the Starter role.
3. Make it expire now: `update entitlements set expires_at = now() where plan = 'starter';` then run the cron job once (Cron → Run). The role should disappear.
4. Do a real (or 100%-discount) Komerza order and check the key arrives by email. Komerza → **Webhook Execution Logs** shows each call.

## Handy SQL

```sql
-- Keys for giveaways / support
select * from generate_license_keys('pro', 5, 'giveaway');

-- Who has what
select e.plan, e.expires_at, e.role_synced, u.raw_user_meta_data->>'full_name' as name
from entitlements e join auth.users u on u.id = e.user_id order by e.updated_at desc;

-- Look up a key
select * from license_keys where key = 'LITH-XXXXX-XXXXX-XXXXX-XXXXX';
```

## Device lock (HWID) for the desktop app

Deploy `supabase/functions/license-check` (JWT verification **off**). Optionally add a secret `HWID_PEPPER` (any random string). Do this before any PCs are linked, because changing it later unlinks every PC.

The desktop app calls it on start-up with the user's key and a stable hardware ID:

```http
POST https://osavauxqnqfecpxahwgp.supabase.co/functions/v1/license-check
Content-Type: application/json

{ "key": "LITH-XXXXX-XXXXX-XXXXX-XXXXX", "hwid": "<stable id for this PC>" }
```

Responses (always HTTP 200):

| Response | Meaning |
| --- | --- |
| `{ "ok": true, "plan": "pro", "expires_at": "…" }` | Allowed (`expires_at` is `null` for Lifetime) |
| `{ "ok": false, "error": "KEY_NOT_REDEEMED" }` | Redeem the key on the website first |
| `{ "ok": false, "error": "HWID_MISMATCH" }` | Locked to another PC; reset on the dashboard |
| `{ "ok": false, "error": "EXPIRED" }` | Plan ended |
| `{ "ok": false, "error": "KEY_INVALID" }` | Unknown key |

Every error also includes a ready-to-show `message`. The first PC that checks in is linked. Users can reset from the dashboard's **Device (HWID)** card once every 3 days.

## Discord account panel (Link · Purchase · Redeem · Reset · Stats)

1. Deploy `supabase/functions/discord-interactions` with JWT verification **off**.
2. Discord Developer Portal → your app → **General Information**: copy **Application ID** and **Public Key**. In Supabase Secrets add `DISCORD_APP_ID` and `DISCORD_PUBLIC_KEY`.
3. Same page → **Interactions Endpoint URL**: `https://osavauxqnqfecpxahwgp.supabase.co/functions/v1/discord-interactions` → Save (Discord tests it; it must save without an error).
4. Register the `/panel` command once by opening in your browser:
   `https://osavauxqnqfecpxahwgp.supabase.co/functions/v1/discord-interactions?setup=YOUR_CRON_SECRET`
5. In Discord, go to the channel for the panel and type `/panel` (admins only).

Buttons: **Link** opens Discord authorization for the site and lands on the dashboard signed in; **Purchase** opens pricing; **Redeem** opens a key pop-up; **Reset** resets the HWID (3-day cooldown); **Stats** shows plan, days left, role and PC link. Replies are private (only the clicker sees them).

## Free plan (24-hour keys: 1 Work.ink checkpoint, or 2 LootLabs checkpoints)

1. **Re-run** `supabase/migrations/001_licenses.sql` (adds the `free` plan, `free_checkpoints` and `grant_free_key`).
2. **Work.ink:** create a link with **Key System** turned on and this destination:
   `https://lithium-exec.com/free?wk={TOKEN}`
3. **LootLabs:** create a link (any destination, e.g. `https://lithium-exec.com/free`; we replace it per visitor with `&data=`). Fill in your creator details and get an API token (Settings → API).
4. **Secrets** (Edge Functions → Secrets):
   - `WORKINK_LINK` = your Work.ink link URL
   - `WORKINK_LINK_ID` = **required**: the numeric link ID. Without it the Work.ink route stays off, because tokens from any other Work.ink link would count.
   - `LOOTLABS_LINK` = your LootLabs link URL
   - `LOOTLABS_API_TOKEN` = your LootLabs API token
   - `LOOTLABS_LINK_2` = (optional) a second LootLabs link for step 2
   - You can set up just one provider; the page only offers the ones configured.
   - `FREE_KEY_HOURS` = (optional) default 24
5. **Deploy** `supabase/functions/free-key/index.ts` as a new function named `free-key` with **Verify JWT ON**.
6. **Re-deploy** `sync-roles`, `redeem-key`, `discord-interactions` and `komerza-delivery` (they now know the Free plan).
