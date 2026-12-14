import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('extension/lib/activity.js', 'utf8');
const context = {};
vm.runInNewContext(source, context);
const activity = context.GameLedgerActivity;

test('append keeps only whitelisted fields and bounded event codes', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');
  const events = activity.append([], {
    code: 'store_error', source: 'steam', outcome: 'failure', category: 'auth',
    httpStatus: 401, title: 'Hades', token: 'secret', message: 'continuationUrl=https://evil'
  }, now);
  assert.deepEqual({ ...events[0] }, {
    at: new Date(now).toISOString(), code: 'store_error', source: 'steam',
    outcome: 'failure', category: 'auth', httpStatus: 401
  });
  assert.equal(activity.append([], { code: 'raw_error', message: 'secret' }, now).length, 0);
});

test('append is a bounded ring and never grows past the limit', () => {
  let events = [];
  for (let i = 0; i < 100; i++) {
    events = activity.append(events, { code: 'sync_completed', outcome: 'success' }, 1000 + i);
  }
  assert.equal(events.length, activity.MAX_EVENTS);
  assert.equal(events[0].at, new Date(1000 + 100 - activity.MAX_EVENTS).toISOString());
});

test('report contains fixed metadata, counts and only scrubbed events', () => {
  const events = [activity.append([], { code: 'store_error', source: 'epic', category: 'network', message: 'token=abc' }, 1000)[0]];
  const report = activity.report(events, { version: '0.2.6', generatedAt: 2000 });
  assert.equal(report.app, 'gamer-dragon');
  assert.equal(report.version, '0.2.6');
  assert.equal(report.generatedAt, new Date(2000).toISOString());
  assert.equal(report.eventCount, 1);
  assert.equal(JSON.stringify(report).includes('token'), false);
  assert.equal(JSON.stringify(report).includes('abc'), false);
  assert.deepEqual(report.recentEvents, events);
});

test('report truncates old events and produces a bounded issue URL', () => {
  let events = [];
  for (let i = 0; i < 60; i++) {
    events = activity.append(events, { code: 'store_error', source: 'gog', category: 'network' }, 1000 + i);
  }
  const report = activity.report(events, { version: '0.2.6', generatedAt: 2000 }, 10);
  assert.equal(report.recentEvents.length, 10);
  const url = activity.issueUrl(report, 'dracobrayant11/gamer-dragon');
  assert.ok(url.startsWith('https://github.com/dracobrayant11/gamer-dragon/issues/new'));
  assert.ok(url.includes('template=bug_report.md'));
  assert.ok(url.includes(encodeURIComponent('gamer-dragon')));
  assert.ok(url.length < 8000);
});

test('report never inherits arbitrary metadata keys', () => {
  const report = activity.report([], { version: '0.2.6', generatedAt: 0, token: 'abc', email: 'a@b.c' });
  assert.equal(JSON.stringify(report).includes('token'), false);
  assert.equal(JSON.stringify(report).includes('email'), false);
});
