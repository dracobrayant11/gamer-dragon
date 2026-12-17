if (typeof importScripts === 'function' && !globalThis.GameLedgerEpic) {
  importScripts('lib/normalize.js', 'lib/health.js', 'lib/activity.js', 'lib/permissions.js', 'lib/prime.js', 'lib/epic.js', 'lib/steam.js', 'lib/gog.js', 'lib/gamepass.js', 'lib/xbox.js');
}

var Epic = globalThis.GameLedgerEpic;
var Steam = globalThis.GameLedgerSteam;
var Gog = globalThis.GameLedgerGog;
var GamePass = globalThis.GameLedgerGamePass;
var Xbox = globalThis.GameLedgerXbox;
var Norm = globalThis.GameLedgerNormalize;
var Health = globalThis.GameLedgerHealth;
var Activity = globalThis.GameLedgerActivity;
var Permissions = globalThis.GameLedgerPermissions;
var Prime = globalThis.GameLedgerPrime;

var HEALTH_KEYS = ['epic', 'steam', 'gog', 'xbox', 'gamepass', 'prime'];

// Evita llamadas de red repetidas cuando content.js vuelve a consultar la misma
// ficha. Se invalida sola al sincronizar (lastSync cambia) o a los 60 s.
var syncing = false;
var lookupCache = Object.create(null);
function cachedLookup(key) {
  var entry = lookupCache[key];
  if (!entry || Date.now() - entry.at > 60000) return null;
  return entry.value;
}
function rememberLookup(key, value) {
  if (Object.keys(lookupCache).length > 200) lookupCache = Object.create(null);
  lookupCache[key] = { at: Date.now(), value: value };
}

function storageGet(keys) {
  return new Promise(function (resolve) { chrome.storage.local.get(keys, resolve); });
}
function storageSet(values) {
  return new Promise(function (resolve) { chrome.storage.local.set(values, resolve); });
}
function navigateDone(sender) {
  try {
    if (sender && sender.tab && sender.tab.id) {
      chrome.tabs.update(sender.tab.id, { url: chrome.runtime.getURL('done.html') });
    }
  } catch (error) {}
}
function now() { return new Date().toISOString(); }
function messageOf(error) { return String(error && error.message ? error.message : error); }

function healthView(s) {
  var stored = s.health || {};
  var current = Date.now();
  var view = {};
  HEALTH_KEYS.forEach(function (key) {
    view[key] = Health.level(stored[key], current);
  });
  return view;
}

// Datos disponibles por tienda: la única fuente de verdad para "está
// conectada" en el popup y para la línea "Sin verificar" en las fichas.
function storeData(s) {
  var settings = s.settings || {};
  return {
    epic: !!s.epicSession,
    steam: ((s.steamOwnedIds || []).length > 0) || ((s.steamLibrary || []).length > 0),
    gog: !!s.gogSession || (s.gogLibrary || []).length > 0,
    xbox: !!(s.xboxAuth && s.xboxAuth.kind === 'token'),
    luna: !!settings.primeEnabled
  };
}

// Tener datos no basta: sin permiso o con la autorización vencida la tienda
// tampoco puede responder, y el cartel "ES TUYO" no aparecería igual. La misma
// lista alimenta el resumen del popup y la nota "Sin verificar" en las fichas,
// para que el silencio nunca se confunda con "no es tuyo".
function missingStores(s) {
  var data = storeData(s);
  var records = s.health || {};
  var current = Date.now();
  var names = { epic: 'Epic', steam: 'Steam', gog: 'GOG', xbox: 'Xbox', luna: 'Amazon Luna' };
  var missing = [];
  Object.keys(names).forEach(function (key) {
    var state = Health.level(records[key], current);
    var blocked = state === 'permission_required' || state === 'auth_required';
    if (!data[key] || blocked) missing.push(names[key]);
  });
  return missing;
}

// El cache de LOOKUP guarda sólo carteles; la lista de tiendas sin verificar
// se recalcula en cada consulta para no quedar vieja al conectar una tienda.
function withMissing(result, s) {
  return Object.assign({}, result, { missing: missingStores(s) });
}

