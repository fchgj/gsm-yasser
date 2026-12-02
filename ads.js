
async function loadPhoneAds() {
  const container = document.getElementById("phone-ads");
  if (!container) return;

  try {
    const response = await fetch("./phone-ads.json");
    if (!response.ok) throw new Error("Failed to load ads");

    const data = await response.json();

    data.ads.forEach(ad => {
      const card = document.createElement("div");
      card.className = "phone-ad-card";

      const image = document.createElement("img");
      image.src = ad.image;
      image.alt = ad.name;
      image.loading = "lazy";

      const title = document.createElement("h3");
      title.textContent = ad.name;

      const service = document.createElement("p");
      service.textContent = "Service: " + ad.service.toUpperCase();

      card.append(image, title, service);
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Phone ads error:", error);
  }
}

document.addEventListener("DOMContentLoaded", loadPhoneAds);
