# Fibercode, vendored: don't edit it here

Copies from `github.com/vcavallo/fibercode`, commit `6484fcbe283746b58817f5fc4c78f018c8fcacdc`, at the same paths. Change them in fibercode, then copy them here again and record the new commit and sums here and in `../fibercode.js`. `test/operations/checkwire.test.js` fails when a sum differs.

| File | What it is | sha256 |
|---|---|---|
| `js/fibercode.mjs` | The strict reader | `1f427eae26e53558d34a95c410a3c10eeaf1c5d49f2aff4768f056a396ee4383` |
| `js/weave.mjs` | The weaver: warp, strata, versions and number blocks | `e7780cb1e573e945aace616ce21267879f1d93ed9a678c80138482bfab924004` |
| `js/checkwire.mjs` | The check wire's evaluator | `2b565579d3fa6b825569ba4440819548b57ce5f3f10121f7ef36e0226e7e0930` |
| `checkwire/rules.dl` | The rules R1 to R11 | `5c1b4ef097347c716db9f50d3e485a8c57244d15ef007b9c4e276298df7a351c` |
| `warps/firmware-slim.warp` | The firmware | `620b30036b4bf970f56da0ba984ac0cae0117d2b2a2c11ea1ad7559fdf21c437` |
| `wefts/meaning.weft` | meaning 1 | `31eec06baafb7adf119e5e0d54d64343ade241d82eb06be5eacae74fb3a1db62` |
| `wefts/nostr.weft` | nostr 1, on meaning 1 | `c9f10d49cd7435aab60766005a36e873de7436aa8fdb20e36819100b670baa76` |
| `wefts/app.weft` | app 1, on meaning 1 and nostr 1 | `232f077fc411f6fe72438e259933a5b362be685066ecec031206f65335998a10` |

The app reads them through `../fibercode.js`.
