# Lithium

Static website for Lithium — landing page, executor preview, sign-in screen and reseller registration screen.

## Pages

- `/` — landing page with the embedded live executor preview (`app/`)
- `/dashboard.html` — sign-in screen (also `/dashboard` via `_redirects`)
- `/register.html` — reseller create-account screen (also `/register`)
- `/app/` — the demo executor UI loaded in the landing-page preview

## Local preview

```bash
python -m http.server 8000
```

Open `http://127.0.0.1:8000/`.

No build step, no server, no dependencies — it is plain static HTML/CSS/JS.

## Deploy to Cloudflare Pages

### Git integration (recommended)

1. Push this repo to GitHub.
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select this repository.
4. Framework preset: **None**.
5. Build command: leave **empty**.
6. Build output directory: **`/`**.
7. Save and Deploy.

Cloudflare Pages picks up `_headers` and `_redirects` automatically.

### Wrangler CLI

```bash
npx wrangler pages deploy . --project-name lithium
```

`wrangler.toml` sets the Pages project name and output directory.

## Notes

- The sign-in and registration screens are **front-end demos**. They validate and show a demo notice; they do not create real sessions. For real authentication, connect Cloudflare Pages Functions + D1/KV, or Supabase, and replace the demo submit handlers.
- The `/app/` preview is a static demo of the executor UI. It uses a Tauri shim for demo commands and calls the public ScriptBlox API for live script search.
- `_headers` sets CSP, frame/referrer/permissions headers and cache policy. `_redirects` adds `/dashboard` and `/register` aliases.
