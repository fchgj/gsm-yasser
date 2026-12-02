(function (global) {
  "use strict";

  const STORAGE_CUSTOM_KEYS = [
    "gsm_yasser_custom_models",
    "gsm_yasser_manual_models",
    "gsm_manual_models"
  ];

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

  function toArray(val) {
    if (Array.isArray(val)) {
      return val.map((x) => String(x || "").trim()).filter(Boolean);
    }
    const single = String(val || "").trim();
    return single ? [single] : [];
  }

  function toDigitsArray(val) {
    return toArray(val)
      .map((x) => x.replace(/\D/g, ""))
      .filter(Boolean);
  }

  function normalizeModelEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const modelName = String(raw.model || raw.name || raw.device || "").trim();
    if (!modelName) return null;

    const modelNumbers = Array.from(new Set(toArray(raw.model_number || raw.modelNumber)));
    const tacPrefixes = Array.from(new Set(toDigitsArray(raw.tac_prefixes || raw.tac)));

    return {
      model: modelName,
      model_number: modelNumbers,
      tac_prefixes: tacPrefixes,
      release_year: String(raw.release_year || raw.releaseYear || "").trim(),
      os: String(raw.os || raw.operatingSystem || "").trim(),
      chip: String(raw.chip || raw.processor || "").trim(),
      basic_info: String(raw.basic_info || raw.basicInfo || "").trim(),
      verified: raw.verified !== false
    };
  }

  function buildDedupeKey(item) {
    const cleanName = String(item.model || "").trim().toLowerCase();
    const nums = [...(item.model_number || [])].map((n) => n.toLowerCase()).sort().join("|");
    const tacs = [...(item.tac_prefixes || [])].sort().join("|");
    return `${cleanName}::${nums}::${tacs}`;
  }

  function mergeModels(...lists) {
    const map = new Map();

    lists.forEach((list) => {
      if (!Array.isArray(list)) return;
      list.forEach((raw) => {
        const entry = normalizeModelEntry(raw);
        if (!entry) return;

        // دمج مع سجل سابق يحمل نفس اسم الموديل إن وُجد لتجنب تكرار الموديل نفسه
        const nameKey = entry.model.toLowerCase();
        const existingByName = Array.from(map.values()).find(
          (v) => v.model.toLowerCase() === nameKey
        );

        if (existingByName) {
          existingByName.model_number = Array.from(
            new Set([...existingByName.model_number, ...entry.model_number])
          );
          existingByName.tac_prefixes = Array.from(
            new Set([...existingByName.tac_prefixes, ...entry.tac_prefixes])
          );
          existingByName.release_year = entry.release_year || existingByName.release_year;
          existingByName.os = entry.os || existingByName.os;
          existingByName.chip = entry.chip || existingByName.chip;
          existingByName.basic_info = entry.basic_info || existingByName.basic_info;
          existingByName.verified = entry.verified || existingByName.verified;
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
        if (Array.isArray(fromTool)) collected.push(...fromTool);
      } catch (_) {}
    }

    STORAGE_CUSTOM_KEYS.forEach((key) => {
      try {
        const raw = global.localStorage && global.localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.models) ? parsed.models : []);
        if (list.length) collected.push(...list);
      } catch (_) {}
    });

    return mergeModels(collected);
  }

  async function fetchJsonCatalog(jsonUrl) {
    const sep = jsonUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${jsonUrl}${sep}v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.models)) return data.models;
    return [];
  }

  async function syncUnifiedCatalog(options = {}) {
    const force = Boolean(options.force);
    const jsonUrl = options.jsonUrl || "./iphone-models.json";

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
            toolModels = synced;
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
    const cleanImei = String(imei || "").replace(/\D/g, "");
    const cleanTac = String(tac || cleanImei.slice(0, 8) || "").replace(/\D/g, "");
    const q = String(query || "").trim().toLowerCase();

    if (cleanTac) {
      const byTac = list.find((item) =>
        (item.tac_prefixes || []).some((prefix) => {
          const p = String(prefix || "").replace(/\D/g, "");
          return p && (cleanTac.startsWith(p) || p.startsWith(cleanTac));
        })
      );
      if (byTac) return byTac;
    }

    if (q && q !== "iphone") {
      const exactNum = list.find((item) =>
        (item.model_number || []).some((n) => String(n || "").toLowerCase() === q)
      );
      if (exactNum) return exactNum;

      const byName = list.find((item) => {
        const name = String(item.model || "").toLowerCase();
        const nums = (item.model_number || []).map((n) => String(n || "").toLowerCase());
        return name === q || name.includes(q) || q.includes(name) || nums.some((n) => n.includes(q));
      });
      if (byName) return byName;
    }

    return null;
  }

  global.GSMCatalogSync = {
    syncUnifiedCatalog,
    mergeModels,
    findModelInCatalog,
    getManualModelsFromStorage,
    getCachedCatalog: () => cachedCatalog || []
  };
})(window);
