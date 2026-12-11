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
  let lastFinishedValue = "";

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
        ar: "تم الفحص المجاني — تم عرض بيانات الجهاز من الكتالوج المحلي.",
        fr: "Test gratuit terminé — données de l'appareil affichées depuis le catalogue local.",
        en: "Free check complete — device details displayed from local catalog."
      },
      noLocalMatch: {
        ar: "تم تسجيل الاستعلام — لا توجد بيانات طراز إضافية في الفهرس المحلي لهذا الإدخال.",
        fr: "Requête enregistrée — aucune donnée modèle supplémentaire dans l'index local.",
        en: "Query recorded — no additional model data in local index for this input."
      },
      remoteOk: {
        ar: "تم الفحص المجاني بنجاح.",
        fr: "Test gratuit réussi.",
        en: "Free check completed successfully."
      },
      genericError: {
        ar: "حدث خطأ أثناء الفحص المجاني.",
        fr: "Une erreur est survenue lors du test gratuit.",
        en: "An error occurred during the free check."
      },
      timeoutError: {
        ar: "انتهت مهلة الاتصال بخادم الفحص.",
        fr: "Délai d'attente dépassé pour le serveur de vérification.",
        en: "Check server request timed out."
      },
      remoteFailed: {
        ar: "تعذر إتمام الفحص المجاني.",
        fr: "Impossible de terminer le test gratuit.",
        en: "Could not complete the free check."
      },
      captchaNeeded: {
        ar: "أكمل التحقق الأمني (الكابتشا) ثم اضغط فحص مجاني.",
        fr: "Complétez la vérification de sécurité puis cliquez sur Vérifier.",
        en: "Complete the security check, then press Free Check."
      },
      summaryTitle: {
        ar: "نتيجة الفحص المجاني — منصة استعلام مستقلة",
        fr: "Résultat du test gratuit — Plateforme indépendante",
        en: "Free Check Result — Independent Lookup Platform"
      },
      deviceLabel: { ar: "الجهاز:", fr: "Appareil :", en: "Device:" },
      queryLabel: { ar: "الاستعلام / IMEI:", fr: "Requête / IMEI :", en: "Query / IMEI:" },
      statusLabel: { ar: "حالة الفحص المجاني:", fr: "Statut du test gratuit :", en: "Free check status:" },
      verifiedStatus: {
        ar: "نتيجة أولية لفحص مجاني — منصة استعلام مستقلة",
        fr: "Résultat initial du test gratuit — Plateforme indépendante",
        en: "Initial free check result — Independent Lookup Platform"
      }
    };
    return (dict[key] && dict[key][lang]) || (dict[key] && dict[key].ar) || "";
  }

  function getFreeCheckElements() {
    const refs = typeof window.gsmRefreshDomRefs === "function" ? window.gsmRefreshDomRefs() : {};
    return {
      form: refs.imeiForm || document.getElementById("check-form") || document.getElementById("imeiForm"),
      input: refs.imeiInput || document.getElementById("imei-input") || document.getElementById("imeiInput")
    };
  }

  function resetCaptchaAfterCheck() {
    if (typeof window.gsmResetTurnstile === "function") {
      try {
        window.gsmResetTurnstile();
      } catch (err) {
        console.warn("Failed to reset Turnstile:", err);
      }
    }
  }

  function syncHintState(stateType, customText) {
    if (window.GsmAutoFreeCheck && typeof window.GsmAutoFreeCheck.finishHint === "function") {
      try {
        window.GsmAutoFreeCheck.finishHint(stateType, customText);
      } catch (err) {
        console.warn("Failed to sync auto-check hint:", err);
      }
    }
  }

  function syncRelatedLinks(queryVal) {
    const clean = String(queryVal || "").trim();
    if (clean) {
      try {
        window.localStorage.setItem("gsm_yasser_last_imei", clean);
        window.localStorage.setItem("gsm_last_imei", clean);
      } catch (_) {}
    }

    if (typeof window.gsmRefreshWhatsAppLinks === "function") {
      try {
        window.gsmRefreshWhatsAppLinks();
      } catch (_) {}
    }

    const reportHref = clean ? `./report.html?imei=${encodeURIComponent(clean)}` : "./report.html";
    ["openReportPageBtn", "menuReportPage"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("href", reportHref);
    });

    const waText = encodeURIComponent(
      clean
        ? `مرحباً GSM Yasser Server، أرغب بطلب تقرير PDF للرقم/الاستعلام: ${clean}`
        : "مرحباً GSM Yasser Server، أرغب بطلب خدمة / تقرير PDF."
    );
    document.querySelectorAll("a.wa-btn[data-service]").forEach((el) => {
      if (!el.getAttribute("href")) {
        el.setAttribute("href", `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`);
      }
    });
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
      } catch (err) {
        console.warn("showToast error:", err);
      }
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
    const statusNote = t("verifiedStatus");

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
        waLink.style.display = "none";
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

      reportBox.replaceChildren(
        heading,
        createLabeledLine(t("deviceLabel"), deviceName, false),
        createLabeledLine(t("queryLabel"), imeiOrQuery, true),
        createLabeledLine(t("statusLabel"), statusNote, false)
      );
    }
  }

  async function resolveLocalDevice(rawInput) {
    const cleanedText = String(rawInput || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim();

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

  async function fetchRemoteFreeCheck(rawValue, normalizedDigits) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
    const imeiToSend = normalizedDigits || rawValue;
