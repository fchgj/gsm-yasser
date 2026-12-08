(function (global) {
  'use strict';
  var CACHE_KEY = 'gsm_yasser_news_cache_v2';
  var CACHE_TTL = 30 * 60 * 1000;
  var FEEDS = [
    {name:'9to5Mac', url:'https://9to5mac.com/feed/'},
    {name:'MacRumors', url:'https://www.macrumors.com/macrumors.xml'}
  ];
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function safeUrl(value) {
    try { var u = new URL(String(value || ''), location.href); return /^https?:$/.test(u.protocol) ? u.href : ''; }
    catch (e) { return ''; }
  }
  function fallbackSvg(label) {
    var word = esc(String(label || 'NEWS').slice(0, 18));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="400" viewBox="0 0 720 400"><rect width="720" height="400" fill="#0b1730"/><circle cx="360" cy="160" r="70" fill="#172b50"/><text x="360" y="180" fill="#facc15" font-family="Arial,sans-serif" font-size="48" font-weight="700" text-anchor="middle">GSM</text><text x="360" y="300" fill="#dbeafe" font-family="Arial,sans-serif" font-size="24" text-anchor="middle">' + word + '</text></svg>';
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }
  function readCache() {
    try { var v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return v && Array.isArray(v.items) ? v : null; }
    catch (e) { return null; }
  }
  function normalize(items, source) {
    return (items || []).map(function (x) {
      var title = String(x.title || '').trim();
      var link = safeUrl(x.link);
      if (!title || !link) return null;
      var desc = String(x.description || x.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      return {title:title, link:link, image:safeUrl(x.thumbnail || (x.enclosure && x.enclosure.link) || ''), summary:desc.slice(0, 260), date:String(x.pubDate || '').slice(0, 16), source:source, category:/ios|ipad|watchos/i.test(title + ' ' + desc) ? 'iOS' : /iphone/i.test(title + ' ' + desc) ? 'iPhone' : 'Apple'};
    }).filter(Boolean);
  }
  function requestFeed(feed) {
    var endpoint = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed.url);
    return fetch(endpoint, {headers:{'Accept':'application/json'}}).then(function (r) {
      if (!r.ok) throw new Error('RSS service HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('Invalid RSS response');
      var items = normalize(data.items, feed.name);
      if (!items.length) throw new Error('Empty RSS feed');
      return {items:items, source:feed.name, cached:false, stale:false};
    });
  }
  function load(force) {
    var cached = readCache(), now = Date.now();
    if (!force && cached && now - cached.savedAt < CACHE_TTL) {
      return Promise.resolve({items:cached.items, source:cached.source, cached:true, stale:false});
    }
    var chain = Promise.reject(new Error('No source tried'));
    FEEDS.forEach(function (feed) {
      chain = chain.catch(function () { return requestFeed(feed); });
    });
    return chain.then(function (result) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({items:result.items, source:result.source, savedAt:now})); } catch (e) {}
      return result;
    }).catch(function () {
      if (cached) return {items:cached.items, source:cached.source, cached:true, stale:true};
      throw new Error('All RSS sources unavailable');
    });
  }
  function setup(dict, onChange) {
    var root = document.documentElement, themeBtn = document.getElementById('themeBtn');
    function applyLang(lang) {
      lang = dict[lang] ? lang : 'ar';
      var t = dict[lang]; root.lang = lang; root.dir = t.dir; document.title = t.docTitle;
      document.querySelectorAll('[data-i18n]').forEach(function (el) {
        var key = el.getAttribute('data-i18n'); if (t[key] != null) el.textContent = t[key];
      });
      document.querySelectorAll('[data-ph]').forEach(function (el) {
        var key = el.getAttribute('data-ph'); if (t[key] != null) el.placeholder = t[key];
      });
      document.querySelectorAll('[data-lang]').forEach(function (el) {
        var active = el.getAttribute('data-lang') === lang; el.setAttribute('aria-pressed', active ? 'true' : 'false'); el.classList.toggle('active', active);
      });
      try { localStorage.setItem('gsm_yasser_lang', lang); } catch (e) {}
      if (global.GSMBridge) global.GSMBridge.setLanguage(lang);
      if (onChange) onChange(t);
    }
    function applyTheme(theme) {
      theme = theme === 'light' ? 'light' : 'dark'; root.dataset.theme = theme;
      if (themeBtn) themeBtn.textContent = theme === 'dark' ? dict[root.lang].light : dict[root.lang].dark;
      try { localStorage.setItem('gsm_yasser_theme', theme); } catch (e) {}
      if (global.GSMBridge) global.GSMBridge.setTheme(theme);
    }
    document.querySelectorAll('[data-lang]').forEach(function (el) {
      el.addEventListener('click', function () { applyLang(el.getAttribute('data-lang')); });
    });
    if (themeBtn) themeBtn.addEventListener('click', function () { applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); });
    var lang = 'ar', theme = 'dark';
    try { lang = localStorage.getItem('gsm_yasser_lang') || 'ar'; theme = localStorage.getItem('gsm_yasser_theme') || 'dark'; } catch (e) {}
    applyTheme(theme); applyLang(lang);
    return {t:function(){return dict[root.lang] || dict.ar;}, setLanguage:applyLang, setTheme:applyTheme};
  }
  global.GSMFeed = {load:load, esc:esc, safeUrl:safeUrl, fallbackSvg:fallbackSvg, setup:setup};
})(window);
