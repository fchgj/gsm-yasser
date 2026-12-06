function isSafeUrl(rawUrl, allowRelative = true) {
  const value = String(rawUrl || "").trim();
  if (!value) return false;
  if (allowRelative && (value.startsWith("./") || value.startsWith("../") || value.startsWith("/"))) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch (_) {
    return false;
  }
}

async function loadPhoneAds() {
  const container = document.getElementById("phone-ads");
  if (!container) return;

  try {
    const response = await fetch("./phone-ads.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ads: ${response.status}`);
    }

    const data = await response.json();
    const ads = Array.isArray(data && data.ads) ? data.ads : [];

    container.replaceChildren();

    if (!ads.length) {
      const emptyMsg = document.createElement("p");
      emptyMsg.className = "phone-ads-empty";
      emptyMsg.textContent = "لا توجد إعلانات متاحة حالياً.";
      container.append(emptyMsg);
      return;
    }

    const fragment = document.createDocumentFragment();

    ads.forEach((ad) => {
      if (!ad || typeof ad !== "object") return;

      const card = document.createElement("article");
      card.className = "phone-ad-card";

      const image = document.createElement("img");
      image.loading = "lazy";
      image.alt = String(ad.name || "Phone Ad");
      if (isSafeUrl(ad.image, true)) {
        image.src = String(ad.image).trim();
      }
      image.addEventListener("error", () => {
        image.style.display = "none";
      }, { once: true });

      const title = document.createElement("h3");
      title.textContent = String(ad.name || "عرض هاتف");

      const service = document.createElement("p");
      const serviceText = String(ad.service || "").trim();
      service.textContent = serviceText
        ? `Service: ${serviceText.toUpperCase()}`
        : "Service: N/A";

      card.append(image, title, service);

      if (isSafeUrl(ad.url, true)) {
        const link = document.createElement("a");
        link.className = "phone-ad-link";
        link.href = String(ad.url).trim();
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "عرض التفاصيل";
        card.append(link);
      }

      fragment.append(card);
    });

    container.append(fragment);
  } catch (error) {
    console.error("Phone ads error:", error);
    container.replaceChildren();
    const errMsg = document.createElement("p");
    errMsg.className = "phone-ads-error";
    errMsg.textContent = "تعذر تحميل الإعلانات حالياً.";
    container.append(errMsg);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadPhoneAds, { once: true });
} else {
  loadPhoneAds();
}
