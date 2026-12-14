(function () {
  var t = (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.t) ||
    function (key, fallback) { return fallback || key; };
  if (chrome.i18n && chrome.i18n.getUILanguage) document.documentElement.lang = chrome.i18n.getUILanguage();
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    el.textContent = t(el.getAttribute('data-i18n'), el.textContent);
  });
})();
