(function (root) {
  // Badges en la página de reclamos de Luna. En vez de depender del HTML
  // interno de Amazon, usamos las bibliotecas ya sincronizadas como
  // diccionario y buscamos coincidencias canónicas en el texto de la página.
  var Norm = root.GameLedgerNormalize;

  function collect(library) {
    var map = Object.create(null);
    if (!Norm) return map;

    function add(title, source, kind) {
      var key = Norm.canonical(title);
      if (!key) return;
      var entry = map[key] || { title: String(title), sources: {}, kinds: {} };
      if (source) entry.sources[source] = true;
      if (kind) entry.kinds[kind] = true;
      map[key] = entry;
    }

    (library.epicLibrary || []).forEach(function (item) { add(item.title, 'Epic'); });
    (library.steamLibrary || []).forEach(function (item) { add(item.title, 'Steam'); });
    (library.gogLibrary || []).forEach(function (item) { add(item.title, 'GOG'); });
    (library.xboxLibrary || []).forEach(function (item) { add(item.title, 'Xbox'); });
    (library.primeLibrary || []).forEach(function (item) { add(item.title, 'Amazon Luna'); });
    (library.settings && library.settings.hasGamePass ? library.gamepassTitles || [] : [])
      .forEach(function (title) { add(title, '', 'gamepass'); });
    return map;
  }

  function badgesFor(entry) {
    var badges = [];
    if (!entry) return badges;
    Object.keys(entry.sources || {}).forEach(function (source) {
      badges.push({ kind: 'owned', source: source });
    });
    if (entry.kinds && entry.kinds.gamepass) badges.push({ kind: 'gamepass' });
    return badges;
  }

  function findMatch(map, text) {
    if (!Norm) return null;
    var value = String(text || '').trim();
    if (value.length < 3 || value.length > 120) return null;
    return map[Norm.canonical(value)] || null;
  }

  root.GameLedgerLunaBadges = { collect: collect, badgesFor: badgesFor, findMatch: findMatch };
})(globalThis);
