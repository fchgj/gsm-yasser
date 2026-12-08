<!DOCTYPE html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'self' https://api.rss2json.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; form-action 'self';" />
<meta name="description" content="مقالات وأخبار Apple و iPhone من مصادر عالمية — GSM Yasser Server" />
<meta name="theme-color" content="#040b18" />
<title>مقالات مصورة — GSM Yasser Server</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23040b18'/%3E%3Ctext x='32' y='40' font-size='18' font-weight='900' fill='%23facc15' text-anchor='middle' font-family='Arial'%3EGSM%3C/text%3E%3C/svg%3E" />
<link rel="stylesheet" href="./feed.css" />
</head>
<body>
<div class="wrap">
<header class="topbar">
  <a href="index.html" class="brand">GSM <span>Yasser</span> Server</a>
  <div class="grp">
    <a href="index.html" class="btn" data-i18n="home"></a>
    <a href="index.html#imeiCheckSection" class="btn" data-i18n="check"></a>
    <a href="news.html" class="btn" data-i18n="other"></a>
    <button type="button" class="btn" id="themeBtn"></button>
  </div>
  <div class="grp" role="group" aria-label="Language">
    <button type="button" class="btn" data-lang="en">EN</button>
    <button type="button" class="btn" data-lang="fr">FR</button>
    <button type="button" class="btn" data-lang="ar">العربية</button>
  </div>
</header>
<section class="hero"><h1 data-i18n="h1"></h1><p data-i18n="sub"></p></section>
<div class="bar"><span id="status"></span><button type="button" class="btn" id="refresh" data-i18n="refresh"></button></div>
<main class="grid" id="grid" aria-live="polite" aria-busy="true"></main>
<p class="note" data-i18n="copy"></p>
<footer class="footer">
  <div><a href="index.html" data-i18n="home"></a><a href="legal.html#disclaimer" data-i18n="legal"></a><a href="https://9to5mac.com" target="_blank" rel="noopener noreferrer">9to5Mac</a><a href="https://www.macrumors.com" target="_blank" rel="noopener noreferrer">MacRumors</a></div>
  <span>© <span class="ltr">2026</span> GSM Yasser Server</span>
</footer>
</div>
<script src="./gsm-bridge.js"></script>
<script src="./feed.js"></script>
<script>
"use strict";

var DICT = {
  ar: {
    dir:"rtl", dark:"🌙 داكن", light:"☀️ نهاري", home:"🏠 الرئيسية",
    check:"🔍 فحص IMEI", legal:"إخلاء المسؤولية",
    empty:"تعذر جلب الأخبار حالياً. أعد المحاولة بعد قليل.",
    nomatch:"لا توجد نتائج مطابقة.", src:"المصدر", read:"المصدر الأصلي ↗",
    loading:"جاري جلب الأخبار...", live:"المصدر: ", cached:" (محفوظ مؤقتاً)",
    stale:" (نسخة قديمة — تعذر التحديث)", docTitle:"مقالات مصورة — GSM Yasser Server",
    h1:"🖼️ مقالات مصورة من مصادر عالمية",
    sub:"أبرز مقالات Apple المصورة من 9to5Mac وMacRumors. هذه مقالات تحريرية وليست إعلانات مدفوعة، وصورها ملك لأصحابها.",
    other:"📰 الأخبار", refresh:"🔄 تحديث",
    copy:"الصور والمقالات ملك لمصادرها الأصلية وتُعرض مع رابط المصدر."
  },
  fr: {
    dir:"ltr", dark:"🌙 Sombre", light:"☀️ Clair", home:"🏠 Accueil",
    check:"🔍 Vérifier IMEI", legal:"Avis de non-responsabilité",
    empty:"Impossible de charger les actualités. Réessayez bientôt.",
    nomatch:"Aucun résultat.", src:"Source", read:"Source originale ↗",
    loading:"Chargement...", live:"Source : ", cached:" (en cache)",
    stale:" (ancienne version — mise à jour impossible)",
    docTitle:"Articles illustrés — GSM Yasser Server",
    h1:"🖼️ Articles illustrés de sources mondiales",
    sub:"Les articles Apple en images de 9to5Mac et MacRumors. Contenu éditorial, pas des publicités payantes ; images propriété de leurs auteurs.",
    other:"📰 Actualités", refresh:"🔄 Actualiser",
    copy:"Images et articles appartiennent à leurs sources et sont affichés avec le lien original."
  },
  en: {
    dir:"ltr", dark:"🌙 Dark", light:"☀️ Light", home:"🏠 Home",
    check:"🔍 IMEI Check", legal:"Disclaimer",
    empty:"Could not load the news right now. Please retry shortly.",
    nomatch:"No matching results.", src:"Source", read:"Original source ↗",
    loading:"Loading news...", live:"Source: ", cached:" (cached)",
    stale:" (older copy — refresh failed)",
    docTitle:"Featured Articles — GSM Yasser Server",
    h1:"🖼️ Featured Articles from Global Sources",
    sub:"Top illustrated Apple stories from 9to5Mac and MacRumors. Editorial content, not paid ads; images belong to their owners.",
    other:"📰 News", refresh:"🔄 Refresh",
    copy:"Images and articles belong to their original sources and are shown with a source link."
  }
};