async function getState() {
  var s = await storageGet(null);
  var settings = s.settings || { hasGamePass: false, market: 'US', gamepassPlatform: 'pc' };
  var data = storeData(s);
  return {
    epic: { connected: data.epic, count: (s.epicLibrary || []).length, syncedAt: s.epicSyncedAt || null },
    steam: { connected: data.steam, count: (s.steamOwnedIds || s.steamLibrary || []).length, syncedAt: s.steamSyncedAt || null },
    gog: { connected: data.gog, count: (s.gogLibrary || []).length, syncedAt: s.gogSyncedAt || null },
    xbox: {
      connected: data.xbox,
      count: (s.xboxLibrary || []).length,
      syncedAt: s.xboxSyncedAt || null
    },
    gamepass: {
      enabled: !!settings.hasGamePass,
      count: (s.gamepassTitles || []).length,
      syncedAt: s.gamepassSyncedAt || null
    },
    prime: {
      enabled: data.luna,
      count: (s.primeLibrary || []).length,
      syncedAt: s.primeSyncedAt || null,
      externalClaims: s.primeExternalClaims || 0,
      unknown: s.primeUnknown || 0
    },
    missing: missingStores(s),
    health: healthView(s),
    settings: settings,
    lastSync: s.lastSync || null
  };
}

async function syncAll() {
  // Dos syncs simultáneos pueden rotar el mismo refresh token y dejar la
  // sesión inválida (Epic/GOG). Solo se permite uno a la vez.
  if (syncing) return { ok: false, error: 'Ya hay una sincronización en curso' };
  syncing = true;
  try {
    return await doSync();
  } finally {
    syncing = false;
  }
}

// La sincronización es la función principal, no una mejora opcional: se
// dispara al abrir una ficha o al iniciar el navegador, no sólo cada 24 h.
// El throttle evita repetir llamadas si todas las fuentes fallan.
var STALE_MS = 15 * 60 * 1000;

async function syncIfStale(force) {
  var s = await storageGet(null);
  var nowMs = Date.now();
  var lastSuccess = Date.parse(s.lastSync || '') || 0;
  var lastAttempt = Number(s.autoSyncAttemptAt) || 0;
  if (!force && (nowMs - lastSuccess < STALE_MS || nowMs - lastAttempt < STALE_MS)) {
    return { synced: false, reason: 'fresh' };
  }
  if (syncing) return { synced: false, reason: 'busy' };
  await storageSet({ autoSyncAttemptAt: nowMs });
  var result = await syncAll();
  return { synced: !!(result && result.ok), reason: result && result.error ? 'error' : 'done' };
}

