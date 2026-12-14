import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const locales = ['es', 'en', 'ja', 'zh_CN', 'pt_BR'];
const catalogs = Object.fromEntries(locales.map((locale) => [
  locale,
  JSON.parse(fs.readFileSync(`extension/_locales/${locale}/messages.json`, 'utf8'))
]));

test('all locale catalogs have the same non-empty keys', () => {
  const expected = Object.keys(catalogs.es).sort();
  assert.ok(expected.length >= 50);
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
    'healthAuth', 'healthError', 'healthUnknown', 'healthPermission']) {
    assert.ok(known.has(key));
  }
});

test('manifests declare the default locale and load the i18n helper', () => {
  for (const file of ['extension/manifest.json', 'extension/manifest.firefox.json']) {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(manifest.default_locale, 'es');
    assert.equal(manifest.name, '__MSG_extensionName__');
    assert.equal(manifest.description, '__MSG_extensionDescription__');
    assert.equal(manifest.action.default_title, '__MSG_actionTitle__');
    for (const script of manifest.content_scripts) {
      assert.ok(script.js.includes('i18n.js'), file);
    }
  }
  assert.ok(fs.readFileSync('extension/popup.html', 'utf8').includes('<script src="i18n.js"></script>'));
  assert.ok(fs.readFileSync('extension/done.html', 'utf8').includes('<script src="done.js"></script>'));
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
