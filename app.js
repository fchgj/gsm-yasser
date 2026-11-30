const WORKER_FREE_CHECK_URL = "https://YOUR-WORKER-SUBDOMAIN.workers.dev/api/imei-check";

async function mountFreeCheckTemplate(mountId = "free-check-mount") {
  const mountEl = document.getElementById(mountId);
  if (!mountEl) return null;

  // تجنب إعادة تحميل القالب إذا تم جلبه مسبقاً
  if (!mountEl.dataset.loaded) {
    const response = await fetch("free-check.html", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("تعذر تحميل ملف free-check.html");
    }

    const htmlText = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");

    const styleEl = doc.querySelector("style");
    const wrapperEl = doc.getElementById("free-check-container");

    mountEl.innerHTML = "";
    if (styleEl) {
      mountEl.appendChild(styleEl.cloneNode(true));
    }
    if (wrapperEl) {
      wrapperEl.style.display = "none";
      mountEl.appendChild(wrapperEl.cloneNode(true));
    }

    mountEl.dataset.loaded = "true";
  }

  return mountEl.querySelector("#free-check-container");
}

async function displayFreeCheckResult(data) {
  const container = await mountFreeCheckTemplate("free-check-mount");
  if (!container) return;

  const deviceName = `${data.brand || ""} — ${data.model || ""}`.trim();

  container.querySelector("#fc-device-name").textContent = deviceName || "-";
  container.querySelector("#fc-imei-display").textContent = `IMEI: ${data.imei || ""}`;
  container.querySelector("#fc-code-name").textContent = data.codeName || "-";
  container.querySelector("#fc-release-year").textContent = data.releaseYear || "-";
  container.querySelector("#fc-os").textContent = data.os || "-";
  container.querySelector("#fc-chipset").textContent = data.chipset || "-";

  container.style.display = "block";
  container.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function getCaptchaToken() {
  if (typeof window.grecaptcha !== "undefined" && typeof window.grecaptcha.getResponse === "function") {
    return window.grecaptcha.getResponse();
  }
  const tokenInput = document.querySelector('[name="g-recaptcha-response"]');
  return tokenInput ? tokenInput.value.trim() : "";
}

// ربط نموذج الفحص (عدّل المعرّفات حسب الموجود في index.html)
const checkForm = document.getElementById("check-form");
const imeiInput = document.getElementById("imei-input");

if (checkForm && imeiInput) {
  checkForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const imei = imeiInput.value.trim();
    if (!imei) return;

    const captchaToken = getCaptchaToken();

    try {
      const response = await fetch(WORKER_FREE_CHECK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          imei,
          captchaToken
        })
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "تعذر إتمام الفحص المختصر.");
      }

      await displayFreeCheckResult({
        brand: payload.brand || "APPLE",
        model: payload.model || "iPhone",
        imei: payload.imei || imei,
        codeName: payload.codeName || payload.tac || "-",
        releaseYear: payload.releaseYear || "-",
        os: payload.os || "iOS",
        chipset: payload.chipset || "-"
      });
    } catch (error) {
      console.error(error);
      alert(error.message || "حدث خطأ أثناء الفحص.");
    }
  });
    }