async function doSync() {
  var s = await storageGet(null);
  var changes = {};
  var counts = {};
  var warnings = [];
  var settings = s.settings || {};
  var health = Object.assign({}, s.health || {});
  var stamp = Date.now();
  var activity = Array.isArray(s.activity) ? s.activity : [];
  function mark(key, result) {
    health[key] = Health.update(health[key], result, stamp);
    var category = result.category || (result.ok ? null : Health.categorize(result.error));
    activity = Activity.append(activity, {
      code: !result.ok ? 'store_error' : (category === 'fallback' ? 'store_degraded' : 'store_ok'),
      source: key,
      outcome: !result.ok ? 'failure' : (category === 'fallback' ? 'fallback' : 'success'),
      category: category,
      httpStatus: result.error && result.error.status
    }, stamp);
  }
  async function allowed(store) {
    if (await Permissions.contains(store)) return true;
    mark(store, { ok: false, category: 'permission' });
    warnings.push(store + ': permiso requerido');
    return false;
  }
  activity = Activity.append(activity, { code: 'sync_started', source: 'sync', outcome: 'start' }, stamp);

  if (s.epicSession && await allowed('epic')) {
    try {
      var epicSession = await Epic.refresh(s.epicSession.refreshToken);
      changes.epicSession = epicSession;
      // Persistir antes de seguir: si el worker muere, el token rotado no se pierde.
      await storageSet({ epicSession: epicSession });

      // La biblioteca real es la fuente de verdad: incluye claims, regalos y
      // promociones — lo pagado es sólo un subconjunto. El historial de pedidos
      // entra sólo como complemento de nombres legibles (p. ej. paquetes) y
      // como red si la biblioteca no responde.
      var epicEntries = null;
      try {
        epicEntries = await Epic.fetchLibrary(epicSession);
      } catch (libraryError) {
        warnings.push('Epic biblioteca: ' + messageOf(libraryError));
      }
      var orderTitles = [];
      try {
        orderTitles = await Epic.fetchOrderHistoryTitles(null, epicSession);
      } catch (orderError) {
        warnings.push('Epic historial: ' + messageOf(orderError));
      }
      if (!epicEntries && !orderTitles.length) {
        throw new Error('Epic: sin biblioteca ni historial de pedidos');
      }

      var epicOutcome = { ok: true };
      if (epicEntries) {
        changes.epicLibrary = epicEntries;
        await storageSet(changes);
        changes = {};
        // Resuelve los GUID de la biblioteca contra el catálogo; se guarda por
        // lote porque el service worker MV3 muere a los ~30 s.
        await Epic.resolveTitles(epicEntries, epicSession, async function () {
          await storageSet({ epicLibrary: epicEntries });
        });
        // Suma los títulos del historial que la biblioteca no cubrió, sin
        // duplicar: la igualdad de títulos es canónica.
        var seenTitles = Object.create(null);
        epicEntries.forEach(function (entry) {
          seenTitles[Norm.canonical(entry.title)] = true;
        });
        orderTitles.forEach(function (entry) {
          var key = Norm.canonical(entry.title);
          if (!key || seenTitles[key]) return;
          seenTitles[key] = true;
          epicEntries.push(entry);
        });
        counts.epic = epicEntries.length;
        await storageSet({ epicLibrary: epicEntries });
      } else {
        // Sin biblioteca, el historial es todo lo que hay (datos alternativos).
        epicOutcome = { ok: true, category: 'fallback' };
        changes.epicLibrary = orderTitles;
        counts.epic = orderTitles.length;
      }
      changes.epicSyncedAt = now();
      mark('epic', epicOutcome);
    } catch (error) {
      mark('epic', { ok: false, error: error });
      warnings.push('Epic: ' + messageOf(error));
    }
  }

  // Steam modo simple: sesión web, sin API key.
  try {
    var ids = (await Steam.fetchSessionLibrary()).map(String);
    changes.steamOwnedIds = ids;
    changes.steamSyncedAt = now();
    counts.steam = ids.length;
    mark('steam', { ok: true });

    // Sincronizar debe actualizar EL LISTADO, no sólo los IDs. Los juegos
    // recién comprados se hidratan primero; los pendientes se completan en
    // syncs sucesivos sin descartar los títulos ya verificados.
    if (Steam.titleForAppId) {
      var library = (s.steamLibrary || []).slice();
      var titled = library.map(function (entry) { return String(entry.appId || ''); });
      var previous = (s.steamOwnedIds || []).map(String);
      var pending = ids.filter(function (id) { return titled.indexOf(id) < 0; });
      var priority = function (id) { return previous.indexOf(id) >= 0 ? 1 : 0; };
      pending.sort(function (a, b) { return priority(a) - priority(b); });
      var hydrated = 0;
      for (var h = 0; h < pending.length && hydrated < 25; h++) {
        var name = await Steam.titleForAppId(pending[h]);
        if (!name) continue;
        library.push({ title: name, appId: pending[h] });
        hydrated++;
      }
      if (hydrated) changes.steamLibrary = library;
    }
  } catch (error) {
    mark('steam', { ok: false, error: error });
    warnings.push('Steam: ' + messageOf(error));
  }

  // GOG modo simple: sesión web. Con OAuth guardado, se prefiere el token.
  if (s.gogSession) {
    if (await allowed('gog')) {
      try {
        var gogSession = await Gog.refresh(s.gogSession.refreshToken);
        changes.gogSession = gogSession;
        // GOG rota el refresh token: guardarlo antes de pedir la biblioteca
        // evita que un 503 nos deje desconectados para siempre.
        await storageSet({ gogSession: gogSession });
        var gogEntries = await Gog.fetchLibrary(gogSession);
        changes.gogLibrary = gogEntries;
        changes.gogSyncedAt = now();
        counts.gog = gogEntries.length;
        mark('gog', { ok: true });
      } catch (error) {
        mark('gog', { ok: false, error: error });
        warnings.push('GOG: ' + messageOf(error));
      }
    }
  } else {
    try {
      var gogEntriesSimple = await Gog.fetchSessionLibrary();
      changes.gogLibrary = gogEntriesSimple;
      changes.gogSyncedAt = now();
      counts.gog = gogEntriesSimple.length;
      mark('gog', { ok: true });
    } catch (error) {
      mark('gog', { ok: false, error: error });
      warnings.push('GOG: ' + messageOf(error));
    }
  }

  if (s.xboxAuth && s.xboxAuth.kind === 'token' && await allowed('xbox')) {
    try {
      var xboxEntries = await Xbox.fetchCollection();
      changes.xboxLibrary = xboxEntries;
      changes.xboxSyncedAt = now();
      counts.xbox = xboxEntries.length;
      mark('xbox', { ok: true });
    } catch (error) {
      mark('xbox', { ok: false, error: error });
      warnings.push('Xbox: ' + messageOf(error));
    }
  }

  if (settings.hasGamePass && await allowed('gamepass')) {
    try {
      var titles = await GamePass.fetchTitles({
        market: settings.market || 'US',
        platform: settings.gamepassPlatform || 'pc'
      });
      changes.gamepassTitles = titles;
      changes.gamepassSyncedAt = now();
      counts.gamepass = titles.length;
      mark('gamepass', { ok: true });
    } catch (error) {
      mark('gamepass', { ok: false, error: error });
      warnings.push('Game Pass: ' + messageOf(error));
    }
  }

  // No informar "sincronizado" si ninguna fuente respondió.
  if (settings.primeEnabled && await allowed('prime')) {
    try {
      var primeLookup = await Prime.fetchLookup(
        typeof fetch === 'function' ? fetch.bind(globalThis) : null);
      var primeTitles = Prime.ownedTitles(primeLookup);
      changes.primeLibrary = primeTitles.map(function (title) { return { title: title }; });
      changes.primeSyncedAt = now();
      changes.primeExternalClaims = Prime.externalClaimCount(primeLookup);
      changes.primeUnknown = Prime.unknownCount(primeLookup);
      counts.prime = primeTitles.length;
      mark('prime', { ok: true });
    } catch (error) {
      mark('prime', { ok: false, error: error });
      warnings.push('Amazon Luna: ' + messageOf(error));
    }
  }

  // No informar "sincronizado" si ninguna fuente respondió.
  if (Object.keys(counts).length) changes.lastSync = now();
  changes.health = health;
  changes.activity = Activity.append(activity, {
    code: Object.keys(counts).length ? 'sync_completed' : 'sync_failed',
    source: 'sync',
    outcome: Object.keys(counts).length ? 'success' : 'failure'
  }, stamp);
  await storageSet(changes);
  return { ok: true, counts: counts, warnings: warnings };
}

