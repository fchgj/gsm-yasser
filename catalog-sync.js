(function (global) {
  "use strict";

  const STORAGE_CUSTOM_KEYS = Object.freeze([
    "gsm_yasser_custom_models",
    "gsm_yasser_manual_models",
    "gsm_manual_models"
  ]);

  const FETCH_TIMEOUT_MS = 8000;

  const FALLBACK_BUILTIN_MODELS = [
    {
      model: "iPhone 17 Pro Max",
      model_number: ["A3257", "A3525", "A3526", "A3527"],
      tac_prefixes: [],
      release_year: "2025",
      os: "iOS 26 / أحدث إصدار متوافق",
      chip: "Apple A19 Pro",
      basic_info: "فئة Pro Max الرائدة • شاشة كبيرة عالية السلاسة • نظام كاميرات احترافي. هذا ملخص مبدئي؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 17 Pro",
      model_number: ["A3255", "A3256"],
      tac_prefixes: [],
      release_year: "2025",
      os: "iOS 26 / أحدث إصدار متوافق",
      chip: "Apple A19 Pro",
      basic_info: "فئة Pro • أداء عالٍ ومواصفات تصوير متقدمة. هذا ملخص مبدئي؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 17",
      model_number: ["A3258", "A3519", "A3520", "A3521"],
      tac_prefixes: [],
      release_year: "2025",
      os: "iOS 26 / أحدث إصدار متوافق",
      chip: "Apple A19",
      basic_info: "الجيل الأساسي • توازن بين الأداء والبطارية والوزن. هذا ملخص مبدئي؛ لطلب الفحص الشامل وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 16 Pro Max",
      model_number: ["A3084", "A3295", "A3296", "A3297"],
      tac_prefixes: ["35194680", "35742255", "35721315"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم • شاشة 6.9 بوصة ProMotion • منفذ USB-C • تقريب بصري 5x. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 16 Pro",
      model_number: ["A3083", "A3292", "A3293", "A3294"],
      tac_prefixes: ["35194580", "35742155", "35721315", "35721415", "35721515", "35841015"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم، شاشة 6.3 بوصة ProMotion، منفذ USB-C، كاميرا 48MP وعدسة Telephoto 5x",
      verified: true
    },
    {
      model: "iPhone 16 Plus",
      model_number: ["A3082", "A3289", "A3290", "A3291"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة 6.7 بوصة • بطارية كبيرة • منفذ USB-C. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 16",
      model_number: ["A3081", "A3286", "A3287", "A3288"],
      tac_prefixes: ["35194280", "35741955"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة OLED مقاس 6.1 بوصة • منفذ USB-C • زر Action وCamera Control. الفحص المجاني يوضح البيانات العامة فقط؛ التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 16e",
      model_number: ["A3212", "A3408", "A3409", "A3410"],
      tac_prefixes: [],
      release_year: "2025",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة 6.1 بوصة OLED • منفذ USB-C • مودم Apple C1. الفحص المجاني يوضح المواصفات المبدئية فقط؛ اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 15 Pro Max",
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      tac_prefixes: ["35483010", "35847220"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم • شاشة ProMotion 120Hz مقاس 6.7 بوصة • منفذ USB-C • تقريب بصري 5x. الفحص المجاني يوضح المواصفات المبدئية فقط؛ اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 15 Pro",
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      tac_prefixes: ["35482910", "35847120", "35483230", "35483330", "35483430"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم، منفذ USB-C، زر Action، شاشة ProMotion 120Hz مقاس 6.1 بوصة، سعات حتى 1TB",
      verified: true
    },
    {
      model: "iPhone 15 Plus",
      model_number: ["A2847", "A3093", "A3094", "A3096"],
      tac_prefixes: [],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة 6.7 بوصة Dynamic Island • منفذ USB-C. الفحص المجاني يوضح المواصفات المبدئية فقط؛ اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 15",
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      tac_prefixes: ["35271492", "35601841"],
      release_year: "2023",
      os: "iOS 17 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مع Dynamic Island مقاس 6.1 بوصة • منفذ USB-C • كاميرا 48MP.",
      verified: true
    },
    {
      model: "iPhone 14 Pro Max",
      model_number: ["A2651", "A2893", "A2894", "A2895", "A2896"],
      tac_prefixes: ["35903035", "35482910"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة ProMotion 120Hz مع Dynamic Island مقاس 6.7 بوصة • كاميرا 48MP. للفحص التفصيلي وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 14 Pro",
      model_number: ["A2650", "A2889", "A2890", "A2891", "A2892"],
      tac_prefixes: ["35902935", "35449431"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة ProMotion 120Hz مع Dynamic Island مقاس 6.1 بوصة • كاميرا 48MP. للفحص التفصيلي وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 14 Plus",
      model_number: ["A2632", "A2885", "A2886", "A2888"],
      tac_prefixes: [],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 6.7 بوصة • عمر بطارية طويل. للفحص التفصيلي وتقرير PDF تواصل عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 14",
      model_number: ["A2649", "A2881", "A2882", "A2883", "A2884"],
      tac_prefixes: ["35481554", "35758272"],
      release_year: "2022",
      os: "iOS 16 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • اكتشاف الحوادث • سعات 128GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 13 Pro Max",
      model_number: ["A2484", "A2641", "A2643", "A2644", "A2645"],
      tac_prefixes: ["35694328", "35968410"],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة ProMotion 120Hz مقاس 6.7 بوصة • ثلاث كاميرات مع LiDAR • سعات 128GB - 1TB.",
      verified: true
    },
    {
      model: "iPhone 13 Pro",
      model_number: ["A2483", "A2636", "A2638", "A2639", "A2640"],
      tac_prefixes: ["35694228", "35362162"],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة ProMotion 120Hz مقاس 6.1 بوصة • ثلاث كاميرات مع LiDAR • سعات 128GB - 1TB.",
      verified: true
    },
    {
      model: "iPhone 13",
      model_number: ["A2482", "A2631", "A2633", "A2634", "A2635"],
      tac_prefixes: ["35610857", "35189167", "35404764"],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • دعم 5G • سعات 128GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 13 mini",
      model_number: ["A2481", "A2626", "A2628", "A2629"],
      tac_prefixes: [],
      release_year: "2021",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 5.4 بوصة مدمجة. للفحص الدقيق قبل الشراء أو البيع اطلب التقرير الكامل PDF عبر واتساب (ادفع بعد استلام التقرير).",
      verified: true
    },
    {
      model: "iPhone 12 Pro Max",
      model_number: ["A2342", "A2410", "A2411", "A2412"],
      tac_prefixes: ["35671911", "35672011"],
      release_year: "2020",
      os: "iOS 14.1 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة 6.7 بوصة Super Retina XDR • ماسح LiDAR • دعم 5G • سعات 128GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 12 Pro",
      model_number: ["A2341", "A2406", "A2407", "A2408"],
      tac_prefixes: ["35668511", "35668611"],
      release_year: "2020",
      os: "iOS 14.1 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "هيكل فولاذي • ماسح LiDAR • شاشة 6.1 بوصة OLED • دعم 5G • سعات 128GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 12",
      model_number: ["A2172", "A2402", "A2403", "A2404", "A2405"],
      tac_prefixes: ["35304811", "35304911", "35668411"],
      release_year: "2020",
      os: "iOS 14.1 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة • دعم 5G وMagSafe • سعات 64GB - 256GB.",
      verified: true
    },
    {
      model: "iPhone 12 mini",
      model_number: ["A2176", "A2398", "A2399", "A2400"],
      tac_prefixes: [],
      release_year: "2020",
      os: "iOS 14 - iOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة 5.4 بوصة OLED • دعم 5G. اطلب الفحص الكامل عبر واتساب للتحقق من الحالة بدقة.",
      verified: true
    },
    {
      model: "iPhone 11 Pro Max",
      model_number: ["A2161", "A2218", "A2220"],
      tac_prefixes: ["35391510", "35391610"],
      release_year: "2019",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.5 بوصة • ثلاث كاميرات 12MP • سعات 64GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 11 Pro",
      model_number: ["A2160", "A2215", "A2217"],
      tac_prefixes: ["35383910", "35384010"],
      release_year: "2019",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 5.8 بوصة • ثلاث كاميرات 12MP • سعات 64GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone 11",
      model_number: ["A2111", "A2221", "A2223"],
      tac_prefixes: ["35291311", "35398810", "35656810"],
      release_year: "2019",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Liquid Retina مقاس 6.1 بوصة • كاميرا مزدوجة 12MP • سعات 64GB - 256GB.",
      verified: true
    },
    {
      model: "iPhone SE (3rd generation)",
      model_number: ["A2595", "A2782", "A2783", "A2784"],
      tac_prefixes: [],
      release_year: "2022",
      os: "iOS 15 - iOS 18",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة 4.7 بوصة • زر Touch ID • دعم 5G. اطلب الفحص الكامل عبر واتساب للتحقق من حالة الحساب والشبكة بدقة.",
      verified: true
    },
    {
      model: "iPhone SE (2nd generation)",
      model_number: ["A2275", "A2296", "A2298"],
      tac_prefixes: [],
      release_year: "2020",
      os: "iOS 13 - iOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة 4.7 بوصة • زر Touch ID. اطلب الفحص الكامل عبر واتساب للتحقق من الحالة الفعلية قبل الشراء أو البيع.",
      verified: true
    },
    {
      model: "iPhone XS Max",
      model_number: ["A1921", "A2101", "A2102", "A2104"],
      tac_prefixes: ["35727409", "35727509"],
      release_year: "2018",
      os: "iOS 12 - iOS 18",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 6.5 بوصة • كاميرا مزدوجة 12MP • سعات 64GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone XS",
      model_number: ["A1920", "A2097", "A2098", "A2100"],
      tac_prefixes: ["35726809", "35726909"],
      release_year: "2018",
      os: "iOS 12 - iOS 18",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 5.8 بوصة • كاميرا مزدوجة 12MP • سعات 64GB - 512GB.",
      verified: true
    },
    {
      model: "iPhone XR",
      model_number: ["A1984", "A2105", "A2106", "A2108"],
      tac_prefixes: ["35737009", "35737109", "35304810"],
      release_year: "2018",
      os: "iOS 12 - iOS 18",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Liquid Retina LCD مقاس 6.1 بوصة • كاميرا خلفية 12MP • سعات 64GB - 256GB.",
      verified: true
    },
    {
      model: "iPhone X",
      model_number: ["A1865", "A1901", "A1902"],
      tac_prefixes: ["35304509", "35304609", "35674108", "35673608", "35673708", "35673808"],
      release_year: "2017",
      os: "iOS 11.1.1 - iOS 16",
      chip: "Apple A11 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 5.8 بوصة، منفذ Lightning، Face ID، سعات 64GB و256GB",
      verified: true
    },
    {
      model: "iPad Pro 13-inch (M4) Wi-Fi + Cellular",
      model_number: ["A2926", "A3007"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iPadOS 17 - iPadOS 18",
      chip: "Apple M4",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة Ultra Retina XDR. اطلب الفحص الشامل عبر واتساب لمعرفة حالة القفل والضمان.",
      verified: true
    },
    {
      model: "iPad Pro 11-inch (M4) Wi-Fi + Cellular",
      model_number: ["A2837", "A3006"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iPadOS 17 - iPadOS 18",
      chip: "Apple M4",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة Ultra Retina XDR. اطلب الفحص الشامل عبر واتساب لمعرفة حالة القفل والضمان.",
      verified: true
    },
    {
      model: "iPad Air 13-inch (M2) Wi-Fi + Cellular",
      model_number: ["A2899", "A2900"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iPadOS 17 - iPadOS 18",
      chip: "Apple M2",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة Liquid Retina 13 بوصة. اطلب التقرير الكامل عبر واتساب قبل الشراء.",
      verified: true
    },
    {
      model: "iPad Air 11-inch (M2) Wi-Fi + Cellular",
      model_number: ["A2903", "A2904"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iPadOS 17 - iPadOS 18",
      chip: "Apple M2",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة Liquid Retina 11 بوصة. اطلب التقرير الكامل عبر واتساب قبل الشراء.",
      verified: true
    },
    {
      model: "iPad (10th generation) Wi-Fi + Cellular",
      model_number: ["A2757", "A2777"],
      tac_prefixes: [],
      release_year: "2022",
      os: "iPadOS 16 - iPadOS 18",
      chip: "Apple A14 Bionic",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة 10.9 بوصة • منفذ USB-C. اطلب الفحص التفصيلي عبر واتساب للتحقق من الحالة.",
      verified: true
    },
    {
      model: "iPad mini (A17 Pro) Wi-Fi + Cellular",
      model_number: ["A2995", "A2996"],
      tac_prefixes: [],
      release_year: "2024",
      os: "iPadOS 18",
      chip: "Apple A17 Pro",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة 8.3 بوصة. اطلب الفحص التفصيلي عبر واتساب للتحقق من الحالة.",
      verified: true
    },
    {
      model: "iPad (9th generation) Wi-Fi + Cellular",
      model_number: ["A2603", "A2604", "A2605"],
      tac_prefixes: [],
      release_year: "2021",
      os: "iPadOS 15 - iPadOS 18",
      chip: "Apple A13 Bionic",
      basic_info: "نسخة الشريحة الخلوية (تحتوي على IMEI) • شاشة 10.2 بوصة. اطلب الفحص التفصيلي عبر واتساب للتحقق من الحالة.",
      verified: true
    }
  ];

  let cachedCatalog = null;
  let activeSyncPromise = null;

  function sanitizeText(val, maxLen = 200) {
    return String(val || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function toArray(val, maxItems = 25, maxLen = 40) {
    if (Array.isArray(val)) {
      return val
        .slice(0, maxItems)
        .map((x) => sanitizeText(x, maxLen))
        .filter(Boolean);
    }
    const single = sanitizeText(val, maxLen);
    return single ? [single] : [];
  }

  function toDigitsArray(val, maxItems = 25) {
    return toArray(val, maxItems, 20)
      .map((x) => x.replace(/\D+/g, "").slice(0, 15))
      .filter(Boolean);
  }

  function normalizeModelEntry(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const modelName = sanitizeText(raw.model || raw.name || raw.device || "", 80);
    if (!modelName) return null;

    const modelNumbers = Array.from(new Set(toArray(raw.model_number || raw.modelNumber, 25, 30)));
    const tacPrefixes = Array.from(new Set(toDigitsArray(raw.tac_prefixes || raw.tac, 25)));

    return {
      model: modelName,
      model_number: modelNumbers,
      tac_prefixes: tacPrefixes,
      release_year: sanitizeText(raw.release_year || raw.releaseYear || "", 16),
      os: sanitizeText(raw.os || raw.operatingSystem || "", 40),
      chip: sanitizeText(raw.chip || raw.processor || "", 50),
      basic_info: sanitizeText(raw.basic_info || raw.basicInfo || "", 260),
      verified: raw.verified !== false
    };
  }

  function pickRicherText(currentVal, incomingVal) {
    const cur = sanitizeText(currentVal, 260);
    const inc = sanitizeText(incomingVal, 260);
    if (!inc) return cur;
    if (!cur) return inc;
    return inc.length > cur.length ? inc : cur;
  }

  function buildDedupeKey(item) {
    const cleanName = sanitizeText(item.model, 80).toLowerCase();
    const nums = [...(item.model_number || [])].map((n) => n.toLowerCase()).sort().join("|");
    const tacs = [...(item.tac_prefixes || [])].sort().join("|");
    return `${cleanName}::${nums}::${tacs}`;
  }

  function mergeModels(...lists) {
    const map = new Map();

    lists.forEach((list) => {
      if (!Array.isArray(list)) return;
      list.slice(0, 1000).forEach((raw) => {
        const entry = normalizeModelEntry(raw);
        if (!entry) return;

        const nameKey = entry.model.toLowerCase();
        let existingByName = null;
        for (const v of map.values()) {
          if (v.model.toLowerCase() === nameKey) {
            existingByName = v;
            break;
          }
        }

        if (existingByName) {
          existingByName.model_number = Array.from(
            new Set([...existingByName.model_number, ...entry.model_number])
          ).slice(0, 30);
          existingByName.tac_prefixes = Array.from(
            new Set([...existingByName.tac_prefixes, ...entry.tac_prefixes])
          ).slice(0, 30);
          existingByName.release_year = pickRicherText(existingByName.release_year, entry.release_year);
          existingByName.os = pickRicherText(existingByName.os, entry.os);
          existingByName.chip = pickRicherText(existingByName.chip, entry.chip);
          existingByName.basic_info = pickRicherText(existingByName.basic_info, entry.basic_info);
          existingByName.verified = existingByName.verified && entry.verified;
          return;
        }

        const fullKey = buildDedupeKey(entry);
        if (!map.has(fullKey)) {
          map.set(fullKey, entry);
        }
      });
    });

    return Array.from(map.values());
  }

  function getManualModelsFromStorage() {
    const collected = [];

    if (global.GSMManualModelTool && typeof global.GSMManualModelTool.loadCustomModels === "function") {
      try {
        const fromTool = global.GSMManualModelTool.loadCustomModels();
        if (Array.isArray(fromTool)) collected.push(...fromTool.slice(0, 500));
      } catch (_) {}
    }

    STORAGE_CUSTOM_KEYS.forEach((key) => {
      try {
        const raw = global.localStorage && global.localStorage.getItem(key);
        if (!raw || raw.length > 500000) return;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed)
          ? parsed
          : (parsed && Array.isArray(parsed.models) ? parsed.models : []);
        if (list.length) collected.push(...list.slice(0, 500));
      } catch (_) {}
    });

    return mergeModels(collected);
  }

  function sanitizeCatalogUrl(rawUrl) {
    const candidate = sanitizeText(rawUrl, 300) || "./iphone-models.json";
    if (candidate.startsWith("./") || candidate.startsWith("/")) {
      return candidate;
    }
    try {
      const parsed = new URL(candidate, global.location && global.location.href ? global.location.href : "https://localhost/");
      if (parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch (_) {}
    return "./iphone-models.json";
  }

  async function fetchJsonCatalog(jsonUrl) {
    const safeUrl = sanitizeCatalogUrl(jsonUrl);
    const sep = safeUrl.includes("?") ? "&" : "?";
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const res = await fetch(`${safeUrl}${sep}v=${Date.now()}`, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) return data.slice(0, 1000);
      if (data && Array.isArray(data.models)) return data.models.slice(0, 1000);
      return [];
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function syncUnifiedCatalog(options = {}) {
    const opts = options && typeof options === "object" ? options : {};
    const force = Boolean(opts.force);
    const jsonUrl = opts.jsonUrl || "./iphone-models.json";

    if (!force && Array.isArray(cachedCatalog) && cachedCatalog.length > 0) {
      return cachedCatalog;
    }
    if (!force && activeSyncPromise) {
      return activeSyncPromise;
    }

    const currentPromise = (async () => {
      try {
        let jsonModels = [];
        let toolModels = [];

        try {
          jsonModels = await fetchJsonCatalog(jsonUrl);
        } catch (_) {
          jsonModels = [];
        }

        if (global.GSMManualModelTool && typeof global.GSMManualModelTool.syncCatalog === "function") {
          try {
            const synced = await global.GSMManualModelTool.syncCatalog();
            if (Array.isArray(synced) && synced.length > 0) {
              toolModels = synced.slice(0, 1000);
            }
          } catch (_) {}
        }

        const manualModels = getManualModelsFromStorage();
        const baseSource = jsonModels.length > 0
          ? jsonModels
          : (toolModels.length > 0 ? toolModels : FALLBACK_BUILTIN_MODELS);

        const merged = mergeModels(baseSource, toolModels, manualModels);
        cachedCatalog = merged;
        return merged;
      } finally {
        if (activeSyncPromise === currentPromise) {
          activeSyncPromise = null;
        }
      }
    })();

    activeSyncPromise = currentPromise;
    return currentPromise;
  }

  function findModelInCatalog(catalog, { imei = "", tac = "", query = "" } = {}) {
    const list = Array.isArray(catalog) && catalog.length > 0 ? catalog : FALLBACK_BUILTIN_MODELS;
    const cleanImei = sanitizeText(imei, 25).replace(/\D+/g, "").slice(0, 15);
    const cleanTac = sanitizeText(tac || cleanImei.slice(0, 8), 15).replace(/\D+/g, "").slice(0, 10);
    const q = sanitizeText(query, 80).toLowerCase();

    if (cleanTac) {
      const exactOrPrefixTac = list.find((item) =>
        item && Array.isArray(item.tac_prefixes) && item.tac_prefixes.some((prefix) => {
          const p = sanitizeText(prefix, 20).replace(/\D+/g, "");
          if (!p) return false;
          if (cleanTac === p || cleanTac.startsWith(p)) return true;
          return cleanTac.length >= 6 && p.startsWith(cleanTac);
        })
      );
      if (exactOrPrefixTac) return exactOrPrefixTac;
    }

    if (q && q !== "iphone") {
      // 1. مطابقة تامة لرقم الطراز (مثل A2848)
      const exactNum = list.find((item) =>
        item && Array.isArray(item.model_number) && item.model_number.some(
          (n) => sanitizeText(n, 30).toLowerCase() === q
        )
      );
      if (exactNum) return exactNum;

      // 2. مطابقة تامة لاسم الطراز (مثل iPhone 16)
      const exactName = list.find((item) =>
        item && sanitizeText(item.model, 80).toLowerCase() === q
      );
      if (exactName) return exactName;

      // 3. احتواء الاسم
      const byNameIncludes = list.find((item) => {
        if (!item) return false;
        const name = sanitizeText(item.model, 80).toLowerCase();
        return Boolean(name && (name.includes(q) || (q.length >= 4 && q.includes(name))));
      });
      if (byNameIncludes) return byNameIncludes;

      // 4. احتواء رقم الطراز
      const byModelNumIncludes = list.find((item) =>
        item && Array.isArray(item.model_number) && item.model_number.some(
          (n) => sanitizeText(n, 30).toLowerCase().includes(q)
        )
      );
      if (byModelNumIncludes) return byModelNumIncludes;
    }

    return null;
  }

  function clearCache() {
    cachedCatalog = null;
    activeSyncPromise = null;
  }

  if (global && typeof global === "object") {
    global.GSMCatalogSync = {
      syncUnifiedCatalog,
      mergeModels,
      findModelInCatalog,
      getManualModelsFromStorage,
      getCachedCatalog: () => cachedCatalog || [],
      clearCache
    };
  }
})(typeof window !== "undefined" ? window : this);
