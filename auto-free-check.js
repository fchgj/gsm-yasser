/**
 * auto-free-check.js + free-check-runner.js (موحّد ومحدّث)
 * منصة استعلام مستقلة — فحص أولي تلقائي/يدوي وتحديث روابط واتساب
 */
(function () {
  "use strict";

  const WA_NUMBER = "213657241710";
  const FREE_CHECK_WORKER_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";
  const ENABLE_REMOTE_WORKER = false; // يظل معطلاً حتى الانتهاء من الفحص المحلي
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
    const codeName = data.codeName || "-";
    const releaseYear = data.releaseYear || "-";
    const os = data.os || "-";
    const chipset = data.chipset || "-";
    const msg = buildWhatsAppMessage(imeiOrQuery !== "-" ? imeiOrQuery : deviceName, getLang());
    const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;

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
      heading.textContent = "ملخص الفحص المختصر";

      const waLine = document.createElement("p");
      const waAnchor = document.createElement("a");
      waAnchor.href = waUrl;
      waAnchor.target = "_blank";
      waAnchor.rel = "noopener noreferrer";
      waAnchor.textContent = "طلب تقرير PDF عبر WhatsApp — الدفع بعد الاستلام";
      waLine.appendChild(waAnchor);

      const phoneLine = document.createElement("p");
      phoneLine.appendChild(document.createTextNode("رقم التواصل المباشر: "));
      const waNum = document.createElement("bdi");
      waNum.dir = "ltr";
      waNum.className = "ltr-num";
      waNum.textContent = `+${WA_NUMBER}`;
      phoneLine.appendChild(waNum);

      reportBox.replaceChildren(
        heading,
        createLabeledLine("الجهاز:", deviceName, false),
        createLabeledLine("الاستعلام / IMEI:", imeiOrQuery, true),
        waLine,
        phoneLine
      );
    }
  }

  function showFriendlyNoLocalMatch(rawInput) {
    const info = analyzeInputValue(rawInput);
    const displayQuery = info.value || String(rawInput || "").trim() || "—";
    const resultPanel = document.getElementById("resultPanel");
    const resultSummary = document.getElementById("resultSummary");
    const notFoundNotice = document.getElementById("notFoundNotice");
    const sixSpecsCard = document.getElementById("sixSpecsCard");

    if (resultPanel) {
      resultPanel.classList.add("visible");
      resultPanel.style.display = "block";
    }
    if (sixSpecsCard) {
      sixSpecsCard.style.display = "none";
    }
    if (resultSummary) {
      const tac = info.digits.length >= 8 ? info.digits.slice(0, 8) : "-";
      const luhnText = info.kind === "imei15" ? (info.luhnOk ? "VALID" : "CHECK_FAILED") : "N/A";
      resultSummary.textContent = `QUERY: ${displayQuery} | TAC: ${tac} | LUHN: ${luhnText}`;
    }

    if (notFoundNotice) {
      notFoundNotice.style.display = "block";
      const strongTitle = document.createElement("strong");
      strongTitle.textContent = "معلومة أولية: ";

      const queryBdi = document.createElement("bdi");
      queryBdi.dir = "ltr";
      queryBdi.className = "ltr-num";
      queryBdi.textContent = displayQuery;

      const waBdi = document.createElement("bdi");
      waBdi.dir = "ltr";
      waBdi.className = "ltr-num";
      waBdi.textContent = `+${WA_NUMBER}`;

      const msg = buildWhatsAppMessage(displayQuery, getLang());
      const waLink = document.createElement("a");
      waLink.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
      waLink.target = "_blank";
      waLink.rel = "noopener noreferrer";
      waLink.style.fontWeight = "900";
      waLink.textContent = "طلب التقرير عبر WhatsApp";

      notFoundNotice.replaceChildren(
        strongTitle,
        document.createTextNode("لم يتم العثور على مطابقة مباشرة في الكتالوج المحلي للقيمة "),
        queryBdi,
        document.createTextNode(". يمكنك طلب التقرير المفصل بصيغة PDF عبر واتساب ("),
        waBdi,
        document.createTextNode(") — الدفع بعد استلام التقرير. "),
        waLink
      );
    }

    syncWhatsAppLinksWithQuery(displayQuery);
  }

  async function resolveLocalDevice(rawInput) {
    const cleanedText = String(rawInput || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim();
    const digits = normalizeDigitsLocal(cleanedText, 15);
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

  async function executeFreeCheck(rawInput, options = {}) {
    const isAuto = Boolean(options.isAuto);
    const checkForm = document.getElementById("check-form") || document.getElementById("imeiForm");
    const rawValue = String(rawInput || "").trim();

    if (!rawValue) {
      if (!isAuto) {
        notifyFreeCheckMessage("يرجى إدخال رقم IMEI أو TAC أو رقم الطراز.", "warn");
      }
      finishAutoCheckHint("error");
      return;
    }

    if (isCheckingNow) return;
    isCheckingNow = true;

    const normalizedDigits = normalizeDigitsLocal(rawValue, 15);
    const submitBtn = checkForm ? checkForm.querySelector('button[type="submit"]') : null;
    if (submitBtn) submitBtn.disabled = true;

    fallbackFinishTimer = window.setTimeout(() => {
      finishAutoCheckHint("not_found");
    }, 3500);

    try {
      const localResult = await resolveLocalDevice(rawValue);
      if (localResult) {
        await displayFreeCheckResult(localResult);
        lastFinishedValue = rawValue;
        notifyFreeCheckMessage("تم العثور على مطابقة في الكتالوج المحلي.", "ok");
        finishAutoCheckHint("found");
        return;
      }

      if (!ENABLE_REMOTE_WORKER) {
        showFriendlyNoLocalMatch(rawValue);
        lastFinishedValue = rawValue;
        notifyFreeCheckMessage("لا توجد مطابقة في الكتالوج المحلي — يمكنك طلب التقرير عبر واتساب.", "warn");
        finishAutoCheckHint("not_found");
        return;
      }

      const remoteResult = await fetchRemoteFreeCheck(rawValue, normalizedDigits);
      await displayFreeCheckResult(remoteResult);
      lastFinishedValue = rawValue;
      notifyFreeCheckMessage("تم إتمام الفحص بنجاح.", "ok");
      finishAutoCheckHint("found");
    } catch (error) {
      console.error(error);
      showFriendlyNoLocalMatch(rawValue);
      lastFinishedValue = rawValue;
      notifyFreeCheckMessage(error && error.message ? error.message : "حدث خطأ أثناء الفحص.", "err");
      finishAutoCheckHint("error");
    } finally {
      isCheckingNow = false;
      if (submitBtn) submitBtn.disabled = false;
      if (fallbackFinishTimer) {
        window.clearTimeout(fallbackFinishTimer);
        fallbackFinishTimer = null;
      }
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

    if (info.kind === "imei15" && info.valid && info.value !== lastAutoCheckedValue && info.value !== lastFinishedValue) {
      autoCheckTimer = window.setTimeout(() => {
        lastAutoCheckedValue = info.value;
        executeFreeCheck(info.value, { isAuto: true });
      }, 300);
    }
  }

  function initAutoFreeCheck() {
    const checkForm = document.getElementById("check-form") || document.getElementById("imeiForm");
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");

    syncWhatsAppLinksWithQuery(input ? input.value : "");

    if (input && !input.dataset.autoFreeBound) {
      input.dataset.autoFreeBound = "1";
      input.addEventListener("input", handleInputChange);
      input.addEventListener("change", handleInputChange);
      input.addEventListener("paste", function () {
        window.setTimeout(handleInputChange, 30);
      });
    }

    if (checkForm && input && !checkForm.dataset.freeRunnerBound) {
      checkForm.dataset.freeRunnerBound = "1";
      checkForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (autoCheckTimer) {
          window.clearTimeout(autoCheckTimer);
          autoCheckTimer = null;
        }
        await executeFreeCheck(input.value.trim(), { isAuto: false });
      });
    }
  }

  window.runFreeCheck = executeFreeCheck;
  window.GsmAutoFreeCheck = {
    analyze: analyzeInputValue,
    refresh: handleInputChange,
    finishHint: finishAutoCheckHint
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAutoFreeCheck);
  } else {
    initAutoFreeCheck();
  }
})();
