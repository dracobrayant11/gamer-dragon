import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = { fetch: async () => { throw new Error('fetch no debería llamarse en estas pruebas'); } };
vm.runInNewContext(fs.readFileSync('extension/lib/gamepass.js', 'utf8'), context);
const { selectedPlatforms } = context.GameLedgerGamePass;
const json = (value) => JSON.stringify(value);

test('Game Pass consulta sólo el catálogo de PC por defecto', () => {
  assert.equal(json(selectedPlatforms(undefined)), json(['pc']));
  assert.equal(json(selectedPlatforms('')), json(['pc']));
  assert.equal(json(selectedPlatforms('pc')), json(['pc']));
});

test('EA Play se elige explícitamente y nunca reemplaza a PC', () => {
  assert.equal(json(selectedPlatforms('eaPlay')), json(['eaPlay']));
  assert.equal(json(selectedPlatforms('everything')), json(['pc', 'eaPlay']));
});

test('el catálogo de consola quedó fuera del alcance actual', () => {
  assert.equal(json(selectedPlatforms('console')), json(['pc']));
  assert.equal(json(selectedPlatforms(['pc', 'console'])), json(['pc']));
  assert.ok(!selectedPlatforms('all').includes('console'));
  assert.ok(!selectedPlatforms('everything').includes('console'));
});

test('el popup ya no ofrece opciones de consola', () => {
  const html = fs.readFileSync('extension/popup.html', 'utf8');
  assert.doesNotMatch(html, /value="console"/);
  assert.doesNotMatch(html, /value="all"/);
  assert.doesNotMatch(html, /PC\+consola/);
  assert.match(html, /value="eaPlay"/);
});
