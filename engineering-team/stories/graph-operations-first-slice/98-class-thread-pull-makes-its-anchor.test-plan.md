# Test Plan: Story 98, the class-thread pull makes its own anchor when the graph lacks it

**Story:** `engineering-team/stories/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.md`
**Date:** 2026-12-10

Stack-free. One new suite, `test/operations/graph/class-thread-pull-anchor.test.js`, found by `test/operations.test.js` (ADR graph-operations-foundation/0001 Decision 12), so it needs no line in `test/registry.js`, and it also runs alone. One case of an existing suite is rewritten (IR2, below).

## How each case runs the handler

As IR2 of `test/operations/graph/install-refusals-name-seed-firmware.test.js` does: `handlePullCommunityClassThread` in a child process, with these stood in for in `require.cache` before it loads.

- **`src/lib/neo4j-driver.js`.** `runCypher` and `writeCypher` record each statement with its parameters, in order, and answer from a small state the case sets: the node at the community Superset's address (none; labelled `Superset`; a letter's `id`, `pubkey` and `kind` with no label; a placeholder with none of the three), the supersets the local header is the concept for, and whether the link is there.
- **`src/api/neo4j/eventSync.js`.** The real `buildImportCypher` and `buildPruneCypher`, and an `executeCypher` that records its call and throws `cypher-shell failed (event import): not installed`. So a case that passes has written its anchor without it.
- **`src/api/normalize/firmware.js`.** A manifest with one concept, `moth`, whose `communityReference` names `39998:<curator>:moth` and two relay hints.
- **`src/utils/assistantKeys.js`.** `getOwnerAssistantPubkey` answers the case's assistant, or nothing.
- **`globalThis.fetch`.** Records each request. It answers `GET /api/relay/external` by the request's filter: the anchor's filter (`#d`) with what the case sets, and the walk's filters (`#n`, `#s`, `#z`) with no events unless the case sets some. It answers `POST /api/strfry/publish` with what the case sets.

Letters are signed in the suite with nostr-tools' `finalizeEvent` and keys made by `generateSecretKey`: a curator and a stranger. A letter with a bad id or signature is a signed letter with one character of that field changed.

The child prints the status, the body, the statements and the requests, and the case asserts on them.

## Cases

| # | Given | Asserts |
|---|---|---|
| **PA1** | A node labelled `Superset` at the address; the link there | No request has the anchor's `#d` filter. No publish of a Superset letter. `anchor` is `{ source: 'graph', id: null, published: null, link: 'present', linkFrom: <local superset> }`. The walk's three first-level requests were made. Today's keys are all there. |
| **PA2** | No node at the address; both relays read; the curator's letter returned | One request to `/api/relay/external` has `strict=1`, the two hints, and the filter `{ kinds: [39999], authors: [curator], '#d': ['moth-superset'] }`. The statements run through `writeCypher` are, in order, `buildImportCypher(letter)`'s, `buildPruneCypher(letter, { derivedEdges: true })`'s, and one that sets `Superset` on the node at the address. `executeCypher` was not called before the walk's first letter. `anchor.source` is `relay`, `anchor.id` the letter's id. |
| **PA3** | As PA2, with a placeholder at the address (no `id`) | As PA2: a placeholder is fetched over. |
| **PA4** | As PA2; the publish answers `{ success: true }` | `anchor.published` is `true`. The publish request comes after the label statement. Its body is the letter, unchanged. |
| **PA5** | As PA2; the publish answers `{ success: false, error }` | Status 200, the anchor's statements ran, `anchor.published` is `false`. |
| **PA6** | As PA2; the publish request rejects | As PA5. |
| **PA7** | A node at the address with a 64-hex `id`, the curator's `pubkey`, `kind` 39999, no `Superset` label | One statement sets `Superset` at the address. No request has the anchor's filter. `anchor.source` is `labelled`. |
| **PA8** | As PA7, but the node's `pubkey` is the stranger's | The node is not labelled from the graph: the anchor's filter is requested, as in PA2. |
| **PA9** | No node; two letters by the curator at the address, one newer | The newer one's statements run, and `anchor.id` is its id. A second run with the two at the same `created_at` takes the lower id. |
| **PA10** | No node; the relay returns, each alone and then together: a kind-39998 letter, a letter by the stranger, a letter at `d` `moth-supersets`, a letter with a changed id, a letter with a changed signature | Each run answers 409 `anchor-not-found`. No `writeCypher` call, no publish. `setAside` is 1 for each alone and 5 together. |
| **PA11** | No node; the stranger's letter and the curator's letter together | The curator's letter is written. No statement names the stranger's id. |
| **PA12** | No node; the relay route answers `success: true`, no events, `unreachable: []` | 409, code `anchor-not-found`, `success: false`. `error` is AC6's second sentence, character for character, with the address and the two hints. `supersetUuid`, `relays`, `unreachable: []`, `setAside: 0`. No write, no publish, no walk request. The sentence has none of `/api/firmware/install`, `TAPESTRY_LOCAL_TRUST`, `seed-firmware`. |
| **PA13** | No node; the relay route answers `success: false` with both hints under `unreachable` | 409, code `anchor-unread`. `error` is AC6's first sentence, character for character. `unreachable` holds both hints. No write, no publish, no walk request. The same three words are absent. |
| **PA14** | No node; the request to the relay route rejects; then answers a body that isn't JSON | Each answers as PA13, with `unreachable` the two hints. |
| **PA15** | No node; one hint read, one under `unreachable`; no letter | `anchor-not-found`, with `unreachable` holding the one. |
| **PA16** | As PA2; the local header is the concept for one superset whose address is `39999:<assistant>:moths-superset`; no link | One `MERGE` of `IS_A_SUPERSET_OF` from that address to the community Superset, with no property map on the relationship. `anchor.link` is `made`, `anchor.linkFrom` that address. No statement names `39999:<assistant>:moth-superset`. |
| **PA17** | As PA16, each alone: no assistant key; no header; a header with no superset; a header with two supersets | No `IS_A_SUPERSET_OF` statement from a local node. `anchor.link` is `none`, `anchor.linkFrom` `null`. Status 200, and the walk's requests were made. |
| **PA18** | The curator is the assistant; the node at the address is labelled `Superset` | No link statement, `anchor.link` is `none`, the walk runs. |
| **PA19** | PA2's state, then the same call on the state PA2 left | The second answers `anchor.source: 'graph'`, `anchor.link: 'present'`, with no request for the anchor's filter. |
| **PA20** | As PA2; the walk's `#n` request returns one element letter by the curator | The walk publishes it and hands its import to `executeCypher`, as today; with the stand-in throwing, it is under `errors` with the step `materialize`, `fetched` is 1 and `materialized` 0. This pins what the story leaves out. |
| **PA21** | The four early refusals: no handle; a concept with no reference; a `headerATag` that doesn't start `39998:`; no relay hints | Each answers 400 with `success: false` and today's `error`, character for character, and makes no read, write or request. |
| **PA22** | The source of `pullClassThread.js`, read | It has none of `Run firmware install first`, `#11 anchor missing`. |

