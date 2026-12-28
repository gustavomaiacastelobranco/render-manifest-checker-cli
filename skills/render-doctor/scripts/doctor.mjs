#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../../../src/cli.mjs', import.meta.url));
const hints = new Map([
  ['ASSET_MISSING', 'Check the file name and path relative to the manifest; restore the intended asset if it is missing.'],
  ['ASSET_PATH', 'Use a local path relative to the manifest with forward slashes and no dot segments.'],
  ['ASSET_LINK', 'Point to a regular local file, not a link or junction.'],
  ['ASSET_TYPE', 'Point to a file, not a directory.'],
  ['ASSET_STAT', 'Check permissions and confirm the file can be inspected locally.'],
  ['BOUNDS', 'Compare startFrame + durationFrames to the total; shorten, shift, or extend only as the edit requires.'],
  ['OVERLAP', 'Move the later scene to or after the earlier scene ends, or shorten a scene if that matches the edit.'],
  ['ORDER', 'List scenes in start-frame order without changing their intended positions.'],
  ['DUPLICATE_ID', 'Give the scene its own unique ID.'],
  ['ID', 'Use a non-empty ID for this scene.'],
  ['FRAMES', 'Use whole frame counts in the range stated in the diagnostic.'],
  ['FPS', 'Set a finite, positive frame rate.'],
  ['TYPE', 'Match the field type in the manifest example.'],
  ['MANIFEST_READ', 'Confirm the manifest exists and can be read locally.'],
  ['MANIFEST_JSON', 'Fix JSON syntax before checking the timeline.']
]);
function output(state, exitCode, diagnostics) {
  console.log(JSON.stringify({ state, exitCode, diagnostics }, null, 2));
  process.exitCode = exitCode;
}
function unavailable(code, nextStep) {
  output('not_checked', 2, [{ code, field: '$', nextStep }]);
}
const args = process.argv.slice(2);
if (args.length !== 1 || !args[0].trim() || args[0].startsWith('-')) {
  unavailable('USAGE', 'Pass one manifest path, for example examples/valid.json.');
} else {
  const result = spawnSync(process.execPath, [cli, '--json', resolve(args[0])], {
    encoding: 'utf8', timeout: 8000, maxBuffer: 1024 * 1024
  });
  let report;
  try { report = JSON.parse(result.stdout); } catch { /* Do not forward arbitrary process output. */ }
  if (result.error || ![0, 1, 2].includes(result.status) ||
      report?.ok !== (result.status === 0) || !Array.isArray(report?.diagnostics) ||
      (report.diagnostics.length === 0) !== (result.status === 0) ||
      !report.diagnostics.every(d => d && ['code', 'field', 'message'].every(k => typeof d[k] === 'string'))) {
    unavailable('CHECKER_UNAVAILABLE', 'Confirm that the checker checkout is complete, then retry.');
  } else {
    output(['ready', 'needs_fixes', 'not_checked'][result.status], result.status, report.diagnostics.map(d => ({
      code: d.code, field: d.field, message: d.message,
      nextStep: hints.get(d.code) ?? 'Review this field against the manifest format.'
    })));
  }
}
