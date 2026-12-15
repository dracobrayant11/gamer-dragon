(function (root) {
  // IDs públicos del catálogo de Game Pass (tomados de NikkelM/Game-Pass-API).
  var SIGLS = {
    pc: 'fdd9e2a7-0fee-49f6-ad69-4354098401ff',
    eaPlay: 'b8900d09-a491-44cc-916e-32b5acae621b'
  };
  // Alcance actual: sólo PC. El catálogo de consola se dejó fuera porque el
  // badge no distingue plataforma y generaba confusión.
  var ALL = ['pc', 'eaPlay'];
  var LANG_BY_MARKET = { AR: 'es-ar', ES: 'es-es', BR: 'pt-br' };

  function selectedPlatforms(value) {
    var selected;
    if (Array.isArray(value)) selected = value;
    else if (value === 'everything') selected = ALL;
    // Valor heredado de versiones anteriores: antes incluía consola, ahora
    // se reduce a PC para no mostrar un catálogo fuera del alcance actual.
    else if (value === 'all') selected = ['pc'];
    else if (!value) selected = ['pc'];
    else selected = [value];
    selected = selected.filter(function (platform) { return !!SIGLS[platform]; });
    return selected.length ? selected : ['pc'];
  }

  async function fetchTitles(options) {
    var market = (options && options.market) || 'US';
    var language = (options && options.language) || 'en-us';
    // Traer también el idioma local: la ficha puede estar en español/portugués.
    var languages = [language];
    if (!options || !options.language) {
      var local = LANG_BY_MARKET[String(market).toUpperCase()];
      if (local && languages.indexOf(local) < 0) languages.push(local);
    }
    var platforms = selectedPlatforms(options && options.platform);

    var ids = [];
    for (var p = 0; p < platforms.length; p++) {
      var listUrl = 'https://catalog.gamepass.com/sigls/v2?id=' + SIGLS[platforms[p]] +
        '&language=' + language + '&market=' + market;
      var listResponse = await fetch(listUrl);
      if (listResponse.status === 404) continue;
      if (!listResponse.ok) throw new Error('Game Pass catálogo ' + platforms[p] + ': HTTP ' + listResponse.status);
      var list = await listResponse.json();
      if (!Array.isArray(list)) throw new Error('Game Pass catálogo: formato inesperado');
      for (var e = 0; e < list.length; e++) {
        var id = list[e] && list[e].id;
        if (id && ids.indexOf(id) < 0) ids.push(id);
      }
    }

    if (!ids.length) throw new Error('Game Pass: catálogo no disponible para la región ' + market);
    var titles = [];
    var seen = {};
    for (var l = 0; l < languages.length; l++) {
      for (var start = 0; start < ids.length; start += 200) {
        var batch = ids.slice(start, start + 200).join(',');
        var response = await fetch('https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=' +
          batch + '&market=' + market + '&languages=' + languages[l]);
        if (!response.ok) throw new Error('Microsoft display catalog HTTP ' + response.status);
        var data = await response.json();
        var products = data.Products || [];
        for (var i = 0; i < products.length; i++) {
          var localized = products[i].LocalizedProperties && products[i].LocalizedProperties[0];
          var title = localized && localized.ProductTitle;
          if (title) {
            var key = String(title).toLowerCase();
            if (!seen[key]) {
              seen[key] = true;
              titles.push(title);
            }
          }
        }
      }
    }
    return titles;
  }

  root.GameLedgerGamePass = { fetchTitles, selectedPlatforms };
})(globalThis);
