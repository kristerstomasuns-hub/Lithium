// =============================================================================
// komerza-delivery — Supabase Edge Function (Komerza "Dynamic Delivery")
//
// Komerza calls this when an order is paid. We create one licence key per unit
// in the database and return them; Komerza shows them on the order page and
// emails them to the buyer.
//
// Set one URL per product variant in Komerza, with the plan in the query:
//   https://<project>.supabase.co/functions/v1/komerza-delivery?plan=starter
//   https://<project>.supabase.co/functions/v1/komerza-delivery?plan=pro
//   https://<project>.supabase.co/functions/v1/komerza-delivery?plan=lifetime
//
// Secrets:
//   KOMERZA_WEBHOOK_SECRETS  the webhook secret(s) Komerza generated; if each
//                            variant has its own, separate them with commas.
//
// Deploy with JWT verification OFF (Komerza doesn't send a Supabase token);
// the X-Signature HMAC check below is what keeps it private.
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

const PLANS = new Set(["starter", "pro", "lifetime"]);
const SECRETS = (Deno.env.get("KOMERZA_WEBHOOK_SECRETS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison of two hex strings (case-insensitive). */
function sameHex(a: string, b: string): boolean {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signatureOk(raw: string, header: string | null): Promise<boolean> {
  if (!header || SECRETS.length === 0) return false;
  const given = header.trim().replace(/^sha256=/i, "");
  for (const secret of SECRETS) {
    if (sameHex(await hmacHex(secret, raw), given)) return true;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await signatureOk(raw, req.headers.get("X-Signature")))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const plan = (new URL(req.url).searchParams.get("plan") ?? "").toLowerCase();
  if (!PLANS.has(plan)) {
    console.error("komerza-delivery: missing or unknown ?plan= in the webhook URL");
    return new Response("Unknown plan", { status: 400 });
  }

  let payload: {
    lineItemId?: string;
    quantity?: number;
    order?: { id?: string; customer?: { email?: string } };
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const lineItem = String(payload.lineItemId ?? "");
  const quantity = Math.max(1, Math.min(100, Number(payload.quantity) || 1));
  if (!lineItem) return new Response("Missing lineItemId", { status: 400 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data, error } = await admin.rpc("issue_license_keys", {
    p_plan: plan,
    p_count: quantity,
    p_line_item: lineItem,
    p_order: payload.order?.id ?? null,
    p_email: payload.order?.customer?.email ?? null,
  });
  if (error) {
    console.error("issue_license_keys failed", error);
    return new Response("Could not issue keys", { status: 500 }); // Komerza retries
  }

  const keys = (data as unknown[]).map((row) =>
    typeof row === "string" ? row : (row as Record<string, string>).issue_license_keys
  );
  return new Response(JSON.stringify({ items: keys }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
