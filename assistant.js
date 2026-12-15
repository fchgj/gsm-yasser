/**
 * assistant.js (v5 — نهائي مبسّط)
 * GSM Yasser Server
 */
(function () {
  "use strict";

  if (window.__GSM_V5__) return;
  window.__GSM_V5__ = true;

  const AI_URL = "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";
  const WA_NUM = "213657241710";
  const TG_BOT = "https://t.me/YOUR_BOT_USERNAME"; // ← اسم بوت تلغرام

  let lang = "ar";
  let aiOn = true;
  let busy = false;
  let lastQ = "";

  // ===== إخفاء أي زر قديم في أسفل اليمين =====
  function hideOldFab() {
    document.querySelectorAll("button, a, div").forEach(function (el) {
      if (el.id === "gsmFab" || el.id === "gsmChatPanel" || el.id === "gsmDbgBox") return;
      if (el.closest && el.closest("#gsmChatPanel")) return;
      const r = el.getBoundingClientRect();
      if (r.width > 30 && r.width < 90 && r.height > 30 && r.height < 90 &&
          r.right > window.innerWidth - 100 && r.bottom > window.innerHeight - 100) {
        const txt = (el.textContent || "").trim();
        if (/💬|chat|مساعد|دعم/i.test(txt)) {
          el.style.setProperty("display", "none", "important");
        }
      }
    });
  }

  // ===== إنشاء الزر العائم =====
  function makeFab() {
    if (document.getElementById("gsmFab")) return;
    const b = document.createElement("button");
    b.id = "gsmFab";
    b.type = "button";
    b.textContent = "💬";
    b.style.cssText =
      "position:fixed!important;right:20px!important;bottom:20px!important;" +
      "width:60px!important;height:60px!important;border-radius:50%!important;" +
      "border:0!important;background:#0ea5e9!important;color:#fff!important;" +
      "font-size:28px!important;display:flex!important;align-items:center!important;" +
      "justify-content:center!important;cursor:pointer!important;" +
      "box-shadow:0 6px 20px rgba(14,165,233,.6)!important;" +
      "z-index:2147483640!important;pointer-events:auto!important;" +
      "touch-action:manipulation!important;-webkit-tap-highlight-color:transparent!important;";
    b.onclick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    };
    document.body.appendChild(b);
  }

  // ===== إنشاء اللوحة =====
  function makePanel() {
    if (document.getElementById("gsmChatPanel")) return;
    const p = document.createElement("div");
    p.id = "gsmChatPanel";
    p.style.cssText =
      "position:fixed!important;right:20px!important;bottom:90px!important;" +
      "width:min(92vw,360px)!important;height:min(72vh,540px)!important;" +
      "background:#0b1a2b!important;color:#e5eef8!important;" +
      "border-radius:16px!important;display:none!important;flex-direction:column!important;" +
      "overflow:hidden!important;box-shadow:0 20px 50px rgba(0,0,0,.6)!important;" +
      "z-index:2147483641!important;font-family:system-ui,sans-serif!important;";
    p.innerHTML = `
      <div style="background:#0ea5e9;padding:10px 12px;display:flex;align-items:center;gap:6px;color:#fff">
        <span style="flex:1;font-weight:700;font-size:14px">GSM Assistant</span>
        <button type="button" data-act="ai" style="border:0;background:rgba(255,255,255,.2);color:#fff;padding:4px 8px;border-radius:8px;font-size:12px;cursor:pointer">AI</button>
        <button type="button" data-act="lang" style="border:0;background:rgba(255,255,255,.2);color:#fff;padding:4px 8px;border-radius:8px;font-size:12px;cursor:pointer">AR</button>
        <button type="button" data-act="close" style="border:0;background:rgba(255,255,255,.3);color:#fff;padding:4px 8px;border-radius:8px;font-size:12px;cursor:pointer">✕</button>
      </div>
      <div id="gsmBody" dir="rtl" style="flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;background:#0b1a2b"></div>
      <div style="display:flex;gap:6px;padding:8px;border-top:1px solid rgba(255,255,255,.1);background:#0b1a2b">
        <input id="gsmInput" type="text" placeholder="اكتب سؤالك..." style="flex:1;padding:10px;border-radius:10px;border:1px solid #1e3a5f;background:#12263f;color:#fff;font-size:14px;outline:none" />
        <button type="button" data-act="send" style="padding:0 14px;border-radius:10px;border:0;background:#0ea5e9;color:#fff;font-weight:700;cursor:pointer">إرسال</button>
      </div>
    `;
    document.body.appendChild(p);

    // ربط الأزرار
    p.querySelector('[data-act="close"]').onclick = function (e) {
      e.preventDefault(); e.stopPropagation(); p.style.setProperty("display", "none", "important");
    };
    p.querySelector('[data-act="send"]').onclick = function (e) {
      e.preventDefault(); e.stopPropagation(); send();
    };
    p.querySelector('[data-act="ai"]').onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      aiOn = !aiOn;
      this.style.background = aiOn ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.05)";
    };
    p.querySelector('[data-act="lang"]').onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      const order = ["ar", "fr", "en"];
      lang = order[(order.indexOf(lang) + 1) % order.length];
      this.textContent = lang.toUpperCase();
      const inp = document.getElementById("gsmInput");
      if (inp) {
        inp.dir = lang === "ar" ? "rtl" : "ltr";
        inp.placeholder = lang === "fr" ? "Votre question..." : lang === "en" ? "Your question..." : "اكتب سؤالك...";
      }
    };
    document.getElementById("gsmInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    });
  }

  // ===== إظهار/إخفاء =====
  function toggle() {
    makePanel();
    const p = document.getElementById("gsmChatPanel");
    const isOpen = p.style.display === "flex";
    p.style.setProperty("display", isOpen ? "none" : "flex", "important");
    if (!isOpen) {
      if (!document.querySelector("#gsmBody .gsm-bubble")) {
        addBubble("bot", lang === "fr"
          ? "Bienvenue chez GSM Yasser Server ! 👋"
          : lang === "en"
          ? "Welcome to GSM Yasser Server! 👋"
          : "أهلاً بك في GSM Yasser Server! 👋");
      }
      setTimeout(function () { const i = document.getElementById("gsmInput"); if (i) i.focus(); }, 100);
    }
  }

  // ===== فقاعات =====
  function addBubble(role, text, withBtns) {
    const body = document.getElementById("gsmBody");
    if (!body) return;
    const b = document.createElement("div");
    b.className = "gsm-bubble " + role;
    b.style.cssText =
      "max-width:88%;padding:9px 12px;border-radius:14px;font-size:14px;" +
      "line-height:1.55;white-space:pre-wrap;word-break:break-word;" +
      (role === "user"
        ? "align-self:flex-end;background:#0ea5e9;color:#fff;border-bottom-right-radius:4px;"
        : "align-self:flex-start;background:#12263f;color:#e5eef8;border:1px solid #1e3a5f;border-bottom-left-radius:4px;");
    b.textContent = text;
    if (withBtns) {
      const d = document.createElement("div");
      d.style.cssText = "display:flex;gap:6px;margin-top:8px;flex-wrap:wrap";
      const wa = document.createElement("a");
      wa.href = "https://wa.me/" + WA_NUM + "?text=" + encodeURIComponent("مرحباً GSM Yasser Server، أود طلب تقرير PDF:\n" + lastQ);
      wa.target = "_blank"; wa.rel = "noopener";
      wa.style.cssText = "padding:6px 10px;border-radius:10px;background:#25d366;color:#fff;text-decoration:none;font-size:12px;font-weight:600";
      wa.textContent = "واتساب";
      const tg = document.createElement("a");
      tg.href = TG_BOT; tg.target = "_blank"; tg.rel = "noopener";
      tg.style.cssText = "padding:6px 10px;border-radius:10px;background:#229ed9;color:#fff;text-decoration:none;font-size:12px;font-weight:600";
      tg.textContent = "تلغرام";
      d.appendChild(wa); d.appendChild(tg);
      b.appendChild(d);
    }
    body.appendChild(b);
    body.scrollTop = body.scrollHeight;
  }

  // ===== إرسال =====
  async function send() {
    if (busy) return;
    const inp = document.getElementById("gsmInput");
    const text = (inp.value || "").trim();
    if (!text) return;
    inp.value = "";
    lastQ = text;
    addBubble("user", text);

    busy = true;
    const body = document.getElementById("gsmBody");
    const typing = document.createElement("div");
    typing.className = "gsm-bubble bot";
    typing.style.cssText = "align-self:flex-start;background:#12263f;color:#e5eef8;border:1px solid #1e3a5f;padding:9px 12px;border-radius:14px;font-size:14px";
    typing.textContent = "…";
    body.appendChild(typing);
    body.scrollTop = body.scrollHeight;

    let reply = "";
    if (aiOn) {
      try {
        const r = await fetch(AI_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, lang: lang })
        });
        if (r.ok) {
          const d = await r.json();
          reply = d.reply || d.response || d.answer || d.message || d.text || d.result || "";
        }
      } catch (_) {}
    }
    if (!reply) reply = localReply(text);

    typing.remove();
    addBubble("bot", reply, /(pdf|rapport|report|تقرير|واتساب|تلغرام|support|دعم)/i.test(text));
    busy = false;
  }

  function localReply(q) {
    const s = String(q).toLowerCase();
    if (/imei/.test(s)) return lang === "fr" ? "IMEI : Réglages → Général → À propos, ou composez *#06#." : lang === "en" ? "IMEI: Settings → General → About, or dial *#06#." : "IMEI: الإعدادات ← عام ← حول، أو اطلب *#06#.";
    if (/pdf|rapport|report|تقرير/.test(s)) return lang === "fr" ? "Commandez le rapport PDF via WhatsApp — paiement après réception." : lang === "en" ? "Order the PDF report via WhatsApp — pay after receiving." : "اطلب تقرير PDF عبر واتساب — الدفع بعد الاستلام.";
    if (/دعم|support/.test(s)) return lang === "fr" ? "Support via WhatsApp ou Telegram." : lang === "en" ? "Support via WhatsApp or Telegram." : "الدعم عبر واتساب أو تلغرام.";
    return lang === "fr" ? "Je peux vous aider : IMEI, modèles iPhone, rapport PDF." : lang === "en" ? "I can help: IMEI, iPhone models, PDF report." : "يمكنني مساعدتك في IMEI، طرازات iPhone، أو تقرير PDF.";
  }

  // ===== بدء =====
  function boot() {
    hideOldFab();
    makeFab();
    setTimeout(hideOldFab, 800);
    setTimeout(hideOldFab, 2000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
