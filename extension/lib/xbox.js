(function (root) {
  var CLIENT_ID = '1f907974-e22b-4810-a9de-d9647380c97e';
  var DEVICE_URL = 'https://login.live.com/oauth20_connect.srf';
  var TOKEN_URL = 'https://login.live.com/oauth20_token.srf';
  var USER_AUTH_URL = 'https://user.auth.xboxlive.com/user/authenticate';
  var XSTS_URL = 'https://xsts.auth.xboxlive.com/xsts/authorize';
  var COLLECTIONS_URL = 'https://collections.mp.microsoft.com/v7.0/collections/query';
  var SCOPE = 'XboxLive.signin offline_access';

  function sget(key) {
    return new Promise(function (resolve) { chrome.storage.local.get(key, resolve); });
  }
  function sset(value) {
    return new Promise(function (resolve) { chrome.storage.local.set(value, resolve); });
  }

  async function request(url, body, headers, originEmpty) {
    var h = {
      Accept: 'application/json',
      'Content-Type': body instanceof URLSearchParams ? 'application/x-www-form-urlencoded' : 'application/json'
    };
    if (headers) Object.keys(headers).forEach(function (key) { h[key] = headers[key]; });
    if (originEmpty) h.Origin = '';
    var response = await fetch(url, {
      method: 'POST',
      credentials: 'omit',
      headers: h,
      body: body instanceof URLSearchParams ? body.toString() : JSON.stringify(body)
    });
    var data = await response.json();
    if (!response.ok || data.error !== undefined || data.XErr !== undefined) {
      var description = String(data.error_description || '');
      if (url === TOKEN_URL && !originEmpty && /AADSTS90023|Cross-origin token redemption/i.test(description)) {
        return request(url, body, headers, true);
      }
      var error = new Error('Xbox HTTP ' + response.status + ' ' + (data.error || data.XErr || ''));
      error.code = data.error;
      throw error;
    }
    return data;
  }

  function claims(data) {
    var xui = data.DisplayClaims && data.DisplayClaims.xui && data.DisplayClaims.xui[0];
    if (!data.Token || !xui || !xui.uhs) throw new Error('Xbox: credenciales inválidas');
    return { token: data.Token, uhs: xui.uhs, xuid: xui.xid || '' };
  }

  async function startAuthorization() {
    var data = await request(DEVICE_URL, new URLSearchParams({
      client_id: CLIENT_ID, scope: SCOPE, response_type: 'device_code'
    }));
    if (!data.device_code || !data.user_code || !data.verification_uri) throw new Error('Xbox: respuesta de device code inválida');
    var url = new URL(data.verification_uri);
    url.searchParams.set('otc', data.user_code);
    var interval = (data.interval || 5) * 1000;
    var state = {
      kind: 'device',
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUrl: url.toString(),
      expiresAt: Date.now() + (data.expires_in || 900) * 1000,
      nextPollAt: Date.now() + interval,
      interval: interval
    };
    await sset({ xboxAuth: state });
    return { userCode: state.userCode, verificationUrl: state.verificationUrl, retryAfter: interval };
  }

  async function pollAuthorization() {
    var stored = await sget('xboxAuth');
    var state = stored.xboxAuth;
    if (!state) throw new Error('Xbox: no hay autorización pendiente');
    if (state.kind === 'token') return { ok: true };
    if (Date.now() >= state.expiresAt) throw new Error('Xbox: la autorización expiró, conectá de nuevo');
    if (Date.now() < state.nextPollAt) return { pending: true };
    try {
      var data = await request(TOKEN_URL, new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        client_id: CLIENT_ID,
        device_code: state.deviceCode
      }));
      await sset({
        xboxAuth: {
          kind: 'token',
          accessToken: data.access_token,
          refreshToken: data.refresh_token || '',
          expiresAt: Date.now() + (data.expires_in || 3600) * 1000
        }
      });
      return { ok: true };
    } catch (error) {
      if (error.code === 'authorization_pending' || error.code === 'slow_down') {
        state.nextPollAt = Date.now() + state.interval + (error.code === 'slow_down' ? 5000 : 0);
        await sset({ xboxAuth: state });
        return { pending: true };
      }
      await sset({ xboxAuth: null });
      throw error;
    }
  }

  async function accessToken() {
    var stored = await sget('xboxAuth');
    var state = stored.xboxAuth;
    if (!state || state.kind !== 'token') throw new Error('Xbox: conectá tu cuenta');
    if (state.accessToken && Date.now() < state.expiresAt) return state.accessToken;
    if (!state.refreshToken) throw new Error('Xbox: conectá tu cuenta');
    var data = await request(TOKEN_URL, new URLSearchParams({
      grant_type: 'refresh_token', client_id: CLIENT_ID, refresh_token: state.refreshToken, scope: SCOPE
    }));
    state.accessToken = data.access_token;
    state.refreshToken = data.refresh_token || state.refreshToken;
    state.expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
    await sset({ xboxAuth: state });
    return state.accessToken;
  }

  async function authorize() {
    var token = await accessToken();
    var userData = await request(USER_AUTH_URL, {
      Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + token },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT'
    }, { 'x-xbl-contract-version': '1' });
    var user = claims(userData);
    var xstsData = await request(XSTS_URL, {
      Properties: { SandboxId: 'RETAIL', UserTokens: [user.token] },
      RelyingParty: 'http://mp.microsoft.com/',
      TokenType: 'JWT'
    }, { 'x-xbl-contract-version': '1' });
    var marketplace = claims(xstsData);
    return { xuid: user.xuid || marketplace.xuid, uhs: marketplace.uhs, token: marketplace.token };
  }

  var idsToTitles = async function (ids) {
    var entries = [];
    for (var start = 0; start < ids.length; start += 50) {
      var batch = ids.slice(start, start + 50).join(',');
      var response = await fetch('https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=' +
        batch + '&market=US&languages=en-us', { credentials: 'omit', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Xbox catálogo HTTP ' + response.status);
      var data = await response.json();
      var products = data.Products || [];
      for (var i = 0; i < products.length; i++) {
        var localized = products[i].LocalizedProperties && products[i].LocalizedProperties[0];
        if (localized && localized.ProductTitle) entries.push({ title: localized.ProductTitle, productId: products[i].ProductId });
      }
    }
    return entries;
  };

  async function fetchCollection(onPage) {
    var auth = await authorize();
    var ids = [];
    var continuation = '';
    for (var page = 0; page < 100; page++) {
      var body = {
        maxPageSize: 100,
        excludeDuplicates: false,
        market: 'US',
        // "All" incluye entitlements vencidos/revocados. Solo queremos
        // propiedad vigente para decir "ES TUYO EN XBOX".
        validityType: 'Valid',
        beneficiaries: [{ identityType: 'xuid', identityValue: auth.xuid, localTicketReference: 'Xbox Web' }]
      };
      if (continuation) body.continuationToken = continuation;
      var data = await request(COLLECTIONS_URL, body, {
        Authorization: 'XBL3.0 x=' + auth.uhs + ';' + auth.token,
        'MS-CV': (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())).replace(/-/g, '') + '.0'
      });
      var items = data.items || [];
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.status && item.status !== 'Active') continue;
        if (item.productId && ids.indexOf(item.productId) < 0) ids.push(item.productId);
      }
      if (onPage) await onPage(ids.length);
      continuation = data.continuationToken || '';
      if (!continuation) break;
    }
    return idsToTitles(ids);
  }

  async function disconnect() {
    await sset({ xboxAuth: null });
  }

  root.GameLedgerXbox = { startAuthorization, pollAuthorization, fetchCollection, disconnect };
})(globalThis);
