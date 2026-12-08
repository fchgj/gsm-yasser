
/* GSM Yasser Server — News Feed Engine
 * Compatible with news.html and existing pages using window.GSMFeed.
 * News provider: 9to5Mac first, MacRumors as fallback (via rss2json).
 */
(function (window, document) {
  'use strict';

  var CACHE_KEY = 'gsm_yasser_feed_v2';
  var OLD_CACHE_KEY = 'gsm_yasser_feed_v1';
  var TTL = 30 * 60 * 1000;
  var TIMEOUT = 9000;
  var MAX_ITEMS = 30;

  var FEEDS = [
    { url: 'https://9to5mac.com/feed/', name: '9to5Mac' },
    { url: 'https://feeds.macrumors.com/MacRumors-All', name: 'MacRumors' }
  ];

  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (e) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); }
    catch (e) {}
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[ch];
    });
  }

  function safeUrl(value, fallback) {
    try {
      var url = new window.URL(String(value || '').trim(), window.location.href);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.href;
      }
    } catch (e) {}

    return fallback !== undefined ? fallback : 'https://9to5mac.com/';
  }

  function safeImageUrl(value) {
    var url = safeUrl(value, '');
    return url && /^https:\/\//i.test(url) ? url : '';
  }

  function stripHtml(value, limit) {
    var parser = new window.DOMParser();
    var doc = parser.parseFromString(String(value || ''), 'text/html');
    var text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    return text.slice(0, limit || 180);
  }

  function fallbackSvg(label) {
    var safeLabel = escapeHtml(label || 'Apple News');

    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#071a38"/>' +
      '<stop offset="1" stop-color="#0f346b"/>' +
      '</linearGradient></defs>' +
      '<rect width="640" height="320" fill="url(#g)"/>' +
      '<rect x="24" y="24" width="592" height="272" rx="16" fill="none" stroke="#38bdf8" stroke-opacity=".45" stroke-width="2"/>' +
      '<text x="320" y="160" fill="#fff" font-family="Arial,sans-serif" font-size="28" font-weight="bold" text-anchor="middle">' +
      safeLabel +
      '</text></svg>';

    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function getCategory(title, summary) {
    var value = (String(title || '') + ' ' + String(summary || '')).toLowerCase();

    if (/\b(ios|ipados|watchos|macos|update)\b/.test(value)) {
      return 'iOS';
    }

    if (value.indexOf('iphone') !== -1) {
      return 'iPhone';
    }

    return 'Apple';
  }

  function formatDate(value) {
    var date = new Date(String(value || '').replace(' ', 'T'));

    if (isNaN(date.getTime())) {
      return String(value || '').slice(0, 10);
    }

    return date.toISOString().slice(0, 10);
  }

  function getImage(item) {
    var candidates = [
      item && item.thumbnail,
      item && item.enclosure && item.enclosure.link
    ];

    for (var i = 0; i < candidates.length; i++) {
      var imageUrl = safeImageUrl(candidates[i]);
      if (imageUrl) return imageUrl;
    }

    var html = String((item && (item.content || item.description)) || '');
    var match = html.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);

    return match ? safeImageUrl(match[1]) : '';
  }

  function normalizeItem(item, sourceName) {
    var title = stripHtml(item && item.title, 180) || 'Apple News';
    var summary = stripHtml(
      (item && (item.description || item.content)) || '',
      220
    );

    var link = safeUrl(item && item.link, '');

    if (!link) return null;

    return {
      title: title,
      summary: summary,
      link: link,
      image: getImage(item || {}),
      date: formatDate(item && item.pubDate),
      source: sourceName,
      category: getCategory(title, summary)
    };
  }

  function fetchWithTimeout(url) {
    if (typeof window.fetch !== 'function') {
      return Promise.reject(new Error('fetch-unavailable'));
    }

    var controller =
      typeof window.AbortController === 'function'
        ? new window.AbortController()
        : null;

    var timer;

    var request = window.fetch(
      url,
      controller
        ? {
            signal: controller.signal,
            credentials: 'omit',
            cache: 'no-store'
          }
        : {
            credentials: 'omit',
            cache: 'no-store'
          }
    );

    var timeout = new Promise(function (_, reject) {
      timer = window.setTimeout(function () {
        if (controller) controller.abort();
        reject(new Error('feed-timeout'));
      }, TIMEOUT);
    });

    return Promise.race([request, timeout])
      .then(function (response) {
        if (!response || !response.ok) {
          throw new Error('feed-http-error');
        }

        return response.json();
      })
      .finally(function () {
        if (timer) window.clearTimeout(timer);
      });
  }

  function fetchFeed(feed) {
    var endpoint =
      'https://api.rss2json.com/v1/api.json?rss_url=' +
      encodeURIComponent(feed.url);

    return fetchWithTimeout(endpoint).then(function (data) {
      if (!data || data.status !== 'ok' || !Array.isArray(data.items)) {
        throw new Error('feed-invalid-response');
      }

      var seen = Object.create(null);

      var items = data.items
        .map(function (item) {
          return normalizeItem(item, feed.name);
        })
        .filter(function (item) {
          if (!item) return false;

          var key = item.link;

          if (seen[key]) return false;

          seen[key] = true;
          return true;
        })
        .slice(0, MAX_ITEMS);

      if (!items.length) {
        throw new Error('feed-empty');
      }

      return items;
    });
  }

  function readCache() {
    var raw = storageGet(CACHE_KEY) || storageGet(OLD_CACHE_KEY);

    try {
      var cache = JSON.parse(raw || 'null');

      if (!cache || !Array.isArray(cache.items) || !cache.items.length) {
        return null;
      }

      return {
        ts: Number(cache.ts) || 0,
        source: String(cache.source || 'Apple News'),
        items: cache.items.slice(0, MAX_ITEMS)
      };
    } catch (e) {
      return null;
    }
  }

  function load(force) {
    var cache = readCache();

    if (!force && cache && Date.now() - cache.ts < TTL) {
      return Promise.resolve({
        items: cache.items,
        source: cache.source,
        cached: true,
        stale: false
      });
    }

    return fetchFeed(FEEDS[0])
      .catch(function () {
        return fetchFeed(FEEDS[1]);
      })
      .then(function (items) {
        var source = items[0].source;

        storageSet(
          CACHE_KEY,
          JSON.stringify({
            ts: Date.now(),
            source: source,
            items: items
          })
        );

        return {
          items: items,
          source: source,
          cached: false,
          stale: false
        };
      })
      .catch(function () {
        if (cache) {
          return {
            items: cache.items,
            source: cache.source,
            cached: true,
            stale: true
          };
        }

        throw new Error('news-feed-unavailable');
      });
  }

  function bindFallbacks(root) {
    if (!root || !root.querySelectorAll) return;

    Array.prototype.forEach.call(
      root.querySelectorAll('img[data-fb]'),
      function (img) {
        img.addEventListener(
          'error',
          function () {
            var fallback = img.getAttribute('data-fb');

            if (fallback && img.src !== fallback) {
              img.src = fallback;
            }
          },
          { once: true }
        );
      }
    );
  }

  function setup(dictionary, render) {
    var root = document.documentElement;

    var language =
      storageGet('gsm_yasser_lang') ||
      storageGet('gsm-language') ||
      'ar';

    if (!dictionary || !dictionary[language]) {
      language = 'ar';
    }

    var theme =
      storageGet('gsm_yasser_theme') ||
      storageGet('gsm-theme');

    if (theme === 'light' || theme === 'dark') {
      root.setAttribute('data-theme', theme);
    }

    function apply() {
      var translation = dictionary[language] || dictionary.ar;

      root.lang = language;
      root.dir = translation.dir || (language === 'ar' ? 'rtl' : 'ltr');

      Array.prototype.forEach.call(
        document.querySelectorAll('[data-i18n]'),
        function (element) {
          var key = element.getAttribute('data-i18n');

          if (translation[key] != null) {
            element.textContent = translation[key];
          }
        }
      );

      Array.prototype.forEach.call(
        document.querySelectorAll('[data-ph]'),
        function (element) {
          var key = element.getAttribute('data-ph');
          element.placeholder = translation[key] || '';
        }
      );

      var themeButton = document.getElementById('themeBtn');

      if (themeButton) {
        themeButton.textContent =
          root.getAttribute('data-theme') === 'dark'
            ? translation.dark
            : translation.light;
      }

      Array.prototype.forEach.call(
        document.querySelectorAll('[data-lang]'),
        function (button) {
          button.classList.toggle(
            'active',
            button.getAttribute('data-lang') === language
          );
        }
      );

      if (translation.docTitle) {
        document.title = translation.docTitle;
      }

      if (typeof render === 'function') {
        render(translation, language);
      }
    }

    Array.prototype.forEach.call(
      document.querySelectorAll('[data-lang]'),
      function (button) {
        button.addEventListener('click', function () {
          var next = button.getAttribute('data-lang');

          if (!dictionary[next]) return;

          language = next;

          storageSet('gsm_yasser_lang', language);
          storageSet('gsm-language', language);

          apply();
        });
      }
    );

    var themeButton = document.getElementById('themeBtn');

    if (themeButton) {
      themeButton.addEventListener('click', function () {
        var nextTheme =
          root.getAttribute('data-theme') === 'dark'
            ? 'light'
            : 'dark';

        root.setAttribute('data-theme', nextTheme);

        storageSet('gsm_yasser_theme', nextTheme);
        storageSet('gsm-theme', nextTheme);

        apply();
      });
    }

    window.addEventListener('storage', function (event) {
      if (
        event.key &&
        [
          'gsm_yasser_lang',
          'gsm-language',
          'gsm_yasser_theme',
          'gsm-theme'
        ].indexOf(event.key) === -1
      ) {
        return;
      }

      var nextLanguage =
        storageGet('gsm_yasser_lang') ||
        storageGet('gsm-language') ||
        'ar';

      var nextTheme =
        storageGet('gsm_yasser_theme') ||
        storageGet('gsm-theme');

      if (dictionary[nextLanguage]) {
        language = nextLanguage;
      }

      if (nextTheme === 'light' || nextTheme === 'dark') {
        root.setAttribute('data-theme', nextTheme);
      }

      apply();
    });

    apply();

    return {
      get lang() {
        return language;
      },

      t: function () {
        return dictionary[language] || dictionary.ar;
      }
    };
  }

  window.GSMFeed = {
    load: load,
    esc: escapeHtml,
    safeUrl: safeUrl,
    fallbackSvg: fallbackSvg,
    bindFallbacks: bindFallbacks,
    setup: setup
  };

})(window, document);
