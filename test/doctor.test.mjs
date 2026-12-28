import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const skillUrl = new URL('../skills/render-doctor/', import.meta.url);
const script = fileURLToPath(new URL('scripts/doctor.mjs', skillUrl));
const example = name => fileURLToPath(new URL('../examples/' + name, import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 14_000 });

test('skill metadata identifies its matching directory and references', () => {
  const bundle = readFileSync(new URL('SKILL.md', skillUrl), 'utf8');
  assert.match(bundle, /^---\r?\nname: render-doctor\r?\ndescription: \S/);
  assert.match(bundle, /\(references\/diagnostics.md\)/);
  assert.match(readFileSync(new URL('references/diagnostics.md', skillUrl), 'utf8'), /needs_fixes/);
});

test('passing demo is ready but does not claim to render', () => {
  const r = run(example('valid.json'));
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { state: 'ready', exitCode: 0, diagnostics: [] });
});

test('broken demo provides fixes without modifying the manifest', () => {
  const path = example('invalid.json');
  const before = readFileSync(path);
  const r = run(path);
  assert.equal(r.status, 1);
  const report = JSON.parse(r.stdout);
  assert.equal(report.state, 'needs_fixes');
  assert.deepEqual(report.diagnostics.map(d => [d.code, d.field]), [
    ['ASSET_MISSING', 'scenes[0].assets[0]'], ['BOUNDS', 'scenes[1]'], ['OVERLAP', 'scenes[1]']
  ]);
  assert.ok(report.diagnostics.every(d => d.nextStep.length > 10));
  assert.deepEqual(readFileSync(path), before);
});

test('a malformed file with spaces in its path is not a failed render', t => {
  const temp = mkdtempSync(join(tmpdir(), 'render doctor '));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const path = join(temp, 'broken manifest.json');
  writeFileSync(path, '{');
  const r = run(path);
  assert.equal(r.status, 2);
  assert.equal(r.stderr, '');
  const report = JSON.parse(r.stdout);
  assert.equal(report.state, 'not_checked');
  assert.equal(report.diagnostics[0].code, 'MANIFEST_JSON');
  assert.equal(r.stdout.includes(temp), false);
});

test('missing CLI arguments are not a pass', () => {
  const r = run();
  assert.equal(r.status, 2);
  assert.equal(JSON.parse(r.stdout).diagnostics[0].code, 'USAGE');
});
