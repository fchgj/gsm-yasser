/* free-check-runner.js — GSM Yasser Server (منصة استعلام مستقلة) */
(function () {
  "use strict";

  const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
  const ENABLE_REMOTE_WORKER = false; // يظل معطلاً حتى الانتهاء من الفحص المحلي
  const REMOTE_TIMEOUT_MS = 9000;
  const WHATSAPP_NUMBER = "213657241710";

  let templateLoadingPromise = null;
  let isCheckingNow = false;

  function getLang() {
    try {
      const saved =
        window.localStorage.getItem("gsm_lang") ||
        window.localStorage.getItem("gsm_yasser_lang");
      if (saved === "ar" || saved === "fr" || saved === "en") return saved;
    } catch (_) {}
    const docLang = (document.documentElement.getAttribute("lang") || "ar")
      .toLowerCase()
      .slice(0, 2);
    return ["ar", "fr", "en"].includes(docLang) ? docLang : "ar";
  }

  function t(key) {
    const lang = getLang();
    const dict = {
      emptyInput: {
        ar: "يرجى إدخال رقم IMEI أو TAC أو رقم الطراز.",
        fr: "Veuillez saisir un numéro IMEI, TAC ou un numéro de modèle.",
        en: "Please enter an IMEI, TAC prefix, or model number."
      },
      invalidLuhn: {
        ar: "رقم IMEI غير صالح (فشل التحقق Luhn).",
        fr: "Numéro IMEI invalide (échec de vérification Luhn).",
        en: "Invalid IMEI number (Luhn check failed)."
      },
      localMatch: {
        ar: "تم العثور على مطابقة في الكتالوج المحلي.",
        fr: "Correspondance trouvée dans le catalogue local.",
        en: "Match found in local catalog."
      },
      noLocalMatch: {
        ar: "لا توجد مطابقة في الكتالوج المحلي حالياً — يمكنك طلب التقرير المفصل عبر واتساب.",
        fr: "Aucune correspondance dans le catalogue local — vous pouvez commander le rapport détaillé sur WhatsApp.",
        en: "No match in local catalog yet — you can order the detailed report via WhatsApp."
      },
      remoteOk: {
        ar: "تم إتمام الفحص بنجاح.",
        fr: "Vérification terminée avec succès.",
        en: "Check completed successfully."
      },
      genericError: {
        ar: "حدث خطأ أثناء الفحص.",
        fr: "Une erreur est survenue lors de la vérification.",
        en: "An error occurred during the check."
      },
      timeoutError: {
        ar: "انتهت مهلة الاتصال بخادم الفحص المختصر.",
        fr: "Délai d'attente dépassé pour le serveur de vérification.",
        en: "Free check server request timed out."
      },
      remoteFailed: {
        ar: "تعذر إتمام الفحص المختصر.",
        fr: "Impossible de terminer la vérification rapide.",
        en: "Could not complete the quick check."
      },
      summaryTitle: {
        ar: "ملخص الفحص المختصر — منصة استعلام مستقلة",
        fr: "Résumé de vérification rapide — Plateforme indépendante",
        en: "Quick Check Summary — Independent Lookup Platform"
      },
      orderPdfWa: {
        ar: "طلب تقرير PDF مفصل عبر واتساب (الدفع بعد الاستلام)",
        fr: "Commander le rapport PDF détaillé sur WhatsApp (Paiement après réception)",
        en: "Order Detailed PDF Report via WhatsApp (Pay After Receiving)"
      },
      deviceLabel: { ar: "الجهاز:", fr: "Appareil :", en: "Device:" },
      queryLabel: { ar: "الاستعلام / IMEI:", fr: "Requête / IMEI :", en: "Query / IMEI:" }
    };
    return (dict[key] && dict[key][lang]) || (dict[key] && dict[key].ar) || "";
  }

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

  function syncHintState(stateType, customText) {
    if (window.GsmAutoFreeCheck && typeof window.GsmAutoFreeCheck.finishHint === "function") {
      try {
        window.GsmAutoFreeCheck.finishHint(stateType, customText);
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
      const bdi = document.createElement("bdi");
      bdi.dir = "ltr";
      bdi.className = "ltr-num";
      bdi.textContent = textValue;
      p.appendChild(bdi);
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
    const notFoundNotice = document.getElementById("notFoundNotice");
    const sixSpecsCard = document.getElementById("sixSpecsCard");
    const reportBox = document.getElementById("reportBox");

    if (resultPanel) {
      resultPanel.classList.add("visible");
      resultPanel.style.display = "block";
    }
    if (notFoundNotice) {
      notFoundNotice.style.display = "none";
      notFoundNotice.replaceChildren();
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
      reportBox.classList.add("open");

      const heading = document.createElement("h3");
      heading.textContent = t("summaryTitle");

      const linkPara = document.createElement("p");
      const waAnchor = document.createElement("a");
      waAnchor.href = waUrl;
      waAnchor.target = "_blank";
      waAnchor.rel = "noopener noreferrer";
      waAnchor.textContent = t("orderPdfWa");
      linkPara.appendChild(waAnchor);

      reportBox.replaceChildren(
        heading,
        createLabeledLine(t("deviceLabel"), deviceName, false),
        createLabeledLine(t("queryLabel"), imeiOrQuery, true),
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
      throw new Error(t("invalidLuhn"));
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
        body: JSON.stringify({
          imei: imeiToSend,
          rawQuery: rawValue,
          turnstileToken: window.__gsmTurnstileToken || ""
        }),
        signal: controller.signal
      });

      let payload = {};
      try {
        payload = await response.json();
      } catch (_) {
        payload = {};
      }

      if (!response.ok || payload.ok === false) {
        throw new Error(payload.error || payload.message || t("remoteFailed"));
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
        throw new Error(t("timeoutError"));
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function executeFreeCheck(rawInput) {
    if (isCheckingNow) return;
    isCheckingNow = true;

    const { form: checkForm } = getFreeCheckElements();
    const rawValue = String(rawInput || "").trim();
    if (!rawValue) {
      notifyFreeCheckMessage(t("emptyInput"), "warn");
      syncHintState("error");
      resetCaptchaAfterCheck();
      isCheckingNow = false;
      return;
    }

    const normalizedDigits = normalizeDigitsLocal(rawValue, 15);
    const submitBtn = checkForm ? checkForm.querySelector('button[type="submit"]') : null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const localResult = await resolveLocalDevice(rawValue);
      if (localResult) {
        await displayFreeCheckResult(localResult);
        notifyFreeCheckMessage(t("localMatch"), "ok");
        syncHintState("found");
        return;
      }

      if (!ENABLE_REMOTE_WORKER) {
        notifyFreeCheckMessage(t("noLocalMatch"), "warn");
        syncHintState("not_found");
        return;
      }

      const remoteResult = await fetchRemoteFreeCheck(rawValue, normalizedDigits);
      await displayFreeCheckResult(remoteResult);
      notifyFreeCheckMessage(t("remoteOk"), "ok");
      syncHintState("found");
    } catch (error) {
      console.error(error);
      const errMsg = error && error.message ? error.message : t("genericError");
      notifyFreeCheckMessage(errMsg, "err");
      syncHintState("error");
    } finally {
      isCheckingNow = false;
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
