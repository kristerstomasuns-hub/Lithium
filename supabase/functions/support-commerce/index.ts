// support-commerce — public, always-fresh feed of the store's enabled
// customer payment methods for the Discord support bot.
//
// Sources, in order:
//   1. Komerza API  — used automatically when KOMERZA_API_KEY is set.
//   2. MANUAL list  — owner-maintained fallback (edit + redeploy).
// Any Komerza error falls back to MANUAL, so the feed is never blank or
// fabricated. updated_at is current on every read, so it is never stale.
//
// To go live on the API: set the KOMERZA_API_KEY secret (and, if the
// endpoint needs them, KOMERZA_STORE_ID / KOMERZA_METHODS_PATH). No code
// change needed unless Komerza's response shape differs from the common
// shapes handled below.

const MANUAL: string[] = ["Credit/debit card", "PayPal"];

const KEY = Deno.env.get("KOMERZA_API_KEY") ?? "";
const BASE = (Deno.env.get("KOMERZA_API_BASE") ?? "https://api.komerza.com").replace(/\/+$/, "");
const STORE = Deno.env.get("KOMERZA_STORE_ID") ?? "";
// Path template; {storeId} is substituted. Default is a best guess — if it is
// wrong the request simply fails and MANUAL is used, so nothing breaks.
const PATH = Deno.env.get("KOMERZA_METHODS_PATH") ?? "/stores/{storeId}/payment-methods";

const ALLOWED = /^[A-Za-z0-9 ()+.,/-]{1,60}$/;
function clean(list: unknown[]): string[] {
  const out: string[] = [];
  for (const v of list) {
    const s = String(v ?? "").trim();
    if (s && ALLOWED.test(s) && !out.includes(s)) out.push(s);
  }
  return out.slice(0, 20);
}

function isEnabled(m: any): boolean {
  if (m == null || typeof m !== "object") return false;
  if (m.enabled === false || m.active === false) return false;
  if (typeof m.status === "string" && !/^(active|enabled|on|live)$/i.test(m.status)) return false;
  return true;
}
function nameOf(m: any): string {
  if (typeof m === "string") return m;
  return String(m?.displayName ?? m?.name ?? m?.label ?? m?.title ?? m?.type ?? m?.method ?? "");
}

async function fromKomerza(): Promise<string[] | null> {
  if (!KEY) return null;
  try {
    const url = BASE + PATH.replace("{storeId}", encodeURIComponent(STORE));
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return null;
    const j: any = await r.json();
    const arr: unknown[] = Array.isArray(j) ? j
      : (j.data ?? j.paymentMethods ?? j.payment_methods ?? j.methods ?? j.result ?? j.items ?? []);
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const names = arr.filter(isEnabled).map(nameOf);
    const cleaned = clean(names);
    return cleaned.length ? cleaned : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS" } });
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "method" }), { status: 405, headers: { "content-type": "application/json" } });
  }
  const live = await fromKomerza();
  const methods = live ?? clean(MANUAL);
  const body = JSON.stringify({ schema: 1, updated_at: new Date().toISOString(), payment_methods: methods, source: live ? "komerza" : "manual" });
  return new Response(body, {
    headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" },
  });
});
