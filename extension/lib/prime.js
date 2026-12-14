(function (root) {
  // Read-only Luna/Prime Gaming adapter. Claim state is tri-state: null means
  // Amazon did not report per-user eligibility, never "not claimed".
  var CLAIMS_URL = 'https://luna.amazon.com/claims/home';
  var GRAPHQL_URL = 'https://luna.amazon.com/graphql';
  var ORIGIN = 'https://luna.amazon.com';
  var QUERY = 'query PrimeFreeGames($pageSize: Int) {' +
    ' currentUser { isSignedIn isAmazonPrime }' +
    ' games: items(collectionType: FREE_GAMES, pageSize: $pageSize) {' +
    ' items { id isDirectEntitlement assets { title }' +
    ' offers { id offerSelfConnection { eligibility { offerState isClaimed canClaim } } } } } }';

  function extractCsrf(html) {
    var text = String(html || '');
    var match = text.match(/name=["']csrf-key["'][^>]*value=["']([^"']+)["']/i) ||
      text.match(/value=["']([^"']+)["'][^>]*name=["']csrf-key["']/i);
    return match ? match[1] : null;
  }

  function claimOf(item) {
    var offers = item && Array.isArray(item.offers) ? item.offers : [];
    var sawFalse = false;
    for (var i = 0; i < offers.length; i++) {
      var connection = offers[i] && offers[i].offerSelfConnection;
      var eligibility = connection && connection.eligibility;
      if (!eligibility || typeof eligibility.isClaimed !== 'boolean') continue;
      if (eligibility.isClaimed) return true;
      sawFalse = true;
    }
    return sawFalse ? false : null;
  }

  function parseLookup(payload) {
    if (!payload || (Array.isArray(payload.errors) && payload.errors.length)) {
      return { signedIn: false, prime: false, entries: [] };
    }
    var data = payload && payload.data ? payload.data : {};
    var user = data.currentUser || {};
    var games = data.games || {};
    var items = Array.isArray(games.items) ? games.items : [];
    var entries = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      entries.push({
        title: item.assets && item.assets.title ? String(item.assets.title) : '',
        claimed: claimOf(item),
        direct: item.isDirectEntitlement === true
      });
    }
    return {
      signedIn: user.isSignedIn === true,
      prime: user.isAmazonPrime === true,
      entries: entries
    };
  }

  function ownedTitles(lookup) {
    var entries = lookup && Array.isArray(lookup.entries) ? lookup.entries : [];
    return entries.filter(function (entry) {
      return entry.claimed === true && entry.direct === true && entry.title;
    }).map(function (entry) { return entry.title; });
  }

  function externalClaimCount(lookup) {
    var entries = lookup && Array.isArray(lookup.entries) ? lookup.entries : [];
    return entries.filter(function (entry) { return entry.claimed === true && entry.direct !== true; }).length;
  }

  function unknownCount(lookup) {
    var entries = lookup && Array.isArray(lookup.entries) ? lookup.entries : [];
    return entries.filter(function (entry) { return entry.claimed === null; }).length;
  }

  async function ensureOriginRule() {
    var dnr = root.chrome && root.chrome.declarativeNetRequest;
    if (!dnr || !dnr.updateSessionRules) {
      throw new Error('declarativeNetRequest unavailable: no se puede fijar el Origin de Luna');
    }
    await dnr.updateSessionRules({
      removeRuleIds: [1],
      addRules: [{
        id: 1,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{ header: 'Origin', operation: 'set', value: ORIGIN }]
        },
        condition: {
          urlFilters: [{ urlFilter: GRAPHQL_URL + '*' }],
          resourceTypes: ['xmlhttprequest']
        }
      }]
    });
  }

  async function fetchLookup(fetchImpl) {
    var fetcher = fetchImpl || (root.fetch ? root.fetch.bind(root) : null);
    if (!fetcher) throw new Error('fetch unavailable');
    var page = await fetcher(CLAIMS_URL, { credentials: 'include' });
    var csrf = extractCsrf(await page.text());
    if (!csrf) throw new Error('Prime: no se pudo leer csrf de Luna');
    await ensureOriginRule();
    var response = await fetcher(GRAPHQL_URL, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        'csrf-token': csrf,
        'client-id': 'CarboniteApp',
        'prime-gaming-language': 'es'
      },
      body: JSON.stringify({ operationName: 'PrimeFreeGames', variables: { pageSize: 999 }, query: QUERY })
    });
    if (!response.ok) throw new Error('Prime GraphQL HTTP ' + response.status);
    return parseLookup(await response.json());
  }

  root.GameLedgerPrime = {
    CLAIMS_URL: CLAIMS_URL, GRAPHQL_URL: GRAPHQL_URL, ORIGIN: ORIGIN, QUERY: QUERY,
    extractCsrf: extractCsrf, parseLookup: parseLookup, ownedTitles: ownedTitles,
    externalClaimCount: externalClaimCount, unknownCount: unknownCount,
    ensureOriginRule: ensureOriginRule, fetchLookup: fetchLookup
  };
})(globalThis);
