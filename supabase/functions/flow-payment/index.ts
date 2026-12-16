import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const flowBaseUrl = "https://sandbox.flow.cl/api";
const apiKey = Deno.env.get("FLOW_API_KEY") ?? "";
const secretKey = Deno.env.get("FLOW_SECRET_KEY") ?? "";
const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

function sign(params: Record<string, string>) {
  const canonical = Object.keys(params).sort().map((key) => key + params[key]).join("");
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  ).then(async (key) => {
    const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(canonical));
    return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  });
}

async function callFlow(params: Record<string, string>, method: "POST" | "GET") {
  const signed = { ...params, s: await sign(params) };
  const query = new URLSearchParams(signed);
  const response = await fetch(`${flowBaseUrl}${method === "GET" ? "/payment/getStatus?" + query : "/payment/create"}`, {
    method,
    redirect: "manual",
    headers: {
      "Accept": "application/json",
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: method === "POST" ? query.toString() : undefined,
  });
  const contentType = response.headers.get("content-type") ?? "";
  const rawResponse = await response.text();
  let data: Record<string, unknown>;
  try {
    data = rawResponse ? JSON.parse(rawResponse) : {};
  } catch {
    const pageTitle = rawResponse.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim().slice(0, 100) ?? "";
    const locationHeader = response.headers.get("location");
    let redirectHost = "";
    try {
      if (locationHeader) redirectHost = new URL(locationHeader, response.url).hostname;
    } catch {}
    const endpointHost = new URL(response.url).hostname;
    console.error("Flow devolvió una respuesta que no es JSON", {
      status: response.status,
      contentType,
      endpointHost,
      redirectHost,
      pageTitle,
    });
    const destinationInfo = redirectHost
      ? `redirección a ${redirectHost}`
      : pageTitle
      ? `página "${pageTitle}"`
      : `respuesta desde ${endpointHost}`;
    throw new Error(
      `Flow Sandbox respondió un formato inesperado (HTTP ${response.status}; tipo ${contentType || "desconocido"}; ${destinationInfo}).`,
    );
  }
  if (!response.ok || data.code) {
    const message = typeof data.message === "string" ? data.message : "Flow rechazó la solicitud.";
    throw new Error(message);
  }
  return data;
}

async function verifyAndComplete(token: string) {
  const { data: payment, error } = await supabase.from("flow_payments")
    .select("commerce_order,state,amount").eq("flow_token", token).single();
  if (error || !payment) throw new Error("No encontramos el pago asociado a este token.");

  const status = await callFlow({ apiKey, token }, "GET");
  if (status.commerceOrder !== payment.commerce_order || Number(status.amount) !== payment.amount) {
    throw new Error("Los datos confirmados por Flow no coinciden con el pedido.");
  }
  if (Number(status.status) !== 2) return { status: Number(status.status), orderId: null };

  const { error: updateError } = await supabase.from("flow_payments")
    .update({ state: "paid" }).eq("commerce_order", payment.commerce_order).neq("state", "completed");
  if (updateError) throw updateError;
  const { data: result, error: completeError } = await supabase.rpc("complete_flow_order", {
    p_commerce_order: payment.commerce_order,
    p_flow_token: token,
  });
  if (completeError) throw completeError;
  return { status: 2, orderId: result.order_id };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    if (!apiKey || !secretKey) throw new Error("Faltan las credenciales de Flow Sandbox en Supabase.");
    const url = new URL(request.url);
    if (url.searchParams.get("action") === "confirmation") {
      const form = await request.formData();
      const token = String(form.get("token") ?? "");
      if (!token) throw new Error("Flow no envió el token de pago.");
      await verifyAndComplete(token);
      return new Response("OK", { status: 200, headers: { ...corsHeaders, "Content-Type": "text/plain" } });
    }

    const body = await request.json();
    if (body.action === "create") {
      const { customer, items } = body;
      if (!customer?.name || !customer?.email || !customer?.phone || !Array.isArray(items) || !items.length) {
        throw new Error("Completa tus datos y agrega al menos un producto.");
      }
      const returnUrl = Deno.env.get("FLOW_RETURN_URL") ?? "";
      if (!/^https?:\/\//.test(returnUrl)) {
        throw new Error("Configura FLOW_RETURN_URL con la dirección web de la demo para volver desde Flow.");
      }
      const productIds = [...new Set(items.map((item: { id: string }) => item.id))];
      const { data: products, error: productsError } = await supabase.from("products")
        .select("id,name,price,active").in("id", productIds).eq("active", true);
      if (productsError) throw productsError;
      const productMap = new Map((products ?? []).map((product) => [product.id, product]));
      let subtotal = 0;
      let hasShipping = false;
      const normalizedItems = items.map((item: { id: string; qty: number; delivery: string; where: string }) => {
        const product = productMap.get(item.id);
        const qty = Number(item.qty);
        if (!product || !Number.isInteger(qty) || qty < 1 || qty > 10 || !["pickup", "ship"].includes(item.delivery)) {
          throw new Error("Hay un producto o una cantidad inválida en el carro.");
        }
        subtotal += product.price * qty;
        if (item.delivery === "ship") hasShipping = true;
        return { id: item.id, qty, delivery: item.delivery, where: String(item.where ?? "") };
      });
      const amount = subtotal + (hasShipping ? 4990 : 0);
      const commerceOrder = `RA-${crypto.randomUUID()}`;
      const { error: insertError } = await supabase.from("flow_payments").insert({
        commerce_order: commerceOrder,
        customer_name: String(customer.name).trim(),
        customer_email: String(customer.email).trim(),
        customer_phone: String(customer.phone).trim(),
        items: normalizedItems,
        amount,
      });
      if (insertError) throw insertError;

      const confirmationUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/flow-payment?action=confirmation`;
      const flow = await callFlow({
        apiKey,
        commerceOrder,
        subject: `Compra Retail Andes ${commerceOrder}`,
        currency: "CLP",
        amount: String(amount),
        email: String(customer.email).trim(),
        urlConfirmation: confirmationUrl,
        urlReturn: returnUrl,
      }, "POST");
      if (typeof flow.url !== "string" || typeof flow.token !== "string") {
        throw new Error("Flow no devolvió un enlace y token de pago válidos.");
      }
      const { error: updateError } = await supabase.from("flow_payments")
        .update({ flow_token: flow.token }).eq("commerce_order", commerceOrder);
      if (updateError) throw updateError;
      return Response.json({ url: flow.url, token: flow.token }, { headers: corsHeaders });
    }
    if (body.action === "status" && typeof body.token === "string") {
      return Response.json(await verifyAndComplete(body.token), { headers: corsHeaders });
    }
    throw new Error("Acción de pago no reconocida.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error al procesar el pago.";
    return Response.json({ error: message }, { status: 400, headers: corsHeaders });
  }
});
