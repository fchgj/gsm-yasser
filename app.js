/* free-check-runner.js — GSM Yasser Server (منصة استعلام مستقلة) */
(function () {
  "use strict";

  const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
  const ENABLE_REMOTE_WORKER = false; // يظل معطلاً حتى الانتهاء من الفحص المحلي
  const REMOTE_TIMEOUT_MS = 9000;
  const WHATSAPP_NUMBER = "213657241710";

  let templateLoadingPromise = null;

  function getFreeCheckElements() {
    return {
      form: document.getElementById("check-form") || document.getElementById("imeiForm"),
      input: document.getElementById("imei-input") || document.getElementById("imeiInput")
    };
  }

  function resetCaptchaAfterCheck() {
    if (typeof window.gsmResetTurnstile === "function") {
      try {
        window.gsmResetTurnstile();
      } catch (_) {}
    }
  }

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
    const digits = normalizeDigitsLocal(imeiDigits, 15);
    if (digits.length !== 15) return false;

    let sum = 0;
    for (let i = 0; i < 15; i++) {
      let n = Number(digits[i]);
      if (Number.isNaN(n)) return false;
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    return sum % 10 === 0;
  }

  function notifyFreeCheckMessage(message, type = "warn") {
    const text = String(message || "").trim();
    if (!text) return;

    if (typeof window.showToast === "function") {
      try {
        window.showToast(text, type);
      } catch (_) {}
    }

    const statusEl = document.getElementById("statusMsg");
    if (statusEl) {
      statusEl.textContent = text;
      statusEl.className = `msg ${type}`;
    } else if (typeof window.showToast !== "function" && typeof alert === "function") {
      alert(text);
    }
  }

  function createSpecItem(labelText, valueText, isLtrNum = false) {
    const item = document.createElement("div");
    item.className = "six-spec-item";

    const label = document.createElement("span");
    label.className = "six-spec-label";
    label.textContent = labelText;

    const val = document.createElement("span");
    val.className = isLtrNum ? "six-spec-val ltr-num" : "six-spec-val";
    val.textContent = valueText;

    item.appendChild(label);
    item.appendChild(val);
    return item;
  }

  function createLabeledLine(strongPrefix, textValue, isLtrNum = false) {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = strongPrefix;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(" "));

    if (isLtrNum) {
      const span = document.createElement("span");
      span.className = "ltr-num";
      span.textContent = textValue;
      p.appendChild(span);
    } else {
      p.appendChild(document.createTextNode(textValue));
    }
    return p;
  }

  async function mountFreeCheckTemplate(mountId = "free-check-mount") {
    const mountEl = document.getElementById(mountId);
    if (!mountEl) return null;

    if (mountEl.dataset.loaded === "true") {
      return mountEl.querySelector("#free-check-container");
    }

    if (templateLoadingPromise) {
      await templateLoadingPromise;
      return mountEl.querySelector("#free-check-container");
    }

    templateLoadingPromise = (async () => {
      try {
        const response = await fetch("./free-check.html", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("تعذر تحميل ملف free-check.html");
        }

        const htmlText = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlText, "text/html");

        const styleEl = doc.querySelector("style");
        const wrapperEl = doc.getElementById("free-check-container");

        mountEl.replaceChildren();
        if (styleEl) {
          mountEl.appendChild(styleEl.cloneNode(true));
        }
        if (wrapperEl) {
          const cloned = wrapperEl.cloneNode(true);
          cloned.style.display = "none";
          mountEl.appendChild(cloned);
        }

        mountEl.dataset.loaded = "true";
      } catch (err) {
        templateLoadingPromise = null;
        throw err;
      }
    })();

    try {
      await templateLoadingPromise;
    } finally {
      templateLoadingPromise = null;
    }

    return mountEl.querySelector("#free-check-container");
  }

  async function displayFreeCheckResult(data = {}) {
    const brand = String(data.brand || "").trim();
    const model = String(data.model || "").trim();
    const deviceName = [brand, model].filter(Boolean).join(" — ") || "-";
    const imeiOrQuery = String(data.imei || "-").trim() || "-";
    const codeName = data.codeName || "-";
    const releaseYear = data.releaseYear || "-";
    const os = data.os || "-";
    const chipset = data.chipset || "-";
    const msg = `مرحباً، أرغب بطلب تقرير PDF مفصل عبر واتساب (الدفع بعد الاستلام):\nModel: ${deviceName}\nQuery/IMEI: ${imeiOrQuery}`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;

    let container = null;
    try {
      container = await mountFreeCheckTemplate("free-check-mount");
    } catch (_) {
      container = null;
    }

    if (container) {
      const setText = (selector, text) => {
        const el = container.querySelector(selector);
        if (el) el.textContent = text;
      };

      setText("#fc-device-name", deviceName);
      setText("#fc-imei-display", `IMEI / Query: ${imeiOrQuery}`);
      setText("#fc-code-name", codeName);
      setText("#fc-release-year", releaseYear);
      setText("#fc-os", os);
      setText("#fc-chipset", chipset);

      const waLink = container.querySelector("#fc-wa-order");
      if (waLink) {
        waLink.href = waUrl;
      }

      container.style.display = "block";
      container.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    const resultPanel = document.getElementById("resultPanel");
    const resultSummary = document.getElementById("resultSummary");
    const sixSpecsCard = document.getElementById("sixSpecsCard");
    const reportBox = document.getElementById("reportBox");

    if (resultPanel) {
      resultPanel.classList.add("visible");
    }
    if (resultSummary) {
      resultSummary.textContent = `${deviceName} | ${imeiOrQuery}`;
    }
    if (sixSpecsCard) {
      sixSpecsCard.style.display = "grid";
      sixSpecsCard.replaceChildren(
        createSpecItem("الجهاز / الطراز", deviceName, false),
        createSpecItem("Model / TAC", codeName, true),
        createSpecItem("سنة الإصدار", releaseYear, true),
        createSpecItem("النظام", os, false),
        createSpecItem("المعالج", chipset, false)
      );
    }
    if (reportBox) {
      reportBox.style.display = "block";
      const heading = document.createElement("h3");
      heading.textContent = "ملخص الفحص المختصر — منصة استعلام مستقلة";

      const linkPara = document.createElement("p");
      const waAnchor = document.createElement("a");
      waAnchor.href = waUrl;
      waAnchor.target = "_blank";
      waAnchor.rel = "noopener noreferrer";
      waAnchor.textContent = "طلب تقرير PDF مفصل عبر واتساب (الدفع بعد الاستلام)";
      linkPara.appendChild(waAnchor);

      reportBox.replaceChildren(
        heading,
        createLabeledLine("الجهاز:", deviceName, false),
        createLabeledLine("الاستعلام / IMEI:", imeiOrQuery, true),
        linkPara
      );
    }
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

    const modelNums = Array.isArray(matched.model_number) && matched.model_number.length
      ? matched.model_number.join(" / ")
      : "-";
    const tacs = Array.isArray(matched.tac_prefixes) && matched.tac_prefixes.length
      ? matched.tac_prefixes.join(" / ")
      : "";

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

  async function fetchRemoteFreeCheck(rawValue, normalizedDigits) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
    const imeiToSend = normalizedDigits || rawValue;

    try {
      const response = await fetch(FREE_CHECK_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ imei: imeiToSend, rawQuery: rawValue }),
        signal: controller.signal
      });

      let payload = {};
      try {
        payload = await response.json();
      } catch (_) {
        payload = {};
      }

      if (!response.ok || payload.ok === false) {
        throw new Error(payload.error || payload.message || "تعذر إتمام الفحص المختصر.");
      }

      return {
        brand: payload.brand || "APPLE",
        model: payload.model || "iPhone",
        imei: payload.imei || imeiToSend,
        codeName: payload.codeName || payload.tac || "-",
        releaseYear: payload.releaseYear || "-",
        os: payload.os || "iOS",
        chipset: payload.chipset || "-"
      };
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("انتهت مهلة الاتصال بخادم الفحص المختصر.");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function executeFreeCheck(rawInput) {
    const { form: checkForm } = getFreeCheckElements();
    const rawValue = String(rawInput || "").trim();
    if (!rawValue) {
      notifyFreeCheckMessage("يرجى إدخال رقم IMEI أو TAC أو رقم الطراز.", "warn");
      resetCaptchaAfterCheck();
      return;
    }

    const normalizedDigits = normalizeDigitsLocal(rawValue, 15);
    const submitBtn = checkForm ? checkForm.querySelector('button[type="submit"]') : null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const localResult = await resolveLocalDevice(rawValue);
      if (localResult) {
        await displayFreeCheckResult(localResult);
        notifyFreeCheckMessage("تم العثور على مطابقة في الكتالوج المحلي.", "ok");
        return;
      }

      if (!ENABLE_REMOTE_WORKER) {
        notifyFreeCheckMessage("Not found — لم يتم العثور على مطابقة في الكتالوج المحلي.", "warn");
        return;
      }

      const remoteResult = await fetchRemoteFreeCheck(rawValue, normalizedDigits);
      await displayFreeCheckResult(remoteResult);
      notifyFreeCheckMessage("تم إتمام الفحص بنجاح.", "ok");
    } catch (error) {
      console.error(error);
      notifyFreeCheckMessage(error && error.message ? error.message : "حدث خطأ أثناء الفحص.", "err");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      resetCaptchaAfterCheck();
    }
  }

  window.runFreeCheck = executeFreeCheck;

  document.addEventListener("DOMContentLoaded", () => {
    const { form: checkForm, input: imeiInput } = getFreeCheckElements();
    if (!checkForm || !imeiInput) return;

    checkForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      await executeFreeCheck(imeiInput.value.trim());
    });
  });
})();
