# Lithium website

Static site for the Lithium desktop product, its interactive interface preview, Discord account portal, pricing, and product information.

## Pages

- `/` — landing page, interface demo, plans, FAQ, and download
- `/dashboard.html` — Discord sign-in
- `/create-account.html` — first-time Discord registration (accounts are created on the first successful sign-in)
- `/account.html` — signed-in Discord identity and sign-out
- `/register.html` — reseller access page using the Discord account flow (reseller permissions are not configured)
- `/docs.html` — temporary documentation landing page
- `/app/` — browser-based interface demo with simulated Roblox behavior

## Local preview

```bash
python -m http.server 8000
```

Open `http://127.0.0.1:8000/`. The site has no build step.

## Discord account and checkout setup

- Configure Supabase Discord OAuth and the public project values in `supabase-config.js` using [`ACCOUNT_SETUP.md`](ACCOUNT_SETUP.md).
- Add the three hosted Komerza product URLs in `komerza-config.js`. Until then, the pricing buttons explain that checkout is not ready.
- The website redirects customers to Komerza; it does not process card or bank payments itself.
- A Komerza payment is not yet linked to desktop-app license activation or entitlement checks.
- Never commit a Discord client secret, Supabase service-role key, Komerza API credential, or webhook secret.

## Hosting

The production site is configured through GitHub Pages from the `main` branch and repository root. The `_headers`, `_redirects`, and `wrangler.toml` files are retained for the inactive Cloudflare Pages configuration.

## Notes

- The `/app/` preview is a static UI demo using a Tauri shim and simulated Roblox backend. It does not execute Roblox actions in the browser.
- `downloads/Lithium-1.0.0.exe` is the current Windows download linked from the site.
