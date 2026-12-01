(function (global) {
  "use strict";

  const FALLBACK_MODELS = [
    {
      model: "iPhone X",
      model_number: ["A1865", "A1901", "A1902"],
      tac_prefixes: ["35673608", "35673708", "35673808"],
      release_year: "2017",
      os: "iOS 11.1.1",
      chip: "Apple A11 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 5.8 بوصة، منفذ Lightning، Face ID، سعات 64GB و256GB"
    },
    {
      model: "iPhone XR",
      model_number: ["A1984", "A2105", "A2106", "A2108"],
      tac_prefixes: ["35299509", "35299609", "35299709"],
      release_year: "2018",
      os: "iOS 12",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Liquid Retina مقاس 6.1 بوصة، منفذ Lightning، كاميرا خلفية 12MP، سعات 64GB - 256GB"
    },
    {
      model: "iPhone XS",
      model_number: ["A1920", "A2097", "A2098", "A2100"],
      tac_prefixes: ["35723309", "35723409", "35723509"],
      release_year: "2018",
      os: "iOS 12",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 5.8 بوصة، منفذ Lightning، كاميرا خلفية مزدوجة 12MP"
    },
    {
      model: "iPhone XS Max",
      model_number: ["A1921", "A2101", "A2102", "A2104"],
      tac_prefixes: ["35723609", "35723709", "35723809"],
      release_year: "2018",
      os: "iOS 12",
      chip: "Apple A12 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 6.5 بوصة، منفذ Lightning، سعات 64GB - 512GB"
    },
    {
      model: "iPhone 11",
      model_number: ["A2111", "A2221", "A2223"],
      tac_prefixes: ["35391510", "35391610", "35391710"],
      release_year: "2019",
      os: "iOS 13",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Liquid Retina مقاس 6.1 بوصة، منفذ Lightning، كاميرا مزدوجة 12MP، سعات 64GB - 256GB"
    },
    {
      model: "iPhone 11 Pro",
      model_number: ["A2160", "A2215", "A2217"],
      tac_prefixes: ["35391810", "35391910", "35392010"],
      release_year: "2019",
      os: "iOS 13",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 5.8 بوصة، ثلاث كاميرات 12MP، منفذ Lightning"
    },
    {
      model: "iPhone 11 Pro Max",
      model_number: ["A2161", "A2218", "A2220"],
      tac_prefixes: ["35392110", "35392210", "35392310"],
      release_year: "2019",
      os: "iOS 13",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.5 بوصة، ثلاث كاميرات 12MP، سعات 64GB - 512GB"
    },
    {
      model: "iPhone SE (2nd generation)",
      model_number: ["A2275", "A2296", "A2298"],
      tac_prefixes: ["35649011", "35649111"],
      release_year: "2020",
      os: "iOS 13.4",
      chip: "Apple A13 Bionic",
      basic_info: "شاشة Retina HD مقاس 4.7 بوصة مع Touch ID، منفذ Lightning، معالج A13 Bionic"
    },
    {
      model: "iPhone 12 mini",
      model_number: ["A2176", "A2398", "A2399", "A2400"],
      tac_prefixes: ["35304511", "35304611", "35304711"],
      release_year: "2020",
      os: "iOS 14.1",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 5.4 بوصة، دعم 5G وMagSafe، منفذ Lightning"
    },
    {
      model: "iPhone 12",
      model_number: ["A2172", "A2402", "A2403", "A2404"],
      tac_prefixes: ["35304811", "35304911", "35305011"],
      release_year: "2020",
      os: "iOS 14.1",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة، دعم 5G وMagSafe، منفذ Lightning"
    },
    {
      model: "iPhone 12 Pro",
      model_number: ["A2341", "A2406", "A2407", "A2408"],
      tac_prefixes: ["35305111", "35305211", "35305311"],
      release_year: "2020",
      os: "iOS 14.1",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة، مستشعر LiDAR، دعم 5G، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 12 Pro Max",
      model_number: ["A2342", "A2410", "A2411", "A2412"],
      tac_prefixes: ["35305411", "35305511", "35305611"],
      release_year: "2020",
      os: "iOS 14.1",
      chip: "Apple A14 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.7 بوصة، مستشعر LiDAR، دعم 5G، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 13 mini",
      model_number: ["A2481", "A2626", "A2628", "A2629", "A2630"],
      tac_prefixes: ["35688011", "35688111", "35688211"],
      release_year: "2021",
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 5.4 بوصة، دعم 5G، منفذ Lightning، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 13",
      model_number: ["A2482", "A2631", "A2633", "A2634", "A2635"],
      tac_prefixes: ["35688311", "35688411", "35688511"],
      release_year: "2021",
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة، دعم 5G، منفذ Lightning، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 13 Pro",
      model_number: ["A2483", "A2636", "A2638", "A2639", "A2640"],
      tac_prefixes: ["35688611", "35688711", "35688811"],
      release_year: "2021",
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة ProMotion 120Hz مقاس 6.1 بوصة، كاميرات Pro مع LiDAR، سعات حتى 1TB"
    },
    {
      model: "iPhone 13 Pro Max",
      model_number: ["A2484", "A2641", "A2643", "A2644", "A2645"],
      tac_prefixes: ["35688911", "35689011", "35689111", "35912011"],
      release_year: "2021",
      os: "iOS 15",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة ProMotion 120Hz مقاس 6.7 بوصة، بطارية كبيرة، كاميرات Pro، سعات حتى 1TB"
    },
    {
      model: "iPhone SE (3rd generation)",
      model_number: ["A2595", "A2782", "A2783", "A2784", "A2785"],
      tac_prefixes: ["35944512", "35944612", "35944712"],
      release_year: "2022",
      os: "iOS 15.4",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Retina HD مقاس 4.7 بوصة مع Touch ID، دعم 5G، معالج A15 Bionic"
    },
    {
      model: "iPhone 14",
      model_number: ["A2649", "A2881", "A2882", "A2883", "A2884"],
      tac_prefixes: ["35944912", "35945012", "35945112"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة، منفذ Lightning، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 14 Plus",
      model_number: ["A2632", "A2885", "A2886", "A2887", "A2888"],
      tac_prefixes: ["35945212", "35945312", "35945412"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A15 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.7 بوصة، منفذ Lightning، سعات 128GB - 512GB"
    },
    {
      model: "iPhone 14 Pro",
      model_number: ["A2650", "A2889", "A2890", "A2891", "A2892"],
      tac_prefixes: ["35526494", "35526594", "35526694"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة ProMotion 120Hz مع Dynamic Island مقاس 6.1 بوصة، كاميرا 48MP، منفذ Lightning"
    },
    {
      model: "iPhone 14 Pro Max",
      model_number: ["A2651", "A2893", "A2894", "A2895", "A2896"],
      tac_prefixes: ["35526794", "35526894", "35526994"],
      release_year: "2022",
      os: "iOS 16",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة ProMotion 120Hz مع Dynamic Island مقاس 6.7 بوصة، كاميرا 48MP، سعات حتى 1TB"
    },
    {
      model: "iPhone 15",
      model_number: ["A2846", "A3089", "A3090", "A3092"],
      tac_prefixes: ["35482930", "35483030", "35483130"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مع Dynamic Island مقاس 6.1 بوصة، منفذ USB-C، كاميرا 48MP"
    },
    {
      model: "iPhone 15 Plus",
      model_number: ["A2847", "A3093", "A3094", "A3096"],
      tac_prefixes: ["35483530", "35483630", "35483730"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A16 Bionic",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.7 بوصة، منفذ USB-C، كاميرا 48MP"
    },
    {
      model: "iPhone 15 Pro",
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      tac_prefixes: ["35483230", "35483330", "35483430"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم، منفذ USB-C، زر Action، شاشة ProMotion 120Hz مقاس 6.1 بوصة، سعات حتى 1TB"
    },
    {
      model: "iPhone 15 Pro Max",
      model_number: ["A2849", "A3105", "A3106", "A3108"],
      tac_prefixes: ["35483830", "35483930", "35484030", "35691030"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم، منفذ USB-C، زر Action، تقريب بصري 5x، شاشة 6.7 بوصة، سعات حتى 1TB"
    },
    {
      model: "iPhone 16",
      model_number: ["A3081", "A3286", "A3287", "A3288"],
      tac_prefixes: ["35721015", "35721115", "35721215"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة OLED مقاس 6.1 بوصة، منفذ USB-C، زر Action وCamera Control، كاميرا رئيسية 48MP"
    },
    {
      model: "iPhone 16 Plus",
      model_number: ["A3082", "A3289", "A3290", "A3291"],
      tac_prefixes: ["35721615", "35721715", "35721815"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18",
      basic_info: "شاشة OLED مقاس 6.7 بوصة، منفذ USB-C، زر Action وCamera Control، كاميرا رئيسية 48MP"
    },
    {
      model: "iPhone 16 Pro",
      model_number: ["A3083", "A3292", "A3293", "A3294"],
      tac_prefixes: ["35721315", "35721415", "35721515", "35841015"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم، شاشة 6.3 بوصة ProMotion، منفذ USB-C، كاميرا 48MP وعدسة Telephoto 5x"
    },
    {
      model: "iPhone 16 Pro Max",
      model_number: ["A3084", "A3295", "A3296", "A3297"],
      tac_prefixes: ["35721915", "35722015", "35722115", "35841115"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم، شاشة 6.9 بوصة ProMotion، منفذ USB-C، كاميرا 48MP وتقريب بصري 5x"
    },
    {
      model: "iPhone 16e",
      model_number: ["A3212", "A3408", "A3409", "A3410"],
      tac_prefixes: ["35722215", "35722315"],
      release_year: "2025",
      os: "iOS 18.3",
      chip: "Apple A18",
      basic_info: "شاشة Super Retina XDR OLED مقاس 6.1 بوصة، منفذ USB-C، كاميرا 48MP، دعم Apple Intelligence"
    }
  ];

  let cachedModels = FALLBACK_MODELS.slice();

  function cleanDigits(val) {
    return String(val || "").replace(/\D/g, "");
  }

  function isValidLuhn(imei) {
    const d = cleanDigits(imei);
    if (!/^\d{15}$/.test(d)) return false;
    let sum = 0;
    for (let i = 0; i < d.length; i++) {
      let n = parseInt(d[i], 10);
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    return sum % 10 === 0;
  }

  function normalizeModelNumbers(modelNumber) {
    if (Array.isArray(modelNumber)) {
      return modelNumber.map((x) => String(x || "").trim()).filter(Boolean);
    }
    if (typeof modelNumber === "string" && modelNumber.trim()) {
      return modelNumber.split("/").map((x) => x.trim()).filter(Boolean);
    }
    return [];
  }

  function formatModelNumbers(modelNumber) {
    const list = normalizeModelNumbers(modelNumber);
    return list.length ? list.join(" / ") : "—";
  }

  function setModelsCatalog(models) {
    if (Array.isArray(models) && models.length > 0) {
      cachedModels = models;
    }
  }

  async function loadModelsFromJson(url) {
    const targetUrl = url || `./iphone-models.json?v=${Date.now()}`;
    try {
      const res = await fetch(targetUrl, { cache: "no-store" });
      if (!res.ok) return cachedModels;
      const data = await res.json();
      const list = Array.isArray(data) ? data : (Array.isArray(data && data.models) ? data.models : []);
      if (list.length > 0) {
        cachedModels = list;
      }
    } catch (_) {}
    return cachedModels;
  }

  function lookupModelByTacOrName(imeiOrTac, modelHint, catalog) {
    const list = Array.isArray(catalog) && catalog.length > 0 ? catalog : cachedModels;
    const digits = cleanDigits(imeiOrTac);
    const tac = digits.length >= 8 ? digits.slice(0, 8) : digits;
    const hint = String(modelHint || "").trim().toLowerCase();

    if (tac) {
      const matchByTac = list.find((item) => {
        const prefixes = Array.isArray(item.tac_prefixes)
          ? item.tac_prefixes
          : (Array.isArray(item.tac) ? item.tac : []);
        return prefixes.some((p) => {
          const cp = cleanDigits(p);
          return cp && (tac.startsWith(cp) || cp.startsWith(tac));
        });
      });
      if (matchByTac) return matchByTac;
    }

    if (hint && hint !== "iphone") {
      const matchByNum = list.find((item) =>
        normalizeModelNumbers(item.model_number).some((num) => num.toLowerCase() === hint)
      );
      if (matchByNum) return matchByNum;

      const matchByName = list.find((item) => {
        const m = String(item.model || "").toLowerCase();
        const mn = formatModelNumbers(item.model_number).toLowerCase();
        return (m && (m.includes(hint) || hint.includes(m))) || (mn !== "—" && mn.includes(hint));
      });
      if (matchByName) return matchByName;
    }

    return null;
  }

  function buildReport(rawImei, modelHint) {
    const imei = cleanDigits(rawImei).slice(0, 15);
    const tac = imei.slice(0, 8);
    const serialTail = imei.slice(8, 14) || "000000";
    const checkDigit = imei.slice(14, 15) || "0";
    const spec = lookupModelByTacOrName(imei, modelHint);

    const modelName = (spec && spec.model) || (modelHint && modelHint.trim()) || "iPhone";
    const modelNumbersList = spec ? normalizeModelNumbers(spec.model_number) : [];
    const modelNumberFormatted = formatModelNumbers(modelNumbersList);

    const ref = `GY-${(tac || "00000000").slice(-4)}${serialTail.slice(-4)}`.toUpperCase();

    return {
      ref: ref,
      imei: imei,
      tac: tac,
      serialTail: serialTail,
      checkDigit: checkDigit,
      luhnValid: isValidLuhn(imei),
      device: modelName,
      modelName: modelName,
      modelNumber: modelNumberFormatted,
      modelNumbersList: modelNumbersList,
      releaseYear: (spec && spec.release_year) || "—",
      operatingSystem: (spec && spec.os) || "—",
      processor: (spec && spec.chip) || "—",
      basicInfo: (spec && spec.basic_info) || "فحص مبدئي؛ لبيانات GSX والشبكة وiCloud يُطلب تقرير PDF عبر واتساب بعد الدفع.",
      paidDeliveryNote: "إرسال تقرير PDF بعد تأكيد الدفع عبر واتساب",
      spec: spec || null,
      generatedAt: new Date().toISOString()
    };
  }

  global.GSMGenerator = {
    isValidLuhn: isValidLuhn,
    normalizeModelNumbers: normalizeModelNumbers,
    formatModelNumbers: formatModelNumbers,
    setModelsCatalog: setModelsCatalog,
    loadModelsFromJson: loadModelsFromJson,
    lookupModelByTacOrName: lookupModelByTacOrName,
    buildReport: buildReport
  };
})(window);
