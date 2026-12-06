/* ==========================================================================
   GSM Yasser Server — catalog-sync.js (مزامنة الكتالوج وربطه بالملف الرئيسي)
   يتكامل مع generator.js و ./iphone_models.json / ./iphone-models.json
   منصة استعلام مستقلة — طلب التقارير PDF عبر WhatsApp (الدفع بعد الاستلام)
   ========================================================================== */

(function (global) {
  "use strict";

  const DEFAULT_CATALOG_URLS = ["./iphone_models.json", "./iphone-models.json"];
  const SYNC_INTERVAL_MS = 15 * 60 * 1000; // 15 دقيقة للتحديث الدوري الاختياري

  let inFlightSync = null;
  let periodicTimer = null;

  function getGenerator() {
    if (global.GSMServer && global.GSMServer.services && global.GSMServer.services.generator) {
      return global.GSMServer.services.generator;
    }
    return global.GSMGenerator || null;
  }

  function sanitizeText(value, maxLen = 200) {
    return String(value ?? "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function cleanDigits(value, maxLen = 25) {
    const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
    const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
    return sanitizeText(value, maxLen)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/\D+/g, "");
  }

  function getCatalog() {
    const gen = getGenerator();
    if (gen && typeof gen.getModelsCatalog === "function") {
      return gen.getModelsCatalog();
    }
    if (global.GSMServer && global.GSMServer.state && Array.isArray(global.GSMServer.state.catalog)) {
      return global.GSMServer.state.catalog.slice();
    }
    return [];
  }

  function isCatalogReady() {
    const gen = getGenerator();
    if (gen && typeof gen.isCatalogLoaded === "function") {
      return Boolean(gen.isCatalogLoaded());
    }
    return Boolean(global.GSMServer && global.GSMServer.state && global.GSMServer.state.catalogLoaded);
  }

  function emitSyncEvent(eventName, detail = {}) {
    if (global.GSMServer && global.GSMServer.events) {
      global.GSMServer.events.dispatchEvent(new CustomEvent(eventName, { detail }));
    }
  }

  async function tryFetchCatalogUrl(url) {
    const target = sanitizeText(url, 300);
    if (!target) return null;

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 9000) : null;

    try {
      const response = await fetch(target, {
        method: "GET",
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) return null;

      const data = await response.json();
      const list = Array.isArray(data)
        ? data
        : data && Array.isArray(data.models)
          ? data.models
          : null;

      return list && list.length ? { url: target, list } : null;
    } catch (_) {
      return null;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  async function syncCatalog(customUrl) {
    if (inFlightSync) {
      return inFlightSync;
    }

    inFlightSync = (async () => {
      const gen = getGenerator();
      const configuredUrl =
        customUrl ||
        (global.GSMServer && global.GSMServer.config && global.GSMServer.config.catalogUrl) ||
        "";

      const candidates = configuredUrl
        ? [configuredUrl, ...DEFAULT_CATALOG_URLS]
        : DEFAULT_CATALOG_URLS.slice();

      let models = [];
      let activeSource = "fallback";

      if (gen && typeof gen.ready !== "undefined") {
        try {
          await gen.ready;
        } catch (_) {}
      }

      if (configuredUrl && gen && typeof gen.loadModelsFromJson === "function") {
        models = await gen.loadModelsFromJson(configuredUrl);
        activeSource = configuredUrl;
      } else {
        for (const candidate of candidates) {
          const fetched = await tryFetchCatalogUrl(candidate);
          if (fetched && fetched.list.length) {
            if (gen && typeof gen.setModelsCatalog === "function") {
              gen.setModelsCatalog(fetched.list);
            }
            models = getCatalog();
            activeSource = fetched.url;
            break;
          }
        }

        if (!models.length) {
          models = getCatalog();
        }
      }

      const syncedAt = new Date().toISOString();
      if (global.GSMServer && global.GSMServer.state) {
        global.GSMServer.state.catalog = Array.isArray(models) ? models.slice() : [];
        global.GSMServer.state.catalogLoaded = isCatalogReady();
        global.GSMServer.state.lastCatalogSync = syncedAt;
        global.GSMServer.state.catalogSource = activeSource;
      }

      emitSyncEvent("gsm:catalog-synced", {
        count: Array.isArray(models) ? models.length : 0,
        loaded: isCatalogReady(),
        source: activeSource,
        syncedAt
      });

      return Array.isArray(models) ? models : [];
    })().finally(() => {
      inFlightSync = null;
    });

    return inFlightSync;
  }

  function findModel(query) {
    const gen = getGenerator();
    const q = sanitizeText(query, 80);
    if (!q) return null;

    const catalog = getCatalog();
    if (gen && typeof gen.lookupModelByTacOrName === "function") {
      return gen.lookupModelByTacOrName(q, q, catalog);
    }

    const lower = q.toLowerCase();
    const digits = cleanDigits(q, 20);
    const tac = digits.length >= 8 ? digits.slice(0, 8) : digits;

    return (
      catalog.find((item) => {
        if (!item || typeof item !== "object") return false;
        const nameMatch = sanitizeText(item.model, 80).toLowerCase().includes(lower);
        const nums = Array.isArray(item.model_number) ? item.model_number : [];
        const numMatch = nums.some((n) => sanitizeText(n, 30).toLowerCase() === lower);
        const tacs = Array.isArray(item.tac_prefixes) ? item.tac_prefixes : [];
        const tacMatch = tac && tacs.some((t) => cleanDigits(t, 15) === tac);
        return nameMatch || numMatch || tacMatch;
      }) || null
    );
  }

  function startAutoSync(intervalMs = SYNC_INTERVAL_MS) {
    stopAutoSync();
    const delay = Math.max(60000, Number(intervalMs) || SYNC_INTERVAL_MS);
    periodicTimer = setInterval(() => {
      syncCatalog().catch(() => {});
    }, delay);
  }

  function stopAutoSync() {
    if (periodicTimer) {
      clearInterval(periodicTimer);
      periodicTimer = null;
    }
  }

  const syncService = {
    syncCatalog,
    getCatalog,
    findModel,
    isCatalogReady,
    startAutoSync,
    stopAutoSync,
    syncIntervalMs: SYNC_INTERVAL_MS
  };

  const GSMServer = (global.GSMServer = global.GSMServer || {});
  GSMServer.services = GSMServer.services || {};
  GSMServer.services.catalogSync = syncService;
  global.GSMCatalogSync = syncService;

  if (global.GSMServer && global.GSMServer.events) {
    global.GSMServer.events.addEventListener(
      "gsm:generator-ready",
      () => {
        syncCatalog().catch(() => {});
      },
      { once: true }
    );
  }

  syncCatalog().catch(() => {});
})(typeof window !== "undefined" ? window : this);
