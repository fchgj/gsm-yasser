(function (global) {
  "use strict";

  if (global && global.GSMModelResolver && global.GSMModelResolver.__initialized) {
    return;
  }

  function sanitizeString(val, maxLen = 200) {
    return String(val || "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function normalizeText(val, maxLen = 120) {
    return sanitizeString(val, maxLen).toLowerCase();
  }

  function normalizeDigits(val, maxLen = 20) {
    const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
    const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
    return sanitizeString(val, maxLen)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/\D+/g, "");
  }

  function toArray(val, maxItems = 25, maxLen = 40) {
    if (Array.isArray(val)) {
      return val
        .slice(0, maxItems)
        .map((x) => sanitizeString(x, maxLen))
        .filter(Boolean);
    }
    if (typeof val === "string") {
      const cleaned = sanitizeString(val, maxLen * 3);
      if (!cleaned) return [];
      return cleaned
        .split(/[\/,|]+/)
        .slice(0, maxItems)
        .map((x) => sanitizeString(x, maxLen))
        .filter(Boolean);
    }
    return [];
  }

  function pickRicherString(currentVal, incomingVal, maxLen = 260) {
    const cur = sanitizeString(currentVal, maxLen);
    const inc = sanitizeString(incomingVal, maxLen);
    if (!inc) return cur;
    if (!cur) return inc;
    return inc.length > cur.length ? inc : cur;
  }

  function buildCleanItem(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;

    const modelName = sanitizeString(item.model || item.name || item.device || "", 80);
    const modelNums = Array.from(
      new Set(toArray(item.model_number || item.modelNumber || item.a_number, 25, 30))
    );
    const tacList = Array.from(
      new Set(
        toArray(item.tac_prefixes || item.tac || item.tacList, 25, 20)
          .map((x) => normalizeDigits(x, 15))
          .filter(Boolean)
      )
    );

    const primaryName = modelName || modelNums[0] || "";
    if (!primaryName && modelNums.length === 0 && tacList.length === 0) return null;

    return {
      model: primaryName || "iPhone",
      model_number: modelNums,
      tac_prefixes: tacList,
      release_year: sanitizeString(item.release_year || item.year || item.releaseYear || "", 16),
      os: sanitizeString(item.os || item.ios || item.operatingSystem || "", 40),
      chip: sanitizeString(item.chip || item.processor || "", 50),
      basic_info: sanitizeString(
        item.basic_info || item.description || item.info || item.basicInfo || "",
        260
      ),
      verified: item.verified !== false
    };
  }

  function dedupeCatalogList(list) {
    if (!Array.isArray(list)) return [];

    if (global.GSMCatalogSync && typeof global.GSMCatalogSync.mergeModels === "function") {
      try {
        const merged = global.GSMCatalogSync.mergeModels(list.slice(0, 1000));
        if (Array.isArray(merged)) {
          return merged.map(buildCleanItem).filter(Boolean);
        }
      } catch (_) {}
    }

    const byKey = new Map();

    list.slice(0, 1000).forEach((item) => {
      const cleanItem = buildCleanItem(item);
      if (!cleanItem) return;

      const primaryKey =
        normalizeText(cleanItem.model, 80) ||
        normalizeText(cleanItem.model_number[0], 30) ||
        cleanItem.tac_prefixes[0] ||
        "";
      if (!primaryKey) return;

      const existing = byKey.get(primaryKey);
      if (!existing) {
        byKey.set(primaryKey, cleanItem);
      } else {
        existing.model = existing.model || cleanItem.model;
        existing.model_number = Array.from(
          new Set(existing.model_number.concat(cleanItem.model_number))
        ).slice(0, 30);
        existing.tac_prefixes = Array.from(
          new Set(existing.tac_prefixes.concat(cleanItem.tac_prefixes))
        ).slice(0, 30);
        existing.release_year = pickRicherString(existing.release_year, cleanItem.release_year, 16);
        existing.os = pickRicherString(existing.os, cleanItem.os, 40);
        existing.chip = pickRicherString(existing.chip, cleanItem.chip, 50);
        existing.basic_info = pickRicherString(existing.basic_info, cleanItem.basic_info, 260);
        existing.verified = existing.verified && cleanItem.verified;
      }
    });

    return Array.from(byKey.values());
  }

  async function getUnifiedModels(forceRefresh = false) {
    let rawList = [];

    try {
      if (global.GSMCatalogSync && typeof global.GSMCatalogSync.syncUnifiedCatalog === "function") {
        const synced = await global.GSMCatalogSync.syncUnifiedCatalog({ force: Boolean(forceRefresh) });
        if (Array.isArray(synced) && synced.length > 0) {
          rawList = synced;
        }
      }
    } catch (_) {}

    if (
      (!rawList || rawList.length === 0) &&
      global.GSMManualModelTool &&
      typeof global.GSMManualModelTool.syncCatalog === "function"
    ) {
      try {
        const manualSynced = await global.GSMManualModelTool.syncCatalog();
        if (Array.isArray(manualSynced) && manualSynced.length > 0) {
          rawList = manualSynced;
        }
      } catch (_) {}
    }

    if (
      (!rawList || rawList.length === 0) &&
      Array.isArray(global.modelsCatalog) &&
      global.modelsCatalog.length > 0
    ) {
      rawList = global.modelsCatalog;
    }

    const cleanList = dedupeCatalogList(rawList);
    if (cleanList.length > 0) {
      global.modelsCatalog = cleanList;
    }

    return Array.isArray(global.modelsCatalog) ? global.modelsCatalog : cleanList;
  }

  function matchesTac(item, cleanTac) {
    if (!cleanTac || !item || !Array.isArray(item.tac_prefixes)) return false;
    return item.tac_prefixes.some((prefix) => {
      const digits = normalizeDigits(prefix, 15);
      if (!digits) return false;
      if (cleanTac === digits || cleanTac.startsWith(digits)) return true;
      return cleanTac.length >= 6 && digits.startsWith(cleanTac);
    });
  }

  function resolveModelMatch(catalog, options) {
    const opts = options && typeof options === "object" ? options : {};
    const cleanList =
      Array.isArray(catalog) && catalog.length > 0
        ? dedupeCatalogList(catalog)
        : dedupeCatalogList(global.modelsCatalog || []);

    if (cleanList.length === 0) return null;

    const cleanImei = normalizeDigits(opts.imei, 15);
    const cleanTac = normalizeDigits(opts.tac || (cleanImei ? cleanImei.slice(0, 8) : ""), 10);
    const q = normalizeText(opts.query, 80);

    if (global.GSMCatalogSync && typeof global.GSMCatalogSync.findModelInCatalog === "function") {
      try {
        const syncedHit = global.GSMCatalogSync.findModelInCatalog(cleanList, {
          imei: cleanImei,
          tac: cleanTac,
          query: q
        });
        if (syncedHit) return buildCleanItem(syncedHit);
      } catch (_) {}
    }

    if (cleanTac) {
      const byTac = cleanList.find((item) => matchesTac(item, cleanTac));
      if (byTac) return buildCleanItem(byTac);
    }

    if (q) {
      const byExactModelNum = cleanList.find((item) => {
        const nums = toArray(item.model_number, 25, 30).map((n) => normalizeText(n, 30));
        return nums.indexOf(q) !== -1;
      });
      if (byExactModelNum) return buildCleanItem(byExactModelNum);

      const byExactName = cleanList.find((item) => normalizeText(item.model, 80) === q);
      if (byExactName) return buildCleanItem(byExactName);

      if (q.length >= 2) {
        const byPartialText = cleanList.find((item) => {
          const name = normalizeText(item.model, 80);
          const nums = toArray(item.model_number, 25, 30).map((n) => normalizeText(n, 30));
          const nameMatch = Boolean(name && (name.indexOf(q) !== -1 || (q.length >= 4 && q.indexOf(name) !== -1)));
          const numMatch = nums.some((n) => Boolean(n && n.indexOf(q) !== -1));
          return Boolean(nameMatch || numMatch);
        });
        if (byPartialText) return buildCleanItem(byPartialText);
      }
    }

    return null;
  }

  if (global && typeof global === "object") {
    global.getUnifiedModels = getUnifiedModels;
    global.resolveModelMatch = resolveModelMatch;
    global.GSMModelResolver = {
      __initialized: true,
      dedupeCatalogList: dedupeCatalogList,
      getUnifiedModels: getUnifiedModels,
      resolveModelMatch: resolveModelMatch
    };
  }
})(typeof window !== "undefined" ? window : this);
