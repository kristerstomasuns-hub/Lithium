// =============================================================================
// license-check — Supabase Edge Function (called by the Lithium desktop app)
//
// POST https://<project>.supabase.co/functions/v1/license-check
//   { "key": "LITH-XXXXX-XXXXX-XXXXX-XXXXX", "hwid": "<this PC's hardware id>" }
//
// The key must already be redeemed on the website. The first PC that checks
// in is locked to the plan; other PCs get HWID_MISMATCH until the user resets
// it on the dashboard (once every 3 days). HWIDs are stored only as hashes.
//
// Answers 200 with JSON:
//   { ok: true,  plan: "pro", expires_at: "2026-12-29T…" | null }
//   { ok: false, error: "KEY_INVALID" | "KEY_NOT_REDEEMED" | "EXPIRED" |
//                       "HWID_MISMATCH" | "BAD_REQUEST", message: "…" }
//
// Deploy with JWT verification OFF (the app has no website login).
// Optional secret: HWID_PEPPER (any random string, mixed into the hash).
//
// Signed answers (recommended): set LICENSE_SIGNING_KEY to an Ed25519 private
// key (base64 PKCS#8). When the app sends a random "nonce" (16-128 chars), every
// answer also carries:
//   ts:  server time in ms
//   sig: base64 Ed25519 signature of
//        lithium-license|v1|<nonce>|<ok>|<plan or error>|<expires_at or "">|<ts>
// The app checks sig with the matching PUBLIC key built into it, that the nonce
// is the one it just sent, and that ts is recent. A proxy or fake server can't
// turn "expired" into "ok", and old answers can't be replayed.
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

const PEPPER = Deno.env.get("HWID_PEPPER") ?? "lithium";

const MESSAGES: Record<string, string> = {
  KEY_INVALID: "That key doesn't exist.",
  KEY_NOT_REDEEMED: "Redeem this key on lithium-exec.com first (Dashboard → Redeem a key).",
  EXPIRED: "Your plan has ended. Renew on lithium-exec.com.",
  HWID_MISMATCH: "This key is locked to another PC. Reset your HWID on the dashboard (once every 3 days).",
  BAD_REQUEST: "Send a key and a hwid.",
  SERVER: "Server error. Try again in a minute.",
};

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const SIGNING_KEY_B64 = Deno.env.get("LICENSE_SIGNING_KEY") ?? "";
let signingKey: Promise<CryptoKey> | null = null;
function getSigningKey(): Promise<CryptoKey> | null {
  if (!SIGNING_KEY_B64) return null;
  signingKey ??= crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(SIGNING_KEY_B64.trim()), (c) => c.charCodeAt(0)),
    { name: "Ed25519" },
    false,
    ["sign"],
  );
  return signingKey;
}

async function reply(body: Record<string, unknown>, nonce = ""): Promise<Response> {
  const keyP = getSigningKey();
  if (keyP && nonce) {
    const ts = Date.now();
    const what = body.ok ? String(body.plan ?? "") : String(body.error ?? "");
    const msg = `lithium-license|v1|${nonce}|${body.ok ? "1" : "0"}|${what}|${body.expires_at ?? ""}|${ts}`;
    try {
      const sig = new Uint8Array(await crypto.subtle.sign("Ed25519", await keyP, new TextEncoder().encode(msg)));
      body = { ...body, ts, sig: btoa(String.fromCharCode(...sig)) };
    } catch (e) {
      console.error("signing failed (check LICENSE_SIGNING_KEY)", e);
    }
  }
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

function fail(code: string, nonce = ""): Promise<Response> {
  return reply({ ok: false, error: code, message: MESSAGES[code] ?? MESSAGES.SERVER }, nonce);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  let body: { key?: unknown; hwid?: unknown; nonce?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return fail("BAD_REQUEST");
  }
  const rawNonce = typeof body.nonce === "string" ? body.nonce : "";
  const nonce = /^[A-Za-z0-9_-]{16,128}$/.test(rawNonce) ? rawNonce : "";
  const key = String(body.key ?? "").toUpperCase().replace(/\s+/g, "");
  const hwid = String(body.hwid ?? "").trim();
  if (!/^LITH(-[A-Z0-9]{5}){4}$/.test(key) || hwid.length < 8 || hwid.length > 512) {
    return fail("BAD_REQUEST", nonce);
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data, error } = await admin.rpc("check_license", {
    p_key: key,
    p_hwid_hash: await sha256Hex(`${PEPPER}:${hwid}`),
  });
  if (error) {
    console.error("check_license failed", error.message);
    return fail("SERVER", nonce);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.ok) return fail(row?.reason ?? "SERVER", nonce);
  return reply({ ok: true, plan: row.plan, expires_at: row.expires_at }, nonce);
});
