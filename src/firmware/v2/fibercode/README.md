# Fibercode, vendored: don't edit it here

Copies from `github.com/vcavallo/fibercode`, at the same paths: the wefts from commit `d3c5751fbd56259c24f073caf4899a55309421ee` (pull request 5, merged), the rest from `6484fcbe283746b58817f5fc4c78f018c8fcacdc`. Change them in fibercode, then copy them here again and record the new commit and sums here and in `../fibercode.js`. `test/operations/checkwire.test.js` fails when a sum differs.

| File | What it is | sha256 |
|---|---|---|
| `js/fibercode.mjs` | The strict reader | `1f427eae26e53558d34a95c410a3c10eeaf1c5d49f2aff4768f056a396ee4383` |
| `js/weave.mjs` | The weaver: warp, strata, versions and number blocks | `e7780cb1e573e945aace616ce21267879f1d93ed9a678c80138482bfab924004` |
| `js/checkwire.mjs` | The check wire's evaluator | `2b565579d3fa6b825569ba4440819548b57ce5f3f10121f7ef36e0226e7e0930` |
| `checkwire/rules.dl` | The rules R1 to R11 | `5c1b4ef097347c716db9f50d3e485a8c57244d15ef007b9c4e276298df7a351c` |
| `warps/firmware-slim.warp` | The firmware | `620b30036b4bf970f56da0ba984ac0cae0117d2b2a2c11ea1ad7559fdf21c437` |
| `wefts/meaning.weft` | meaning 1 | `84596171c0a059b6822a9d888d1c231001cec657970eb75bc1e26ff5998c1b13` |
| `wefts/json.weft` | json 1, on meaning 1 | `99de16131eca7f5d28c5c17f45aa65ed7e41d656478c2b3fdb997d2814d1c23a` |
| `wefts/nostr.weft` | nostr 1, on meaning 1 | `df4b118cd025d503c6f473ffa3f4ef87bac62599d712ceea4f6497c94fb78e14` |
| `wefts/wot.weft` | wot 1 | `1877b6c7f287c940c0d094704598e16fc1e950f6206433b1b44232e38e4c23b2` |
| `wefts/neo4j.weft` | neo4j 1 | `049150e3b2453bc42d1d335dd7b596d65a7cb9a0ee699bbb3abe9a0123fec745` |
| `wefts/app.weft` | app 1, on meaning 1 | `e09ddc6315f40c4c0fe8c2dda8eaab65af8144a9bfe85ec0f6a6da0e783149e4` |

The app reads them through `../fibercode.js`.
