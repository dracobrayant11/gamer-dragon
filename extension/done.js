(function () {
  var I18n = globalThis.GamerDragonI18n;
  var t = (I18n && I18n.t) || function (key, fallback) { return fallback || key; };

  function render() {
    if (I18n && I18n.locale) document.documentElement.lang = String(I18n.locale()).replace('_', '-');
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'), el.textContent);
    });
  }

  if (I18n && I18n.init) I18n.init().then(render);
  else render();
})();
