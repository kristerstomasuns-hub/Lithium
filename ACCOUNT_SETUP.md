# Discord account and Komerza checkout setup

The website uses Supabase Auth for Discord OAuth. Visitors use one Discord identity to create and sign in to a Lithium website account. Supabase handles the OAuth exchange; the browser never receives the Discord client secret.

## Enable Discord sign-in

1. Create a Supabase project.
2. In Supabase Authentication → Sign In / Providers → Discord, enable Discord and copy the callback URL shown there. It has the form `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Create a Discord application in the Discord Developer Portal. Add that Supabase callback URL to the Discord application's OAuth2 redirect URLs. Copy its client ID and client secret into the Discord provider settings in Supabase. Do not put the Discord client secret in this repository.
4. In Supabase Authentication → URL Configuration, set the Site URL to `https://lithium-exec.com` and allow `https://lithium-exec.com/account.html` plus the local preview URL during testing (for example `http://127.0.0.1:8000/account.html`).
5. Put the Supabase Project URL and public publishable key in `supabase-config.js`. The publishable key is meant for browser use; never add a service-role key or Discord secret to a public file.
6. Test first-time Discord sign-in, repeat sign-in, cancel/error handling, account display, session persistence, sign-out, and the production redirect.

The browser requests Discord `identify email` scopes. A first successful OAuth sign-in creates the Supabase user automatically. The account page displays the Discord name and provider user ID returned by Supabase.

## Add hosted Komerza checkout links

Create and configure the three current offers in your Komerza store, then copy each hosted product checkout URL into `komerza-config.js`:

- `starter` — $5 / 7 days
- `pro` — $10 / 30 days
- `lifetime` — $20 one-time

Only customer-facing HTTPS checkout URLs belong in that public file. Do not put merchant dashboard credentials, API keys, or webhooks secrets there. The links remain disabled until a valid HTTPS URL is added for each offer. The plan cards then open the corresponding Komerza checkout in a new tab.

The fourth offer has not been specified yet; add it to the pricing page and this map after its name, price, duration, and Komerza product link are known.

## Current boundary

This repository does not contain the Supabase project URL/key or Komerza product URLs, so OAuth and checkout are prepared but not active until those values are configured. Live OAuth was not testable without the project and Discord app. A successful Komerza payment is not currently synchronized to desktop-app entitlements; license delivery/verification must be connected to the desktop app before describing paid access as activated.

References: [Supabase Discord provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-discord), [Komerza hosted checkout](https://komerza.com/features/checkout).
