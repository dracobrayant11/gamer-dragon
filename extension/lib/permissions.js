(function (root) {
  // Optional API hosts. Hosts needed for content injection stay required in
  // both manifests and are intentionally absent here.
  var STORES = {
    epic: [
      'https://account-public-service-prod03.ol.epicgames.com/*',
      'https://accounts.epicgames.com/*',
      'https://library-service.live.use1a.on.epicgames.com/*',
      'https://catalog-public-service-prod06.ol.epicgames.com/*'
    ],
    steam: ['https://api.steampowered.com/*'],
    gog: ['https://auth.gog.com/*', 'https://api.gog.com/*'],
    gamepass: [
      'https://catalog.gamepass.com/*',
      'https://displaycatalog.mp.microsoft.com/*'
    ],
    xbox: [
      'https://login.live.com/*',
      'https://user.auth.xboxlive.com/*',
      'https://xsts.auth.xboxlive.com/*',
      'https://collections.mp.microsoft.com/*'
    ],
    prime: ['https://luna.amazon.com/*']
  };

  function originsFor(store) {
    return (STORES[store] || []).slice();
  }

  function allOrigins() {
    return Object.keys(STORES).reduce(function (out, store) {
      return out.concat(STORES[store]);
    }, []);
  }

  function isOptionalOrigin(origin) {
    return allOrigins().indexOf(origin) >= 0;
  }

  function missingFor(granted, store) {
    var have = Array.isArray(granted) ? granted : [];
    return originsFor(store).filter(function (origin) { return have.indexOf(origin) < 0; });
  }

  function hasAll(granted, store) {
    return originsFor(store).length > 0 && missingFor(granted, store).length === 0;
  }

  async function contains(store) {
    try {
      if (root.chrome && root.chrome.permissions && root.chrome.permissions.contains) {
        return await root.chrome.permissions.contains({ origins: originsFor(store) }) === true;
      }
    } catch (error) { return false; }
    return false;
  }

  async function request(store) {
    try {
      if (root.chrome && root.chrome.permissions && root.chrome.permissions.request) {
        return await root.chrome.permissions.request({ origins: originsFor(store) }) === true;
      }
    } catch (error) { return false; }
    return false;
  }

  root.GameLedgerPermissions = {
    STORES: STORES, originsFor: originsFor, allOrigins: allOrigins,
    isOptionalOrigin: isOptionalOrigin, missingFor: missingFor,
    hasAll: hasAll, contains: contains, request: request
  };
})(globalThis);
