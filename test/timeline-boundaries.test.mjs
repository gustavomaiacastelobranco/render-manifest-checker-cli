import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const scene = (id, startFrame, durationFrames) => ({ id, startFrame, durationFrames, assets: [] });

function check(t, durationFrames, scenes) {
  const temp = mkdtempSync(join(tmpdir(), 'render-timeline-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const file = join(temp, 'manifest.json');
  writeFileSync(file, JSON.stringify({ fps: 24, durationFrames, scenes }));
  const result = spawnSync(process.execPath, [cli, '--json', file], { encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.stderr, '');
  return { status: result.status, report: JSON.parse(result.stdout) };
}

test('timeline may leave a gap and a scene may end exactly at the exclusive boundary', t => {
  const r = check(t, 12, [scene('opening', 0, 3), scene('ending', 8, 4)]);
  assert.deepEqual(r, { status: 0, report: { ok: true, diagnostics: [] } });
});

test('rejects a scene that exceeds the exclusive end by one frame', t => {
  const { status, report } = check(t, 12, [scene('tail', 8, 5)]);
  assert.equal(status, 1);
  assert.equal(report.ok, false);
  assert.deepEqual(report.diagnostics.map(({ code, field }) => [code, field]), [['BOUNDS', 'scenes[0]']]);
});

test('detects an overlap against an earlier long scene, not just the previous scene', t => {
  const { status, report } = check(t, 12, [
    scene('long', 0, 10), scene('nested', 2, 1), scene('later', 4, 1)
  ]);
  assert.equal(status, 1);
  assert.deepEqual(report.diagnostics.map(({ code, field }) => [code, field]), [
    ['OVERLAP', 'scenes[1]'], ['OVERLAP', 'scenes[2]']
  ]);
});

test('rejects a scene end that exceeds safe integer precision', t => {
  const max = Number.MAX_SAFE_INTEGER;
  const { status, report } = check(t, max, [scene('tail', max - 1, 2)]);
  assert.equal(status, 1);
  assert.deepEqual(report.diagnostics.map(({ code, field }) => [code, field]), [['BOUNDS', 'scenes[0]']]);
});
