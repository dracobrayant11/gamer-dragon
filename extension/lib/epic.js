(function (root) {
  var CLIENT_ID = '34a02cf8f4414e29b15921876da36f9a';
  var CLIENT_SECRET = 'daafbccc737745039dffe53d94fc76cf';
  var OAUTH_HOST = 'account-public-service-prod03.ol.epicgames.com';
  var LIBRARY_HOST = 'library-service.live.use1a.on.epicgames.com';
  var CATALOG_HOST = 'catalog-public-service-prod06.ol.epicgames.com';
  var REDIRECT = 'https://www.epicgames.com/id/api/redirect?clientId=' + CLIENT_ID + '&responseType=code';
  var UA = 'UELauncher/11.0.1-14907503+++Portal+Release-Live Windows/10.0.19041.1.256.64bit';

  function loginUrl() {
    return 'https://www.epicgames.com/id/login?redirectUrl=' + encodeURIComponent(REDIRECT);
  }

  async function exchange(grant) {
    var body = new URLSearchParams(Object.assign({ token_type: 'eg1' }, grant));
    var response = await fetch('https://' + OAUTH_HOST + '/account/api/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(CLIENT_ID + ':' + CLIENT_SECRET),
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': UA
      },
      body: body
    });
    var payload = await response.json();
    if (payload.errorCode) {
      var action = payload.continuationUrl ? ' Continuation: ' + payload.continuationUrl : '';
      throw new Error('Epic OAuth ' + payload.errorCode + ': ' + (payload.errorMessage || '') + action);
    }
    if (!response.ok) throw new Error('Epic OAuth HTTP ' + response.status);
    if (!payload.access_token || !payload.refresh_token || !payload.expires_in) {
      throw new Error('Epic OAuth: respuesta sin tokens');
    }
    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresAt: Date.now() + payload.expires_in * 1000,
      accountId: payload.account_id || 'unknown'
    };
  }

  function loginWithCode(code) { return exchange({ grant_type: 'authorization_code', code: code }); }
  function refresh(token) { return exchange({ grant_type: 'refresh_token', refresh_token: token }); }

  function looksLikeAppName(title, appName) {
    return !title || title === appName || /^[a-z0-9_-]{16,}$/i.test(title);
  }

  async function resolveTitles(entries, session, onBatch) {
    var unresolved = entries.filter(function (entry) {
      return looksLikeAppName(entry.title, entry.appName) && entry.namespace && entry.catalogItemId;
    });
    // Pocos por sync: un service worker MV3 muere a los ~30s. Se guarda tras cada lote.
    var limit = Math.min(unresolved.length, 240);
    for (var start = 0; start < limit; start += 8) {
      var batch = unresolved.slice(start, start + 8);
      await Promise.all(batch.map(async function (entry) {
        var url = new URL('https://' + CATALOG_HOST + '/catalog/api/shared/namespace/' +
          entry.namespace + '/bulk/items');
        url.searchParams.set('id', entry.catalogItemId);
        url.searchParams.set('includeDLCDetails', 'true');
        url.searchParams.set('includeMainGameDetails', 'true');
        url.searchParams.set('country', 'US');
        url.searchParams.set('locale', 'en-US');
        try {
          var response = await fetch(url, {
            headers: { Authorization: 'bearer ' + session.accessToken, 'User-Agent': UA }
          });
          if (!response.ok) return;
          var data = await response.json();
          var item = data[entry.catalogItemId];
          if (item && item.title) entry.title = item.title;
        } catch (error) {}
      }));
      if (onBatch) await onBatch(entries);
    }
    return entries;
  }

  async function fetchLibrary(session) {
    var entries = [];
    var cursor;
    var seen = new Set();
    do {
      var url = new URL('https://' + LIBRARY_HOST + '/library/api/public/items');
      url.searchParams.set('includeMetadata', 'true');
      if (cursor) url.searchParams.set('cursor', cursor);
      var response = await fetch(url, {
        headers: { Authorization: 'bearer ' + session.accessToken, 'User-Agent': UA }
      });
      if (!response.ok) throw new Error('Epic library HTTP ' + response.status);
      var page = await response.json();
      if (!Array.isArray(page.records)) throw new Error('Epic library: respuesta sin records');
      for (var i = 0; i < page.records.length; i++) {
        var r = page.records[i];
        var item = r.catalogItem || {};
        entries.push({
          namespace: r.namespace || '',
          catalogItemId: r.catalogItemId || '',
          appName: r.appName || '',
          title: item.title || r.appName || r.catalogItemId || '',
          acquisitionDate: r.acquisitionDate || null,
          kind: item.mainGameItem ? 'dlc' : 'base'
        });
      }
      var next = (page.responseMetadata && page.responseMetadata.nextCursor) || undefined;
      if (next && seen.has(next)) throw new Error('Epic library: cursor repetido');
      if (next) seen.add(next);
      cursor = next;
    } while (cursor);

    return entries;
  }

  // Fuente real de nombres: historial de pedidos de la cuenta (lo que usa el Library Exporter).
  // Cada item trae `description` con el título legible.
  async function fetchOrderHistoryTitles(onPage, session) {
    var modes = [];
    if (session && session.accessToken) {
      modes.push({
        label: 'OAuth',
        credentials: 'omit',
        headers: { Accept: 'application/json', Authorization: 'bearer ' + session.accessToken }
      });
    }
    modes.push({ label: 'sesión web', credentials: 'include', headers: { Accept: 'application/json' } });

    var orders = null;
    var lastError = '';
    for (var m = 0; m < modes.length && !orders; m++) {
      var collected = [];
      var token = '';
      var ok = true;
      var seenTokens = new Set();
      for (var page = 0; page < 100; page++) {
        var url = new URL('https://accounts.epicgames.com/account/v2/payment/ajaxGetOrderHistory');
        url.searchParams.set('sortDir', 'DESC');
        url.searchParams.set('sortBy', 'DATE');
        url.searchParams.set('locale', 'en-US');
        url.searchParams.set('nextPageToken', token);
        var response;
        try {
          response = await fetch(url, { credentials: modes[m].credentials, headers: modes[m].headers });
        } catch (error) {
          lastError = modes[m].label + ': ' + String(error && error.message ? error.message : error);
          ok = false;
          break;
        }
        if (!response.ok) {
          lastError = modes[m].label + ': HTTP ' + response.status;
          ok = false;
          break;
        }
        var payload = await response.json();
        if (!Array.isArray(payload.orders)) {
          lastError = modes[m].label + ': sin orders';
          ok = false;
          break;
        }
        collected = collected.concat(payload.orders);
        if (onPage) await onPage(collected.length);
        token = payload.nextPageToken || '';
        if (!token) break;
        if (seenTokens.has(token)) {
          lastError = modes[m].label + ': paginación repetida';
          ok = false;
          break;
        }
        seenTokens.add(token);
      }
      if (ok && token) {
        lastError = modes[m].label + ': demasiadas páginas';
        ok = false;
      }
      if (ok) orders = collected;
    }
    if (!orders) {
      throw new Error('Epic historial (' + lastError + '). Abrí la cuenta de Epic una vez.');
    }
    var refunded = new Set();
    orders.forEach(function (order) {
      if (order.orderType === 'REFUND') {
        (order.items || []).forEach(function (item) { refunded.add(item.offerId); });
      }
    });
    var names = new Set();
    orders.forEach(function (order) {
      if (order.orderType !== 'PURCHASE') return;
      (order.items || []).forEach(function (item) {
        if (item.description && !refunded.has(item.offerId)) names.add(item.description);
      });
    });
    return Array.from(names).map(function (title) { return { title: title }; });
  }

  root.GameLedgerEpic = {
    loginUrl, loginWithCode, refresh, fetchLibrary, resolveTitles, fetchOrderHistoryTitles
  };
})(globalThis);
