const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
const LOCAL_ONLY_MODE = true; // يبقى true حتى إتمام الفحص المحلي بالكامل
const WORKER_TIMEOUT_MS = 9000;

let mountPromise = null;

function cleanText(val, maxLen = 200) {
  return String(val || "")
    .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim()
    .slice(0, maxLen);
}

function toEnglishDigits(val, maxLen = 20) {
  const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
  const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
  return cleanText(val, maxLen)
    .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
    .replace(/\D+/g, "");
}

function isValidLuhn(digits) {
  if (!/^\d{15}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let n = Number(digits[14 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function showStatusMessage(message, isError = false) {
  let statusEl = document.getElementById("local-check-status");
  if (!statusEl) {
    const form = document.getElementById("check-form");
    if (!form) return;
    statusEl = document.createElement("div");
    statusEl.id = "local-check-status";
    statusEl.style.marginTop = "10px";
    statusEl.style.fontSize = "14px";
    statusEl.style.fontWeight = "600";
    form.appendChild(statusEl);
  }
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#ff6b6b" : "#4dabf7";
}

async function mountFreeCheckTemplate(mountId = "free-check-mount") {
  const mountEl = document.getElementById(mountId);
  if (!mountEl) return null;

  if (mountEl.dataset.loaded === "true") {
    return mountEl.querySelector("#free-check-container");
  }

  if (mountPromise) {
    await mountPromise;
    return mountEl.querySelector("#free-check-container");
  }

  mountPromise = (async () => {
    const response = await fetch("free-check.html", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("تعذر تحميل ملف free-check.html");
    }

    const htmlText = await response.text();
    const doc = new DOMParser().parseFromString(htmlText, "text/html");
    const styleEl = doc.querySelector("style");
    const wrapperEl = doc.getElementById("free-check-container");

    mountEl.replaceChildren();
    if (styleEl) mountEl.appendChild(styleEl.cloneNode(true));
    if (wrapperEl) {
      const cloned = wrapperEl.cloneNode(true);
      cloned.style.display = "none";
      mountEl.appendChild(cloned);
    }
    mountEl.dataset.loaded = "true";
  })();

  try {
    await mountPromise;
  } finally {
    mountPromise = null;
  }

  return mountEl.querySelector("#free-check-container");
}

async function displayFreeCheckResult(data = {}) {
  const container = await mountFreeCheckTemplate("free-check-mount");
  if (!container) return;

  const deviceName = [data.brand, data.model].filter(Boolean).join(" — ") || "-";
  const imeiOrQuery = data.imei || "-";

  const setText = (selector, value) => {
    const el = container.querySelector(selector);
    if (el) el.textContent = value || "-";
  };

  setText("#fc-device-name", deviceName);
  setText("#fc-imei-display", `IMEI / Query: ${imeiOrQuery}`);
  setText("#fc-code-name", data.codeName);
  setText("#fc-release-year", data.releaseYear);
  setText("#fc-os", data.os);
  setText("#fc-chipset", data.chipset);

  const waLink = container.querySelector("#fc-wa-order");
  if (waLink) {
    const msg = `مرحباً، أرغب بطلب تقرير PDF مفصل (ادفع بعد استلام التقرير):\nModel: ${deviceName}\nQuery/IMEI: ${imeiOrQuery}`;
    waLink.href = `https://wa.me/213657241710?text=${encodeURIComponent(msg)}`;
  }

  container.style.display = "block";
  container.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function runLocalLookup(rawInput) {
  const textQuery = cleanText(rawInput, 80);
  const digits = toEnglishDigits(textQuery, 15);

  if (digits.length === 15 && !isValidLuhn(digits)) {
    throw new Error("رقم IMEI غير صالح (فشل التحقق Luhn).");
  }

  const tac = digits.length >= 8 ? digits.slice(0, 8) : (digits.length >= 6 ? digits : "");
  const query = digits ? "" : textQuery;

  let catalog = [];
  if (typeof window.getUnifiedModels === "function") {
    catalog = await window.getUnifiedModels(false);
  } else if (window.GSMCatalogSync && typeof window.GSMCatalogSync.syncUnifiedCatalog === "function") {
    catalog = await window.GSMCatalogSync.syncUnifiedCatalog();
  } else if (Array.isArray(window.modelsCatalog)) {
    catalog = window.modelsCatalog;
  }

  let matched = null;
  if (typeof window.resolveModelMatch === "function") {
    matched = window.resolveModelMatch(catalog, { imei: digits, tac, query });
  } else if (window.GSMCatalogSync && typeof window.GSMCatalogSync.findModelInCatalog === "function") {
    matched = window.GSMCatalogSync.findModelInCatalog(catalog, { imei: digits, tac, query });
  }

  if (!matched) return null;

  const modelNums = Array.isArray(matched.model_number) && matched.model_number.length
    ? matched.model_number.join(" / ")
    : "";
  const tacs = Array.isArray(matched.tac_prefixes) && matched.tac_prefixes.length
    ? matched.tac_prefixes.join(" / ")
    : "";

  return {
    brand: "APPLE",
    model: matched.model || "iPhone",
    imei: digits || textQuery,
    codeName: modelNums || tacs || tac || "-",
    releaseYear: matched.release_year || "-",
    os: matched.os || "-",
    chipset: matched.chip || "-"
  };
}

function initFreeCheckHandler() {
  const checkForm = document.getElementById("check-form");
  const imeiInput = document.getElementById("imei-input");
  if (!checkForm || !imeiInput || checkForm.dataset.localBound === "true") return;

  checkForm.dataset.localBound = "true";

  checkForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const rawValue = cleanText(imeiInput.value, 80);
    if (!rawValue) {
      showStatusMessage("أدخل رقم IMEI أو بادئة TAC أو رقم الطراز أولاً.", true);
      return;
    }

    const submitBtn = checkForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    showStatusMessage("جاري الفحص في الكتالوج المحلي...", false);

    try {
      const localResult = await runLocalLookup(rawValue);
      if (localResult) {
        showStatusMessage("تم العثور على الجهاز من الكتالوج المحلي.", false);
        await displayFreeCheckResult(localResult);
        return;
      }

      if (LOCAL_ONLY_MODE) {
        showStatusMessage("Not found — غير موجود في الكتالوج المحلي.", true);
        return;
      }

      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), WORKER_TIMEOUT_MS) : null;
      const normalizedDigits = toEnglishDigits(rawValue, 15);

      let payload = {};
      try {
        const response = await fetch(FREE_CHECK_WORKER_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({ imei: normalizedDigits || rawValue, rawQuery: rawValue }),
          signal: controller ? controller.signal : undefined
        });
        payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.ok === false) {
          throw new Error(payload.error || payload.message || "تعذر إتمام الفحص.");
        }
      } finally {
        if (timer) clearTimeout(timer);
      }

      showStatusMessage("تم الفحص بنجاح.", false);
      await displayFreeCheckResult({
        brand: payload.brand || "APPLE",
        model: payload.model || "iPhone",
        imei: payload.imei || normalizedDigits || rawValue,
        codeName: payload.codeName || payload.tac || "-",
        releaseYear: payload.releaseYear || "-",
        os: payload.os || "iOS",
        chipset: payload.chipset || "-"
      });
    } catch (err) {
      const msg = err && err.name === "AbortError"
        ? "انتهت مهلة الاتصال بالخادم، يرجى المحاولة مرة أخرى."
        : (err && err.message) || "حدث خطأ أثناء الفحص.";
      showStatusMessage(msg, true);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initFreeCheckHandler, { once: true });
} else {
  initFreeCheckHandler();
}
