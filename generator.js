
(function (global) {
  "use strict";

  const CATALOG_URL = "./iphone_models.json";
  const CATALOG_TIMEOUT = 10000;

  // احتفظ بقائمة FALLBACK_MODELS الحالية كاملة هنا
  const FALLBACK_MODELS = [];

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
