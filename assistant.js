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
      "Bonjour GSM Yasser Server, je souhaite commander le
