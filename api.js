const ALLOWED_ORIGINS = new Set([
  "https://fchgj.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
]);

const RATE_LIMIT_WINDOW_MS = 60_000; // دقيقة واحدة
const RATE_LIMIT_MAX_REQ = 25;     // أقصى عدد طلبات في الدقيقة لكل IP
const rateStore = new Map();

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://fchgj.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...getCorsHeaders(request)
    }
  });
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateStore.get(ip);
  if (!entry || now > entry.resetAt) {
    rateStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQ;
}

function isValidLuhn15(imei) {
  if (!/^\d{15}$/.test(imei)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(imei[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

function clampString(val, maxLen = 120) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: getCorsHeaders(request) });
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse(request, { ok: false, error: "Origin not allowed" }, 403);
    }

    const clientIp =
      request.headers.get("CF-Connecting-IP") ||
      request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
      "unknown";

    if (isRateLimited(clientIp)) {
      return jsonResponse(request, { ok: false, error: "Too many requests. Please try again shortly." }, 429);
    }

    // 1) فحص IMEI المجاني (/api/imei-check)
    if (url.pathname === "/api/imei-check" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return jsonResponse(request, { ok: false, error: "صيغة الطلب غير صالحة." }, 400);
      }

      const imei = clampString(body.imei, 20).replace(/\D/g, "");
      const captchaToken = clampString(
        body.captchaToken || body["g-recaptcha-response"] || "",
        2500
      );

      if (!captchaToken) {
        return jsonResponse(request, { ok: false, error: "يرجى إتمام التحقق من reCAPTCHA أولاً." }, 400);
      }

      if (!isValidLuhn15(imei)) {
        return jsonResponse(request, { ok: false, error: "رقم IMEI غير صحيح (يجب أن يتكون من 15 رقماً)." }, 400);
      }

      const tac = clampString(body.tac, 10).replace(/\D/g, "") || imei.slice(0, 8);
      const device = clampString(body.device, 80) || "iPhone";

      if (env.DB) {
        try {
          await env.DB.prepare(
            "INSERT INTO imei_checks (imei, tac, device, created_at) VALUES (?, ?, ?, ?)"
          ).bind(imei, tac, device, new Date().toISOString()).run();
        } catch (_) {}
      }

      return jsonResponse(request, {
        ok: true,
        imei,
        tac,
        device,
        status: "Luhn Valid",
        summary: `${device} — TAC: ${tac} (فحص مختصر مجاني)`
      });
    }

    // 2) تسجيل طلب خدمة مدفوعة (/api/service-order)
    if (url.pathname === "/api/service-order" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return jsonResponse(request, { ok: false, error: "صيغة الطلب غير صالحة." }, 400);
      }

      const imei = clampString(body.imei, 20).replace(/\D/g, "");
      const serviceName = clampString(body.service_name || body.serviceName, 120);
      const refId = clampString(body.ref_id || body.refId, 40) || "GY-MANUAL";
      const price = clampString(body.price, 40);
      const currency = clampString(body.currency, 10);
      const lang = clampString(body.lang, 10) || "ar";
      const customerContact = clampString(body.customer_contact, 120);
      const notes = clampString(body.notes, 300);

      if (!isValidLuhn15(imei) || !serviceName) {
        return jsonResponse(
          request,
          { ok: false, error: "يرجى إدخال رقم IMEI صحيح واختيار نوع الخدمة." },
          400
        );
      }

      if (env.DB) {
        try {
          await env.DB.prepare(
            "INSERT INTO service_orders (ref_id, imei, service_name, price, currency, lang, customer_contact, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
          ).bind(refId, imei, serviceName, price, currency, lang, customerContact, notes, new Date().toISOString()).run();
        } catch (_) {}
      }

      return jsonResponse(request, {
        ok: true,
        ref_id: refId
      });
    }

    // 3) مسار أخبار آيفون الاحتياطي
    if (url.pathname === "/api/iphone-news" && request.method === "GET") {
      return jsonResponse(request, {
        ok: true,
        items: [
          {
            title: "أخبار وتحديثات iPhone — GSM Yasser Server",
            link: "https://www.apple.com/newsroom/topics/iphone/",
            pubDate: new Date().toISOString()
          }
        ]
      });
    }

    return jsonResponse(request, { ok: false, error: "Not found" }, 404);
  }
};
