(function () {
  "use strict";

  var TEXT = {
    ar: {
      paid: "خدمات آيفون المدفوعة",
      credits: "برامج وكريديت مدفوعة",
      back: "← العودة إلى الرئيسية",
      paidTitle: "خدمات آيفون المدفوعة",
      creditsTitle: "برامج وكريديت مدفوعة",
      sub: "اختر من الجدول للطلب عبر واتساب — ادفع بعد استلام التقرير"
    },
    fr: {
      paid: "Services iPhone payants",
      credits: "Logiciels et crédits payants",
      back: "← Retour à l'accueil",
      paidTitle: "Services iPhone payants",
      creditsTitle: "Logiciels et crédits payants",
      sub: "Choisissez pour commander sur WhatsApp — Payez après réception du rapport"
    },
    en: {
      paid: "Paid iPhone Services",
      credits: "Paid Software & Credits",
      back: "← Back to Home",
      paidTitle: "Paid iPhone Services",
      creditsTitle: "Paid Software & Credits",
      sub: "Choose to order via WhatsApp — Pay after receiving the report"
    }
  };

  var applying = false;
  var lastAppliedKey = "";

  function normalizeLang(raw) {
    var v = String(raw || "").toLowerCase();
    if (v.indexOf("fr") === 0) return "fr";
    if (v.indexOf("en") === 0) return "en";
    return "ar";
  }

  function getLang() {
    var q = new URLSearchParams(location.search).get("lang");
    var raw =
      q ||
      localStorage.getItem("gsm_lang") ||
      localStorage.getItem("gsm_yasser_lang") ||
      document.documentElement.lang ||
      "ar";
    return normalizeLang(raw);
  }

  function apply(force) {
    if (applying) return;
    var lang = getLang();
    var path = location.pathname || "";
    var key = lang + "|" + path;
    if (!force && key === lastAppliedKey) return;

    applying = true;
    try {
      var t = TEXT[lang] || TEXT.ar;
      try {
        localStorage.setItem("gsm_lang", lang);
        localStorage.setItem("gsm_yasser_lang", lang);
      } catch (_) {}

      if (document.documentElement.lang !== lang) {
        document.documentElement.lang = lang;
      }
      var dir = lang === "ar" ? "rtl" : "ltr";
      if (document.documentElement.dir !== dir) {
        document.documentElement.dir = dir;
      }

      var p = document.getElementById("ys-paid-btn");
      var c = document.getElementById("ys-credits-btn");
      if (p) {
        p.textContent = t.paid;
        p.href = "paid-services.html?lang=" + lang;
      }
      if (c) {
        c.textContent = t.credits;
        c.href = "credits-tools.html?lang=" + lang;
      }

      if (path.indexOf("paid-services") !== -1 || path.indexOf("credits-tools") !== -1) {
        var back = document.querySelector('a[href^="index.html"]');
        var h1 = document.querySelector("h1");
        var sub = document.querySelector("header p, .subtitle, h1 + p");
        if (back) back.textContent = t.back;
        if (h1) h1.textContent = path.indexOf("credits-tools") !== -1 ? t.creditsTitle : t.paidTitle;
        if (sub) sub.textContent = t.sub;
      }

      lastAppliedKey = key;
    } finally {
      applying = false;
    }
  }

  document.addEventListener(
    "click",
    function (e) {
      var el = e.target && e.target.closest ? e.target.closest("button, a") : null;
      if (!el) return;

      var explicitLang = el.getAttribute("data-lang");
      var txt = (el.textContent || "").trim().toLowerCase();
      var chosen = null;

      if (explicitLang) chosen = normalizeLang(explicitLang);
      else if (txt === "fr" || txt.indexOf("français") !== -1) chosen = "fr";
      else if (txt === "en" || txt.indexOf("english") !== -1) chosen = "en";
      else if (txt.indexOf("عرب") !== -1) chosen = "ar";

      if (chosen) {
        try {
          localStorage.setItem("gsm_lang", chosen);
          localStorage.setItem("gsm_yasser_lang", chosen);
        } catch (_) {}
        setTimeout(function () { apply(true); }, 60);
      }
    },
    true
  );

  window.addEventListener("storage", function (e) {
    if (e.key === "gsm_lang" || e.key === "gsm_yasser_lang") {
      apply(true);
    }
  });

  if (document.documentElement) {
    new MutationObserver(function () {
      apply(false);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { apply(true); });
  } else {
    apply(true);
  }
  window.addEventListener("load", function () {
    apply(true);
    setTimeout(function () { apply(true); }, 300);
  });
})();
