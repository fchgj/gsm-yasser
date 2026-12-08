(function () {
  "use strict";

  var WA_NUMBER = "213657241710";
  var KEYS = {
    lang: "gsm_yasser_lang",
    theme: "gsm_yasser_theme",
    lastImei: "gsm_yasser_last_imei",
    history: "gsm_yasser_history"
  };

  var channel = null;
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel("gsm_yasser_sync");
    }
  } catch (e) {}

  function readStorage(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }

  function writeStorage(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  function normalizeDigits(v) {
    var ar = "٠١٢٣٤٥٦٧٨٩";
    var fa = "۰۱۲۳۴۵۶۷۸۹";
    return String(v || "")
      .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .replace(/[٠-٩]/g, function (d) { return String(ar.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(fa.indexOf(d)); })
      .replace(/\D+/g, "");
  }

  function isValidLuhn(imei15) {
    if (!/^\d{15}$/.test(imei15)) return false;
    var sum = 0;
    for (var i = 0; i < 15; i++) {
      var d = Number(imei15[14 - i]);
      if (i % 2 === 1) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
    }
    return sum % 10 === 0;
  }

  function getHistory() {
    try {
      var raw = readStorage(KEYS.history);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function pushHistory(query, modelName) {
    var clean = String(query || "").trim().slice(0, 40);
    if (!clean) return getHistory();
    var list = getHistory().filter(function (item) {
      return item && item.q !== clean;
    });
    list.unshift({
      q: clean,
      model: modelName || "",
      ts: new Date().toISOString()
    });
    var trimmed = list.slice(0, 25);
    writeStorage(KEYS.history, JSON.stringify(trimmed));
    return trimmed;
  }

  function syncBadges() {
    var count = getHistory().length;
    var badge = document.getElementById("menuHistoryCount");
    if (badge) badge.textContent = String(count);

    var lastImeiEl = document.getElementById("accountLastImeiValue");
    if (lastImeiEl) {
      var last = readStorage(KEYS.lastImei) || getHistory()[0]?.q || "—";
      lastImeiEl.textContent = last;
    }
  }

  function buildReportUrl(val) {
    var q = String(val || "").trim();
    if (!q) return "./report.html";
    return "./report.html?imei=" + encodeURIComponent(q);
  }

  function wireReportLinks() {
    var inputEl = document.getElementById("imeiInput");
    var openReportBtn = document.getElementById("openReportPageBtn");
    var menuReportLink = document.getElementById("menuReportPage");

    function updateLinks() {
      var raw = (inputEl && inputEl.value.trim()) || readStorage(KEYS.lastImei) || "";
      var url = buildReportUrl(raw);
      if (openReportBtn) openReportBtn.setAttribute("href", url);
      if (menuReportLink) menuReportLink.setAttribute("href", url);
    }

    if (inputEl) {
      inputEl.addEventListener("input", function () {
        var digits = normalizeDigits(inputEl.value);
        if (digits.length === 15 && isValidLuhn(digits)) {
          writeStorage(KEYS.lastImei, digits);
        }
        updateLinks();
      });
    }

    updateLinks();
  }

  function wireCrossTabSync() {
    function applyExternalChange(key, newVal) {
      if (key === KEYS.lang && newVal && ["ar", "fr", "en"].indexOf(newVal) !== -1) {
        var langBtn = document.querySelector('.lang-pill-btn[data-lang="' + newVal + '"]');
        if (langBtn) langBtn.click();
      } else if (key === KEYS.theme && (newVal === "dark" || newVal === "light")) {
        document.documentElement.setAttribute("data-theme", newVal);
      } else if (key === KEYS.history || key === KEYS.lastImei) {
        syncBadges();
        wireReportLinks();
      }
    }

    window.addEventListener("storage", function (e) {
      if (!e || !e.key) return;
      applyExternalChange(e.key, e.newValue);
    });

    if (channel) {
      channel.onmessage = function (ev) {
        if (!ev || !ev.data) return;
        applyExternalChange(ev.data.key, ev.data.value);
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
        writeStorage(key, value);
        if (channel) {
          try { channel.postMessage({ key: key, value: value }); } catch (e) {}
        }
      }
    };
  }

  exposeBridge();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      syncBadges();
      wireReportLinks();
      wireCrossTabSync();
    });
  } else {
    syncBadges();
    wireReportLinks();
    wireCrossTabSync();
  }
})();
