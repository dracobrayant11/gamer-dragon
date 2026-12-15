(function (root) {
  // i18n con dos capas:
  //  1. El idioma del navegador (chrome.i18n), como hasta ahora.
  //  2. Un override elegido por el usuario en el popup, guardado en
  //     chrome.storage.local. El diccionario viene de lib/messages.js para
  //     que funcione también dentro de content scripts, donde no se puede
  //     fetch(_locales/.../messages.json) por CORS.
  // El fallback legible se conserva para tests y carga directa sin chrome.
  var dictionaries = root.GamerDragonMessages || {};
  var STORAGE_KEY = 'uiLocale';
  var ALIASES = { zh_hant: 'zh_TW', zh_hans: 'zh_CN', zh_tw: 'zh_TW', zh_cn: 'zh_CN' };
  var activeLocale = '';
  var initialized = false;

  function normalize(locale) {
    if (!locale) return '';
    var value = String(locale).trim().replace(/-/g, '_');
    var lower = value.toLowerCase();
    if (ALIASES[lower]) return ALIASES[lower];
    if (Object.prototype.hasOwnProperty.call(dictionaries, value)) return value;
    var base = value.split('_')[0];
    for (var key in dictionaries) {
      if (Object.prototype.hasOwnProperty.call(dictionaries, key) && key.toLowerCase() === base) return key;
    }
    return '';
  }

  function browserLocale() {
    try {
      if (root.chrome && root.chrome.i18n && root.chrome.i18n.getUILanguage) {
        return normalize(root.chrome.i18n.getUILanguage());
      }
    } catch (error) { /* sin idioma de navegador */ }
    return '';
  }

  function substitute(message, substitutions) {
    var result = String(message);
    (substitutions || []).forEach(function (value, index) {
      result = result.split('$' + (index + 1)).join(String(value));
    });
    return result;
  }

  function fromDictionary(locale, key, substitutions) {
    var dictionary = dictionaries[locale];
    var entry = dictionary && dictionary[key];
    // lib/messages.js guarda strings; los tests y un contexto directo pueden
    // usar la forma { message } de messages.json.
    var message = typeof entry === 'string'
      ? entry
      : (entry && typeof entry.message === 'string' ? entry.message : '');
    if (!message) return '';
    return substitute(message, substitutions);
  }

  function t(key, fallback, substitutions) {
    var message = '';
    if (activeLocale) {
      message = fromDictionary(activeLocale, key, substitutions);
      if (!message) message = fromDictionary('es', key, substitutions);
    }
    if (!message) {
      try {
        if (root.chrome && root.chrome.i18n && root.chrome.i18n.getMessage) {
          message = root.chrome.i18n.getMessage(key, substitutions) || '';
        }
      } catch (error) { message = ''; }
    }
    if (!message) message = fromDictionary('es', key, substitutions);
    return message || fallback || key;
  }

  function init() {
    if (initialized) return Promise.resolve(activeLocale);
    initialized = true;
    return new Promise(function (resolve) {
      try {
        if (root.chrome && root.chrome.storage && root.chrome.storage.local) {
          root.chrome.storage.local.get([STORAGE_KEY], function (values) {
            activeLocale = normalize(values && values[STORAGE_KEY]);
            resolve(activeLocale);
          });
        } else {
          resolve(activeLocale);
        }
      } catch (error) {
        resolve(activeLocale);
      }
    });
  }

  function setLocale(locale) {
    activeLocale = normalize(locale);
    try {
      if (root.chrome && root.chrome.storage && root.chrome.storage.local) {
        root.chrome.storage.local.set({ [STORAGE_KEY]: activeLocale });
      }
    } catch (error) { /* preferencia no persistida: sigue vigente en la sesión */ }
    return activeLocale;
  }

  function selectedLocale() { return activeLocale; }
  function locale() { return activeLocale || browserLocale() || normalize('es'); }
  function availableLocales() { return Object.keys(dictionaries); }

  root.GamerDragonI18n = {
    t: t,
    init: init,
    setLocale: setLocale,
    selectedLocale: selectedLocale,
    locale: locale,
    normalize: normalize,
    availableLocales: availableLocales
  };
})(globalThis);
