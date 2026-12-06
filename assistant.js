/**
 * إرسال رسالة للمساعد الذكي في وضع AI مع fallback محلي فوري
 */
(function () {
  "use strict";

  const AI_ENDPOINT = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";
  const AI_TIMEOUT_MS = 10000;

  function getActiveLang() {
    try {
      const saved = window.localStorage.getItem("gsm_yasser_lang");
      if (saved === "ar" || saved === "fr" || saved === "en") return saved;
    } catch (_) {}
    const docLang = (document.documentElement.getAttribute("lang") || "ar").toLowerCase();
    return ["ar", "fr", "en"].includes(docLang) ? docLang : "ar";
  }

  function isAiModeActive() {
    const aiBtn = document.getElementById("gsmAiToggleBtn");
    const badge = document.getElementById("gsmModeBadge");
    if (aiBtn && (aiBtn.classList.contains("active") || aiBtn.getAttribute("aria-pressed") === "true")) {
      return true;
    }
    if (badge && /ai/i.test(badge.textContent || "")) {
      return true;
    }
    return false;
  }

  function buildLocalFallbackReply(promptText, lang) {
    const q = (promptText || "").trim().toLowerCase();

    if (lang === "fr") {
      if (q.includes("imei") || q.includes("tac") || q.includes("modèle") || q.includes("modele")) {
        return "Pour trouver l'IMEI, composez *#06# ou allez dans Réglages > Général > Informations. Vous pouvez aussi utiliser le formulaire de vérification gratuite sur la page.";
      }
      if (q.includes("pdf") || q.includes("rapport") || q.includes("whatsapp") || q.includes("paiement")) {
        return "Les rapports détaillés (comme GSX + Sold By + Repairs) sont envoyés au format PDF via WhatsApp (+213657241710) — paiement après réception du rapport.";
      }
      return "Le mode local est actif pour le moment. Vous pouvez demander comment trouver l'IMEI, consulter l'exemple de rapport PDF ou commander via WhatsApp (+213657241710).";
    }

    if (lang === "en") {
      if (q.includes("imei") || q.includes("tac") || q.includes("model")) {
        return "To find your IMEI, dial *#06# or go to Settings > General > About. You can also use the free check form on the page.";
      }
      if (q.includes("pdf") || q.includes("report") || q.includes("whatsapp") || q.includes("pay")) {
        return "Detailed reports (such as GSX + Sold By + Repairs) are delivered as PDF via WhatsApp (+213657241710) — pay after receiving the report.";
      }
      return "Local assistant mode is active right now. Ask about finding IMEI, checking the sample report, or ordering a PDF report via WhatsApp (+213657241710).";
    }

    if (q.includes("imei") || q.includes("tac") || q.includes("طراز") || q.includes("موديل")) {
      return "يمكنك معرفة رقم IMEI بطلب *#06# من لوحة الاتصال، أو من الإعدادات ← عام ← حول. كما يمكنك استخدام نموذج الفحص المجاني في الصفحة.";
    }
    if (q.includes("pdf") || q.includes("تقرير") || q.includes("واتساب") || q.includes("whatsapp") || q.includes("دفع")) {
      return "يتم إرسال التقارير التفصيلية (مثل GSX + Sold By + Repairs) بصيغة PDF عبر WhatsApp (+213657241710) — ادفع بعد استلام التقرير.";
    }
    return "تم تفعيل الرد المحلي البديل حالياً. يمكنك السؤال عن إيجاد رقم IMEI، أو معاينة نموذج التقرير، أو طلب تقرير PDF عبر WhatsApp (+213657241710).";
  }

  function extractReplyFromPayload(data) {
    if (!data) return "";
    if (typeof data === "string") return data.trim();
    if (typeof data.reply === "string" && data.reply.trim()) return data.reply.trim();
    if (typeof data.response === "string" && data.response.trim()) return data.response.trim();
    if (typeof data.answer === "string" && data.answer.trim()) return data.answer.trim();
    if (typeof data.text === "string" && data.text.trim()) return data.text.trim();
    if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
    if (data.data && typeof data.data.reply === "string" && data.data.reply.trim()) {
      return data.data.reply.trim();
    }
    return "";
  }

  async function sendToCloudAi(promptText, lang) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS)
      : null;

    try {
      const response = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          message: promptText,
          prompt: promptText,
          lang: lang,
          source: "gsm-yasser-assistant"
        }),
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("application/json")) {
        const json = await response.json();
        const extracted = extractReplyFromPayload(json);
        if (extracted) return extracted;
        throw new Error("Empty JSON reply");
      }

      const rawText = (await response.text()).trim();
      if (!rawText) throw new Error("Empty text reply");
      try {
        const parsed = JSON.parse(rawText);
        const extracted = extractReplyFromPayload(parsed);
        if (extracted) return extracted;
      } catch (_) {}
      return rawText;
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  }

  /**
   * الدالة الرئيسية للحصول على رد المساعد:
   * - إذا كان وضع AI مفعّلاً: يحاول الاتصال بالخادم، وعند الفشل يرجع فوراً إلى الرد المحلي.
   * - إذا لم يكن وضع AI مفعّلاً: يعيد الرد المحلي مباشرة.
   */
  async function getAssistantReply(promptText) {
    const cleanText = String(promptText || "").trim();
    const lang = getActiveLang();

    if (!cleanText) {
      return buildLocalFallbackReply("", lang);
    }

    if (!isAiModeActive()) {
      return buildLocalFallbackReply(cleanText, lang);
    }

    try {
      return await sendToCloudAi(cleanText, lang);
    } catch (_) {
      return buildLocalFallbackReply(cleanText, lang);
    }
  }

  window.GsmAssistantAI = {
    endpoint: AI_ENDPOINT,
    isAiModeActive,
    getAssistantReply,
    buildLocalFallbackReply
  };
})();
