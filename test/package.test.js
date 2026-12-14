import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve('.');
const shell = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gamer-dragon-package-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(root, 'extension'), path.join(dir, 'extension'), { recursive: true });
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dir, 'LICENSE'));
  fs.copyFileSync(path.join(root, 'package-extension.ps1'), path.join(dir, 'package-extension.ps1'));
  return dir;
}

function runPackager(dir) {
  return spawnSync(shell, [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', path.join(dir, 'package-extension.ps1')
  ], { cwd: dir, encoding: 'utf8', timeout: 30_000 });
}

function zipEntries(file) {
  const result = spawnSync(shell, [
    '-NoProfile', '-NonInteractive', '-Command',
    '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip=[System.IO.Compression.ZipFile]::OpenRead($env:GD_ZIP); try { $zip.Entries.FullName } finally { $zip.Dispose() }'
  ], { encoding: 'utf8', timeout: 10_000, env: { ...process.env, GD_ZIP: file } });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
}

test('store packages contain LICENSE and the correct browser manifest', { skip: process.platform !== 'win32' && 'PowerShell packaging requires pwsh' }, (t) => {
  const dir = fixture(t);
  const result = runPackager(dir);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'extension/manifest.json'), 'utf8'));
  const chromeEntries = zipEntries(path.join(dir, `releases/gamer-dragon-chrome-v${manifest.version}.zip`));
  const firefoxEntries = zipEntries(path.join(dir, `releases/gamer-dragon-firefox-v${manifest.version}.zip`));

  for (const entries of [chromeEntries, firefoxEntries]) {
    assert.ok(entries.includes('LICENSE'), 'LICENSE must be at the ZIP root');
    assert.ok(entries.includes('manifest.json'));
    assert.ok(!entries.includes('manifest.firefox.json'));
    assert.ok(entries.includes('i18n.js'));
    assert.ok(entries.includes('done.js'));
    for (const locale of ['es', 'en', 'ja', 'zh_CN', 'pt_BR']) {
      assert.ok(entries.includes(`_locales/${locale}/messages.json`), locale);
    }
  }
});

function zipEntry(file, entryName) {
  const result = spawnSync(shell, [
    '-NoProfile', '-NonInteractive', '-Command',
    '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip=[System.IO.Compression.ZipFile]::OpenRead($env:GD_ZIP); try { $entry=$zip.GetEntry($env:GD_ENTRY); $stream=$entry.Open(); $memory=[System.IO.MemoryStream]::new(); try { $stream.CopyTo($memory); [Convert]::ToBase64String($memory.ToArray()) } finally { $memory.Dispose(); $stream.Dispose() } } finally { $zip.Dispose() }'
  ], {
    encoding: 'utf8',
    env: { ...process.env, GD_ZIP: file, GD_ENTRY: entryName }
  });
  assert.equal(result.status, 0, result.stderr);
  return Buffer.from(result.stdout.trim(), 'base64');
}

test('store packages preserve license and manifest bytes', { skip: process.platform !== 'win32' && 'PowerShell packaging requires pwsh' }, (t) => {
  const dir = fixture(t);
  const result = runPackager(dir);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'extension/manifest.json'), 'utf8'));
  const chromeZip = path.join(dir, `releases/gamer-dragon-chrome-v${manifest.version}.zip`);
  const firefoxZip = path.join(dir, `releases/gamer-dragon-firefox-v${manifest.version}.zip`);
  const license = fs.readFileSync(path.join(dir, 'LICENSE'));

  assert.ok(zipEntry(chromeZip, 'LICENSE').equals(license));
  assert.ok(zipEntry(firefoxZip, 'LICENSE').equals(license));
  assert.ok(zipEntry(chromeZip, 'manifest.json').equals(
    fs.readFileSync(path.join(dir, 'extension/manifest.json'))));
  assert.ok(zipEntry(firefoxZip, 'manifest.json').equals(
    fs.readFileSync(path.join(dir, 'extension/manifest.firefox.json'))));
});

test('packaging still rejects credential-like files without producing archives', { skip: process.platform !== 'win32' && 'PowerShell packaging requires pwsh' }, (t) => {
  const dir = fixture(t);
  fs.writeFileSync(path.join(dir, 'extension/session-token.json'), '{}');
  const result = runPackager(dir);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /session-token\.json/);
  assert.equal(fs.existsSync(path.join(dir, 'releases/gamer-dragon-chrome-v0.2.6.zip')), false);
});
