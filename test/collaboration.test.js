import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('collaboration documents exist and state the project boundaries', () => {
  const contributing = fs.readFileSync('CONTRIBUTING.md', 'utf8');
  const conduct = fs.readFileSync('CODE_OF_CONDUCT.md', 'utf8');
  const prTemplate = fs.readFileSync('.github/PULL_REQUEST_TEMPLATE.md', 'utf8');
  const bugTemplate = fs.readFileSync('.github/ISSUE_TEMPLATE/bug_report.md', 'utf8');
  const readme = fs.readFileSync('README.md', 'utf8');

  for (const text of [contributing, conduct, prTemplate, bugTemplate]) {
    assert.ok(text.length > 200);
    assert.match(text, /token|credencial/i);
  }
  assert.match(contributing, /zh_CN|japonés|chino/);
  assert.match(contributing, /no build|sin build/i);
  assert.match(contributing, /no.*claim|not claim|reclamos automáticos/i);
  assert.match(prTemplate, /npm test/);
  assert.match(readme, /CONTRIBUTING\.md/);
  assert.match(readme, /CODE_OF_CONDUCT\.md/);
});
