# Review: Story 113, the Tapestries pages read the instance's concepts from the graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff d54aa6f0e..5f5fc140b` (six commits: design `35662de7c`, the copied slug `bb918d8ba`, failing tests `3f9a92bda`, a re-count `5847bf119`, code `ae05d668e`, a second re-count `5f5fc140b`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] `test/operations/tapestries-routes-read-graph.test.js`: 28 passed. `test/tapestries-pages-read-graph.test.js`: 21. `graph-only-concepts-in-tapestries`: 24, 1 skipped. `add-a-concept-to-a-tapestry`: 23. `create-tapestry`: 22. `brain-first-tapestry-authoring`: 11, 8 skipped. `tapestries-under-another-concept`: 15, 1 skipped.
- [x] The suites the three other commits touch: `installed-firmware` 26, `installed-firmware-concepts` 6, `firmware-routes-read-graph` 30, `graph/names-from-reader` 18, `rules/word-types-repair` 16, `firmware-files-readers` 5.
- [x] `openapi-coverage`, `openapi-document` and `admin-action-sweep-access`: 13, 10 and 13 passed.
- [x] Browser, against a build of the head served from the scratchpad: `tapestries-pages-read-graph.spec.js` 13 passed (B0 to B12). The eight other specs the diff touches: 69 passed, 1 failed (`tapestries-nav-and-directory` AC-5; see Departures 4).
- [x] The reviewer read the story, ADR 0113 with Amendment 1, the test plan, the whole diff, `src/lib/installedFirmware.js`, `src/middleware/routeAccess.js` and the handlers beside the new ones.
- [x] 82 mutations, one at a time, in a copy of the tree outside the repository, each file put back from `git show HEAD:<file>` before the next: 64 killed, 18 survived. The 24 mutations of hooks, pages and API clients each ran through the five Node suites of the pages, then a fresh `vite build`, then the browser spec.
- [x] Three probes outside the suites: the real handlers over today's install, over seed-firmware on top of it and with every read failing; Express's own query parser with 50 repeated `uuid` keys; the size of the request a Tapestry's page sends.
- [x] No protected path is in the diff: nothing under `src/firmware/`, `firmware/` or `src/operations/rules/`, and neither `docs/GRAPH_RULES.md`, `lifecycle/_seed.js` nor `src/api/firmware/installRoute.js`.
- [x] No person's name and no task-board id in an added line or a commit message.
- [x] `~/.tapestry` doesn't exist after the runs. The repository's tree is clean apart from this file.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, AC2, AC3. `useConceptOptions.js` calls `fetchConceptHeaders` and nothing else. B2 finds no scan with kind 39998, and a scan put back is killed by B2 (V15). The picker keeps the headers marked `own`, and B3 shows the graph's name winning over an older letter.
- [x] AC4. The read answers one entry per distinct address in the order asked, follows an `lmdb:` reference and answers null for anything that isn't a JSON object. Express 4.21.2 with qs 6.13.0, the versions the lock file pins, parses 50 repeated `uuid` keys as an array of 50. The suite calls the handler with a ready-made `query`, so that parse is the reviewer's check and no test's.
- [x] AC4, access. Both routes are `PUBLIC_READ`. An anonymous caller reads the JSON of any node labelled `NostrEvent` or `TapestryNode` by its address, with an `lmdb:` reference followed. That is already public by two reads together: `GET /api/concept-graph/node/:handle` answers any node's tags, the `lmdb:<key>` text included, and `GET /api/tapestry-key/:key` answers the entry. `firmware-concept` answers one address, which `concept-headers` already lists, and `basis`, which the Firmware Explorer's public read already answers. Nothing new is exposed. Decision 4 gives a different pair of routes as its reason (Left 2).
- [x] AC5, AC6. The page asks `node-json` once for its imports and asks no member's core nodes at load (B4). Only an import the graph lacks goes to the relay (B5, B6, B7; V11, V12 and V22 killed).
- [x] AC7, for the read. The probe and TR2 agree: the headers are the same with a list and without one. The create form's part of AC7 can't happen (finding 2).
- [x] AC8. V10, V13, V14 and V16 are killed.
- [x] AC9, as code. `nodeJson.js` writes no relationship name and builds no address (NJ1, NJ4; J3 killed). Nothing pins that the route loads the reader first (finding 4).
- [x] AC12. `firmware-concept/:slug` answers the kernel rule's address when the graph holds a concept header there, `installed: false` and `address: null` otherwise, and 404 for a slug outside the table, `__proto__` and `constructor` included. With a list and without one the address comes from `conceptAddress`, as Amendment 1 says.
- [x] AC13 and Decision 13. `grep -rnE '3999[89]' ui/src/pages/tapestries ui/src/api/firmwareConcept.js ui/src/api/nodeJson.js`, comments set aside, finds what Decision 13 lists as left and nothing else: `TAPESTRY_CONCEPT` and `HELD_TAPESTRIES_CYPHER` in `tapestryRows.mjs`; the concept-graph addresses, the kind tests and the Tapestry's own address in `tapestryDraft.mjs`; the kind test in `tapestryGraphModel.js`. `Index.jsx`, `conceptOptions.mjs` and `useTapestryGraph.js` left the list of files under `ui/src` that hold `39998:` or `39999:`, and none joined it. The four files outside the pages that the search finds and Decision 13 doesn't name (`api/conceptCoreNodes.js`, `api/conceptMembers.js`, `components/TagActionsMenu.jsx`, `pages/assistants/assistantActions.js`) hold the text in comments only.
- [x] AC14. V3, V4, V7, V8, V19, V20 and V21 are killed.
- [x] AC10. `firmware-files-readers.test.js` is not in the diff and passes.
- [x] The slug-and-address rule. The server code added builds no address: the route calls `conceptAddress`, and `ownsHeader` uses `addressOf` beside the table. No test would notice the route building it (finding 3).
- [x] `openapi.yaml` and `BIBLE.md`. Both describe the two routes and the `own` field as the code answers them: the 400s, the limit of 50 distinct, null for a missing node, 404 for a slug outside the table.

