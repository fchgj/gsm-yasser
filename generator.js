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
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u002E\u2066-\u2069]/g, "")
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
      tac_prefixes: ["35903035"],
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
      chip: "Apple
