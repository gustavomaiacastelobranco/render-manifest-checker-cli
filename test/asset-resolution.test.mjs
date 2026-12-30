import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const doctor = fileURLToPath(new URL('../skills/render-doctor/scripts/doctor.mjs', import.meta.url));

function fixture(t, assetLists) {
  const root = mkdtempSync(join(tmpdir(), 'render asset resolution '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, 'project');
  const cwd = join(root, 'different cwd');
  mkdirSync(project);
  mkdirSync(cwd);
  const manifest = join(project, 'render plan.json');
  writeFileSync(manifest, '\uFEFF' + JSON.stringify({
    fps: 24,
    durationFrames: assetLists.length,
    scenes: assetLists.map((assets, index) => ({
      id: 'scene-' + index,
      startFrame: index,
      durationFrames: 1,
      assets
    }))
  }));
  return { project, cwd, manifest };
}

function check(script, cwd, manifest) {
  const args = script === cli ? ['--json', manifest] : [manifest];
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd, encoding: 'utf8', timeout: 14_000
  });
  assert.ifError(result.error);
  assert.equal(result.stderr, '');
  return { status: result.status, report: JSON.parse(result.stdout) };
}

test('BOM manifest and Unicode asset resolve relative to the manifest, not cwd', t => {
  const { project, cwd, manifest } = fixture(t, [['frames/ação final.svg']]);
  mkdirSync(join(project, 'frames'));
  const asset = join(project, 'frames', 'ação final.svg');
  writeFileSync(asset, '<svg/>');
  const before = readFileSync(manifest);
  const render = check(cli, cwd, manifest);
  assert.deepEqual(render, { status: 0, report: { ok: true, diagnostics: [] } });
  const advice = check(doctor, cwd, manifest);
  assert.deepEqual(advice, {
    status: 0, report: { state: 'ready', exitCode: 0, diagnostics: [] }
  });
  assert.deepEqual(readFileSync(manifest), before);
  assert.equal(readFileSync(asset, 'utf8'), '<svg/>');
});

test('asset existing only in cwd does not make an invalid manifest pass', t => {
  const { cwd, manifest } = fixture(t, [['frame.svg']]);
  writeFileSync(join(cwd, 'frame.svg'), '<svg/>');
  const { status, report } = check(cli, cwd, manifest);
  assert.equal(status, 1);
  assert.deepEqual(report.diagnostics.map(({ code, field }) => [code, field]),
    [['ASSET_MISSING', 'scenes[0].assets[0]']]);
});

test('shared missing asset reports each reference with a field-specific remedy', t => {
  const { project, cwd, manifest } = fixture(t, [
    ['shared.svg', 'present.svg', 'shared.svg'], ['shared.svg']
  ]);
  writeFileSync(join(project, 'present.svg'), '<svg/>');
  const expected = [
    ['ASSET_MISSING', 'scenes[0].assets[0]'],
    ['ASSET_MISSING', 'scenes[0].assets[2]'],
    ['ASSET_MISSING', 'scenes[1].assets[0]']
  ];
  const render = check(cli, cwd, manifest);
  assert.equal(render.status, 1);
  assert.deepEqual(render.report.diagnostics.map(({ code, field }) => [code, field]), expected);
  const advice = check(doctor, cwd, manifest);
  assert.equal(advice.status, 1);
  assert.equal(advice.report.state, 'needs_fixes');
  assert.deepEqual(advice.report.diagnostics.map(({ code, field }) => [code, field]), expected);
  assert.ok(advice.report.diagnostics.every(issue => issue.nextStep.length > 10));
});
