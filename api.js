const WORKER_BASE_URL = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";
const DEFAULT_TIMEOUT_MS = 9000;

export function isValidImeiLuhn(imei) {
  const digits = String(imei || "").replace(/\D+/g, "");
  if (!/^\d{15}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[i]);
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
  const safeTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), safeTimeout);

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

    let parsed = null;
    try {
      parsed = await response.json();
    } catch (_) {
      parsed = null;
    }

    const safeData = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};

    if (!response.ok) {
      const serverMsg =
        safeData.error ||
        safeData.message ||
        `تعذر إتمام الطلب عبر الخادم (رمز الحالة: ${response.status}).`;
      return { ok: false, error: String(serverMsg), data: safeData };
    }

    if (safeData.ok === false) {
      return {
        ok: false,
        error: String(safeData.error || safeData.message || "تم رفض الطلب من الخادم."),
        data: safeData
      };
    }

    return {
      ok: true,
      data: safeData
    };
  } catch (err) {
    const isAbort = Boolean(err && err.name === "AbortError");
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

export async function checkFreeImei(imei, tac, device, captchaToken, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const cleanImei = String(imei || "").replace(/\D+/g, "").slice(0, 15);
  const cleanTac = String(tac || cleanImei.slice(0, 8) || "").replace(/\D+/g, "").slice(0, 8);
  const cleanDevice = String(device || "iPhone").trim().slice(0, 60) || "iPhone";
  const token = String(captchaToken || "").trim();

  if (!isValidImeiLuhn(cleanImei)) {
    return { ok: false, error: "يرجى إدخال رقم IMEI صحيح مكوّن من 15 رقماً." };
  }

  if (!token) {
    return { ok: false, error: "يرجى إتمام التحقق من الكابتشا أولاً." };
  }

  const res = await postJson(
    "/api/check-free",
    {
      imei: cleanImei,
      tac: cleanTac,
      device: cleanDevice,
      captchaToken: token
    },
    timeoutMs
  );

  if (!res.ok) {
    return res;
  }

  const d = res.data || {};
  const returnedImei = String(d.imei || cleanImei).replace(/\D+/g, "").slice(0, 15);
  const returnedTac = String(d.tac || cleanTac).replace(/\D+/g, "").slice(0, 8) || cleanTac;
  const returnedDevice = String(d.device || cleanDevice).trim().slice(0, 60) || cleanDevice;

  return {
    ok: true,
    imei: isValidImeiLuhn(returnedImei) ? returnedImei : cleanImei,
    tac: returnedTac,
    device: returnedDevice,
    data: d,
    raw: d
  };
}

export async function createServiceOrder({
  imei,
  serviceName,
  refId,
  notes = "",
  keepalive = false,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const cleanImei = String(imei || "").replace(/\D+/g, "").slice(0, 15);
  const cleanRef =
    String(refId || "")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .slice(0, 32) || generateOrderRef("GY");
  const service = String(serviceName || "Paid IMEI Check").trim().slice(0, 100) || "Paid IMEI Check";
  const cleanNotes = String(notes || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 300);

  if (!isValidImeiLuhn(cleanImei)) {
    return { ok: false, error: "رقم IMEI غير صالح لتسجيل الطلب." };
  }

  return postJson(
    "/api/service-order",
    {
      refId: cleanRef,
      imei: cleanImei,
      serviceName: service,
      deliveryMethod: "WhatsApp PDF after payment",
      notes: cleanNotes,
      createdAt: new Date().toISOString()
    },
    timeoutMs,
    keepalive
  );
}
