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

  function parseInfoPayload(rawInfo, fallbackImei) {
    if (!rawInfo) return { imei: fallbackImei };
    if (typeof rawInfo === "object") return rawInfo;
    try {
      return JSON.parse(rawInfo);
    } catch {
      return { imei: fallbackImei, summary_ar: String(rawInfo) };
    }
  }

  function renderResult(box, data, imei) {
    const infoObj = parseInfoPayload(data?.info, imei);
    const tac = infoObj.tac || imei.slice(0, 8);
    const serialPreview = infoObj.serial_preview || `${imei.slice(8, 10)}****`;
    const checkDigit = infoObj.check_digit || imei.slice(14);
    const cacheStatus = data?.cached ? "من الذاكرة المؤقتة (Cache)" : "فحص جديد وتم حفظه";
    const summaryText =
      infoObj.summary_ar ||
      "نتيجة فحص أولية مختصرة لرقم IMEI — لطلب تقرير PDF مفصل عبر WhatsApp استخدم قسم الفحص المدفوع.";

    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:6px;color:#38bdf8;">
        تم الفحص الأولي المختصر بنجاح (${cacheStatus})
      </div>
      <div><strong>IMEI:</strong> ${infoObj.imei || imei}</div>
      <div><strong>TAC:</strong> ${tac} | <strong>Serial Preview:</strong> ${serialPreview} | <strong>Check Digit:</strong> ${checkDigit}</div>
      <div style="margin-top:6px;color:#e2e8f0;">${summaryText}</div>
    `;
  }

  function renderError(box, message) {
    box.innerHTML = `
      <div style="font-weight:700;color:#f87171;">تعذر إتمام الفحص الآن</div>
      <div style="margin-top:4px;color:#fecaca;">${message}</div>
    `;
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

    box.innerHTML = `<div style="color:#cbd5e1;">جاري الفحص الأولي المختصر عبر الخادم...</div>`;

    try {
      const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || !data.ok) {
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

  // إتاحة الدالة للاستدعاء المباشر من Console أو من أي سكريبت آخر عند الحاجة
  window.runWorkerFreeCheck = runWorkerFreeCheck;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindUiEvents);
  } else {
    bindUiEvents();
  }
})();