### The states

| The graph | Picker | A Tapestry's page | `tapestry` concept | Directory | Create form |
|---|---|---|---|---|---|
| A list (SEEDED-ONLY, SEEDED, LISTED) | the 41 headers, all `own` | imports from `node-json` | installed, `basis: list` | own rows by the address given | drawn |
| Kernel basis (TODAY, KERNEL-ONLY) | the same handles as with a list; KERNEL-ONLY names each by its d-tag | the same rule | installed, `basis: kernel` | the same | drawn |
| No firmware (EMPTY) | none | every import from the relay | not installed | the not-installed line, held rows still listed | the not-installed line, no form |
| Neo4j down | `Could not load concepts:` in the add control | the relay's copies, with the line of AC8 | 500 | `Could not read the tapestry concept:` and no rows (finding 1) | the same line, no form |

## Findings

### Blocking

None.

### Non-blocking

1. **Medium. With Neo4j down, View Tapestries lists nothing, and the ADR doesn't say so.** Before this story the directory scanned the relay with an address it built, so a graph that was down still left the instance's own Tapestries listed, under the note "The graph couldn't be read, so tapestries under another author's tapestry concept aren't listed." (ADR `tapestries/0009`). Now the scan waits for `firmware-concept`, which answers 500 when Neo4j is down, and the page shows `Could not read the tapestry concept:` with the driver's message and no table. The relay still holds the letters. The story calls ADR `tapestries/0009` unchanged, and ADR 0113's Consequences list the extra request and leave this out. AC14 asks for the line, so the code is as specified. **Fix:** say it in Decision 12 and in the Consequences, name the note of ADR `tapestries/0009` that a dead graph no longer reaches, and put it to the owner. If the owner wants the old listing kept, the page needs an address it can use with no graph, and that is a decision for the reader's rule.

