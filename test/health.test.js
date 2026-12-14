import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('extension/lib/health.js', 'utf8');
const context = {};
vm.runInNewContext(source, context);
const health = context.GameLedgerHealth;

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse('2026-12-14T12:00:00Z');

test('categorize separates auth, network, rate limit and store changes', () => {
  assert.equal(health.categorize(new Error('Steam: iniciá sesión en la web (HTTP 401)')), 'auth');
  assert.equal(health.categorize(new Error('fetch failed')), 'network');
  assert.equal(health.categorize(new Error('Epic library HTTP 429')), 'rate_limit');
  assert.equal(health.categorize(new Error('Game Pass catálogo: formato inesperado')), 'store_changed');
  assert.equal(health.categorize(new Error('algo raro')), 'unknown');
});

test('successful sync records fresh health and clears failures', () => {
  const failed = { lastAttemptAt: NOW - 2 * HOUR, lastSuccessAt: NOW - 26 * HOUR, consecutiveFailures: 2, lastCategory: 'network' };
  const next = health.update(failed, { ok: true }, NOW);
  assert.equal(next.state, 'fresh');
  assert.equal(next.consecutiveFailures, 0);
  assert.equal(next.lastAttemptAt, NOW);
  assert.equal(next.lastSuccessAt, NOW);
  assert.equal(next.lastCategory, null);
});

test('one transient network failure keeps a recent successful library usable', () => {
  const ok = { lastAttemptAt: NOW - HOUR, lastSuccessAt: NOW - HOUR, consecutiveFailures: 0, lastCategory: null };
  const next = health.update(ok, { ok: false, category: 'network' }, NOW);
  assert.equal(next.lastSuccessAt, ok.lastSuccessAt);
  assert.equal(next.consecutiveFailures, 1);
  assert.equal(health.level(next, NOW), 'fresh');
});

test('repeated network failure becomes offline; auth failure needs no repetition', () => {
  let state = { lastAttemptAt: null, lastSuccessAt: null, convergent: false, consecutiveFailures: 0, lastCategory: null };
  state = health.update(state, { ok: false, category: 'network' }, NOW);
  assert.equal(health.level(state, NOW), 'unknown');
  state = health.update(state, { ok: false, category: 'network' }, NOW + 1000);
  assert.equal(health.level(state, NOW + 1000), 'offline');
  const auth = health.update(state, { ok: false, category: 'auth' }, NOW + 2000);
  assert.equal(health.level(auth, NOW + 2000), 'auth_required');
});

test('old success is stale even without new failures', () => {
  const old = { lastAttemptAt: NOW - 3 * 24 * HOUR, lastSuccessAt: NOW - 3 * 24 * HOUR, consecutiveFailures: 0, lastCategory: null };
  assert.equal(health.level(old, NOW), 'stale');
});

test('degraded fallback records a success with an explanatory category', () => {
  const next = health.update(null, { ok: true, category: 'fallback' }, NOW);
  assert.equal(next.state, 'degraded');
  assert.equal(health.level(next, NOW), 'degraded');
});

test('an empty health record is unknown, never connected and never alarming', () => {
  assert.equal(health.level(null, NOW), 'unknown');
  assert.equal(health.level({}, NOW), 'unknown');
});
