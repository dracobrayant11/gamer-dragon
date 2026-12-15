// Genera extension/flags.css con banderas SVG embebidas (data URI).
// Las banderas emoji no se renderizan en Windows: muestran códigos como "ES".
// Ejecutar: node scripts/generate-flags.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 16">${body}</svg>`;
const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

const flags = {
  es: svg(rect(0, 0, 24, 4, '#aa151b') + rect(0, 4, 24, 8, '#f1bf00') + rect(0, 12, 24, 4, '#aa151b')),
  en: svg(rect(0, 0, 24, 16, '#012169') +
    '<path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="4"/>' +
    '<path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" stroke-width="2"/>' +
    '<path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="6"/>' +
    '<path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="3.5"/>'),
  fr: svg(rect(0, 0, 8, 16, '#002395') + rect(8, 0, 8, 16, '#fff') + rect(16, 0, 8, 16, '#ed2939')),
  de: svg(rect(0, 0, 24, 5.34, '#000') + rect(0, 5.34, 24, 5.33, '#dd0000') + rect(0, 10.67, 24, 5.33, '#ffce00')),
  pt_BR: svg(rect(0, 0, 24, 16, '#009c3b') +
    '<path d="M12 2.2L21.5 8 12 13.8 2.5 8Z" fill="#ffdf00"/>' +
    '<circle cx="12" cy="8" r="3.1" fill="#002776"/>'),
  pt_PT: svg(rect(0, 0, 9.6, 16, '#006600') + rect(9.6, 0, 14.4, 16, '#ff0000') +
    '<circle cx="9.6" cy="8" r="2.6" fill="#ffdf00" stroke="#cc0000" stroke-width=".6"/>'),
  zh_CN: svg(rect(0, 0, 24, 16, '#de2910') +
    '<path d="M5 2.7l.9 2.8h2.9l-2.3 1.7.9 2.8L5 8.3 2.6 10l.9-2.8L1.2 5.5h2.9Z" fill="#ffde00"/>' +
    '<circle cx="9.5" cy="1.9" r=".7" fill="#ffde00"/><circle cx="11.4" cy="3.6" r=".7" fill="#ffde00"/>' +
    '<circle cx="11.4" cy="6" r=".7" fill="#ffde00"/><circle cx="9.5" cy="7.7" r=".7" fill="#ffde00"/>'),
  zh_TW: svg(rect(0, 0, 24, 16, '#fe0000') + rect(0, 0, 12, 8, '#000095') +
    '<circle cx="6" cy="4" r="2.7" fill="#fff"/>'),
  ja: svg(rect(0, 0, 24, 16, '#fff') + '<circle cx="12" cy="8" r="4.8" fill="#bc002d"/>'),
  ko: svg(rect(0, 0, 24, 16, '#fff') +
    '<circle cx="12" cy="8" r="4" fill="#cd2e3a"/>' +
    '<path d="M12 4a4 4 0 0 1 0 8Z" fill="#0047a0"/>' +
    '<path d="M3.5 2.5l3 3M20.5 2.5l-3 3M3.5 13.5l3-3M20.5 13.5l-3-3" stroke="#000" stroke-width="1.7"/>')
};

const lines = [
  '/* GENERADO por scripts/generate-flags.js — banderas SVG pequeñas, sin emoji. */',
  '.flag{display:inline-block;width:13px;height:9px;flex:none;border-radius:1px;',
  '  background-size:cover;background-position:center;box-shadow:0 0 0 1px rgba(255,255,255,.18)}'
];
for (const [locale, markup] of Object.entries(flags)) {
  const uri = encodeURIComponent(markup).replace(/'/g, '%27');
  lines.push(`.flag-${locale}{background-image:url("data:image/svg+xml,${uri}")}`);
}
lines.push('');

fs.writeFileSync(path.join(root, 'extension', 'flags.css'), lines.join('\n'), 'utf8');
console.log(`Generado flags.css con ${Object.keys(flags).length} banderas`);
