(function () {
  var code = new URLSearchParams(location.search).get('code');
  if (!code) return;
  document.title = 'Gamer Dragon — canjeando código…';
  chrome.runtime.sendMessage({ type: 'GOG_CODE', code: code }, function (response) {
    document.title = response && response.ok
      ? 'Gamer Dragon — datos cargados, podés cerrar esta pestaña'
      : 'Gamer Dragon — no se pudo conectar: ' +
        ((response && response.error) || 'sin respuesta');
  });
})();
