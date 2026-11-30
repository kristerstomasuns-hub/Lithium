# Lithium security notes

How the paywall is protected, what was hardened on 30 November 2026, and what
you need to do once to switch it all on.

## Where the paywall actually is

The website can't give anyone a plan. Every plan comes from one place:

1. **Komerza pays → `komerza-delivery` makes a key.** Komerza signs each call
   with your webhook secret (HMAC-SHA256). Calls without a valid signature are
   refused, and if the secret isn't set, every call is refused.
2. **Redeeming a key** runs only on the server (`redeem-key`, or the Discord
   panel). Keys are 100 bits of real randomness, so guessing one is hopeless,
   and a key can only be redeemed once (a single atomic database update).
3. **The app checks the key** with `license-check`, which looks up the plan
   and the HWID lock in the database.

Signed-in users can only *read* their own plan and history. They have no write
access to any plan table, and every database function that changes plans or
keys can only be called by the server.

## What was fixed

| Area | Problem | Fix |
|---|---|---|
| Work.ink free keys | `WORKINK_LINK_ID` was optional. Without it, a token from *any* Work.ink link passed, so someone could make an ad-free Work.ink link and get free keys. | The link ID is now required. Without it the Work.ink route stays off. |
| Buyer email matching | Keys were matched to buyers by email, including unverified Discord emails. Someone could put a buyer's email on an unverified Discord account and receive their key. | Only Discord accounts with a **verified** email are matched. |
| Discord ID | It could fall back to profile fields a user can edit themselves (e.g. after an email/password sign-up through the public API). | Only the Discord login identity is trusted. |
| `/panel` command | Admin-only was enforced by Discord's command setting alone, which server admins can change. | The bot also checks Administrator / Manage Server itself. |
| Cron secret | Compared in a way that could leak timing. | Constant-time comparison. |
| Plan tables | Write access was blocked by row-level security only. | Write privileges are also revoked from visitors and signed-in users. |
| Ended Lifetime plans | An ended Lifetime plan still blocked new keys ("You already have Lifetime"). | Only an *active* Lifetime blocks a new key. |
| Roles vs plans | Removing a plan by hand left the role; removing a role in Discord was never fixed. | The sync job now keeps Discord matching the database both ways (see below). |

## Roles stay linked to plans

The database is the source of truth. Every run, `sync-roles`:

- reminds people 3 days before their plan ends
- removes the role and DMs them when a plan expires
- gives the role to new plans
- removes the role when a plan row is deleted in any way (`end_plan`, the table
  editor, anything), unless they've redeemed a new plan since
- gives the role back if someone with an active plan lost it in Discord
- removes plan roles from anyone who holds one without the matching plan

Run it **every 10 minutes**. The last step needs **Server Members Intent**
switched on for the bot (Discord Developer Portal → your app → Bot). Without it,
that one step is skipped.

To end someone's plan (their role goes on the next run):

```sql
select * from public.end_plan('DISCORD_USER_ID');
```

## Do this once

1. **Re-run** `supabase/migrations/001_licenses.sql` in the SQL editor.
2. **Re-deploy** these functions: `free-key`, `redeem-key`, `sync-roles`,
   `discord-interactions`, `license-check` and `komerza-delivery`.
3. **Work.ink:** set `WORKINK_LINK_ID` on `free-key` (the number in your Work.ink
   link's settings). The Work.ink route stays off until you do.
4. **Supabase → Authentication → Providers:** turn **Email** off (and
   anonymous sign-ins, if on). Lithium only signs in with Discord.
5. **Cron:** call `sync-roles` every 10 minutes, and switch on Server Members
   Intent for the bot.
6. Keep `SUPABASE_SERVICE_ROLE_KEY`, `DISCORD_BOT_TOKEN`, the Discord client
   secret, `KOMERZA_WEBHOOK_SECRETS`, `CRON_SECRET` and `LICENSE_SIGNING_KEY`
   out of the website, the app and chat.

## Signed licence answers (do this for the app)

Without signatures, someone can put a proxy (Fiddler, Charles, …) between the
app and Supabase and change `"ok": false` into `"ok": true`. It's the most
common way paid executors get cracked. `license-check` can sign every answer
so the app can tell a real answer from a forged one.

**1. Make a key pair** (on your PC, with Node installed):

```
node -e "const c=require('crypto');const k=c.generateKeyPairSync('ed25519');console.log('LICENSE_SIGNING_KEY='+k.privateKey.export({type:'pkcs8',format:'der'}).toString('base64'));console.log('PUBLIC_KEY='+k.publicKey.export({type:'spki',format:'der'}).subarray(12).toString('base64'))"
```

- `LICENSE_SIGNING_KEY` → secret on the `license-check` function. Never ship it.
- `PUBLIC_KEY` → built into the app. It's safe to ship.

**2. In the app,** for every check:

1. Make a random nonce (16–128 characters, `A-Z a-z 0-9 _ -`).
2. POST `{ key, hwid, nonce }` to `license-check`.
3. Rebuild the signed text exactly:
   `lithium-license|v1|<nonce>|<1 or 0>|<plan, or the error code>|<expires_at or empty>|<ts>`
4. Verify `sig` (base64 Ed25519) against it with `PUBLIC_KEY`.
5. Only accept the answer if the signature is valid, the nonce is the one you
   just sent, and `ts` is within 5 minutes of the PC's clock.

Rust (Tauri) example with `ed25519-dalek` and `base64`:

```rust
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use ed25519_dalek::{Signature, Verifier, VerifyingKey};

const PUBLIC_KEY_B64: &str = "PASTE_PUBLIC_KEY_HERE";

fn answer_is_genuine(nonce: &str, r: &serde_json::Value) -> bool {
    let ok = r["ok"].as_bool().unwrap_or(false);
    let what = if ok { r["plan"].as_str().unwrap_or("") } else { r["error"].as_str().unwrap_or("") };
    let exp = r["expires_at"].as_str().unwrap_or("");
    let ts = r["ts"].as_i64().unwrap_or(0);
    let msg = format!("lithium-license|v1|{}|{}|{}|{}|{}", nonce, if ok { 1 } else { 0 }, what, exp, ts);
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64;
    if (now - ts).abs() > 5 * 60 * 1000 { return false; }
    let (Ok(pk), Ok(sig)) = (B64.decode(PUBLIC_KEY_B64), B64.decode(r["sig"].as_str().unwrap_or(""))) else { return false };
    let (Ok(pk), Ok(sig)) = (<[u8; 32]>::try_from(pk.as_slice()), Signature::from_slice(&sig)) else { return false };
    let Ok(vk) = VerifyingKey::from_bytes(&pk) else { return false };
    vk.verify(msg.as_bytes(), &sig).is_ok()
}
```

Until you set `LICENSE_SIGNING_KEY`, `license-check` answers exactly as before,
so the current app keeps working.

## What a server can't stop

- **A patched app.** If someone edits the app so it never asks the server,
  nothing on the server can catch it. Signed answers block the easy
  proxy-based cracks; obfuscating the app and moving real work behind the
  licence (for example, downloading part of the app only after a valid
  signed answer) raises the bar further.
- **HWID spoofing.** The HWID is whatever the app sends, so a modified app can
  fake one to share a key. The lock still stops normal key sharing.
- **Ad-link bypass sites.** Some sites skip Work.ink and LootLabs steps. The
  one-time tokens, the link-ID check, the LootLabs nonce and the minimum time
  make this harder; no ad-link setup is bypass-proof.
