(function (global) {
  "use strict";

  const CATALOG_URL = "./iphone_models.json";
  const CATALOG_TIMEOUT = 10000;
  const WHATSAPP_NUMBER = "213657241710";

  function sanitizeText(value, maxLen = 260) {
    return String(value || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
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
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3296", "A3084", "A3295", "A3297"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.9 بوصة • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 16 Pro",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3293", "A3083", "A3292", "A3294"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.3 بوصة ProMotion • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 16",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3287", "A3081", "A3286", "A3288"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة 6.1 بوصة • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 15 Pro Max",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.7 بوصة 120Hz • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 15 Pro",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.1 بوصة 120Hz • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 15",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.1 بوصة Dynamic Island • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح التفاصيل المتقدمة."
    },
    {
      model: "iPhone 14 Pro Max",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2894", "A2651", "A2893", "A2895"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.7 بوصة ProMotion. للفحص التفصيلي تواصل عبر واتساب واستلم التقرير PDF ثم ادفع."
    },
    {
      model: "iPhone 14",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2882", "A2649", "A2881", "A2884"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 6.1 بوصة. للفحص التفصيلي تواصل عبر واتساب واستلم التقرير PDF ثم ادفع."
    },
    {
      model: "iPhone 13",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2633", "A2482", "A2631", "A2634"],
      release_year: "2021",
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 6.1 بوصة. للفحص الدقيق قبل الشراء أو البيع اطلب التقرير الكامل عبر واتساب."
    },
    {
      model: "iPhone 12",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2404", "A2172", "A2403", "A2405"],
      release_year: "2020",
      os: "iOS 14",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة 6.1 بوصة OLED • دعم 5G. اطلب الفحص الكامل عبر واتساب للتحقق من الحالة بدقة."
    },
    {
      model: "iPhone 11",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2221", "A2111", "A2223"],
      release_year: "2019",
      os: "iOS 13",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة 6.1 بوصة Liquid Retina. اطلب التقرير الكامل عبر واتساب لمعرفة التفاصيل الدقيقة."
    }
  ];

  let cachedModels = FALLBACK_MODELS.slice();
  let catalogLoaded = false;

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

  function setModelsCatalog(models) {
    const list = normalizeCatalog(models);
    if (!list.length) return false;

    cachedModels = list;
    catalogLoaded = true;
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
      return cachedModels;
    } catch (error) {
      console.warn(
        "GSM YASSER: تعذر تحميل iphone_models.json:",
        error && error.message ? error.message : String(error)
      );
      if (!catalogLoaded) {
        cachedModels = FALLBACK_MODELS.slice();
      }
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

  function buildWhatsAppOrderUrl(report, serviceLabel = "GSX + Sold By + Repairs (PDF)") {
    const r = report && typeof report === "object" ? report : {};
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

      modelNumber: formatModelNumbers(spec && spec.model_number),
      modelNumbersList: modelNumbers,

      releaseYear: spec && spec.release_year ? spec.release_year : "—",
      operatingSystem: spec && spec.os ? spec.os : "—",
      processor: spec && spec.chip ? spec.chip : "—",

      basicInfo:
        (spec && spec.basic_info) ||
        "لم يتم تحديد موديل الجهاز بشكل مؤكد. يمكن طلب فحص تفصيلي عبر واتساب واستلام تقرير PDF ثم الدفع.",

      paidDeliveryNote: "إرسال تقرير PDF عبر واتساب — ادفع بعد استلام التقرير",

      spec: spec || null,
      generatedAt: new Date().toISOString()
    };

    report.whatsappUrl = buildWhatsAppOrderUrl(report);
    return report;
  }

  // تحميل قاعدة البيانات عند تشغيل الملف
  const ready = loadModelsFromJson();

  if (global && typeof global === "object") {
    global.GSMGenerator = {
      ready,
      isValidLuhn,
      normalizeModelNumbers,
      formatModelNumbers,
      setModelsCatalog,
      loadModelsFromJson,
      lookupModelByTacOrName,
      buildWhatsAppOrderUrl,
      buildReport,

      getModelsCatalog() {
        return cachedModels.slice();
      },

      isCatalogLoaded() {
        return catalogLoaded;
      }
    };
  }
})(typeof window !== "undefined" ? window : this);
