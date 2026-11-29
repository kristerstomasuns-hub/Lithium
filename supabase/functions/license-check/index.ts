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

function reply(body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

function fail(code: string, extra: Record<string, unknown> = {}): Response {
  return reply({ ok: false, error: code, message: MESSAGES[code] ?? MESSAGES.SERVER, ...extra });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  let body: { key?: unknown; hwid?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return fail("BAD_REQUEST");
  }
  const key = String(body.key ?? "").toUpperCase().replace(/\s+/g, "");
  const hwid = String(body.hwid ?? "").trim();
  if (!/^LITH(-[A-Z0-9]{5}){4}$/.test(key) || hwid.length < 8 || hwid.length > 512) {
    return fail("BAD_REQUEST");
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
    return fail("SERVER");
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.ok) return fail(row?.reason ?? "SERVER");
  return reply({ ok: true, plan: row.plan, expires_at: row.expires_at });
});
