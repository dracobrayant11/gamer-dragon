import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadHealth() {
  const context = {};
  vm.runInNewContext(fs.readFileSync('extension/lib/health.js', 'utf8'), context);
  return context.GameLedgerHealth;
}

function loadActivity() {
  const context = {};
  vm.runInNewContext(fs.readFileSync('extension/lib/activity.js', 'utf8'), context);
  return context.GameLedgerActivity;
}

function loadPermissions(granted = true) {
  const context = {
    chrome: { permissions: { contains: async () => granted, request: async () => granted } }
  };
  vm.runInNewContext(fs.readFileSync('extension/lib/permissions.js', 'utf8'), context);
  return context.GameLedgerPermissions;
}

function loadPrime(fetchLookup) {
  const context = { chrome: { declarativeNetRequest: { updateSessionRules: async () => {} } } };
  vm.runInNewContext(fs.readFileSync('extension/lib/prime.js', 'utf8'), context);
  return { ...context.GameLedgerPrime, fetchLookup };
}

function loadBackground(seed, adapters, healthModule, permissionsModule) {
  const store = { ...seed };
  const listeners = [];
  const chrome = {
    storage: {
      local: {
        get(keys, callback) {
          if (keys == null) callback({ ...store });
          else {
            const wanted = Array.isArray(keys) ? keys : [keys];
            callback(Object.fromEntries(wanted.filter((key) => key in store).map((key) => [key, store[key]])));
          }
        },
        set(values, callback) { Object.assign(store, values); if (callback) callback(); }
      }
    },
    runtime: {
      onMessage: { addListener(listener) { listeners.push(listener); } },
      onInstalled: { addListener() {} },
      getURL(path) { return path; },
      getManifest() { return { version: '0.2.6' }; }
    },
    tabs: { update() {} }
  };
  const context = {
    chrome,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    GameLedgerNormalize: { matches: (a, b) => a === b, norm: (a) => a, canonical: (a) => a, similarity: () => 0 },
    GameLedgerHealth: healthModule,
    GameLedgerActivity: loadActivity(),
    GameLedgerPermissions: permissionsModule || loadPermissions(true),
    GameLedgerPrime: adapters.prime || { fetchLookup: async () => ({ entries: [] }) },
    GameLedgerEpic: adapters.epic,
    GameLedgerSteam: adapters.steam,
    GameLedgerGog: adapters.gog,
    GameLedgerGamePass: adapters.gamepass,
    GameLedgerXbox: adapters.xbox
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('extension/background.js', 'utf8'), context);
  assert.equal(listeners.length, 1);
  const send = (message) => new Promise((resolve) => listeners[0](message, {}, resolve));
  return { store, send };
}

const networkError = () => { throw new Error('fetch failed'); };
const failingAdapters = () => ({
  epic: {},
  steam: { fetchSessionLibrary: networkError },
  gog: { fetchSessionLibrary: networkError },
  gamepass: { fetchTitles: networkError },
  xbox: {}
});

test('repeated failed syncs preserve the last verified library and mark health offline', async () => {
  const Health = loadHealth();
  const old = Date.now() - 2 * 60 * 60 * 1000;
  const seed = {
    steamLibrary: [{ title: 'Hades' }],
    steamSyncedAt: new Date(old).toISOString(),
    health: { steam: Health.update(null, { ok: true }, old) }
  };
  const { store, send } = loadBackground(seed, failingAdapters(), Health);

  const first = await send({ type: 'SYNC' });
  assert.equal(first.ok, true);
  assert.equal(store.lastSync, undefined);
  assert.deepEqual(store.steamLibrary, seed.steamLibrary);
  assert.equal(Health.level(store.health.steam, Date.now()), 'fresh');

  await send({ type: 'SYNC' });
  assert.equal(Health.level(store.health.steam, Date.now()), 'offline');
  assert.deepEqual(store.steamLibrary, seed.steamLibrary);
  assert.equal(store.lastSync, undefined);

  const state = await send({ type: 'STATE' });
  assert.equal(state.health.steam, 'offline');
  assert.equal(state.steam.count, 1);
});

