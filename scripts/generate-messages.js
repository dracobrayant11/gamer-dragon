// Genera extension/lib/messages.js desde los catálogos _locales/*/messages.json.
// El archivo generado se commitea: la extensión no tiene paso de build.
// Ejecutar: node scripts/generate-messages.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = path.join(root, 'extension', '_locales');
const extras = {
  language: {
    es: 'Idioma', en: 'Language', fr: 'Langue', de: 'Sprache',
    pt_BR: 'Idioma', pt_PT: 'Idioma', zh_CN: '语言', ja: '言語',
    zh_TW: '語言', ko: '언어'
  },
  browserLanguage: {
    es: 'Según el navegador', en: 'Follow browser', fr: 'Selon le navigateur',
    de: 'Browser folgen', pt_BR: 'Seguir o navegador', pt_PT: 'Seguir o navegador',
    zh_CN: '跟随浏览器', ja: 'ブラウザに従う', zh_TW: '跟隨瀏覽器',
    ko: '브라우저 설정 따르기'
  },
  tabMain: {
    es: 'Inicio', en: 'Home', fr: 'Accueil', de: 'Start',
    pt_BR: 'Início', pt_PT: 'Início', zh_CN: '首页', ja: 'ホーム',
    zh_TW: '首頁', ko: '홈'
  },
  tabSettings: {
    es: 'Configuración', en: 'Settings', fr: 'Paramètres', de: 'Einstellungen',
    pt_BR: 'Configurações', pt_PT: 'Configurações', zh_CN: '设置', ja: '設定',
    zh_TW: '設定', ko: '설정'
  },
  sessionsTitle: {
    es: 'Sesiones', en: 'Sessions', fr: 'Sessions', de: 'Sitzungen',
    pt_BR: 'Sessões', pt_PT: 'Sessões', zh_CN: '账户连接', ja: 'アカウント接続',
    zh_TW: '帳戶連線', ko: '계정 연결'
  },
  preferencesTitle: {
    es: 'Preferencias', en: 'Preferences', fr: 'Préférences', de: 'Einstellungen',
    pt_BR: 'Preferências', pt_PT: 'Preferências', zh_CN: '首选项', ja: '設定',
    zh_TW: '偏好設定', ko: '환경 설정'
  }
};

const locales = fs.readdirSync(localesDir)
  .filter((name) => fs.existsSync(path.join(localesDir, name, 'messages.json')))
  .sort();

const catalogs = {};
for (const locale of locales) {
  const file = path.join(localesDir, locale, 'messages.json');
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [key, values] of Object.entries(extras)) {
    if (!catalog[key] && values[locale]) catalog[key] = { message: values[locale] };
  }
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  catalogs[locale] = catalog;
}

const body = Object.entries(catalogs).map(([locale, catalog]) => {
  const messages = Object.entries(catalog)
    .map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value.message)}`)
    .join(',\n');
  return `  ${JSON.stringify(locale)}: {\n${messages}\n  }`;
}).join(',\n');

const output = [
  '// GENERADO por scripts/generate-messages.js — no editar a mano.',
  '// Diccionario en JS para que el selector de idioma funcione también en content scripts.',
  '(function (root) {',
  '  root.GamerDragonMessages = {',
  body,
  '  };',
  '})(globalThis);',
  ''
].join('\n');

fs.writeFileSync(path.join(root, 'extension', 'lib', 'messages.js'), output, 'utf8');
console.log(`Generado lib/messages.js con ${locales.length} idiomas: ${locales.join(', ')}`);
