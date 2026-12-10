/**
 * auto-free-check.js + free-check-runner.js (موحّد ومحدّث)
 * منصة استعلام مستقلة — فحص أولي تلقائي/يدوي وتحديث روابط واتساب
 */
(function () {
  "use strict";

  const WA_NUMBER = "213657241710";
  const FREE_CHECK_WORKER_URL = "https://gsm-yasser-api.yasserkhelifi125.workers.dev/";
  const ENABLE_REMOTE_WORKER = true;
  const REMOTE_TIMEOUT_MS = 9000;

  let lastAutoCheckedValue = "";
  let lastFinishedValue = "";
  let autoCheckTimer = null;
  let fallbackFinishTimer = null;
  let isCheckingNow = false;
  let templateLoadingPromise = null;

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

  function i18nText(lang, key) {
    const dict = {
      ar: {
        enterQuery: "يرجى إدخال رقم IMEI أو TAC أو رقم الطراز.",
        foundLocal: "تم العثور على مطابقة في الكتالوج المحلي.",
        noLocalWa: "لا توجد مطابقة في الكتالوج المحلي — يمكنك طلب التقرير عبر واتساب.",
        doneOk: "تم إتمام الفحص بنجاح.",
        checkErr: "حدث خطأ أثناء الفحص.",
        remoteFail: "تعذر إتمام الفحص المختصر.",
        remoteTimeout: "انتهت مهلة الاتصال بخادم الفحص المختصر."
      },
      fr: {
        enterQuery: "Veuillez saisir un IMEI, un TAC ou un numéro de modèle.",
        foundLocal: "Correspondance trouvée dans le catalogue local.",
        noLocalWa: "Aucune correspondance locale — commande PDF disponible sur WhatsApp.",
        doneOk: "Vérification terminée avec succès.",
        checkErr: "Une erreur est survenue lors de la vérification.",
        remoteFail: "Impossible d'effectuer la vérification rapide.",
        remoteTimeout: "Délai d'attente dépassé pour le serveur de vérification."
      },
      en: {
        enterQuery: "Please enter an IMEI, TAC, or model number.",
        foundLocal: "Match found in the local catalog.",
        noLocalWa: "No local match — PDF report available via WhatsApp.",
        doneOk: "Check completed successfully.",
        checkErr: "An error occurred during the check.",
        remoteFail: "Unable to complete the quick check.",
        remoteTimeout: "Quick check server request timed out."
      }
    };
    const pack = dict[lang] || dict.ar;
    return pack[key] || dict.ar[key] || "";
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

  function isValidLuhnImei(imei15) {
    if (!/^\d{15}$/.test(imei15)) return false;
    let sum = 0;
    for (let i = 0; i < 15; i += 1) {
      let digit = Number(imei15.charAt(i));
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function analyzeInputValue(rawVal) {
    const cleaned = String(rawVal || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .replace(/\s+/g, "");
    const digitsOnly = normalizeDigitsLocal(cleaned, 15);
    const modelMatch = cleaned.toUpperCase().match(/^A\d{3,4}[A-Z]?$/);

    if (!cleaned) {
      return { kind: "empty", value: "", digits: "", valid: false, luhnOk: false };
    }
    if (digitsOnly.length === 15 && digitsOnly === cleaned) {
      return {
        kind: "imei15",
        value: digitsOnly,
        digits: digitsOnly,
        valid: true,
        luhnOk: isValidLuhnImei(digitsOnly)
      };
    }
    if (digitsOnly.length === 8 && digitsOnly === cleaned) {
      return {
        kind: "tac8",
        value: digitsOnly,
        digits: digitsOnly,
        valid: true,
        luhnOk: true
      };
    }
    if (modelMatch) {
      return {
        kind: "model",
        value: modelMatch[0],
        digits: "",
        valid: true,
        luhnOk: true
      };
    }
    if (/^\d+$/.test(cleaned)) {
      return {
        kind: "partial_digits",
        value: digitsOnly,
        digits: digitsOnly,
        valid: digitsOnly.length >= 6,
        luhnOk: false
      };
    }
    return {
      kind: "query",
      value: cleaned,
      digits: digitsOnly,
      valid: true,
      luhnOk: false
    };
  }

  function buildWhatsAppMessage(queryVal, lang) {
    const clean = String(queryVal || "").trim();
    if (lang === "fr") {
      return clean
        ? `Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs) pour : ${clean} — Paiement après réception du rapport.`
        : "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs) — Paiement après réception du rapport.";
    }
    if (lang === "en") {
      return clean
        ? `Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs) for: ${clean} — Pay after receiving the report.`
        : "Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs) — Pay after receiving the report.";
    }
    return clean
      ? `مرحباً GSM Yasser Server، أرغب بطلب تقرير PDF (GSX + Sold By + Repairs) للرقم/الطراز: ${clean} — الدفع بعد استلام التقرير.`
      : "مرحباً GSM Yasser Server، أرغب بطلب تقرير PDF (GSX + Sold By + Repairs) — الدفع بعد استلام التقرير.";
  }

  function syncWhatsAppLinksWithQuery(queryVal) {
    const lang = getLang();
    const msg = buildWhatsAppMessage(queryVal, lang);
    const encoded = encodeURIComponent(msg);
    document.querySelectorAll(`a[href*="wa.me/${WA_NUMBER}"]`).forEach((link) => {
      link.setAttribute("href", `https://wa.me/${WA_NUMBER}?text=${encoded}`);
    });
  }

  function finishAutoCheckHint(stateType, customText) {
    if (fallbackFinishTimer) {
      window.clearTimeout(fallbackFinishTimer);
      fallbackFinishTimer = null;
    }

    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    const hint = document.getElementById("imeiHint");
    if (!hint) return;

    const lang = getLang();
    hint.classList.remove("ok", "err");

    if (customText && String(customText).trim()) {
      hint.textContent = String(customText).trim();
      if (stateType === "found") hint.classList.add("ok");
      if (stateType === "error") hint.classList.add("err");
      return;
    }

    if (stateType === "found") {
      hint.classList.add("ok");
      hint.textContent =
        lang === "fr"
          ? "Vérification terminée (correspondance locale)."
          : lang === "en"
          ? "Check completed (local match)."
          : "اكتمل الفحص الأولي (مطابقة في الكتالوج المحلي).";
      return;
    }

    if (stateType === "not_found") {
      hint.textContent =
        lang === "fr"
          ? "Vérification terminée — aucune correspondance locale. Commande PDF disponible sur WhatsApp."
          : lang === "en"
          ? "Check completed — no local match. PDF report available via WhatsApp."
          : "اكتمل الفحص الأولي — لا توجد مطابقة في الكتالوج المحلي؛ يمكنك طلب التقرير عبر واتساب.";
      return;
    }

    if (stateType === "error") {
      hint.classList.add("err");
      hint.textContent =
        lang === "fr"
          ? "Vérification terminée avec avertissement."
          : lang === "en"
          ? "Check completed with notice."
          : "اكتمل الفحص الأولي مع تنبيه.";
      return;
    }

    if (input && input.classList.contains("invalid")) {
      hint.classList.add("err");
    }
  }

  function updateHint(info) {
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    const hint = document.getElementById("imeiHint");
    if (!input || !hint) return;

    const lang = getLang();
    input.classList.remove("valid", "invalid");
    hint.classList.remove("ok", "err");

    if (info.kind === "empty") {
      hint.textContent = "";
      return;
    }

    if (info.kind === "imei15") {
      input.classList.add("valid");
      if (info.luhnOk) {
        hint.classList.add("ok");
        hint.textContent =
          lang === "fr"
            ? "IMEI valide (15 chiffres) — vérification automatique..."
            : lang === "en"
            ? "Valid 15-digit IMEI — running automatic check..."
            : "صيغة IMEI صحيحة (15 رقماً) — جاري الفحص التلقائي...";
      } else {
        hint.textContent =
          lang === "fr"
            ? "IMEI (15 chiffres) détecté — vérification en cours..."
            : lang === "en"
            ? "15-digit IMEI detected — running check..."
            : "تم إدخال 15 رقماً — جاري الفحص التلقائي...";
      }
      return;
    }

    if (info.kind === "tac8") {
      input.classList.add("valid");
      hint.classList.add("ok");
      hint.textContent =
        lang === "fr"
          ? "Préfixe TAC (8 chiffres) détecté."
          : lang === "en"
          ? "8-digit TAC prefix detected."
          : "تم التعرّف على بادئة TAC (8 أرقام).";
      return;
    }

    if (info.kind === "model") {
      input.classList.add("valid");
      hint.classList.add("ok");
      hint.textContent =
        lang === "fr"
          ? `Numéro de modèle détecté (${info.value}).`
          : lang === "en"
          ? `Model number detected (${info.value}).`
          : `تم التعرّف على رقم الطراز (${info.value}).`;
      return;
    }

    if (info.kind === "partial_digits") {
      hint.textContent =
        lang === "fr"
          ? `${info.value.length}/15 chiffres saisis.`
          : lang === "en"
          ? `${info.value.length}/15 digits entered.`
          : `تم إدخال ${info.value.length} من 15 رقماً.`;
      return;
    }

    hint.textContent =
      lang === "fr"
        ? `Recherche par : ${info.value}`
        : lang === "en"
        ? `Lookup by: ${info.value}`
        : `بحث حسب: ${info.value}`;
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
    const codeName = data.codeName || data.modelNumber || data.tac || "-";
    const releaseYear = data.releaseYear || data.year || "-";
    const os = data.os || data.iosVersion || "-";
    const chipset = data.chipset || data.processor || "-";
    const msg = buildWhatsAppMessage(imeiOrQuery !== "-" ? imeiOrQuery : deviceName, getLang());
    const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;

    let container = null;
    try {
      container = await mountFreeCheckTemplate("free-check-mount");
    } catch (_) {
