/* sample-report-sync.js — GSM Yasser Server (منصة استعلام مستقلة) */
(function () {
  "use strict";

  var DEFAULT_API_BASE = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";
  var DEFAULT_ENDPOINT = "/api/reports";
  var WA_NUMBER = "213657241710";

  var I18N = {
    ar: {
      title: "📄 نموذج تقرير",
      badge: "مثال توضيحي",
      sub: "معاينة لشكل البيانات التي يغطيها الفحص الأولي والتقرير المفصل GSX + Sold By + Repairs المرسل بصيغة PDF — ادفع بعد استلام التقرير.",
      lblModel: "الجهاز / الطراز",
      lblImei: "رقم IMEI (مثال)",
      lblGsx: "بيانات GSX والتغطية",
      lblDelivery: "صيغة التسليم",
      valDelivery: "تقرير PDF عبر WhatsApp — ادفع بعد استلام التقرير",
      note: "ملاحظة: هذه القيم نموذج توضيحي لمنصة استعلام مستقلة وليست فحصاً مباشراً لرقم محدد.",
      orderBtn: "طلب تقرير PDF",
      waMsg: function (service, imei, model) {
        return (
          "مرحباً GSM Yasser Server، أرغب بطلب تقرير PDF (" +
          service +
          ")" +
          (model ? " — الطراز: " + model : "") +
          (imei ? " — IMEI: " + imei : "") +
          " — الدفع بعد استلام التقرير."
        );
      }
    },
    fr: {
      title: "📄 Exemple de rapport",
      badge: "Exemple illustratif",
      sub: "Aperçu des données couvertes par la vérification initiale et le rapport détaillé GSX + Sold By + Repairs envoyé en PDF — paiement après réception.",
      lblModel: "Appareil / Modèle",
      lblImei: "Numéro IMEI (exemple)",
      lblGsx: "Données GSX et couverture",
      lblDelivery: "Mode de livraison",
      valDelivery: "Rapport PDF sur WhatsApp — paiement après réception",
      note: "Remarque : ces valeurs sont un exemple illustratif pour une plateforme de requête indépendante et non un contrôle en direct.",
      orderBtn: "Commander un rapport PDF",
      waMsg: function (service, imei, model) {
        return (
          "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (" +
          service +
          ")" +
          (model ? " — Modèle : " + model : "") +
          (imei ? " — IMEI : " + imei : "") +
          ". Paiement après réception du rapport."
        );
      }
    },
    en: {
      title: "📄 Sample Report",
      badge: "Illustrative Sample",
      sub: "Preview of the information covered by the initial check and detailed GSX + Sold By + Repairs PDF report — pay after receiving the report.",
      lblModel: "Device / Model",
      lblImei: "IMEI Number (sample)",
      lblGsx: "GSX & Coverage Data",
      lblDelivery: "Delivery Format",
      valDelivery: "PDF report via WhatsApp — pay after receiving the report",
      note: "Note: these values are an illustrative sample for an independent query platform, not a live check for a specific number.",
      orderBtn: "Order PDF Report",
      waMsg: function (service, imei, model) {
        return (
          "Hello GSM Yasser Server, I would like to order the PDF report (" +
          service +
          ")" +
          (model ? " — Model: " + model : "") +
          (imei ? " — IMEI: " + imei : "") +
          ". Pay after receiving the report."
        );
      }
    }
  };

  var DEFAULT_SAMPLE = {
    model: "iPhone 15 Pro",
    modelNumber: "A2848",
    imei: "354829104827163",
    gsx: "GSX + Coverage (#6)",
    service: "GSX + Sold By + Repairs"
  };

  var state = {
    endpoint: DEFAULT_ENDPOINT,
    apiBase: DEFAULT_API_BASE,
    sample: Object.assign({}, DEFAULT_SAMPLE),
    initialized: false
  };

  function getLang() {
    try {
      var stored = localStorage.getItem("gsm_yasser_lang") || localStorage.getItem("gsm_lang");
      if (stored && I18N[stored]) return stored;
    } catch (_) {}
    var attr = (document.documentElement.getAttribute("lang") || "ar").toLowerCase().slice(0, 2);
    return I18N[attr] ? attr : "ar";
  }

  function cleanText(val, maxLen) {
    if (val === null || val === undefined) return "";
    var s = String(val).replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "").trim();
    if (typeof maxLen === "number" && maxLen > 0) {
      s = s.slice(0, maxLen);
    }
    return s;
  }

  function sanitizeHttpsBase(rawBase) {
    var candidate = cleanText(rawBase || DEFAULT_API_BASE, 200);
    try {
      var parsed = new URL(candidate);
      if (parsed.protocol === "https:") {
        return parsed.origin + parsed.pathname.replace(/\/+$/, "");
      }
    } catch (_) {}
    return DEFAULT_API_BASE;
  }

  function sanitizeEndpoint(rawEp) {
    var ep = cleanText(rawEp || DEFAULT_ENDPOINT, 120);
    if (!ep) return DEFAULT_ENDPOINT;
    if (/^https?:\/\//i.test(ep)) {
      try {
        var parsedUrl = new URL(ep);
        if (parsedUrl.protocol === "https:") {
          return parsedUrl.toString();
        }
      } catch (_) {}
      return DEFAULT_ENDPOINT;
    }
    var normalized = ep.replace(/^\/+/, "/").replace(/\/{2,}/g, "/");
    return normalized.startsWith("/") ? normalized : "/" + normalized;
  }

  function buildUrl(apiBase, endpoint) {
    var ep = sanitizeEndpoint(endpoint);
    if (/^https:\/\//i.test(ep)) {
      return ep;
    }
    var base = sanitizeHttpsBase(apiBase);
    return base + ep;
  }

  function hasSampleFields(obj) {
    if (!obj || typeof obj !== "object") return false;
    return Boolean(
      obj.model ||
      obj.device ||
      obj.title ||
      obj.imei ||
      obj.sampleImei ||
      obj.sample_imei ||
      obj.gsx ||
      obj.coverage ||
      obj.gsxSummary ||
      obj.gsx_summary ||
      obj.service
    );
  }

  function extractSamplePayload(raw) {
    if (!raw || typeof raw !== "object") return null;
    var item = null;

    if (Array.isArray(raw.reports) && raw.reports.length && hasSampleFields(raw.reports[0])) {
      item = raw.reports[0];
    } else if (Array.isArray(raw.items) && raw.items.length && hasSampleFields(raw.items[0])) {
      item = raw.items[0];
    } else if (Array.isArray(raw.data) && raw.data.length && hasSampleFields(raw.data[0])) {
      item = raw.data[0];
    } else if (raw.sample && typeof raw.sample === "object" && hasSampleFields(raw.sample)) {
      item = raw.sample;
    } else if (raw.report && typeof raw.report === "object" && hasSampleFields(raw.report)) {
      item = raw.report;
    } else if (raw.data && typeof raw.data === "object" && hasSampleFields(raw.data)) {
      item = raw.data;
    } else if (hasSampleFields(raw)) {
      item = raw;
    }

    if (!item || typeof item !== "object") return null;

    var model = cleanText(item.model || item.device || item.title || state.sample.model, 80);
    var modelNumber = cleanText(
      item.modelNumber || item.model_number || item.modelCode || item.model_code || state.sample.modelNumber,
      30
    );
    var imei = cleanText(item.imei || item.sampleImei || item.sample_imei || state.sample.imei, 20);
    var gsx = cleanText(item.gsx || item.coverage || item.gsxSummary || item.gsx_summary || state.sample.gsx, 80);
    var service = cleanText(item.service || state.sample.service, 80) || "GSX + Sold By + Repairs";

    return {
      model: model || DEFAULT_SAMPLE.model,
      modelNumber: modelNumber || DEFAULT_SAMPLE.modelNumber,
      imei: imei || DEFAULT_SAMPLE.imei,
      gsx: gsx || DEFAULT_SAMPLE.gsx,
      service: service
    };
  }

  function renderModelField(box, labelText, model, modelNumber) {
    box.textContent = "";
    var lbl = document.createElement("span");
    lbl.className = "sample-field-label";
    lbl.textContent = labelText;

    var val = document.createElement("span");
    val.className = "sample-field-val";

    var modelSpan = document.createElement("span");
    modelSpan.className = "en-term";
    modelSpan.textContent = model;
    val.appendChild(modelSpan);

    if (modelNumber) {
      val.appendChild(document.createTextNode(" ("));
      var numSpan = document.createElement("span");
      numSpan.className = "ltr-num";
      numSpan.textContent = modelNumber;
      val.appendChild(numSpan);
      val.appendChild(document.createTextNode(")"));
    }

    box.appendChild(lbl);
    box.appendChild(val);
  }

  function renderSimpleField(box, labelText, valueText, isLtrNum) {
    box.textContent = "";
    var lbl = document.createElement("span");
    lbl.className = "sample-field-label";
    lbl.textContent = labelText;

    var val = document.createElement("span");
    val.className = isLtrNum ? "sample-field-val ltr-num" : "sample-field-val";
    val.textContent = valueText;

    box.appendChild(lbl);
    box.appendChild(val);
  }

  function renderSampleReport() {
    var section = document.getElementById("sampleReportSection");
    if (!section) return;

    var lang = getLang();
    var dict = I18N[lang] || I18N.ar;
    var s = state.sample;

    var titleEl = document.getElementById("sampleReportTitle");
    var badgeEl = document.getElementById("sampleReportBadge");
    var subEl = document.getElementById("sampleReportSub");
    var noteEl = document.getElementById("sampleReportNote");
    var orderBtnLabel = document.getElementById("sampleOrderBtnLabel");

    if (titleEl) titleEl.textContent = dict.title;
    if (badgeEl) badgeEl.textContent = dict.badge;
    if (subEl) subEl.textContent = dict.sub;
    if (noteEl) noteEl.textContent = dict.note;
    if (orderBtnLabel) orderBtnLabel.textContent = dict.orderBtn;

    var preview = section.querySelector(".sample-report-preview");
    if (preview) {
      var boxes = preview.querySelectorAll(".sample-field-box");
      if (boxes[0]) renderModelField(boxes[0], dict.lblModel, s.model, s.modelNumber);
      if (boxes[1]) renderSimpleField(boxes[1], dict.lblImei, s.imei, true);
      if (boxes[2]) renderSimpleField(boxes[2], dict.lblGsx, s.gsx, false);
      if (boxes[3]) renderSimpleField(boxes[3], dict.lblDelivery, dict.valDelivery, false);
    }

    var waAnchor = section.querySelector("a.wa-btn");
    if (waAnchor) {
      var inputEl = document.getElementById("imeiInput") || document.getElementById("imei-input");
      var currentInputImei = cleanText(inputEl && inputEl.value, 25);
      var targetImei = currentInputImei || s.imei;
      var msg = dict.waMsg(s.service, targetImei, s.model);
      waAnchor.setAttribute("href", "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(msg));
    }
  }

  function fetchLatestSample() {
    var url = buildUrl(state.apiBase, state.endpoint);
    if (typeof fetch !== "function") {
      renderSampleReport();
      return Promise.resolve(state.sample);
    }

    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function () {
        controller.abort();
      }, 6000);
    }

    return fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res || !res.ok) return null;
        return res.json().catch(function () {
          return null;
        });
      })
      .then(function (json) {
        var parsed = extractSamplePayload(json);
        if (parsed) {
          state.sample = parsed;
        }
        renderSampleReport();
        return state.sample;
      })
      .catch(function (err) {
        console.warn("SampleReportSync fetch fallback:", err);
        renderSampleReport();
        return state.sample;
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
  }

  function bindEvents() {
    if (state.initialized) return;
    state.initialized = true;

    window.addEventListener("storage", function (e) {
      if (
        !e ||
        !e.key ||
        e.key === "gsm_lang" ||
        e.key === "gsm_yasser_lang" ||
        e.key === "gsm_theme" ||
        e.key === "gsm_yasser_theme"
      ) {
        renderSampleReport();
      }
    });

    window.addEventListener("gsm:langchange", renderSampleReport);
    window.addEventListener("gsm:themechange", renderSampleReport);

    document.addEventListener("click", function (e) {
      var langBtn = e.target && e.target.closest ? e.target.closest("[data-lang]") : null;
      if (langBtn) {
        setTimeout(renderSampleReport, 0);
      }
    });

    document.addEventListener("input", function (e) {
      var target = e.target;
      if (target && (target.id === "imeiInput" || target.id === "imei-input")) {
        renderSampleReport();
      }
    });
  }

  function init(options) {
    if (options && typeof options === "object") {
      if (options.endpoint) state.endpoint = sanitizeEndpoint(options.endpoint);
      if (options.apiBase) state.apiBase = sanitizeHttpsBase(options.apiBase);
    }
    bindEvents();
    renderSampleReport();
    return fetchLatestSample();
  }

  window.SampleReportSync = {
    init: init,
    refresh: fetchLatestSample,
    render: renderSampleReport
  };
})();