function buildBadges(title, alternateTitle, appId, s) {
  var badges = [];
  var titles = [title, alternateTitle].filter(Boolean);
  var matchesAny = function (candidate) {
    for (var i = 0; i < titles.length; i++) {
      if (Norm.matches(titles[i], candidate)) return true;
    }
    return false;
  };
  // La sesión web actual manda: un AppID guardado de otra cuenta no probada
  // no puede generar un cartel de propiedad.
  var steamById = false;
  if (appId && s.steamVerifiedOwned === true) {
    badges.push({ kind: 'owned', source: 'Steam', detail: '' });
    steamById = true;
  }
  if (!appId && s.steamTitleMatch) {
    badges.push({ kind: 'owned', source: 'Steam', detail: '' });
    steamById = true;
  }

  var sources = [
    { list: s.epicLibrary, label: 'Epic', dateField: 'acquisitionDate' },
    { list: s.xboxLibrary, label: 'Xbox', dateField: null },
    { list: s.gogLibrary, label: 'GOG', dateField: null },
    { list: s.primeLibrary, label: 'Amazon Luna', dateField: null }
  ];
  if (!steamById) sources.push({ list: s.steamLibrary, label: 'Steam', dateField: null });

  for (var i = 0; i < sources.length; i++) {
    var source = sources[i];
    var list = source.list || [];
    for (var j = 0; j < list.length; j++) {
      if (matchesAny(list[j].title)) {
        badges.push({
          kind: 'owned',
          source: source.label,
          detail: source.dateField ? (list[j][source.dateField] || '') : ''
        });
        break;
      }
    }
  }

  var settings = s.settings || {};
  if (settings.hasGamePass) {
    var gpTitles = s.gamepassTitles || [];
    for (var k = 0; k < gpTitles.length; k++) {
      if (matchesAny(gpTitles[k])) {
        badges.push({ kind: 'gamepass', source: 'Game Pass', detail: settings.market || 'US' });
        break;
      }
    }
  }
  return badges;
}

