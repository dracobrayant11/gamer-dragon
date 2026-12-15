(function (root) {
  // Un juego se considera el mismo solo cuando, después de quitar acentos,
  // sufijos de edición y año, los títulos son idénticos. Las secuelas y los
  // títulos parecidos (MW2 vs MW3, Odyssey vs Origins, Hades vs Hades II)
  // NO deben coincidir: darían un falso "ES TUYO".
  // Descriptores de edición en varios idiomas. NO son parte del título:
  // quitarlos es seguro. Nunca se quitan palabras del nombre del juego.
  var EDITION_MARKERS = [
    'voidheart edition',
    'definitive edition',
    'digital deluxe edition',
    'deluxe edition',
    'game of the year edition',
    'game of the year',
    'goty edition',
    'complete edition',
    'ultimate edition',
    'legendary edition',
    'anniversary edition',
    'collectors edition',
    'collector s edition',
    'standard edition',
    'remastered edition',
    'enhanced edition',
    'season pass',
    'base game',
    // Español
    'remasterizado', 'remasterizada', 'remasterizados', 'remasterizadas',
    'edicion definitiva', 'edicion de lujo', 'edicion coleccionista',
    'edicion estandar', 'edicion completa', 'juego base', 'pase de temporada',
    // Portugués
    'remasterizado', 'remasterizada', 'edicao definitiva', 'edicao de luxo',
    'edicao colecionador', 'edicao padrao', 'jogo base', 'passe de temporada',
    // Francés / italiano / alemán
    'edition definitive', 'edition deluxe', 'edition collector', 'edition standard',
    'jeu de base', 'remasterise', 'remasterisee', 'remasterizzato',
    'edizione definitiva', 'deluxe edition'
  ];
  var TRAILING_MARKER = /\s+(voidheart|edition|remastered|remasterizado|remasterizada|remasterizados|remasterizadas|remasterise|remasterisee|remasterizzato|goty)$/;
  var TRAILING_PLATFORM = /\s+(xbox|pc game pass|game pass|xbox pc|windows|pc|console)$/;
  var LEADING_ARTICLE = /^(the|el|la|los|las|le|les|der|die|das|o|a|os|as)\s+/;
  var ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };

  function norm(title) {
    return String(title || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+starring\s+.*$/, '')
      // Poseídos: "Marvel's" y el slug "marvels" son el mismo título.
      .replace(/([a-z])['’]([a-z])/g, '$1$2')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+(pc|windows|windows pc|console)$/, '')
      .replace(LEADING_ARTICLE, '')
      .replace(/\s+(ii|iii|iv|v|vi|vii|viii|ix|x)$/, function (match, token) {
        return ' ' + ROMAN[token];
      });
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function canonical(title) {
    var value = norm(title).replace(/\s+(19[89]\d|20[0-2]\d)$/, '');
    var changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < EDITION_MARKERS.length; i++) {
        var marker = EDITION_MARKERS[i];
        var pattern = new RegExp('(^|\\s)' + escapeRegExp(marker) + '(\\s|$)');
        var next = value.replace(pattern, function (match, before, after) {
          return before && after ? ' ' : '';
        });
        if (next !== value) {
          value = next.replace(/\s+/g, ' ').trim();
          changed = true;
        }
      }
      if (TRAILING_MARKER.test(value)) {
        value = value.replace(TRAILING_MARKER, '').trim();
        changed = true;
      }
      if (TRAILING_PLATFORM.test(value)) {
        value = value.replace(TRAILING_PLATFORM, '').trim();
        changed = true;
      }
    }
    return value;
  }

  // Igualdad estricta: nunca se infiere propiedad de un título parecido.
  function score(a, b) {
    var na = canonical(a);
    var nb = canonical(b);
    return na && nb && na === nb ? 1 : 0;
  }

  function matches(a, b) { return score(a, b) === 1; }

  // Solo para el panel de depuración: muestra qué tan cerca está un título
  // del buscado. NUNCA se usa para decidir un badge.
  function similarity(a, b) {
    var na = canonical(a);
    var nb = canonical(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    if (na.length >= 10 && nb.length >= 10) {
      var short = na.length < nb.length ? na : nb;
      var long = na.length < nb.length ? nb : na;
      if (long.indexOf(short) >= 0 && short.length / long.length >= 0.7) return 0.9;
    }
    var tokensA = na.split(' ');
    var tokensB = nb.split(' ');
    var common = tokensA.filter(function (token) { return tokensB.indexOf(token) >= 0; }).length;
    return common / Math.max(tokensA.length, tokensB.length);
  }

  root.GameLedgerNormalize = { norm, canonical, score, similarity, matches };
})(globalThis);
