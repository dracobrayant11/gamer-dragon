import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const chrome = JSON.parse(fs.readFileSync('extension/manifest.json', 'utf8'));
const firefox = JSON.parse(fs.readFileSync('extension/manifest.firefox.json', 'utf8'));

test('browser manifests keep the published identity and same version', () => {
  assert.equal(chrome.manifest_version, 3);
  assert.equal(firefox.manifest_version, 3);
  assert.equal(chrome.version, firefox.version);
  assert.equal(firefox.browser_specific_settings.gecko.id, 'game-ledger@example.local');
});

test('browser manifests retain equivalent host and content access', () => {
  assert.deepEqual(firefox.host_permissions, chrome.host_permissions);
  assert.deepEqual(firefox.content_scripts, chrome.content_scripts);
  const browserDnr = chrome.permissions.includes('declarativeNetRequestWithHostAccess')
    ? 'declarativeNetRequestWithHostAccess' : 'declarativeNetRequest';
  const otherDnr = browserDnr === 'declarativeNetRequestWithHostAccess'
    ? 'declarativeNetRequest' : 'declarativeNetRequestWithHostAccess';
  assert.deepEqual(
    chrome.permissions.filter((permission) => permission !== browserDnr),
    firefox.permissions.filter((permission) => permission !== otherDnr)
  );
  assert.deepEqual(firefox.optional_host_permissions, chrome.optional_host_permissions);
  for (const manifest of [chrome, firefox]) {
    assert.ok(manifest.optional_host_permissions.includes('https://luna.amazon.com/*'));
    assert.ok(!manifest.host_permissions.includes('https://luna.amazon.com/*'));
  }
});

test('background loading preserves the existing helpers in both browsers', () => {
  assert.equal(chrome.background.service_worker, 'background.js');
  assert.ok(firefox.background.scripts.includes('lib/prime.js'));
  assert.ok(fs.readFileSync('extension/background.js', 'utf8').includes("'lib/prime.js'"));
  assert.equal(firefox.background.scripts.at(-1), 'background.js');
});