function suggestTitles(query, s) {
  var q = Norm.norm(query || '');
  if (q.length < 2) return [];
  var found = Object.create(null);

  function add(title, source, type) {
    var name = String(title || '').trim();
    if (!name) return;
    var normalized = Norm.norm(name);
    if (normalized.indexOf(q) < 0) return;
    var key = Norm.canonical(name) || normalized;
    var entry = found[key] || { title: name, sources: [], types: [] };
    if (entry.sources.indexOf(source) < 0) entry.sources.push(source);
    if (type && entry.types.indexOf(type) < 0) entry.types.push(type);
    found[key] = entry;
  }

  (s.epicLibrary || []).forEach(function (entry) {
    add(entry.title, 'Epic', entry.kind === 'dlc' ? 'DLC' : entry.kind === 'base' ? 'Juego' : '');
  });
  (s.xboxLibrary || []).forEach(function (entry) { add(entry.title, 'Xbox', ''); });
  (s.gogLibrary || []).forEach(function (entry) { add(entry.title, 'GOG', ''); });
  (s.primeLibrary || []).forEach(function (entry) { add(entry.title, 'Amazon Luna', ''); });
  (s.steamLibrary || []).forEach(function (entry) { add(entry.title, 'Steam', ''); });
  if ((s.settings || {}).hasGamePass) {
    (s.gamepassTitles || []).forEach(function (title) { add(title, 'Game Pass', 'Juego'); });
  }

  var list = Object.keys(found).map(function (key) { return found[key]; });
  list.sort(function (a, b) {
    var aPrefix = Norm.norm(a.title).indexOf(q) === 0 ? 0 : 1;
    var bPrefix = Norm.norm(b.title).indexOf(q) === 0 ? 0 : 1;
    if (aPrefix !== bPrefix) return aPrefix - bPrefix;
    if (a.title.length !== b.title.length) return a.title.length - b.title.length;
    return a.title.localeCompare(b.title);
  });
  return list.slice(0, 8).map(function (entry) {
    return {
      title: entry.title,
      sources: entry.sources.join(' · '),
      type: entry.types[0] || ''
    };
  });
}

