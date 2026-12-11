/* ==========================================================================
   GSM Yasser Server — generator.js (الجزء 1/2)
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
      if (global.localStorage) global.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function sanitizeText(value, maxLen = 260) {
    return String(value ?? "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function cleanDigits(value, maxLen = 30) {
    const ar = "٠١٢٣٤٥٦٧٨٩";
    const fa = "۰۱۲۳۴۵۶۷۸۹";
    return sanitizeText(value, maxLen)
      .replace(/[٠-٩]/g, (d) => String(ar.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(fa.indexOf(d)))
      .replace(/\D+/g, "");
  }

  const FALLBACK_MODELS = [
    {
      model: "iPhone 16 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35194680", "35742255"],
      model_number: ["A3296", "A3084", "A3295", "A3297"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.9 بوصة ProMotion • USB-C • تقريب 5x. الفحص المجاني مختصر؛ التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 16 Pro",
      tac_verified: true,
      tac_prefixes: ["35194580", "35742155"],
      model_number: ["A3293", "A3083", "A3292", "A3294"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.3 بوصة ProMotion • USB-C • كاميرا 48MP. الفحص المجاني مختصر؛ التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 16",
      tac_verified: true,
      tac_prefixes: ["35194280", "35741955"],
      model_number: ["A3287", "A3081", "A3286", "A3288"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة OLED 6.1 بوصة • USB-C • زر Action. الفحص المجاني مختصر؛ التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 15 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35483010", "35847220"],
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.7 بوصة 120Hz • USB-C. الفحص المجاني مختصر؛ التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 15 Pro",
      tac_verified: true,
      tac_prefixes: ["35482910", "35847120"],
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.1 بوصة 120Hz • USB-C. الفحص المجاني مختصر؛ التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 15",
      tac_verified: true,
      tac_prefixes: ["35271492", "35601841"],
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة OLED 6.1 بوصة Dynamic Island • USB-C • كاميرا 48MP."
    },
    {
      model: "iPhone 14 Pro Max",
      tac_verified: true,
      tac_prefixes: ["35903035"],
      model_number: ["A2894", "A2651", "A2893", "A2895"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.7 بوصة ProMotion • كاميرا 48MP. التقرير PDF عبر واتساب (الدفع بعد الاستلام)."
    },
    {
      model: "iPhone 14",
      tac_verified: true,
      tac_prefixes: ["35481554", "35758272"],
      model_number: ["A2882", "A2649", "A2881", "A2884"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة OLED 6.1 بوصة • سعات 128GB - 512GB."
    },
    {
      model: "iPhone 13",
      tac_verified: true,
      tac_prefixes: ["35610857", "35189167", "35404764"],
      model_number: ["A2633", "A2482", "A2631", "A2634"],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة OLED 6.1 بوصة • 5G • سعات 128GB - 512GB."
    },
    {
      model: "iPhone 12",
      tac_verified: true,
      tac_prefixes: ["35304811", "35304911", "35668411"],
      model_number: ["A2404", "A2172", "A2403", "A2405"],
      release_year: "2020",
      os: "iOS 14.1 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة OLED 6.1 بوصة • 5G وMagSafe • سعات 64GB - 256GB."
    },
    {
      model: "iPhone 11",
      tac_verified: true,
      tac_prefixes: ["35291311", "35398810", "35656810"],
      model_number: ["A2221", "A2111", "A2223"],
      release_year: "2019",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Liquid Retina 6.1 بوصة • كاميرا مزدوجة 12MP • سعات 64GB - 256GB."
    }
  ];

  const FALLBACK_MODELS_DATA = { version: "1.1.0", models: FALLBACK_MODELS };
  let cachedModels = FALLBACK_MODELS.slice();
  let catalogLoaded = false;
  let modelsCache = null;
  let tacIndexMap = null;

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

  function generateSampleImeiFromTac(tac = "35482910") {
    const cleanTac = cleanDigits(tac, 10).slice(0, 8).padEnd(8, "0");
    let body14 = cleanTac;
    while (body14.length < 14) body14 += Math.floor(Math.random() * 10);
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      let num = Number(body14.charAt(13 - i));
      if (i % 2 === 0) {
        num *= 2;
        if (num > 9) num -= 9;
      }
      sum += num;
    }
    return body14 + String((10 - (sum % 10)) % 10);
  }

  function normalizeModelNumbers(value) {
    const arr = Array.isArray(value)
      ? value
      : typeof value === "string"
        ? sanitizeText(value, 120).split(/[\/,|]+/)
        : [];
    return Array.from(
      new Set(arr.slice(0, 25).map((x) => sanitizeText(x, 30).toUpperCase()).filter(Boolean))
    );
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
      ? Array.from(new Set(item.tac_prefixes.slice(0, 25).map((p) => cleanDigits(p, 15)).filter(Boolean)))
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
    const list = Array.isArray(data) ? data : data && Array.isArray(data.models) ? data.models : [];
    return list.slice(0, 1000).map(sanitizeModelItem).filter(Boolean);
  }

  function buildTacIndex(modelsList, requireVerified = false) {
    const map = new Map();
    if (!Array.isArray(modelsList)) return map;
    for (const item of modelsList) {
      if (!item || typeof item !== "object") continue;
      if (requireVerified && item.tac_verified !== true) continue;
      if (!Array.isArray(item.tac_prefixes)) continue;
      for (const prefix of item.tac_prefixes) {
        const cleanPrefix = cleanDigits(prefix, 15);
        if (/^\d{6,8}$/.test(cleanPrefix) && !map.has(cleanPrefix)) {
          map.set(cleanPrefix, item);
        }
      }
    }
    return map;
  }

  function sanitizeCatalogUrl(rawUrl) {
    const candidate = sanitizeText(rawUrl, 300) || CATALOG_URL;
    if (candidate.startsWith("./") || candidate.startsWith("/")) return candidate;
    try {
      const base = global.location && global.location.href ? global.location.href : "https://localhost/";
      const parsed = new URL(candidate, base);
      if (parsed.protocol === "https:") return parsed.toString();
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
        new CustomEvent("gsm:catalog-updated", { detail: { count: models.length, loaded: Boolean(loadedFlag) } })
      );
    }
  }

  function setModelsCatalog(models) {
    const list = normalizeCatalog(models);
    if (!list.length) return false;
    cachedModels = list;
    modelsCache = { version: FALLBACK_MODELS_DATA.version, models: cachedModels };
    tacIndexMap = buildTacIndex(cachedModels, false);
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
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      const models = normalizeCatalog(data);
      if (!models.length) throw new Error("ملف JSON فارغ أو غير صالح");
      cachedModels = models;
      modelsCache = {
        version: (data && typeof data === "object" && sanitizeText(data.version, 20)) || FALLBACK_MODELS_DATA.version,
        models: cachedModels
      };
      tacIndexMap = buildTacIndex(cachedModels, false);
      catalogLoaded = true;
      syncSharedCatalog(cachedModels, true);
      return cachedModels;
    } catch (error) {
      console.warn("GSM YASSER: تعذر تحميل iphone_models.json، سيتم الاعتماد على القائمة المحلية:", error && error.message ? error.message : String(error));
      if (!catalogLoaded) cachedModels = FALLBACK_MODELS.slice();
      modelsCache = { version: FALLBACK_MODELS_DATA.version, models: cachedModels };
      tacIndexMap = buildTacIndex(cachedModels, false);
      syncSharedCatalog(cachedModels, catalogLoaded);
      return cachedModels;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }async function loadModelsCatalog(url = CATALOG_URL) {
    if (modelsCache && tacIndexMap) return { catalog: modelsCache, tacIndex: tacIndexMap };
    const models = await loadModelsFromJson(url);
    if (!modelsCache) modelsCache = { version: FALLBACK_MODELS_DATA.version, models };
    if (!tacIndexMap) tacIndexMap = buildTacIndex(models, false);
    return { catalog: modelsCache, tacIndex: tacIndexMap };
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

  async function lookupModelByImei(imei) {
    const digits = cleanDigits(imei, 20);
    const tac8 = digits.slice(0, 8);
    const tac6 = digits.slice(0, 6);
    const { tacIndex } = await loadModelsCatalog(CATALOG_URL);
    const matched = (tac8 && tacIndex.get(tac8)) || (tac6 && tacIndex.get(tac6)) || null;
    if (!matched) {
      return {
        found: false,
        tac: tac8,
        modelName: "غير مسجل في القائمة المحلية",
        chip: "",
        os: "",
        releaseYear: "",
        basicInfo: "بادئة TAC غير مسجلة في القائمة المحلية؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (الدفع بعد الاستلام)."
      };
    }
    return {
      found: true,
      tac: tac8,
      modelName: matched.model,
      modelNumbers: Array.isArray(matched.model_number) ? matched.model_number : [],
      tacVerified: Boolean(matched.tac_verified),
      chip: matched.chip || "",
      os: matched.os || "",
      releaseYear: matched.release_year || "",
      basicInfo: matched.basic_info || ""
    };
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
        basicInfo: "بادئة TAC غير مسجلة في القائمة المحلية؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (الدفع بعد الاستلام)."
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
    if (
      reportOrOptions &&
      typeof reportOrOptions === "object" &&
      !reportOrOptions.ref &&
      (reportOrOptions.service || reportOrOptions.query || reportOrOptions.modelName || reportOrOptions.lang)
    ) {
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
      return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent((linesByLang[lang] || linesByLang.ar).filter(Boolean).join("\n"))}`;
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
    const hintMatch = !tacMatch && effectiveHint ? lookupModelByTacOrName("", effectiveHint, cachedModels) : null;
    const spec = tacMatch || hintMatch || null;
    const modelName = spec ? spec.model : "موديل غير محدد";
    const modelNumbers = spec ? normalizeModelNumbers(spec.model_number) : [];
    const ref = "GY-" + (tac || "00000000").slice(-4) + (serialTail || "000000").slice(-4);

    let lookupStatus = "not_found";
    if (!hasAnyDigits && hintMatch) lookupStatus = "model_hint_only";
    else if (!formatValid) lookupStatus = "invalid_format";
    else if (!luhnValid) lookupStatus = "invalid_check_digit";
    else if (tacMatch) lookupStatus = "verified_tac_match";
    else if (hintMatch) lookupStatus = "model_hint_only";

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
      modelNumber: formatModelNumbers(spec && spec.model_number),
      modelNumbersList: modelNumbers,
      releaseYear: spec && spec.release_year ? spec.release_year : "—",
      operatingSystem: spec && spec.os ? spec.os : "—",
      processor: spec && spec.chip ? spec.chip : "—",
      basicInfo: (spec && spec.basic_info) || "لم يتم تحديد موديل الجهاز بشكل مؤكد. يمكن طلب فحص تفصيلي عبر واتساب واستلام تقرير PDF ثم الدفع.",
      paidDeliveryNote: "إرسال تقرير PDF عبر واتساب — ادفع بعد استلام التقرير",
      spec: spec || null,
      generatedAt: new Date().toISOString()
    };

    report.whatsappUrl = buildWhatsAppOrderUrl(report);
    if (global.GSMServer && global.GSMServer.state) {
      global.GSMServer.state.lastResult = report;
      if (imei) {
        global.GSMServer.state.lastImei = imei;
        safeSetStorage(STORAGE_KEYS.lastImei, imei);
      }
    }
    return report;
  }

  const GSMServer = (global.GSMServer = global.GSMServer || {});
  GSMServer.config = Object.assign({}, GSMServer.config || {}, {
    catalogUrl: CATALOG_URL,
    whatsappNumber: WHATSAPP_NUMBER,
    whatsappDisplay: WHATSAPP_DISPLAY,
    storageKeys: STORAGE_KEYS
  });
  GSMServer.state = Object.assign(
    {
      lang: safeGetStorage(STORAGE_KEYS.lang, "ar"),
      theme: safeGetStorage(STORAGE_KEYS.theme, "dark"),
      lastImei: safeGetStorage(STORAGE_KEYS.lastImei, ""),
      turnstileToken: "",
      catalog: cachedModels.slice(),
      catalogLoaded: false,
      lastResult: null
    },
    GSMServer.state || {}
  );
  GSMServer.events = GSMServer.events || new EventTarget();
  GSMServer.services = GSMServer.services || {};

  const apiObj = {
    isValidLuhn,
    normalizeModelNumbers,
    formatModelNumbers,
    generateSampleImeiFromTac,
    setModelsCatalog,
    loadModelsFromJson,
    loadModelsCatalog,
    lookupModelByTacOrName,
    lookupModelByImei,
    getModelDetailsByImei,
    buildWhatsAppOrderUrl,
    buildReport,
    getModelsCatalog() {
      return cachedModels.slice();
    },
    isCatalogLoaded() {
      return catalogLoaded;
    }
  };

  GSMServer.services.generator = apiObj;
  const ready = loadModelsFromJson();
  apiObj.ready = ready;
  if (global && typeof global === "object") global.GSMGenerator = apiObj;

  GSMServer.events.dispatchEvent(
    new CustomEvent("gsm:generator-ready", { detail: { ready: true, mainFile: "generator.js" } })
  );
})(typeof window !== "undefined" ? window : this);
