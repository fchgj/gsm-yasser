(function (global) {
  'use strict';
  var LANG_KEY = 'gsm_yasser_lang';
  var THEME_KEY = 'gsm_yasser_theme';
  function read(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
    try { if (global.BroadcastChannel) { var ch = new BroadcastChannel('gsm-yasser-sync'); ch.postMessage({key:key, value:value}); ch.close(); } } catch (e) {}
  }
  function setLanguage(lang) {
    if (['ar','fr','en'].indexOf(lang) === -1) return;
    write(LANG_KEY, lang);
  }
  function setTheme(theme) {
    if (theme !== 'dark' && theme !== 'light') return;
    write(THEME_KEY, theme);
  }
  function applySavedPreferences() {
    var lang = read(LANG_KEY, 'ar'), theme = read(THEME_KEY, 'dark');
    if (['ar','fr','en'].indexOf(lang) !== -1) {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  }
  applySavedPreferences();
  try {
    if (global.BroadcastChannel) {
      var channel = new BroadcastChannel('gsm-yasser-sync');
      channel.onmessage = function (event) {
        var data = event.data || {};
        if (data.key === LANG_KEY && ['ar','fr','en'].indexOf(data.value) !== -1) {
          document.documentElement.lang = data.value;
          document.documentElement.dir = data.value === 'ar' ? 'rtl' : 'ltr';
        }
        if (data.key === THEME_KEY && (data.value === 'dark' || data.value === 'light')) {
          document.documentElement.dataset.theme = data.value;
        }
      };
    }
  } catch (e) {}
  global.GSMBridge = {setLanguage:setLanguage, setTheme:setTheme, applySavedPreferences:applySavedPreferences};
})(window);
