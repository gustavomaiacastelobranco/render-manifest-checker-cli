# Render Manifest Checker

A dependency-free Node.js CLI that catches missing assets and invalid timeline ranges before you start a render. The checker validates a small JSON manifest. It doesn't render, decode, or modify media.

## Quick start

Requires Node.js 22 or newer. Run these commands from the repository root; no dependencies to install:

```sh
node src/cli.mjs examples/valid.json
node src/cli.mjs --json examples/invalid.json
npm test
```

The first command prints `Render manifest OK.` and exits with code `0`. The second is a deliberately broken render plan and exits with code `1`:

| Diagnostic | What to fix in the demo |
| --- | --- |
| `ASSET_MISSING` | Point the intro to `fixtures/frame.svg`. |
| `OVERLAP` | Start the outro at frame `45` or later, after the intro. |
| `BOUNDS` | With the outro starting at `45`, shorten it to `45` frames to fit the 90-frame render. |

Compare the result with `examples/valid.json` for another passing timeline. 

JSON mode emits a single object with an `ok` boolean and a `diagnostics` array; diagnostics have stable `code`, `field`, and `message` fields.

## Manifest format

```json
{
  "fps": 30,
  "durationFrames": 90,
  "scenes": [
    { "id": "intro", "startFrame": 0, "durationFrames": 30, "assets": [] },
    { "id": "outro", "startFrame": 30, "durationFrames": 60, "assets": [] }
  ]
}
```

- `fps`: positive finite number; fractional frame rates such as 29.97 are allowed.
- `durationFrames`: positive safe integer. Each scene needs a unique non-empty `id`, a non-negative `startFrame`, a positive `durationFrames`, and an `assets` array.
- Frame positions are zero-based, end-exclusive. List scenes in chronological order; overlap is invalid and intentional gaps are allowed.
- Asset paths are relative to the manifest’s folder and use forward slashes even on Windows. The checker rejects absolute paths, dot segments, URLs, links and junctions. It checks file metadata only, not format or readability by a renderer. Run on a stable workspace, not a directory being modified concurrently.
- This is a linear scene format, not a layered compositor or a native Remotion/Motion Canvas manifest.

| Exit code | Meaning |
| --- | --- |
| 0 | Manifest passed, or help was displayed |
| 1 | Parsed JSON failed validation |
| 2 | Invalid invocation, unreadable file, or malformed JSON |

## Render Doctor skill

Render Doctor turns the checker's diagnostics into suggested next steps, with
no edits or render jobs. Try it without an AI assistant:

```sh
node skills/render-doctor/scripts/doctor.mjs examples/valid.json
node skills/render-doctor/scripts/doctor.mjs examples/invalid.json
```

The report is JSON: `ready`, `needs_fixes`, or `not_checked`. Each issue
includes the exact field and a suggested next step. For example, an overlap
can be resolved by moving or trimming a scene, depending on the edit.

For an assistant that supports [Agent Skills](https://agentskills.io/specification),
point it at [the bundled skill](skills/render-doctor/SKILL.md) and run its command
from this checkout. Keep the checkout intact: the wrapper uses `src/cli.mjs`,
so copying only `SKILL.md` does not install a standalone tool.

## License

[MIT](LICENSE). Distributed as source; this project is not published to npm.
