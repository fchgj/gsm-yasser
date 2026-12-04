const WORKER_BASE_URL = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";
const DEFAULT_TIMEOUT_MS = 9000;

export function isValidImeiLuhn(imei) {
  const digits = String(imei || "").replace(/\D/g, "");
  if (!/^\d{15}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = parseInt(digits[i], 10);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export function generateOrderRef(prefix = "GY") {
  const cleanPrefix =
    String(prefix || "GY")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "GY";
  const randomPart = Math.random().toString(36).toUpperCase().slice(2, 6);
  const timePart = Date.now().toString(36).toUpperCase().slice(-4);
  return `${cleanPrefix}-${timePart}${randomPart}`;
}

async function postJson(path, payload, timeoutMs = DEFAULT_TIMEOUT_MS, keepalive = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${WORKER_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      keepalive: Boolean(keepalive)
    });

    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      data = null;
    }

    if (!response.ok) {
      const serverMsg =
        (data && (data.error || data.message)) ||
        `تعذر إتمام الطلب عبر الخادم (رمز الحالة: ${response.status}).`;
      return { ok: false, error: serverMsg, data };
    }

    if (data && data.ok === false) {
      return {
        ok: false,
        error: data.error || data.message || "تم رفض الطلب من الخادم.",
        data
      };
    }

    const safePayload = data && typeof data === "object" && !Array.isArray(data) ? data : {};
    return {
      ...safePayload,
      ok: true,
      data: safePayload
    };
  } catch (err) {
    const isAbort = err && err.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? "انتهت مهلة الاتصال بالخادم، يرجى المحاولة مرة أخرى."
        : "تعذر الاتصال بالخادم حالياً، تحقق من اتصالك بالإنترنت."
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkFreeImei(imei, tac, device, captchaToken) {
  const cleanImei = String(imei || "").replace(/\D/g, "").slice(0, 15);
  const cleanTac = String(tac || cleanImei.slice(0, 8) || "").replace(/\D/g, "").slice(0, 8);
  const cleanDevice = String(device || "iPhone").trim().slice(0, 60) || "iPhone";
  const token = String(captchaToken || "").trim();

  if (!isValidImeiLuhn(cleanImei)) {
    return { ok: false, error: "يرجى إدخال رقم IMEI صحيح مكوّن من 15 رقماً." };
  }

  if (!token) {
    return { ok: false, error: "يرجى إتمام التحقق من الكابتشا أولاً." };
  }

  const res = await postJson("/api/check-free", {
    imei: cleanImei,
    tac: cleanTac,
    device: cleanDevice,
    captchaToken: token
  });

  if (!res.ok) {
    return res;
  }

  const returnedImei = String((res.imei || (res.data && res.data.imei) || cleanImei))
    .replace(/\D/g, "")
    .slice(0, 15);

  return {
    ok: true,
    imei: isValidImeiLuhn(returnedImei) ? returnedImei : cleanImei,
    tac: res.tac || (res.data && res.data.tac) || cleanTac,
    device: res.device || (res.data && res.data.device) || cleanDevice,
    raw: res.data || res
  };
}

export async function createServiceOrder({ imei, serviceName, refId, notes = "", keepalive = false } = {}) {
  const cleanImei = String(imei || "").replace(/\D/g, "").slice(0, 15);
  const ref = String(refId || "").trim() || generateOrderRef("GY");
  const service = String(serviceName || "Paid IMEI Check").trim().slice(0, 100);

  if (!isValidImeiLuhn(cleanImei)) {
    return { ok: false, error: "رقم IMEI غير صالح لتسجيل الطلب." };
  }

  return postJson(
    "/api/service-order",
    {
      refId: ref,
      imei: cleanImei,
      serviceName: service,
      deliveryMethod: "WhatsApp PDF after payment",
      notes: String(notes || "").trim().slice(0, 300),
      createdAt: new Date().toISOString()
    },
    DEFAULT_TIMEOUT_MS,
    keepalive
  );
}
