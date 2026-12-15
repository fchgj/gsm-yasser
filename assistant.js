/**
 * assistant.js  (v3.1 — النسخة الكاملة المصحّحة)
 * مساعد GSM Assistant لموقع GSM Yasser Server
 *
 * الإصلاحات مقارنة بـ v3:
 *  - إكمال الكود المقطوع (appendBubble + كل الدوال الناقصة)
 *  - تفويض أحداث على مستوى document بوضع capture (يتجاوز أي سكربت قديم)
 *  - MutationObserver لالتقاط اللوحة عند ظهورها لاحقاً
 *  - askAi بثلاث طرق اتصال + AbortController لكل محاولة
 *  - إعادة ضبط isBusy في finally
 *  - إصلاح منطق زر اللغة (حذف hasLangOptions)
 *  - حدود كلمة في setLangLabel
 *  - readDbg محمي من JSON التالف
 *  - قصّ conversationHistory حسب MAX_HISTORY
 *  - sanitizePhone يتحقق من الطول
 *  - CSS بأصناف عادية بدل :where() (توافق WebView قديم)
 *
 * وضع الفحص: افتح الموقع مع ?gsmdebug=1  (وللإيقاف ?gsmdebug=0)
 */
(function () {
  "use strict";

  if (window.__GSM_ASSISTANT_V3__) return;
  window.__GSM_ASSISTANT_V3__ = true;

  /* ================= الإعدادات ================= */

  const AI_WORKER_URL = "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";
  const WA_NUMBER = "213657241710";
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
  const refs = { ready: false, panel: null };

  /* ================= فحص الهاتف ================= */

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
    const el = document.getElementById("gsmDbgBox");
    if (!el) return;
    try {
      const pre = el.querySelector("pre");
      if (!pre) return;
      pre.textContent = readDbg().join("\n");
      pre.scrollTop = pre.scrollHeight;
    } catch (_) {}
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
    if (!dbgEnabled() || document.getElementById("gsmDbgBox")) return;

    window.addEventListener("error", (e) => dbg("ERROR: " + e.message));
    window.addEventListener("unhandledrejection", (e) =>
      dbg("REJECT: " + ((e.reason && e.reason.message) || e.reason))
    );
    window.addEventListener("beforeunload", () => dbg("!! الصفحة تُغلق/تُعاد"));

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

    document.getElementById("gsmDbgTest").onclick = async () => {
      dbg("اختبار AI...");
      try {
        const r = await askAi("hello", []);
        dbg("AI OK: " + r.slice(0, 80));
      } catch (err) {
        dbg("AI FAIL: " + (err && err.message ? err.message : err));
      }
    };
    document.getElementById("gsmDbgCopy").onclick = () => {
      const txt = readDbg().join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
      }
    };
    document.getElementById("gsmDbgClear").onclick = () => {
      sessionStorage.setItem(DBG_KEY, "[]");
      renderDbg();
    };
    document.getElementById("gsmDbgHide").onclick = () => box.remove();

    dbg("--- تم تحميل assistant v3.1 ---");
    renderDbg();
  }

  /* ================= أدوات ================= */

  const $ = (id) => document.getElementById(id);

  function textOf(el) {
    return (el.textContent || "").replace(/\s+/g, " ").trim();
  }

  function normalizeLang(lang) {
    const val = String(lang || "").trim().toLowerCase().slice(0, 2);
    return ["ar", "fr", "en"].includes(val) ? val : null;
  }

  function sanitizePhone(num) {
    const digits = String(num || "").replace(/\D+/g, "");
    return digits.length >= 8 ? digits : "213657241710";
  }

  function getStoredLang() {
    try {
      const saved = normalizeLang(window.localStorage.getItem("gsm_yasser_lang"));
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

  function buildWhatsAppOrderUrl(queryText) {
    const safePhone = sanitizePhone(WA_NUMBER);
    const clean = String(queryText || lastUserQuery || "")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

    const header = t(
      "مرحباً GSM Yasser Server، أود طلب تقرير PDF (GSX + Sold By + Repairs) — ادفع بعد استلام التقرير:",
      "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs) — paiement après réception du rapport :",
      "Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs) — pay after receiving the report:"
    );

    const text = clean ? header + "\n" + clean : header;
    return "https://wa.me/" + safePhone + "?text=" + encodeURIComponent(text);
  }

  /* ================= اكتشاف عناصر الصفحة ================= */

  function injectFallbackCss() {
    if ($("gsmAssistantFallbackCss")) return;
    const style = document.createElement("style");
    style.id = "gsmAssistantFallbackCss";
    style.textContent =
      ".gsm-bubble{width:fit-content;max-width:88%;padding:10px 12px;margin:6px 10px;" +
      "border-radius:14px;line-height:1.6;word-break:break-word;white-space:pre-wrap;box-sizing:border-box}" +
      ".gsm-bubble.user{background:#0ea5e9;color:#fff;margin-inline-end:auto}" +
      ".gsm-bubble.bot{background:rgba(255,255,255,.08);margin-inline-start:auto}" +
      ".gsm-bubble .wa-btn{display:inline-block;margin-top:8px;padding:6px 10px;border-radius:10px;" +
      "background:#25d366;color:#fff;text-decoration:none;font-size:.9em}" +
      ".gsm-q-chip{margin:4px;padding:6px 10px;border-radius:12px;" +
      "border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer}";
    document.head.appendChild(style);
  }

  function resolveRefs() {
    const input =
      $("gsmChatInput") ||
      Array.from(document.querySelectorAll("textarea, input")).find((el) =>
        /سؤالك|votre question|your question|posez|ask a question/i.test(el.placeholder || "")
      );

    if (!input) {
      refs.ready = false;
      return false;
    }

    // اللوحة: أقرب سلف يحتوي على "GSM Assistant" وبه أزرار
    let panel = input.parentElement;
    for (let el = input.parentElement, i = 0; el && i < 12; el = el.parentElement, i++) {
      if (/GSM Assistant/i.test(el.textContent || "") && el.querySelector("button")) {
        panel = el;
        break;
      }
    }

    // إن كانت اللوحة مخفية ننتظر ظهورها
    if (!panel || panel.offsetHeight === 0) {
      refs.ready = false;
      return false;
    }

    const btns = Array.from(panel.querySelectorAll("button, [role=button], a"));
    const byText = (re) => btns.find((b) => re.test(textOf(b)));

    refs.input = input;
    refs.panel = panel;
    refs.send = $("gsmChatSendBtn") || byText(/^(إرسال|ارسال|Envoyer|Send)$/i) || null;
    refs.ai = $("gsmAiToggleBtn") || byText(/^AI\b/i) || null;
    refs.font = $("gsmFontToggleBtn") || byText(/^A\s*[+\-−]$/) || null;
    refs.lang = btns.find((b) => /^(AR|FR|EN)\b/i.test(textOf(b))) || null;
    refs.quickBar = $("gsmQuickBar") || null;
    refs.langTag = $("gsmActiveLangTag") || null;
    refs.badge =
      $("gsmModeBadge") ||
      Array.from(panel.querySelectorAll("span,small,div")).find((el) => {
        if (el.children.length || el.closest("button")) return false;
        const s = textOf(el);
        return s.length > 0 && s.length < 30 && /^(محلي|Local|AI \+)/i.test(s);
      }) ||
      null;

    // منطقة الرسائل
    let body = $("gsmChatBody");
    let footer = input;
    if (refs.send) {
      while (footer && !footer.contains(refs.send)) footer = footer.parentElement;
    } else {
      footer = input.parentElement;
    }
    if (!footer || footer === panel) footer = input.parentElement;

    if (!body && footer && footer.parentElement) {
      let best = null;
      let bestH = 0;
      for (let s = footer.previousElementSibling; s; s = s.previousElementSibling) {
        if (s === refs.quickBar) continue;
        if (s.offsetHeight > bestH) {
          best = s;
          bestH = s.offsetHeight;
        }
      }
      if (best && bestH >= 80) {
        body = best;
      } else {
        body = document.createElement("div");
        body.id = "gsmChatBody";
        body.style.cssText = "flex:1;min-height:160px;overflow-y:auto;";
        footer.parentElement.insertBefore(body, footer);
      }
    }
    if (body) {
      const ov = window.getComputedStyle(body).overflowY;
      if (ov !== "auto" && ov !== "scroll") body.style.overflowY = "auto";
    }
    refs.body = body || null;

    // ضبط maxLength مبكراً
    refs.input.maxLength = MAX_INPUT_LEN;

    refs.ready = !!refs.body;
    return refs.ready;
  }

  function ensureReady() {
    if (refs.ready && refs.input && refs.input.isConnected && refs.body && refs.body.isConnected) {
      return true;
    }
    const ok = resolveRefs();
    if (ok) {
      injectFallbackCss();
      updateModeUi();
      showWelcomeOnce();
      dbg("عناصر الشات جاهزة");
    }
    return ok;
  }

  function showWelcomeOnce() {
    if (!refs.body) return;
    if (refs.body.querySelector(".gsm-bubble")) return;
    appendBubble(
      "bot",
      t(
        "أهلاً بك في GSM Yasser Server! اسأل عن IMEI أو طراز الآيفون أو تقرير PDF.",
        "Bienvenue chez GSM Yasser Server ! Posez vos questions sur l'IMEI, le modèle iPhone ou le rapport PDF.",
        "Welcome to GSM Yasser Server! Ask about IMEI, iPhone model or the PDF report."
      )
    );
  }

  /* ================= الواجهة ================= */

  function setLangLabel(el) {
    if (!el) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (/\b(AR|FR|EN)\b/i.test(n.nodeValue)) {
        n.nodeValue = n.nodeValue.replace(/\b(AR|FR|EN)\b/i, chatLang.toUpperCase());
        break;
      }
    }
  }

  function updateModeUi() {
    if (!refs.ready) return;

    if (refs.langTag) refs.langTag.textContent = chatLang.toUpperCase();
    else setLangLabel(refs.lang);

    document.querySelectorAll(".gsm-tr-opt").forEach((opt) => {
      opt.classList.toggle("active", normalizeLang(opt.getAttribute("data-chat-lang")) === chatLang);
    });

    if (refs.ai) {
      refs.ai.classList.toggle("active", isAiEnabled);
      refs.ai.setAttribute("aria-pressed", String(isAiEnabled));
      refs.ai.style.opacity = isAiEnabled ? "1" : "0.5";
      refs.ai.style.boxShadow = isAiEnabled ? "0 0 0 2px #0ea5e9 inset" : "";
    }

    if (refs.badge) {
      refs.badge.textContent = isAiEnabled
        ? t("AI + محلي", "AI + Local", "AI + Local")
        : t("محلي (مجاني)", "Local (gratuit)", "Local (free)");
    }

    if (refs.input) {
      refs.input.placeholder = t(
        "اكتب سؤالك أو أدخل IMEI أو طراز مثل A2848...",
        "Posez votre question ou saisissez IMEI / modèle (ex: A2848)...",
        "Ask a question or enter IMEI / model (e.g. A2848)..."
      );
      refs.input.maxLength = MAX_INPUT_LEN;
      refs.input.setAttribute("dir", chatLang === "ar" ? "rtl" : "ltr");
    }

    if (refs.send) {
      refs.send.textContent = t("إرسال", "Envoyer", "Send");
      refs.send.disabled = isBusy;
    }

    if (refs.body) {
      refs.body.setAttribute("dir", chatLang === "ar" ? "rtl" : "ltr");
      refs.body.style.fontSize = isFontLarge ? "1.2em" : "";
    }

    renderQuickChips();
  }

  function renderQuickChips() {
    if (!refs.quickBar) return;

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
      btn.className = "gsm-q-chip";
      btn.textContent = item.label;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        submitUserMessage(item.q);
      });
      fragment.appendChild(btn);
    });
    refs.quickBar.replaceChildren(fragment);
  }

  function appendBubble(role, text, rawQueryForWa) {
    const body = refs.body;
    if (!body) return null;

    const bubble = document.createElement("div");
    bubble.className = "gsm-bubble " + (role === "user" ? "user" : "bot");

    const textNode = document.createElement("div");
    textNode.textContent = text;
    bubble.appendChild(textNode);

    if (role === "bot" && rawQueryForWa) {
      const a = document.createElement("a");
      a.className = "wa-btn";
      a.href = buildWhatsAppOrderUrl(rawQueryForWa);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = t("اطلب عبر واتساب", "Commander via WhatsApp", "Order via WhatsApp");
      bubble.appendChild(a);
    }

    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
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

  /* ================= الرد المحلي ================= */

  function localReply(query) {
    const q = String(query || "").toLowerCase();

    if (/\b(imei|أين أجد|where.*imei|où.*imei)\b/.test(q)) {
      return t(
        "رقم IMEI موجود في: الإعدادات ← عام ← حول ← رقم IMEI، أو اطلب *#06#، أو اقرأه على العلبة.",
        "L'IMEI se trouve dans : Réglages → Général → À propos → Numéro IMEI, ou composez *#06#, ou sur la boîte.",
        "IMEI is in: Settings → General → About → IMEI, or dial *#06#, or on the box."
      );
    }

    if (/(pdf|rapport|report|تقرير)/.test(q)) {
      return t(
        "يمكنك طلب تقرير PDF (GSX + Sold By + Repairs) عبر واتساب، والدفع بعد استلام التقرير.",
        "Vous pouvez commander le rapport PDF (GSX + Sold By + Repairs) via WhatsApp, paiement après réception.",
        "You can order the PDF report (GSX + Sold By + Repairs) via WhatsApp, pay after receiving."
      );
    }

    if (/a2848|iphone\s*1[1-6]|mod[eè]le/.test(q)) {
      return t(
        "A2848 هو iPhone 14. اذكر الطراز أو IMEI وسأساعدك في تحديد التقرير المناسب.",
        "A2848 correspond à l'iPhone 14. Donnez le modèle ou l'IMEI et je vous aide à choisir le rapport.",
        "A2848 is iPhone 14. Give the model or IMEI and I'll help you choose the right report."
      );
    }

    return t(
      "يمكنني مساعدتك في IMEI، طرازات iPhone، أو طلب تقرير PDF. اكتب سؤالك.",
      "Je peux vous aider pour l'IMEI, les modèles iPhone, ou commander un rapport PDF. Posez votre question.",
      "I can help with IMEI, iPhone models, or ordering a PDF report. Ask your question."
    );
  }

  function wantsWa(query) {
    return /(pdf|rapport|report|تقرير|wa|whatsapp|واتساب)/i.test(String(query || ""));
  }

  /* ================= askAi — ثلاث طرق اتصال ================= */

  function fetchWithTimeout(url, options, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return fetch(url, Object.assign({}, options, { signal: controller.signal }))
      .finally(() => clearTimeout(timer));
  }

  async function tryJson(resp) {
    const ct = resp.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      return resp.json();
    }
    const txt = await resp.text();
    try {
      return JSON.parse(txt);
    } catch (_) {
      return { raw: txt };
    }
  }

  function extractText(data) {
    if (!data) return "";
    if (typeof data === "string") return data;
    if (typeof data.reply === "string") return data.reply;
    if (typeof data.response === "string") return data.response;
    if (typeof data.answer === "string") return data.answer;
    if (typeof data.message === "string") return data.message;
    if (typeof data.text === "string") return data.text;
    if (typeof data.raw === "string") return data.raw;
    if (Array.isArray(data.choices) && data.choices[0]) {
      const c = data.choices[0];
      if (c.message && typeof c.message.content === "string") return c.message.content;
      if (typeof c.text === "string") return c.text;
    }
    if (data.result && typeof data.result === "string") return data.result;
    return "";
  }

  async function askAi(query, history) {
    const payload = {
      message: query,
      query: query,
      lang: chatLang,
      history: history || []
    };

    const attempts = [
      // 1) POST JSON
      {
        url: AI_WORKER_URL,
        opts: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      },
      // 2) POST JSON إلى /chat
      {
        url: AI_WORKER_URL.replace(/\/$/, "") + "/chat",
        opts: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      },
      // 3) GET مع query string
      {
        url:
          AI_WORKER_URL.replace(/\/$/, "") +
          "/?message=" +
          encodeURIComponent(query) +
          "&lang=" +
          encodeURIComponent(chatLang),
        opts: { method: "GET" }
      }
    ];

    let lastErr = null;

    for (let i = 0; i < attempts.length; i++) {
      const { url, opts } = attempts[i];
      const timeout = ATTEMPT_TIMEOUTS[i] || 10000;
      try {
        dbg("askAi محاولة " + (i + 1) + " → " + opts.method + " " + url.slice(0, 80));
        const resp = await fetchWithTimeout(url, opts, timeout);
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        const data = await tryJson(resp);
        const txt = extractText(data);
        if (!txt || !txt.trim()) throw new Error("رد فارغ");
        dbg("askAi نجحت المحاولة " + (i + 1));
        return txt.trim();
      } catch (err) {
        lastErr = err;
        dbg("askAi فشلت المحاولة " + (i + 1) + ": " + (err && err.message ? err.message : err));
      }
    }

    throw lastErr || new Error("فشلت جميع المحاولات");
  }

  /* ================= إرسال الرسالة ================= */

  async function submitUserMessage(raw) {
    if (isBusy) return;
    const text = String(raw || "").trim().slice(0, MAX_INPUT_LEN);
    if (!text) return;

    if (!ensureReady()) return;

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
      let replyText = "";
      if (isAiEnabled) {
        try {
          replyText = await askAi(text, conversationHistory.slice(-MAX_HISTORY));
        } catch (err) {
          lastAiError = err && err.message ? err.message : String(err);
          dbg("AI فشل نهائياً: " + lastAiError);
        }
      }
      if (!replyText) replyText = localReply(text);

      conversationHistory.push({ role: "assistant", content: replyText });
      while (conversationHistory.length > MAX_HISTORY) conversationHistory.shift();

      if (typing && typing.parentNode) typing.remove();
      appendBubble("bot", replyText, wantsWa(text) ? text : null);
    } catch (err) {
      if (typing && typing.parentNode) typing.remove();
      dbg("submitUserMessage ERROR: " + (err && err.message ? err.message : err));
      appendBubble("bot", localReply(text));
    } finally {
      isBusy = false;
      updateModeUi();
    }
  }

  /* ================= تفويض الأحداث ================= */

  function handleDelegatedClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest("button, [role=button]") : null;
    if (!btn) return;
    if (!refs.panel || !refs.panel.contains(btn)) return;

    const txt = textOf(btn);

    if (btn === refs.send || /^(إرسال|ارسال|Envoyer|Send)$/i.test(txt)) {
      stopEvent(e);
      submitUserMessage(refs.input ? refs.input.value : "");
      return;
    }

    if (btn === refs.ai || /^AI\b/i.test(txt)) {
      stopEvent(e);
      isAiEnabled = !isAiEnabled;
      updateModeUi();
      dbg("AI → " + isAiEnabled);
      return;
    }

    if (btn === refs.font || /^A\s*[+\-−]$/.test(txt)) {
      stopEvent(e);
      isFontLarge = !isFontLarge;
      updateModeUi();
      return;
    }

    if (btn === refs.lang || /^(AR|FR|EN)\b/i.test(txt)) {
      stopEvent(e);
      const m = txt.match(/\b(AR|FR|EN)\b/i);
      if (m) {
        chatLang = m[1].toLowerCase();
        try {
          localStorage.setItem("gsm_yasser_lang", chatLang);
        } catch (_) {}
        updateModeUi();
        dbg("lang → " + chatLang);
      }
      return;
    }

    // خيارات قائمة اللغة (.gsm-tr-opt)
    if (btn.classList && btn.classList.contains("gsm-tr-opt")) {
      stopEvent(e);
      const l = normalizeLang(btn.getAttribute("data-chat-lang"));
      if (l) {
        chatLang = l;
        try {
          localStorage.setItem("gsm_yasser_lang", chatLang);
        } catch (_) {}
        updateModeUi();
      }
    }
  }

  function handleDelegatedKey(e) {
    if (e.key !== "Enter") return;
    const el = e.target;
    if (!refs.input || el !== refs.input) return;
    if (e.shiftKey) return;
    stopEvent(e);
    submitUserMessage(refs.input.value);
  }

  /* ================= مراقبة ظهور اللوحة ================= */

  function watchPanel() {
    if (typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(() => {
      if (!refs.ready) ensureReady();
    });
    try {
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (_) {}
  }

  /* ================= التهيئة ================= */

  function init() {
    chatLang = getStoredLang();
    setupDebug();

    // تفويض على مستوى document بوضع capture (يتجاوز أي سكربت قديم)
    document.addEventListener("click", handleDelegatedClick, true);
    document.addEventListener("keydown", handleDelegatedKey, true);

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        ensureReady();
        watchPanel();
      });
    } else {
      ensureReady();
      watchPanel();
    }

    dbg("init اكتمل");
  }

  init();
})();
