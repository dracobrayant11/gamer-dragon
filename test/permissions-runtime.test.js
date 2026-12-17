import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('extension/lib/permissions.js', 'utf8');
const loadPerms = (grant) => {
  const ctx = { chrome: { permissions: { contains: async () => grant, request: async () => grant } } };
  vm.runInNewContext(src, ctx);
  return ctx.GameLedgerPermissions;
};

test('permission API absent fails closed', async () => {
  const ctx = {};
  vm.runInNewContext(src, ctx);
  assert.equal(await ctx.GameLedgerPermissions.contains('steam'), false);
  assert.equal(await ctx.GameLedgerPermissions.request('steam'), false);
});

function loadBackground(perms, owned) {
  const listeners = [];
  let calls = 0;
  const chrome = {
    storage: { local: { get: (k, cb) => cb({}), set: (v, cb) => { if (cb) cb(); } } },
    runtime: {
      onMessage: { addListener: (l) => listeners.push(l) },
      onInstalled: { addListener() {} },
      getURL: (p) => p,
      getManifest: () => ({ version: '0.2.6' })
    },
    tabs: { update() {} }
  };
  const ctx = {
    chrome,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    GameLedgerNormalize: { matches: (a, b) => a === b, norm: String, canonical: String, similarity: () => 0 },
    GameLedgerHealth: { level: () => 'fresh', update: () => ({}), categorize: () => 'unknown' },
    GameLedgerActivity: { append: (a) => a },
    GameLedgerPermissions: perms,
    GameLedgerEpic: {},
    GameLedgerGog: {},
    GameLedgerGamePass: {},
    GameLedgerXbox: {},
    GameLedgerSteam: {
      fetchSessionLibrary: async () => [],
      isOwned: async () => { calls++; return owned; },
      ownsByTitle: async () => null
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('extension/background.js', 'utf8'), ctx);
  return { send: (m) => new Promise((r) => listeners[0](m, {}, r)), calls: () => calls };
}

test('Steam AppID yields no owned badge without Steam permission', async () => {
  const denied = loadBackground(loadPerms(false), true);
  const a = await denied.send({ type: 'LOOKUP', title: 'Hades', appId: '111' });
  assert.equal(a.badges.length, 0);
  assert.equal(denied.calls(), 0);

  const granted = loadBackground(loadPerms(true), true);
  const b = await granted.send({ type: 'LOOKUP', title: 'Hades', appId: '111' });
  assert.equal(b.badges.some((x) => x.kind === 'owned' && x.source === 'Steam'), true);
  assert.equal(granted.calls(), 1);
});

test('popup exposes a Prime control that requests permission from a click', () => {
  const html = fs.readFileSync('extension/popup.html', 'utf8');
  const p = fs.readFileSync('extension/popup.js', 'utf8');
  assert.ok(html.includes('id="prime-connect"'));
  // Anclar al registro del listener: refresh() también menciona 'prime-connect'
  // como destino pasivo del botón "Conectar" y no es el handler de gestures.
  const handler = p.indexOf("getElementById('prime-connect')");
  assert.ok(handler >= 0);
  const request = p.indexOf("Permissions.request('prime')", handler);
  assert.ok(request > handler && request - handler < 300);
  assert.ok(p.slice(handler, handler + 400).includes("primeEnabled: true"));
});

test('privacy copies and listing describe read-only Prime without claiming', () => {
  for (const path of ['PRIVACY.md', 'PRIVACY.html', 'privacy-site/index.html', 'README.md', 'STORE_LISTING.md']) {
    const text = fs.readFileSync(path, 'utf8').toLowerCase();
    assert.ok(text.includes('prime gaming') || text.includes('amazon luna'), path);
    assert.ok(/no reclama|not claim|reclama cero/.test(text), path);
  }
});

test('popup permission requests only inside user-gesture handlers', () => {
  const p = fs.readFileSync('extension/popup.js', 'utf8');
  const s = p.indexOf('async function ensureSyncPermissions');
  const endMatch = p.slice(s).match(/\r?\n}\r?\n/);
  const e = s + endMatch.index + endMatch[0].length;
  const event = (i) => {
    const before = p.slice(0, i);
    const last = before.lastIndexOf('addEventListener(');
    assert.ok(last >= 0);
    return before.slice(last).match(/addEventListener\(\s*'([^']+)'/)[1];
  };
  const sites = [...p.matchAll(/Permissions\.request\(/g)]
    .map((m) => m.index)
    .filter((i) => !(i > s && i < e));
  assert.ok(sites.length > 0);
  for (const i of sites) assert.ok(['click', 'change'].includes(event(i)));
  for (const i of [...p.matchAll(/ensureSyncPermissions\(/g)]
    .map((m) => m.index)
    .filter((i) => i > e)) {
    assert.equal(event(i), 'click');
  }
});
