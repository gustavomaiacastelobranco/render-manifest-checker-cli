import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const example = name => fileURLToPath(new URL('../examples/' + name, import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const codes = result => JSON.parse(result.stdout).diagnostics.map(x => x.code);
const sandbox = t => {
  const temp = mkdtempSync(join(tmpdir(), 'render-manifest-test-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return temp;
};

test('accepts a valid example and emits clean JSON', () => {
  assert.deepEqual(run('--json', example('valid.json')).stderr, '');
  const r = run('--json', example('valid.json'));
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { ok: true, diagnostics: [] });
});

test('reports multiple actionable issues in one pass', () => {
  const r = run('--json', example('invalid.json'));
  assert.equal(r.status, 1);
  assert.deepEqual(codes(r), ['ASSET_MISSING', 'BOUNDS', 'OVERLAP']);
});

test('distinguishes malformed JSON from an invalid manifest', t => {
  const path = join(sandbox(t), 'bad.json');
  writeFileSync(path, '{');
  const r = run('--json', path);
  assert.equal(r.status, 2);
  assert.deepEqual(codes(r), ['MANIFEST_JSON']);
});

test('rejects unsafe path syntax and directories', t => {
  const root = sandbox(t);
  const path = join(root, 'manifest.json');
  writeFileSync(path, JSON.stringify({
    fps: 24, durationFrames: 1,
    scenes: [{ id: 'a', startFrame: 0, durationFrames: 1,
      assets: ['../outside', '/absolute', 'https://example.test/a', 'C:\\absolute', 'assets'] }]
  }));
  mkdirSync(join(root, 'assets'));
  const r = run('--json', path);
  assert.equal(r.status, 1);
  assert.deepEqual(codes(r), ['ASSET_PATH', 'ASSET_PATH', 'ASSET_PATH', 'ASSET_PATH', 'ASSET_TYPE']);
});

test('rejects a symbolic-linked asset', { skip: process.platform === 'win32' }, t => {
  const root = sandbox(t);
  const path = join(root, 'manifest.json');
  symlinkSync(example('fixtures/frame.svg'), join(root, 'frame.svg'));
  writeFileSync(path, JSON.stringify({
    fps: 24, durationFrames: 1,
    scenes: [{ id: 'a', startFrame: 0, durationFrames: 1, assets: ['frame.svg'] }]
  }));
  const r = run('--json', path);
  assert.equal(r.status, 1);
  assert.deepEqual(codes(r), ['ASSET_LINK']);
});

test('checks duplicates, chronology, and noninteger frame counts', t => {
  const path = join(sandbox(t), 'manifest.json');
  writeFileSync(path, JSON.stringify({
    fps: 29.97, durationFrames: 24,
    scenes: [
      { id: 'repeat', startFrame: 10, durationFrames: 2, assets: [] },
      { id: 'repeat', startFrame: 5, durationFrames: 2, assets: [] },
      { id: 'tail', startFrame: 12, durationFrames: 2.5, assets: [] }
    ]
  }));
  const r = run('--json', path);
  assert.equal(r.status, 1);
  assert.deepEqual(codes(r), ['DUPLICATE_ID', 'ORDER', 'FRAMES']);
});

test('prints help and reports unreadable files', t => {
  assert.equal(run('--help').status, 0);
  assert.match(run('--help').stdout, /^Usage:/);
  const r = run('--json', join(sandbox(t), 'missing.json'));
  assert.equal(r.status, 2);
  assert.deepEqual(codes(r), ['MANIFEST_READ']);
});
