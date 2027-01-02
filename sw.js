/* sw.js — GSM Yasser Server Service Worker */
(function () {
  "use strict";

  var CACHE_VERSION = "gsm-yasser-v2027-01-02-1";
  var STATIC_CACHE = CACHE_VERSION + "-static";

  var CORE_ASSETS = [
    "./",
    "./index.html",
    "./lang-sync.js",
    "./order.html",
    "./steps.html",
    "./ipsw.html",
    "./news.html",
    "./report.html",
    "./legal.html",
    "./manifest.json",
    "./logo.png",
    "./1000129125.jpg",
    "./1000129124.jpg"
  ];

  var BYPASS_HOSTS = [
    "gsm-yasser-api.yasserkhelifi125.workers.dev",
    "gsm-yasser-ai.yasserkhelifi125.workers.dev",
    "api.rss2json.com",
    "translate.googleapis.com",
    "fonts.googleapis.com",
    "fonts.gstatic.com"
  ];

  function shouldBypassCache(urlObj) {
    if (!urlObj) return true;
    var host = (urlObj.hostname || "").toLowerCase();
    var path = (urlObj.pathname || "").toLowerCase();

    if (BYPASS_HOSTS.some(function (h) { return host === h || host.endsWith("." + h); })) {
      return true;
    }
    if (path.indexOf("/api/") === 0 || path.indexOf("/cdn-cgi/") === 0) {
      return true;
    }
    return false;
  }

  function isStaticAsset(urlObj) {
    if (!urlObj || urlObj.origin !== self.location.origin) return false;
    var path = (urlObj.pathname || "").toLowerCase();
    if (path === "/" || path.endsWith("/")) return true;
    return /\.(html|css|js|json|svg|png|jpg|jpeg|webp|ico|woff2?)$/i.test(path);
  }

  self.addEventListener("install", function (event) {
    event.waitUntil(
      caches.open(STATIC_CACHE).then(function (cache) {
        return Promise.all(
          CORE_ASSETS.map(function (asset) {
            var req = new Request(asset, { cache: "reload" });
            return fetch(req).then(function (res) {
              if (res && res.ok) return cache.put(asset, res);
              return Promise.resolve();
            }).catch(function () {
              return Promise.resolve();
            });
          })
        );
      }).then(function () {
        return self.skipWaiting();
      })
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(
          keys.filter(function (key) {
            return key !== STATIC_CACHE;
          }).map(function (key) {
            return caches.delete(key);
          })
        );
      }).then(function () {
        return self.clients.claim();
      })
    );
  });

  self.addEventListener("message", function (event) {
    if (event && event.data && event.data.type === "SKIP_WAITING") {
      self.skipWaiting();
    }
  });

  self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (!req || req.method !== "GET") return;

    var urlObj;
    try {
      urlObj = new URL(req.url);
    } catch (_) {
      return;
    }

    if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") return;
    if (shouldBypassCache(urlObj)) return;

    if (req.mode === "navigate") {
      event.respondWith(
        fetch(new Request(req, { cache: "no-store" })).then(function (networkRes) {
          if (networkRes && networkRes.ok && urlObj.origin === self.location.origin) {
            var copy = networkRes.clone();
            caches.open(STATIC_CACHE).then(function (cache) {
              cache.put(req, copy).catch(function () {});
            });
          }
          return networkRes;
        }).catch(function () {
          return caches.match(req).then(function (cached) {
            return cached || caches.match("./index.html");
          });
        })
      );
      return;
    }

    if (!isStaticAsset(urlObj)) return;

    event.respondWith(
      caches.match(req).then(function (cachedRes) {
        var fetchPromise = fetch(req).then(function (networkRes) {
          if (networkRes && networkRes.ok && networkRes.status === 200) {
            var copy = networkRes.clone();
            caches.open(STATIC_CACHE).then(function (cache) {
              cache.put(req, copy).catch(function () {});
            });
          }
          return networkRes;
        }).catch(function () {
          return cachedRes;
        });

        return cachedRes || fetchPromise;
      })
    );
  });
})();