2. **Medium. AC7 and Decision 6 promise a line the create form can't show, and B8 and B9 test it under answers no server gives.** Over an empty graph the `tapestry` concept is not installed, so the create form draws no form (AC14) and "No concepts found on this instance." never appears. B9 gets the line by answering `concept-headers` from the empty section while `firmware-concept` still answers installed at `MOVED`. B8's create-form half does the same with the graph down: the picker's read answers 500 and `firmware-concept` answers 200, where a dead Neo4j fails both and the form shows `Could not read the tapestry concept:` (B12). **Fix:** amend AC7 and Decision 6's "No firmware" row to say what the form shows. In B9 answer both reads from the empty section and expect the not-installed line. In B8 fail both reads for the create form, and check `Could not load concepts:` in the add control on the Tapestry's page, where it can happen.

3. **Medium. No test notices the route building the address itself.** Mutation F10 replaces `installedFirmware.conceptAddress(slug)` in `handleFirmwareConcept` with `` `39998:${process.env.TA_PUBKEY}:${slug}` `` and every suite passes. The answers are equal, which is the point of the kernel rule, and TR14 looks only for reads of the firmware's folder. The story exists to keep that rule in `KERNEL`. V23 does the same in the page: on the own-key path of `useCreateTapestry.js` it tags the new Tapestry with an address built from the assistant's key, and it survives, because B1 creates as the assistant and the specs that create with the owner's key answer the kernel rule's address. V24, the same change on the assistant's path, is killed by B1. **Fix:** a source case over `src/api/concept-graph/index.js` like NJ4's over the lib: with comments stripped it holds neither `39998` nor `TA_PUBKEY`, and it calls `conceptAddress`. And a second run of B1 that signs with the owner's key and expects the `z` tag `MOVED`.

4. **Medium. The load of the reader is unpinned in two handlers, and unneeded in one.** N8 drops `ensure(read)` from `handleNodeJson` and survives: every state's `HAS_TAG` has the kernel's name, so the lib's `relName` answers the same with no load. AC9 says the name is taken "after the route has loaded it". H1 drops it from `handleConceptHeaders` and survives for a different reason: `ownsHeader` reads the assistant's key and `addressOf` and never the snapshot, so the load buys nothing there and costs up to two reads every five seconds on a public route. **Fix:** for `node-json`, a state whose relationship-type element renames `HAS_TAG` (as GN10 of story 93 renames a type), asserting the read still answers. For `concept-headers`, drop the load and the sentence of Decision 3 that asks for it, or keep it and say what it is for.

5. **Low. One over-long import address fails the whole graph read, and the route's limits admit a request too long to send.** `addressChunks` keeps any non-empty string. The server refuses a request that holds an address over 512 characters (probe: a good address beside one of 513 answers 400 for both). The page then says the graph couldn't be read and shows the relay's letters for every import. A Tapestry's letter can be any author's, so one line in it decides this. Separately, 50 addresses of 512 characters make a request line of about 25.9 KB, past nginx's default 8 KB and Node's 16 KB. A Tapestry of the whole firmware, 41 imports, sends 4.4 KB, so today's sizes are safe. **Fix:** in the client, leave an address over 512 characters out of the request, so it goes to the relay alone, and cut a chunk by length as well as by count. Add a case to P9.

6. **Low. `fetchNodeJson` is tested with one chunk only.** V17 asks for the first fifty addresses and drops the rest, and V18 sends the addresses unencoded. Both survive: no Tapestry in a spec has over 50 imports, and no address holds `&` or `#`. **Fix:** one browser case, or a Node case with a stand-in `fetch`, over 51 imports and an address with `&` in its d-tag.

7. **Low. Small pins.** These survive and each is one assertion:
   - N3: an address of exactly 512 characters is refused. TR11 tries 513 only.
   - N6: the limit counts repeats, so 51 values of which 50 are distinct is refused. The ADR says "more than 50", the OpenAPI document says "50 distinct", and no test picks one.
   - F6: `HEADER_AT_CYPHER` matches `TapestryNode` alone. Every header in the fixtures has that label, so a header with `NostrEvent` only, which an instance can hold until `lifecycle migrate` has run, is untested.
   - U2, U3, U5: `own` truthy where the code asks for `true`; the last of two headers at one handle winning where the comment says the first; a `graph` block that is an array.
   - V9: the not-installed line shown beside the failed-read line on the create form. B12 checks that one is there and not that the other is absent.
   - J7 and N10 change nothing a caller can see, since the route removes repeats and a non-string has no length. D2 changes `maxItems` in the OpenAPI document, which nothing compares with the code.

