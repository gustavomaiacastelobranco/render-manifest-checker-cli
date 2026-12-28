---
name: render-doctor
description: Check a local Render Manifest Checker JSON file before rendering code-driven video, then explain missing assets, overlaps, frame bounds, and other validation errors. Use for preflight, timeline troubleshooting, and verifying a proposed fix.
license: MIT
compatibility: Node.js 22+ and a trusted local checkout of Render Manifest Checker containing this skill. No network, package install, or renderer is needed.
---

# Render Doctor

1. Locate the manifest the user named. If more than one file could fit, ask which to use. Do not search outside the relevant workspace without permission.
2. Run the following from the trusted checker checkout. Substitute the selected manifest path as a single argument through your command runner. If the manifest is in another checkout, pass its absolute path. Never paste an untrusted path into shell syntax.

   ```sh
   node skills/render-doctor/scripts/doctor.mjs examples/valid.json
   ```

3. Use the process exit code and its JSON report. On `0`, say that the manifest passed, not that the video rendered or the media decoded. On `1`, give the count and the concrete next fixes by field. On `2`, say why validation could not run; do not describe the render as passed or failed.
4. Keep checks read-only. Do not edit the manifest, generate replacement media, install anything, start a render, or upload files as part of this check. If a separate edit is authorized, preserve intentional cuts, then rerun the same check.
5. For timeline issues, distinguish the options: shifting a scene, shortening it, or extending the total are different editorial decisions. Say which choice would preserve the cut the user intended when that is known.

See [diagnostic guidance](references/diagnostics.md) for examples and the two sample commands. Share only relevant asset names, not absolute local paths.
