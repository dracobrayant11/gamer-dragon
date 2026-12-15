import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const locales = ['es', 'en', 'fr', 'de', 'pt_BR', 'pt_PT', 'zh_CN', 'zh_TW', 'ja', 'ko'];
const catalogs = Object.fromEntries(locales.map((locale) => [
  locale,
  JSON.parse(fs.readFileSync(`extension/_locales/${locale}/messages.json`, 'utf8'))
]));

test('all locale catalogs have the same non-empty keys', () => {
  const expected = Object.keys(catalogs.es).sort();
  assert.ok(expected.length >= 60);
  for (const locale of locales) {
    assert.deepEqual(Object.keys(catalogs[locale]).sort(), expected, locale);
    for (const key of expected) {
      assert.equal(typeof catalogs[locale][key].message, 'string', `${locale}:${key}`);
      assert.ok(catalogs[locale][key].message.trim().length > 0, `${locale}:${key}`);
    }
  }
});

test('placeholder tokens match across locales', () => {
  const tokens = (text) => (text.match(/\$\d+/g) || []).sort();
  for (const key of Object.keys(catalogs.es)) {
    const expected = tokens(catalogs.es[key].message);
    for (const locale of locales) {
      assert.deepEqual(tokens(catalogs[locale][key].message), expected, `${locale}:${key}`);
    }
  }
});

test('badge keys keep the ownership and Game Pass distinction in every locale', () => {
  for (const locale of locales) {
    assert.notEqual(catalogs[locale].badgeOwned.message, catalogs[locale].badgeGamePass.message);
    assert.ok(catalogs[locale].finePrint.message.length > 10);
  }
});

test('markup and scripts only reference existing message keys', () => {
  const known = new Set(Object.keys(catalogs.es));
  for (const path of ['extension/popup.html', 'extension/done.html']) {
    const html = fs.readFileSync(path, 'utf8');
    for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria)?="([^"]+)"/g)) {
      assert.ok(known.has(match[1]), `${path}: ${match[1]}`);
    }
  }
  for (const path of [
    'extension/popup.js', 'extension/content.js', 'extension/auth-capture.js',
    'extension/gog-capture.js', 'extension/done.js'
  ]) {
    const js = fs.readFileSync(path, 'utf8');
    for (const match of js.matchAll(/\bt\('([a-zA-Z]+)'/g)) {
      assert.ok(known.has(match[1]), `${path}: ${match[1]}`);
    }
  }
  for (const key of ['healthFresh', 'healthStale', 'healthDegraded', 'healthOffline',
    'healthAuth', 'healthError', 'healthUnknown', 'healthPermission',
    'tabMain', 'tabSettings', 'language', 'browserLanguage', 'sessionsTitle', 'preferencesTitle']) {
    assert.ok(known.has(key), key);
  }
});

test('manifests declare the default locale and load both i18n scripts', () => {
  for (const file of ['extension/manifest.json', 'extension/manifest.firefox.json']) {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(manifest.default_locale, 'es');
    assert.equal(manifest.name, '__MSG_extensionName__');
    assert.equal(manifest.description, '__MSG_extensionDescription__');
    assert.equal(manifest.action.default_title, '__MSG_actionTitle__');
    for (const script of manifest.content_scripts) {
      assert.ok(script.js.includes('i18n.js'), file);
      assert.ok(script.js.indexOf('lib/messages.js') < script.js.indexOf('i18n.js'), file);
    }
  }
  const popup = fs.readFileSync('extension/popup.html', 'utf8');
  assert.ok(popup.includes('<script src="lib/messages.js"></script>'));
  assert.ok(popup.indexOf('lib/messages.js') < popup.indexOf('i18n.js'));
  assert.ok(fs.readFileSync('extension/done.html', 'utf8').includes('lib/messages.js'));
});