8. **Low. The three other commits must be dropped by hand at the rebase.** `bb918d8ba` adds `'tapestry'` to `KERNEL.slugs` with the same two lines staging has (`f6c4b4e1a`), and its three test files equal staging's. `5847bf119` and `5f5fc140b` count the same things as story 96's own fix (`0cf4a152e`) and pass, and the fixture `firmware-explorer-seeded.json` is byte-equal to story 96's. Their text differs from story 96's, though: they write `KERNEL.length` where story 96 has a constant `K`, and they keep "sixteen" in 27 lines of test names, messages and the reader's header where story 96 says "the kernel's slugs". Git will not skip them as already applied, and they will conflict. **Fix:** at the rebase drop all three and take staging's text. From `src/lib/installedFirmware.js` keep only this story's `ownsHeader`, its header line and the export.

## Departures

1. **The fixture arrived with the code, in the second commit.** Accepted. TR15 fails without the file and says how to write it, and the file is the real handlers' answers, which don't exist before the build. TR15 passes here against the committed file.
2. **TR14 reads the `LISTED` array of the readers suite and not the whole file.** Accepted. The suite's comments name the reader's file, so a search of the whole text would always find it.
3. **`create-tapestry` R2 was re-aimed.** Accepted. It asserted the text `:tapestry` in `Index.jsx`, which AC13 forbids. It now asks for the kind, `#z` and `useTapestryConcept`.
4. **`tapestries-nav-and-directory` AC-5 fails, and this story didn't break it.** Run at the base `d54aa6f0e`, against a build of the base, it fails the same way on the same assertion: `getByText(/coming soon|not yet|placeholder|future/i)` finds nothing, because the create form replaced the placeholder long ago. The other 62 cases of those specs pass at the base and the other 69 at the head. CI runs `npm test` and no browser spec (`.github/workflows/test.yml`), so neither AC-5 nor this story's B0 to B12 runs there.
5. The story doesn't list these departures, and its fourteen criteria are ticked while its status is "Built, awaiting review". The departures belong in the story or the test plan.

### Left

1. **The 500s repeat the driver's message.** All three handlers answer `error: err.message`, as the file's older handlers do, and the pages print it after `Could not read the tapestry concept:`. TR12's stand-in message is `bolt://localhost secret detail`, and the case asserts only that `error` is a string. The error-answers audit is the place for it.
2. **Decision 4's reason for "exposes nothing new" names the wrong routes.** The core-nodes read covers a concept's core nodes only, and the query route answers the `lmdb:` reference unread. The two reads that make it true are named under AC4 above. One sentence to correct.
3. **The graph's copy wins for another author's node too.** If the graph holds an old copy of someone else's concept graph and the relay a newer letter, the page shows the graph's. Decision 5 chooses this.
4. **V5 and V6 are a pair.** Each hides the other's effect: the directory's loading line is cleared by the effect and also hidden by `!concept.error`. Either alone changes nothing on the page.

## Mutations

82 run, 64 killed, 18 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `concept-graph/index.js`: `concept-headers` and `own` | H1 to H4 | 4 | 3 | H1 |
| `concept-graph/index.js`: `node-json` | N1 to N11 | 11 | 7 | N3, N6, N8, N10 |
| `concept-graph/index.js`: `firmware-concept/:slug` and its registration | F1 to F11 | 11 | 9 | F6, F10 |
| `installedFirmware.js`: `ownsHeader` | R1 to R5 | 5 | 5 | |
| `nodeJson.js` | J1 to J10 | 10 | 9 | J7 |
| `routeAccess.js`, `openapi.yaml` | A1 to A3, D1, D2 | 5 | 4 | D2 |
| `conceptOptions.mjs`, `tapestryDraft.mjs`, `tapestryRows.mjs` (Node suites) | U1 to U12 | 12 | 9 | U2, U3, U5 |
| `Index.jsx`, `NewTapestry.jsx`, `TapestryDetail.jsx` (build and browser) | V1 to V9, V13 | 10 | 7 | V5, V6, V9 |
| `useTapestryGraph.js`, `useConceptOptions.js`, `useTapestryConcept.js`, `useCreateTapestry.js` (build and browser) | V10 to V12, V14, V15, V21 to V24 | 9 | 8 | V23 |
| `api/nodeJson.js`, `api/firmwareConcept.js` (build and browser) | V16 to V20 | 5 | 3 | V17, V18 |

