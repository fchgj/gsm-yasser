/**
 * assistant.js (v6 — AI يعمل عبر gsm-yasser-ai + POST فقط)
 * GSM Assistant — GSM Yasser Server
 *
 * - زر أزرق عائم (#gsmFab) يُنشأ تلقائياً
 * - لوحة شات متناسقة مع الموقع
 * - حفظ المحادثة + إشعار صوتي + لغات AR/FR/EN
 * - AI عبر https://gsm-yasser-ai.yasserkhelifi125.workers.dev (POST)
 * - اختبار: ?gsmdebug=1
 */
(function () {
  "use strict";

  if (window.__GSM_V6__) return;
  window.__GSM_V6__ = true;

  /* ================= الإعدادات ================= */

  const AI_URL = "https://gsm-yasser-ai.yasserkhelifi125.workers.dev";
  const WA_NUM = "213657241710";
  const TG_BOT = "https://t.me/YASSERGSMBOT";

  const ATTEMPT_TIMEOUTS = [15000, 10000, 10000];
  const MAX_HISTORY = 10;
  const MAX_INPUT_LEN = 500;

  const LS_LANG = "gsm_yasser_lang";
  const LS_CHAT = "gsm_chat_history";
  const LS_SOUND = "gsm_chat_sound";
  const LS_AI = "gsm_chat_ai";
  const DBG_KEY = "gsm_dbg_log";

  /* ================= الحالة ================= */

  let isAiEnabled = true;
  let chatLang = "ar";
  let isFontLarge = false;
  let isSoundOn = true;
  let isBusy = false;
  let lastUserQuery = "";
  let lastAiError = "";
  let audioCtx = null;
  const conversationHistory = [];
  const refs = { ready: false };

  /* ================= أدوات ================= */

  const $ = (id) => document.getElementById(id);
  const textOf = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();

  function normalizeLang(lang) {
    const v = String(lang || "").trim().toLowerCase().slice(0, 2);
    return ["ar", "fr", "en"].includes(v) ? v : null;
  }

  function sanitizePhone(num) {
    const d = String(num || "").replace(/\D+/g, "");
    return d.length >= 8 ? d : "213657241710";
  }

  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (_) {}
  }

  function getStoredLang() {
    const saved = normalizeLang(lsGet(LS_LANG, ""));
    if (saved) return saved;
    return normalizeLang(document.documentElement.getAttribute("lang")) || "ar";
  }

  function t(ar, fr, en) {
    return chatLang === "fr" ? fr : chatLang === "en" ? en : ar;
  }

  function stopEvent(e) {
    if (!e) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }

  /* ================= فحص ================= */

  function readDbg() {
    try {
      const v = JSON.parse(sessionStorage.getItem(DBG_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (_) {
      return [];
    }
  }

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
    const box = $("gsmDbgBox");
    if (!box) return;
    const pre = box.querySelector("pre");
    if (!pre) return;
    pre.textContent = readDbg().join("\n");
    pre.scrollTop = pre.scrollHeight;
  }

  function dbg(msg) {
    try {
      if (sessionStorage.getItem("gsm_dbg_on") !== "1") return;
      const arr = readDbg();
      arr.push(new Date().toLocaleTimeString() + " " + String(msg).slice(0, 220));
      while (arr.length > 40) arr.shift();
      sessionStorage.setItem(DBG_KEY, JSON.stringify(arr));
      renderDbg();
    } catch (_) {}
  }

  function setupDebug() {
    if (!dbgEnabled() || $("gsmDbgBox")) return;

    window.addEventListener("error", (e) => dbg("ERROR: " + e.message));
    window.addEventListener("unhandledrejection", (e) =>
      dbg("REJECT: " + ((e.reason && e.reason.message) || e.reason))
    );

    const box = document.createElement("div");
    box.id = "gsmDbgBox";
    box.style.cssText =
      "position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#000d;color:#0f0;" +
      "font:11px/1.4 monospace;padding:6px;direction:ltr;max-height:38vh;";
    box.innerHTML =
      '<div style="display:flex;gap:6px;margin-bottom:4px">' +
      '<button type="button" id="gsmDbgTest" style="flex:1;padding:6px">اختبار AI</button>' +
      '<button type="button" id="gsmDbgCopy" style="flex:1;padding:6px">نسخ</button>' +
      '<button type="button" id="gsmDbgClear" style="flex:1;padding:6px">مسح</button>' +
      '<button type="button" id="gsmDbgHide" style="flex:1;padding:6px">إخفاء</button></div>' +
      '<pre style="margin:0;white-space:pre-wrap;overflow:auto;max-height:24vh"></pre>';
    document.body.appendChild(box);

    $("gsmDbgTest").onclick = async () => {
      dbg("اختبار AI...");
      try {
        const r = await askAi("hello", []);
        dbg("AI OK: " + r.slice(0, 80));
      } catch (err) {
        dbg("AI FAIL: " + (err && err.message ? err.message : err));
      }
    };
    $("gsmDbgCopy").onclick = () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(readDbg().join("\n")).catch(() => {});
      }
    };
    $("gsmDbgClear").onclick = () => {
      sessionStorage.setItem(DBG_KEY, "[]");
      renderDbg();
    };
    $("gsmDbgHide").onclick = () => box.remove();

    dbg("--- assistant v6 ---");
  }

  /* ================= صوت ================= */

  function playPing() {
    if (!isSoundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, audioCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.2);
    } catch (_) {}
  }

  /* ================= سجل المحادثة ================= */

  function loadHistory() {
    try {
      const arr = JSON.parse(lsGet(LS_CHAT, "[]"));
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((m) => m && typeof m.text === "string" && (m.role === "user" || m.role === "bot"))
        .slice(-40);
    } catch (_) {
      return [];
    }
  }

  function saveHistory() {
    try {
      const arr = Array.from(refs.body ? refs.body.querySelectorAll(".gsm-bubble") : [])
        .map((b) => {
          const role = b.classList.contains("user") ? "user" : "bot";
          const txtEl = b.querySelector(".gsm-text") || b.firstChild;
          const text = txtEl ? (txtEl.textContent || "").trim() : "";
          if (!text) return null;
          return { role, text: text.slice(0, 1000), ts: Date.now() };
        })
        .filter(Boolean)
        .slice(-40);
      lsSet(LS_CHAT, JSON.stringify(arr));
    } catch (_) {}
  }

  function restoreHistory() {
    if (!refs.body || refs.body.querySelector(".gsm-bubble")) return;
    const hist = loadHistory();
    if (!hist.length) return;
    hist.forEach((m) => appendBubble(m.role === "user" ? "user" : "bot", m.text, false, false));
    refs.body.scrollTop = refs.body.scrollHeight;
  }

  function clearHistory() {
    if (!refs.body) return;
    refs.body.querySelectorAll(".gsm-bubble").forEach((b) => b.remove());
    lsSet(LS_CHAT, "[]");
    conversationHistory.length = 0;
    showWelcomeOnce();
    dbg("history cleared");
  }

  /* ================= إخفاء الزر القديم ================= */

  function hideOldFab() {
    const candidates = Array.from(document.querySelectorAll("button, a, div"));
    for (const el of candidates) {
      if (el.id === "gsmFab" || el.id === "gsmChatPanel" || el.id === "gsmDbgBox") continue;
      if (el.closest && el.closest("#gsmChatPanel")) continue;
      const r = el.getBoundingClientRect();
      if (
        r.width > 30 && r.width < 90 &&
        r.height > 30 && r.height < 90 &&
        r.right > window.innerWidth - 120 &&
        r.bottom > window.innerHeight - 120
      ) {
        const txt = textOf(el);
        if (/💬|chat|مساعد|دعم/i.test(txt) || el.id === "gsmFabBtn" || el.classList.contains("gsm-fab-btn")) {
          el.style.setProperty("display", "none", "important");
          el.style.setProperty("pointer-events", "none", "important");
          dbg("hidden old FAB: " + (el.id || el.className));
        }
      }
    }
  }

  /* ================= CSS ================= */

  function injectCss() {
    if ($("gsmAssistantCss")) return;
    const style = document.createElement("style");
    style.id = "gsmAssistantCss";
    style.textContent = `
      #gsmFab {
        position: fixed !important;
        right: 18px !important;
        bottom: 18px !important;
        width: 58px !important;
        height: 58px !important;
        border-radius: 50% !important;
        border: 0 !important;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%) !important;
        color: #fff !important;
        font-size: 26px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        box-shadow: 0 6px 20px rgba(14,165,233,.55) !important;
        z-index: 2147482000 !important;
        transition: transform .15s ease !important;
        pointer-events: auto !important;
        touch-action: manipulation !important;
        user-select: none !important;
        -webkit-tap-highlight-color: transparent !important;
      }
      #gsmFab:hover { transform: scale(1.06) !important; }
      #gsmFab:active { transform: scale(.96) !important; }

      #gsmChatPanel {
        position: fixed !important;
        right: 18px !important;
        bottom: 86px !important;
        width: min(92vw, 380px) !important;
        height: min(74vh, 560px) !important;
        background: #0b1a2b !important;
        color: #e5eef8 !important;
        border-radius: 18px !important;
        display: none;
        flex-direction: column !important;
        overflow: hidden !important;
        box-shadow: 0 20px 45px rgba(0,0,0,.55), 0 0 0 1px rgba(14,165,233,.25) !important;
        z-index: 2147482100 !important;
        font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif !important;
      }
      #gsmChatPanel.gsm-open { display: flex !important; }

      #gsmChatPanel .gsm-head {
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%) !important;
        padding: 10px 12px !important;
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        color: #fff !important;
      }
      #gsmChatPanel .gsm-head .gsm-title {
        flex: 1 !important;
        font-weight: 700 !important;
        font-size: 14px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      #gsmChatPanel .gsm-head button {
        border: 0 !important;
        background: rgba(255,255,255,.18) !important;
        color: #fff !important;
        padding: 4px 7px !important;
        border-radius: 8px !important;
        font-size: 12px !important;
        cursor: pointer !important;
        font-weight: 600 !important;
        touch-action: manipulation !important;
      }
      #gsmChatPanel .gsm-head button.gsm-active {
        background: #fff !important;
        color: #0ea5e9 !important;
      }
      #gsmChatPanel .gsm-head button#gsmChatClose {
        background: rgba(255,255,255,.25) !important;
      }

      #gsmChatBody {
        flex: 1 !important;
        overflow-y: auto !important;
        padding: 10px !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 8px !important;
        background: #0b1a2b !important;
        scrollbar-width: thin !important;
      }
      #gsmChatBody::-webkit-scrollbar { width: 6px !important; }
      #gsmChatBody::-webkit-scrollbar-thumb {
        background: #1e3a5f !important;
        border-radius: 3px !important;
      }

      .gsm-bubble {
        max-width: 88% !important;
        padding: 9px 12px !important;
        border-radius: 14px !important;
        font-size: 14px !important;
        line-height: 1.55 !important;
        white-space: pre-wrap !important;
        word-break: break-word !important;
        box-sizing: border-box !important;
      }
      .gsm-bubble.user {
        align-self: flex-end !important;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%) !important;
        color: #fff !important;
        border-bottom-right-radius: 4px !important;
      }
      .gsm-bubble.bot {
        align-self: flex-start !important;
        background: #12263f !important;
        color: #e5eef8 !important;
        border-bottom-left-radius: 4px !important;
        border: 1px solid #1e3a5f !important;
      }
      .gsm-bubble .gsm-actions {
        display: flex !important;
        gap: 6px !important;
        margin-top: 8px !important;
        flex-wrap: wrap !important;
      }
      .gsm-bubble .wa-btn,
      .gsm-bubble .tg-btn {
        display: inline-block !important;
        padding: 6px 10px !important;
        border-radius: 10px !important;
        text-decoration: none !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #fff !important;
      }
      .gsm-bubble .wa-btn { background: #25d366 !important; }
      .gsm-bubble .tg-btn { background: #229ed9 !important; }

      #gsmQuickBar {
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 6px !important;
        padding: 8px 10px !important;
        border-top: 1px solid rgba(255,255,255,.08) !important;
        background: #0b1a2b !important;
      }
      .gsm-q-chip {
        padding: 6px 10px !important;
        border-radius: 14px !important;
        border: 1px solid rgba(255,255,255,.18) !important;
        background: rgba(255,255,255,.05) !important;
        color: #cfe4ff !important;
        font-size: 12px !important;
        cursor: pointer !important;
        transition: background .12s !important;
        touch-action: manipulation !important;
      }
      .gsm-q-chip:hover {
        background: rgba(14,165,233,.2) !important;
        border-color: #0ea5e9 !important;
      }

      #gsmChatPanel .gsm-foot {
        display: flex !important;
        gap: 6px !important;
        padding: 8px 10px 10px !important;
        background: #0b1a2b !important;
        border-top: 1px solid rgba(255,255,255,.08) !important;
      }
      #gsmChatInput {
        flex: 1 !important;
        padding: 10px 12px !important;
        border-radius: 12px !important;
        border: 1px solid #1e3a5f !important;
        background: #12263f !important;
        color: #fff !important;
        font-size: 14px !important;
        outline: none !important;
      }
      #gsmChatInput::placeholder { color: #7a94b5 !important; }
      #gsmChatInput:focus {
        border-color: #0ea5e9 !important;
        box-shadow: 0 0 0 2px rgba(14,165,233,.25) !important;
      }
      #gsmChatSendBtn {
        padding: 0 14px !important;
        border-radius: 12px !important;
        border: 0 !important;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%) !important;
        color: #fff !important;
        font-weight: 700 !important;
        cursor: pointer !important;
        font-size: 14px !important;
        touch-action: manipulation !important;
      }
      #gsmChatSendBtn:disabled {
        opacity: .5 !important;
        cursor: not-allowed !important;
      }
      .gsm-badge {
        font-size: 11px !important;
        padding: 2px 6px !important;
        border-radius: 6px !important;
        background: rgba(255,255,255,.2) !important;
        color: #fff !important;
        margin-inline-start: 4px !important;
      }
    `;
    document.head.appendChild(style);
  }

  /* ================= بناء اللوحة ================= */

  function buildPanel() {
    if ($("gsmChatPanel")) {
      refs.panel = $("gsmChatPanel");
      refs.input = $("gsmChatInput");
      refs.body = $("gsmChatBody");
      refs.quickBar = $("gsmQuickBar");
      refs.send = $("gsmChatSendBtn");
      refs.ai = $("gsmAiToggleBtn");
      refs.font = $("gsmFontToggleBtn");
      refs.lang = $("gsmLangBtn");
      refs.sound = $("gsmSoundToggleBtn");
      refs.badge = $("gsmModeBadge");
      refs.ready = !!refs.body;
      return;
    }

    const panel = document.createElement("div");
    panel.id = "gsmChatPanel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "GSM Assistant");
    panel.innerHTML = `
      <div class="gsm-head">
        <span class="gsm-title">GSM Assistant <span class="gsm-badge" id="gsmModeBadge">AI + Local</span></span>
        <button type="button" id="gsmAiToggleBtn" title="AI">AI</button>
        <button type="button" id="gsmSoundToggleBtn" title="Sound">🔔</button>
        <button type="button" id="gsmFontToggleBtn" title="Font">A+</button>
        <button type="button" id="gsmLangBtn" title="Language">AR</button>
        <button type="button" id="gsmClearHistoryBtn" title="Clear">🗑</button>
        <button type="button" id="gsmChatClose" title="Close">✕</button>
      </div>
      <div id="gsmChatBody" dir="rtl"></div>
      <div id="gsmQuickBar"></div>
      <div class="gsm-foot">
        <input id="gsmChatInput" type="text" placeholder="اكتب سؤالك..." autocomplete="off" />
        <button id="gsmChatSendBtn" type="button">إرسال</button>
      </div>
    `;
    document.body.appendChild(panel);

    refs.panel = panel;
    refs.input = $("gsmChatInput");
    refs.body = $("gsmChatBody");
    refs.quickBar = $("gsmQuickBar");
    refs.send = $("gsmChatSendBtn");
    refs.ai = $("gsmAiToggleBtn");
    refs.font = $("gsmFontToggleBtn");
    refs.lang = $("gsmLangBtn");
    refs.sound = $("gsmSoundToggleBtn");
    refs.badge = $("gsmModeBadge");
    refs.ready = true;
  }

  function buildFab() {
    if ($("gsmFab")) return;
    const fab = document.createElement("button");
    fab.id = "gsmFab";
    fab.type = "button";
    fab.setAttribute("aria-label", "GSM Assistant");
    fab.innerHTML = "💬";
    document.body.appendChild(fab);
  }

  /* ================= فتح/إغلاق ================= */

  function forceShow(panel) {
    if (!panel) return;
    panel.classList.add("gsm-open");
    panel.style.setProperty("display", "flex", "important");
    panel.style.setProperty("visibility", "visible", "important");
    panel.style.setProperty("opacity", "1", "important");
    panel.style.setProperty("pointer-events", "auto", "important");
  }

  function forceHide(panel) {
    if (!panel) return;
    panel.classList.remove("gsm-open");
    panel.style.removeProperty("display");
    panel.style.removeProperty("visibility");
    panel.style.removeProperty("opacity");
    panel.style.removeProperty("pointer-events");
  }

  function openPanel() {
    buildPanel();
    updateModeUi();
    if (!refs.body.querySelector(".gsm-bubble")) {
      restoreHistory();
      showWelcomeOnce();
    }
    forceShow($("gsmChatPanel"));
    setTimeout(() => refs.input && refs.input.focus(), 100);
    dbg("panel opened");
  }

  function closePanel() {
    forceHide($("gsmChatPanel"));
  }

  function togglePanel() {
    const p = $("gsmChatPanel");
    if (p && p.classList.contains("gsm-open")) closePanel();
    else openPanel();
  }

  function showWelcomeOnce() {
    if (!refs.body || refs.body.querySelector(".gsm-bubble")) return;
    appendBubble(
      "bot",
      t(
        "أهلاً بك في GSM Yasser Server! 👋\nاسألني عن:\n• IMEI أو طراز iPhone\n• طلب تقرير PDF (GSX + Sold By + Repairs)\n• الدعم الفني",
        "Bienvenue chez GSM Yasser Server ! 👋\nDemandez-moi :\n• IMEI ou modèle iPhone\n• Rapport PDF (GSX + Sold By + Repairs)\n• Support technique",
        "Welcome to GSM Yasser Server! 👋\nAsk me about:\n• IMEI or iPhone model\n• PDF report (GSX + Sold By + Repairs)\n• Technical support"
      )
    );
  }

  /* ================= الواجهة ================= */

  function updateModeUi() {
    if (!refs.ready) return;

    if (refs.lang) refs.lang.textContent = chatLang.toUpperCase();
    if (refs.ai) {
      refs.ai.classList.toggle("gsm-active", isAiEnabled);
      refs.ai.setAttribute("aria-pressed", String(isAiEnabled));
    }
    if (refs.sound) {
      refs.sound.classList.toggle("gsm-active", isSoundOn);
      refs.sound.textContent = isSoundOn ? "🔔" : "🔕";
    }
    if (refs.badge) {
      refs.badge.textContent = isAiEnabled
        ? t("AI + محلي", "AI + Local", "AI + Local")
        : t("محلي", "Local", "Local");
    }
    if (refs.input) {
      refs.input.placeholder = t(
        "اكتب سؤالك أو IMEI أو طراز A2848...",
        "Votre question, IMEI ou modèle A2848...",
        "Your question, IMEI or model A2848..."
      );
      refs.input.maxLength = MAX_INPUT_LEN;
      refs.input.dir = chatLang === "ar" ? "rtl" : "ltr";
    }
    if (refs.send) {
      refs.send.textContent = t("إرسال", "Envoyer", "Send");
      refs.send.disabled = isBusy;
    }
    if (refs.body) {
      refs.body.dir = chatLang === "ar" ? "rtl" : "ltr";
      refs.body.style.fontSize = isFontLarge ? "1.15em" : "";
    }
    renderQuickChips();
  }

  function renderQuickChips() {
    if (!refs.quickBar) return;
    const chips =
      chatLang === "fr"
        ? [
            { label: "Où trouver l'IMEI ?", q: "Où trouver l'IMEI ?" },
            { label: "Rapport PDF", q: "Comment commander le rapport PDF ?" },
            { label: "Exemple A2848", q: "A2848" }
          ]
        : chatLang === "en"
        ? [
            { label: "Where is IMEI?", q: "Where can I find the IMEI?" },
            { label: "PDF Report", q: "How to order the PDF report?" },
            { label: "Example A2848", q: "A2848" }
          ]
        : [
            { label: "أين أجد IMEI؟", q: "أين أجد رقم IMEI؟" },
            { label: "تقرير PDF", q: "كيف أطلب تقرير PDF؟" },
            { label: "مثال A2848", q: "A2848" }
          ];

    const frag = document.createDocumentFragment();
    chips.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gsm-q-chip";
      b.textContent = c.label;
      b.addEventListener("click", (e) => {
        stopEvent(e);
        submitUserMessage(c.q);
      });
      frag.appendChild(b);
    });
    refs.quickBar.replaceChildren(frag);
  }

  /* ================= فقاعات ================= */

  function appendBubble(role, text, withActions, shouldSave) {
    if (!refs.body) return null;
    const bubble = document.createElement("div");
    bubble.className = "gsm-bubble " + (role === "user" ? "user" : "bot");

    const txt = document.createElement("div");
    txt.className = "gsm-text";
    txt.textContent = text;
    bubble.appendChild(txt);

    if (role === "bot" && withActions) {
      const actions = document.createElement("div");
      actions.className = "gsm-actions";

      const wa = document.createElement("a");
      wa.className = "wa-btn";
      wa.href = buildWhatsAppUrl(lastUserQuery);
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.textContent = t("واتساب", "WhatsApp", "WhatsApp");
      actions.appendChild(wa);

      const tg = document.createElement("a");
      tg.className = "tg-btn";
      tg.href = TG_BOT;
      tg.target = "_blank";
      tg.rel = "noopener";
      tg.textContent = t("تلغرام", "Telegram", "Telegram");
      actions.appendChild(tg);

      bubble.appendChild(actions);
    }

    refs.body.appendChild(bubble);
    refs.body.scrollTop = refs.body.scrollHeight;
    if (shouldSave !== false) saveHistory();
    return bubble;
  }

  function showTyping() {
    if (!refs.body) return null;
    const b = document.createElement("div");
    b.className = "gsm-bubble bot";
    b.dataset.typing = "1";
    b.textContent = "…";
    refs.body.appendChild(b);
    refs.body.scrollTop = refs.body.scrollHeight;
    return b;
  }

  /* ================= واتساب ================= */

  function buildWhatsAppUrl(queryText) {
    const phone = sanitizePhone(WA_NUM);
    const clean = String(queryText || lastUserQuery || "")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    const header = t(
      "مرحباً GSM Yasser Server، أود طلب تقرير PDF:",
      "Bonjour GSM Yasser Server, je souhaite commander un rapport PDF :",
      "Hello GSM Yasser Server, I'd like to order a PDF report:"
    );
    return "https://wa.me/" + phone + "?text=" + encodeURIComponent(clean ? header + "\n" + clean : header);
  }

  function wantsContact(query) {
    return /(pdf|rapport|report|تقرير|wa|whatsapp|telegram|تلغرام|واتساب|دعم|support)/i.test(String(query || ""));
  }

  /* ================= الرد المحلي ================= */

  function localReply(q) {
    const s = String(q || "").toLowerCase();

    if (/\b(imei|أين أجد|where.*imei|où.*imei|où trouver)\b/.test(s)) {
      return t(
        "رقم IMEI موجود في:\n• الإعدادات ← عام ← حول ← رقم IMEI\n• أو اطلب *#06#\n• أو اقرأه على علبة الهاتف.",
        "L'IMEI se trouve dans :\n• Réglages → Général → À propos → Numéro IMEI\n• ou composez *#06#\n• ou sur la boîte.",
        "IMEI is in:\n• Settings → General → About → IMEI\n• or dial *#06#\n• or on the box."
      );
    }

    if (/(pdf|rapport|report|تقرير)/.test(s)) {
      return t(
        "لطلب تقرير PDF (GSX + Sold By + Repairs):\n1) أرسل IMEI أو الطراز هنا\n2) اضغط زر واتساب\n3) الدفع بعد استلام التقرير.",
        "Pour commander le rapport PDF (GSX + Sold By + Repairs) :\n1) Envoyez l'IMEI ou le modèle\n2) Cliquez sur WhatsApp\n3) Paiement après réception.",
        "To order the PDF report (GSX + Sold By + Repairs):\n1) Send IMEI or model here\n2) Click WhatsApp\n3) Pay after receiving the report."
      );
    }

    if (/(a2848|iphone\s*1[1-6]|mod[eè]le|طراز)/.test(s)) {
      return t(
        "A2848 = iPhone 14. أرسل IMEI أو الطراز وسأحدد التقرير المناسب.",
        "A2848 = iPhone 14. Envoyez l'IMEI ou le modèle et je détermine le rapport adapté.",
        "A2848 = iPhone 14. Send IMEI or model and I'll pick the right report."
      );
    }

    if (/(دعم|support|technique|technicien)/.test(s)) {
      return t(
        "الدعم الفني متاح عبر واتساب أو بوت تلغرام — استخدم الأزرار أدناه.",
        "Support technique via WhatsApp ou bot Telegram — utilisez les boutons ci-dessous.",
        "Technical support via WhatsApp or Telegram bot — use the buttons below."
      );
    }

    return t(
      "يمكنني مساعدتك في: IMEI، طرازات iPhone، طلب تقرير PDF، أو الدعم الفني.",
      "Je peux vous aider : IMEI, modèles iPhone, rapport PDF, ou support technique.",
      "I can help with: IMEI, iPhone models, PDF report, or technical support."
    );
  }

  /* ================= AI (POST فقط) ================= */

  function fetchWithTimeout(url, options, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return fetch(url, Object.assign({}, options, { signal: controller.signal }))
      .finally(() => clearTimeout(timer));
  }

  async function tryJson(resp) {
    const ct = resp.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      try { return await resp.json(); } catch (_) {}
    }
    const txt = await resp.text();
    try { return JSON.parse(txt); } catch (_) { return { raw: txt }; }
  }

  function extractText(data) {
    if (!data) return "";
    if (typeof data === "string") return data;
    for (const k of ["reply", "response", "answer", "message", "text", "raw", "result", "content", "output"]) {
      if (typeof data[k] === "string") return data[k];
    }
    if (data.data) {
      if (typeof data.data === "string") return data.data;
      if (typeof data.data.reply === "string") return data.data.reply;
      if (typeof data.data.text === "string") return data.data.text;
    }
    if (Array.isArray(data.choices) && data.choices[0]) {
      const c = data.choices[0];
      if (c.message && typeof c.message.content === "string") return c.message.content;
      if (typeof c.text === "string") return c.text;
    }
    return "";
  }

  async function askAi(query, history) {
    const payload = {
      message: query,
      query: query,
      prompt: query,
      lang: chatLang,
      history: history || []
    };

    const attempts = [
      { url: AI_URL, method: "POST" },
      { url: AI_URL.replace(/\/$/, "") + "/chat", method: "POST" },
      { url: AI_URL.replace(/\/$/, "") + "/api/ai", method: "POST" },
      { url: AI_URL.replace(/\/$/, "") + "/api/chat", method: "POST" }
    ];

    let lastErr = null;

    for (let i = 0; i < attempts.length; i++) {
      const a = attempts[i];
      try {
        dbg("AI POST محاولة " + (i + 1) + " → " + a.url.slice(0, 80));
        const resp = await fetchWithTimeout(
          a.url,
          {
            method: a.method,
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
          },
          ATTEMPT_TIMEOUTS[i] || 12000
        );
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        const txt = extractText(await tryJson(resp)).trim();
        if (!txt) throw new Error("رد فارغ");
        dbg("AI OK محاولة " + (i + 1));
        return txt;
      } catch (err) {
        lastErr = err;
        dbg("AI FAIL " + (i + 1) + ": " + (err && err.message ? err.message : err));
      }
    }

    throw lastErr || new Error("فشل الاتصال بكل المسارات");
  }

  /* ================= إرسال ================= */

  async function submitUserMessage(raw) {
    if (isBusy) return;
    const text = String(raw || "").trim().slice(0, MAX_INPUT_LEN);
    if (!text) return;

    lastUserQuery = text;
    lastAiError = "";

    appendBubble("user", text);
    if (refs.input) refs.input.value = "";

    conversationHistory.push({ role: "user", content: text });
    while (conversationHistory.length > MAX_HISTORY) conversationHistory.shift();

    isBusy = true;
    updateModeUi();
    const typing = showTyping();

    try {
      let reply = "";
      if (isAiEnabled) {
        try {
          reply = await askAi(text, conversationHistory.slice(-MAX_HISTORY));
        } catch (err) {
          lastAiError = err && err.message ? err.message : String(err);
          dbg("AI فشل: " + lastAiError);
        }
      }
      if (!reply) reply = localReply(text);

      conversationHistory.push({ role: "assistant", content: reply });
      while (conversationHistory.length > MAX_HISTORY) conversationHistory.shift();

      if (typing && typing.parentNode) typing.remove();
      appendBubble("bot", reply, wantsContact(text));
      playPing();
    } catch (err) {
      if (typing && typing.parentNode) typing.remove();
      dbg("submit ERROR: " + (err && err.message ? err.message : err));
      appendBubble("bot", localReply(text), wantsContact(text));
      playPing();
    } finally {
      isBusy = false;
      updateModeUi();
    }
  }

  /* ================= تفويض الأحداث ================= */

  function handleActivate(e) {
    const target = e.target;
    if (!target || !target.closest) return;

    if (target.closest("#gsmFab")) {
      stopEvent(e);
      dbg("FAB " + e.type);
      togglePanel();
      return;
    }

    if (target.closest("#gsmChatClose")) { stopEvent(e); closePanel(); return; }
    if (target.closest("#gsmChatSendBtn")) { stopEvent(e); submitUserMessage(refs.input ? refs.input.value : ""); return; }
    if (target.closest("#gsmClearHistoryBtn")) { stopEvent(e); clearHistory(); return; }

    if (target.closest("#gsmAiToggleBtn")) {
      stopEvent(e);
      isAiEnabled = !isAiEnabled;
      lsSet(LS_AI, isAiEnabled ? "1" : "0");
      updateModeUi();
      return;
    }

    if (target.closest("#gsmSoundToggleBtn")) {
      stopEvent(e);
      isSoundOn = !isSoundOn;
      lsSet(LS_SOUND, isSoundOn ? "1" : "0");
      updateModeUi();
      if (isSoundOn) playPing();
      return;
    }

    if (target.closest("#gsmFontToggleBtn")) {
      stopEvent(e);
      isFontLarge = !isFontLarge;
      updateModeUi();
      return;
    }

    if (target.closest("#gsmLangBtn")) {
      stopEvent(e);
      const order = ["ar", "fr", "en"];
      const idx = order.indexOf(chatLang);
      chatLang = order[(idx + 1) % order.length];
      lsSet(LS_LANG, chatLang);
      updateModeUi();
      return;
    }

    const p = $("gsmChatPanel");
    if (p && p.classList.contains("gsm-open")) {
      if (!target.closest("#gsmChatPanel") && !target.closest("#gsmFab")) {
        closePanel();
      }
    }
  }

  function handleKey(e) {
    if (e.key === "Enter" && e.target && e.target.id === "gsmChatInput" && !e.shiftKey) {
      stopEvent(e);
      submitUserMessage(e.target.value);
    }
    if (e.key === "Escape") closePanel();
  }

  /* ================= تهيئة ================= */

  function init() {
    chatLang = getStoredLang();
    isSoundOn = lsGet(LS_SOUND, "1") !== "0";
    isAiEnabled = lsGet(LS_AI, "1") !== "0";

    injectCss();
    hideOldFab();
    buildFab();
    setupDebug();

    const fab = $("gsmFab");
    if (fab) {
      fab.onclick = (e) => {
        stopEvent(e);
        dbg("FAB onclick");
        togglePanel();
      };
      fab.addEventListener("pointerdown", (e) => {
        dbg("FAB pointerdown");
      }, true);
    }

    document.addEventListener("click", handleActivate, true);
    document.addEventListener("keydown", handleKey, true);

    let lastTouch = 0;
    document.addEventListener("touchend", (e) => {
      const tgt = e.target;
      if (!tgt || !tgt.closest) return;
      if (tgt.closest("#gsmFab")) {
        const now = Date.now();
        if (now - lastTouch < 400) return;
        lastTouch = now;
        stopEvent(e);
        dbg("FAB touchend");
        togglePanel();
      }
    }, true);

    setTimeout(hideOldFab, 800);
    setTimeout(hideOldFab, 2000);

    dbg("v6 init OK");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
