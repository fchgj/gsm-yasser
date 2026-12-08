/* ==========================================================================
   GSM Yasser Server — model-resolver.js (الملف المدمج والموحد لمطابقة الطرازات)
   مطابقة وتحليل مدخلات الاستعلام (IMEI / TAC / رقم الطراز Axxxx / اسم الجهاز)
   يتكامل مع generator.js و catalog-sync.js و window.GSMServer
   منصة استعلام مستقلة — طلب التقارير PDF عبر WhatsApp (الدفع بعد الاستلام)
   ========================================================================== */

(function (global) {
  "use strict";

  if (global && global.GSMModelResolver && global.GSMModelResolver.__initialized) {
    return;
  }

  const DEFAULT_A2848_MODEL = {
    model: "iPhone 15 Pro",
    model_number: ["A2848"],
    tac_prefixes: ["35482910"],
    release_year: "2023",
    os: "iOS 17+",
    chip: "Apple A17 Pro",
    basic_info:
      "طراز iPhone 15 Pro (A2848) — فحص أولي ضمن منصة استعلام مستقلة؛ وللتقرير المفصل PDF اطلب عبر WhatsApp (+213657241710 — الدفع بعد الاستلام).",
    verified: true
  };

  function getGenerator() {
    if (global.GSMServer && global.GSMServer.services && global.GSMServer.services.generator) {
      return global.GSMServer.services.generator;
    }
    return global.GSMGenerator || null;
  }

  function getCatalogSync() {
    if (global.GSMServer && global.GSMServer.services && global.GSMServer.services.catalogSync) {
      return global.GSMServer.services.catalogSync;
    }
    return global.GSMCatalogSync || null;
  }

  function sanitizeString(val, maxLen = 200) {
    return String(val ?? "")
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

  function fallbackLuhnCheck(imei) {
    const digits = normalizeDigits(imei, 20);
    if (!/^\d{15}$/.test(digits)) return false;

    let sum = 0;
    for (let i = 0; i < 15; i++) {
      let d = Number(digits[i]);
      if (Number.isNaN(d)) return false;
      if (i % 2 === 1) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
    }
    return sum % 10 === 0;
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

  function injectDefaultModels(list) {
    const base = Array.isArray(list) ? list.slice() : [];
    const fallbackItem = buildCleanItem(DEFAULT_A2848_MODEL);
    if (!fallbackItem) return base;

    const hasA2848 = base.some((item) => {
      if (!item || typeof item !== "object") return false;
      const nums = toArray(item.model_number || item.modelNumber || item.a_number, 25, 30).map((n) =>
        normalizeText(n, 30)
      );
      return nums.indexOf("a2848") !== -1;
    });

    if (!hasA2848) {
      base.unshift(fallbackItem);
    }
    return base;
  }

  function dedupeCatalogList(list) {
    const withDefaults = injectDefaultModels(list);
    if (!Array.isArray(withDefaults) || withDefaults.length === 0) return [];

    const sync = getCatalogSync();
    if (sync && typeof sync.mergeModels === "function") {
      try {
        const merged = sync.mergeModels(withDefaults.slice(0, 1000));
        if (Array.isArray(merged)) {
          return injectDefaultModels(merged.map(buildCleanItem).filter(Boolean));
        }
      } catch (_) {}
    }

    const byKey = new Map();

    withDefaults.slice(0, 1000).forEach((item) => {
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
    const sync = getCatalogSync();
    const gen = getGenerator();

    try {
      if (sync && typeof sync.syncUnifiedCatalog === "function") {
        const synced = await sync.syncUnifiedCatalog({ force: Boolean(forceRefresh) });
        if (Array.isArray(synced) && synced.length > 0) {
          rawList = synced;
        }
      } else if (sync && typeof sync.syncCatalog === "function") {
        const synced = await sync.syncCatalog();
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

    if ((!rawList || rawList.length === 0) && gen && typeof gen.getModelsCatalog === "function") {
      rawList = gen.getModelsCatalog();
    }

    if (
      (!rawList || rawList.length === 0) &&
      Array.isArray(global.modelsCatalog) &&
      global.modelsCatalog.length > 0
    ) {
      rawList = global.modelsCatalog;
    }

    if (
      (!rawList || rawList.length === 0) &&
      global.GSMServer &&
      global.GSMServer.state &&
      Array.isArray(global.GSMServer.state.catalog)
    ) {
      rawList = global.GSMServer.state.catalog;
    }

    const cleanList = dedupeCatalogList(rawList);
    if (cleanList.length > 0) {
      global.modelsCatalog = cleanList;
      if (global.GSMServer && global.GSMServer.state) {
        global.GSMServer.state.catalog = cleanList.slice();
      }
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
    const sourceCatalog =
      Array.isArray(catalog) && catalog.length > 0
        ? catalog
        : global.modelsCatalog ||
          (global.GSMServer && global.GSMServer.state && global.GSMServer.state.catalog) ||
          [];
    const cleanList = dedupeCatalogList(sourceCatalog);

    if (cleanList.length === 0) return null;

    const cleanImei = normalizeDigits(opts.imei, 15);
    const cleanTac = normalizeDigits(opts.tac || (cleanImei ? cleanImei.slice(0, 8) : ""), 10);
    const q = normalizeText(opts.query, 80);

    const sync = getCatalogSync();
    if (sync && typeof sync.findModelInCatalog === "function") {
      try {
        const syncedHit = sync.findModelInCatalog(cleanList, {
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
          const nameMatch = Boolean(
            name && (name.indexOf(q) !== -1 || (q.length >= 4 && q.indexOf(name) !== -1))
          );
          const numMatch = nums.some((n) => Boolean(n && n.indexOf(q) !== -1));
          return Boolean(nameMatch || numMatch);
        });
        if (byPartialText) return buildCleanItem(byPartialText);
      }
    }

    return null;
  }

  function resolveInput(rawInput, customCatalog) {
    const raw = sanitizeString(rawInput, 80);
    const digits = normalizeDigits(raw, 30);
    const sourceCatalog =
      Array.isArray(customCatalog) && customCatalog.length > 0
        ? customCatalog
        : global.modelsCatalog ||
          (global.GSMServer && global.GSMServer.state && global.GSMServer.state.catalog) ||
          [];
    const catalog = dedupeCatalogList(sourceCatalog);

    const gen = getGenerator();
    const isValidLuhn =
      gen && typeof gen.isValidLuhn === "function" ? gen.isValidLuhn : fallbackLuhnCheck;

    const is15Digits = /^\d{15}$/.test(digits);
    const luhnValid = is15Digits ? isValidLuhn(digits) : false;
    const tac = digits.length >= 8 ? digits.slice(0, 8) : "";

    let inputType = "unknown";
    if (is15Digits) {
      inputType = luhnValid ? "imei15" : "invalid_imei15";
    } else if (/^\d{8,14}$|^\d{16,}$/.test(digits)) {
      inputType = "digits_partial_or_other";
    } else if (/^A\d{4}$/i.test(raw)) {
      inputType = "model_number";
    } else if (/^\d{1,7}$/.test(digits) && digits.length === raw.length) {
      inputType = "short_tac_or_code";
    } else if (raw) {
      inputType = "model_name_or_query";
    }

    const matchedModel =
      inputType === "invalid_imei15"
        ? null
        : resolveModelMatch(catalog, {
            imei: is15Digits ? digits : "",
            tac: tac,
            query: raw
          });

    let matchReason = "none";
    if (matchedModel) {
      if (tac && matchesTac(matchedModel, tac)) {
        matchReason = "tac_match";
      } else if (/^A\d{4}$/i.test(raw)) {
        matchReason = "model_number";
      } else {
        matchReason = "model_name";
      }
    }

    const report =
      gen && typeof gen.buildReport === "function"
        ? gen.buildReport(raw, matchedModel ? matchedModel.model : raw)
        : {
            query: raw,
            imei: is15Digits ? digits : digits.slice(0, 15),
            tac,
            luhnValid,
            modelName: matchedModel ? matchedModel.model : "موديل غير محدد",
            modelNumber:
              matchedModel && Array.isArray(matchedModel.model_number)
                ? matchedModel.model_number.join(" / ")
                : "—"
          };

    const resolved = {
      rawInput: raw,
      digits,
      inputType,
      is15Digits,
      luhnValid,
      tac,
      matched: Boolean(matchedModel),
      matchReason,
      model: matchedModel,
      report,
      resolvedAt: new Date().toISOString()
    };

    if (global.GSMServer && global.GSMServer.state) {
      global.GSMServer.state.lastResolved = resolved;
    }

    if (global.GSMServer && global.GSMServer.events) {
      global.GSMServer.events.dispatchEvent(
        new CustomEvent("gsm:model-resolved", { detail: resolved })
      );
    }

    return resolved;
  }

  const resolverApi = {
    __initialized: true,
    dedupeCatalogList: dedupeCatalogList,
    getUnifiedModels: getUnifiedModels,
    resolveModelMatch: resolveModelMatch,
    resolveInput: resolveInput
  };

  if (global && typeof global === "object") {
    global.getUnifiedModels = getUnifiedModels;
    global.resolveModelMatch = resolveModelMatch;
    global.GSMModelResolver = resolverApi;

    const GSMServer = (global.GSMServer = global.GSMServer || {});
    GSMServer.services = GSMServer.services || {};
    GSMServer.services.modelResolver = resolverApi;
    GSMServer.events = GSMServer.events || new EventTarget();
  }
})(typeof window !== "undefined" ? window : this);