Of the 18 browser-side kills, 17 came from the browser spec alone: B1, B2, B4 to B8 and B10 to B12 each killed one or more. V14 was also caught by the Node case S1.

Survivors by finding: F10 and V23 are finding 3. H1 and N8 are finding 4. V17 and V18 are finding 6. N3, N6, F6, U2, U3, U5, V9, J7, N10 and D2 are finding 7. V5 and V6 are Left 4.

## Verdict

**PASS WITH FIXES**

The picker, the import read and the two routes do what the story's criteria and the thirteen decisions say, in each of the four states, and the UI builds no firmware concept's address. Findings 1 and 2 are text for the ADR and the story, with two browser cases re-aimed and one question for the owner. Findings 3 and 4 are three tests and one line of code or of ADR. Findings 5 to 7 are small code and small tests. Finding 8 is a note for the rebase.

## After the fixes

- [ ] Findings 1 to 8 settled, story `**Status:**` set to `Done` in the same commit.

## Round 2

**Reviewer:** the same Claude agent. It wrote none of the fixes.
**Date:** 2026-12-10
**Diff:** `git diff a82e15d8f..b12d13732` (tests `96678f544`, fixes `b12d13732`).

### Gates

- [ ] The full gate: not run here.
- [x] The suites, one at a time, from a copy of the head: `tapestries-routes-read-graph` 36 passed, `tapestries-pages-read-graph` 25, `graph-only-concepts-in-tapestries` 24, `create-tapestry` 22, `add-a-concept-to-a-tapestry` 23, `tapestries-under-another-concept` 15, `brain-first-tapestry-authoring` 11, `firmware-files-readers` 5, `openapi-coverage` 13, `openapi-document` 10, `admin-action-sweep-access` 13.
- [x] The browser spec against a build of the head: B0 to B14, 15 passed. The six older Tapestries specs: 52 passed, and `tapestries-nav-and-directory` AC-5 fails as it does at the base.
- [x] The 18 survivors of round 1 rerun, and 29 fresh mutations, each in a scratch copy restored from `HEAD` after its run.
- [x] No protected path in the diff, no person's name and no task id in an added line. `~/.tapestry` doesn't exist after the runs. The tree holds this file and the story's status line and nothing else.

### The eight findings

1. **Met.** With every read failing, `firmware-concept` answers 500 with `slug` and the address `conceptAddress` gives, and with no assistant key no address (TC11). The directory scans the relay once with `'#z': [<that address>]`, lists what it holds, and shows one line that names the relay as the source (B13, S10). The checks asked for are answered below.
2. **Met.** B8 and B9 answer from the fixture's sections, `down` among them, and the routes suite writes `down` from the real handlers with the reads failing. AC7 and Decision 6 say what an empty graph shows. The line "No concepts found on this instance." stays for two reads that straddle a change, and the ADR says no state in its table shows it.
3. **Met.** TR18 fails when the route builds the address (F10). B14 makes a Tapestry with the owner's own key and finds the `z` tag at the moved address (V23).
4. **Met.** `concept-headers` loads no snapshot and TR17 fails if the load comes back. TR16 renames `HAS_TAG` and fails when `node-json` skips the load (N8).
5. **Met.** The client leaves out an address over 512 characters, warns, and cuts chunks by count and by query length (P14, P15). Chunking on the client keeps the route a public GET, and the ADR gives that reason.
6. **Met.** P15 sends 52 addresses, one with `&`, through a stand-in `fetch`. V17 and V18 are killed.
7. **Met.** TR20, TC10, NJ5, P13 and TR19 kill N3, N6, N10, F6, J7, U2, U3, U5 and D2. B8 and B12 kill V9.
8. **Stands, as a step at the rebase.** Nothing in this diff changes the three carried commits.

Left 2 of round 1 is settled too: Decision 4 now names the two reads that make a node's JSON public already.

