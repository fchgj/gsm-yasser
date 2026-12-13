/**
 * assistant.js  (v3 — الإصدار الكامل)
 * مساعد GSM Assistant لموقع GSM Yasser Server
 *
 * يحل مشكلتين:
 *  1) الأزرار لا تعمل: يكتشف عناصر الشات تلقائياً (حتى لو اختلفت المعرّفات)
 *     ويربط الأزرار بالتفويض على مستوى الصفحة، فيتجاوز أي سكربت قديم متعارض.
 *  2) عدم رد AI: يجرّب 3 طرق اتصال بالـ Worker، ويقرأ أي صيغة رد،
 *     ويعود للرد المحلي مع تنبيه واضح عند الفشل.
 *
 * وضع الفحص على الهاتف: افتح الموقع مع ?gsmdebug=1 (وللإيقاف ?gsmdebug=0)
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
  const refs = { ready: false };

  /* ================= فحص الهاتف ================= */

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
      const txt = JSON.parse(sessionStorage.getItem(DBG_KEY) || "[]").join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
      }
    };
    document.getElementById("gsmDbgClear").onclick = () => {
      sessionStorage.setItem(DBG_KEY, "[]");
      renderDbg();
    };
    document.getElementById("gsmDbgHide").onclick = () => box.remove();

    dbg("--- تم تحميل assistant v3 ---");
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
    return digits || "213657241710";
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

  /* ================= اكتشاف عناصر الصفحة ================= */

  function injectFallbackCss() {
    if ($("gsmAssistantFallbackCss")) return;
    const style = document.createElement("style");
    style.id = "gsmAssistantFallbackCss";
    style.textContent =
      ":where(.gsm-bubble){width:fit-content;max-width:88%;padding:10px 12px;margin:6px 10px;border-radius:14px;line-height:1.6;word-break:break-word;white-space:pre-wrap;box-sizing:border-box}" +
      ":where(.gsm-bubble.user){background:#0ea5e9;color:#fff;margin-inline-end:auto}" +
      ":where(.gsm-bubble.bot){background:rgba(255,255,255,.08);margin-inline-start:auto}" +
      ":where(.gsm-bubble .wa-btn){display:inline-block;margin-top:8px;padding:6px 10px;border-radius:10px;background:#25d366;color:#fff;text-decoration:none;font-size:.9em}" +
      ":where(.gsm-q-chip){margin:4px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer}";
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

    // اللوحة: أقرب سلف يحتوي على عبارة GSM Assistant
    let panel = input.parentElement;
    for (let el = input.parentElement, i = 0; el && i < 10; el = el.parentElement, i++) {
      if (/GSM Assistant/i.test(el.textContent || "") && el.querySelector("button")) {
        panel = el;
        break;
      }
    }

    if (!panel || panel.offsetHeight === 0) {
      refs.ready = false;
      return false; // اللوحة مخفية حالياً، نعيد المحاولة لاحقاً
    }

    const btns = Array.from(panel.querySelectorAll("button, [role=button], a"));
    const byText = (re) => btns.find((b) => re.test(textOf(b)));

    refs.input = input;
    refs.panel = panel;
    refs.send = $("gsmChatSendBtn") || byText(/^(إرسال|ارسال|Envoyer|Send)$/i) || null;
    refs.ai = $("gsmAiToggleBtn") || byText(/^AI\b/i) || null;
    refs.font = $("gsmFontToggleBtn") || byText(/^A\s*[+\-−]$/) || null;
    refs.hasLangOptions = !!panel.querySelector(".gsm-tr-opt");
    refs.lang = refs.hasLangOptions ? null : btns.find((b) => /^(AR|FR|EN)\b/i.test(textOf(b))) || null;
    refs.quickBar = $("gsmQuickBar") || null;
    refs.langTag = $("gsmActiveLangTag") || null;
    refs.badge =
      $("gsmModeBadge") ||
      Array.from(panel.querySelectorAll("*")).find(
        (el) =>
          el.children.length === 0 &&
          !el.closest("button") &&
          textOf(el).length < 30 &&
          /(محلي|Local|AI \+)/i.test(textOf(el))
      ) ||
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
    if (!refs.body || refs.body.querySelector(".gsm-bubble")) return;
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
      if (/(AR|FR|EN)/i.test(n.nodeValue)) {
        n.nodeValue = n.nodeValue.replace(/(AR|FR|EN)/i, chatLang.toUpperCase());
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
    bubble.className = `gsm-bubble ${role === "user" ? "user" : "bot"}`;

    const textNode = document.createElement("div");
    textNode.className = "gsm-bubble
