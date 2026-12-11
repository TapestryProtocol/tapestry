# ADR 0054: `rules repair` gives the instance's own nodes the concept keys their `wordTypes` lack

**Status:** Accepted
**Date:** 2026-12-06
**Story:** `engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md`

## Context

The story asks `rules repair` to fix rule 12's findings, `word-types-hold-concept-keys` (story 47, ADR 0047), on the instance's own nodes, in Neo4j only. It leaves firmware's own nodes to a reinstall and another author's node to its letter. Its six criteria, in short:

1. The instance's own nodes get their keys, by violation id or by rule and scope, whatever kind of node, firmware concept or not, with no override.
2. A node with an empty list, no list, or no word block gets its keys too.
3. Firmware's own nodes and another author's are left, with why and the way on, with `firmwareOverride` as without.
4. Nothing is signed. One change entry is recorded. Letter and cache are left, and the answer says so. A repeat finds nothing. At most 100 fixes a call.
5. The owner's case: an app-made tapestry that `graph update-node` refuses before the repair, and accepts after it.
6. The words and an agent through the CLI.

There's no stack in this session, so the Concept Graph API wasn't called. The concepts touched are firmware v1.0.0's word, tapestry, graph, json schema and property tree graph, read from `firmware/active/concepts/*/`. Their handles are `39998:<assistant>:<slug>`. The live graph's shape was read on david.tapestry.ninja through the external CLI (the story's Background).

The facts this design rests on, read on staging `e22a6461` (merged into this branch):

1. **Rule 12 only reports.**
   - It gives one finding per missing key: `{ item, code: 'missing-concept-key', message, node, concepts: [one], key, fix: null, choice: { why: WHY, wayOn: WAY_ON } }` (`src/operations/rules/word-types-hold-concept-keys.js:173-186`).
   - It judges each node's view: its one `json` tag, with `tapestryOwnSections` laid over it (`viewOf`, `:88-108`).
   - It reads the node's columns with `R.nodeColumns('n')` (`NODES`, `:80-85`).
   - It has no `fixes: true`, so `rules list-rules` answers `repaired: false` (`src/operations/catalog/rules/list-rules.js:78`).
2. **`rules repair` is built around rule 11's fix** (`src/operations/catalog/rules/repair.js`).
   - A fix is `{ concept, removes: [{ type, from, to }], firmware }`.
   - `allowed(f)` asks that the fix's concept is the instance's own, and firmware's only with the override (`:120-121`).
   - It locks each fix's concept with `S.lockNode` (`:133`).
   - Its writes delete links and record `relationship-removed` (`:181-205`).
   - It judges the fixed nodes again and throws if any finding remains (`:207-210`). Rule 11 gives a node one finding, so "any finding" and "the fixed finding" have meant the same thing until now.
   - A violation is found by its id among its node's findings, and the call fixes that one finding (`:149-180`). ADR 0047 Decision 5 gave each key its own id.
3. **How the writes already change `wordTypes`.**
   - `graph add-to-concept` reads a node's JSON with `M.jsonOf(read, facts, kept)` (`src/operations/catalog/graph/_memberships.js:387`).
   - It appends keys to an existing list, and records `{ change: 'field-changed', node, field: 'word.wordTypes', was, now }` (`add-to-concept.js:185-201`, `:291`).
   - It writes each `json` tag inline with `F.writeCopies`, "even over an LMDB reference, so the graph holds the change (BIBLE §30)" (`:252-257`).
   - It answers `letterOutOfDate` (the node has a letter) and `cacheOutOfDate` (`json.cached`, the derive step's copy) (`:272-273`).
   - It never makes a list where there is none.
4. **Who owns a node.**
   - `N.factsOf` gives `own`, `person`, `placeholder` and `hasLetter` (`src/operations/catalog/graph/_nodes.js:107-121`).
   - `M.keptIn(facts)` answers `json-tag` for the instance's own nodes, and `beside` for others, firmware's element files and firmware concepts' headers (`_memberships.js:228-231`).
   - It does **not** count a firmware concept's core nodes as firmware's. `K.isFirmware` is true only for a firmware header's address (`_concepts.js:94-98`), and `X.firmwareElementOf` only for an element file's (`_elements.js:465-468`). On david.tapestry.ninja that's 40 of the story's 48 "firmware's own nodes": the JSON schemas of firmware concepts, such as `39999:<assistant>:primary-property-schema`.
5. **What firmware's own nodes are.**
   - `buildTarget({ dir, ta })` (`src/firmware/target.js:267`) lists "every node at the address today's install gives it", under the assistant: headers, core nodes, elements and sets. A set's relationship letter appears at a stand-in address, marked by `letter`.
   - `lifecycle seed-firmware` compares the graph with exactly this target (`seed-firmware.js:130-132`), and keeps a node's local edits. A key the repair wrote into one of firmware's nodes would read there as a local edit.
6. **The word schema** requires `word.slug` and `word.wordTypes`, and says the list "always starts with 'word'" (`firmware/active/concepts/word/json-schema.json`).
7. **Staging since the story (dlist-watchlist #2, 2026-12-06)** gives `graph update-node` a `tolerate: true` input. It saves a change that leaves the JSON misfitting, and records `misfit-tolerated`. With it, the owner could edit the firmware tapestry's graph section before this story ships, once the brains roll to that build (david.tapestry.ninja doesn't list it yet). The tapestry would still lack its keys. The repair is still what makes its JSON say what the graph says.

## Options considered

### Option A — Rule 12 plans the fix; `rules repair` applies a second kind of fix (chosen)

The rule, which already reads each node, decides for each finding whether the repair may change the node:
- If it may, it gives a fix: `{ kind: 'add-word-types', node, key }`.
- If not, it gives no fix and a choice saying why and how to go on.

`rules repair` learns the fix's kind. For this kind it locks the node, not a concept, and writes the node's JSON the way `add-to-concept` does. Rule 11's path doesn't change.

- **Pros:**
  - The policy sits where the facts are, and `rules check` already shows which findings the repair will fix, before anyone repairs.
  - It reuses the write pattern the membership writes use (fact 3).
  - The rule contract (ADR 0045 Decision 2) is unchanged: rules still only read.
- **Cons:**
  - `repair.js` gains a kind switch in four places: allowed, lock, write and re-judge.
  - Rule 12 reads one more thing, firmware's own addresses, on every check.

### Option B — A rule brings its own writer

The rule contract gains `repair(tx, findings, ctx)`, and `repair.js` calls the rule's writer.

- **Pros:** `repair.js` stays generic for every later rule's repair.
- **Cons:**
  - It changes ADR 0045's contract: rule files become writers, and they also run as the write path's guards.
  - Two rules have fixes. One general hook for them is design ahead of need.

### Option C — Let `graph update-node` write `word.wordTypes`

Lift `word` from `RESERVED_KEYS` for that one field.

- **Cons:**
  - The story names `rules repair`.
  - `update-node` refuses JSON schemas and property tree graphs (`made-elsewhere`), which are 33 of the 39 nodes.
  - Each node would be a hand-made call.

### Sub-decision: how "firmware's own node" is told

- **(i) The addresses in firmware's install target (chosen).** `buildTarget`'s nodes, set relationship letters aside, worked out once per process. This is the set a reinstall writes again, which is AC3's reason, and the set `seed-firmware` compares against (fact 5).
- **(ii) `K.isFirmware`, `X.firmwareElementOf`, and a core-node link to a firmware header.** It's cheaper, but it misses firmware's sets and the properties of firmware concepts, and it duplicates what the target already knows.

## Decision

We chose **Option A, with (i)**. It keeps rules readers, puts the policy where the facts are, shows it in `rules check`, and reuses the membership writes' pattern. Option B can come when a third rule needs a repair of its own kind.

### Decision 1: Rule 12 plans a fix or a choice for each finding

In `violations`, for each node it names:

- **Fixable:** every finding on the node gets `fix: { kind: 'add-word-types', node: <tapestryKey>, key: <oKey> }` and `choice: null`, when all of these hold:
  - the instance has an assistant key;
  - firmware's target can be read (Decision 5);
  - the node is the instance's own (`R.nodeOf(...).own`), and not a person node (label `NostrUser`) or a placeholder (`NostrEvent` with no `created_at`), as `N.factsOf` judges;
  - it has no `tapestryOwnSections`;
  - its address isn't one of firmware's own (Decision 5);
  - it has a word block or a name to make one from (Decision 2).
- **Otherwise:** `fix: null` and a `choice` for its case:

| Case | why | wayOn |
|---|---|---|
| Firmware's own node | `<label>` is one of firmware's own nodes: a firmware install writes it from its definition, and a reinstall writes it again | A firmware reinstall gives firmware's own nodes their keys. |
| Another author's node: not own, a person node, a placeholder, or with `tapestryOwnSections` | `<label>`'s JSON is its author's: their letter, or the import's, which no operation changes (design D4) | Its author gives it the key, in a new letter of their own. |
| No assistant key | This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own | Install the firmware, then repair again. |
| Firmware's target unreadable | Firmware's definition can't be read, so firmware's own nodes can't be told from the instance's | The problem the target names. |
| No word block and no name | `<label>` has no word block, and no name to give one its slug | Give it a name with graph update-node, then repair again. |

- The rule gains `fixes: true`, so `rules list-rules` answers `repaired: true`.
- Its summary keeps "It only reports" for writes, and adds that `rules repair` gives the instance's own nodes their keys.
- `NODES` also returns `labels(n)` and `n.created_at`, for the person and placeholder tests.

### Decision 2: What the fix writes

A pure function, `nextWordTypes({ json, keys, name })`, gives the node's next JSON from its JSON and the keys to add. The keys are sorted, as `F.overlaySections` adds them.

| The node's JSON | It becomes | `field` | `was` |
|---|---|---|---|
| `word.wordTypes` a non-empty list | the list, then each missing key, sorted; nothing taken out or moved | `word.wordTypes` | the old list |
| `word.wordTypes` empty, missing, or not a list | `['word', ...keys]` | `word.wordTypes` | the old value, or null |
| no word block (or one that isn't an object) | a word block first in the JSON: `{ slug: dtag.slug(name), name, wordTypes: ['word', ...keys] }`, as `_properties.js:715` makes one | `word` | the old value, or null |

- If the new text is longer than `X.MAX_JSON`, the node is left: why "its JSON would be longer than the limit".
- It's written as `add-to-concept` writes JSON (fact 3): `F.writeCopies` to each of the node's `json` tags, inline even over an LMDB pointer.
- It runs no schema check, as rule 11's repair runs none (ADR 0045: the repair has no guards). Adding keys is what makes the node fit the graph concept's schema in the owner's case. A schema the new keys bring into play (the word schema's installed conditionals, Loom P-156) is reported by `rules check`'s rule 4, not refused here.

### Decision 3: `rules repair` takes a fix's kind

In `repair.js`:

- **`allowed(f)`:** a fix of kind `add-word-types` is allowed as the rule planned it. A fix with no `kind` is rule 11's, judged as today (`ownConcept(f) && (!f.fix.firmware || override)`).
- **`firmwareOverride`** doesn't reach these fixes, since firmware's own nodes carry none (AC3).
- **The lock:** `lockKey(f)` is `f.fix.node` for `add-word-types`, else `f.fix.concept`. Each one is taken in key order with `S.lockNodes`. Step 6's check that the violation's lock is held uses `lockKey`.
- **The cap:** 100 findings, as today. A node whose findings fall on both sides of the cap is written in each call, and each call has its own entry.
- **The writes:** the `add-word-types` fixes being made are grouped by node, in key order. For each node:
  - Read it again with `N.whoseNode` and `M.jsonOf(read, facts, 'json-tag')`.
  - Take the keys still missing, among those planned. Keys gone since the judgment are skipped.
  - Write it with `nextWordTypes`.
  - Record one change: `{ change: 'field-changed', node, field, was, now, rule: 'word-types-hold-concept-keys' }`.
- **`fixed`:** one entry per finding: `{ id, node, concept: <the finding's concept>, key, wordTypes: { was, now }, letterOutOfDate, cacheOutOfDate }`. The last two are worked out as `add-to-concept` works them out. `FIXED` gains `key`, `wordTypes`, `letterOutOfDate` and `cacheOutOfDate`, none required. Rule 11's entries are unchanged.
- **The check after the writes (step 9):** throws only for a finding whose id is among the `fixed` ids. A node's other, unrepaired findings don't roll the call back.
- **The answer's note** says nothing was signed or sent, as the graph writes say it, and names `export nostr` for a node whose letter now differs.

### Decision 4: One violation fixes its one key

A violation is one finding, and ADR 0047 Decision 5 gave each key its own id. So `--violation <id>` adds that finding's key only. `--rule` with a scope adds every planned key of every node in it.

- AC1's last bullet ("`rules check` ... then names no rule 12 finding for that node") holds for the scope form.
- In the violation form it holds for the key repaired. A node lacking two keys has two ids, and each is repaired by its own call.
- The owner's case, the firmware tapestry, lacks two keys, so it's repaired with `--rule word-types-hold-concept-keys --scope <its key>`.

### Decision 5: Firmware's own addresses

`K.firmwareNodeAddresses()`, in `src/operations/catalog/graph/_concepts.js` beside `isFirmware`:

- It returns `{ addresses: Set, problems }`, built once per process with `buildTarget({ dir: firmware.firmwareDir(), ta })`, as `X.firmwareElements` is cached.
- It keeps each node's `address` and leaves out nodes that carry `letter` (stand-ins).
- With no assistant key it gives an empty set and the problem "no assistant key".
- With `target.problems` it gives an empty set and those problems. In both cases rule 12 plans no fixes (Decision 1).

`K.isFirmwareNode(address)` is `addresses.has(address)`.

### Decision 6: The words

- **`docs/GRAPH_RULES.md` entry 12.**
  - Its **Repair** line says what the repair adds and where, which findings it leaves, and why, and that a violation fixes its one key.
  - Its **Check** line says each finding carries the fix or the choice.
  - Its **Source** adds this ADR.
  - Then run `node src/firmware/graph-rules.js` to remake `firmware/active/concepts/graph-rule/elements/word-types-hold-concept-keys.json`, then `node src/firmware/graph-rules.js --check`.
- **`repair.js`'s description,** first paragraph: it repairs two rules, and how. The second paragraph's `firmwareOverride` sentence says it applies to rule 11's fixes.
- **`_rules.js` `FINDING.fix`'s description:** both shapes.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the `repair` row (line 161) names rule 12's fix, and the `check` row is unchanged.
- **`src/operations/changes.js`'s header comment:** a repair's `field-changed`.
- **The CLI skill** names no rule, so it doesn't change.

## Consequences

- **What this enables.**
  - The owner runs `rules repair --rule word-types-hold-concept-keys --scope graph` once the change ships.
  - On david.tapestry.ninja that fixes 39 nodes, with 47 keys added, and leaves 48 of firmware's nodes and 1 of another author's.
  - The firmware tapestry then fits the graph concept's schema, so `graph update-node` can change its member list without `tolerate`.
- **Repair now has two kinds of fix.** The next rule with a different fix either adds a third kind, or takes Option B.
- **Rule 12 costs one more thing per check:** firmware's target, once per process. `rules check` and the install's own rules check (`_seed.js` `rulesCheck`) both pay it once.
- **The derive step's cached copy** isn't rebuilt. `cacheOutOfDate` says so, as the other writes do.
- **Follow-ups this leaves:**
  - the app's tapestry builder (the intake entry of 2026-12-06);
  - a node that holds keys no concept gives (rule 12 doesn't judge extra keys);
  - firmware's own nodes on instances installed before story 47, until each is reinstalled.
- **Firmware reinstall required?** Not for the repair to work. The graph rule item for entry 12 is remade from the rulebook (Decision 6). An instance shows the old item's words until its next firmware install, and `rules list-rules`' `installed` says so meanwhile.

## Implementation notes

- `src/operations/rules/word-types-hold-concept-keys.js`:
  - Decision 1's fix and choice per finding;
  - `fixes: true`;
  - the summary;
  - `NODES` gains `labels(n) AS labels, n.created_at AS createdAt`;
  - the fixable test uses `K.isFirmwareNode` and `K.firmwareNodeAddresses().problems`;
  - `WHY` and `WAY_ON` become the five choices.
- `src/operations/catalog/graph/_concepts.js`: `firmwareNodeAddresses()` and `isFirmwareNode(address)` (Decision 5), required lazily like `firmwareUuid`. Export both.
- `src/operations/catalog/rules/_wordTypes.js` (new):
  - `nextWordTypes({ json, keys, name })`, pure, giving `{ json, field, was, now }` or `{ why }` (Decision 2);
  - `writeWordTypes(tx, read, key, keys)`, giving `{ facts, field, was, now, added, letterOutOfDate, cacheOutOfDate }` or `null` when nothing is left to add.
  - It uses `N.whoseNode`, `M.jsonOf`, `F.writeCopies` and `X.MAX_JSON`. Like the rule, it opens nothing at load.
- `src/operations/catalog/rules/repair.js`:
  - `allowed`, `lockKey` and `S.lockNodes`;
  - step 8 dispatches on `fix.kind`;
  - step 9 filters by fixed id;
  - `FIXED` gains its fields;
  - the description changes (Decisions 3 and 6).
- `src/operations/catalog/rules/_rules.js`: `FINDING.fix`'s description.
- `docs/GRAPH_RULES.md` entry 12, the regenerated graph rule element, and `docs/GRAPH_OPERATIONS_CATALOG.md`'s repair row (Decision 6).
- `src/operations/changes.js`: the header comment.
- **For the Tester (Phase 3), not the Implementer:**
  - `test/operations/rules/word-types-check-and-repair.test.js`, `repair.test.js`, `word-types-hold-concept-keys.test.js` and `word-types-agent-through-cli.test.js` assert today that repair leaves these findings. They're re-aimed in Phase 3.
  - `nextWordTypes`' table (Decision 2) can be tested stack-free.
  - AC5's live case needs a scratch stack (`scripts/scratch-stack.sh`), with a tapestry element whose JSON is what `buildTapestryDraft` writes, made an element of tapestry, which reaches graph.
- **Branches:** staging only. No sandbox branch carries the operations.

## Amendment 1 (2026-12-11, story graph-operations-first-slice #106): one kind of fix

`rules repair` has one kind of fix now, `add-word-types`. The fix with no kind, `property-has-one-parent`'s, left `repair.js` with the input `firmwareOverride`, the refusal `firmware-concept` and a fix's `removed`, `firmwareOverride` and `letters` (ADR graph-operations-first-slice/0106 Decision 7). A repair locks the node each fix changes. What it does for `word-types-hold-concept-keys` is unchanged in every answer. The text above stays as it was decided.

## Out of scope

- The app's tapestry builder (the intake entry of 2026-12-06).
- Taking out keys no concept reaching the node gives.
- Firmware's own nodes and another author's (left, per the story).
- Rebuilding the derive step's cached copy (A10.36), and signing repaired nodes' letters (`export nostr`).
- A general rule-owned writer (Option B).
