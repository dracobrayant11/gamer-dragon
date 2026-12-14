(function (root) {
  // Thin wrapper around browser-native i18n. The fallback keeps the extension
  // readable and usable when a context has no chrome.i18n (tests, direct load).
  function t(key, fallback, substitutions) {
    var message = '';
    try {
      if (root.chrome && root.chrome.i18n && root.chrome.i18n.getMessage) {
        message = root.chrome.i18n.getMessage(key, substitutions) || '';
      }
    } catch (error) { message = ''; }
    return message || fallback || key;
  }

  root.GamerDragonI18n = { t: t };
})(globalThis);
