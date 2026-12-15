import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const source = fs.readFileSync(path.resolve('extension/lib/normalize.js'), 'utf8');
const context = {};
vm.runInNewContext(source, context);
const normalize = context.GameLedgerNormalize;

test('canonical matching preserves ownership across accents and editions', () => {
  assert.equal(normalize.matches('Café Ultimate Edition', 'Cafe'), true);
  assert.equal(normalize.matches('Hades: Definitive Edition', 'Hades'), true);
  assert.equal(normalize.matches('Game 2024 Windows', 'Game'), true);
});

test('localized remaster and edition suffixes do not block a match', () => {
  assert.equal(normalize.matches("Marvel's Spider-Man Remasterizado", "Marvel's Spider-Man Remastered"), true);
  assert.equal(normalize.matches('Hollow Knight PC', 'Hollow Knight'), true);
  assert.equal(normalize.matches('Spider-Man Remasterizada', 'Spider-Man'), true);
  assert.equal(normalize.matches('Hades Edición Definitiva', 'Hades'), true);
  assert.equal(normalize.matches("Marvel's Spider-Man Remastered", 'marvels spider man remastered'), true);
  assert.equal(normalize.matches('The Last of Us', 'Last of Us'), true);
  assert.equal(normalize.matches('Hades II', 'Hades 2'), true);
  assert.equal(normalize.matches('Resident Evil 4 Remasterizado', 'Resident Evil 4'), true);
  assert.equal(normalize.matches('Hades II', 'Hades'), false);
  assert.equal(normalize.matches('Modern Warfare III', 'Modern Warfare II'), false);
});

test('canonical matching never infers ownership from a sequel or similar title', () => {
  assert.equal(normalize.matches('Hades II', 'Hades'), false);
  assert.equal(normalize.matches('Modern Warfare III', 'Modern Warfare II'), false);
  assert.equal(normalize.matches('Assassin\'s Creed Odyssey', 'Assassin\'s Creed Origins'), false);
  assert.equal(normalize.matches('', ''), false);
  assert.equal(normalize.matches(null, null), false);
  assert.equal(normalize.matches('Game 2', 'Game'), false);
});

test('similarity remains diagnostic and does not change strict matches', () => {
  assert.ok(normalize.similarity('Hades II', 'Hades') > 0);
  assert.equal(normalize.matches('Hades II', 'Hades'), false);
});
