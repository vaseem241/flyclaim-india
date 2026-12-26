// FlyClaim India — Razorpay webhook -> single-use unlock codes (Cloudflare Worker).
//
// Setup (owner only, see README.md):
//   1. Create a KV namespace and bind it as UNLOCK_CODES (see wrangler.toml).
//   2. Set secrets (never commit them):
//        wrangler secret put RAZORPAY_WEBHOOK_SECRET
//        wrangler secret put ADMIN_TOKEN        (optional, for manual code issue)
//   3. In Razorpay Dashboard -> Webhooks, point to https://<worker>/webhook
//      with the same webhook secret, subscribed to payment.captured / payment_link.paid.
//   4. Deliver the code to the buyer via your Razorpay payment-link success page /
//      email flow reading GET /code?payment_id=... with the ADMIN_TOKEN, or adapt
//      the TODO below to your email provider. Codes are single-use and expire in 90 days.
//
// Security: webhook HMAC-SHA256 signature is verified with a timing-safe compare
// before any state change. No secrets are hardcoded. CORS is restricted to the site.

const ALLOWED_ORIGIN = "https://vaseem241.github.io";
const CODE_TTL_SECONDS = 90 * 24 * 60 * 60;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders() });
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function makeCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return "FLY-" + [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

    // --- Razorpay webhook: verify signature, then issue a single-use code ---
    if (url.pathname === "/webhook" && request.method === "POST") {
      if (!env.RAZORPAY_WEBHOOK_SECRET) return json({ ok: false, error: "not configured" }, 503);
      const raw = await request.text();
      const expected = await hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw);
      const received = request.headers.get("x-razorpay-signature") || "";
      if (!timingSafeEqual(expected, received)) {
        return json({ ok: false, error: "invalid signature" }, 401);
      }
      let payload;
      try { payload = JSON.parse(raw); } catch { return json({ ok: false, error: "bad json" }, 400); }
      const event = payload.event || "";
      if (event !== "payment.captured" && event !== "payment_link.paid") {
        return json({ ok: true, ignored: event });
      }
      const entity = payload.payload?.payment?.entity || payload.payload?.payment_link?.entity || {};
      const paymentId = entity.id || payload.payload?.payment_link?.entity?.id || "";
      if (!paymentId) return json({ ok: false, error: "no payment id" }, 400);
      // Idempotency: one code per payment.
      const existing = await env.UNLOCK_CODES.get("payment:" + paymentId);
      if (existing) return json({ ok: true, duplicate: true });
      const code = makeCode();
      await env.UNLOCK_CODES.put("code:" + code,
        JSON.stringify({ paymentId, used: false, issuedAt: Date.now() }),
        { expirationTtl: CODE_TTL_SECONDS });
      await env.UNLOCK_CODES.put("payment:" + paymentId, code,
        { expirationTtl: CODE_TTL_SECONDS });
      // TODO(owner): email `code` to the buyer via your provider, or fetch it with
      // GET /code?payment_id=... using ADMIN_TOKEN from your success-page flow.
      return json({ ok: true });
    }

    // --- Verify + consume a code (called by app.js) ---
    if (url.pathname === "/verify" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ ok: false }, 400); }
      const code = String(body.code || "").trim().toUpperCase();
      if (!/^FLY-[A-Z0-9]{8}$/.test(code)) return json({ ok: false, error: "bad format" });
      const raw = await env.UNLOCK_CODES.get("code:" + code);
      if (!raw) return json({ ok: false, error: "invalid or expired" });
      const record = JSON.parse(raw);
      if (record.used) return json({ ok: false, error: "already used" });
      record.used = true;
      record.usedAt = Date.now();
      await env.UNLOCK_CODES.put("code:" + code, JSON.stringify(record),
        { expirationTtl: CODE_TTL_SECONDS });
      return json({ ok: true });
    }

    // --- Owner-only: retrieve the code issued for a payment ---
    if (url.pathname === "/code" && request.method === "GET") {
      if (!env.ADMIN_TOKEN ||
          !timingSafeEqual(request.headers.get("x-admin-token") || "", env.ADMIN_TOKEN)) {
        return json({ ok: false, error: "unauthorised" }, 401);
      }
      const paymentId = url.searchParams.get("payment_id") || "";
      const code = await env.UNLOCK_CODES.get("payment:" + paymentId);
      return code ? json({ ok: true, code }) : json({ ok: false, error: "not found" }, 404);
    }

    return json({ ok: false, error: "not found" }, 404);
  },
};