**IR2, rewritten.** `test/operations/graph/install-refusals-name-seed-firmware.test.js` holds story 94's AC4 sentence character for character, and ADR 0098 Decision 6 retires that sentence. IR2 keeps its child and its stand-ins, gains a `fetch` that rejects, and asserts what PA13 asserts: 409, `anchor-unread`, the first sentence, and none of the three words. Its header comment says which story changed it. No other assertion in that suite changes.

## Criteria

| Criterion | Tests |
|---|---|
| AC1 | PA1 |
| AC2 | PA2, PA3, PA9 |
| AC3 | PA2 (no `executeCypher`), PA4, PA5, PA6 |
| AC4 | PA7, PA8 |
| AC5 | PA1, PA16, PA17, PA18 |
| AC6 | PA12, PA13, PA14, PA15, PA22, IR2 |
| AC7 | PA10, PA11 |
| AC8 | PA19 |
| AC9 | PA20, PA21, PA1 (today's keys), and `node test/community-class-thread-pull.test.js` unchanged and passing |
| AC10 | the diff, read at review: the two `BIBLE.md` lines, the header comment, the three **Amended by** pointers |
| AC11 | the diff, read at review: `git diff --stat origin/staging` names nothing under the protected paths and not `seed-firmware.js` |

## Not covered here

- A real relay, a real strfry and a real Neo4j. The handler's statements are the install's builders, which `test/community-references-prune-builder.test.js` and `test/community-reference-superset-link.test.js` hold. A check on an instance, with local trust off, is the Reviewer's: seed-firmware, then one pull of `nostr-relay`, then the query of ADR community-reference/0011's second constraint, which should count 0.
- Whether `rules check` reports the link or the anchor on an instance seed-firmware installed (ADR 0098, Not checked).

## Failing first

Committed before the code changes, PA2 to PA20 fail: the handler answers 400 for every state without a labelled node, and answers no `anchor` key. PA1 fails on the `anchor` key alone. PA22 fails on both phrases. The rewritten IR2 fails on the status and the sentence. PA21 passes before and after.

## Runs

The new suite alone, then `node test/operations/graph/install-refusals-name-seed-firmware.test.js`, then `node test/community-class-thread-pull.test.js`, `node test/one-helper-runs-cypher-shell.test.js` and `node test/operations/firmware-files-readers.test.js`, then `node test/operations.test.js` once in the background. `bash scripts/harness-lint.sh`. `~/.tapestry/lmdb` must not exist after any run.
