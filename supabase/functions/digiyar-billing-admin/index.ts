import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});
const adminEmails = () => (Deno.env.get("DIGIYAR_BILLING_ADMIN_EMAILS") || "")
  .split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);

async function supabaseRequest(path: string, key: string, init: RequestInit = {}) {
  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const response = await fetch(base + path, {
    ...init,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      ...(init.headers || {})
    },
    signal: AbortSignal.timeout(15000)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error("supabase_" + response.status);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  return body;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const allowed = adminEmails();
  if (!base || !anonKey || !serviceKey || !allowed.length) return json({ error: "billing_backend_unavailable" }, 503);

  const auth = req.headers.get("authorization") || "";
  const token = auth.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
  if (!token) return json({ error: "authentication_required" }, 401);

  // The platform's verify_jwt check must remain enabled. This additional lookup
  // obtains the canonical identity used by the explicit admin allowlist.
  const identity = await fetch(base + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(10000)
  });
  if (!identity.ok) return json({ error: "invalid_session" }, 401);
  const user = await identity.json();
  const email = String(user?.email || "").trim().toLowerCase();
  if (!user?.id || !email || !allowed.includes(email)) return json({ error: "admin_access_required" }, 403);

  const url = new URL(req.url);
  const route = url.pathname.split("/").filter(Boolean).at(-1);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  try {
    if (route === "pricing") {
      if (req.method === "GET") {
        const [plans, discounts] = await Promise.all([
          supabaseRequest("/rest/v1/membership_plan_pricing?select=plan_id,monthly_price_toman,enabled,updated_at&order=plan_id.asc", serviceKey),
          supabaseRequest("/rest/v1/membership_discount_rules?select=months,discount_percent,updated_at&order=months.asc", serviceKey)
        ]);
        return json({ plans, discounts });
      }
      const planId = String(body?.planId || "");
      const price = Number(body?.monthlyPriceToman);
      const rules = body?.discountRules;
      if (!["professional", "commercial"].includes(planId) || !Number.isSafeInteger(price) || price < 1000 || price > 10000000000 || !rules || typeof rules !== "object" || Array.isArray(rules)) {
        return json({ error: "invalid_pricing" }, 400);
      }
      const keys = Object.keys(rules).sort();
      if (keys.join(",") !== "1,12,3,6,9" || keys.some((key) => !Number.isInteger(Number(rules[key])) || Number(rules[key]) < 0 || Number(rules[key]) > 90)) {
        return json({ error: "invalid_discount_rules" }, 400);
      }
      const result = await supabaseRequest("/rest/v1/rpc/billing_set_pricing", serviceKey, {
        method: "POST", body: JSON.stringify({
          p_admin_user_id: user.id, p_plan_id: planId,
          p_monthly_price_toman: price, p_discount_rules: rules
        })
      });
      return json({ success: true, result });
    }

    if (route === "review") {
      if (req.method === "GET") {
        const [requests, history] = await Promise.all([
          supabaseRequest("/rest/v1/manual_payment_requests?select=id,user_id,request_type,plan_id,months,amount_toman,bank_tracking_code,payer_name,transferred_at,user_note,status,admin_note,reviewed_by,reviewed_at,created_at&status=eq.pending_review&order=created_at.asc&limit=100", serviceKey),
          supabaseRequest("/rest/v1/billing_admin_events?select=id,admin_user_id,event_type,target_type,target_id,details,created_at&order=created_at.desc&limit=100", serviceKey)
        ]);
        return json({ requests, history });
      }
      const requestId = String(body?.requestId || "");
      const approve = body?.approve;
      const note = String(body?.adminNote || "").trim().slice(0, 1000);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) || typeof approve !== "boolean") {
        return json({ error: "invalid_review_request" }, 400);
      }
      if (!approve && !note) return json({ error: "rejection_reason_required" }, 400);
      const result = await supabaseRequest("/rest/v1/rpc/billing_review_manual_transfer", serviceKey, {
        method: "POST", body: JSON.stringify({
          p_request_id: requestId, p_admin_user_id: user.id, p_approve: approve, p_admin_note: note
        })
      });
      return json({ success: true, result });
    }
    return json({ error: "billing_route_not_found" }, 404);
  } catch (error) {
    const status = Number((error as Error & { status?: number }).status) || 502;
    return json({ error: status === 503 ? "billing_backend_unavailable" : "billing_operation_failed" }, status === 401 ? 401 : status === 403 ? 403 : 502);
  }
});
