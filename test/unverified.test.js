import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadHealth() {
  const context = {};
  vm.runInNewContext(fs.readFileSync('extension/lib/health.js', 'utf8'), context);
  return context.GameLedgerHealth;
}

function loadBackground(seed, health) {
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
      getManifest() { return { version: '0.2.9' }; }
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
    GameLedgerNormalize: {
      matches: (a, b) => a === b,
      norm: (a) => a,
      canonical: (a) => a,
      similarity: () => 0
    },
    GameLedgerHealth: health,
    GameLedgerActivity: {},
    GameLedgerPermissions: { contains: async () => true, request: async () => true },
    GameLedgerPrime: {},
    GameLedgerEpic: {},
    GameLedgerSteam: {},
    GameLedgerGog: {},
    GameLedgerGamePass: {},
    GameLedgerXbox: {}
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('extension/background.js', 'utf8'), context);
  assert.equal(listeners.length, 1);
  const send = (message) => new Promise((resolve) => listeners[0](message, {}, resolve));
  return { store, send };
}

const allStores = ['Epic', 'Steam', 'GOG', 'Xbox', 'Amazon Luna'];

test('a fresh install reports every store as unverified in STATE and MISSING', async () => {
  const { send } = loadBackground({}, loadHealth());

  const state = await send({ type: 'STATE' });
  assert.deepEqual([...state.missing], allStores);

  const missing = await send({ type: 'MISSING' });
  assert.deepEqual([...missing.missing], [...state.missing]);
});

test('connected stores leave the missing list and keep their per-row state', async () => {
  const seed = {
    epicSession: { refreshToken: 'r' },
    steamLibrary: [{ title: 'Hades' }],
    gogLibrary: [{ title: 'Witcher' }],
    xboxAuth: { kind: 'token', value: 'x' },
    settings: { primeEnabled: true }
  };
  const { send } = loadBackground(seed, loadHealth());

  const state = await send({ type: 'STATE' });
  assert.deepEqual([...state.missing], []);
  assert.equal(state.epic.connected, true);
  assert.equal(state.steam.connected, true);
  assert.equal(state.gog.connected, true);
  assert.equal(state.xbox.connected, true);
  assert.equal(state.prime.enabled, true);
});

test('a revoked permission or expired auth keeps the store unverified despite data', async () => {
  const Health = loadHealth();
  const now = Date.now();
  const seed = {
    epicSession: { refreshToken: 'r' },
    steamLibrary: [{ title: 'Hades' }],
    gogLibrary: [{ title: 'Witcher' }],
    xboxAuth: { kind: 'token', value: 'x' },
    settings: { primeEnabled: true },
    health: {
      epic: Health.update(null, { ok: false, category: 'permission' }, now),
      steam: Health.update(null, { ok: false, error: new Error('401 unauthorized') }, now)
    }
  };
  const { send } = loadBackground(seed, Health);

  const state = await send({ type: 'STATE' });
  assert.deepEqual([...state.missing], ['Epic', 'Steam']);
  // La fila sigue mostrando los datos que hay; el detalle de salud avisa el bloqueo.
  assert.equal(state.epic.connected, true);
  assert.equal(state.health.epic, 'permission_required');
  assert.equal(state.health.steam, 'auth_required');
});

test('LOOKUP reports missing stores without freezing the list in the badge cache', async () => {
  const seed = { steamLibrary: [{ title: 'Hades' }], settings: {} };
  const { store, send } = loadBackground(seed, loadHealth());

  const first = await send({ type: 'LOOKUP', title: 'Hades' });
  assert.deepEqual([...first.missing], ['Epic', 'GOG', 'Xbox', 'Amazon Luna']);
  assert.equal(first.badges.some((badge) => badge.source === 'Steam'), true);

  // Conectar Epic entre consultas: el cache de 60 s guarda sólo los carteles.
  store.epicSession = { refreshToken: 'r' };
  const second = await send({ type: 'LOOKUP', title: 'Hades' });
  assert.deepEqual([...second.missing], ['GOG', 'Xbox', 'Amazon Luna']);
  assert.deepEqual([...second.badges], [...first.badges]);
});

test('popup and content surface the unverified stores with dedicated styles', () => {
  const popup = fs.readFileSync('extension/popup.js', 'utf8');
  assert.ok(popup.includes('state.missing'));
  assert.ok(popup.includes("t('connectSummary'"));
  assert.ok(popup.includes("t('connectMissing'"));
  assert.ok(popup.includes("t('connect'"));
  assert.ok(popup.includes('goToConnect'));
  assert.ok(popup.includes('selectTab'));

  const content = fs.readFileSync('extension/content.js', 'utf8');
  assert.ok(content.includes("t('unverifiedStores'"));
  assert.ok(content.includes("type: 'MISSING'"));
  assert.ok(content.includes('gl-missing'));

  const popupCss = fs.readFileSync('extension/popup.css', 'utf8');
  assert.ok(popupCss.includes('.summary'));
  assert.ok(popupCss.includes('.status-row'));
  assert.ok(popupCss.includes('button.mini'));

  const contentCss = fs.readFileSync('extension/content.css', 'utf8');
  assert.ok(contentCss.includes('.gl-missing'));
  assert.ok(contentCss.includes('#gamer-dragon-missing'));
});
