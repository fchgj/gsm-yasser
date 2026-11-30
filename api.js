// api.js — طبقة جلب بيانات الفحص المختصر المجاني

const FREE_CHECK_API_CONFIG = {
  // ضع هنا رابط Cloudflare Worker الخاص بك (مثلاً https://your-worker.workers.dev/api/imei-check)
  endpointUrl: "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check",
  timeoutMs: 10000
};

function resolveCaptchaToken(explicitToken) {
  if (explicitToken) return String(explicitToken).trim();
  if (typeof window !== "undefined") {
    if (window.grecaptcha && typeof window.grecaptcha.getResponse === "function") {
      const token = window.grecaptcha.getResponse();
      if (token) return token.trim();
    }
    const inputEl = document.querySelector('[name="g-recaptcha-response"]');
    if (inputEl && inputEl.value) return inputEl.value.trim();
  }
  return "";
}

/**
 * يستدعي خدمة الفحص المختصر ويعيد كائناً موحداً للحقول الأساسية فقط
 * @param {string} identifier - رقم IMEI أو الرقم التسلسلي
 * @param {string} [captchaToken] - رمز التحقق إن وُجد
 * @returns {Promise<{brand: string, model: string, imei: string, codeName: string, releaseYear: string, os: string, chipset: string}>}
 */
async function fetchFreeBasicInfo(identifier, captchaToken = "") {
  const cleanId = String(identifier || "").trim();
  if (!cleanId) {
    throw new Error("يرجى إدخال رقم صحيح للفحص.");
  }

  const token = resolveCaptchaToken(captchaToken);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FREE_CHECK_API_CONFIG.timeoutMs);

  try {
    const response = await fetch(FREE_CHECK_API_CONFIG.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        imei: cleanId,
        captchaToken: token
      }),
      signal: controller.signal
    });

    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }

    if (!response.ok || payload.ok === false) {
      throw new Error(payload.error || `تعذر إتمام الفحص (رمز الحالة: ${response.status})`);
    }

    const digitsOnly = cleanId.replace(/\D/g, "");
    const fallbackTac = digitsOnly.length >= 8 ? digitsOnly.slice(0, 8) : "";

    // توحيد الحقول لتتطابق مع البطاقة المختصرة
    return {
      brand: payload.brand || payload.make || "APPLE",
      model: payload.model || payload.device || "iPhone",
      imei: payload.imei || cleanId,
      codeName: payload.codeName || payload.modelCode || payload.tac || fallbackTac || "-",
      releaseYear: payload.releaseYear || payload.year || "-",
      os: payload.os || payload.operatingSystem || "iOS",
      chipset: payload.chipset || payload.processor || "-"
    };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("انتهت مهلة الاتصال بالخادم، حاول مرة أخرى.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// إتاحة الدالة للاستخدام العام في app.js
window.FreeCheckAPI = {
  fetchFreeBasicInfo
};
