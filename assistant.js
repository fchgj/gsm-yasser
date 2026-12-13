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

  /* ---------- Mobile on-screen debug (افتح الموقع مع ?gsmdebug=1) ---------- */

  const DBG_KEY = "gsm_dbg_log";

  function dbgEnabled() {
    try {
      if (/[?&]gsmdebug=1/.test(location.search)) sessionStorage.setItem("gsm_dbg_on", "1");
      if (/[?&]gsmdebug=0/.test(location.search)) sessionStorage.removeItem("gsm_dbg_on");
      return sessionStorage.getItem("gsm_dbg_on") === "1";
    } catch (_) {
      return false;
    }
  }

  function renderDbg() {
    const el = document.getElementById("gsmDbgBox");
    if (!el) return;
    try {
      const pre = el.querySelector("pre");
      pre.textContent = JSON.parse(sessionStorage.getItem(DBG_KEY) || "[]").join("\n");
      pre.scrollTop = pre.scrollHeight;
    } catch (_) {}
  }

  function dbg(msg) {
    try {
      if (sessionStorage.getItem("gsm_dbg_on") !== "1") return;
      const arr = JSON.parse(sessionStorage.getItem(DBG_KEY) || "[]");
      arr.push(new Date().toLocaleTimeString() + " " + String(msg).slice(0, 200));
      while (arr.length > 40) arr.shift();
      sessionStorage.setItem(DBG_KEY, JSON.stringify(arr));
      renderDbg();
    } catch (_) {}
  }

  function setupDebug() {
    if (!dbgEnabled()) return;

    window.addEventListener("error", (e) => dbg("ERROR: " + e.message));
    window.addEventListener("unhandledrejection", (e)
