#!/usr/bin/env node
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const usage = 'Usage: node src/cli.mjs [--json] <manifest.json>';
const args = process.argv.slice(2);
const json = args[0] === '--json';
if (json) args.shift();
if (!json && args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else if (args.length !== 1 || args[0].startsWith('-')) {
  if (json) console.log(JSON.stringify({ ok: false, diagnostics: [{ code: 'USAGE', field: '$', message: usage }] }));
  else console.error(usage);
  process.exitCode = 2;
} else {
  const diagnostics = [];
  const add = (code, field, message) => diagnostics.push({ code, field, message });
  const path = resolve(args[0]);
  let manifest;
  let root;
  let input;
  try {
    input = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
    root = realpathSync(dirname(path));
  } catch {
    add('MANIFEST_READ', '$', 'Cannot read the manifest file.');
    process.exitCode = 2;
  }
  if (process.exitCode !== 2) {
    try {
      manifest = JSON.parse(input);
    } catch {
      add('MANIFEST_JSON', '$', 'Invalid JSON. Check commas, quotes and brackets.');
      process.exitCode = 2;
    }
  }
  if (process.exitCode !== 2) {
    validate(manifest, root, add);
    process.exitCode = diagnostics.length ? 1 : 0;
  }
  if (json) console.log(JSON.stringify({ ok: diagnostics.length === 0, diagnostics }, null, 2));
  else if (!diagnostics.length) console.log('Render manifest OK.');
  else for (const { code, field, message } of diagnostics) console.error(code + ' ' + field + ': ' + message);
}

function validate(manifest, root, add) {
  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const isFrames = (x, min) => Number.isSafeInteger(x) && x >= min;
  if (!isObject(manifest)) return add('TYPE', '$', 'Expected a JSON object.');
  if (typeof manifest.fps !== 'number' || !Number.isFinite(manifest.fps) || manifest.fps <= 0) {
    add('FPS', 'fps', 'Expected a finite number greater than zero.');
  }
  const durationOK = isFrames(manifest.durationFrames, 1);
  if (!durationOK) add('FRAMES', 'durationFrames', 'Expected a positive safe integer.');
  if (!Array.isArray(manifest.scenes) || manifest.scenes.length === 0) {
    return add('TYPE', 'scenes', 'Expected a non-empty array.');
  }
  const ids = new Set();
  let endOfEarlier = 0;
  let earlier = null;
  let previousStart = 0;
  const assetCache = new Map();
  manifest.scenes.forEach((scene, i) => {
    const field = 'scenes[' + i + ']';
    if (!isObject(scene)) return add('TYPE', field, 'Expected a scene object.');
    if (typeof scene.id !== 'string' || !scene.id.trim()) add('ID', field + '.id', 'Expected a non-empty string.');
    else if (ids.has(scene.id)) add('DUPLICATE_ID', field + '.id', 'Scene IDs must be unique.');
    else ids.add(scene.id);
    const startOK = isFrames(scene.startFrame, 0);
    const lengthOK = isFrames(scene.durationFrames, 1);
    if (!startOK) add('FRAMES', field + '.startFrame', 'Expected a non-negative safe integer.');
    if (!lengthOK) add('FRAMES', field + '.durationFrames', 'Expected a positive safe integer.');
    if (startOK && lengthOK) {
      const end = scene.startFrame + scene.durationFrames;
      if (!Number.isSafeInteger(end) || (durationOK && end > manifest.durationFrames)) {
        add('BOUNDS', field, 'Scene end exceeds the render duration or integer range.');
      }
      if (scene.startFrame < previousStart) add('ORDER', field + '.startFrame', 'Scenes must be listed in chronological order.');
      else if (scene.startFrame < endOfEarlier) add('OVERLAP', field, 'Overlaps scenes[' + earlier + '].');
      previousStart = scene.startFrame;
      if (end > endOfEarlier) { endOfEarlier = end; earlier = i; }
    }
    if (!Array.isArray(scene.assets)) add('TYPE', field + '.assets', 'Expected an array of asset paths; use [] if empty.');
    else scene.assets.forEach((asset, j) => {
      if (!assetCache.has(asset)) assetCache.set(asset, checkAsset(root, asset));
      const issue = assetCache.get(asset);
      if (issue) add(issue[0], field + '.assets[' + j + ']', issue[1]);
    });
  });
}

function checkAsset(root, asset) {
  if (typeof asset !== 'string' || !asset.trim() || /[\\:\x00-\x1f\x7f]/.test(asset)) {
    return ['ASSET_PATH', 'Expected a relative path with forward slashes and no control characters.'];
  }
  const segments = asset.split('/');
  if (segments.some(s => s === '' || s === '.' || s === '..' || /[ .]$/.test(s))) {
    return ['ASSET_PATH', 'Use a clean relative path below the manifest directory.'];
  }
  let candidate = root;
  try {
    for (let i = 0; i < segments.length; i++) {
      candidate = join(candidate, segments[i]);
      const info = lstatSync(candidate);
      if (info.isSymbolicLink()) return ['ASSET_LINK', 'Symbolic links and junctions are not accepted as asset paths.'];
      if (i === segments.length - 1 ? !info.isFile() : !info.isDirectory()) {
        return ['ASSET_TYPE', 'The asset must point to a regular file.'];
      }
    }
  } catch (error) {
    if (error.code === 'ENOENT') return ['ASSET_MISSING', 'Asset file not found.'];
    return ['ASSET_STAT', 'Cannot check asset file metadata.'];
  }
  return null;
}
