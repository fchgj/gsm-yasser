/* ==========================================================================
   GSM Yasser Server — generator.js (الملف الرئيسي للمولد والبيانات الأولية)
   تأسيس المساحة المشتركة window.GSMServer + window.GSMGenerator
   منصة استعلام مستقلة — طلب التقارير PDF عبر WhatsApp (الدفع بعد الاستلام)
   ========================================================================== */

(function (global) {
  "use strict";

  const CATALOG_URL = "./iphone_models.json";
  const CATALOG_TIMEOUT = 10000;
  const WHATSAPP_NUMBER = "213657241710";
  const WHATSAPP_DISPLAY = "+213657241710";

  const STORAGE_KEYS = {
    lang: "gsm_lang",
    theme: "gsm_theme",
    lastImei: "gsm_last_imei",
    history: "gsm_lookup_history_v1"
  };

  function safeGetStorage(key, fallback = "") {
    try {
      const val = global.localStorage ? global.localStorage.getItem(key) : null;
      return val === null ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function safeSetStorage(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
      }
    } catch (_) {
      // تجاهل أخطاء التخزين في أوضاع التصفح المقيدة
    }
  }

  function sanitizeText(value, maxLen = 260) {
    return String(value ?? "")
      .replace(/[\u0000-\u001F\u007F\u0020\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function cleanDigits(value, maxLen = 30) {
    const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
    const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
    return sanitizeText(value, maxLen)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/\D+/g, "");
  }

  // قائمة احتياطية مدمجة لضمان عمل الفحص الأساسي في حال تعذر تحميل iphone_models.json
  const FALLBACK_MODELS = [
    {
      model: "iPhone 16 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35194680", "35742255"],
      model_number: ["A3296", "A3084", "A3295", "A3297"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.9 بوصة ProMotion • منفذ USB-C • تقريب بصري 5x. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 16 Pro",
      tac_verified: true,
      tac_prefixes: ["35194580", "35742155"],
      model_number: ["A3293", "A3083", "A3292", "A3294"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.3 بوصة ProMotion • منفذ USB-C • كاميرا 48MP. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 16",
      tac_verified: true,
      tac_prefixes: ["35194280", "35741955"],
      model_number: ["A3287", "A3081", "A3286", "A3288"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة OLED مقاس 6.1 بوصة • منفذ USB-C • زر Action وCamera Control. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 15 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35483010", "35847220"],
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة ProMotion 120Hz مقاس 6.7 بوصة • منفذ USB-C • تقريب بصري 5x. الفحص المجاني يوضح المواصفات المبدئية فقط؛ اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 15 Pro",
      tac_verified: true,
      tac_prefixes: ["35482910", "35847120"],
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة ProMotion 120Hz مقاس 6.1 بوصة • منفذ USB-C • زر Action. الفحص المجاني يوضح المواصفات المبدئية فقط؛ اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 15",
      tac_verified: true,
      tac_prefixes: ["35271492", "35601841"],
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مع Dynamic Island مقاس 6.1 بوصة • منفذ USB-C • كاميرا 48MP."
    },
    {
      model: "iPhone 14 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35903035", "35482910"],
      model_number: ["A2894", "A2651", "A2893", "A2895"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة ProMotion 120Hz مع Dynamic Island مقاس 6.7 بوصة • كاميرا 48MP. للفحص التفصيلي وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير)."
    },
    {
      model: "iPhone 14",
      tac_verified: true,
      tac_prefixes: ["35481554", "35758272"],
      model_number: ["A2882", "A2649", "A2881", "A2884"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • اكتشاف الحوادث • سعات 128GB - 512GB."
    },
    {
      model: "iPhone 13",
      tac_verified: true,
      tac_prefixes: ["35610857", "35189167", "35404764"],
      model_number: ["A2633", "A2482", "A2631", "A2634"],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • دعم 5G • سعات 128GB - 512GB."
    },
    {
      model: "iPhone 12",
      tac_verified: true,
      tac_prefixes: ["35304811", "35304911", "35668411"],
      model_number: ["A2404", "A2172", "A2403", "A2405"],
      release_year: "2020",
      os: "iOS 14.1 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • دعم 5G وMagSafe • سعات 64GB - 256GB."
    },
    {
      model: "iPhone 11",
      tac_verified: true,
      tac_prefixes: ["35291311", "35398810", "35656810"],
      model_number: ["A2221", "A2111", "A2223"],
      release_year: "2019",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Liquid Retina مقاس 6.1 بوصة • كاميرا مزدوجة 12MP • سعات 64GB - 256GB."
    }
  ];

  let cachedModels = FALLBACK_MODELS.slice();
  let catalogLoaded = false;

  /**
   * التحقق من صحة رقم IMEI المكون من 15 رقماً عبر خوارزمية Luhn
   */
  function isValidLuhn(value) {
    const imei = cleanDigits(value, 20);
    if (!/^\d{15}$/.test(imei)) return false;

    let sum = 0;
    for (let i = 0; i < 15; i++) {
      let digit = Number(imei[i]);
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }

    return sum % 10 === 0;
  }

  /**
   * توليد رقم IMEI تجريبي صالح وفق خوارزمية Luhn من بادئة TAC (8 أرقام)
   */
  function generateSampleImeiFromTac(tac = "35482910") {
    const cleanTac = cleanDigits(tac, 10).slice(0, 8).padEnd(8, "0");
    let body14 = cleanTac;
    while (body14.length < 14) {
      body14 += Math.floor(Math.random() * 10);
    }

    let sum = 0;
    for (let i = 0; i < 14; i++) {
      let num = Number(body14.charAt(13 - i));
      if (i % 2 === 0) {
        num *= 2;
        if (num > 9) num -= 9;
      }
      sum += num;
    }

    const checkDigit = (10 - (sum % 10)) % 10;
    return body14 + String(checkDigit);
  }

  function normalizeModelNumbers(value) {
    if (Array.isArray(value)) {
      return Array.from(
        new Set(
          value
            .slice(0, 25)
            .map((x) => sanitizeText(x, 30).toUpperCase())
            .filter(Boolean)
        )
      );
    }

    if (typeof value === "string") {
      return Array.from(
        new Set(
          sanitizeText(value, 120)
            .split(/[\/,|]+/)
            .slice(0, 25)
            .map((x) => sanitizeText(x, 30).toUpperCase())
            .filter(Boolean)
        )
      );
    }

    return [];
  }

  function formatModelNumbers(value) {
    const numbers = normalizeModelNumbers(value);
    return numbers.length ? numbers.join(" / ") : "—";
  }

  function sanitizeModelItem(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const modelName = sanitizeText(item.model, 80);
    if (!modelName) return null;

    const prefixes = Array.isArray(item.tac_prefixes)
      ? Array.from(
          new Set(
            item.tac_prefixes
              .slice(0, 25)
              .map((p) => cleanDigits(p, 15))
              .filter(Boolean)
          )
        )
      : [];

    return {
      model: modelName,
      tac_verified: item.tac_verified === true,
      tac_prefixes: prefixes,
      model_number: normalizeModelNumbers(item.model_number),
      release_year: sanitizeText(item.release_year, 16) || "—",
      os: sanitizeText(item.os, 40) || "—",
      chip: sanitizeText(item.chip, 50) || "—",
      basic_info: sanitizeText(item.basic_info, 260)
    };
  }

  function normalizeCatalog(data) {
    const list = Array.isArray(data)
      ? data
      : data && Array.isArray(data.models)
        ? data.models
        : [];

    return list.slice(0, 1000).map(sanitizeModelItem).filter(Boolean);
  }

  function sanitizeCatalogUrl(rawUrl) {
    const candidate = sanitizeText(rawUrl, 300) || CATALOG_URL;
    if (candidate.startsWith("./") || candidate.startsWith("/")) {
      return candidate;
    }
    try {
      const base = global.location && global.location.href ? global.location.href : "https://localhost/";
      const parsed = new URL(candidate, base);
      if (parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch (_) {}
    return CATALOG_URL;
  }

  function syncSharedCatalog(models, loadedFlag) {
    if (global.GSMServer && global.GSMServer.state) {
      global.GSMServer.state.catalog = models.slice();
      global.GSMServer.state.catalogLoaded = Boolean(loadedFlag);
    }
    if (global.GSMServer && global.GSMServer.events) {
      global.GSMServer.events.dispatchEvent(
        new CustomEvent("gsm:catalog-updated", {
          detail: { count: models.length, loaded: Boolean(loadedFlag) }
        })
      );
    }
  }

  function setModelsCatalog(models) {
    const list = normalizeCatalog(models);
    if (!list.length) return false;

    cachedModels = list;
    catalogLoaded = true;
    syncSharedCatalog(cachedModels, true);
    return true;
  }

  async function loadModelsFromJson(url) {
    const target = sanitizeCatalogUrl(url);
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), CATALOG_TIMEOUT) : null;

    try {
      const response = await fetch(target, {
        method: "GET",
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const data = await response.json();
      const models = normalizeCatalog(data);

      if (!models.length) {
        throw new Error("ملف JSON فارغ أو غير صالح");
      }

      cachedModels = models;
      catalogLoaded = true;
      syncSharedCatalog(cachedModels, true);
      return cachedModels;
    } catch (error) {
      console.warn(
        "GSM YASSER: تعذر تحميل iphone_models.json، سيتم الاعتماد على القائمة المحلية:",
        error && error.message ? error.message : String(error)
      );
      if (!catalogLoaded) {
        cachedModels = FALLBACK_MODELS.slice();
      }
      syncSharedCatalog(cachedModels, catalogLoaded);
      return cachedModels;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  function findVerifiedTacMatch(tac, catalog) {
    const cleanTac = cleanDigits(tac, 10);
    if (!/^\d{8}$/.test(cleanTac)) return null;

    const list = Array.isArray(catalog) ? catalog : cachedModels;

    return list.find((item) => {
      if (!item || item.tac_verified !== true) return false;
      const prefixes = Array.isArray(item.tac_prefixes) ? item.tac_prefixes : [];
      return prefixes.some((prefix) => cleanDigits(prefix, 15) === cleanTac);
    }) || null;
  }

  function lookupModelByTacOrName(value, hint, catalog) {
    const list = Array.isArray(catalog) ? catalog : cachedModels;
    const digits = cleanDigits(value, 20);
    const tac = digits.length >= 8 ? digits.slice(0, 8) : digits;

    const tacMatch = findVerifiedTacMatch(tac, list);
    if (tacMatch) return tacMatch;

    const search = sanitizeText(hint, 80).toLowerCase();
    if (!search || search === "iphone") return null;

    const exactMatch = list.find((item) => {
      if (!item) return false;
      const numbers = normalizeModelNumbers(item.model_number);
      if (numbers.some((number) => number.toLowerCase() === search)) return true;
      return sanitizeText(item.model, 80).toLowerCase() === search;
    });
    if (exactMatch) return exactMatch;

    return list.find((item) => {
      if (!item) return false;
      const name = sanitizeText(item.model, 80).toLowerCase();
      return Boolean(name && name.includes(search));
    }) || null;
  }

  async function getModelDetailsByImei(imeiValue) {
    await loadModelsFromJson();
    const digits = cleanDigits(imeiValue, 20);
    const tac8 = digits.slice(0, 8);
    const match = findVerifiedTacMatch(tac8, cachedModels);

    if (!match) {
      return {
        found: false,
        tac: tac8,
        model: "غير مسجل في القائمة المحلية",
        modelNumbers: [],
        releaseYear: "—",
        os: "—",
        chip: "—",
        basicInfo:
          "بادئة TAC غير مسجلة في القائمة المحلية؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (الدفع بعد الاستلام)."
      };
    }

    return {
      found: true,
      tac: tac8,
      model: match.model,
      modelNumbers: normalizeModelNumbers(match.model_number),
      releaseYear: match.release_year,
      os: match.os,
      chip: match.chip,
      basicInfo: match.basic_info
    };
  }

  function buildWhatsAppOrderUrl(reportOrOptions, serviceLabel = "GSX + Sold By + Repairs (PDF)") {
    if (reportOrOptions && typeof reportOrOptions === "object" && !reportOrOptions.ref && (reportOrOptions.service || reportOrOptions.query || reportOrOptions.modelName || reportOrOptions.lang)) {
      const opts = reportOrOptions;
      const serviceName = sanitizeText(opts.service || "GSX + Sold By + Repairs", 80);
      const query = sanitizeText(opts.query || "", 80);
      const modelName = sanitizeText(opts.modelName || "", 80);
      const lang = sanitizeText(opts.lang || "ar", 10);

      const linesByLang = {
        ar: [
          "السلام عليكم، أود طلب خدمة من منصة GSM Yasser Server:",
          `الخدمة: ${serviceName}`,
          query ? `الاستعلام / IMEI / الطراز: ${query}` : "",
          modelName ? `الجهاز: ${modelName}` : "",
          "ملاحظة: إرسال التقرير بصيغة PDF عبر WhatsApp — الدفع بعد استلام التقرير."
        ],
        fr: [
          "Bonjour, je souhaite commander un service sur GSM Yasser Server :",
          `Service : ${serviceName}`,
          query ? `Requête / IMEI / Modèle : ${query}` : "",
          modelName ? `Appareil : ${modelName}` : "",
          "Note : Rapport PDF envoyé via WhatsApp — Paiement après réception du rapport."
        ],
        en: [
          "Hello, I would like to request a service from GSM Yasser Server:",
          `Service: ${serviceName}`,
          query ? `Query / IMEI / Model: ${query}` : "",
          modelName ? `Device: ${modelName}` : "",
          "Note: PDF report delivered via WhatsApp — Pay after receiving the report."
        ]
      };

      const lines = (linesByLang[lang] || linesByLang.ar).filter(Boolean);
      return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    }

    const r = reportOrOptions && typeof reportOrOptions === "object" ? reportOrOptions : {};
    const lines = [
      "مرحباً GSM Yasser Server، أرغب بطلب تقرير PDF مفصل (ادفع بعد استلام التقرير):",
      `المرجع: ${r.ref || "GY-00000000"}`,
      `الخدمة: ${sanitizeText(serviceLabel, 80)}`,
      `الطراز: ${r.modelName || "موديل غير محدد"}`,
      `IMEI: ${r.imei || "—"}`
    ];
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function buildReport(rawImei, modelHint) {
    const rawStr = sanitizeText(rawImei, 80);
    const original = cleanDigits(rawStr, 30);
    const imei = original.slice(0, 15);

    const hasAnyDigits = original.length > 0;
    const formatValid = /^\d{15}$/.test(original);
    const luhnValid = formatValid && isValidLuhn(imei);

    const tac = imei.slice(0, 8);
    const serialTail = imei.slice(8, 14);
    const checkDigit = imei.slice(14, 15);

    const tacMatch = luhnValid ? findVerifiedTacMatch(tac, cachedModels) : null;

    const effectiveHint = sanitizeText(modelHint, 80) || (!hasAnyDigits ? rawStr : "");
    const hintMatch = !tacMatch && effectiveHint
      ? lookupModelByTacOrName("", effectiveHint, cachedModels)
      : null;

    const spec = tacMatch || hintMatch || null;
    const modelName = spec ? spec.model : "موديل غير محدد";
    const modelNumbers = spec ? normalizeModelNumbers(spec.model_number) : [];

    const ref =
      "GY-" +
      (tac || "00000000").slice(-4) +
      (serialTail || "000000").slice(-4);

    let lookupStatus = "not_found";
    if (!hasAnyDigits && hintMatch) {
      lookupStatus = "model_hint_only";
    } else if (!formatValid) {
      lookupStatus = "invalid_format";
    } else if (!luhnValid) {
      lookupStatus = "invalid_check_digit";
    } else if (tacMatch) {
      lookupStatus = "verified_tac_match";
    } else if (hintMatch) {
      lookupStatus = "model_hint_only";
    }

    const report = {
      ref,
      imei,
      tac,
      serialTail,
      checkDigit,

      imeiFormatValid: formatValid,
      luhnValid,

      lookupStatus,
      tacVerified: !!tacMatch,
      catalogLoaded,

      device: modelName,
      modelName,

      model
