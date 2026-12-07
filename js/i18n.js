(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  var currentLang = global.CBD_DEFAULT_LANG || 'zh-Hant';
  var listeners = [];

  function getLang() {
    return currentLang;
  }

  function t(key, vars) {
    var dict = (global.CBD_LOCALES && global.CBD_LOCALES[currentLang]) || {};
    var fallback = (global.CBD_LOCALES && global.CBD_LOCALES['zh-Hant']) || {};
    var str = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (Object.prototype.hasOwnProperty.call(fallback, key) ? fallback[key] : key);
    if (vars && typeof str === 'string') {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return str;
  }

  function applyDomTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t('appFullTitle');

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      el.textContent = t(el.getAttribute('data-i18n'));
    }

    var titleNodes = document.querySelectorAll('[data-i18n-title]');
    for (var j = 0; j < titleNodes.length; j++) {
      var tel = titleNodes[j];
      tel.setAttribute('title', t(tel.getAttribute('data-i18n-title')));
    }

    var phNodes = document.querySelectorAll('[data-i18n-placeholder]');
    for (var k = 0; k < phNodes.length; k++) {
      var pel = phNodes[k];
      pel.setAttribute('placeholder', t(pel.getAttribute('data-i18n-placeholder')));
    }

    var select = document.getElementById('lang-select');
    if (select && select.value !== currentLang) {
      select.value = currentLang;
    }
  }

  function setLang(lang) {
    if (!global.CBD_LOCALES || !global.CBD_LOCALES[lang]) return;
    currentLang = lang;
    applyDomTranslations();
    listeners.forEach(function (fn) {
      try { fn(currentLang); } catch (e) { console.error(e); }
    });
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  CBD.i18n = {
    getLang: getLang,
    setLang: setLang,
    t: t,
    applyDomTranslations: applyDomTranslations,
    onChange: onChange
  };
})(window);