test('partial sync advances lastSync and records auth failure without discarding successes', async () => {
  const Health = loadHealth();
  const adapters = {
    epic: {
      refresh: async () => ({ refreshToken: 'rotated' }),
      // Sin biblioteca (p. ej. API caída): el historial es el respaldo.
      fetchLibrary: () => { throw new Error('Epic biblioteca no disponible'); },
      fetchOrderHistoryTitles: async () => [{ title: 'Hades', acquisitionDate: '2026-01-01' }]
    },
    steam: { fetchSessionLibrary: async () => [] },
    gog: { fetchSessionLibrary: () => { throw new Error('GOG: iniciá sesión en la web (HTTP 401)'); } },
    gamepass: { fetchTitles: async () => [] },
    xbox: {}
  };
  const { store, send } = loadBackground({ epicSession: { refreshToken: 'original' } }, adapters, Health);
  const response = await send({ type: 'SYNC' });

  assert.equal(response.ok, true);
  assert.equal(store.lastSync != null, true);
  assert.equal(store.epicLibrary.length, 1);
  assert.equal(store.epicSession.refreshToken, 'rotated');
  assert.equal(store.health.epic.state, 'degraded');
  assert.equal(Health.level(store.health.gog, Date.now()), 'auth_required');
  assert.deepEqual(response.warnings.filter((warning) => warning.startsWith('GOG:')).length, 1);
});

test('manifest wiring loads the health helper in both browsers', () => {
  const chrome = JSON.parse(fs.readFileSync('extension/manifest.json', 'utf8'));
  const firefox = JSON.parse(fs.readFileSync('extension/manifest.firefox.json', 'utf8'));
  assert.ok(firefox.background.scripts.includes('lib/health.js'));
  assert.ok(firefox.background.scripts.includes('lib/activity.js'));
  assert.ok(firefox.background.scripts.includes('lib/permissions.js'));
  assert.ok(fs.readFileSync('extension/popup.html', 'utf8').includes('<script src="lib/permissions.js"></script>'));
  assert.equal(firefox.background.scripts.at(-1), 'background.js');
  assert.equal(chrome.background.service_worker, 'background.js');
  assert.ok(fs.readFileSync('extension/background.js', 'utf8').includes("'lib/health.js'"));
});

test('Epic library is the source of truth and order history only complements it', async () => {
  const Health = loadHealth();
  let ordersFail = false;
  const adapters = {
    epic: {
      refresh: async () => ({ refreshToken: 'rotated' }),
      fetchOrderHistoryTitles: async () => {
        if (ordersFail) throw new Error('fetch failed');
        return [{ title: 'Hades' }];
      },
      fetchLibrary: async () => [{ title: 'Hades', kind: 'base' }],
      resolveTitles: async () => {}
    },
    steam: { fetchSessionLibrary: networkError },
    gog: { fetchSessionLibrary: networkError },
    gamepass: { fetchTitles: networkError },
    xbox: {}
  };
  const { store, send } = loadBackground(
    { epicSession: { refreshToken: 'original' } }, adapters, Health
  );

  await send({ type: 'SYNC' });
  const first = { ...store.health.epic };
  // Biblioteca y historial dicen lo mismo: un solo título, sin duplicados.
  // Sin categoría = éxito limpio (null), no degradación.
  assert.equal(first.lastCategory, null);
  assert.equal(store.epicLibrary.length, 1);

  await new Promise((resolve) => setTimeout(resolve, 5));
  ordersFail = true;
  const second = await send({ type: 'SYNC' });
  assert.equal(second.counts.epic, 1);
  assert.ok(store.health.epic.lastAttemptAt > first.lastAttemptAt);
  assert.ok(store.health.epic.lastSuccessAt > first.lastSuccessAt);
});

test('claimed Epic games count even when the purchase history is empty', async () => {
  const Health = loadHealth();
  const adapters = {
    epic: {
      refresh: async () => ({ refreshToken: 'rotated' }),
      // El caso real: juegos gratis/claims, cero compras en la cuenta.
      fetchOrderHistoryTitles: async () => [],
      fetchLibrary: async () => [{ title: 'BioShock', kind: 'base' }],
      resolveTitles: async () => {}
    },
    steam: { fetchSessionLibrary: async () => [] },
    gog: { fetchSessionLibrary: async () => [] },
    gamepass: { fetchTitles: async () => [] },
    xbox: {}
  };
  const { store, send } = loadBackground(
    { epicSession: { refreshToken: 'original' } }, adapters, Health
  );

  const response = await send({ type: 'SYNC' });
  assert.equal(response.ok, true);
  assert.equal(store.epicLibrary.length, 1);
  assert.equal(store.epicLibrary[0].title, 'BioShock');
  // La biblioteca respondió: no hay degradación por historial vacío.
  assert.equal(store.health.epic.state, 'fresh');
  assert.equal(Health.level(store.health.epic, Date.now()), 'fresh');
});