### The 500 that carries an address

- **The status.** A 500 is right. The handler failed to read, the file's other handlers answer the same way, and a client that reads only the status still sees a failure. A proxy that replaces the body loses the address, and the page then falls back to `Could not read the tapestry concept:` (B12, with a gateway's 502 page).
- **An address the server didn't confirm.** The directory does use one, for a read of the relay and nothing else. That is what the page did on every load before this story. The create form ignores it: it draws no form on any failed read, and drawing one over that address fails B8 (X10). The 200 answer for a concept that is not installed still gives no address.
- **What leaks.** Nothing new. The address is the kind, the assistant's public key and the slug. The key is already public, and the 200 answer gives the same address on an installed instance. The driver's message in `error` is Left 1 of round 1, unchanged, and the directory no longer prints it in this state.
- **Where the rule lives.** In `KERNEL` still. The catch calls `installedFirmware.conceptAddress(slug)`, TR18 forbids `39998`, `TA_PUBKEY` and the assistant-key helpers in the route's file, and S10 forbids a built address in the client, the hook and `Index.jsx`.

### The relay fallback

Before this story the directory scanned the relay for its own Tapestries, asked the graph for the held ones, and on a failed graph read listed the relay's with the line "The graph couldn't be read, so tapestries under another author's tapestry concept aren't listed." The fallback lists the same rows from the same scan, at the address the answer gave. Its line reads "The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept." It says where the list comes from, and shortening it to "The graph couldn't be read." fails S10 and B13 (X12). The older line still shows when the concept's read succeeds and the held read fails.

### The builder's deviations

1. **TC11 and P14 were corrected in the fixes commit.** Accepted. TC11 expected a 500 with no assistant key, where the handler reads nothing and answers 200, not installed, no address. P14's edge address was 511 characters. Both now hold what the code should do, and C2 and C3 show P14 holds the edge at 512 and at 513.
2. **Chunking on the client in place of a POST body.** Accepted, for the reason in finding 5.

### Left

1. **X3 survives.** With the graph down the directory can still send the held-Tapestries read, which fails and changes nothing on the page. Amendment 2 says the page "makes no graph read". B13 could assert that `log.queries` is empty.
2. **X13 survives.** Showing the older line beside the new one in the fallback passes. Both lines would be true. One `toHaveCount(0)` in B13 pins it.
3. **C14 survives.** Leaving the joining `&` out of the count passes. The budget of 6,144 sits about 2 KB under the proxy's limit, so a few characters over it changes nothing.
4. **C12 and X9 change nothing a user can see.** The server gives a string or null, and the hook's `installed` is never read while `error` is set.
5. A failed load of the reader with Neo4j up also answers 500 with the address, so the directory shows the relay's list and skips the held read that might have worked. The line is still true of what is listed.

### Mutations

Round 1's 18 survivors: all killed. H1 was run reversed, the load put back, since the fix removed it. V5 and V6 were run as one change, since either alone changes nothing.

Fresh: 29 run, 24 killed, 5 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `concept-graph/index.js`: the 500 of `firmware-concept` | M1 to M4 | 4 | 4 | |
| `conceptOptions.mjs`: the limits and the chunking (Node suites) | C1 to C8, C10, C14 | 10 | 9 | C14 |
| `api/nodeJson.js`: the warning (Node suites) | C9 | 1 | 1 | |
| `api/firmwareConcept.js`, `useTapestryConcept.js` (build and browser) | C11 to C13, X9 | 4 | 2 | C12, X9 |
| `Index.jsx`: the fallback (build and browser) | X1 to X3, X5, X6, X8, X11 to X13 | 9 | 7 | X3, X13 |
| `NewTapestry.jsx` (build and browser) | X10 | 1 | 1 | |

Of the 10 browser-side kills among the fresh ones, 9 came from the browser spec alone: B13 killed seven, B8 one and B12 one. X12 was also caught by S10.

### Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` set to `Done`. Finding 8 stands for the rebase. Left 1 to 5 of this round and Left 1, 3 and 4 of the first stand as written. Nothing was run against a real Neo4j, the full gate was not run here, and the pull request's CI is still to come.
