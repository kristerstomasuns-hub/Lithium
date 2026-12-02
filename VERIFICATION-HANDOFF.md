# Discord verification integration

Deployed 2026-12-02 to the existing Lithium Supabase project `osavauxqnqfecpxahwgp` and website `lithium-exec.com`. Discord bot source is `Skarmy225/Ghost.lua`, branch `support-bot`.

## Remaining activation step

ProxyCheck key is configured and live readiness passes. Verification is now enabled with the selected verified role. A missing EXECUTE grant initially prevented every link from starting; migration 202612020003 grants only service_role access to start, claim and cleanup RPCs. Live bot-to-Edge challenge creation now returns HTTP 200; its isolated fixture was deleted. Database approval/replay tests now run as service_role and pass with rollback. A real member browser-to-role test is still required; no public panel was posted by the agent.

## Flow

Discord creates a random, single-use, ten-minute challenge bound to the member, guild, verified role and exact security policy. The website requires the authenticated user's linked Discord identity to match. The member confirms the checks before they run. The server validates current policy, account age, signed device cookie and enabled network checks. A database transaction consumes the challenge once and creates a role job. The bot validates the job and applies only the selected ordinary access role. The website displays success only after the bot acknowledges that assignment.

Unavailable or malformed enabled network checks never pass. Global network calls are limited to 1,000 per day, with a durable per-challenge attempt limit and cooldown. Only verified ingress headers are used, not client-supplied forwarded-for. Device associations use signed cookies and HMACs; clearing cookies or changing browsers can evade device recognition, so this is not guaranteed alternate-account identification. Browsers blocking cross-site cookies may require another browser or staff review. Shared IP alone does not block a member. No automatic bans are implemented.

All verification tables retain RLS and deny browser roles direct access; service_role has the needed narrow table and sequence privileges. No secrets are stored in this repository. Existing cleanup removes old records when the enabled bot polls; it is not an independent scheduled retention job.

## Payment feed

`support-commerce` publishes the owner's confirmed card/PayPal list. Its timestamp is feed generation time, not evidence that a payment processor was just checked. Automatic Komerza methods still require a documented endpoint, store ID and private API key; no guessed endpoint is used.

## Validation

- Seven security/browser-state tests passed (`node --test tests/verification-security.test.mjs`). Browser-state test uses a simulated DOM, not a real browser.
- Live database rollback-only test passed for identity binding, rate limit, atomic claim, replay rejection and stripping private association hashes. All fixtures rolled back.
- Live table privilege checks confirmed RLS, service access and no anonymous/authenticated direct access.
- Bot regression suite: 145 passing tests. Deployed bot revision `f190d6e1bb0e83e9b1a5fe13143886f79e1c2e1b`; health HTTP 200; runtime environment and archive credential preserved.
- Live website includes the confirmation and pending-role flow. Live merchant feed and bot catalog return expected plans and methods.
- Full browser-to-role flow has NOT been verified with a real member and provider key. Do not report the complete verification flow as ready until this succeeds.
