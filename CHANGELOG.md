# Changelog

## 0.2.0

- Add the Render Doctor skill and its standalone CLI entry point.
- Suggest practical repairs by manifest field without modifying files or starting
  a render.
- Distinguish invalid timelines from manifests that could not be checked.
- Test the new entry point on Linux and Windows with Node.js 22 and 24.

The original checker CLI and its diagnostic format remain unchanged.

## 0.1.0

- Validate a linear scene timeline: duplicate IDs, frame counts, ordering,
  overlaps and scenes outside the render duration.
- Check that asset paths resolve to regular local files relative to the manifest.
- Emit text or structured JSON diagnostics with CI-friendly exit codes.
- Include passing and failing examples and run the test suite on Linux and
  Windows with Node.js 22 and 24.

No media is rendered or decoded. Import from Remotion and Motion Canvas is not
included in this version. Source-only release; nothing is published to npm.
