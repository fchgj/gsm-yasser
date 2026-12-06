/**
 * header-controls.js
 * تحكم مستقل ومؤمّن في أزرار الهيدر للملف الرئيسي (index.html):
 * - تبديل اللغة (AR / FR / EN) وتحديث الاتجاه (RTL / LTR) والنصوص والقائمة
 * - تبديل السمة (داكن / فاتح) وحفظها في localStorage
 * - فتح وإغلاق القائمة المنسدلة (#headerDropdownMenu) بأمان على الهاتف والحاسوب
 */
(function () {
  "use strict";

  const THEME_STORAGE_KEY = "gsm_yasser_theme";
  const LANG_STORAGE_KEY = "gsm_yasser_lang";

  const I18N = {
    ar: {
      themeDark: "داكن",
      themeLight: "فاتح",
      drawerLabel: "القائمة",
      heroKicker: "مرحباً بكم في",
      heroSub: "فحص شامل لهاتف iPhone — منصة استعلام مستقلة وطلب تقارير PDF عبر WhatsApp (ادفع بعد استلام التقرير)",
      heroJump: "انتقل إلى نموذج فحص رقم IMEI",
      heroSample: "نموذج تقرير",
      perk1: "فحص سريع وآمن",
      perk2: "نتائج دقيقة وموثوقة",
      perk3: "دعم متعدد اللغات",
      featuredTitle: "★ خدماتنا المميزة",
      orderBtn: "طلب الخدمة",
      trust1: "سرعة في الإنجاز",
      trust2: "أمان تام لبياناتك",
      trust3: "دعم فني متميز",
      trust4: "خدمة احترافية",
      contactWa: "تواصل معنا",
      freeTitle: "فحص مجاني",
      freeBadge: "مجاني 100%",
      freeSub: "أدخل رقم IMEI أو بادئة TAC أو رقم الطراز واضغط على فحص مجاني لعرض المعلومات الأولية",
      freePlaceholder: "أدخل رقم IMEI أو TAC أو رقم الطراز (مثال: A2848)",
      freeBtn: "فحص مجاني",
      paidTitle: "خدمات الفحص المدفوعة",
      paidSubText: "اطلب الفحص المدفوع عبر WhatsApp مع إرسال تقرير PDF — ادفع بعد استلام التقرير",
      sampleTitle: "📄 نموذج تقرير",
      sampleBadge: "مثال توضيحي",
      sampleSub: "معاينة لشكل البيانات التي يغطيها الفحص الأولي والتقرير المفصل GSX + Sold By + Repairs المرسل بصيغة PDF — ادفع بعد استلام التقرير.",
      sampleDelivery: "تقرير PDF عبر WhatsApp — ادفع بعد استلام التقرير",
      sampleNote: "ملاحظة: القيم أعلاه نموذج عرض توضيحي وليس فحصاً حياً لرقم محدد.",
      sampleOrder: "طلب تقرير PDF",
      menuCheck: "🔍 فحص واستعلام رقم IMEI",
      menuServices: "📱 خدمات iPhone و IMEI",
      menuSampleReport: "📄 نموذج تقرير",
      menuNews: "📰 أخبار iPhone",
      menuSteps: "❓ خطوات الاستخدام",
      menuAds: "📣 الإعلانات",
      menuReportPage: "📑 صفحة التقرير",
      menuFaq: "🤖 المساعد الذكي",
      menuPayment: "💳 طرق الدفع والتواصل",
      menuAlertsHistory: "🔔 التنبيهات / سجل الفحوصات",
      menuLegal: "⚖️ إخلاء المسؤولية والشروط",
      menuAccount: "👤 حساب"
    },
    fr: {
      themeDark: "Sombre",
      themeLight: "Clair",
      drawerLabel: "Menu",
      heroKicker: "Bienvenue sur",
      heroSub: "Vérification complète iPhone — plateforme de consultation indépendante et rapports PDF via WhatsApp (paiement après réception du rapport)",
      heroJump: "Aller au formulaire de vérification IMEI",
      heroSample: "Exemple de rapport",
      perk1: "Rapide et sécurisé",
      perk2: "Résultats fiables",
      perk3: "Support multilingue",
      featuredTitle: "★ Nos services phares",
      orderBtn: "Commander",
      trust1: "Exécution rapide",
      trust2: "Données protégées",
      trust3: "Support réactif",
      trust4: "Service professionnel",
      contactWa: "Contactez-nous",
      freeTitle: "Vérification gratuite",
      freeBadge: "100% Gratuit",
      freeSub: "Entrez un IMEI, un préfixe TAC ou un numéro de modèle puis cliquez pour afficher les informations initiales",
      freePlaceholder: "Entrez IMEI, TAC ou modèle (ex. : A2848)",
      freeBtn: "Vérification gratuite",
      paidTitle: "Services de vérification payants",
      paidSubText: "Commandez via WhatsApp avec envoi du rapport PDF — paiement après réception du rapport",
      sampleTitle: "📄 Exemple de rapport",
      sampleBadge: "Aperçu",
      sampleSub: "Aperçu des données couvertes par la vérification initiale et le rapport détaillé GSX + Sold By + Repairs au format PDF — paiement après réception du rapport.",
      sampleDelivery: "Rapport PDF via WhatsApp — paiement après réception du rapport",
      sampleNote: "Remarque : les valeurs ci-dessus sont un exemple illustratif et non un contrôle en direct.",
      sampleOrder: "Commander un rapport PDF",
      menuCheck: "🔍 Vérification IMEI",
      menuServices: "📱 Services iPhone & IMEI",
      menuSampleReport: "📄 Exemple de rapport",
      menuNews: "📰 Actualités iPhone",
      menuSteps: "❓ Étapes d'utilisation",
      menuAds: "📣 Annonces",
      menuReportPage: "📑 Page du rapport",
      menuFaq: "🤖 Assistant intelligent",
      menuPayment: "💳 Paiement & contact",
      menuAlertsHistory: "🔔 Alertes / Historique",
      menuLegal: "⚖️ Mentions & conditions",
      menuAccount: "👤 Compte"
    },
    en: {
      themeDark: "Dark",
      themeLight: "Light",
      drawerLabel: "Menu",
      heroKicker: "Welcome to",
      heroSub: "Complete iPhone check — independent lookup platform and PDF reports via WhatsApp (pay after receiving the report)",
      heroJump: "Jump to IMEI Check Form",
      heroSample: "Sample Report",
      perk1: "Fast & Secure",
      perk2: "Accurate Results",
      perk3: "Multi-Language Support",
      featuredTitle: "★ Featured Services",
      orderBtn: "Order Service",
      trust1: "Fast Turnaround",
      trust2: "Data Privacy",
      trust3: "Dedicated Support",
      trust4: "Reliable Service",
      contactWa: "Contact Us",
      freeTitle: "Free Check",
      freeBadge: "100% Free",
      freeSub: "Enter an IMEI, TAC prefix, or model number and click Free Check to view initial details",
      freePlaceholder: "Enter IMEI, TAC, or Model (e.g., A2848)",
      freeBtn: "Free Check",
      paidTitle: "Paid Check Services",
      paidSubText: "Order via WhatsApp with PDF report delivery — pay after receiving the report",
      sampleTitle: "📄 Sample Report",
      sampleBadge: "Demo Preview",
      sampleSub: "Preview of data covered by the initial check and detailed GSX + Sold By + Repairs PDF report — pay after receiving the report.",
      sampleDelivery: "PDF report via WhatsApp — pay after receiving the report",
      sampleNote: "Note: The values above are a sample preview, not a live lookup.",
      sampleOrder: "Order PDF Report",
      menuCheck: "🔍 IMEI Lookup & Check",
      menuServices: "📱 iPhone & IMEI Services",
      menuSampleReport: "📄 Sample Report",
      menuNews: "📰 iPhone News",
      menuSteps: "❓ How to Use",
      menuAds: "📣 Ads",
      menuReportPage: "📑 Report Page",
      menuFaq: "🤖 Smart Assistant",
      menuPayment: "💳 Payment & Contact",
      menuAlertsHistory: "🔔 Alerts / Check History",
      menuLegal: "⚖️ Legal & Terms",
      menuAccount: "👤 Account"
    }
  };

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function getSavedTheme() {
    const saved = readStorage(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    const attr = document.documentElement.getAttribute("data-theme");
    return attr === "light" ? "light" : "dark";
  }

  function getSavedLang() {
    const saved = readStorage(LANG_STORAGE_KEY);
    if (saved && I18N[saved]) return saved;
    const attr = (document.documentElement.getAttribute("lang") || "ar").toLowerCase();
    return I18N[attr] ? attr : "ar";
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && typeof value === "string") {
      el.textContent = value;
    }
  }

  function setMenuLabel(id, value) {
    const item = document.getElementById(id);
    if (!item || typeof value !== "string") return;
    const firstSpan = item.querySelector("span:first-child");
    if (firstSpan) {
      firstSpan.textContent = value;
    }
  }

  function syncThemeVisuals(theme, lang) {
    const normalizedTheme = theme === "light" ? "light" : "dark";
    const dict = I18N[lang] || I18N.ar;

    document.documentElement.setAttribute("data-theme", normalizedTheme);
    writeStorage(THEME_STORAGE_KEY, normalizedTheme);

    const iconEl = document.getElementById("themeIcon");
    const textEl = document.getElementById("themeText");
    if (iconEl) iconEl.textContent = normalizedTheme === "light" ? "🌙" : "☀️";
    if (textEl) textEl.textContent = normalizedTheme === "light" ? dict.themeLight : dict.themeDark;

    const thumbEl = document.querySelector(".theme-switch-thumb");
    if (thumbEl) {
      const isRtl = document.documentElement.getAttribute("dir") === "rtl";
      if (normalizedTheme === "light") {
        thumbEl.style.transform = isRtl ? "translateX(-11px)" : "translateX(11px)";
      } else {
        thumbEl.style.transform = "translateX(0px)";
      }
    }

    const turnstileEl = document.getElementById("gsmTurnstileContainer");
    if (turnstileEl) {
      turnstileEl.setAttribute("data-theme", normalizedTheme);
    }

    try {
      window.dispatchEvent(new CustomEvent("gsm:themechange", { detail: { theme: normalizedTheme } }));
    } catch (_) {}
  }

  function applyTheme(theme) {
    syncThemeVisuals(theme, getSavedLang());
  }

  function updatePaidSubText(text) {
    const paidSub = document.getElementById("paidSub");
    if (!paidSub) return;

    const firstSpan = paidSub.querySelector("span:not(.ltr-num)");
    if (firstSpan) {
      firstSpan.textContent = text;
      return;
    }

    const ltrSpan = paidSub.querySelector(".ltr-num");
    const phoneText = ltrSpan ? ltrSpan.textContent : "+213657241710";
    paidSub.textContent = `${text} ${phoneText}`.trim();
  }

  function applyLanguage(lang) {
    const normalizedLang = I18N[lang] ? lang : "ar";
    const isRtl = normalizedLang === "ar";
    const dict = I18N[normalizedLang];

    document.documentElement.setAttribute("lang", normalizedLang);
    document.documentElement.setAttribute("dir", isRtl ? "rtl" : "ltr");
    writeStorage(LANG_STORAGE_KEY, normalizedLang);

    document.querySelectorAll(".lang-pill-btn[data-lang]").forEach((btn) => {
      const active = btn.getAttribute("data-lang") === normalizedLang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    setText("drawerOpenLabel", dict.drawerLabel);
    setText("heroKicker", dict.heroKicker);
    setText("mainSub", dict.heroSub);
    setText("heroJumpBtnText", dict.heroJump);
    setText("heroSampleBtnText", dict.heroSample);
    setText("perk1", dict.perk1);
    setText("perk2", dict.perk2);
    setText("perk3", dict.perk3);
    setText("featuredStripTitle", dict.featuredTitle);
    setText("trust1", dict.trust1);
    setText("trust2", dict.trust2);
    setText("trust3", dict.trust3);
    setText("trust4", dict.trust4);
    setText("trustWaLabel", dict.contactWa);
    setText("freeTitle", dict.freeTitle);
    setText("freeBadgeText", dict.freeBadge);
    setText("freeSub", dict.freeSub);
    setText("freeCheckBtnText", dict.freeBtn);
    setText("paidTitle", dict.paidTitle);
    setText("sampleReportTitle", dict.sampleTitle);
    setText("sampleReportBadge", dict.sampleBadge);
    setText("sampleReportSub", dict.sampleSub);
    setText("sampleValDelivery", dict.sampleDelivery);
    setText("sampleReportNote", dict.sampleNote);
    setText("sampleOrderBtnLabel", dict.sampleOrder);

    setMenuLabel("menuCheck", dict.menuCheck);
    setMenuLabel("menuServices", dict.menuServices);
    setMenuLabel("menuSampleReport", dict.menuSampleReport);
    setMenuLabel("menuNews", dict.menuNews);
    setMenuLabel("menuSteps", dict.menuSteps);
    setMenuLabel("menuAds", dict.menuAds);
    setMenuLabel("menuReportPage", dict.menuReportPage);
    setMenuLabel("menuFaq", dict.menuFaq);
    setMenuLabel("menuPayment", dict.menuPayment);
    setMenuLabel("menuAlertsHistory", dict.menuAlertsHistory);
    setMenuLabel("menuLegal", dict.menuLegal);
    setMenuLabel("menuAccount", dict.menuAccount);

    updatePaidSubText(dict.paidSubText);

    document.querySelectorAll(".mini-order-label").forEach((el) => {
      el.textContent = dict.orderBtn;
    });

    const imeiInput = document.getElementById("imeiInput");
    if (imeiInput) {
      imeiInput.setAttribute("placeholder", dict.freePlaceholder);
    }

    const turnstileEl = document.getElementById("gsmTurnstileContainer");
    if (turnstileEl) {
      turnstileEl.setAttribute("data-language", normalizedLang);
    }

    syncThemeVisuals(getSavedTheme(), normalizedLang);

    if (typeof window.onGsmLanguageChange === "function") {
      try {
        window.onGsmLanguageChange(normalizedLang);
      } catch (_) {}
    }

    try {
      window.dispatchEvent(new CustomEvent("gsm:langchange", { detail: { lang: normalizedLang } }));
    } catch (_) {}
  }

  function setDrawerOpen(isOpen) {
    const drawerBtn = document.getElementById("drawerOpenBtn");
    const menu = document.getElementById("headerDropdownMenu");
    if (!drawerBtn || !menu) return;

    const openState = Boolean(isOpen);
    menu.classList.toggle("open", openState);
    drawerBtn.setAttribute("aria-expanded", String(openState));

    if (openState) {
      const rect = drawerBtn.getBoundingClientRect();
      const isRtl = document.documentElement.getAttribute("dir") === "rtl";
      menu.style.display = "flex";
      menu.style.position = "fixed";
      menu.style.top = `${Math.max(52, Math.round(rect.bottom + 6))}px`;
      menu.style.zIndex = "99999";
      menu.style.opacity = "1";
      menu.style.visibility = "visible";
      menu.style.maxHeight = "75vh";
      menu.style.overflowY = "auto";
      if (isRtl) {
        menu.style.left = "12px";
        menu.style.right = "auto";
      } else {
        menu.style.right = "12px";
        menu.style.left = "auto";
      }
    } else {
      menu.style.display = "none";
    }
  }

  function bindDirectDrawer() {
    const drawerBtn = document.getElementById("drawerOpenBtn");
    const menu = document.getElementById("headerDropdownMenu");
    if (!drawerBtn || !menu) return;

    if (!menu.dataset.hcDrawerInit) {
      menu.dataset.hcDrawerInit = "1";
      setDrawerOpen(false);
    }

    if (!drawerBtn.dataset.drawerDirect) {
      drawerBtn.dataset.drawerDirect = "1";
      drawerBtn.addEventListener(
        "pointerdown",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const open = !menu.classList.contains("open");
          setDrawerOpen(open);
        },
        true
      );
    }

    if (!menu.dataset.drawerMenuDirect) {
      menu.dataset.drawerMenuDirect = "1";
      menu.addEventListener("pointerdown", function (e) {
        e.stopPropagation();
      });

      menu.addEventListener("click", function (e) {
        e.stopPropagation();
        const item = e.target.closest("a, button");
        if (item) {
          window.setTimeout(() => setDrawerOpen(false), 70);
        }
      });
    }
  }

  function attachListeners() {
    const themeBtn = document.getElementById("themeToggle");
    if (themeBtn && !themeBtn.dataset.hcBound) {
      themeBtn.dataset.hcBound = "1";
      themeBtn.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          const nextTheme = getSavedTheme() === "light" ? "dark" : "light";
          applyTheme(nextTheme);
        },
        true
      );
    }

    document.querySelectorAll(".lang-pill-btn[data-lang]").forEach((btn) => {
      if (btn.dataset.hcBound) return;
      btn.dataset.hcBound = "1";
      btn.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          const targetLang = btn.getAttribute("data-lang") || "ar";
          applyLanguage(targetLang);
        },
        true
      );
    });

    bindDirectDrawer();

    if (!document.documentElement.dataset.hcDocBound) {
      document.documentElement.dataset.hcDocBound = "1";
      document.addEventListener("pointerdown", (e) => {
        const currentMenu = document.getElementById("headerDropdownMenu");
        const currentBtn = document.getElementById("drawerOpenBtn");
        if (!currentMenu || !currentMenu.classList.contains("open")) return;
        if (currentMenu.contains(e.target) || (currentBtn && currentBtn.contains(e.target))) {
          return;
        }
        setDrawerOpen(false);
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          setDrawerOpen(false);
        }
      });
    }
  }

  function init() {
    attachListeners();
    applyLanguage(getSavedLang());
    window.addEventListener("load", function () {
      attachListeners();
      applyLanguage(getSavedLang());
      applyTheme(getSavedTheme());
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.HeaderControls = {
    applyTheme,
    applyLanguage,
    setDrawerOpen,
    rebind: attachListeners
  };
})();
