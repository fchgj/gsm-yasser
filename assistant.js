/**
 * assistant.js
 * مساعد GSM Assistant المحدّث في الجذر الرئيسي للمستودع
 * يدعم وضع AI عبر Cloudflare Worker مع العودة التلقائية للرد المحلي عند الحاجة.
 */
(function () {
  "use strict";

  const AI_WORKER_URL = "https://gsm-yasser-ai.yasserkhelifi125.workers.dev";
  const WA_NUMBER = "213657241710";
  const AI_TIMEOUT_MS = 12000;

  let isAiEnabled = true;
  let chatLang = "ar";
  let isFontLarge = false;
  let lastUserQuery = "";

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

  function buildWhatsAppOrderUrl(queryText) {
    const safePhone = sanitizePhone(WA_NUMBER);
    const clean = String(queryText || lastUserQuery || "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim()
      .slice(0, 120);

    const header =
      chatLang === "fr"
        ? "Bonjour GSM Yasser Server, je souhaite commander le rapport PDF (GSX + Sold By + Repairs) — paiement après réception du rapport :"
        : chatLang === "en"
        ? "Hello GSM Yasser Server, I would like to order the PDF report (GSX + Sold By + Repairs) — pay after receiving the report:"
        : "مرحباً GSM Yasser Server، أود طلب تقرير PDF (GSX + Sold By + Repairs) — ادفع بعد استلام التقرير:";

    const text = clean ? `${header}\n${clean}` : header;
    return `https://wa.me/${safePhone}?text=${encodeURIComponent(text)}`;
  }

  function updateModeUi() {
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const badge = document.getElementById("gsmModeBadge");
    const langTag = document.getElementById("gsmActiveLangTag");
    const input = document.getElementById("gsmChatInput");
    const sendBtn = document.getElementById("gsmChatSendBtn");

    if (langTag) {
      langTag.textContent = chatLang.toUpperCase();
    }

    document.querySelectorAll(".gsm-tr-opt").forEach((opt) => {
      const optLang = normalizeLang(opt.getAttribute("data-chat-lang"));
      opt.classList.toggle("active", optLang === chatLang);
    });

    if (aiBtn) {
      aiBtn.classList.toggle("active", isAiEnabled);
      aiBtn.textContent = isAiEnabled ? "AI نشط" : "محلي";
    }

    if (badge) {
      if (chatLang === "fr") {
        badge.textContent = isAiEnabled ? "AI + Local" : "Local (gratuit)";
      } else if (chatLang === "en") {
        badge.textContent = isAiEnabled ? "AI + Local" : "Local (free)";
      } else {
        badge.textContent = isAiEnabled ? "AI + محلي" : "محلي (مجاني)";
      }
    }

    if (input) {
      input.placeholder =
        chatLang === "fr"
          ? "Posez votre question ou saisissez IMEI / modèle (ex: A2848)..."
          : chatLang === "en"
          ? "Ask a question or enter IMEI / model (e.g. A2848)..."
          : "اكتب سؤالك أو أدخل IMEI أو طراز مثل A2848...";
    }

    if (sendBtn) {
      sendBtn.textContent =
        chatLang === "fr" ? "Envoyer" : chatLang === "en" ? "Send" : "إرسال";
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
      btn.className = "gsm-q-chip";
      btn.textContent = item.label;
      btn.addEventListener("click", () => {
        submitUserMessage(item.q);
      });
      fragment.appendChild(btn);
    });

    quickBar.replaceChildren(fragment);
  }

  function appendBubble(role, text, rawQueryForWa) {
    const body = document.getElementById("gsmChatBody");
    if (!body) return null;

    const bubble = document.createElement("div");
    bubble.className = `gsm-bubble ${role === "user" ? "user" : "bot"}`;

    const textNode = document.createElement("div");
    textNode.className = "gsm-bubble-text";
    textNode.textContent = String(text || "");
    bubble.appendChild(textNode);

    if (role === "bot") {
      const waLink = document.createElement("a");
      waLink.href = buildWhatsAppOrderUrl(rawQueryForWa || lastUserQuery);
      waLink.target = "_blank";
      waLink.rel = "noopener noreferrer";
      waLink.className = "wa-btn";
      waLink.style.marginTop = "8px";
      waLink.textContent =
        chatLang === "fr"
          ? "Commander le rapport PDF sur WhatsApp 📩"
          : chatLang === "en"
          ? "Order PDF Report via WhatsApp 📩"
          : "طلب تقرير PDF عبر WhatsApp 📩";
      bubble.appendChild(waLink);
    }

    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
    return bubble;
  }

  function updateBubbleText(bubble, nextText, rawQueryForWa) {
    const body = document.getElementById("gsmChatBody");
    if (!bubble) {
      appendBubble("bot", nextText, rawQueryForWa);
      return;
    }

    const textEl = bubble.querySelector(".gsm-bubble-text") || bubble.firstElementChild;
    if (textEl) {
      textEl.textContent = String(nextText || "");
    }

    const waLink = bubble.querySelector("a.wa-btn");
    if (waLink) {
      waLink.href = buildWhatsAppOrderUrl(rawQueryForWa || lastUserQuery);
    }

    if (body) {
      body.scrollTop = body.scrollHeight;
    }
  }

  function getLocalReply(rawText) {
    const clean = String(rawText || "").trim();
    const q = clean.toLowerCase();
    const imeiMatch = clean.match(/\b\d{15}\b/);
    const modelMatch = clean.match(/\ba\d{4}\b/i);

    if (chatLang === "fr") {
      if (imeiMatch) {
        return `Réponse locale : Numéro IMEI détecté (${imeiMatch[0]}). Vous pouvez lancer la vérification initiale sur la page ou commander un rapport PDF complet (GSX + Sold By + Repairs) sur WhatsApp (+213657241710) — paiement après réception.`;
      }
      if (modelMatch) {
        return `Réponse locale : Le code modèle ${modelMatch[0].toUpperCase()} correspond à un identifiant matériel iPhone. Vous pouvez le saisir dans le champ de vérification initiale sur la page ou commander un rapport PDF complet sur WhatsApp (+213657241710) — paiement après réception.`;
      }
      if (q.includes("imei")) {
        return "Réponse locale : Composez *#06# sur votre téléphone ou consultez Réglages > Général > Informations pour afficher l'IMEI (15 chiffres).";
      }
      if (q.includes("iphone") || q.includes("apple")) {
        return "Réponse locale : Pour vérifier un iPhone ou identifier un modèle (comme A2848), utilisez la vérification initiale sur la page ou demandez un rapport PDF (GSX + Sold By + Repairs) sur WhatsApp (+213657241710) — paiement après réception.";
      }
      return `Réponse locale : Pour "${clean}", utilisez la vérification initiale sur la page ou commandez un rapport PDF (GSX + Sold By + Repairs) via WhatsApp (+213657241710) — paiement après réception.`;
    }

    if (chatLang === "en") {
      if (imeiMatch) {
        return `Local reply: IMEI detected (${imeiMatch[0]}). You can run the free check on the page or order a detailed PDF report (GSX + Sold By + Repairs) via WhatsApp (+213657241710) — pay after receiving the report.`;
      }
      if (modelMatch) {
        return `Local reply: Model code ${modelMatch[0].toUpperCase()} can be entered in the initial check box on the page, or you can order a detailed PDF report via WhatsApp (+213657241710) — pay after receiving the report.`;
      }
      if (q.includes("imei")) {
        return "Local reply: Dial *#06# or go to Settings > General > About to find your 15-digit IMEI.";
      }
      if (q.includes("iphone") || q.includes("apple")) {
        return "Local reply: To check an iPhone or look up a model number (like A2848), use the free check on the page or order a PDF report (GSX + Sold By + Repairs) via WhatsApp (+213657241710) — pay after receiving the report.";
      }
      return `Local reply: Regarding "${clean}", run the initial check on the page or order a PDF report (GSX + Sold By + Repairs) via WhatsApp (+213657241710) — pay after receiving the report.`;
    }

    if (imeiMatch) {
      return `رد محلي: تم رصد رقم IMEI (${imeiMatch[0]}). يمكنك استخدام الفحص الأولي في الصفحة أو طلب تقرير PDF مفصل (GSX + Sold By + Repairs) عبر WhatsApp (+213657241710) — ادفع بعد استلام التقرير.`;
    }
    if (modelMatch) {
      return `رد محلي: رقم الطراز ${modelMatch[0].toUpperCase()} يمكن إدخاله في نموذج الفحص الأولي في الصفحة، أو يمكنك طلب تقرير PDF مفصل (GSX + Sold By + Repairs) عبر WhatsApp (+213657241710) — ادفع بعد استلام التقرير.`;
    }
    if (q.includes("imei")) {
      return "رد محلي: اطلب *#06# من هاتفك أو ادخل إلى الإعدادات > عام > حول لمعرفة رقم IMEI المكون من 15 رقماً.";
    }
    if (q.includes("ايفون") || q.includes("آيفون") || q.includes("iphone")) {
      return "رد محلي: هاتف iPhone هو سلسلة هواتف ذكية من Apple. يمكنك إدخال رقم IMEI أو رقم الطراز (مثل A2848) في الفحص الأولي بالصفحة، أو طلب تقرير PDF (GSX + Sold By + Repairs) عبر WhatsApp (+213657241710) — ادفع بعد استلام التقرير.";
    }
    if (q.includes("تقرير") || q.includes("pdf") || q.includes("دفع") || q.includes("سعر")) {
      return "رد محلي: يتم طلب تقرير PDF المفصل (GSX + Sold By + Repairs) عبر WhatsApp (+213657241710) ويُرسل التقرير إلى العميل — ادفع بعد استلام التقرير.";
    }
    return `رد محلي: بخصوص "${clean}"، يمكنك الفحص الأولي في الصفحة أو طلب تقرير PDF مفصل (GSX + Sold By + Repairs) عبر WhatsApp (+213657241710) — ادفع بعد استلام التقرير.`;
  }

  function extractReplyText(payload) {
    if (!payload) return "";
    if (typeof payload === "string") return payload.trim();
    if (typeof payload.reply === "string" && payload.reply.trim()) return payload.reply.trim();
    if (typeof payload.response === "string" && payload.response.trim()) return payload.response.trim();
    if (typeof payload.message === "string" && payload.message.trim()) return payload.message.trim();
    if (payload.data && typeof payload.data.reply === "string" && payload.data.reply.trim()) {
      return payload.data.reply.trim();
    }
    if (payload.result && typeof payload.result.reply === "string" && payload.result.reply.trim()) {
      return payload.result.reply.trim();
    }
    return "";
  }

  async function fetchWorkerAiReply(userText) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const response = await fetch(AI_WORKER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          message: userText,
          prompt: userText,
          lang: chatLang
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      let parsed;
      if (contentType.includes("application/json")) {
        parsed = await response.json();
      } else {
        const rawText = await response.text();
        try {
          parsed = JSON.parse(rawText);
        } catch (_) {
          parsed = rawText;
        }
      }

      const replyText = extractReplyText(parsed);
      if (!replyText) {
        throw new Error("Empty AI reply");
      }

      return replyText;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function submitUserMessage(rawText) {
    const clean = String(rawText || "").trim();
    if (!clean) return;

    lastUserQuery = clean;

    const input = document.getElementById("gsmChatInput");
    if (input) input.value = "";

    appendBubble("user", clean, clean);

    if (!isAiEnabled) {
      appendBubble("bot", getLocalReply(clean), clean);
      return;
    }

    const thinkingText =
      chatLang === "fr"
        ? "Connexion à l'assistant AI..."
        : chatLang === "en"
        ? "Connecting to AI assistant..."
        : "جاري الاتصال بالمساعد AI...";
    const thinkingBubble = appendBubble("bot", thinkingText, clean);

    try {
      const aiReply = await fetchWorkerAiReply(clean);
      updateBubbleText(thinkingBubble, aiReply, clean);
    } catch (_) {
      updateBubbleText(thinkingBubble, getLocalReply(clean), clean);
    }
  }

  function initAssistant() {
    chatLang = getStoredLang();

    const fab = document.getElementById("gsmFloatingFab");
    const popup = document.getElementById("gsmFloatingPopup");
    const closeBtn = document.getElementById("gsmChatCloseBtn");
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const zoomBtn = document.getElementById("gsmFontZoomBtn");
    const trBtn = document.getElementById("gsmTranslateBtn");
    const trMenu = document.getElementById("gsmTranslateMenu");
    const form = document.getElementById("gsmChatForm");
    const menuFaq = document.getElementById("menuFaq");

    function openChat() {
      if (!popup) return;
      popup.classList.add("open");
      const body = document.getElementById("gsmChatBody");
      if (body && body.children.length === 0) {
        const welcome =
          chatLang === "fr"
            ? "Bienvenue sur GSM Assistant (AI + Local). Posez votre question ou saisissez un IMEI ou modèle (ex: A2848)."
            : chatLang === "en"
            ? "Welcome to GSM Assistant (AI + Local). Ask a question or enter an IMEI or model (e.g. A2848)."
            : "مرحباً بك في GSM Assistant (AI + محلي). اكتب سؤالك أو أدخل رقم IMEI أو رقم طراز مثل A2848.";
        appendBubble("bot", welcome, "A2848");
      }
    }

    if (fab && !fab.dataset.gsmBound) {
      fab.dataset.gsmBound = "1";
      fab.addEventListener("click", () => {
        if (!popup) return;
        if (popup.classList.contains("open")) {
          popup.classList.remove("open");
        } else {
          openChat();
        }
      });
    }

    if (menuFaq && !menuFaq.dataset.gsmBound) {
      menuFaq.dataset.gsmBound = "1";
      menuFaq.addEventListener("click", () => {
        const dd = document.getElementById("headerDropdownMenu");
        if (dd) dd.classList.remove("open");
        openChat();
      });
    }

    if (closeBtn && popup && !closeBtn.dataset.gsmBound) {
      closeBtn.dataset.gsmBound = "1";
      closeBtn.addEventListener("click", () => popup.classList.remove("open"));
    }

    if (aiBtn && !aiBtn.dataset.gsmBound) {
      aiBtn.dataset.gsmBound = "1";
      aiBtn.addEventListener("click", () => {
        isAiEnabled = !isAiEnabled;
        updateModeUi();
      });
    }

    if (zoomBtn && popup && !zoomBtn.dataset.gsmBound) {
      zoomBtn.dataset.gsmBound = "1";
      zoomBtn.addEventListener("click", () => {
        isFontLarge = !isFontLarge;
        popup.classList.toggle("font-xl", isFontLarge);
        zoomBtn.classList.toggle("active", isFontLarge);
      });
    }

    if (trBtn && trMenu && !trBtn.dataset.gsmBound) {
      trBtn.dataset.gsmBound = "1";
      trBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        trMenu.classList.toggle("open");
      });

      document.querySelectorAll(".gsm-tr-opt").forEach((opt) => {
        if (opt.dataset.gsmBound) return;
        opt.dataset.gsmBound = "1";
        opt.addEventListener("click", () => {
          const selected = normalizeLang(opt.getAttribute("data-chat-lang"));
          if (selected) {
            chatLang = selected;
            trMenu.classList.remove("open");
            updateModeUi();
          }
        });
      });

      document.addEventListener("click", (e) => {
        if (!trMenu.contains(e.target) && e.target !== trBtn) {
          trMenu.classList.remove("open");
        }
      });
    }

    if (form && !form.dataset.gsmBound) {
      form.dataset.gsmBound = "1";
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.getElementById("gsmChatInput");
        if (!input) return;
        submitUserMessage(input.value);
      });
    }

    document.querySelectorAll("[data-lang]").forEach((btn) => {
      if (btn.dataset.gsmLangSync) return;
      btn.dataset.gsmLangSync = "1";
      btn.addEventListener("click", () => {
        const pageLang = normalizeLang(btn.getAttribute("data-lang"));
        if (pageLang) {
          chatLang = pageLang;
          updateModeUi();
        }
      });
    });

    updateModeUi();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAssistant);
  } else {
    initAssistant();
  }
})();