test('order history complements the library with titles the catalog cannot resolve', async () => {
  const Health = loadHealth();
  const adapters = {
    epic: {
      refresh: async () => ({ refreshToken: 'rotated' }),
      // El historial aporta nombres legibles que la biblioteca no pudo resolver.
      fetchOrderHistoryTitles: async () => [{ title: 'BioShock Infinite' }],
      // GUIDs crudos: resolveTitles no los convierte (catálogo caído).
      fetchLibrary: async () => [{ title: '9d24e7a9c1b84f0e9f1c2d3e4f5a6b7c' }],
      resolveTitles: async () => {}
    },
    steam: { fetchSessionLibrary: async () => [] },
    gog: { fetchSessionLibrary: async () => [] },
    gamepass: { fetchTitles: async () => [] },
    xbox: {}
  };
  const { store, send } = loadBackground(
    { epicSession: { refreshToken: 'original' } }, adapters, Health
  );

  const response = await send({ type: 'SYNC' });
  assert.equal(response.ok, true);
  const titles = store.epicLibrary.map((entry) => entry.title);
  assert.equal(titles.includes('BioShock Infinite'), true);
  assert.equal(titles.includes('9d24e7a9c1b84f0e9f1c2d3e4f5a6b7c'), true);
  assert.equal(store.epicLibrary.length, 2);
});

test('report is previewed from scrubbed activity and opens a bounded GitHub issue', async () => {
  const Health = loadHealth();
  const Activity = loadActivity();
  const seeded = Activity.append([], {
    code: 'store_error', source: 'epic', message: 'token=super-secret', title: 'Hades'
  }, 1000);
  const { store, send } = loadBackground(
    { activity: seeded, steamLibrary: [{ title: 'Hades' }] }, failingAdapters(), Health
  );

  await send({ type: 'SYNC' });
  const report = await send({ type: 'REPORT' });
  assert.equal(report.ok, true);
  assert.equal(report.preview.includes('super-secret'), false);
  assert.equal(report.preview.includes('Hades'), false);
  assert.equal(report.url.startsWith('https://github.com/dracobrayant11/gamer-dragon/issues/new'), true);
  assert.equal(JSON.stringify(store.activity).includes('token'), false);

  const codes = store.activity.map((entry) => entry.code);
  assert.ok(codes.includes('sync_started'));
  assert.ok(codes.includes('sync_failed'));
  assert.ok(codes.includes('store_error'));
});

test('missing optional permission marks health permission_required without calling adapters', async () => {
  const Health = loadHealth();
  let blockedCalled = false;
  const adapters = {
    epic: {
      refresh: () => { blockedCalled = true; throw new Error('should not run'); },
      fetchOrderHistoryTitles: () => { blockedCalled = true; throw new Error('should not run'); }
    },
    steam: { fetchSessionLibrary: async () => [] },
    gog: { fetchSessionLibrary: async () => [] },
    gamepass: { fetchTitles: () => { blockedCalled = true; throw new Error('should not run'); } },
    xbox: {}
  };
  const { store, send } = loadBackground(
    { epicSession: { refreshToken: 'original' }, settings: { hasGamePass: true } },
    adapters, Health, loadPermissions(false)
  );

  const response = await send({ type: 'SYNC' });
  assert.equal(response.ok, true);
  assert.equal(blockedCalled, false);
  assert.equal(Health.level(store.health.epic, Date.now()), 'permission_required');
  assert.equal(Health.level(store.health.gamepass, Date.now()), 'permission_required');
  const state = await send({ type: 'STATE' });
  assert.equal(state.health.epic, 'permission_required');
});

