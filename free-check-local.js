/* free-check-runner.js — GSM Yasser Server (منصة استعلام مستقلة — فحص مجاني تلقائي) */
(function () {
  "use strict";

  const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
  const ENABLE_REMOTE_WORKER = false; // قديم: الفحص الحقيقي يتم الآن عبر api.js
  const REMOTE_TIMEOUT_MS = 9000;
  const WHATSAPP_NUMBER = "213657241710";

  let templateLoadingPromise = null;
  let isCheckingNow = false;
  let autoCheckTimer = null;
  let lastAutoCheckedKey = "";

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
        ar: "تم الفحص التلقائي — تم العثور على مطابقة في الكتالوج المحلي.",
        fr: "Vérification automatique terminée — correspondance trouvée dans le catalogue local.",
        en: "Auto check completed — match found in local catalog."
      },
      noLocalMatch: {
        ar: "لا توجد مطابقة في الكتالوج المحلي لهذا الإدخال — لطلب التقرير المفصل PDF تواصل عبر واتساب.",
        fr: "Aucune correspondance dans le catalogue local — contactez-nous sur WhatsApp pour le rapport PDF.",
        en: "No match in local catalog for this input — contact us on WhatsApp for a PDF report."
      },
      remoteOk: {
        ar: "تم الفحص التلقائي بنجاح.",
        fr: "Vérification automatique réussie.",
        en: "Auto check completed successfully."
      },
      genericError: {
        ar: "حدث خطأ أثناء الفحص التلقائي.",
        fr: "Une erreur est survenue lors de la vérification automatique.",
        en: "An error occurred during the automatic check."
      },
      timeoutError: {
        ar: "انتهت مهلة الاتصال بخادم الفحص.",
        fr: "Délai d'attente dépassé pour le serveur de vérification.",
        en: "Check server request timed out."
      },
      remoteFailed: {
        ar: "تعذر إتمام الفحص التلقائي.",
        fr: "Impossible de terminer la vérification automatique.",
        en: "Could not complete the automatic check."
      },
      captchaNeeded: {
        ar: "أكمل التحقق الأمني (الكابتشا) ثم اضغط فحص مجاني.",
        fr: "Complétez la vérification de sécurité puis cliquez sur Vérifier.",
        en: "Complete the security check, then press Free Check."
      },
      summaryTitle: {
        ar: "ملخص الفحص المختصر — منصة استعلام مستقلة",
        fr: "Résumé de vérification rapide — Plateforme indépendante",
        en: "Quick Check Summary — Independent Lookup Platform"
      },
      orderPdfWa: {
        ar: "طلب تقرير PDF مفصل عبر واتساب",
        fr: "Commander le rapport PDF détaillé sur WhatsApp",
        en: "Order Detailed PDF Report via WhatsApp"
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

  function clearPreviousResult(rawQuery = "", noticeText = "") {
    const mountEl = document.getElementById("free-check-mount");
    const container = mountEl ? mountEl.querySelector("#free-check-container") : null;
    if (container) {
      container.style.display = "none";
    }

    const resultPanel = document.getElementById("resultPanel");
    const resultSummary = document.getElementById("resultSummary");
    const notFoundNotice = document.getElementById("notFoundNotice");
    const sixSpecsCard = document.getElementById("sixSpecsCard");
    const reportBox = document.getElementById("reportBox");

    if (resultSummary) {
      resultSummary.textContent = rawQuery ? `Query: ${rawQuery}` : "";
    }
    if (sixSpecsCard) {
      sixSpecsCard.style.display = "none";
      sixSpecsCard.replaceChildren();
    }
    if (reportBox) {
      reportBox.style.display = "none";
      reportBox.classList.remove("open");
      reportBox.replaceChildren();
    }
    if (notFoundNotice) {
      if (noticeText) {
        notFoundNotice.style.display = "block";
        notFoundNotice.textContent = noticeText;
        if (resultPanel) {
          resultPanel.classList.add("visible");
          resultPanel.style.display = "block";
        }
      } else {
        notFoundNotice.style.display = "none";
        notFoundNotice.replaceChildren();
      }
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
    const msg = `مرحباً، أرغب بطلب تقرير PDF عبر واتساب:\nModel: ${deviceName}\nQuery/IMEI: ${imeiOrQuery}`;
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

    // إصلاح: لا نحذف الحروف من رقم الطراز (مثل A2848)؛ الأرقام فقط تُعتبر IMEI/TAC
    const isPureNumber = /^[\d\s\-٠-٩۰-۹]+$/.test(cleanedText);
    const digits = isPureNumber ? normalizeDigitsLocal(cleanedText, 15) : "";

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

  // قديم (معطّل): يبقى للتوافق فقط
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

  // جديد: الفحص الحقيقي عبر api.js (Worker)
  async function fetchFromApi(imei15) {
    const token = window.__gsmTurnstileToken || "";
    if (!token) {
      return { ok: false, captcha: true, error: t("captchaNeeded") };
    }
    try {
      const api = await import("./api.js");
      const res = await api.checkFreeImei(imei15, imei15.slice(0, 8), "iPhone", token);
      if (!res.ok) return { ok: false, error: res.error || t("remoteFailed") };
      const d = res.data || {};
      return {
        ok: true,
        result: {
          brand: d.brand || "APPLE",
          model: d.model || d.device || res.device || "iPhone",
          imei: res.imei,
          codeName: d.modelNumber || d.model_number || d.codeName || res.tac || "-",
          releaseYear: d.releaseYear || d.release_year || "-",
          os: d.os || "iOS",
          chipset: d.chipset || d.chip || "-"
        }
      };
    } catch (_) {
      return { ok: false, error: t("remoteFailed") };
    }
  }

  async function executeFreeCheck(rawInput, options = {}) {
    const isAuto = Boolean(options.isAuto);
    if (isCheckingNow) return;
    isCheckingNow = true;
    let skipCaptchaReset = false;

    const { form: checkForm } = getFreeCheckElements();
    const rawValue = String(rawInput || "").trim();
    if (!rawValue) {
      if (!isAuto) {
        clearPreviousResult("", t("emptyInput"));
        notifyFreeCheckMessage(t("emptyInput"), "warn");
      }
      syncHintState("error");
      resetCaptchaAfterCheck();
      isCheckingNow = false;
      return;
    }

    const normalizedDigits = normalizeDigitsLocal(rawValue, 15);
    const isPureNumber = /^[\d\s\-٠-٩۰-۹]+$/.test(rawValue);
    const submitBtn = checkForm ? checkForm.querySelector('button[type="submit"]') : null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const localResult = await resolveLocalDevice(rawValue);
      if (localResult) {
        await displayFreeCheckResult(localResult);
        lastAutoCheckedKey = rawValue;
        notifyFreeCheckMessage(t("localMatch"), "ok");
        syncHintState("found");
        return;
      }

      // لا توجد مطابقة محلية وهو IMEI كامل: اسأل الخادم الحقيقي
      if (isPureNumber && normalizedDigits.length === 15) {
        const remote = await fetchFromApi(normalizedDigits);
        if (remote.ok) {
          await displayFreeCheckResult(remote.result);
          lastAutoCheckedKey = rawValue;
          notifyFreeCheckMessage(t("remoteOk"), "ok");
          syncHintState("found");
        } else if (remote.captcha) {
          // لا نسجّل المفتاح كمفحوص ولا نعيد ضبط الكابتشا حتى يحلّها المستخدم
          skipCaptchaReset = true;
          clearPreviousResult(rawValue, remote.error);
          notifyFreeCheckMessage(remote.error, "warn");
          syncHintState("error");
        } else {
          lastAutoCheckedKey = rawValue;
          clearPreviousResult(rawValue, remote.error);
          notifyFreeCheckMessage(remote.error, "err");
          syncHintState("error");
        }
        return;
      }

      if (!ENABLE_REMOTE_WORKER) {
        clearPreviousResult(rawValue, t("noLocalMatch"));
        lastAutoCheckedKey = rawValue;
        notifyFreeCheckMessage(t("noLocalMatch"), "warn");
        syncHintState("not_found");
        return;
      }

      const remoteResult = await fetchRemoteFreeCheck(rawValue, normalizedDigits);
      await displayFreeCheckResult(remoteResult);
      lastAutoCheckedKey = rawValue;
      notifyFreeCheckMessage(t("remoteOk"), "ok");
      syncHintState("found");
    } catch (error) {
      console.error(error);
      const errMsg = error && error.message ? error.message : t("genericError");
      clearPreviousResult(rawValue, errMsg);
      lastAutoCheckedKey = rawValue;
      notifyFreeCheckMessage(errMsg, "err");
      syncHintState("error");
    } finally {
      isCheckingNow = false;
      if (submitBtn) submitBtn.disabled = false;
      if (!skipCaptchaReset) resetCaptchaAfterCheck();
    }
  }

  function scheduleAutoCheck(rawVal) {
    const cleaned = String(rawVal || "").trim();
    if (!cleaned) {
      lastAutoCheckedKey = "";
    }

    const digits = normalizeDigitsLocal(cleaned, 15);
    const isFullImei15 = digits.length === 15 && digits === cleaned;

    if (autoCheckTimer) {
      window.clearTimeout(autoCheckTimer);
      autoCheckTimer = null;
    }

    if (!isFullImei15 || digits === lastAutoCheckedKey) return;

    autoCheckTimer = window.setTimeout(() => {
      executeFreeCheck(digits, { isAuto: true });
    }, 320);
  }

  window.runFreeCheck = executeFreeCheck;

  document.addEventListener("DOMContentLoaded", () => {
    const { form: checkForm, input: imeiInput } = getFreeCheckElements();
    if (!checkForm || !imeiInput) return;

    const triggerInputCheck = () => scheduleAutoCheck(imeiInput.value.trim());

    imeiInput.addEventListener("input", triggerInputCheck);
    imeiInput.addEventListener("change", triggerInputCheck);
    imeiInput.addEventListener("paste", () => {
      window.setTimeout(triggerInputCheck, 30);
    });

    checkForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (autoCheckTimer) {
        window.clearTimeout(autoCheckTimer);
        autoCheckTimer = null;
      }
      await executeFreeCheck(imeiInput.value.trim(), { isAuto: false });
    });
  });
})();