test('popup has two tabs and a visible flag per language', () => {
  const html = fs.readFileSync('extension/popup.html', 'utf8');
  assert.match(html, /id="tab-main"[^>]*data-tab="main"[^>]*data-i18n="tabMain"/);
  assert.match(html, /id="tab-settings"[^>]*data-tab="settings"[^>]*data-i18n="tabSettings"/);
  assert.match(html, /id="panel-settings"[^>]*hidden/);
  for (const store of ['Epic', 'Steam', 'GOG', 'Xbox', 'Amazon Luna']) {
    assert.match(html, new RegExp(`class="session-row">\\s*<span class="store">${store}</span>`));
  }
  for (const id of ['connect', 'epic-account', 'open-steam', 'gog-connect', 'xbox-connect', 'xbox-disconnect', 'prime-connect']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /id="locale-menu"/);
  assert.match(html, /id="locale-toggle"/);
  assert.ok(html.includes('<link rel="stylesheet" href="flags.css">'));
  assert.equal((html.match(/donate-qr\.png/g) || []).length, 2);
  assert.ok(html.includes('id="donate-settings"'));
  assert.ok(html.includes('<span class="globe">🌐</span>'));
  for (const value of locales.concat([''])) {
    assert.ok(html.includes(`data-locale="${value}"`), value);
  }
  for (const locale of locales) {
    assert.ok(html.includes(`class="flag flag-${locale}"`), locale);
  }
  const css = fs.readFileSync('extension/flags.css', 'utf8');
  for (const locale of locales) {
    assert.match(css, new RegExp(`\\.flag-${locale}\\{background-image:url\\("data:image/svg\\+xml,`));
  }
});

test('Amazon Luna is the single user-facing name for the Luna source', () => {
  for (const locale of locales) {
    assert.match(catalogs[locale].primeConnect.message, /Amazon Luna/, locale);
    assert.match(catalogs[locale].primeHint.message, /Amazon Luna/, locale);
  }
  const background = fs.readFileSync('extension/background.js', 'utf8');
  assert.ok(background.includes("label: 'Amazon Luna'"));
  assert.doesNotMatch(background, /label: 'Amazon'/);
  const popup = fs.readFileSync('extension/popup.js', 'utf8');
  assert.ok(popup.includes("addStatusLine('Amazon Luna'"));
  assert.doesNotMatch(popup, /addStatusLine\('Amazon'/);
});

test('embedded dictionaries match the locale catalogs exactly', () => {
  const context = {};
  vm.runInNewContext(fs.readFileSync('extension/lib/messages.js', 'utf8'), context);
  const embedded = context.GamerDragonMessages;
  assert.deepEqual(Object.keys(embedded).sort(), locales.slice().sort());
  for (const locale of locales) {
    assert.deepEqual(Object.keys(embedded[locale]).sort(), Object.keys(catalogs[locale]).sort(), locale);
    for (const key of Object.keys(catalogs[locale])) {
      assert.equal(embedded[locale][key], catalogs[locale][key].message, `${locale}:${key}`);
    }
  }
});

test('i18n helper uses browser messages and falls back safely', () => {
  const context = {
    chrome: { i18n: { getMessage: (key, subs) => key === 'badgeOwned' ? `OWNED ON ${subs[0]}` : '' } }
  };
  vm.runInNewContext(fs.readFileSync('extension/i18n.js', 'utf8'), context);
  assert.equal(context.GamerDragonI18n.t('badgeOwned', 'fallback', ['Epic']), 'OWNED ON Epic');
  assert.equal(context.GamerDragonI18n.t('missing', 'fallback'), 'fallback');
  assert.equal(context.GamerDragonI18n.t('missing'), 'missing');
});

test('language selection overrides the browser locale and persists', async () => {
  const stored = {};
  const context = {
    Promise,
    chrome: {
      i18n: {
        getUILanguage: () => 'en-US',
        getMessage: (key, subs) => key === 'badgeOwned' ? `OWNED ON ${subs[0]}` : ''
      },
      storage: {
        local: {
          get: (keys, callback) => callback({ uiLocale: stored.uiLocale || '' }),
          set: (values) => Object.assign(stored, values)
        }
      }
    }
  };
  vm.runInNewContext(fs.readFileSync('extension/lib/messages.js', 'utf8'), context);
  vm.runInNewContext(fs.readFileSync('extension/i18n.js', 'utf8'), context);
  const i18n = context.GamerDragonI18n;

  assert.equal(i18n.locale(), 'en');
  await i18n.init();
  assert.equal(i18n.t('badgeOwned', 'fallback', ['Epic']), 'OWNED ON Epic');

  assert.equal(i18n.setLocale('ko-KR'), 'ko');
  assert.equal(stored.uiLocale, 'ko');
  assert.equal(i18n.selectedLocale(), 'ko');
  assert.equal(i18n.t('badgeOwned', 'fallback', ['EPIC']), 'EPIC에서 보유 중');

  i18n.setLocale('');
  assert.equal(i18n.locale(), 'en');
  assert.equal(i18n.t('badgeOwned', 'fallback', ['Epic']), 'OWNED ON Epic');
});
