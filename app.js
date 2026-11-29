const WORKER_CHECK_URL = "https://gsm-yasser-api.yasserkhelifi125.workers.dev";

function hideResultBox() {
  const resultBox = document.getElementById("checkResult");
  if (resultBox) {
    resultBox.textContent = "";
    resultBox.hidden = true;
    resultBox.style.display = "none";
  }
}

function showResultBox(text) {
  const resultBox = document.getElementById("checkResult");
  if (resultBox) {
    resultBox.textContent = text;
    resultBox.hidden = false;
    resultBox.style.display = "block";
  }
}

async function submitImeiCheck(imei, captchaToken) {
  const response = await fetch(WORKER_CHECK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imei, captchaToken }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    throw new Error(data.error || "فشل التحقق من الطلب");
  }

  return data;
}

async function handleFreeCheckSubmit(event) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }

  hideResultBox();

  const imeiInput = document.getElementById("imeiInput");
  const rawImei = imeiInput ? imeiInput.value : "";
  const imei = rawImei.replace(/\D/g, "");

  if (!/^\d{15}$/.test(imei)) {
    alert("يرجى إدخال رقم IMEI صحيح مكوّن من 15 رقماً");
    return;
  }

  const captchaToken =
    typeof grecaptcha !== "undefined" && typeof grecaptcha.getResponse === "function"
      ? grecaptcha.getResponse()
      : "";

  if (!captchaToken) {
    alert("يرجى تأكيد أنك لست برنامج روبوت أولاً");
    return;
  }

  const submitBtn = event?.submitter || document.getElementById("freeCheckBtn");
  if (submitBtn) {
    submitBtn.disabled = true;
  }

  try {
    const result = await submitImeiCheck(imei, captchaToken);
    console.log("نتيجة الفحص المعتمدة من الخادم:", result);

    const tac = result.tac || imei.slice(0, 8);
    showResultBox(`IMEI: ${result.imei || imei} | TAC: ${tac}`);

    if (typeof grecaptcha !== "undefined" && typeof grecaptcha.reset === "function") {
      grecaptcha.reset();
    }
  } catch (err) {
    console.error(err);
    hideResultBox();
    alert(err.message || "تعذر إتمام الفحص");
    if (typeof grecaptcha !== "undefined" && typeof grecaptcha.reset === "function") {
      grecaptcha.reset();
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  hideResultBox();

  const imeiInput = document.getElementById("imeiInput");
  if (imeiInput) {
    imeiInput.addEventListener("input", hideResultBox);
  }

  const form = document.getElementById("freeCheckForm");
  const btn = document.getElementById("freeCheckBtn");

  if (form) {
    form.addEventListener("submit", handleFreeCheckSubmit);
  } else if (btn) {
    btn.addEventListener("click", handleFreeCheckSubmit);
  }
});
