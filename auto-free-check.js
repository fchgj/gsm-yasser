/**
 * auto-free-check.js (محدّث)
 * تحسين الفحص الأولي ليكون تلقائياً وسلساً للعميل:
 * - تحليل الإدخال تلقائياً (IMEI 15 رقم / TAC 8 أرقام / طراز مثل A2848)
 * - إطلاق الفحص التلقائي عند اكتمال 15 رقماً لـ IMEI (مع منع التكرار لنفس الرقم)
 * - إنهاء رسالة "جاري الفحص التلقائي..." فور انتهاء الفحص وتحديث حالة التلميح
 * - تحديث روابط WhatsApp في الصفحة تلقائياً بالرقم أو الطراز الذي أدخله العميل
 */
(function () {
  "use strict";

  const WA_NUMBER = "213657241710";
  let lastAutoCheckedValue = "";
  let autoCheckTimer = null;
  let fallbackFinishTimer = null;

  function getLang() {
    try {
      const saved = window.localStorage.getItem("gsm_yasser_lang");
      if (saved === "ar" || saved === "fr" || saved === "en") return saved;
    } catch (_) {}
    const docLang = (document.documentElement.getAttribute("lang") || "ar").toLowerCase();
    return ["ar", "fr", "en"].includes(docLang) ? docLang : "ar";
  }

  function isValidLuhnImei(imei15) {
    if (!/^\d{15}$/.test(imei15)) return false;
    let sum = 0;
    for (let i = 0; i < 15; i += 1) {
      let digit = Number(imei15.charAt(i));
      // في IMEI المكون من 15 رقماً، الخانات ذات الفهرس الفردي (0-based: 1, 3, 5, 7, 9, 11, 13) تُضرب في 2
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function analyzeInputValue(rawVal) {
    const cleaned = String(rawVal || "").trim().replace(/\s+/g, "");
    const digitsOnly = cleaned.replace(/\D+/g, "");
    const modelMatch = cleaned.toUpperCase().match(/^A\d{3,4}[A-Z]?$/);

    if (!cleaned) {
      return { kind: "empty", value: "", valid: false };
    }
    if (digitsOnly.length === 15 && digitsOnly === cleaned) {
      const luhnOk = isValidLuhnImei(digitsOnly);
      return {
        kind: "imei15",
        value: digitsOnly,
        valid: luhnOk
      };
    }
    if (digitsOnly.length === 8 && digitsOnly === cleaned) {
      return { kind: "tac8", value: digitsOnly, valid: true };
    }
    if (modelMatch) {
      return { kind: "model", value: modelMatch[0], valid: true };
    }
    if (/^\d+$/.test(cleaned)) {
      return { kind: "partial_digits", value: cleaned, valid: false };
    }
    return { kind: "query", value: cleaned, valid: true };
  }

  function finishAutoCheckHint(stateType, customText) {
    if (fallbackFinishTimer) {
      window.clearTimeout(fallbackFinishTimer);
      fallbackFinishTimer = null;
    }

    const input = document.getElementById("imeiInput");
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
          : "اكتمل الفحص التلقائي (مطابقة محلية).";
      return;
    }

    if (stateType === "not_found") {
      hint.textContent =
        lang === "fr"
          ? "Vérification terminée — aucune correspondance locale."
          : lang === "en"
          ? "Check completed — no local match."
          : "اكتمل الفحص التلقائي — لا توجد مطابقة محلية.";
      return;
    }

    if (stateType === "error") {
      hint.classList.add("err");
      hint.textContent =
        lang === "fr"
          ? "Vérification terminée avec erreur."
          : lang === "en"
          ? "Check completed with error."
          : "اكتمل الفحص التلقائي مع تنبيه.";
      return;
    }

    if (input && input.classList.contains("invalid")) {
      hint.classList.add("err");
    }
  }

  function updateHint(info) {
    const input = document.getElementById("imeiInput");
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
      if (info.valid) {
        input.classList.add("valid");
        hint.classList.add("ok");
        hint.textContent =
          lang === "fr"
            ? "IMEI valide (15 chiffres) — vérification automatique..."
            : lang === "en"
            ? "Valid 15-digit IMEI — running automatic check..."
            : "رقم IMEI صحيح (15 رقماً) — جاري الفحص التلقائي...";
      } else {
        input.classList.add("invalid");
        hint.classList.add("err");
        hint.textContent =
          lang === "fr"
            ? "Vérifiez les chiffres de l'IMEI (échec de validation Luhn)."
            : lang === "en"
            ? "Please verify the IMEI digits (Luhn check failed)."
            : "تحقق من أرقام IMEI (رقم التحقق غير مطابق).";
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

  function syncWhatsAppLinksWithQuery(queryVal) {
    const clean = String(queryVal || "").trim();
    const lang = getLang();
    const baseText =
      lang === "fr"
        ? "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs)"
        : lang === "en"
        ? "Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs)"
        : "مرحباً GSM Yasser Server، أود طلب تقرير PDF (GSX + Sold By + Repairs)";

    const fullMsg = clean ? `${baseText}\nIMEI / Model: ${clean}` : baseText;
    const encoded = encodeURIComponent(fullMsg);

    document.querySelectorAll('a[href*="wa.me/213657241710"]').forEach((link) => {
      link.setAttribute("href", `https://wa.me/${WA_NUMBER}?text=${encoded}`);
    });
  }

  function triggerFormSubmission(rawVal) {
    const form = document.getElementById("imeiForm") || document.getElementById("check-form");
    const btn = document.getElementById("freeCheckBtn");

    fallbackFinishTimer = window.setTimeout(() => {
      const statusEl = document.getElementById("statusMsg");
      const statusText = statusEl ? (statusEl.textContent || "").trim() : "";
      if (/not found|لم يتم العثور/i.test(statusText)) {
        finishAutoCheckHint("not_found");
      } else if (statusText) {
        finishAutoCheckHint("found");
      } else {
        finishAutoCheckHint("not_found");
      }
    }, 3500);

    if (typeof window.runFreeCheck === "function") {
      Promise.resolve(window.runFreeCheck(rawVal)).then(() => {
        const statusEl = document.getElementById("statusMsg");
        const statusText = statusEl ? (statusEl.textContent || "").trim() : "";
        if (/not found|لم يتم العثور/i.test(statusText)) {
          finishAutoCheckHint("not_found");
        } else if (statusEl && statusEl.classList.contains("err")) {
          finishAutoCheckHint("error");
        } else {
          finishAutoCheckHint("found");
        }
      }).catch(() => {
        finishAutoCheckHint("error");
      });
      return;
    }

    if (form && typeof form.requestSubmit === "function") {
      form.requestSubmit();
    } else if (btn) {
      btn.click();
    }
  }

  function handleInputChange() {
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    if (!input) return;

    const info = analyzeInputValue(input.value);
    updateHint(info);
    syncWhatsAppLinksWithQuery(info.value);

    if (autoCheckTimer) {
      window.clearTimeout(autoCheckTimer);
      autoCheckTimer = null;
    }

    if (info.kind === "imei15" && info.valid && info.value !== lastAutoCheckedValue) {
      autoCheckTimer = window.setTimeout(() => {
        lastAutoCheckedValue = info.value;
        triggerFormSubmission(info.value);
      }, 280);
    }
  }

  function observeStatusChanges() {
    const statusEl = document.getElementById("statusMsg");
    if (!statusEl || statusEl.dataset.autoCheckObserved) return;
    statusEl.dataset.autoCheckObserved = "1";

    const observer = new MutationObserver(() => {
      const txt = (statusEl.textContent || "").trim();
      if (!txt) return;
      if (/not found|لم يتم العثور/i.test(txt)) {
        finishAutoCheckHint("not_found");
      } else if (statusEl.classList.contains("err")) {
        finishAutoCheckHint("error");
      } else if (statusEl.classList.contains("ok")) {
        finishAutoCheckHint("found");
      }
    });

    observer.observe(statusEl, { childList: true, characterData: true, subtree: true, attributes: true });
  }

  function initAutoFreeCheck() {
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    if (!input || input.dataset.autoFreeBound) return;
    input.dataset.autoFreeBound = "1";

    input.addEventListener("input", handleInputChange);
    input.addEventListener("change", handleInputChange);
    input.addEventListener("paste", function () {
      window.setTimeout(handleInputChange, 30);
    });

    observeStatusChanges();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAutoFreeCheck);
  } else {
    initAutoFreeCheck();
  }

  window.GsmAutoFreeCheck = {
    analyze: analyzeInputValue,
    refresh: handleInputChange,
    finishHint: finishAutoCheckHint
  };
})();
