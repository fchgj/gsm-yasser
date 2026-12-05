const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
const ENABLE_REMOTE_WORKER = false; // يظل معطلاً حتى الانتهاء من الفحص المحلي

function normalizeDigitsLocal(val, maxLen = 20) {
  const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
  const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
  return String(val || "")
    .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
    .replace(/\D+/g, "")
    .slice(0, maxLen);
}

function isValidLuhnImei(imeiDigits) {
  if (!/^\d{15}$/.test(imeiDigits)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let digit = Number(imeiDigits[14 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

async function mountFreeCheckTemplate(mountId = "free-check-mount") {
  const mountEl = document.getElementById(mountId);
  if (!mountEl) return null;

  if (!mountEl.dataset.loaded) {
    const response = await fetch("free-check.html", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("تعذر تحميل ملف free-check.html");
    }

    const htmlText = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");

    const styleEl = doc.querySelector("style");
    const wrapperEl = doc.getElementById("free-check-container");

    mountEl.innerHTML = "";
    if (styleEl) {
      mountEl.appendChild(styleEl.cloneNode(true));
    }
    if (wrapperEl) {
      wrapperEl.style.display = "none";
      mountEl.appendChild(wrapperEl.cloneNode(true));
    }

    mountEl.dataset.loaded = "true";
  }

  return mountEl.querySelector("#free-check-container");
}

async function displayFreeCheckResult(data) {
  const container = await mountFreeCheckTemplate("free-check-mount");
  if (!container) return;

  const deviceName = [data.brand, data.model].filter(Boolean).join(" — ") || "-";

  const setText = (selector, text) => {
    const el = container.querySelector(selector);
    if (el) el.textContent = text;
  };

  setText("#fc-device-name", deviceName);
  setText("#fc-imei-display", `IMEI / Query: ${data.imei || "-"}`);
  setText("#fc-code-name", data.codeName || "-");
  setText("#fc-release-year", data.releaseYear || "-");
  setText("#fc-os", data.os || "-");
  setText("#fc-chipset", data.chipset || "-");

  container.style.display = "block";
  container.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function resolveLocalDevice(rawInput) {
  const cleanedText = String(rawInput || "")
    .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
  const digits = normalizeDigitsLocal(cleanedText, 15);

  if (digits.length === 15 && !isValidLuhnImei(digits)) {
    throw new Error("رقم IMEI غير صالح (فشل التحقق Luhn).");
  }

  const tac = digits.length >= 8 ? digits.slice(0, 8) : (digits.length >= 6 ? digits : "");
  const query = digits ? "" : cleanedText;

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

  if (!matched) {
    return null;
  }

  const modelNums = Array.isArray(matched.model_number) ? matched.model_number.join(" / ") : "-";
  const tacs = Array.isArray(matched.tac_prefixes) ? matched.tac_prefixes.join(" / ") : "";

  return {
    brand: "APPLE",
    model: matched.model || "iPhone",
    imei: digits || cleanedText,
    codeName: modelNums !== "-" ? modelNums : (tacs || tac || "-"),
    releaseYear: matched.release_year || "-",
    os: matched.os || "-",
    chipset: matched.chip || "-",
    basicInfo: matched.basic_info || ""
  };
}

const checkForm = document.getElementById("check-form");
const imeiInput = document.getElementById("imei-input");

if (checkForm && imeiInput) {
  checkForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const rawValue = imeiInput.value.trim();
    if (!rawValue) return;

    try {
      const localResult = await resolveLocalDevice(rawValue);
      if (localResult) {
        await displayFreeCheckResult(localResult);
        return;
      }

      if (!ENABLE_REMOTE_WORKER) {
        alert("Not found — لم يتم العثور على مطابقة في الكتالوج المحلي.");
        return;
      }

      const response = await fetch(FREE_CHECK_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imei: rawValue })
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "تعذر إتمام الفحص المختصر.");
      }

      await displayFreeCheckResult({
        brand: payload.brand || "APPLE",
        model: payload.model || "iPhone",
        imei: payload.imei || rawValue,
        codeName: payload.codeName || payload.tac || "-",
        releaseYear: payload.releaseYear || "-",
        os: payload.os || "iOS",
        chipset: payload.chipset || "-"
      });
    } catch (error) {
      console.error(error);
      alert(error.message || "حدث خطأ أثناء الفحص.");
    }
  });
}
