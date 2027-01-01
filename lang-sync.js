(function () {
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

  function getLang() {
    var q = new URLSearchParams(location.search).get("lang");
    var raw = (q || document.documentElement.lang || localStorage.getItem("gsm_yasser_lang") || "ar").toLowerCase();
    if (raw.indexOf("fr") === 0) return "fr";
    if (raw.indexOf("en") === 0) return "en";
    return "ar";
  }

  function apply() {
    var lang = getLang();
    var t = TEXT[lang] || TEXT.ar;
    localStorage.setItem("gsm_yasser_lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    var p = document.getElementById("ys-paid-btn");
    var c = document.getElementById("ys-credits-btn");
    if (p) { p.textContent = t.paid; p.href = "paid-services.html?lang=" + lang; }
    if (c) { c.textContent = t.credits; c.href = "credits-tools.html?lang=" + lang; }

    var path = location.pathname || "";
    if (path.indexOf("paid-services") !== -1 || path.indexOf("credits-tools") !== -1) {
      var back = document.querySelector('a[href^="index.html"]');
      var h1 = document.querySelector("h1");
      var sub = document.querySelector("header p, .subtitle, h1 + p");
      if (back) back.textContent = t.back;
      if (h1) h1.textContent = path.indexOf("credits-tools") !== -1 ? t.creditsTitle : t.paidTitle;
      if (sub) sub.textContent = t.sub;
    }
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("button, a") : null;
    if (!el) return;
    var txt = (el.textContent || "").trim().toLowerCase();
    if (txt === "fr" || txt.indexOf("français") !== -1) { localStorage.setItem("gsm_yasser_lang", "fr"); setTimeout(apply, 100); }
    else if (txt === "en" || txt.indexOf("english") !== -1) { localStorage.setItem("gsm_yasser_lang", "en"); setTimeout(apply, 100); }
    else if (txt.indexOf("عرب") !== -1) { localStorage.setItem("gsm_yasser_lang", "ar"); setTimeout(apply, 100); }
  }, true);

  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.addEventListener("DOMContentLoaded", apply);
  window.addEventListener("load", function () { apply(); setTimeout(apply, 400); });
})();
