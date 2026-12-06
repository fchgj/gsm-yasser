/**
 * assistant.js — GSM Yasser Server Assistant (محدّث بالكامل)
 * يدير:
 * - فتح وإغلاق نافذة المساعد العائمة (#gsmFloatingPopup)
 * - تبديل وضع AI (#gsmAiToggleBtn / #gsmModeBadge) والاتصال بالخادم مع fallback محلي فوري
 * - تبديل لغة المساعد (AR / FR / EN) وتكبير الخط (A+)
 * - الأزرار السريعة (#gsmQuickBar) وعرض الفقاعات مع زر WhatsApp مرتب الاتجاه
 */
(function () {
  "use strict";

  const AI_ENDPOINT = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";
  const WA_NUMBER = "213657241710";
  const WA_DISPLAY = "+213657241710";
  const AI_TIMEOUT_MS = 10000;
  const CHAT_LANG_KEY = "gsm_assistant_lang";
  const SITE_LANG_KEY = "gsm_yasser_lang";
  const AI_MODE_KEY = "gsm_assistant_ai_mode";

  let aiEnabled = false;
  let zoomLarge = false;
  let currentChatLang = "ar";

  const UI_STRINGS = {
    ar: {
      modeAi: "AI نشط",
      modeLocal: "محلي (مجاني)",
      thinking: "جاري المعالجة...",
      waCta: "طلب تقرير PDF عبر WhatsApp",
      waPrefill: "مرحباً GSM Yasser Server، أود طلب تقرير PDF",
      fallbackPrefix: "رد محلي: ",
      placeholder: "اكتب سؤالك أو أدخل IMEI أو طراز مثل A2848",
      sendBtn: "إرسال",
      welcome:
        "مرحباً بك في مساعد GSM Yasser Server. يمكنك سؤالي عن طريقة إيجاد IMEI، أو إرسال رقم IMEI / طراز (مثل A2848) للفحص الأولي، أو طلب تقرير PDF عبر WhatsApp (ادفع بعد الاستلام).",
      quickChips: [
        { label: "أين أجد IMEI؟", prompt: "أين أجد رقم IMEI؟" },
        { label: "طلب تقرير PDF", prompt: "كيف أطلب تقرير PDF عبر WhatsApp؟" },
        { label: "مثال A2848", prompt: "ما هو الطراز A2848؟" }
      ]
    },
    fr: {
      modeAi: "AI actif",
      modeLocal: "Local (gratuit)",
      thinking: "Réflexion en cours...",
      waCta: "Commander le rapport PDF via WhatsApp",
      waPrefill: "Bonjour GSM Yasser Server, je souhaite commander un rapport PDF",
      fallbackPrefix: "Mode local : ",
      placeholder: "Posez votre question ou saisissez IMEI / modèle (ex. : A2848)",
      sendBtn: "Envoyer",
      welcome:
        "Bienvenue sur l'assistant GSM Yasser Server. Posez vos questions sur l'IMEI, saisissez un IMEI ou un modèle (ex. : A2848) pour un aperçu, ou commandez un rapport PDF via WhatsApp (paiement après réception du rapport).",
      quickChips: [
        { label: "Où trouver l'IMEI ?", prompt: "Où trouver le numéro IMEI ?" },
        { label: "Rapport PDF", prompt: "Comment commander un rapport PDF sur WhatsApp ?" },
        { label: "Exemple A2848", prompt: "Quel est le modèle A2848 ?" }
      ]
    },
    en: {
      modeAi: "AI Active",
      modeLocal: "Local (Free)",
      thinking: "Thinking...",
      waCta: "Order PDF Report via WhatsApp",
      waPrefill: "Hello GSM Yasser Server, I would like to order a PDF report",
      fallbackPrefix: "Local mode: ",
      placeholder: "Ask a question or enter IMEI / model (e.g., A2848)",
      sendBtn: "Send",
      welcome:
        "Welcome to GSM Yasser Server Assistant. Ask how to find IMEI, enter an IMEI or model (e.g., A2848) for initial info, or order a PDF report via WhatsApp (pay after receiving the report).",
      quickChips: [
        { label: "Where is IMEI?", prompt: "Where can I find my IMEI number?" },
        { label: "Order PDF Report", prompt: "How do I order a PDF report via WhatsApp?" },
        { label: "Sample A2848", prompt: "What is model A2848?" }
      ]
    }
  };

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function normalizeLang(lang) {
    const val = String(lang || "").toLowerCase();
    return ["ar", "fr", "en"].includes(val) ? val : "ar";
  }

  function getInitialLang() {
    const savedChat = readStorage(CHAT_LANG_KEY);
    if (savedChat && ["ar", "fr", "en"].includes(savedChat)) return savedChat;
    const savedSite = readStorage(SITE_LANG_KEY);
    if (savedSite && ["ar", "fr", "en"].includes(savedSite)) return savedSite;
    return normalizeLang(document.documentElement.getAttribute("lang") || "ar");
  }

  function getUi(lang) {
    return UI_STRINGS[normalizeLang(lang)] || UI_STRINGS.ar;
  }

  function syncModeBadgeAndButton() {
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const badge = document.getElementById("gsmModeBadge");
    const ui = getUi(currentChatLang);

    if (aiBtn) {
      aiBtn.classList.toggle("active", aiEnabled);
      aiBtn.setAttribute("aria-pressed", String(aiEnabled));
    }

    if (badge) {
      badge.textContent = aiEnabled ? ui.modeAi : ui.modeLocal;
    }
  }

  function setAiMode(enabled) {
    aiEnabled = Boolean(enabled);
    writeStorage(AI_MODE_KEY, aiEnabled ? "1" : "0");
    syncModeBadgeAndButton();
  }

  function renderQuickChips() {
    const quickBar = document.getElementById("gsmQuickBar");
    if (!quickBar) return;

    const ui = getUi(currentChatLang);
    quickBar.innerHTML = "";

    ui.quickChips.forEach((chip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gsm-q-chip";
      btn.textContent = chip.label;
      btn.addEventListener("click", function () {
        sendAssistantMessage(chip.prompt);
      });
      quickBar.appendChild(btn);
    });
  }

  function applyChatLanguage(lang, rebuildWelcome) {
    currentChatLang = normalizeLang(lang);
    writeStorage(CHAT_LANG_KEY, currentChatLang);

    const ui = getUi(currentChatLang);
    const tagEl = document.getElementById("gsmActiveLangTag");
    if (tagEl) tagEl.textContent = currentChatLang.toUpperCase();

    document.querySelectorAll("#gsmTranslateMenu .gsm-tr-opt[data-chat-lang]").forEach((opt) => {
      const active = opt.getAttribute("data-chat-lang") === currentChatLang;
      opt.classList.toggle("active", active);
    });

    const inputEl = document.getElementById("gsmChatInput");
    if (inputEl) inputEl.setAttribute("placeholder", ui.placeholder);

    const sendBtn = document.getElementById("gsmChatSendBtn");
    if (sendBtn) sendBtn.textContent = ui.sendBtn;

    syncModeBadgeAndButton();
    renderQuickChips();

    const body = document.getElementById("gsmChatBody");
    if (body && (rebuildWelcome || body.children.length === 0)) {
      body.innerHTML = "";
      appendChatBubble({
        role: "bot",
        text: ui.welcome,
        lang: currentChatLang,
        showWhatsApp: true
      });
    }
  }

  function buildLocalReply(text, lang) {
    const q = String(text || "").trim().toLowerCase();
    const l = normalizeLang(lang);

    if (l === "fr") {
      if (q.includes("a2848")) {
        return "Le numéro de modèle A2848 correspond à un iPhone 15 Pro (version internationale / hors États-Unis selon le code région). Vous pouvez l'utiliser dans le formulaire de vérification gratuite.";
      }
      if (q.includes("imei") || q.includes("tac") || q.includes("modèle") || q.includes("modele")) {
        return "Pour trouver l'IMEI, composez *#06# ou accédez à Réglages > Général > Informations. Vous pouvez aussi saisir l'IMEI, le TAC ou le modèle dans le formulaire gratuit.";
      }
      if (q.includes("pdf") || q.includes("rapport") || q.includes("whatsapp") || q.includes("paiement") || q.includes("payer")) {
        return `Les rapports détaillés (GSX + Sold By + Repairs) sont envoyés au format PDF sur WhatsApp (${WA_DISPLAY}) — paiement après réception du rapport.`;
      }
      return `Mode local actif. Posez vos questions sur l'IMEI, le modèle A2848, l'exemple de rapport ou commandez un rapport PDF sur WhatsApp (${WA_DISPLAY}) — paiement après réception du rapport.`;
    }

    if (l === "en") {
      if (q.includes("a2848")) {
        return "Model number A2848 refers to iPhone 15 Pro (international variant depending on region code). You can also enter it in the free check form on the page.";
      }
      if (q.includes("imei") || q.includes("tac") || q.includes("model")) {
        return "To find your IMEI, dial *#06# or go to Settings > General > About. You can also enter an IMEI, TAC, or model number in the free check form.";
      }
      if (q.includes("pdf") || q.includes("report") || q.includes("whatsapp") || q.includes("pay")) {
        return `Detailed reports (GSX + Sold By + Repairs) are delivered as PDF via WhatsApp (${WA_DISPLAY}) — pay after receiving the report.`;
      }
      return `Local mode active. Ask about finding IMEI, model A2848, the sample report, or order a PDF report via WhatsApp (${WA_DISPLAY}) — pay after receiving the report.`;
    }

    if (q.includes("a2848")) {
      return "رقم الطراز A2848 يعود لهاتف iPhone 15 Pro (حسب رمز المنطقة). يمكنك إدخاله أيضاً في نموذج الفحص المجاني على الصفحة للاطلاع على المعلومات الأولية.";
    }
    if (q.includes("imei") || q.includes("tac") || q.includes("طراز") || q.includes("موديل")) {
      return "يمكنك معرفة رقم IMEI بطلب *#06# من لوحة الاتصال، أو من الإعدادات ← عام ← حول. كما يمكنك إدخال IMEI أو TAC أو رقم الطراز في نموذج الفحص المجاني.";
    }
    if (q.includes("pdf") || q.includes("تقرير") || q.includes("واتساب") || q.includes("whatsapp") || q.includes("دفع")) {
      return `يتم إرسال التقارير التفصيلية (GSX + Sold By + Repairs) بصيغة PDF عبر WhatsApp (${WA_DISPLAY}) — ادفع بعد استلام التقرير.`;
    }
    return `الوضع المحلي مفعّل. يمكنك السؤال عن إيجاد رقم IMEI، أو الطراز A2848، أو معاينة نموذج التقرير، أو طلب تقرير PDF عبر WhatsApp (${WA_DISPLAY}) — ادفع بعد استلام التقرير.`;
  }

  function extractReplyText(payload) {
    if (!payload) return "";
    if (typeof payload === "string") return payload.trim();
    const candidates = [
      payload.reply,
      payload.response,
      payload.answer,
      payload.text,
      payload.message,
      payload.data && payload.data.reply,
      payload.data && payload.data.response,
      payload.data && payload.data.text
    ];
    for (let i = 0; i < candidates.length; i += 1) {
      if (typeof candidates[i] === "string" && candidates[i].trim()) {
        return candidates[i].trim();
      }
    }
    return "";
  }

  async function requestAiReply(promptText, lang) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS)
      : null;

    try {
      const res = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          message: promptText,
          prompt: promptText,
          lang: lang,
          client: "gsm-yasser-assistant"
        }),
        signal: controller ? controller.signal : undefined
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("application/json")) {
        const data = await res.json();
        const text = extractReplyText(data);
        if (!text) throw new Error("Empty JSON reply");
        return { text, source: "ai" };
      }

      const raw = (await res.text()).trim();
      if (!raw) throw new Error("Empty text reply");
      try {
        const parsed = JSON.parse(raw);
        const extracted = extractReplyText(parsed);
        if (extracted) return { text: extracted, source: "ai" };
      } catch (_) {}

      return { text: raw, source: "ai" };
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
    }
  }

  async function getReplyWithFallback(promptText, lang) {
    if (!aiEnabled) {
      return { text: buildLocalReply(promptText, lang), source: "local" };
    }

    try {
      return await requestAiReply(promptText, lang);
    } catch (_) {
      return { text: buildLocalReply(promptText, lang), source: "local" };
    }
  }

  function buildWhatsAppUrl(userPrompt, lang) {
    const ui = getUi(lang);
    const detail = userPrompt ? `\n${userPrompt}` : "";
    const msg = encodeURIComponent(`${ui.waPrefill}${detail}`);
    return `https://wa.me/${WA_NUMBER}?text=${msg}`;
  }

  function buildWhatsAppActionRow(userPrompt, lang) {
    const ui = getUi(lang);
    const isRtl = normalizeLang(lang) === "ar";

    const actionWrap = document.createElement("div");
    actionWrap.style.marginTop = "8px";
    actionWrap.style.paddingTop = "7px";
    actionWrap.style.borderTop = "1px dashed var(--border)";
    actionWrap.style.display = "flex";
    actionWrap.style.justifyContent = "stretch";

    const waLink = document.createElement("a");
    waLink.href = buildWhatsAppUrl(userPrompt, lang);
    waLink.target = "_blank";
    waLink.rel = "noopener noreferrer";
    waLink.setAttribute("dir", isRtl ? "rtl" : "ltr");
    waLink.style.display = "inline-flex";
    waLink.style.alignItems = "center";
    waLink.style.justifyContent = "center";
    waLink.style.gap = "6px";
    waLink.style.width = "100%";
    waLink.style.padding = "7px 10px";
    waLink.style.borderRadius = "9px";
    waLink.style.border = "1px solid var(--border)";
    waLink.style.background = "var(--surface)";
    waLink.style.color = "var(--text)";
    waLink.style.fontWeight = "800";
    waLink.style.fontSize = "0.88em";
    waLink.style.textDecoration = "none";
    waLink.style.unicodeBidi = "isolate";
    waLink.textContent = `📩 ${ui.waCta}`;

    actionWrap.appendChild(waLink);
    return actionWrap;
  }

  function appendChatBubble(options) {
    const body = document.getElementById("gsmChatBody");
    if (!body) return null;

    const opts = options || {};
    const role = opts.role === "user" ? "user" : "bot";
    const lang = normalizeLang(opts.lang || currentChatLang);
    const isRtl = lang === "ar";

    const bubble = document.createElement("div");
    bubble.className = `gsm-bubble ${role}`;
    bubble.setAttribute("dir", isRtl ? "rtl" : "ltr");
    bubble.style.textAlign = isRtl ? "right" : "left";

    const textEl = document.createElement("div");
    textEl.style.whiteSpace = "pre-line";
    textEl.style.unicodeBidi = "isolate";
    textEl.textContent = opts.text || "";
    bubble.appendChild(textEl);

    if (role === "bot" && opts.showWhatsApp !== false && !opts.isPending) {
      bubble.appendChild(buildWhatsAppActionRow(opts.userPrompt || "", lang));
    }

    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
    return bubble;
  }

  function updateBubbleText(bubble, newText, options) {
    if (!bubble) return;
    const opts = options || {};
    const lang = normalizeLang(opts.lang || currentChatLang);
    const isRtl = lang === "ar";

    bubble.innerHTML = "";
    bubble.setAttribute("dir", isRtl ? "rtl" : "ltr");
    bubble.style.textAlign = isRtl ? "right" : "left";

    const textEl = document.createElement("div");
    textEl.style.whiteSpace = "pre-line";
    textEl.style.unicodeBidi = "isolate";
    textEl.textContent = newText || "";
    bubble.appendChild(textEl);

    if (opts.showWhatsApp !== false) {
      bubble.appendChild(buildWhatsAppActionRow(opts.userPrompt || "", lang));
    }

    const body = document.getElementById("gsmChatBody");
    if (body) {
      body.scrollTop = body.scrollHeight;
    }
  }

  async function sendAssistantMessage(rawText) {
    const input = document.getElementById("gsmChatInput");
    const sendBtn = document.getElementById("gsmChatSendBtn");
    const text = String(rawText !== undefined ? rawText : (input ? input.value : "")).trim();
    if (!text) return;

    const lang = currentChatLang;
    const ui = getUi(lang);

    appendChatBubble({
      role: "user",
      text: text,
      lang: lang,
      showWhatsApp: false
    });

    if (input && rawText === undefined) {
      input.value = "";
      input.focus();
    }

    if (sendBtn) sendBtn.disabled = true;

    const pendingBubble = appendChatBubble({
      role: "bot",
      text: ui.thinking,
      lang: lang,
      showWhatsApp: false,
      isPending: true
    });

    try {
      const result = await getReplyWithFallback(text, lang);
      const finalText =
        aiEnabled && result.source === "local"
          ? `${ui.fallbackPrefix}${result.text}`
          : result.text;

      updateBubbleText(pendingBubble, finalText, {
        lang: lang,
        userPrompt: text,
        showWhatsApp: true
      });
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  function setPopupOpen(open) {
    const popup = document.getElementById("gsmFloatingPopup");
    if (!popup) return;
    popup.classList.toggle("open", Boolean(open));
    if (open) {
      const body = document.getElementById("gsmChatBody");
      if (body && body.children.length === 0) {
        applyChatLanguage(currentChatLang, true);
      }
      const input = document.getElementById("gsmChatInput");
      if (input) window.setTimeout(() => input.focus(), 60);
    }
  }

  function toggleTranslateMenu(forceState) {
    const menu = document.getElementById("gsmTranslateMenu");
    if (!menu) return;
    const next = forceState !== undefined ? Boolean(forceState) : !menu.classList.contains("open");
    menu.classList.toggle("open", next);
  }

  function bindAssistantEvents() {
    const fab = document.getElementById("gsmFloatingFab");
    const popup = document.getElementById("gsmFloatingPopup");
    const closeBtn = document.getElementById("gsmChatCloseBtn");
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const zoomBtn = document.getElementById("gsmFontZoomBtn");
    const trBtn = document.getElementById("gsmTranslateBtn");
    const trMenu = document.getElementById("gsmTranslateMenu");
    const form = document.getElementById("gsmChatForm");
    const menuFaq = document.getElementById("menuFaq");

    if (fab && !fab.dataset.gsmBound) {
      fab.dataset.gsmBound = "1";
      fab.addEventListener("click", function (e) {
        e.preventDefault();
        if (!popup) return;
        setPopupOpen(!popup.classList.contains("open"));
      });
    }

    if (closeBtn && !closeBtn.dataset.gsmBound) {
      closeBtn.dataset.gsmBound = "1";
      closeBtn.addEventListener("click", function (e) {
        e.preventDefault();
        toggleTranslateMenu(false);
        setPopupOpen(false);
      });
    }

    if (menuFaq && !menuFaq.dataset.gsmBound) {
      menuFaq.dataset.gsmBound = "1";
      menuFaq.addEventListener("click", function () {
        setPopupOpen(true);
      });
    }

    if (aiBtn && !aiBtn.dataset.gsmBound) {
      aiBtn.dataset.gsmBound = "1";
      aiBtn.addEventListener("click", function (e) {
        e.preventDefault();
        setAiMode(!aiEnabled);
      });
    }

    if (zoomBtn && !zoomBtn.dataset.gsmBound) {
      zoomBtn.dataset.gsmBound = "1";
      zoomBtn.addEventListener("click", function (e) {
        e.preventDefault();
        zoomLarge = !zoomLarge;
        if (popup) popup.classList.toggle("font-xl", zoomLarge);
        zoomBtn.classList.toggle("active", zoomLarge);
      });
    }

    if (trBtn && !trBtn.dataset.gsmBound) {
      trBtn.dataset.gsmBound = "1";
      trBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleTranslateMenu();
      });
    }

    if (trMenu && !trMenu.dataset.gsmBound) {
      trMenu.dataset.gsmBound = "1";
      trMenu.addEventListener("click", function (e) {
        const opt = e.target.closest("[data-chat-lang]");
        if (!opt) return;
        const chosen = opt.getAttribute("data-chat-lang") || "ar";
        applyChatLanguage(chosen, true);
        toggleTranslateMenu(false);
      });
    }

    if (form && !form.dataset.gsmBound) {
      form.dataset.gsmBound = "1";
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleTranslateMenu(false);
        sendAssistantMessage();
      });
    }

    if (!document.documentElement.dataset.gsmDocBound) {
      document.documentElement.dataset.gsmDocBound = "1";
      document.addEventListener("click", function (e) {
        const menu = document.getElementById("gsmTranslateMenu");
        const btn = document.getElementById("gsmTranslateBtn");
        if (!menu || !menu.classList.contains("open")) return;
        if (menu.contains(e.target) || (btn && btn.contains(e.target))) return;
        toggleTranslateMenu(false);
      });

      window.addEventListener("gsm:langchange", function (ev) {
        const siteLang = ev && ev.detail && ev.detail.lang;
        if (siteLang && ["ar", "fr", "en"].includes(siteLang) && !readStorage(CHAT_LANG_KEY)) {
          applyChatLanguage(siteLang, true);
        }
      });
    }
  }

  function initAssistant() {
    aiEnabled = readStorage(AI_MODE_KEY) === "1";
    currentChatLang = getInitialLang();
    bindAssistantEvents();
    applyChatLanguage(currentChatLang, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAssistant);
  } else {
    initAssistant();
  }

  window.GsmAssistant = {
    open: () => setPopupOpen(true),
    close: () => setPopupOpen(false),
    setAiMode,
    isAiActive: () => aiEnabled,
    sendMessage: sendAssistantMessage,
    appendBubble: appendChatBubble,
    getReplyWithFallback,
    buildLocalReply
  };
})();
