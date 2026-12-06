/* ==========================================================================
   GSM Yasser Server — assistant.js
   المساعد الذكي العائم (GSM Assistant) — دعم AR / FR / EN + فحص سريع + طلب PDF
   منصة استعلام مستقلة — طلب التقارير PDF عبر WhatsApp (الدفع بعد الاستلام)
   ========================================================================== */

(function (global) {
  "use strict";

  const doc = global.document;
  if (!doc) return;

  const GSMServer = (global.GSMServer = global.GSMServer || {});
  GSMServer.state = GSMServer.state || {};
  GSMServer.events = GSMServer.events || new EventTarget();
  GSMServer.services = GSMServer.services || {};

  const WHATSAPP_NUMBER =
    (GSMServer.config && GSMServer.config.whatsappNumber) || "213657241710";
  const WORKER_API_URL =
    (GSMServer.services && GSMServer.services.api && GSMServer.services.api.workerUrl) ||
    "https://gsm-yasser-api.yasserkhelifi125.workers.dev";

  const CHAT_TEXTS = {
    ar: {
      modeLocal: "محلي (مجاني)",
      modeAi: "AI نشط",
      placeholder: "اكتب سؤالك أو أدخل IMEI أو طراز مثل A2848...",
      send: "إرسال",
      welcome:
        "مرحباً بك في مساعد GSM Yasser Server. يمكنك سؤالي عن طريقة إيجاد IMEI، أو إرسال رقم IMEI / طراز (مثل A2848) للفحص الأولي، أو طلب تقرير PDF عبر WhatsApp (ادفع بعد الاستلام).",
      quick: [
        { label: "أين أجد IMEI؟", text: "أين أجد رقم IMEI؟" },
        { label: "طلب تقرير PDF", text: "كيف أطلب تقرير PDF عبر WhatsApp؟" },
        { label: "مثال A2848", text: "A2848" }
      ],
      whereImei:
        "يمكنك معرفة رقم IMEI بطلب *#06# من لوحة الاتصال، أو من الإعدادات ← عام ← حول، أو من درج شريحة SIM / غطاء الجهاز.",
      pdfOrder:
        "لطلب التقرير المفصل GSX + Sold By + Repairs بصيغة PDF، تواصل عبر WhatsApp على الرقم +213657241710 — يتم إرسال التقرير PDF والدفع بعد استلام التقرير.",
      lookupPrefix: "نتيجة الفحص الأولي:",
      modelLabel: "الجهاز / الطراز",
      modelNumLabel: "رقم الطراز",
      imeiLabel: "IMEI",
      deliveryLabel: "التسليم",
      deliveryVal: "تقرير PDF عبر WhatsApp — ادفع بعد الاستلام",
      waLinkText: "طلب تقرير PDF عبر WhatsApp",
      fallbackReply:
        "يمكنك إدخال رقم IMEI (15 رقماً) أو بادئة TAC أو رقم طراز مثل A2848 لعرض المعلومات الأولية، أو طلب التقرير المفصل بصيغة PDF عبر WhatsApp (+213657241710) مع الدفع بعد الاستلام."
    },
    fr: {
      modeLocal: "Local (Gratuit)",
      modeAi: "AI actif",
      placeholder: "Posez votre question ou saisissez un IMEI / modèle (ex. A2848)...",
      send: "Envoyer",
      welcome:
        "Bienvenue sur GSM Assistant. Vous pouvez demander où trouver l'IMEI, tester un IMEI ou un modèle (ex. A2848), ou commander un rapport PDF via WhatsApp (Paiement après réception).",
      quick: [
        { label: "Où trouver l'IMEI ?", text: "Où trouver l'IMEI ?" },
        { label: "Rapport PDF", text: "Comment commander un rapport PDF sur WhatsApp ?" },
        { label: "Exemple A2848", text: "A2848" }
      ],
      whereImei:
        "Composez *#06# sur le clavier téléphonique ou consultez Réglages → Général → Informations pour afficher l'IMEI.",
      pdfOrder:
        "Pour commander le rapport GSX + Sold By + Repairs en PDF, contactez WhatsApp au +213657241710 — rapport PDF envoyé et paiement après réception.",
      lookupPrefix: "Résultat initial :",
      modelLabel: "Modèle",
      modelNumLabel: "Numéro de modèle",
      imeiLabel: "IMEI",
      deliveryLabel: "Livraison",
      deliveryVal: "Rapport PDF via WhatsApp — Paiement après réception",
      waLinkText: "Commander le rapport PDF sur WhatsApp",
      fallbackReply:
        "Saisissez un IMEI à 15 chiffres, un TAC ou un modèle comme A2848 pour un aperçu initial, ou demandez le rapport PDF complet via WhatsApp (+213657241710) avec paiement après réception."
    },
    en: {
      modeLocal: "Local (Free)",
      modeAi: "AI Active",
      placeholder: "Ask a question or enter IMEI / model (e.g. A2848)...",
      send: "Send",
      welcome:
        "Welcome to GSM Assistant. Ask how to find your IMEI, enter an IMEI or model number (e.g. A2848) for an initial preview, or request a PDF report via WhatsApp (Pay after receiving the report).",
      quick: [
        { label: "Where is IMEI?", text: "Where can I find my IMEI?" },
        { label: "PDF Report", text: "How do I order a PDF report via WhatsApp?" },
        { label: "Sample A2848", text: "A2848" }
      ],
      whereImei:
        "Dial *#06# on your phone keypad or go to Settings → General → About to view your IMEI.",
      pdfOrder:
        "To order the GSX + Sold By + Repairs PDF report, contact WhatsApp at +213657241710 — PDF report delivered and pay after receiving the report.",
      lookupPrefix: "Initial check result:",
      modelLabel: "Device / Model",
      modelNumLabel: "Model Number",
      imeiLabel: "IMEI",
      deliveryLabel: "Delivery",
      deliveryVal: "PDF report via WhatsApp — Pay after receiving the report",
      waLinkText: "Order PDF Report on WhatsApp",
      fallbackReply:
        "Enter a 15-digit IMEI, TAC prefix, or model number like A2848 for initial details, or request the full PDF report via WhatsApp (+213657241710) with payment after receiving the report."
    }
  };

  let chatLang = ["ar", "fr", "en"].includes(GSMServer.state.lang) ? GSMServer.state.lang : "ar";
  let aiEnabled = false;
  let fontZoomed = false;

  function sanitizeText(val, maxLen = 300) {
    return String(val ?? "")
      .replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function cleanDigits(val, maxLen = 30) {
    const arabicIndic = "٠١٢٣٤٥٦٧٨٩";
    const easternArabic = "۰۱۲۳۴۵۶۷۸۹";
    return sanitizeText(val, maxLen)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/\D+/g, "");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getGenerator() {
    if (GSMServer.services && GSMServer.services.generator) {
      return GSMServer.services.generator;
    }
    return global.GSMGenerator || null;
  }

  function getResolver() {
    if (GSMServer.services && GSMServer.services.modelResolver) {
      return GSMServer.services.modelResolver;
    }
    return global.GSMModelResolver || null;
  }

  function buildWaUrl(queryText = "", modelName = "") {
    const gen = getGenerator();
    if (gen && typeof gen.buildWhatsAppOrderUrl === "function") {
      return gen.buildWhatsAppOrderUrl({
        service: "GSX + Sold By + Repairs",
        query: queryText,
        modelName,
        lang: chatLang
      });
    }
    const text = `GSX + Sold By + Repairs${queryText ? " - " + queryText : ""} (PDF - Pay after receiving)`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }

  function renderQuickBar() {
    const quickBar = doc.getElementById("gsmQuickBar");
    const input = doc.getElementById("gsmChatInput");
    const sendBtn = doc.getElementById("gsmChatSendBtn");
    const modeBadge = doc.getElementById("gsmModeBadge");
    const langTag = doc.getElementById("gsmActiveLangTag");

    const t = CHAT_TEXTS[chatLang] || CHAT_TEXTS.ar;

    if (langTag) langTag.textContent = chatLang.toUpperCase();
    if (modeBadge) modeBadge.textContent = aiEnabled ? t.modeAi : t.modeLocal;
    if (input) input.placeholder = t.placeholder;
    if (sendBtn) sendBtn.textContent = t.send;

    doc.querySelectorAll(".gsm-tr-opt[data-chat-lang]").forEach((opt) => {
      opt.classList.toggle("active", opt.getAttribute("data-chat-lang") === chatLang);
    });

    if (!quickBar) return;
    quickBar.innerHTML = (t.quick || [])
      .map(
        (q) =>
          `<button type="button" class="gsm-q-chip" data-quick-text="${escapeHtml(q.text)}">${escapeHtml(
            q.label
          )}</button>`
      )
      .join("");

    quickBar.querySelectorAll("[data-quick-text]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const txt = btn.getAttribute("data-quick-text") || "";
        if (txt) handleUserMessage(txt);
      });
    });
  }

  function appendBubble(role, htmlContent, waUrl = "") {
    const body = doc.getElementById("gsmChatBody");
    if (!body) return;

    const bubble = doc.createElement("div");
    bubble.className = `gsm-bubble ${role === "user" ? "user" : "bot"}`;
    bubble.innerHTML = htmlContent;

    if (role !== "user" && waUrl) {
      const t = CHAT_TEXTS[chatLang] || CHAT_TEXTS.ar;
      const bar = doc.createElement("div");
      bar.className = "gsm-bubble-tr-bar";
      bar.innerHTML = `<a href="${escapeHtml(
        waUrl
      )}" target="_blank" rel="noopener noreferrer" class="gsm-bubble-tr-btn">WhatsApp — ${escapeHtml(
        t.waLinkText
      )}</a>`;
      bubble.appendChild(bar);
    }

    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
  }

  function formatLookupReply(rawText) {
    const t = CHAT_TEXTS[chatLang] || CHAT_TEXTS.ar;
    const resolver = getResolver();
    const gen = getGenerator();

    let resolved = null;
    if (resolver && typeof resolver.resolveInput === "function") {
      resolved = resolver.resolveInput(rawText);
    }

    const report =
      (resolved && resolved.report) ||
      (gen && typeof gen.buildReport === "function"
        ? gen.buildReport(rawText, rawText)
        : {
            query: rawText,
            imei: cleanDigits(rawText, 15) || "—",
            modelName: rawText || "—",
            modelNumber: "—"
          });

    const modelName = report.modelName || report.device || "—";
    const modelNum = report.modelNumber || "—";
    const imeiVal = report.imei || cleanDigits(rawText, 15) || "—";

    const html = `
      <div><strong>${escapeHtml(t.lookupPrefix)}</strong></div>
      <div>• ${escapeHtml(t.modelLabel)}: <strong>${escapeHtml(modelName)}</strong></div>
      <div>• ${escapeHtml(t.modelNumLabel)}: <span class="ltr-num">${escapeHtml(modelNum)}</span></div>
      <div>• ${escapeHtml(t.imeiLabel)}: <span class="ltr-num">${escapeHtml(imeiVal)}</span></div>
      <div>• ${escapeHtml(t.deliveryLabel)}: ${escapeHtml(t.deliveryVal)}</div>
    `;

    return {
      html,
      waUrl: buildWaUrl(rawText, modelName)
    };
  }

  async function tryRemoteAiReply(text) {
    if (!aiEnabled || !WORKER_API_URL) return null;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;

    try {
      const res = await fetch(WORKER_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assistant_chat",
          message: text,
          lang: chatLang
        }),
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) return null;
      const data = await res.json();
      const reply = sanitizeText(data && (data.reply || data.answer || data.message), 700);
      return reply || null;
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function handleUserMessage(rawInput) {
    const text = sanitizeText(rawInput, 300);
    if (!text) return;

    appendBubble("user", escapeHtml(text));

    const t = CHAT_TEXTS[chatLang] || CHAT_TEXTS.ar;
    const lower = text.toLowerCase();
    const digits = cleanDigits(text, 25);
    const looksLikeModelNum = /^A\d{4}$/i.test(text);
    const looksLikeImeiOrTac = digits.length >= 6;
    const looksLikeIphoneQuery =
      /\biphone\b|\bipad\b|ايفون|آيفون/i.test(text) && text.length <= 40;

    if (looksLikeImeiOrTac || looksLikeModelNum || looksLikeIphoneQuery) {
      const res = formatLookupReply(text);
      appendBubble("bot", res.html, res.waUrl);
      return;
    }

    if (
      lower.includes("imei") ||
      lower.includes("*#06#") ||
      text.includes("أين") ||
      text.includes("أجد") ||
      lower.includes("trouver") ||
      lower.includes("find")
    ) {
      appendBubble("bot", escapeHtml(t.whereImei), buildWaUrl(text));
      return;
    }

    if (
      lower.includes("pdf") ||
      lower.includes("whatsapp") ||
      lower.includes("gsx") ||
      text.includes("تقرير") ||
      text.includes("دفع") ||
      text.includes("طلب") ||
      lower.includes("rapport") ||
      lower.includes("report")
    ) {
      appendBubble("bot", escapeHtml(t.pdfOrder), buildWaUrl(text));
      return;
    }

    const aiReply = await tryRemoteAiReply(text);
    if (aiReply) {
      appendBubble("bot", escapeHtml(aiReply), buildWaUrl(text));
      return;
    }

    appendBubble("bot", escapeHtml(t.fallbackReply), buildWaUrl(text));
  }

  function openChat() {
    const popup = doc.getElementById("gsmFloatingPopup");
    if (!popup) return;
    popup.classList.add("open");

    const body = doc.getElementById("gsmChatBody");
    if (body && body.children.length === 0) {
      const t = CHAT_TEXTS[chatLang] || CHAT_TEXTS.ar;
      appendBubble("bot", escapeHtml(t.welcome), buildWaUrl());
    }

    const input = doc.getElementById("gsmChatInput");
    if (input) input.focus();
  }

  function closeChat() {
    const popup = doc.getElementById("gsmFloatingPopup");
    const trMenu = doc.getElementById("gsmTranslateMenu");
    if (popup) popup.classList.remove("open");
    if (trMenu) trMenu.classList.remove("open");
  }

  function toggleChat() {
    const popup = doc.getElementById("gsmFloatingPopup");
    if (!popup) return;
    if (popup.classList.contains("open")) {
      closeChat();
    } else {
      openChat();
    }
  }

  function setChatLanguage(newLang) {
    if (!["ar", "fr", "en"].includes(newLang)) return;
    chatLang = newLang;
    renderQuickBar();
    const trMenu = doc.getElementById("gsmTranslateMenu");
    if (trMenu) trMenu.classList.remove("open");
  }

  function bindAssistantEvents() {
    const fab = doc.getElementById("gsmFloatingFab");
    const closeBtn = doc.getElementById("gsmChatCloseBtn");
    const menuFaq = doc.getElementById("menuFaq");
    const drawerMenu = doc.getElementById("headerDropdownMenu");

    if (fab) fab.addEventListener("click", toggleChat);
    if (closeBtn) closeBtn.addEventListener("click", closeChat);
    if (menuFaq) {
      menuFaq.addEventListener("click", () => {
        if (drawerMenu) drawerMenu.classList.remove("open");
        openChat();
      });
    }

    const trBtn = doc.getElementById("gsmTranslateBtn");
    const trMenu = doc.getElementById("gsmTranslateMenu");
    if (trBtn && trMenu) {
      trBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        trMenu.classList.toggle("open");
      });

      trMenu.querySelectorAll(".gsm-tr-opt[data-chat-lang]").forEach((opt) => {
        opt.addEventListener("click", () => {
          setChatLanguage(opt.getAttribute("data-chat-lang") || "ar");
        });
      });

      doc.addEventListener("click", (e) => {
        if (!trMenu.contains(e.target) && !trBtn.contains(e.target)) {
          trMenu.classList.remove("open");
        }
      });
    }

    const zoomBtn = doc.getElementById("gsmFontZoomBtn");
    const popup = doc.getElementById("gsmFloatingPopup");
    if (zoomBtn && popup) {
      zoomBtn.addEventListener("click", () => {
        fontZoomed = !fontZoomed;
        popup.classList.toggle("font-xl", fontZoomed);
        zoomBtn.classList.toggle("active", fontZoomed);
      });
    }

    const aiBtn = doc.getElementById("gsmAiToggleBtn");
    if (aiBtn) {
      aiBtn.addEventListener("click", () => {
        aiEnabled = !aiEnabled;
        aiBtn.classList.toggle("active", aiEnabled);
        renderQuickBar();
      });
    }

    const form = doc.getElementById("gsmChatForm");
    const input = doc.getElementById("gsmChatInput");
    if (form && input) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = input.value;
        input.value = "";
        handleUserMessage(val);
      });
    }

    GSMServer.events.addEventListener("gsm:app-ready", () => {
      if (GSMServer.state.lang && ["ar", "fr", "en"].includes(GSMServer.state.lang)) {
        chatLang = GSMServer.state.lang;
        renderQuickBar();
      }
    });
  }

  function initAssistant() {
    renderQuickBar();
    bindAssistantEvents();

    const apiObj = {
      open: openChat,
      close: closeChat,
      toggle: toggleChat,
      setLanguage: setChatLanguage,
      sendMessage: handleUserMessage
    };

    GSMServer.services.assistant = apiObj;
    global.GSMAssistant = apiObj;
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", initAssistant, { once: true });
  } else {
    initAssistant();
  }
})(typeof window !== "undefined" ? window : this);
