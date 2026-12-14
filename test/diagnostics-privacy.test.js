import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadActivity() {
  const context = {};
  vm.runInNewContext(fs.readFileSync('extension/lib/activity.js', 'utf8'), context);
  return context.GameLedgerActivity;
}

test('activity rejects private fields and malformed enum values', () => {
  const Activity = loadActivity();
  let events = [];
  for (let i = 0; i < 67; i++) {
    events = Activity.append(events, {
      code: 'store_error',
      source: 'epic',
      outcome: 'failure',
      category: 'network',
      httpStatus: 503,
      title: 'Example Game',
      message: 'raw-error-marker',
      credential: 'credential-marker',
      continuationUrl: 'https://invalid.example/callback',
      accountId: 'account-marker'
    }, 1700000000000 + i);
  }

  assert.equal(events.length, 40);
  for (const event of events) {
    assert.deepEqual(Object.keys(event).sort(), [
      'at', 'category', 'code', 'httpStatus', 'outcome', 'source'
    ]);
  }

  const serialized = JSON.stringify(events);
  for (const marker of [
    'Example Game', 'raw-error-marker', 'credential-marker',
    'https://invalid.example/callback', 'account-marker'
  ]) {
    assert.equal(serialized.includes(marker), false);
  }

  const malformed = Activity.append([], {
    code: 'store_error',
    source: 'unlisted-source',
    outcome: 'unlisted-outcome',
    category: 'unlisted-category',
    httpStatus: 999
  }, 0);
  assert.equal(malformed[0].source, null);
  assert.equal(malformed[0].outcome, null);
  assert.equal(malformed[0].category, null);
  assert.equal(malformed[0].httpStatus, null);
  assert.equal(Activity.append([], { code: 'raw_error' }, 0).length, 0);
});

test('popup previews before user-confirmed GitHub navigation', async () => {
  class Element {
    constructor() {
      this.listeners = {};
      this.children = [];
      this.style = {};
      this.hidden = false;
      this.value = '';
      this.checked = false;
      this.textContent = '';
    }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    appendChild(child) { this.children.push(child); }
    replaceChildren(...children) { this.children = children; }
  }

  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  get('report-preview').hidden = true;
  get('report-open').hidden = true;

  const messages = [];
  const opened = [];
  const response = { ok: true, preview: '{"app":"gamer-dragon"}', url: 'https://github.com/example/issue' };
  const context = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    document: {
      getElementById: get,
      createElement: () => new Element(),
      createTextNode: (text) => ({ text })
    },
    chrome: {
      runtime: {
        sendMessage(message, callback) {
          messages.push(message);
          if (message.type === 'STATE') {
            callback({
              settings: {}, epic: {}, steam: {}, gog: {}, xbox: {},
              gamepass: {}, health: {}
            });
          } else if (message.type === 'REPORT') {
            callback(response);
          } else {
            callback({});
          }
        },
        getManifest() { return { version: '0.2.6' }; }
      },
      tabs: { create(tab) { opened.push(tab); } }
    }
  };

  vm.createContext(context);
  vm.runInContext(fs.readFileSync('extension/popup.js', 'utf8'), context);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(messages.some((message) => message.type === 'REPORT'), false);
  assert.equal(opened.length, 0);

  await get('report').listeners.click();
  assert.equal(get('report-preview').hidden, false);
  assert.equal(get('report-preview').textContent, response.preview);
  assert.equal(get('report-open').hidden, false);
  assert.equal(opened.length, 0);

  get('report-open').listeners.click();
  assert.equal(opened.length, 1);
  assert.equal(opened[0].url, response.url);
});

test('privacy copies and issue template document scrubbed diagnostics', () => {
  for (const path of ['PRIVACY.md', 'PRIVACY.html', 'privacy-site/index.html']) {
    const text = fs.readFileSync(path, 'utf8').toLowerCase();
    for (const phrase of [
      'máximo 40 eventos',
      'nunca incluye títulos',
      'tokens',
      'identificadores de cuenta',
      'mensajes de error originales',
      'vista previa',
      'no se publica ni se envía nada automáticamente'
    ]) {
      assert.ok(text.includes(phrase), `${path}: ${phrase}`);
    }
  }

  const template = fs.readFileSync('.github/ISSUE_TEMPLATE/bug_report.md', 'utf8').toLowerCase();
  assert.ok(template.includes('vista previa'));
  assert.ok(template.includes('solo códigos fijos y estados'));
  assert.ok(template.includes('nunca incluyas tokens'));
});
