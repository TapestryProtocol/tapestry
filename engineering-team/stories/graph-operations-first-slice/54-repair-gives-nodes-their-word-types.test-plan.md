# Test Plan: Story 54 — `rules repair` gives the instance's own nodes the concept keys their `wordTypes` lack

**Story:** `engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0054-repair-gives-nodes-their-word-types.md`
**Date:** 2026-12-06

## Coverage map

Every test is stack-free. It runs the real catalog over `test/helpers/graphFake.js`, seeded by `test/helpers/wordTypesGraph.js` (story 47's seed). The new suite adds nodes in a copy:
- the owner's own node, and one with no author;
- a node with a letter, and one with a cached copy;
- another author's node, a person node, a placeholder and a nameless node;
- a node at the address firmware's install target gives superset's JSON schema (`buildTarget`, under the test assistant `dd…`).

The new suite is `test/operations/rules/word-types-repair.test.js` (WR). Re-aimed suites keep their own ids.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 (fix plan) | WR1 — `rules check` plans `{ kind: 'add-word-types', node, key }` on the instance's own nodes, a choice on the rest | `word-types-repair.test.js` | integration (fake graph) |
| AC1, AC3 | WR2 — repair over the graph fixes the 12 findings on the instance's own nodes and leaves the 6 others, in one answer; a check afterwards names only the 6 | same | integration |
| AC1 | WR3 — each fixed node's `wordTypes`: keys added at the end, sorted; every entry and every other field kept (non-string entries included) | same | integration |
| AC1 | WR7 — one violation adds its one key; the node's other finding keeps its id; then that one too; by an admin (ADR Decision 4) | same | integration |
| AC1 | WC7 (re-aimed) — repair over hound fixes each of hound's findings; a check of hound then names none | `word-types-check-and-repair.test.js` | integration |
| AC1 | WC8 (re-aimed) — a violation found by its id among the node's findings adds that key; stale → `changed-since-check`; gone → `nothing-to-repair` | same | integration |
| AC1 (plan) | WC2, WT4 (re-aimed) — hound's JSON schema finding carries the fix; firmware's core nodes graph header carries the reinstall choice | `word-types-check-and-repair.test.js`, `word-types-hold-concept-keys.test.js` | integration |
| AC2 | WR4 — no `wordTypes` → `['word', key]`, slug kept; a string → `['word', key]`; no word block → `{ slug: dtag.slug(name), name, wordTypes }`, first in the JSON | `word-types-repair.test.js` | integration |
| AC3 | WR5 — left, with why and the way on, and unchanged: firmware's header and firmware's core node (reinstall), another author's, a person node, a placeholder, a nameless node | same | integration |
| AC3 | WR6 — `firmwareOverride: true` still leaves firmware's header and core node; nothing changes (a guard: it passes today) | same | integration |
| AC4 | WR8 — the spy sees nothing signed or sent; one change entry by the owner; one `field-changed` per fixed node (`word.wordTypes`, or `word` for the made block), with the rule, `was` and `now`; nothing else in the graph changed; `letterOutOfDate` and `cacheOutOfDate` per node; the cached copy itself is left as it was; the note says nothing was signed | same | integration |
| AC4 | WR9 — the same call again: nothing fixed, nothing recorded; hound's scope again leaves its four left nodes again; show hound's, all fixed, answers `nothing-to-repair` | same | integration |
| AC4 | WR10 — pet's scope holds 103 findings (101 pups, and walker's two, since a scope repair adds every key of every node in it): 100 fixed and `remaining: 3`, then 3, then `nothing-to-repair`; two entries | same | integration |
| AC5 | WR11 — a tapestry built by the app's own `buildTapestryDraft`, under graph and tapestry concepts whose graph schema carries the install's wordType conditionals. Before: `update-node` on its graph section is refused `invalid-fields`, naming `wordTypes`. After repair: `wordTypes` hold word, graph, tapestry, and the same call answers `updated`, with the graph concept fitting | same | integration |
| AC6 | WR12 — the rule says `fixes: true`; `list-rules` answers `repaired: true`; repair's description and the finding's `fix` declaration; entry 12's Repair line and Source; firmware's graph rule item; the catalog's repair row | same | integration + docs |
| AC6 | LR3 (re-aimed) — the repaired rules are the two whose findings carry a fix | `list-rules.test.js` | integration |
| AC6 | GB3 (re-aimed in Implementation, on the Implementer's kick-back) — entry 12's item's source is "ADR graph-operations-first-slice/0047 and ADR graph-operations-first-slice/0054" | `graph-rules-builder.test.js` | unit |
| AC6 | XW1 (re-aimed) — an admin agent, through the external CLI, repairs Brown Betty's teapot key; recorded as an admin's; a check then names nothing | `word-types-agent-through-cli.test.js` | integration (real CLI, real sign-in) |
| AC3 | WR14 (review round 1, blocking 1) — a firmware node with sections kept beside it (core nodes graph's header, as add-to-concept leaves one) gets firmware's choice in check, and is left with the reinstall answer by repair, with and without `firmwareOverride` | `word-types-repair.test.js` | integration |
| AC1 | WR15 (review round 1, item 6) — a property tree graph with an empty list and a property get their keys | same | integration |
| AC3 | WR16 (review round 1, item 6) — another author's node is left with `firmwareOverride: true` too, nothing changed | same | integration |
| Decision 2 | WR13 — `nextWordTypes`' table: a list, an empty list, none, a string, no word block, a `word` that isn't an object, no name (why), past `MAX_JSON` (why) | `word-types-repair.test.js` | unit |

## Edge cases

- [x] A node whose `wordTypes` hold non-string entries (`[word, 7, null]`): kept, and the key added (WR3).
- [x] A node with two missing keys, repaired by violation one key at a time (WR7) and by scope at once (WR2).
- [x] A node with no recorded author counts as the instance's own (WR2, WR3).
- [x] A person node carrying the owner's key is still left (WR5).
- [x] The cap splits one scope's findings across calls (WR10).
- [x] A repeat finds nothing and records nothing (WR9).
- [ ] An LMDB-pointer `json` tag is written inline. Not tested here: the writer is the same `F.writeCopies` call `add-to-concept` makes, which its own suites cover. Noted for the Reviewer.
- [ ] Two concurrent repairs of one node. Not tested. The node lock (`S.lockNodes`) is the same mechanism the other writes use.
- Concept Graph API unavailable: not applicable. These suites use the fake graph.

## Test infrastructure

- **Framework:** Node's built-in runner through each suite's `run()`, discovered by `test/operations.test.js` (`discoverSuites`). A new file under `test/operations/` needs no registry line (`test/registry.js`).
- **Dependencies:** the repo's root `node_modules` (`npm ci`), and `clients/cli`'s for XW1.
- **Stack:** none. No Concept Graph API, Neo4j or strfry. The child environment kills every service endpoint (`graphOpsSuite.childEnv`).
- **Firmware state:** the real `firmware/active/` on disk; `buildTarget` reads it. No install is needed.
- **Fixtures:**
  - `wordTypesGraph.seedWordTypes`, plus the nodes listed above, added in a copy per run;
  - WR11's graph and tapestry concepts, with the firmware files' schemas and the install's Forward and Reverse conditionals for `graph.graphType = "tapestry"` (`src/api/normalize/index.js:6110-6150`). With them, the seeded schema gives the three errors david.tapestry.ninja gave.
- **Live check (not run here):** this session has no Docker, so no scratch stack. Two options for the Implementer or the Reviewer:
  - **WR11 on a scratch stack:** `scripts/scratch-stack.sh`, a tapestry made in the app, `update-node` refused, then `rules repair`, then the same call accepted.
  - **The owner's own use once it ships:** `rules repair --rule word-types-hold-concept-keys --scope graph` on david.tapestry.ninja.

## How to run

```bash
node test/operations/rules/word-types-repair.test.js
```

The re-aimed suites run the same way:

```bash
for f in word-types-check-and-repair word-types-hold-concept-keys word-types-agent-through-cli list-rules; do node test/operations/rules/$f.test.js; done
```

The whole gate:

```bash
npm test
```

## Verification

The new and re-aimed tests fail with the current code, each for the reason the story names, and every other rules suite passes. Confirmed on 2026-12-06 on branch `claude/quirky-mccarthy-jdpjqj` at `95446798` (staging `e22a6461` merged), Node 22.

| Suite | Passed | Failed | The failures |
|---|---|---|---|
| `word-types-repair` (new) | 1 | 12 | WR1–WR5, WR7–WR13. WR6 is a guard and passes today |
| `word-types-check-and-repair` | 7 | 3 | WC2, WC7, WC8 |
| `word-types-hold-concept-keys` | 9 | 1 | WT4 |
| `word-types-agent-through-cli` | 0 | 1 | XW1 |
| `list-rules` | 7 | 1 | LR3 |
| the other 14 rules suites, `graph-rules-builder`, `graph-rule-firmware` (4 skipped, live), `seed-firmware-rules` | all | 0 | — |

The failures, each because the repair isn't built yet:

```
FAIL  WR1  cachedLacks:hound is one of the instance's own nodes: its finding plans { kind: 'add-word-types', node, key } and no choice (Decision 1); got {"fix":null,"choice":{"why":"It only reports, and no repair for this rule exists…
FAIL  WR2  outcome repaired; got "left" {"outcome":"left","fixed":[],"left":[…
FAIL  WR3  houndSchema's wordTypes after the repair are ["word","jsonSchema","validationTool"]; got ["word","jsonSchema"]
FAIL  WR4  a word block with no wordTypes gets ['word', 'hound'], and keeps its slug; got {"slug":"x","name":"x"}
FAIL  WR5  otherLacks's why and way on say that its JSON is its author's; got {… "why":"It only reports, …"}
PASS  WR6  firmwareOverride: true doesn't reach firmware's own nodes: they are left, and nothing changes
FAIL  WR7  an admin's repair of walker's hound finding fixes that one; got {"outcome":"left","fixed":[],…
FAIL  WR8  the repair records one change entry, and the checks and the repeats none; got 0
FAIL  WR9  what is left is left again; got [ every finding, the instance's own nodes' included ]
FAIL  WR10 the first call fixes 100 and says 2 remain; got {"fixed":0,"remaining":0}
FAIL  WR11 the repair adds graph and tapestry; got {"outcome":"left","fixed":[],…   (its "before" step, update-node refused naming wordTypes, passes)
FAIL  WR12 the rule declares fixes: true (Decision 1); got undefined
FAIL  WR13 src/operations/catalog/rules/_wordTypes.js does not exist yet (ADR graph-operations-first-slice/0054 Implementation notes)
FAIL  WC2  a fix adding validationTool, and no choice; got {"fix":null,"choice":{…}}
FAIL  WC7  outcome repaired, nothing left, a change entry; got {"outcome":"left",…}
FAIL  WC8  repair of walker's hound finding, by its id, fixes that one, not changed-since-check; got {"outcome":"left","fixed":[],…}
FAIL  WT4  a fix, { kind: 'add-word-types', node, key }, and no choice; got {"fix":null,…}
FAIL  XW1  repair over teapot gives Brown Betty teapot's key back, recorded as the agent's, an admin's (story #54); exit 0; stdout … "why": "It only reports, …"
FAIL  LR3  two; got [["property-has-one-parent"],["property-has-one-parent"]]
```

### Corrections after the Implementer's kick-back (2026-12-06)

Three tests were wrong. The Implementer sent them back, and the Tester corrected them in a commit of their own:

- **WR9** expected `nothing-to-repair` over hound's scope again. That scope holds this suite's left nodes, so the right answer is `left`. The `nothing-to-repair` case moved to show hound's scope.
- **WR10** counted 102 findings in pet's scope. Walker lacks both hound and pet, and a scope repair adds every key of every node in it, so there are 103.
- **GB3** (`test/graph-rules-builder.test.js`) pinned entry 12's old Source. ADR 0054 Decision 6 adds its own ADR there, which WR12 checks. The plan had missed it.

### Round 2, after review round 1 (2026-12-06)

- **WR14 is added for the blocking finding.** It failed at `606b382a`: "rules check gives it firmware's choice…; got {"why":"\"core nodes graph\" (…)'s JSON is its author's…"}". It fails because the rule judges "its author's" before "firmware's own".
- **WR15 and WR16 close the review's coverage gaps.** Both pass at `606b382a`: the code doesn't branch on node kind, and the override never reached another author's node.
