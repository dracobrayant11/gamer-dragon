(function () {
  var I18n = globalThis.GamerDragonI18n;
  var t = (I18n && I18n.t) || function (key, fallback) { return fallback || key; };
  if (I18n && I18n.init) I18n.init();
  var code = new URLSearchParams(location.search).get('code');
  if (!code) return;
  document.title = t('authExchanging', 'Gamer Dragon — canjeando código…');
  chrome.runtime.sendMessage({ type: 'GOG_CODE', code: code }, function (response) {
    document.title = response && response.ok
      ? t('authDone', 'Gamer Dragon — datos cargados, podés cerrar esta pestaña')
      : t('authError', 'Gamer Dragon — no se pudo conectar: ') +
        ((response && response.error) || t('authNoResponse', 'sin respuesta'));
  });
})();
