(() => {
  const WORKER_URL = "https://gsm-yasser-api.yasserkhelifi125.workers.dev/";

  function isValidLuhn(imei) {
    if (!/^\d{15}$/.test(imei)) return false;
    let sum = 0;
    for (let i = 0; i < 15; i++) {
      let digit = Number(imei[i]);
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function findImeiInput() {
    const selectors = [
      "#imeiInput",
      "#freeImeiInput",
      'input[name="imei"]',
      'input[type="tel"]',
      'input[type="text"]',
      'input[type="search"]',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && typeof el.value === "string") {
        const digits = el.value.replace(/\D+/g, "");
        if (digits.length >= 14) return el;
      }
    }
    return document.querySelector(
      '#imeiCheckSection input, input[placeholder*="IMEI" i], input[placeholder*="imei" i], input'
    );
  }

  function findSubmitButton(inputEl) {
    const container =
      inputEl?.closest("form, section, .card, .box, #imeiCheckSection") || document;
    const buttons = Array.from(container.querySelectorAll("button, input[type='submit']"));
    return (
      buttons.find((btn) =>
        /فحص\s*مجاني|free\s*check|check|فحص/i.test(btn.textContent || btn.value || "")
      ) || buttons[0] || null
    );
  }

  function getCaptchaToken() {
    const hiddenInputs = Array.from(
      document.querySelectorAll(
        'input[name="cf-turnstile-response"], input[name="g-recaptcha-response"], input[name="captchaToken"], input[name="token"]'
      )
    );
    for (const inp of hiddenInputs) {
      if (inp && typeof inp.value === "string" && inp.value.trim()) {
        return inp.value.trim();
      }
    }
    return "";
  }

  function ensureResultBox(inputEl, buttonEl) {
    let box = document.getElementById("workerFreeCheckResult");
    if (!box) {
      box = document.createElement("div");
      box.id = "workerFreeCheckResult";
      box.style.marginTop = "12px";
      box.style.padding = "12px 14px";
      box.style.borderRadius = "10px";
      box.style.border = "1px solid rgba(148, 163, 184, 0.35)";
      box.style.background = "rgba(15, 23, 42, 0.65)";
      box.style.color = "#f8fafc";
      box.style.fontSize = "13px";
      box.style.lineHeight = "1.7";
      box.style.direction = "rtl";
      box.style.textAlign = "right";

      const anchor = buttonEl || inputEl;
      if (anchor && anchor.parentElement) {
        anchor.parentElement.insertAdjacentElement("afterend", box);
      } else {
        document.body.appendChild(box);
      }
    }
    return box;
  }

  function createLine(label, value, valueColor) {
    const row = document.createElement("div");
    row.style.marginTop = "4px";

    if (label) {
      const strong = document.createElement("strong");
      strong.textContent = label;
      row.appendChild(strong);
    }

    const textEl = document.createElement("span");
    textEl.textContent = value;
    if (valueColor) {
      textEl.style.color = valueColor;
    }
    row.appendChild(textEl);
    return row;
  }

  function parseInfoPayload(data, fallbackImei) {
    const raw = data?.info ?? data?.data ?? {};
    if (!raw) return { imei: fallbackImei };
    if (typeof raw === "object") return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return { imei: fallbackImei, summary_ar: String(raw) };
    }
  }

  function renderLoading(box, message) {
    box.replaceChildren();
    const loadingEl = document.createElement("div");
    loadingEl.style.color = "#cbd5e1";
    loadingEl.textContent = String(message || "");
    box.appendChild(loadingEl);
  }

  function renderResult(box, data, imei) {
    const infoObj = parseInfoPayload(data, imei);
    const safeImei = String(infoObj.imei || imei).replace(/\D+/g, "").slice(0, 15) || imei;
    const tac = String(infoObj.tac || safeImei.slice(0, 8)).slice(0, 10);
    const serialPreview = String(infoObj.serial_preview || `${safeImei.slice(8, 10)}****`).slice(0, 12);
    const checkDigit = String(infoObj.check_digit || safeImei.slice(14)).slice(0, 2);

    const isCached =
      typeof data?.cached === "boolean"
        ? data.cached
        : String(data?.source || "").toLowerCase() === "cache";

    const cacheStatus = isCached ? "من الذاكرة المؤقتة (Cache)" : "فحص جديد وتم حفظه";
    const summaryText =
      typeof infoObj.summary_ar === "string" && infoObj.summary_ar.trim()
        ? infoObj.summary_ar.trim()
        : "نتيجة فحص أولية مختصرة لرقم IMEI — لطلب تقرير PDF مفصل عبر WhatsApp استخدم قسم الفحص المدفوع.";

    box.replaceChildren();

    const heading = document.createElement("div");
    heading.style.fontWeight = "700";
    heading.style.marginBottom = "6px";
    heading.style.color = "#38bdf8";
    heading.textContent = `تم الفحص الأولي المختصر بنجاح (${cacheStatus})`;
    box.appendChild(heading);

    box.appendChild(createLine("IMEI: ", safeImei, "#f8fafc"));
    box.appendChild(
      createLine(
        "TAC / Serial / Check: ",
        `${tac} | ${serialPreview} | ${checkDigit}`,
        "#e2e8f0"
      )
    );
    box.appendChild(createLine("", summaryText, "#cbd5e1"));
  }

  function renderError(box, message) {
    box.replaceChildren();

    const title = document.createElement("div");
    title.style.fontWeight = "700";
    title.style.color = "#f87171";
    title.textContent = "تعذر إتمام الفحص الآن";
    box.appendChild(title);

    box.appendChild(createLine("", String(message || "حدث خطأ غير متوقع"), "#fecaca"));
  }

  async function runWorkerFreeCheck(manualImei) {
    const inputEl = findImeiInput();
    const buttonEl = findSubmitButton(inputEl);
    const box = ensureResultBox(inputEl, buttonEl);

    const rawValue =
      typeof manualImei === "string" && manualImei.trim()
        ? manualImei
        : inputEl?.value || "";
    const imei = rawValue.replace(/\D+/g, "").trim();

    if (!isValidLuhn(imei)) {
      renderError(box, "يرجى إدخال رقم IMEI صحيح مكوّن من 15 رقماً (يتطابق مع تحقق Luhn).");
      return;
    }

    const token = getCaptchaToken();
    const payload = { imei };
    if (token) {
      payload.token = token;
      payload.turnstileToken = token;
    }

    renderLoading(box, "جاري الفحص الأولي المختصر عبر الخادم...");

    try {
      const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);
      const isSuccess = response.ok && data && (data.ok === true || Boolean(data.data || data.info));

      if (!isSuccess) {
        const errMsg = data?.error || `فشل الطلب برمز حالة ${response.status}`;
        renderError(box, errMsg);
        return;
      }

      renderResult(box, data, imei);
    } catch (err) {
      renderError(box, `تعذر الاتصال بخدمة الفحص: ${err?.message || "خطأ شبكة"}`);
    }
  }

  function bindUiEvents() {
    const inputEl = findImeiInput();
    const buttonEl = findSubmitButton(inputEl);
    const formEl = inputEl?.closest("form") || buttonEl?.closest("form");

    if (formEl && !formEl.dataset.workerBound) {
      formEl.dataset.workerBound = "1";
      formEl.addEventListener("submit", (ev) => {
        ev.preventDefault();
        runWorkerFreeCheck(inputEl?.value);
      });
    }

    if (buttonEl && !buttonEl.dataset.workerBound) {
      buttonEl.dataset.workerBound = "1";
      buttonEl.addEventListener("click", (ev) => {
        ev.preventDefault();
        runWorkerFreeCheck(inputEl?.value);
      });
    }

    if (inputEl && !inputEl.dataset.workerBound) {
      inputEl.dataset.workerBound = "1";
      inputEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          runWorkerFreeCheck(inputEl.value);
        }
      });
    }
  }

  window.runWorkerFreeCheck = runWorkerFreeCheck;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindUiEvents);
  } else {
    bindUiEvents();
  }
})();
