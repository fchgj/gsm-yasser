/* gsm-bridge.js — GSM Yasser Server (منصة استعلام مستقلة) */
(function (global) {
  "use strict";

  var LANG_KEY = "gsm_yasser_lang";
  var THEME_KEY = "gsm_yasser_theme";
  var CHANNEL_NAME = "gsm-yasser-sync";
  var WORKER_URL = "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";
  var sharedChannel = null;

  function read(key, fallback) {
    try {
      var val = global.localStorage.getItem(key);
      return val !== null && val !== "" ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function getChannel() {
    if (sharedChannel) return sharedChannel;
    try {
      if (typeof global.BroadcastChannel === "function") {
        sharedChannel = new global.BroadcastChannel(CHANNEL_NAME);
      }
    } catch (_) {
      sharedChannel = null;
    }
    return sharedChannel;
  }

  function notifyUi(kind, value) {
    try {
      if (kind === "lang") {
        global.dispatchEvent(new CustomEvent("gsm:langchange", { detail: { lang: value } }));
        if (global.HeaderControls && typeof global.HeaderControls.applyLanguage === "function") {
          global.HeaderControls.applyLanguage(value);
        }
      } else if (kind === "theme") {
        global.dispatchEvent(new CustomEvent("gsm:themechange", { detail: { theme: value } }));
        if (global.HeaderControls && typeof global.HeaderControls.applyTheme === "function") {
          global.HeaderControls.applyTheme(value);
        }
      }
      if (global.SampleReportSync && typeof global.SampleReportSync.render === "function") {
        global.SampleReportSync.render();
      }
    } catch (_) {}
  }

  function applyDomLanguage(lang) {
    if (["ar", "fr", "en"].indexOf(lang) === -1) return;
    var root = global.document && global.document.documentElement;
    if (!root) return;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
  }

  function applyDomTheme(theme) {
    if (theme !== "dark" && theme !== "light") return;
    var root = global.document && global.document.documentElement;
    if (!root) return;
    root.dataset.theme = theme;
    root.setAttribute("data-theme", theme);
  }

  function write(key, value, emitSync) {
    try {
      global.localStorage.setItem(key, value);
    } catch (_) {}

    if (emitSync !== false) {
      var ch = getChannel();
      if (ch) {
        try {
          ch.postMessage({ key: key, value: value });
        } catch (_) {}
      }
    }
  }

  function setLanguage(lang) {
    if (["ar", "fr", "en"].indexOf(lang) === -1) return;
    applyDomLanguage(lang);
    write(LANG_KEY, lang, true);
    notifyUi("lang", lang);
  }

  function setTheme(theme) {
    if (theme !== "dark" && theme !== "light") return;
    applyDomTheme(theme);
    write(THEME_KEY, theme, true);
    notifyUi("theme", theme);
  }

  function applySavedPreferences() {
    var lang = read(LANG_KEY, "ar");
    var theme = read(THEME_KEY, "dark");
    applyDomLanguage(["ar", "fr", "en"].indexOf(lang) !== -1 ? lang : "ar");
    applyDomTheme(theme === "light" ? "light" : "dark");
  }

  applySavedPreferences();

  var incomingChannel = getChannel();
  if (incomingChannel) {
    incomingChannel.onmessage = function (event) {
      var data = event && event.data ? event.data : {};
      if (data.key === LANG_KEY && ["ar", "fr", "en"].indexOf(data.value) !== -1) {
        applyDomLanguage(data.value);
        notifyUi("lang", data.value);
      } else if (data.key === THEME_KEY && (data.value === "dark" || data.value === "light")) {
        applyDomTheme(data.value);
        notifyUi("theme", data.value);
      }
    };
  }

  function submitOrder(payload, workerUrl) {
    var endpoint = workerUrl || WORKER_URL;
    var bodyData = {
      customer_name: String((payload && payload.customer_name) || "").trim(),
      contact_info: String((payload && payload.contact_info) || "").trim(),
      service_type: String((payload && payload.service_type) || "").trim(),
      imei: String((payload && payload.imei) || "").trim(),
      notes: String((payload && payload.notes) || "").trim()
    };

    if (!bodyData.service_type) {
      return Promise.reject(new Error("نوع الخدمة (service_type) مطلوب."));
    }

    return fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(bodyData)
    }).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok || !data || data.ok !== true) {
          throw new Error((data && data.error) || "تعذر حفظ الطلب في قاعدة البيانات.");
        }
        return data;
      });
    });
  }

  function extractFormPayload(form) {
    function pickValue(names) {
      for (var i = 0; i < names.length; i++) {
        var el = form.querySelector('[name="' + names[i] + '"], #' + names[i]);
        if (el && typeof el.value === "string" && el.value.trim() !== "") {
          return el.value.trim();
        }
      }
      return "";
    }

    return {
      customer_name: pickValue(["customer_name", "name", "customerName", "full_name"]),
      contact_info: pickValue(["contact_info", "contact", "phone", "whatsapp", "email"]),
      service_type: pickValue(["service_type", "service", "serviceType", "report_type"]),
      imei: pickValue(["imei", "device_imei", "serial"]),
      notes: pickValue(["notes", "note", "message", "details"])
    };
  }

  function bindAutoForms() {
    var doc = global.document;
    if (!doc || typeof doc.addEventListener !== "function") return;

    doc.addEventListener("submit", function (event) {
      var form = event.target;
      if (!form || !form.matches || !form.matches("[data-gsm-order-form]")) return;

      event.preventDefault();
      var payload = extractFormPayload(form);
      var submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      submitOrder(payload)
        .then(function (res) {
          global.dispatchEvent(new CustomEvent("gsm:order:success", { detail: res }));
          if (submitBtn) submitBtn.disabled = false;
        })
        .catch(function (err) {
          global.dispatchEvent(new CustomEvent("gsm:order:error", { detail: { error: err.message } }));
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  if (global.document && global.document.readyState === "loading") {
    global.document.addEventListener("DOMContentLoaded", bindAutoForms);
  } else {
    bindAutoForms();
  }

  global.GSMBridge = {
    setLanguage: setLanguage,
    setTheme: setTheme,
    applySavedPreferences: applySavedPreferences,
    submitOrder: submitOrder
  };
})(window);
