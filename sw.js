/* sw.js — GSM Yasser Server Service Worker */
(function () {
  "use strict";

  var CACHE_VERSION = "gsm-yasser-v2026-12-08";
  var STATIC_CACHE = CACHE_VERSION + "-static";

  var CORE_ASSETS = [
    "./",
    "./index.html",
    "./report.html",
    "./steps.html",
    "./ads.html",
    "./legal.html",
    "./news.html",
    "./manifest.json",
    "./header-controls.js",
    "./generator.js",
    "./catalog-sync.js",
    "./manual-model-tool.js",
    "./model-resolver.js",
    "./gsm-bridge.js",
    "./api.js",
    "./app.js",
    "./auto-free-check.js",
    "./sample-report-sync.js",
    "./assistant.js"
  ];

  var BYPASS_HOSTS = [
    "gsm-yasser-api.yasserkhelifi125.workers.dev",
    "gsm-yasser-ai.yasserkhelifi125.workers.dev",
    "challenges.cloudflare.com",
    "api.rss2json.com"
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
            return cache.add(asset).catch(function () {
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
        fetch(req).then(function (networkRes) {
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
