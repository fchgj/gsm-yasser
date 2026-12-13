
/* =====================================================
   GSM YASSER SERVER - AI ASSISTANT
   Arabic / French / English
   Cloudflare Worker + Local Fallback
   ===================================================== */

(function () {
  "use strict";

  if (window.GSMYasserAssistantLoaded) return;
  window.GSMYasserAssistantLoaded = true;

  const AI_WORKER_URL =
    "https://gsm-yasser-bot.yasserkhelifi125.workers.dev";

  const WA_NUMBER = "213657241710";
  const AI_TIMEOUT_MS = 15000;
  const MAX_HISTORY = 12;

  let isAiEnabled = true;
  let isBusy = false;
  let chatLang = "ar";
  let lastUserQuery = "";

  const conversationHistory = [];

  const $ = (id) => document.getElementById(id);

  function normalizeLang(lang) {
    lang = String(lang || "").toLowerCase().trim();
    return ["ar", "fr", "en"].includes(lang) ? lang : null;
  }

  function getLanguage() {
    try {
      const saved = normalizeLang(
        localStorage.getItem("gsm_yasser_lang")
      );
      if (saved) return saved;
    } catch (_) {}

    return normalizeLang(
      document.documentElement.lang
    ) || "ar";
  }

  function t(ar, fr, en) {
    return chatLang === "fr" ? fr :
           chatLang === "en" ? en : ar;
  }

  function scrollChat() {
    const body = $("gsmChatBody");
    if (body) body.scrollTop = body.scrollHeight;
  }

  function addBubble(role, message) {
    const body = $("gsmChatBody");
    if (!body) return null;

    const bubble = document.createElement("div");
    bubble.className =
      "gsm-bubble " + (role === "user" ? "user" : "bot");

    const text = document.createElement("div");
    text.className = "gsm-bubble-text";
    text.textContent = String(message || "");

    bubble.appendChild(text);
    body.appendChild(bubble);

    scrollChat();
    return bubble;
  }

  function updateBubble(bubble, message) {
    if (!bubble) return;

    const text = bubble.querySelector(".gsm-bubble-text");
    if (text) text.textContent = String(message || "");

    scrollChat();
  }

  function wantsWhatsApp(query) {
    const q = String(query || "").toLowerCase();

    return /pdf|gsx|sold by|repairs|rapport|report|commander|order|prix|price|سعر|تقرير|طلب خدمة|الدفع|شراء|واتساب/.test(q);
  }

  function addWhatsAppButton(bubble, query) {
    if (!bubble || !wantsWhatsApp(query)) return;

    if (bubble.querySelector(".wa-btn")) return;

    const header = t(
      "مرحباً GSM YASSER SERVER، أود طلب تقرير PDF مفصل. رقم IMEI:",
      "Bonjour GSM YASSER SERVER, je souhaite commander un rapport PDF. IMEI :",
      "Hello GSM YASSER SERVER, I would like to order a PDF report. IMEI:"
    );

    const message = header + " " + String(query || "").slice(0, 120);

    const link = document.createElement("a");
    link.className = "wa-btn";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.href =
      "https://wa.me/" + WA_NUMBER +
      "?text=" + encodeURIComponent(message);

    link.textContent = t(
      "طلب الخدمة عبر WhatsApp 📩",
      "Commander via WhatsApp 📩",
      "Order via WhatsApp 📩"
    );

    link.style.display = "inline-block";
    link.style.marginTop = "10px";

    bubble.appendChild(link);
  }

  function localReply(query) {
    const q = String(query || "").trim();
    const lower = q.toLowerCase();

    const imei = q.match(/\b\d{15}\b/);
    const model = q.match(/\bA\d{4}\b/i);

    if (chatLang === "fr") {
      if (imei) {
        return "Réponse locale : IMEI détecté : " +
          imei[0] +
          ". Utilisez le contrôle gratuit sur le site. Pour un rapport complet, contactez WhatsApp.";
      }

      if (model) {
        return "Réponse locale : Le numéro de modèle " +
          model[0].toUpperCase() +
          " est un identifiant matériel Apple. Utilisez la vérification initiale du site.";
      }

      if (lower.includes("imei")) {
        return "Composez *#06# pour afficher votre IMEI. Vous pouvez également consulter Réglages > Général > Informations.";
      }

      if (lower.includes("pdf") || lower.includes("rapport")) {
        return "Vous pouvez demander un rapport PDF détaillé via WhatsApp au +213657241710. Paiement après réception du rapport.";
      }

      return "Bienvenue chez GSM YASSER SERVER. Posez votre question sur les services, l'IMEI ou les modèles iPhone.";
    }

    if (chatLang === "en") {
      if (imei) {
        return "Local reply: IMEI detected: " +
          imei[0] +
          ". Use the free check on our website. Contact WhatsApp for a detailed report.";
      }

      if (model) {
        return "Local reply: Model number " +
          model[0].toUpperCase() +
          " is an Apple hardware identifier. Use the initial check on our website.";
      }

      if (lower.includes("imei")) {
        return "Dial *#06# to find your IMEI, or go to Settings > General > About.";
      }

      if (lower.includes("pdf") || lower.includes("report")) {
        return "You can order a detailed PDF report through WhatsApp at +213657241710. Pay after receiving the report.";
      }

      return "Welcome to GSM YASSER SERVER. Ask me about iPhone models, IMEI checks and our services.";
    }

    if (imei) {
      return "رد محلي: تم اكتشاف رقم IMEI: " +
        imei[0] +
        ". يمكنك استخدام الفحص المجاني في الموقع أو طلب تقرير مفصل عبر WhatsApp.";
    }

    if (model) {
      return "رد محلي: رقم الطراز " +
        model[0].toUpperCase() +
        " هو معرف لطراز من أجهزة Apple. يمكنك إدخاله في نموذج الفحص بالموقع.";
    }

    if (lower.includes("imei")) {
      return "لمعرفة رقم IMEI اطلب *#06# من هاتفك، أو ادخل إلى الإعدادات > عام > حول.";
    }

    if (
      lower.includes("تقرير") ||
      lower.includes("pdf") ||
      lower.includes("سعر") ||
      lower.includes("دفع")
    ) {
      return "يمكنك طلب تقرير PDF مفصل (GSX + Sold By + Repairs) عبر WhatsApp على الرقم +213657241710. الدفع بعد استلام التقرير.";
    }

    if (
      lower.includes("ايفون") ||
      lower.includes("آيفون") ||
      lower.includes("iphone")
    ) {
      return "أهلاً بك في GSM YASSER SERVER. يمكنك إدخال IMEI أو رقم الطراز لمعرفة معلومات الجهاز، كما يمكنك طلب خدمات الفحص المتقدمة.";
    }

    return "مرحباً بك في GSM YASSER SERVER 👋\nيمكنني مساعدتك في معلومات iPhone وIMEI والخدمات والتقارير. اسألني ما تريد.";
  }

  async function askAI(query) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      AI_TIMEOUT_MS
    );

    try {
      const response = await fetch(AI_WORKER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          message: query,
          question: query,
          language: chatLang,
          history: conversationHistory.slice(-MAX_HISTORY),
          source: "gsm-yasser-server"
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("AI HTTP " + response.status);
      }

      const data = await response.json();

      const answer =
        data.reply ||
        data.answer ||
        data.response ||
        data.message ||
        data.result ||
        (data.data && (
          data.data.reply ||
          data.data.answer ||
          data.data.response
        ));

      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("Empty AI response");
      }

      return answer.trim();

    } finally {
      clearTimeout(timer);
    }
  }

  function updateModeUI() {
    const btn = $("gsmAiToggleBtn");
    const badge = $("gsmModeBadge");
    const lang = $("gsmActiveLangTag");

    if (btn) {
      btn.textContent = isAiEnabled ? "AI نشط" : "محلي";
      btn.classList.toggle("active", isAiEnabled);
      btn.setAttribute(
        "aria-pressed",
        String(isAiEnabled)
      );
    }

    if (badge) {
      badge.textContent = isAiEnabled
        ? t("AI + محلي", "AI + Local", "AI + Local")
        : t("محلي", "Local", "Local");
    }

    if (lang) lang.textContent = chatLang.toUpperCase();

    const input = $("gsmChatInput");
    const send = $("gsmChatSendBtn");

    if (input) {
      input.placeholder = t(
        "اكتب سؤالك أو أدخل IMEI أو رقم الطراز...",
        "Posez votre question ou saisissez un IMEI...",
        "Ask a question or enter an IMEI..."
      );
    }

    if (send) {
      send.textContent = t("إرسال", "Envoyer", "Send");
    }

    document.querySelectorAll(".gsm-tr-opt").forEach((el) => {
      el.classList.toggle(
        "active",
        normalizeLang(el.getAttribute("data-chat-lang")) === chatLang
      );
    });
  }

  function setLanguage(lang) {
    const normalized = normalizeLang(lang);
    if (!normalized) return;

    chatLang = normalized;

    try {
      localStorage.setItem("gsm_yasser_lang", chatLang);
    } catch (_) {}

    updateModeUI();
  }

  async function submitUserMessage(value) {
    const input = $("gsmChatInput");
    const query = String(
      value !== undefined ? value : input ? input.value : ""
    ).trim();

    if (!query || isBusy) return;

    isBusy = true;
    lastUserQuery = query;

    if (input) input.value = "";

    addBubble("user", query);

    const loading = addBubble(
      "bot",
      t("جاري التفكير...", "Réflexion en cours...", "Thinking...")
    );

    conversationHistory.push({
      role: "user",
      content: query
    });

    try {
      let answer;
      let usedAI = false;

      if (isAiEnabled) {
        try {
          answer = await askAI(query);
          usedAI = true;
        } catch (error) {
          console.warn("GSM AI fallback:", error);
          answer = localReply(query);
        }
      } else {
        answer = localReply(query);
      }

      if (!usedAI) {
        answer += "\n\n" + t(
          "ملاحظة: الرد المحلي يعمل لأن خدمة AI غير متاحة حالياً.",
          "Note : réponse locale, le service AI est momentanément indisponible.",
          "Note: Local fallback is active because AI is currently unavailable."
        );
      }

      updateBubble(loading, answer);
      addWhatsAppButton(loading, query);

      conversationHistory.push({
        role: "assistant",
        content: answer
      });

      while (conversationHistory.length > MAX_HISTORY) {
        conversationHistory.shift();
      }

    } catch (error) {
      console.error("GSM Assistant Error:", error);

      updateBubble(
        loading,
        localReply(query)
      );

      addWhatsAppButton(loading, query);

    } finally {
      isBusy = false;
      const send = $("gsmChatSendBtn");
      if (send) send.disabled = false;
    }
  }

  function renderQuickChips() {
    const bar = $("gsmQuickBar");
    if (!bar) return;

    const items = chatLang === "fr"
      ? [
          ["Où trouver l'IMEI ?", "Où trouver l'IMEI ?"],
          ["Rapport PDF", "Comment commander un rapport PDF ?"],
          ["iPhone A2848", "A2848"]
        ]
      : chatLang === "en"
      ? [
          ["Where is IMEI?", "Where can I find my IMEI?"],
          ["PDF Report", "How to order a PDF report?"],
          ["iPhone A2848", "A2848"]
        ]
      : [
          ["أين أجد IMEI؟", "أين أجد رقم IMEI؟"],
          ["طلب تقرير PDF", "كيف أطلب تقرير PDF؟"],
          ["موديل A2848", "A2848"]
        ];

    bar.replaceChildren();

    items.forEach(([label, question]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gsm-q-chip";
      button.textContent = label;
      button.addEventListener("click", () => {
        submitUserMessage(question);
      });
      bar.appendChild(button);
    });
  }

  function initialize() {
    chatLang = getLanguage();

    const send = $("gsmChatSendBtn");
    const input = $("gsmChatInput");
    const aiButton = $("gsmAiToggleBtn");

    if (send) {
      send.addEventListener("click", () => {
        submitUserMessage();
      });
    }

    if (input) {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          submitUserMessage();
        }
      });
    }

    if (aiButton) {
      aiButton.addEventListener("click", () => {
        isAiEnabled = !isAiEnabled;
        updateModeUI();
      });
    }

    document.querySelectorAll(".gsm-tr-opt").forEach((el) => {
      el.addEventListener("click", () => {
        setLanguage(el.getAttribute("data-chat-lang"));
      });
    });

    renderQuickChips();
    updateModeUI();

    console.log("GSM YASSER Assistant initialized. AI enabled:", isAiEnabled);
  }

  window.GSMYasserAssistant = {
    send: submitUserMessage,
    setLanguage: setLanguage,
    enableAI: function () {
      isAiEnabled = true;
      updateModeUI();
    },
    disableAI: function () {
      isAiEnabled = false;
      updateModeUI();
    },
    isAIEnabled: function () {
      return isAiEnabled;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }

})();
