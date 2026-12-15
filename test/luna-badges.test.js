import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = {};
vm.runInNewContext(fs.readFileSync('extension/lib/normalize.js', 'utf8'), context);
vm.runInNewContext(fs.readFileSync('extension/lib/luna-badges.js', 'utf8'), context);
const Luna = context.GameLedgerLunaBadges;

const library = {
  epicLibrary: [{ title: 'Hollow Knight' }],
  steamLibrary: [{ title: 'Hades' }, { title: 'Risk of Rain 2' }],
  primeLibrary: [{ title: 'Celeste' }],
  gamepassTitles: ['Hollow Knight', 'Outer Wilds'],
  settings: { hasGamePass: true }
};
const map = Luna.collect(library);

test('Luna badges only appear for strictly matching verified titles', () => {
  const entry = Luna.findMatch(map, 'Hollow Knight');
  assert.ok(entry);
  const badges = Luna.badgesFor(entry);
  assert.equal(JSON.stringify(badges), JSON.stringify([
    { kind: 'owned', source: 'Epic' },
    { kind: 'gamepass' }
  ]));
  assert.equal(Luna.findMatch(map, 'Hollow Knight: Silksong'), null);
  assert.equal(Luna.findMatch(map, ''), null);
});

test('Game Pass is access, never an owned badge', () => {
  const entry = Luna.findMatch(map, 'Outer Wilds');
  assert.equal(JSON.stringify(Luna.badgesFor(entry)), JSON.stringify([{ kind: 'gamepass' }]));
});

test('platform suffixes and accents do not break a match', () => {
  assert.ok(Luna.findMatch(map, 'Hollow Knight PC'));
  assert.ok(Luna.findMatch(map, 'Céleste'));
});

test('both manifests declare the Luna content script and its helpers', () => {
  for (const file of ['extension/manifest.json', 'extension/manifest.firefox.json']) {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    const script = manifest.content_scripts.find((entry) => entry.js.includes('content.js'));
    assert.ok(script.matches.includes('https://luna.amazon.com/claims/*'), file);
    assert.ok(script.js.includes('lib/normalize.js'), file);
    assert.ok(script.js.indexOf('lib/normalize.js') < script.js.indexOf('lib/luna-badges.js'), file);
    assert.ok(script.js.indexOf('lib/luna-badges.js') < script.js.indexOf('content.js'), file);
  }
});
