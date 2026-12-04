(function (global) {
  "use strict";

  const STORAGE_CUSTOM_KEYS = Object.freeze([
    "gsm_yasser_custom_models",
    "gsm_yasser_manual_models",
    "gsm_manual_models"
  ]);

  const FALLBACK_BUILTIN_MODELS = [
    {
      model: "iPhone X",
      model_number: ["A1865", "A1901", "A1902"],
      tac_prefixes: ["35673608", "35673708", "35673808"],
      release_year: "2017",
      os: "iOS 11.1.1",
      chip: "Apple A11 Bionic",
      basic_info: "شاشة Super Retina OLED مقاس 5.8 بوصة، منفذ Lightning، Face ID، سعات 64GB و256GB",
      verified: true
    },
    {
      model: "iPhone 15 Pro",
      model_number: ["A2848", "A3101", "A3102", "A3104"],
      tac_prefixes: ["35483230", "35483330", "35483430"],
      release_year: "2023",
      os: "iOS 17",
      chip: "Apple A17 Pro",
      basic_info: "هيكل تيتانيوم، منفذ USB-C، زر Action، شاشة ProMotion 120Hz مقاس 6.1 بوصة، سعات حتى 1TB",
      verified: true
    },
    {
      model: "iPhone 16 Pro",
      model_number: ["A3083", "A3292", "A3293", "A3294"],
      tac_prefixes: ["35721315", "35721415", "35721515", "35841015"],
      release_year: "2024",
      os: "iOS 18",
      chip: "Apple A18 Pro",
      basic_info: "هيكل تيتانيوم، شاشة 6.3 بوصة ProMotion، منفذ USB-C، كاميرا 48MP وعدسة Telephoto 5x",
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
      .map((x) => x.replace(/\D/g, "").slice(0, 15))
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
          existingByName.release_year = entry.release_year || existingByName.release_year;
          existingByName.os = entry.os || existingByName.os;
          existingByName.chip = entry.chip || existingByName.chip;
          existingByName.basic_info = entry.basic_info || existingByName.basic_info;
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
    const res = await fetch(`${safeUrl}${sep}v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) return data.slice(0, 1000);
    if (data && Array.isArray(data.models)) return data.models.slice(0, 1000);
    return [];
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

    activeSyncPromise = (async () => {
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
      activeSyncPromise = null;
      return merged;
    })();

    return activeSyncPromise;
  }

  function findModelInCatalog(catalog, { imei = "", tac = "", query = "" } = {}) {
    const list = Array.isArray(catalog) && catalog.length > 0 ? catalog : FALLBACK_BUILTIN_MODELS;
    const cleanImei = sanitizeText(imei, 25).replace(/\D/g, "").slice(0, 15);
    const cleanTac = sanitizeText(tac || cleanImei.slice(0, 8), 15).replace(/\D/g, "").slice(0, 10);
    const q = sanitizeText(query, 80).toLowerCase();

    if (cleanTac) {
      const byTac = list.find((item) =>
        item && Array.isArray(item.tac_prefixes) && item.tac_prefixes.some((prefix) => {
          const p = sanitizeText(prefix, 20).replace(/\D/g, "");
          return p && (cleanTac.startsWith(p) || p.startsWith(cleanTac));
        })
      );
      if (byTac) return byTac;
    }

    if (q && q !== "iphone") {
      const exactNum = list.find((item) =>
        item && Array.isArray(item.model_number) && item.model_number.some((n) => sanitizeText(n, 30).toLowerCase() === q)
      );
      if (exactNum) return exactNum;

      const byName = list.find((item) => {
        if (!item) return false;
        const name = sanitizeText(item.model, 80).toLowerCase();
        const nums = Array.isArray(item.model_number)
          ? item.model_number.map((n) => sanitizeText(n, 30).toLowerCase())
          : [];
        return (name && (name === q || name.includes(q) || q.includes(name))) || nums.some((n) => n && n.includes(q));
      });
      if (byName) return byName;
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
