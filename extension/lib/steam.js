(function (root) {
  // Modo simple: usa la sesión ya iniciada en store.steampowered.com.
  async function fetchSessionLibrary() {
    var response = await fetch('https://store.steampowered.com/dynamicstore/userdata/', {
      credentials: 'include',
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error('Steam: no se pudo leer la sesión (HTTP ' + response.status + ')');
    var data = await response.json();
    // Una cuenta legítimamente vacía también es una respuesta válida.
    if (!Array.isArray(data.rgOwnedApps)) throw new Error('Steam: iniciá sesión en la web y probá de nuevo');
    return data.rgOwnedApps.map(String);
  }

  // Modo avanzado opcional: Web API key, da también los nombres de los juegos.
  async function fetchLibrary(options) {
    var url = new URL('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/');
    url.searchParams.set('key', options.key);
    url.searchParams.set('steamid', options.steamId);
    url.searchParams.set('include_appinfo', '1');
    url.searchParams.set('include_played_free_games', '1');
    var response = await fetch(url);
    if (!response.ok) throw new Error('Steam API HTTP ' + response.status);
    var data = await response.json();
    var games = (data.response && data.response.games) || [];
    return games.map(function (game) {
      return { title: game.name || String(game.appid), appId: game.appid };
    });
  }

  // Chequeo puntual y preciso para la ficha que se está viendo.
  async function isOwned(appId) {
    var url = new URL('https://store.steampowered.com/api/appuserdetails/');
    url.searchParams.set('appids', String(appId));
    var response = await fetch(url, {
      credentials: 'include', headers: { Accept: 'application/json' }
    });
    if (!response.ok) return null;
    var data = await response.json();
    var entry = data[String(appId)] || data[appId];
    if (!entry || !entry.success || !entry.data) return null;
    return !!entry.data.is_owned;
  }

  // Resolver un título desde otra tienda: buscamos en Steam y vemos si el ID es tuyo.
  async function ownsByTitle(title, ownedIds) {
    var url = new URL('https://store.steampowered.com/api/storesearch/');
    url.searchParams.set('term', String(title || ''));
    url.searchParams.set('l', 'english');
    url.searchParams.set('cc', 'US');
    var response = await fetch(url, {
      credentials: 'include', headers: { Accept: 'application/json' }
    });
    if (!response.ok) return null;
    var data = await response.json();
    var ids = (ownedIds || []).map(String);
    var items = data.items || [];
    // Sin una lista de IDs (popup) se verifica cada candidato contra la
    // sesión web actual, no contra datos guardados de otra cuenta.
    for (var i = 0; i < Math.min(items.length, 5); i++) {
      var id = String(items[i].id);
      if (ownedIds && !ids.length) continue;
      if (ownedIds && ids.length && ids.indexOf(id) < 0) continue;
      if (!ownedIds) {
        var owned = await isOwned(id);
        if (owned !== true) continue;
      }
      return items[i].name;
    }
    return null;
  }

  // appdetails sólo acepta un appid por llamada: se usa para hidratar el
  // título de los juegos recién comprados detectados en la sincronización.
  async function titleForAppId(appId) {
    if (!appId) return null;
    try {
      var url = new URL('https://store.steampowered.com/api/appdetails/');
      url.searchParams.set('appids', String(appId));
      url.searchParams.set('cc', 'us');
      url.searchParams.set('l', 'english');
      var response = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!response.ok) return null;
      var data = await response.json();
      var entry = data[String(appId)] || data[appId];
      if (!entry || !entry.success || !entry.data) return null;
      return entry.data.name || null;
    } catch (error) { return null; }
  }

  root.GameLedgerSteam = { fetchSessionLibrary, fetchLibrary, isOwned, ownsByTitle, titleForAppId };
})(globalThis);
