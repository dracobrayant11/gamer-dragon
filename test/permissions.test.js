import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('extension/lib/permissions.js', 'utf8');
const context = {};
vm.runInNewContext(source, context);
const permissions = context.GameLedgerPermissions;

test('each store maps only to its API origins', () => {
  assert.deepEqual([...permissions.originsFor('epic')], [
    'https://account-public-service-prod03.ol.epicgames.com/*',
    'https://accounts.epicgames.com/*',
    'https://library-service.live.use1a.on.epicgames.com/*',
    'https://catalog-public-service-prod06.ol.epicgames.com/*'
  ]);
  assert.ok(permissions.originsFor('steam').includes('https://api.steampowered.com/*'));
  assert.ok(permissions.originsFor('gamepass').includes('https://catalog.gamepass.com/*'));
  assert.deepEqual([...permissions.originsFor('prime')], ['https://luna.amazon.com/*']);
  assert.deepEqual([...permissions.originsFor('unknown')], []);
});

test('content-injection origins remain required, not optional', () => {
  for (const origin of [
    'https://www.epicgames.com/*',
    'https://store.steampowered.com/*',
    'https://embed.gog.com/*'
  ]) {
    assert.equal(permissions.isOptionalOrigin(origin), false, origin);
  }
  assert.equal(permissions.isOptionalOrigin('https://api.steampowered.com/*'), true);
});

test('hasAll and missingFor are strict about every origin', () => {
  const granted = ['https://api.steampowered.com/*'];
  assert.equal(permissions.hasAll(granted, 'steam'), true);
  assert.equal(permissions.hasAll(granted, 'epic'), false);
  assert.deepEqual(permissions.missingFor(granted, 'epic'), permissions.originsFor('epic'));
});

test('manifests move only API hosts to optional permissions', () => {
  const expected = [...permissions.allOrigins()].sort();
  for (const file of ['extension/manifest.json', 'extension/manifest.firefox.json']) {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual([...manifest.optional_host_permissions].sort(), expected, file);
    assert.ok(manifest.permissions.includes('permissions'), file);
    for (const origin of manifest.host_permissions) {
      assert.equal(permissions.isOptionalOrigin(origin), false, `${file}: ${origin}`);
    }
  }
});

test('request and contains use the browser permission API', async () => {
  const calls = [];
  const contextWithApi = {
    chrome: {
      permissions: {
        request: async (value) => { calls.push(['request', value]); return true; },
        contains: async (value) => { calls.push(['contains', value]); return false; }
      }
    }
  };
  vm.runInNewContext(source, contextWithApi);
  const api = contextWithApi.GameLedgerPermissions;
  assert.equal(await api.request('gog'), true);
  assert.equal(await api.contains('gog'), false);
  assert.deepEqual(calls.map(([kind, value]) => [kind, { origins: [...value.origins] }]), [
    ['request', { origins: [...api.originsFor('gog')] }],
    ['contains', { origins: [...api.originsFor('gog')] }]
  ]);
});
