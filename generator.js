(function (global) {
  "use strict";

  const CATALOG_URL = "./iphone_models.json";
  const CATALOG_TIMEOUT = 10000;

  // قائمة احتياطية مدمجة لضمان عمل الفحص الأساسي في حال تعذر تحميل iphone_models.json
  const FALLBACK_MODELS = [
    {
      model: "iPhone 16 Pro Max",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3296", "A3084", "A3295", "A3297"],
      release_year: 2024,
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.9 بوصة • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 16 Pro",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3293", "A3083", "A3292", "A3294"],
      release_year: 2024,
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.3 بوصة ProMotion • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 16",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A3287", "A3081", "A3286", "A3288"],
      release_year: 2024,
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة 6.1 بوصة • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 15 Pro Max",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      release_year: 2023,
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.7 بوصة 120Hz • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 15 Pro",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      release_year: 2023,
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.1 بوصة 120Hz • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 15",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      release_year: 2023,
      os: "iOS 17",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.1 بوصة Dynamic Island • منفذ USB-C. الفحص المجاني يعرض بيانات أولية؛ التقرير الكامل عبر واتساب يوضح حالة الحساب والقفل والضمان."
    },
    {
      model: "iPhone 14 Pro Max",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2894", "A2651", "A2893", "A2895"],
      release_year: 2022,
      os: "iOS 16",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.7 بوصة ProMotion. للفحص التفصيلي (حالة الحساب، الشبكة، الضمان) تواصل عبر واتساب واستلم التقرير بعد الدفع."
    },
    {
      model: "iPhone 14",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2882", "A2649", "A2881", "A2884"],
      release_year: 2022,
      os: "iOS 16",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 6.1 بوصة. للفحص التفصيلي (حالة الحساب، الشبكة، الضمان) تواصل عبر واتساب واستلم التقرير بعد الدفع."
    },
    {
      model: "iPhone 13",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2633", "A2482", "A2631", "A2634"],
      release_year: 2021,
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 6.1 بوصة. للفحص الدقيق قبل الشراء أو البيع اطلب التقرير الكامل عبر واتساب."
    },
    {
      model: "iPhone 12",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2404", "A2172", "A2403", "A2405"],
      release_year: 2020,
      os: "iOS 14",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة 6.1 بوصة OLED • دعم 5G. اطلب الفحص الكامل عبر واتساب للتحقق من الحالة بدقة."
    },
    {
      model: "iPhone 11",
      tac_verified: false,
      tac_prefixes: [],
      model_number: ["A2221", "A2111", "A2223"],
      release_year: 2019,
      os: "iOS 13",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة 6.1 بوصة Liquid Retina. اطلب التقرير الكامل عبر واتساب لمعرفة التفاصيل الدقيقة."
    }
  ];

  let cachedModels = FALLBACK_MODELS.slice();
  let catalogLoaded = false;

  function cleanDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function isValidLuhn(value) {
    const imei = cleanDigits(value);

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
      return value
        .map(x => String(x || "").trim().toUpperCase())
        .filter(Boolean);
    }

    if (typeof value === "string") {
      return value
        .split(/[\/,]/)
        .map(x => x.trim().toUpperCase())
        .filter(Boolean);
    }

    return [];
  }

  function formatModelNumbers(value) {
    const numbers = normalizeModelNumbers(value);
    return numbers.length ? numbers.join(" / ") : "—";
  }

  function normalizeCatalog(data) {
    const list = Array.isArray(data)
      ? data
      : data && Array.isArray(data.models)
        ? data.models
        : [];

    return list.filter(item =>
      item &&
      typeof item === "object" &&
      typeof item.model === "string" &&
      item.model.trim()
    );
  }

  function setModelsCatalog(models) {
    const list = normalizeCatalog(models);

    if (!list.length) return false;

    cachedModels = list;
    catalogLoaded = true;
    return true;
  }

  async function loadModelsFromJson(url) {
    const target = url || CATALOG_URL;
    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      CATALOG_TIMEOUT
    );

    try {
      const response = await fetch(target, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal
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
        error.message
      );

      return cachedModels;

    } finally {
      clearTimeout(timeout);
    }
  }

  function findVerifiedTacMatch(tac, catalog) {
    if (!/^\d{8}$/.test(tac)) return null;

    const list = Array.isArray(catalog)
      ? catalog
      : cachedModels;

    return list.find(item => {
      if (item.tac_verified !== true) return false;

      const prefixes = Array.isArray(item.tac_prefixes)
        ? item.tac_prefixes
        : [];

      return prefixes.some(prefix =>
        cleanDigits(prefix) === tac
      );
    }) || null;
  }

  function lookupModelByTacOrName(value, hint, catalog) {
    const list = Array.isArray(catalog)
      ? catalog
      : cachedModels;

    const digits = cleanDigits(value);
    const tac = digits.length >= 8
      ? digits.slice(0, 8)
      : digits;

    const tacMatch = findVerifiedTacMatch(tac, list);

    if (tacMatch) return tacMatch;

    const search = String(hint || "").trim().toLowerCase();

    if (!search || search === "iphone") return null;

    return list.find(item => {
      const numbers = normalizeModelNumbers(item.model_number);

      if (numbers.some(number =>
        number.toLowerCase() === search
      )) {
        return true;
      }

      const name = String(item.model || "").toLowerCase();

      return name === search;
    }) || null;
  }

  function buildReport(rawImei, modelHint) {
    const original = cleanDigits(rawImei);
    const imei = original.slice(0, 15);

    const formatValid = /^\d{15}$/.test(original);
    const luhnValid = formatValid && isValidLuhn(imei);

    const tac = imei.slice(0, 8);
    const serialTail = imei.slice(8, 14);
    const checkDigit = imei.slice(14, 15);

    // لا نستخدم TAC عند IMEI غير صالح
    const tacMatch = luhnValid
      ? findVerifiedTacMatch(tac, cachedModels)
      : null;

    // البحث برقم الموديل أو الاسم لا يثبت هوية الجهاز
    const hintMatch = !tacMatch && formatValid
      ? lookupModelByTacOrName("", modelHint, cachedModels)
      : null;

    const spec = tacMatch || hintMatch || null;

    const modelName = spec
      ? spec.model
      : "موديل غير محدد";

    const modelNumbers = spec
      ? normalizeModelNumbers(spec.model_number)
      : [];

    const ref = "GY-" +
      (tac || "00000000").slice(-4) +
      (serialTail || "000000").slice(-4);

    let lookupStatus = "not_found";

    if (!formatValid) {
      lookupStatus = "invalid_format";
    } else if (!luhnValid) {
      lookupStatus = "invalid_check_digit";
    } else if (tacMatch) {
      lookupStatus = "verified_tac_match";
    } else if (hintMatch) {
      lookupStatus = "model_hint_only";
    }

    return {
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

      modelNumber: formatModelNumbers(
        spec && spec.model_number
      ),

      modelNumbersList: modelNumbers,

      releaseYear: spec?.release_year || "—",
      operatingSystem: spec?.os || "—",
      processor: spec?.chip || "—",

      basicInfo: spec?.basic_info ||
        "لم يتم تحديد موديل الجهاز بشكل مؤكد. يمكن طلب فحص احترافي.",

      paidDeliveryNote:
        "إرسال تقرير PDF عبر واتساب بعد تأكيد الدفع",

      spec: spec || null,
      generatedAt: new Date().toISOString()
    };
  }

  // تحميل قاعدة البيانات عند تشغيل الملف
  const ready = loadModelsFromJson();

  global.GSMGenerator = {
    ready,
    isValidLuhn,
    normalizeModelNumbers,
    formatModelNumbers,
    setModelsCatalog,
    loadModelsFromJson,
    lookupModelByTacOrName,
    buildReport,

    getModelsCatalog() {
      return cachedModels.slice();
    },

    isCatalogLoaded() {
      return catalogLoaded;
    }
  };

})(window);
