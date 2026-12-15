(function () {
  var captured = false;
  var I18n = globalThis.GamerDragonI18n;
  var t = (I18n && I18n.t) || function (key, fallback) { return fallback || key; };
  if (I18n && I18n.init) I18n.init();

  function read() {
    if (captured) return;
    var text = (document.body && document.body.innerText || '').trim();
    if (!text) return;
    var data;
    try { data = JSON.parse(text); } catch (error) { return; }
    var code = data.authorizationCode || data.code;
    if (!code) return;
    captured = true;
    document.title = t('authExchanging', 'Gamer Dragon — canjeando código…');
    chrome.runtime.sendMessage({ type: 'EPIC_CODE', code: code }, function (response) {
      document.title = response && response.ok
        ? t('authDone', 'Gamer Dragon — datos cargados, podés cerrar esta pestaña')
        : t('authError', 'Gamer Dragon — no se pudo conectar: ') +
          ((response && response.error) || t('authNoResponse', 'sin respuesta'));
    });
  }

  read();
  new MutationObserver(read).observe(document.documentElement, {
    childList: true, subtree: true, characterData: true
  });
})();