(function () {
  var feed = window.GSMFeed;
  var grid = document.getElementById("grid");
  var status = document.getElementById("status");
  var refreshButton = document.getElementById("refresh");
  var items = [];
  var statusMessage = null;
  var ui = null;
  var requestNumber = 0;

  function currentText() {
    return ui && typeof ui.t === "function" ? ui.t() : DICT.ar;
  }

  function setStatus(text) {
    if (!status) return;
    status.textContent = statusMessage
      ? statusMessage(text)
      : (text.loading || DICT.ar.loading);
  }

  function escapeText(value) {
    if (feed && typeof feed.esc === "function") {
      return feed.esc(String(value == null ? "" : value));
    }
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }

  function safeUrl(value) {
    if (!value) return "";
    var result = "";
    try {
      result = feed && typeof feed.safeUrl === "function"
        ? feed.safeUrl(value)
        : new URL(String(value), window.location.href).href;
      var parsed = new URL(result, window.location.href);
      return (parsed.protocol === "https:" || parsed.protocol === "http:")
        ? parsed.href : "";
    } catch (_) {
      return "";
    }
  }

  function renderEmpty(message) {
    if (!grid) return;
    grid.textContent = "";
    var box = document.createElement("div");
    box.className = "empty";
    box.textContent = message;
    grid.appendChild(box);
  }

  function draw(text) {
    if (!grid) return;
    var list = items.filter(function (item) {
      return item && item.image && item.title;
    }).slice(0, 6);

    if (!list.length) {
      renderEmpty(text.empty || DICT.ar.empty);
      return;
    }

    grid.textContent = "";
    list.forEach(function (item) {
      var article = document.createElement("article");
      article.className = "card";

      var imageUrl = safeUrl(item.image);
      var articleUrl = safeUrl(item.link);
      var imageLink = document.createElement("a");
      imageLink.href = articleUrl || "#";
      imageLink.target = "_blank";
      imageLink.rel = "noopener noreferrer";
      if (!articleUrl) imageLink.removeAttribute("target");

      var image = document.createElement("img");
      image.className = "thumb";
      image.style.height = "210px";
      image.loading = "lazy";
      image.alt = String(item.title || "");
      image.src = imageUrl || "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
      imageLink.appendChild(image);
      article.appendChild(imageLink);

      var body = document.createElement("div");
      body.className = "body";
      var meta = document.createElement("div");
      meta.className = "meta";

      var source = document.createElement("span");
      source.className = "pill";
      source.textContent = item.source || text.src || "Source";

      var date = document.createElement("span");
      date.className = "ltr";
      date.textContent = item.date || "";

      meta.appendChild(source);
      meta.appendChild(date);

      var heading = document.createElement("h2");
      heading.className = "title";
      heading.textContent = item.title;

      body.appendChild(meta);
      body.appendChild(heading);
      article.appendChild(body);

      var footer = document.createElement("div");
      footer.className = "foot";

      var category = document.createElement("span");
      category.textContent = item.category || "";

      footer.appendChild(category);
      if (articleUrl) {
        var readLink = document.createElement("a");
        readLink.href = articleUrl;
        readLink.target = "_blank";
        readLink.rel = "noopener noreferrer";
        readLink.textContent = text.read || "Original source";
        footer.appendChild(readLink);
      }

      article.appendChild(footer);
      grid.appendChild(article);
    });

    if (feed && typeof feed.bindFallbacks === "function") {
      feed.bindFallbacks(grid);
    }
  }

  function showDependencyError() {
    statusMessage = function (text) {
      return text.empty || DICT.ar.empty;
    };
    setStatus(currentText());
    renderEmpty(DICT.ar.empty + " (feed.js / GSMFeed)");
    if (refreshButton) refreshButton.disabled = true;
  }

  function load(force) {
    if (!feed || typeof feed.load !== "function" ||
        typeof feed.setup !== "function") {
      showDependencyError();
      return;
    }

    var thisRequest = ++requestNumber;
    if (refreshButton) refreshButton.disabled = true;
    if (grid) grid.setAttribute("aria-busy", "true");
    statusMessage = null;
    setStatus(currentText());

    Promise.resolve()
      .then(function () { return feed.load(Boolean(force)); })
      .then(function (result) {
        if (thisRequest !== requestNumber) return;
        if (!result || !Array.isArray(result.items)) {
          throw new Error("Invalid feed response");
        }
        items = result.items;
        statusMessage = function (text) {
          return (text.live || "") + (result.source || "RSS") +
            (result.stale ? (text.stale || "") :
              result.cached ? (text.cached || "") : "");
        };
      })
      .catch(function () {
        if (thisRequest !== requestNumber) return;
        items = [];
        statusMessage = function (text) {
          return text.empty || DICT.ar.empty;
        };
      })
      .then(function () {
        if (thisRequest !== requestNumber) return;
        if (refreshButton) refreshButton.disabled = false;
        if (grid) grid.setAttribute("aria-busy", "false");
        var text = currentText();
        setStatus(text);
        draw(text);
      });
  }

  ui = feed && typeof feed.setup === "function"
    ? feed.setup(DICT, function (text) {
        setStatus(text);
        draw(text);
      })
    : null;

  if (refreshButton) {
    refreshButton.addEventListener("click", function () {
      load(true);
    });
  }

  load(false);
})();
</script>
</body>
</html>
