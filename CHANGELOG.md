# Changelog

## 0.1.0

- Validate a linear scene timeline: duplicate IDs, frame counts, ordering,
  overlaps and scenes outside the render duration.
- Check that asset paths resolve to regular local files relative to the manifest.
- Emit text or structured JSON diagnostics with CI-friendly exit codes.
- Include passing and failing examples and run the test suite on Linux and
  Windows with Node.js 22 and 24.

No media is rendered or decoded. Import from Remotion and Motion Canvas is not
included in this version. Source-only release; nothing is published to npm.
