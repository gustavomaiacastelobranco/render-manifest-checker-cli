# Interpreting a preflight report

```sh
node skills/render-doctor/scripts/doctor.mjs examples/valid.json
node skills/render-doctor/scripts/doctor.mjs examples/invalid.json
```

| State | Exit | Meaning |
| --- | ---: | --- |
| `ready` | 0 | This linear manifest passed the available local checks. |
| `needs_fixes` | 1 | Parsed JSON has validation errors. |
| `not_checked` | 2 | Invocation, file, JSON syntax, or checker failure prevented validation. |

The broken example reports `ASSET_MISSING` at `scenes[0].assets[0]` and
`BOUNDS` and `OVERLAP` at `scenes[1]`. To keep the example at 90 frames,
use the existing `fixtures/frame.svg`, start the outro at frame 45, and give
it 45 frames. Do not apply those values to a different edit.

`nextStep` is advice, never an edit. A passing result says nothing about codecs,
visual appearance, rights to assets, or whether a renderer can open them.
