/**
 * assistant.js
 * مساعد GSM Assistant — يدعم وضع AI عبر Cloudflare Worker مع العودة التلقائية للرد المحلي.
 */
(function () {
  "use strict";

  const AI_WORKER_URL = "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";
  const WA_NUMBER = "213657241710";
  const AI_TIMEOUT_MS = 20000;
  const MAX_HISTORY = 10;
  const MAX_INPUT_LEN = 500;

  let isAiEnabled = true;
  let chatLang = "ar";
  let isFontLarge = false;
  let isBusy = false;
  let lastUserQuery = "";
  const conversationHistory = [];

  /* ---------- Helpers ---------- */

  function normalizeLang(lang) {
    const val = String(lang || "").trim().toLowerCase();
    return ["ar", "fr", "en"].includes(val) ? val : null;
  }

  function sanitizePhone(num) {
    const digits = String(num || "").replace(/\D+/g, "");
    return digits || "213657241710";
  }

  function getStoredLang() {
    try {
      const saved = normalizeLang(window.localStorage.getItem("gsm_yasser_lang"));
      if (saved) return saved;
    } catch (_) {}
    const docLang = normalizeLang(document.documentElement.getAttribute("lang"));
    return docLang || "ar";
  }

  function t(ar, fr, en) {
    return chatLang === "fr" ? fr : chatLang === "en" ? en : ar;
  }

  function buildWhatsAppOrderUrl(queryText) {
    const safePhone = sanitizePhone(WA_NUMBER);
    const clean = String(queryText || lastUserQuery || "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim()
      .slice(0, 120);

    const header = t(
      "مرحباً GSM Yasser Server، أود طلب تقرير PDF (GSX + Sold By + Repairs) — ادفع بعد استلام التقرير:",
      "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs) — paiement après réception du rapport :",
      "Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs) — pay after receiving the report:"
    );

    const text = clean ? `${header}\n${clean}` : header;
    return `https://wa.me/${safePhone}?text=${encodeURIComponent(text)}`;
  }

  /* ---------- UI ---------- */

  function updateModeUi() {
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const badge = document.getElementById("gsmModeBadge");
    const langTag = document.getElementById("gsmActiveLangTag");
    const input = document.getElementById("gsmChatInput");
    const sendBtn = document.getElementById("gsmChatSendBtn");

    if (langTag) langTag.textContent = chatLang.toUpperCase();

    document.querySelectorAll(".gsm-tr-opt").forEach((opt) => {
      const optLang = normalizeLang(opt.getAttribute("data-chat-lang"));
      opt.classList.toggle("active", optLang === chatLang);
    });

    if (aiBtn) {
      aiBtn.classList.toggle("active", isAiEnabled);
      aiBtn.textContent = isAiEnabled
        ? t("AI نشط", "AI actif", "AI on")
        : t("محلي", "Local", "Local");
    }

    if (badge) {
      badge.textContent = isAiEnabled
        ? t("AI + محلي", "AI + Local", "AI + Local")
        : t("محلي (مجاني)", "Local (gratuit)", "Local (free)");
    }

    if (input) {
      input.placeholder = t(
        "اكتب سؤالك أو أدخل IMEI أو طراز مثل A2848...",
        "Posez votre question ou saisissez IMEI / modèle (ex: A2848)...",
        "Ask a question or enter IMEI / model (e.g. A2848)..."
      );
      input.maxLength = MAX_INPUT_LEN;
    }

    if (sendBtn) {
      sendBtn.textContent = t("إرسال", "Envoyer", "Send");
      sendBtn.disabled = isBusy;
    }

    const panel = document.getElementById("gsmChatPanel");
    if (panel) {
      panel.setAttribute("dir", chatLang === "ar" ? "rtl" : "ltr");
      panel.classList.toggle("gsm-font-large", isFontLarge);
    }

    renderQuickChips();
  }

  function renderQuickChips() {
    const quickBar = document.getElementById("gsmQuickBar");
    if (!quickBar) return;

    const chips =
      chatLang === "fr"
        ? [
            { label: "Où trouver l'IMEI ?", q: "Où trouver l'IMEI ?" },
            { label: "Commander rapport PDF", q: "Comment commander le rapport PDF ?" },
            { label: "Exemple A2848", q: "A2848" }
          ]
        : chatLang === "en"
        ? [
            { label: "Where is IMEI?", q: "Where can I find the IMEI?" },
            { label: "Order PDF Report", q: "How to order the PDF report?" },
            { label: "Example A2848", q: "A2848" }
          ]
        : [
            { label: "أين أجد IMEI؟", q: "أين أجد رقم IMEI؟" },
            { label: "طلب تقرير PDF", q: "كيف أطلب تقرير PDF؟" },
            { label: "مثال A2848", q: "A2848" }
          ];

    const fragment = document.createDocumentFragment();
    chips.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn
