(function (root) {
  var CLIENT_ID = '46899977096215655';
  var CLIENT_SECRET = '9d85c43b1482497dbbce61f6e4aa173a433796eeae2ca8c5f6129f2dc4de46d9';
  var REDIRECT = 'https://embed.gog.com/on_login_success?origin=client';

  function loginUrl() {
    return 'https://auth.gog.com/auth?' + new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT,
      response_type: 'code',
      layout: 'client2'
    }).toString();
  }

  async function exchange(grant) {
    var url = new URL('https://auth.gog.com/token');
    url.searchParams.set('client_id', CLIENT_ID);
    url.searchParams.set('client_secret', CLIENT_SECRET);
    url.searchParams.set('redirect_uri', REDIRECT);
    Object.keys(grant).forEach(function (key) { url.searchParams.set(key, grant[key]); });
    var response = await fetch(url);
    if (!response.ok) throw new Error('GOG OAuth HTTP ' + response.status);
    var payload = await response.json();
    if (!payload.access_token || !payload.refresh_token) throw new Error('GOG OAuth: respuesta sin tokens');
    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresAt: Date.now() + (payload.expires_in || 0) * 1000,
      userId: payload.user_id || 'unknown'
    };
  }

  function loginWithCode(code) { return exchange({ grant_type: 'authorization_code', code: code }); }
  function refresh(token) { return exchange({ grant_type: 'refresh_token', refresh_token: token }); }

  function titlesFromIds(ids, headers) {
    return (async function () {
      var entries = [];
      for (var start = 0; start < ids.length; start += 50) {
        var batch = ids.slice(start, start + 50).join(',');
        var detail = await fetch('https://api.gog.com/products?ids=' + batch + '&locale=en', { headers: headers });
        if (!detail.ok) throw new Error('GOG products HTTP ' + detail.status);
        var products = await detail.json();
        if (!Array.isArray(products)) continue;
        for (var i = 0; i < products.length; i++) {
          if (products[i] && products[i].title) entries.push({ title: products[i].title, id: products[i].id });
        }
      }
      if (!entries.length && ids.length) throw new Error('GOG: no se pudieron resolver títulos');
      return entries;
    })();
  }

  // Modo simple: sesión web ya iniciada en gog.com / embed.gog.com.
  async function fetchSessionLibrary() {
    var entries = [];
    var page = 1;
    var totalPages = 1;
    do {
      var url = 'https://embed.gog.com/account/getFilteredProducts?mediaType=1&page=' + page + '&language=en';
      var response = await fetch(url, {
        credentials: 'include', headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('GOG: iniciá sesión en la web (HTTP ' + response.status + ')');
      var data = await response.json();
      var products = data.products || [];
      for (var i = 0; i < products.length; i++) {
        if (products[i] && products[i].title) entries.push({ title: products[i].title, id: products[i].id });
      }
      if (typeof data.totalPages !== 'number') throw new Error('GOG: iniciá sesión en la web');
      totalPages = data.totalPages || 1;
      page++;
    } while (page <= totalPages && page <= 100);
    return entries;
  }

  async function fetchLibrary(session) {
    var response = await fetch('https://embed.gog.com/user/data/games', {
      headers: { Authorization: 'Bearer ' + session.accessToken }
    });
    if (!response.ok) throw new Error('GOG library HTTP ' + response.status);
    var data = await response.json();
    var ids = (data.owned || []).map(String);
    return titlesFromIds(ids, { Authorization: 'Bearer ' + session.accessToken });
  }

  root.GameLedgerGog = {
    loginUrl, loginWithCode, refresh, fetchLibrary,
    fetchSessionLibrary
  };
})(globalThis);
