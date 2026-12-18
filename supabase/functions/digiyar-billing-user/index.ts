import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});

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
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!base || !anonKey || !serviceKey) return json({ error: "billing_backend_unavailable" }, 503);

  const token = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
  if (!token) return json({ error: "authentication_required" }, 401);
  const identity = await fetch(base + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(10000)
  });
  if (!identity.ok) return json({ error: "invalid_session" }, 401);
  const user = await identity.json();
  if (!user?.id) return json({ error: "invalid_session" }, 401);

  const route = new URL(req.url).pathname.split("/").filter(Boolean).at(-1);
  const body = await req.json().catch(() => ({}));

  try {
    if (route === "card-transfer") {
      const requestType = String(body?.requestType || "");
      const idempotencyKey = String(req.headers.get("idempotency-key") || body?.idempotencyKey || "");
      const transferredAt = new Date(body?.transferredAt);
      if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey) ||
          !Number.isFinite(transferredAt.getTime()) ||
          !["wallet_topup", "subscription"].includes(requestType)) {
        return json({ error: "invalid_transfer_request" }, 400);
      }
      const topup = requestType === "wallet_topup";
      const amount = topup ? Number(body?.amountToman) : null;
      const planId = topup ? null : String(body?.planId || "");
      const months = topup ? null : Number(body?.months);
      if (topup && (!Number.isSafeInteger(amount) || amount < 10000 || amount > 1000000000)) {
        return json({ error: "invalid_topup_amount" }, 400);
      }
      if (!topup && (!["professional", "commercial"].includes(planId) || ![1,3,6,9,12].includes(months))) {
        return json({ error: "invalid_plan_or_duration" }, 400);
      }
      const result = await supabaseRequest("/rest/v1/rpc/billing_create_manual_transfer_request", serviceKey, {
        method: "POST",
        body: JSON.stringify({
          p_user_id: user.id, p_request_type: requestType, p_amount_toman: amount,
          p_plan_id: planId, p_months: months, p_idempotency_key: idempotencyKey,
          p_bank_tracking_code: String(body?.bankTrackingCode || "").trim(),
          p_payer_name: String(body?.payerName || "").trim(),
          p_transferred_at: transferredAt.toISOString(),
          p_user_note: String(body?.note || "").slice(0, 500)
        })
      });
      const data = Array.isArray(result) ? result[0] : result;
      return json({
        success: true, requestId: data?.request_id, status: data?.status || "pending_review",
        amountToman: Number(data?.amount_toman || 0), requestType: data?.request_type
      }, 202);
    }

    if (route === "wallet-checkout") {
      const planId = String(body?.planId || "");
      const months = Number(body?.months);
      const idempotencyKey = String(req.headers.get("idempotency-key") || body?.idempotencyKey || "");
      if (!["professional", "commercial"].includes(planId) || ![1,3,6,9,12].includes(months) ||
          !/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) {
        return json({ error: "invalid_wallet_order" }, 400);
      }
      const created = await supabaseRequest("/rest/v1/rpc/billing_create_wallet_subscription_order", serviceKey, {
        method: "POST",
        body: JSON.stringify({ p_user_id: user.id, p_plan_id: planId, p_months: months, p_idempotency_key: idempotencyKey })
      });
      const order = Array.isArray(created) ? created[0] : created;
      if (!order?.order_id) return json({ error: "wallet_order_not_created" }, 503);
      const paidResult = await supabaseRequest("/rest/v1/rpc/billing_pay_wallet_subscription_order", serviceKey, {
        method: "POST", body: JSON.stringify({ p_order_id: order.order_id, p_user_id: user.id })
      });
      const paid = Array.isArray(paidResult) ? paidResult[0] : paidResult;
      if (paid?.insufficient_funds) return json({
        success: false, insufficientFunds: true, orderId: order.order_id,
        amountToman: Number(paid.amount_toman), balanceToman: Number(paid.balance_toman)
      }, 402);
      return json({
        success: !!paid?.paid, alreadyPaid: !!paid?.already_paid, orderId: order.order_id,
        subscriptionId: paid?.subscription_id || null, balanceToman: Number(paid?.balance_toman || order.balance_toman || 0),
        startsAt: paid?.starts_at || null, endsAt: paid?.ends_at || null
      });
    }
    return json({ error: "billing_route_not_found" }, 404);
  } catch (error) {
    const status = Number((error as Error & { status?: number }).status) || 502;
    return json({ error: status === 503 ? "pricing_not_configured" : "billing_operation_failed" },
      status === 400 ? 400 : status === 401 ? 401 : status === 403 ? 403 : status === 503 ? 503 : 502);
  }
});
