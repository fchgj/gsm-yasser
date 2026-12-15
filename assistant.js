/**
 * assistant.js  (v4 — زر عائم + لوحة متناسقة مع موقع GSM Yasser Server)
 * يعمل مباشرة: أضفه في نهاية <body> أو مع defer.
 *
 * وضع الفحص: افتح الموقع مع ?gsmdebug=1
 */
(function () {
  "use strict";

  if (window.__GSM_ASSISTANT_V4__) return;
  window.__GSM_ASSISTANT_V4__ = true;

  /* ================= الإعدادات ================= */

  const AI_WORKER_URL = "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";
  const WA_NUMBER = "213657241710";
  const TG_BOT = "https://t.me/YOUR_BOT_USERNAME"; // ← استبدله باسم البوت الحقيقي
  const ATTEMPT_TIMEOUTS = [15000, 10000, 10000];
  const MAX_HISTORY = 10;
  const MAX_INPUT_LEN = 500;

  /* ================= الحالة ================= */

  let isAiEnabled = true;
  let chatLang = "ar";
  let isFontLarge = false;
  let isBusy = false;
  let lastUserQuery = "";
  let lastAiError = "";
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

  function getStoredLang() {
    try {
      const saved = normalizeLang(localStorage.getItem("gsm_yasser_lang"));
      if (saved) return saved;
    } catch (_) {}
    return normalizeLang(document.documentElement.getAttribute("lang")) || "ar";
  }

  function t(ar, fr, en) {
    return chatLang === "fr" ? fr : chatLang === "en" ? en : ar;
  }

  function stopEvent(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }

  /* ================= فحص ================= */

  const DBG_KEY = "gsm_dbg_log";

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

    dbg("--- assistant v4 ---");
  }

  /* ================= CSS ================= */

  function injectCss() {
    if ($("gsmAssistantCss")) return;
    const style = document.createElement("style");
    style.id = "gsmAssistantCss";
    style.textContent = `
      #gsmFab {
        position: fixed;
        right: 18px;
        bottom: 18px;
        width: 58px;
        height: 58px;
        border-radius: 50%;
        border: 0;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%);
        color: #fff;
        font-size: 26px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(14,165,233,.55);
        z-index: 2147482000;
        transition: transform .15s ease, box-shadow .15s ease;
      }
      #gsmFab:hover { transform: scale(1.06); }
      #gsmFab:active { transform: scale(.96); }

      #gsmChatPanel {
        position: fixed;
        right: 18px;
        bottom: 86px;
        width: min(92vw, 380px);
        height: min(74vh, 560px);
        background: #0b1a2b;
        color: #e5eef8;
        border-radius: 18px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 20px 45px rgba(0,0,0,.55), 0 0 0 1px rgba(14,165,233,.25);
        z-index: 2147482100;
        font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
        transform: translateY(12px) scale(.98);
        opacity: 0;
        pointer-events: none;
        transition: opacity .18s ease, transform .18s ease;
      }
      #gsmChatPanel.gsm-open {
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;
      }
      #gsmChatPanel .gsm-head {
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%);
        padding: 10px 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        color: #fff;
      }
      #gsmChatPanel .gsm-head .gsm-title {
        flex: 1;
        font-weight: 700;
        font-size: 15px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #gsmChatPanel .gsm-head button {
        border: 0;
        background: rgba(255,255,255,.18);
        color: #fff;
        padding: 4px 8px;
        border-radius: 8px;
        font-size: 12px;
        cursor: pointer;
        font-weight: 600;
      }
      #gsmChatPanel .gsm-head button.gsm-active {
        background: #fff;
        color: #0ea5e9;
      }
      #gsmChatPanel .gsm-head button#gsmChatClose {
        background: rgba(255,255,255,.25);
        font-size: 14px;
      }

      #gsmChatBody {
        flex: 1;
        overflow-y: auto;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        background: #0b1a2b;
        scrollbar-width: thin;
      }
      #gsmChatBody::-webkit-scrollbar { width: 6px; }
      #gsmChatBody::-webkit-scrollbar-thumb { background: #1e3a5f; border-radius: 3px; }

      .gsm-bubble {
        max-width: 88%;
        padding: 9px 12px;
        border-radius: 14px;
        font-size: 14px;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
        box-sizing: border-box;
      }
      .gsm-bubble.user {
        align-self: flex-end;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%);
        color: #fff;
        border-bottom-right-radius: 4px;
      }
      .gsm-bubble.bot {
        align-self: flex-start;
        background: #12263f;
        color: #e5eef8;
        border-bottom-left-radius: 4px;
        border: 1px solid #1e3a5f;
      }
      .gsm-bubble .gsm-actions {
        display: flex;
        gap: 6px;
        margin-top: 8px;
        flex-wrap: wrap;
      }
      .gsm-bubble .wa-btn,
      .gsm-bubble .tg-btn {
        display: inline-block;
        padding: 6px 10px;
        border-radius: 10px;
        text-decoration: none;
        font-size: 12px;
        font-weight: 600;
        color: #fff;
      }
      .gsm-bubble .wa-btn { background: #25d366; }
      .gsm-bubble .tg-btn { background: #229ed9; }

      #gsmQuickBar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 8px 10px;
        border-top: 1px solid rgba(255,255,255,.08);
        background: #0b1a2b;
      }
      .gsm-q-chip {
        padding: 6px 10px;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,.18);
        background: rgba(255,255,255,.05);
        color: #cfe4ff;
        font-size: 12px;
        cursor: pointer;
        transition: background .12s;
      }
      .gsm-q-chip:hover { background: rgba(14,165,233,.2); border-color: #0ea5e9; }

      #gsmChatPanel .gsm-foot {
        display: flex;
        gap: 6px;
        padding: 8px 10px 10px;
        background: #0b1a2b;
        border-top: 1px solid rgba(255,255,255,.08);
      }
      #gsmChatInput {
        flex: 1;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid #1e3a5f;
        background: #12263f;
        color: #fff;
        font-size: 14px;
        outline: none;
      }
      #gsmChatInput::placeholder { color: #7a94b5; }
      #gsmChatInput:focus { border-color: #0ea5e9; box-shadow: 0 0 0 2px rgba(14,165,233,.25); }

      #gsmChatSendBtn {
        padding: 0 14px;
        border-radius: 12px;
        border: 0;
        background: linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%);
        color: #fff;
        font-weight: 700;
        cursor: pointer;
        font-size: 14px;
      }
      #gsmChatSendBtn:disabled { opacity: .5; cursor: not-allowed; }

      .gsm-badge {
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(255,255,255,.2);
        color: #fff;
        margin-inline-start: 4px;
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
      refs.badge = $("gsmModeBadge");
      refs.langTag = null;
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
        <button type="button" id="gsmFontToggleBtn" title="Font">A+</button>
        <button type="button" id="gsmLangBtn" title="Language">AR</button>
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
    refs.badge = $("gsmModeBadge");
    refs.langTag = null;
    refs.ready = true;
  }

  /* ================= بناء الزر العائم ================= */

  function buildFab() {
    if ($("gsmFab")) return;
    const fab = document.createElement("button");
    fab.id = "gsmFab";
    fab.type = "button";
    fab.setAttribute("aria-label", "GSM Assistant");
    fab.innerHTML = "💬";
    document.body.appendChild(fab);
  }

  /* ================= إظهار/إخفاء اللوحة ================= */

  function openPanel() {
    buildPanel();
    updateModeUi();
    showWelcomeOnce();
    const p = $("gsmChatPanel");
    if (p) p.classList.add("gsm-open");
    setTimeout(() => refs.input && refs.input.focus(), 100);
    dbg("panel opened");
  }

  function closePanel() {
    const p = $("gsmChatPanel");
    if (p) p.classList.remove("gsm-open");
  }

  function togglePanel() {
    const p = $("gsmChatPanel");
    if (p && p.classList.contains("gsm-open")) closePanel();
    else openPanel();
  }

  /* ================= ترحيب ================= */

  function showWelcomeOnce() {
    if (!refs.body) return;
    if (refs.body.querySelector(".gsm-bubble")) return;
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

    if (refs.lang) {
      refs.lang.textContent = chatLang.toUpperCase();
    }

    if (refs.ai) {
      refs.ai.classList.toggle("gsm-active", isAiEnabled);
      refs.ai.setAttribute("aria-pressed", String(isAiEnabled));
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

  function appendBubble(role, text, withActions) {
    if (!refs.body) return null;
    const bubble = document.createElement("div");
    bubble.className = "gsm-bubble " + (role === "user" ? "user" : "bot");

    const txt = document.createElement("div");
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
    const phone = sanitizePhone(WA_NUMBER);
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

  /* ================= AI ================= */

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
    for (const k of ["reply", "response", "answer", "message", "text", "raw", "result"]) {
      if (typeof data[k] === "string") return data[k];
    }
    if (Array.isArray(data.choices) && data.choices[0]) {
      const c = data.choices[0];
      if (c.message && typeof c.message.content === "string") return c.message.content;
      if (typeof c.text === "string") return c.text;
    }
    return "";
  }

  async function askAi(query, history) {
    const payload = { message: query, query, lang: chatLang, history: history || [] };
    const attempts = [
      { url: AI_WORKER_URL, opts: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } },
      { url: AI_WORKER_URL.replace(/\/$/, "") + "/chat", opts: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } },
      { url: AI_WORKER_URL.replace(/\/$/, "") + "/?message=" + encodeURIComponent(query) + "&lang=" + encodeURIComponent(chatLang), opts: { method: "GET" } }
    ];
    let lastErr = null;
    for (let i = 0; i < attempts.length; i++) {
      const { url, opts } = attempts[i];
      try {
        dbg("AI محاولة " + (i + 1));
        const resp = await fetchWithTimeout(url, opts, ATTEMPT_TIMEOUTS[i] || 10000);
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
    throw lastErr || new Error("فشل الاتصال");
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
    } catch (err) {
      if (typing && typing.parentNode) typing.remove();
      dbg("submit ERROR: " + (err && err.message ? err.message : err));
      appendBubble("bot", localReply(text), wantsContact(text));
    } finally {
      isBusy = false;
      updateModeUi();
    }
  }

  /* ================= تفويض ================= */

  function handleClick(e) {
    if (e.target && e.target.id === "gsmFab") {
      stopEvent(e);
      togglePanel();
      return;
    }
    if (e.target && e.target.closest && e.target.closest("#gsmChatClose")) {
      stopEvent(e);
      closePanel();
      return;
    }
    if (e.target && e.target.id === "gsmChatSendBtn") {
      stopEvent(e);
      submitUserMessage(refs.input ? refs.input.value : "");
      return;
    }
    if (e.target && e.target.id === "gsmAiToggleBtn") {
      stopEvent(e);
      isAiEnabled = !isAiEnabled;
      updateModeUi();
      return;
    }
    if (e.target && e.target.id === "gsmFontToggleBtn") {
      stopEvent(e);
      isFontLarge = !isFontLarge;
      updateModeUi();
      return;
    }
    if (e.target && e.target.id === "gsmLangBtn") {
      stopEvent(e);
      const order = ["ar", "fr", "en"];
      const idx = order.indexOf(chatLang);
      chatLang = order[(idx + 1) % order.length];
      try { localStorage.setItem("gsm_yasser_lang", chatLang); } catch (_) {}
      updateModeUi();
      return;
    }
    // إغلاق عند النقر خارج اللوحة
    if (
      $("gsmChatPanel") &&
      $("gsmChatPanel").classList.contains("gsm-open") &&
      e.target.closest &&
      !e.target.closest("#gsmChatPanel") &&
      e.target.id !== "gsmFab"
    ) {
      closePanel();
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
    injectCss();
    buildFab();
    setupDebug();

    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKey, true);

    dbg("v4 init OK");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
