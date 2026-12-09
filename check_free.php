<div id="gsm-free-check" dir="rtl">
  <div style="margin-bottom: 10px;">
    <label for="langSelect" id="langLabel">اللغة:</label>
    <select id="langSelect">
      <option value="ar" selected>العربية</option>
      <option value="en">English</option>
      <option value="fr">Français</option>
    </select>
  </div>

  <input type="hidden" id="csrfToken" value="" />
  <input
    type="text"
    id="imeiInput"
    inputmode="numeric"
    autocomplete="off"
    maxlength="15"
    placeholder="أدخل رقم IMEI (15 خانة)"
  />
  <button type="button" id="checkBtn">فحص مجاني مختصر</button>

  <div id="resultBox" style="display: none; margin-top: 15px;">
    <p id="summaryText"></p>
    <a id="whatsappLink" href="#" target="_blank" rel="noopener noreferrer" style="display: none;">
      اطلب التقرير الكامل (PDF) عبر واتساب
    </a>
  </div>
</div>

<script>
(() => {
  const WHATSAPP_NUMBER = "213657241710";
  const ENDPOINT_URL = "check_free.php";

  const I18N = {
    ar: {
      dir: "rtl",
      langLabel: "اللغة:",
      placeholder: "أدخل رقم IMEI (15 خانة)",
      btn: "فحص مجاني مختصر",
      checking: "جاري التحقق...",
      invalidFormat: "يرجى إدخال رقم مكوّن من 15 خانة صحيحة.",
      networkError: "حدث خطأ في الاتصال بالخادم.",
      deviceLabel: "الجهاز",
      cta: "اطلب التقرير الكامل (PDF) عبر واتساب",
      waMsg: (imei, brand, model) =>
        `مرحباً، أرغب في طلب التقرير الكامل بصيغة PDF للرقم: ${imei} (${brand} - ${model})`
    },
    en: {
      dir: "ltr",
      langLabel: "Language:",
      placeholder: "Enter 15-digit IMEI number",
      btn: "Free Quick Check",
      checking: "Checking...",
      invalidFormat: "Please enter a valid 15-digit number.",
      networkError: "Server connection error occurred.",
      deviceLabel: "Device",
      cta: "Order Full Report (PDF) via WhatsApp",
      waMsg: (imei, brand, model) =>
        `Hello, I would like to request the full PDF report for IMEI: ${imei} (${brand} - ${model})`
    },
    fr: {
      dir: "ltr",
      langLabel: "Langue :",
      placeholder: "Entrez le numéro IMEI (15 chiffres)",
      btn: "Vérification rapide gratuite",
      checking: "Vérification en cours...",
      invalidFormat: "Veuillez saisir un numéro valide à 15 chiffres.",
      networkError: "Erreur de connexion au serveur.",
      deviceLabel: "Appareil",
      cta: "Commander le rapport complet (PDF) via WhatsApp",
      waMsg: (imei, brand, model) =>
        `Bonjour, je souhaite commander le rapport complet en PDF pour l'IMEI : ${imei} (${brand} - ${model})`
    }
  };

  const container = document.getElementById("gsm-free-check");
  const langSelect = document.getElementById("langSelect");
  const langLabel = document.getElementById("langLabel");
  const csrfInput = document.getElementById("csrfToken");
  const imeiInput = document.getElementById("imeiInput");
  const checkBtn = document.getElementById("checkBtn");
  const resultBox = document.getElementById("resultBox");
  const summaryText = document.getElementById("summaryText");
  const whatsappLink = document.getElementById("whatsappLink");

  let currentLang = "ar";
  let lastResultData = null;
  let lastImei = "";
  let isChecking = false;

  async function loadCsrfToken() {
    try {
      const res = await fetch(`${ENDPOINT_URL}?action=csrf`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.csrf_token) {
        csrfInput.value = data.csrf_token;
      }
    } catch (_) {
      // سيُعاد المحاولة عند الإرسال
    }
  }

  function renderResult() {
    if (!lastResultData || !lastImei) return;
    const t = I18N[currentLang];
    const brand = lastResultData.brand || "";
    const model = lastResultData.model || "";
    const info = lastResultData.basic_info || "";

    summaryText.textContent = `${t.deviceLabel}: ${brand} - ${model} (${info})`;
    whatsappLink.textContent = t.cta;
    const msg = encodeURIComponent(t.waMsg(lastImei, brand, model));
    whatsappLink.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`;
    whatsappLink.style.display = "inline-block";
  }

  function applyLanguage(lang) {
    currentLang = Object.prototype.hasOwnProperty.call(I18N, lang) ? lang : "ar";
    const t = I18N[currentLang];
    container.setAttribute("dir", t.dir);
    langLabel.textContent = t.langLabel;
    imeiInput.placeholder = t.placeholder;
    checkBtn.textContent = t.btn;
    whatsappLink.textContent = t.cta;

    if (lastResultData && lastImei) {
      renderResult();
    }
  }

  imeiInput.addEventListener("input", () => {
    const cleaned = imeiInput.value.replace(/\D/g, "").slice(0, 15);
    if (imeiInput.value !== cleaned) {
      imeiInput.value = cleaned;
    }
  });

  langSelect.addEventListener("change", (e) => {
    applyLanguage(e.target.value);
  });

  checkBtn.addEventListener("click", async () => {
    if (isChecking) return;

    const t = I18N[currentLang];
    const imei = imeiInput.value.trim();

    lastResultData = null;
    lastImei = "";
    whatsappLink.style.display = "none";

    if (!/^\d{15}$/.test(imei)) {
      summaryText.textContent = t.invalidFormat;
      resultBox.style.display = "block";
      return;
    }

    if (!csrfInput.value) {
      await loadCsrfToken();
    }

    isChecking = true;
    checkBtn.disabled = true;
    summaryText.textContent = t.checking;
    resultBox.style.display = "block";

    try {
      const res = await fetch(ENDPOINT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          imei,
          lang: currentLang,
          csrf_token: csrfInput.value
        })
      });

      const data = await res.json();

      if (data && data.csrf_token) {
        csrfInput.value = data.csrf_token;
      }

      if (!res.ok || !data || !data.ok) {
        summaryText.textContent = (data && data.message) || t.networkError;
        return;
      }

      lastImei = imei;
      lastResultData = data;
      renderResult();
    } catch (_) {
      summaryText.textContent = t.networkError;
    } finally {
      isChecking = false;
      checkBtn.disabled = false;
    }
  });

  applyLanguage("ar");
  loadCsrfToken();
})();
</script>
