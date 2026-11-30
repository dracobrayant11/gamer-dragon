(function () {
  var captured = false;

  function read() {
    if (captured) return;
    var text = (document.body && document.body.innerText || '').trim();
    if (!text) return;
    var data;
    try { data = JSON.parse(text); } catch (error) { return; }
    var code = data.authorizationCode || data.code;
    if (!code) return;
    captured = true;
    document.title = 'Gamer Dragon — canjeando código…';
    chrome.runtime.sendMessage({ type: 'EPIC_CODE', code: code }, function (response) {
      document.title = response && response.ok
        ? 'Gamer Dragon — datos cargados, podés cerrar esta pestaña'
        : 'Gamer Dragon — no se pudo conectar: ' +
          ((response && response.error) || 'sin respuesta');
    });
  }

  read();
  new MutationObserver(read).observe(document.documentElement, {
    childList: true, subtree: true, characterData: true
  });
})();