function debugCandidates(title, s, appId) {
  var out = [];
  if (appId) {
    var ids = (s.steamOwnedIds || []).map(String);
    out.push('Steam AppID ' + appId + ': userdata=' + (ids.indexOf(String(appId)) >= 0 ? 'sí' : 'no') +
      ', verificado=' + (s.steamVerifiedOwned === true ? 'sí' : 'no'));
  }
  var gpEntries = (s.gamepassTitles || []).map(function (title) { return { title: title }; });
  var lists = [
    ['Epic', s.epicLibrary],
    ['GOG', s.gogLibrary],
    ['Steam', s.steamLibrary],
    ['Xbox', s.xboxLibrary],
    ['Amazon Luna', s.primeLibrary]
  ];
  if ((s.settings || {}).hasGamePass) lists.push(['Game Pass', gpEntries]);
  for (var i = 0; i < lists.length; i++) {
    var label = lists[i][0];
    var entries = lists[i][1] || [];
    var scored = [];
    for (var j = 0; j < entries.length; j++) {
      var value = Norm.similarity(title, entries[j].title);
      if (value >= 0.4) scored.push({ title: entries[j].title, score: value });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    for (var k = 0; k < Math.min(3, scored.length); k++) {
      out.push(label + ': "' + scored[k].title + '" (' + scored[k].score.toFixed(2) + ')');
    }
    if (label === 'Epic') {
      var sample = entries.slice(0, 5).map(function (entry) { return String(entry.title).slice(0, 28); });
      var guids = entries.filter(function (entry) { return /^[a-z0-9_-]{16,}$/i.test(String(entry.title || '')); }).length;
      out.push('Epic GUIDs: ' + guids + '/' + entries.length);
      out.push('Epic muestra: ' + sample.join(' | '));
    }
  }
  if (s.steamTitleMatch) out.push('Steam título: "' + s.steamTitleMatch + '"');
  if ((s.settings || {}).hasGamePass) {
    out.push('Game Pass plataforma: ' + ((s.settings || {}).gamepassPlatform || 'pc'));
  }
  return out;
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  (async function () {
    switch (message && message.type) {
      case 'EPIC_CODE': {
        var epicSession = await Epic.loginWithCode(message.code);
        // Cambiar de cuenta no debe heredar la biblioteca de la anterior.
        var epicState = await storageGet(null);
        await storageSet({
          epicSession: epicSession, epicLibrary: [], epicSyncedAt: null,
          activity: Activity.append(epicState.activity, {
            code: 'login_completed', source: 'epic', outcome: 'success'
          }, Date.now())
        });
        await syncAll();
        navigateDone(sender);
        return { ok: true };
      }
      case 'GOG_CODE': {
        var gogSession = await Gog.loginWithCode(message.code);
        var gogState = await storageGet(null);
        await storageSet({
          gogSession: gogSession, gogLibrary: [], gogSyncedAt: null,
          activity: Activity.append(gogState.activity, {
            code: 'login_completed', source: 'gog', outcome: 'success'
          }, Date.now())
        });
        await syncAll();
        navigateDone(sender);
        return { ok: true };
      }
      case 'LOGIN_URL': return { url: Epic.loginUrl() };
      case 'GOG_LOGIN_URL': return { url: Gog.loginUrl() };
      case 'OPEN_STEAM': return { url: 'https://store.steampowered.com/' };
      case 'SYNC': return await syncAll();
      case 'SYNC_IF_STALE': return await syncIfStale(false);
      case 'WEB_SUGGEST': {
        // Una sola llamada: storesearch + comparación con los IDs ya
        // sincronizados. No hace falta hidratar toda la biblioteca.
        var storedWeb = await storageGet(null);
        if (!storedWeb.steamOwnedIds || !storedWeb.steamOwnedIds.length) return [];
        var query = String(message.query || '').trim();
        if (query.length < 3) return [];
        var found = await Steam.ownsByTitle(query, storedWeb.steamOwnedIds);
        if (!found) return [];
        if (Norm.norm(found).indexOf(Norm.norm(query)) < 0) return [];
        return [{ title: found, sources: 'Steam', type: 'Juego' }];
      }
      case 'STATE': return await getState();
      case 'REPORT': {
        var storedReport = await storageGet(null);
        var report = Activity.report(storedReport.activity, {
          version: chrome.runtime.getManifest().version,
          generatedAt: Date.now()
        }, 20);
        return {
          ok: true,
          preview: JSON.stringify(report, null, 2),
          url: Activity.issueUrl(report, 'dracobrayant11/gamer-dragon')
        };
      }
      case 'SETTINGS': {
        var s = await storageGet(null);
        var next = Object.assign({}, s.settings || {}, message.values || {});
        var nextActivity = Activity.append(s.activity, {
          code: 'settings_changed', source: 'settings', outcome: 'success'
        }, Date.now());
        await storageSet({ settings: next, activity: nextActivity });
        return { ok: true, settings: next };
      }
      case 'SUGGEST':
        return suggestTitles(message.query || '', await storageGet(null));
      case 'LOOKUP': {
        var stored = await storageGet(null);
        var appId = message.appId || '';
        var cacheKey = [message.title || '', message.alternateTitle || '', appId,
          stored.lastSync || '', (stored.steamOwnedIds || []).length].join('\u0000');
        var cached = cachedLookup(cacheKey);
        if (cached) return withMissing(cached, stored);
        if (appId) {
          // Consulta always-on: detecta cambio de cuenta y evita carteles
          // heredados de otra sesión. El resultado se cachea 60 s.
          stored.steamVerifiedOwned = false;
          if (await Permissions.contains('steam')) {
            try { stored.steamVerifiedOwned = (await Steam.isOwned(appId)) === true; }
            catch (error) { stored.steamVerifiedOwned = false; }
          }
        } else if ((stored.steamOwnedIds || []).length && message.title) {
          stored.steamTitleMatch = null;
          stored.steamVerifiedOwned = false;
          var candidates = [message.title, message.alternateTitle].filter(Boolean);
          for (var i = 0; i < candidates.length && !stored.steamTitleMatch; i++) {
            try {
              // Primero los IDs ya sincronizados de la sesión actual: evita
              // depender de appuserdetails, que hoy responde success:false.
              var found = await Steam.ownsByTitle(candidates[i], stored.steamOwnedIds);
              if (!found) found = await Steam.ownsByTitle(candidates[i], null);
              // storesearch puede devolver otro juego que esté en la librería.
              if (found && Norm.matches(candidates[i], found)) {
                stored.steamTitleMatch = found;
                var library = (stored.steamLibrary || []).slice();
                var known = library.some(function (entry) {
                  return Norm.matches(entry.title, found);
                });
                if (!known) {
                  library.push({ title: found });
                  stored.steamLibrary = library;
                  await storageSet({ steamLibrary: library });
                }
              }
            } catch (error) { stored.steamTitleMatch = null; }
          }
        }
        var result = {
          badges: buildBadges(message.title || '', message.alternateTitle || '', appId, stored),
          debug: debugCandidates(message.title || '', stored, appId)
        };
        rememberLookup(cacheKey, result);
        return withMissing(result, stored);
      }
      case 'MISSING': return { missing: missingStores(await storageGet(null)) };
      case 'XBOX_START': {
        var pending = await Xbox.startAuthorization();
        await storageSet({ xboxLibrary: [], xboxSyncedAt: null });
        if (chrome.alarms) chrome.alarms.create('xbox-poll', { periodInMinutes: 0.5 });
        return { ok: true, data: pending };
      }
      case 'XBOX_POLL': {
        var result = await Xbox.pollAuthorization();
        if (result && result.ok) {
          if (chrome.alarms) chrome.alarms.clear('xbox-poll');
          await syncAll();
        }
        return { ok: true, data: result };
      }
      case 'XBOX_DISCONNECT':
        await Xbox.disconnect();
        await storageSet({ xboxLibrary: [], xboxSyncedAt: null });
        if (chrome.alarms) chrome.alarms.clear('xbox-poll');
        return { ok: true };
      default: return { ok: false, error: 'Mensaje desconocido' };
    }
  })().then(sendResponse).catch(function (error) {
    sendResponse({ ok: false, error: messageOf(error) });
  });
  return true;
});

if (chrome.alarms) {
  chrome.alarms.onAlarm.addListener(function (alarm) {
    if (alarm.name === 'gamer-dragon-sync') syncAll().catch(function () {});
    if (alarm.name === 'xbox-poll') {
      Xbox.pollAuthorization().then(function (result) {
        if (result && result.ok) {
          chrome.alarms.clear('xbox-poll');
          syncAll().catch(function () {});
        }
      }).catch(function () {
        // Si el device code expira o falla la red, no dejar el alarm vivo
        // despertando el service worker cada 30 s para siempre.
        chrome.alarms.clear('xbox-poll');
      });
    }
  });
}

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(function () {
    syncIfStale(false).catch(function () {});
  });
}

chrome.runtime.onInstalled.addListener(function () {
  storageGet(null).then(function (s) {
    var settings = s.settings || { hasGamePass: false, market: 'US' };
    if (!settings.gamepassPlatform) settings.gamepassPlatform = 'pc';
    storageSet({ settings: settings });
  });
  if (chrome.alarms) chrome.alarms.create('gamer-dragon-sync', { periodInMinutes: 1440 });
});