test('Prime sync stores only direct Amazon entitlements and badges them as owned', async () => {
  const Health = loadHealth();
  const lookup = {
    signedIn: true, prime: true, entries: [
      { title: 'Amazon Owned', claimed: true, direct: true },
      { title: 'External Claim', claimed: true, direct: false }
    ]
  };
  const adapters = {
    prime: loadPrime(async () => lookup),
    steam: { fetchSessionLibrary: async () => [] },
    gog: { fetchSessionLibrary: async () => [] },
    gamepass: { fetchTitles: async () => [] }
  };
  const { store, send } = loadBackground(
    { settings: { primeEnabled: true } }, adapters, Health
  );

  const response = await send({ type: 'SYNC' });
  assert.equal(response.ok, true);
  assert.deepEqual([...store.primeLibrary].map((entry) => entry.title), ['Amazon Owned']);
  assert.equal(store.primeExternalClaims, 1);
  assert.equal(store.primeUnknown, 0);
  assert.equal(Health.level(store.health.prime, Date.now()), 'fresh');

  const lookupResult = await send({ type: 'LOOKUP', title: 'Amazon Owned' });
  assert.equal(lookupResult.badges.some((badge) => badge.kind === 'owned' && badge.source === 'Amazon Luna'), true);
  const external = await send({ type: 'LOOKUP', title: 'External Claim' });
  assert.equal(external.badges.length, 0);
});

test('cross-store lookup reuses synced Steam IDs and caches the resolved title', async () => {
  const seenIds = [];
  const steam = {
    fetchSessionLibrary: async () => ['2124490'],
    ownsByTitle: async (title, ids) => {
      seenIds.push(ids);
      return ids && ids.indexOf('2124490') >= 0 ? 'Silent Hill 2' : null;
    },
    isOwned: async () => false
  };
  const { store, send } = loadBackground(
    { steamOwnedIds: ['2124490'] },
    { epic: {}, steam, gog: {}, gamepass: {}, xbox: {} },
    loadHealth()
  );

  const result = await send({ type: 'LOOKUP', title: 'Silent Hill 2', alternateTitle: 'silent hill 2' });
  assert.equal(result.badges.some((badge) => badge.kind === 'owned' && badge.source === 'Steam'), true);
  assert.equal(seenIds.length > 0 && seenIds[0].indexOf('2124490') >= 0, true);
  assert.equal(store.steamLibrary.some((entry) => entry.title === 'Silent Hill 2'), true);
});

test('pressing sync hydrates newly purchased Steam titles into the game list', async () => {
  const steam = {
    fetchSessionLibrary: async () => ['111', '222'],
    titleForAppId: async (id) => (id === '222' ? 'Silent Hill 2' : null)
  };
  const { store, send } = loadBackground(
    {
      steamOwnedIds: ['111'],
      steamLibrary: [{ title: 'Hades', appId: '111' }],
      settings: {}
    },
    { epic: {}, steam, gog: {}, gamepass: {}, xbox: {} },
    loadHealth()
  );

  const result = await send({ type: 'SYNC' });
  assert.equal(result.ok, true);
  assert.equal(store.steamLibrary.some((entry) => entry.title === 'Silent Hill 2'), true);
  assert.equal(store.steamLibrary.length, 2);
});

test('typing a title resolves Steam ownership with one store search', async () => {
  let calls = 0;
  const steam = {
    ownsByTitle: async (term, ids) => {
      calls++;
      return term === 'Silent Hill 2' && ids.indexOf('2124490') >= 0 ? 'Silent Hill 2' : null;
    }
  };
  const { send } = loadBackground(
    { steamOwnedIds: ['2124490'], settings: {} },
    { epic: {}, steam, gog: {}, gamepass: {}, xbox: {} },
    loadHealth()
  );

  const result = await send({ type: 'WEB_SUGGEST', query: 'Silent Hill 2' });
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'Silent Hill 2');
  assert.equal(calls, 1);
  assert.equal((await send({ type: 'WEB_SUGGEST', query: 'otro juego' })).length, 0);
});

test('stale data triggers an automatic throttled sync on store pages', async () => {
  const steam = { fetchSessionLibrary: async () => ['111'] };
  const { store, send } = loadBackground(
    { lastSync: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), settings: {} },
    { epic: {}, steam, gog: {}, gamepass: {}, xbox: {} },
    loadHealth()
  );

  const first = await send({ type: 'SYNC_IF_STALE' });
  assert.equal(first.synced, true);
  const second = await send({ type: 'SYNC_IF_STALE' });
  assert.equal(second.synced, false);
  assert.ok(store.autoSyncAttemptAt);
});
