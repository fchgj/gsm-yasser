
(function () {
  "use strict";

  /* GSM Yasser Server — Bridge
     UI synchronization, local history and report-link helper.
     This file does not perform IMEI lookups or store customer reports. */

  var WA_NUMBER = "213657241710";
  var KEYS = {
    lang: "gsm_yasser_lang",
    theme: "gsm_yasser_theme",
    lastImei: "gsm_yasser_last_imei",
    history: "gsm_yasser_history"
  };

  var channel = null;
  var initialized = false;
  var reportLinksWired = false;
  var historyCaptureWired = false;
  var storageSyncWired = false;
  var channelSyncWired = false;

  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel("gsm_yasser_sync");
    }
  } catch (e) {
    channel = null;
  }

  function readStorage(key) {
    try { return window.localStorage.getItem(key); }
    catch (e) { return null; }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
      return true;
    } catch (e) { return false; }
  }

  function removeStorage(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (e) { return false; }
  }

  function normalizeDigits(value) {
    var arabic = "٠١٢٣٤٥٦٧٨٩";
    var persian = "۰۱۲۳۴۵۶۷۸۹";

    return String(value == null ? "" : value)
      .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .replace(/[٠-٩]/g, function (digit) {
        return String(arabic.indexOf(digit));
      })
      .replace(/[۰-۹]/g, function (digit) {
        return String(persian.indexOf(digit));
      })
      .replace(/\D+/g, "");
  }

  function isValidLuhn(imei) {
    if (!/^\d{15}$/.test(String(imei || ""))) return false;

    var sum = 0;
    for (var i = 0; i < 15; i++) {
      var digit = Number(imei.charAt(14 - i));
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function getHistory() {
    try {
      var raw = readStorage(KEYS.history);
      var parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];

      return parsed.filter(function (item) {
        return item && typeof item === "object" &&
          typeof item.q === "string" && item.q.trim().length > 0;
      }).slice(0, 25);
    } catch (e) {
      return [];
    }
  }

  function announceChange(key, value) {
    if (!channel) return;
    try {
      channel.postMessage({
        key: key,
        value: value == null ? null : String(value)
      });
    } catch (e) {}
  }

  function pushHistory(query, modelName) {
    var clean = String(query == null ? "" : query)
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim().slice(0, 40);

    if (!clean) return getHistory();

    var previous = null;
    var history = getHistory().filter(function (item) {
      if (item.q === clean) {
        previous = item;
        return false;
      }
      return true;
    });

    var model = String(modelName || (previous && previous.model) || "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim().slice(0, 80);

    history.unshift({
      q: clean,
      model: model,
      ts: new Date().toISOString()
    });

    history = history.slice(0, 25);

    if (writeStorage(KEYS.history, JSON.stringify(history))) {
      syncBadges();
      wireReportLinks();
      announceChange(KEYS.history, "updated");
    }
    return history;
  }

  function syncBadges() {
    var history = getHistory();
    var count = document.getElementById("menuHistoryCount");
    var lastImeiElement = document.getElementById("accountLastImeiValue");

    if (count) count.textContent = String(history.length);

    if (lastImeiElement) {
      var last = readStorage(KEYS.lastImei) ||
        (history[0] && /^\d{15}$/.test(history[0].q) ? history[0].q : "") ||
        "\u2014";
      lastImeiElement.textContent = last;
    }
  }

  function buildReportUrl(value) {
    var digits = normalizeDigits(value);
    return digits.length === 15 && isValidLuhn(digits)
      ? "./report.html?imei=" + encodeURIComponent(digits)
      : "./report.html";
  }

  function wireReportLinks() {
    var input = document.getElementById("imeiInput");
    var openReportButton = document.getElementById("openReportPageBtn");
    var menuReportLink = document.getElementById("menuReportPage");

    function updateLinks() {
      var raw = (input && input.value ? input.value.trim() : "") ||
        readStorage(KEYS.lastImei) || "";
      var url = buildReportUrl(raw);

      if (openReportButton) openReportButton.setAttribute("href", url);
      if (menuReportLink) menuReportLink.setAttribute("href", url);
    }

    if (!reportLinksWired) {
      reportLinksWired = true;

      document.addEventListener("input", function (event) {
        var target = event.target;
        if (!target || target.id !== "imeiInput") return;

        var digits = normalizeDigits(target.value);
        if (digits.length === 15 && isValidLuhn(digits)) {
          writeStorage(KEYS.lastImei, digits);
          announceChange(KEYS.lastImei, digits);
          syncBadges();
        }
        updateLinks();
      }, true);

      /* Take priority over app.js data-smart-route for these two links. */
      document.addEventListener("click", function (event) {
        var target = event.target;
        var link = target && target.closest
          ? target.closest("#openReportPageBtn, #menuReportPage")
          : null;

        if (!link) return;
        if (event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;

        event.preventDefault();
        event.stopImmediatePropagation();
        updateLinks();
        window.location.assign(link.getAttribute("href") || "./report.html");
      }, true);
    }

    updateLinks();
  }

  function wireHistoryCapture() {
    if (historyCaptureWired) return;

    var form = document.getElementById("imeiForm");
    if (!form) return;

    historyCaptureWired = true;
    form.addEventListener("submit", function () {
      var input = document.getElementById("imeiInput");
      if (!input) return;

      var raw = String(input.value || "").trim();
      if (raw.length < 3) return;

      var digits = normalizeDigits(raw);
      var isImei = digits.length === 15;
      if (isImei && !isValidLuhn(digits)) return;

      pushHistory(isImei ? digits : raw, "");
    }, true);
  }

  function applyExternalChange(key, newValue) {
    if (key === KEYS.lang && newValue &&
        ["ar", "fr", "en"].indexOf(newValue) !== -1) {
      var languageButton = document.querySelector(
        '.lang-pill-btn[data-lang="' + newValue + '"]'
      );
      if (languageButton) languageButton.click();
      return;
    }

    if (key === KEYS.theme &&
        (newValue === "dark" || newValue === "light")) {
      document.documentElement.setAttribute("data-theme", newValue);
      return;
    }

    if (key === KEYS.history || key === KEYS.lastImei) {
      syncBadges();
      wireReportLinks();
    }
  }

  function wireCrossTabSync() {
    if (!storageSyncWired) {
      storageSyncWired = true;
      window.addEventListener("storage", function (event) {
        if (!event) return;

        if (event.key === null) {
          syncBadges();
          wireReportLinks();
          return;
        }
        applyExternalChange(event.key, event.newValue);
      });
    }

    if (channel && !channelSyncWired) {
      channelSyncWired = true;
      channel.onmessage = function (event) {
        if (!event || !event.data ||
            typeof event.data.key !== "string") return;
        applyExternalChange(event.data.key, event.data.value);
      };
    }
  }

  function exposeBridge() {
    window.GSMBridge = {
      waNumber: WA_NUMBER,
      keys: KEYS,
      normalizeDigits: normalizeDigits,
      isValidLuhn: isValidLuhn,
      getHistory: getHistory,
      pushHistory: pushHistory,
      buildReportUrl: buildReportUrl,
      syncBadges: syncBadges,

      notifySync: function (key, value) {
        if (typeof key !== "string" || !key) return false;

        var saved = value === null
          ? removeStorage(key)
          : writeStorage(key, value);

        if (saved) {
          announceChange(key, value);
          applyExternalChange(key, value);
        }
        return saved;
      }
    };
  }

  function init() {
    if (initialized) return;
    initialized = true;

    syncBadges();
    wireReportLinks();
    wireHistoryCapture();
    wireCrossTabSync();
  }

  exposeBridge();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
