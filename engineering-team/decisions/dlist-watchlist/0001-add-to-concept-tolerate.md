# ADR 0001: `graph add-to-concept --tolerate` — the write collects rules 7 and 10's findings instead of throwing them, answers them in `tolerated`, and records each as a `misfit-tolerated` change

**Status:** Accepted
**Date:** 2026-12-05
**Story:** `engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`

## Context

Story dlist-watchlist #1 asks for an input, `tolerate`, on `graph add-to-concept`. With it, the owner or an admin adds a node to a concept even when the node's JSON, as the call would leave it, doesn't fit the concept's schema (`invalid-fields`) or holds a value an enumerated field doesn't allow (`value-not-allowed`). The call answers and records every problem instead of refusing (AC1, AC2). Without it, nothing changes, except that the refusal names `tolerate` (AC3). `no-schema` and every other refusal stay refusals (AC3). Each tolerated add is findable through `graph history` (AC4), and the rulebook, BIBLE §10, `/docs` and both CLIs say so (AC5).

**Orientation.** The local stack is down (`/api/concept-graph/summaries` answers nothing on :8080 or :7778), so I followed AGENTS.md §2's fallback ladder. The one concept the change touches is `39998:<TA>:graph-rule`, whose elements are made from the rulebook by `node src/firmware/graph-rules.js`. Its handle should be checked again against a live graph. The rest is source.

**How the write checks a misfit today** (`src/operations/catalog/graph/add-to-concept.js`):

- The declaration's guards are `element-fits-schema` and `enumerated-value-allowed`, each with `items: () => []` (`:93`). The write path (`src/operations/write.js:53–56`) runs them over no items, so it finds nothing. They are declared so that their refusals reach `/docs` and the listing for agents (ADR graph-operations-first-slice/0022 Decision 1).
- `apply` builds the JSON it would store (`view`, `:196`) and, whenever the call changes that JSON, runs the two rules itself, in step 9 (`:205–214`):
  - `Sch.checkElements(read, [{ concept, json: view, record }])` throws the first finding of rule 7. For one item and one concept there is at most one: `invalid-fields` or `no-schema`. A call that writes no section, only keys added to `wordTypes`, adds `M.say.memberMisfit` to an `invalid-fields` message (`:209–210`).
  - Only if rule 7 passes, `Sch.checkRule(read, 'enumerated-value-allowed', [...])` throws rule 10's first finding.
- `checkElements` and `checkRule` (`src/operations/catalog/graph/_schemas.js:305–331`) call `rule.violations(items, read)` and throw `refusal(found[0].code, message, { rule })`. The structured parts of a finding are dropped when it is thrown:
  - rule 7's carry `problems`, `[{ path, message }]`, each problem one ajv error in words (`src/operations/rules/element-fits-schema.js:96–97`);
  - rule 10's carry `field` (its place under the concept's key), `values` and `source` (`src/operations/catalog/graph/_enumerations.js:342–350`).
- A finding's `message` already caps its list at twenty, then says how many more (`_schemas.js` `listProblems`, `MAX_LISTED = 20`).
- The answer's `concepts` (`X.CONCEPTS`, `_elements.js:548`) already gives the named concept's verdict, `fits: false` with every rule-7 problem, from `Sch.fits` (`add-to-concept.js:122–131, 266`). So AC1's "the verdict says it doesn't fit" holds as soon as the write goes on.
- The change entry is built at `:254–261`: `membership-added`, `section-added` (with `property: 'tapestryOwnSections'` for a node kept beside), `tag-added`, `field-changed` for `wordTypes`, and the marks' copies. `changes.js`'s `keysOf` puts each change's `concept` into the entry's keys, so `graph history --node <concept's tapestryKey>` finds every entry that names the concept (`history.js`, "the entries whose changes name that node").
- **A precedent for an override input.** `rules repair` takes `firmwareOverride: { schema: { type: 'boolean', default: false } }`, described as "--firmwareOverride true on a command line" (`src/operations/catalog/rules/repair.js:72`). Its fix records `firmwareOverride: true` in its change (`changes.js` CHANGE), and the CLI coerces the flag by the input's schema. `export nostr`'s and the removals' `dryRun` follow the same shape.

**Constraints.**

- Without `tolerate`, every call must behave as it does today, refusals included (AC3). That is ADR graph-operations-first-slice/0022 Decision 8, step 8, and its Amendments 3 and 4.
- The rulebook's entries are the one source of each rule's wording. A stack-free test fails while firmware's graph-rule element files differ from what `node src/firmware/graph-rules.js` makes from them (`test/graph-rule-firmware.test.js`, `test/firmware-element-sync.test.js`).
- **Principle 3: filter at view time.** Whether a node fits is a verdict that changes as the node, the schema and the enumerated sources change. It is not stored on the node.
- **Principle 4: neo4j is the definitive self.** A tolerated add is an ordinary graph write: it lasts a reinstall, a restore and a re-import, as any add-to-concept does (story graph-operations-first-slice #22, AC9).

## Options considered

### Option A — A `tolerate` input on add-to-concept; step 9 collects the two rules' findings instead of throwing them (chosen)

Under `tolerate: true`, step 9 asks each rule for its findings rather than for a refusal. A finding whose code is `invalid-fields` or `value-not-allowed` is kept, and any other finding (`no-schema`) is thrown as today. Rule 10 runs even when rule 7 found a misfit, so the answer lists every problem. The write then goes on through step 10 as any add does. The kept findings go into a new answer field, `tolerated`, and into one `misfit-tolerated` change each in the entry. Without `tolerate`, step 9 is today's code; only its two refusals gain a sentence naming `tolerate`.

- **Pros.**
  - It touches one write and one helper module.
  - The existing guards, refusals, locks and step order are unchanged.
  - It follows `firmwareOverride`'s shape.
  - The verdict lives where it already does: in the answer's `concepts`, in the derive step's `graphContext.parentJsonSchemas`, and, for an add, in its change entry.
- **Cons.** The JSON as a reader gets it can fail the schema of a concept the node is in. That was already true of imports (D15), so readers handle it already.

### Option B — Tolerance in the write path, for every write that declares the two rules

Give the write path a generic `tolerate` input that turns a guard's `invalid-fields` or `value-not-allowed` into a report, for every write that declares those guards: create-element, update-node, create-set and add-to-concept.

- **Pros.** Every element write could tolerate at once.
- **Cons.**
  - The guards run with empty items, so the write path never sees these findings: each write runs the rules itself inside `apply`. The path would need a new contract with every `apply`.
  - The owner chose add-to-concept alone (story, Out of scope), and create-element staying strict is how the adopt tool's path 1 works: a strict own element when the item fits.
  - It is four writes' worth of tests and docs for a need one write has.

### Option C — Mark each tolerated node, so that a list read finds the misfits

Besides adding it, put the tolerated node in a "needs fixing" set, or set a property such as `tolerated: true` on it, so that `graph list-elements` or a search finds every misfit.

- **Pros.** It is one read away, with no change to `graph history`.
- **Cons.**
  - It stores a subjective, changing verdict on the node: what principle 3 rules out.
  - The mark is wrong as soon as the node is fixed, the schema changes, or an enumerated source gains the value, and nothing clears it.
  - The owner chose change entries for now (story, open question 3). The view-time answer, `rules check` running rule 7 over a concept's elements, is a later story.

## Decision

We chose **Option A**. It gives the one write the owner asked for the behavior he asked for, and leaves every other write, and add-to-concept's own default, exactly as they are. The verdict stays where the graph already keeps verdicts, with nothing new to go stale. We trade away tolerance on create-element, update-node and create-set, which the owner chose to keep strict, and a stored "misfit" mark, which principle 3 rules out.

### Decisions

1. **The input.** `tolerate: { schema: { type: 'boolean', default: false }, description: "true: add the node even when its JSON doesn't fit the concept's schema (invalid-fields) or holds a value an enumerated field doesn't allow (value-not-allowed), and list every problem in tolerated and in the change entry (--tolerate true on a command line); false by default. A concept with no schema to check against is still refused (no-schema), and so is every other refusal" }`.
   - Read as `inputs.tolerate === true`, as `repair.js:95` reads `firmwareOverride`.
   - `repeatKey` stays `['node', 'concept', 'set']`. A repeat answers `already-element` from step 6, before step 9, whatever `tolerate` says, so the flag doesn't make two calls different writes.

2. **What it lets through.** The tolerable codes are exactly `invalid-fields`, from rule 7, and `value-not-allowed`, from rule 10, in one frozen list in add-to-concept, `TOLERABLE`. `no-schema` is never tolerated. Every refusal before step 9 runs as today, whatever `tolerate` says: `unknown-node`, `unknown-concept`, `tag-node`, `made-elsewhere`, `reserved-key`, `not-a-set`, `not-in-class-thread`, `unreadable-json`, `name-in-use`, `bad-fields`, the length limit at `:198`, `bad-name`, `no-superset` and `not-installed`. Those run in steps 1–8, so step 9's change can't reach them.

3. **Step 9 under `tolerate: true`.** Whenever the call changes the JSON it keeps (`jsonChanged || ownChanged`, as today):
   1. `found7 = await Sch.findingsOf(read, 'element-fits-schema', items)`. If any finding's code isn't in `TOLERABLE`, throw the first such one as `checkElements` would.
   2. `found10 = await Sch.findingsOf(read, 'enumerated-value-allowed', items)`, run whether or not `found7` is empty. All of its findings are `value-not-allowed`, so all are kept.
   3. The kept findings, rule 7's first, become `tolerated` (Decision 5) and the entry's `misfit-tolerated` changes (Decision 6).

   A call that changes no JSON (a set's link and its tags alone) runs no rule, as today, so `tolerated` is `[]`.

4. **Step 9 without `tolerate`.** The same code as today, in the same order: rule 7 throws, and rule 10 runs only once rule 7 passes. A thrown `invalid-fields` or `value-not-allowed` gets one more sentence at the end of its message, `M.say.tolerateWayOn()`: "The same call with tolerate: true adds the node anyway and records every problem in its change entry." This comes after `memberMisfit`'s words when those are added. Its code, status and `rule` stay as they are, and `no-schema`'s message is unchanged.

5. **The answer.** A new required field, `tolerated`, an array, `[]` whenever nothing was tolerated: no `tolerate`, a node that fits, a repeat, or a call that changed no JSON. Each item is a kept finding:
   - `{ rule, code, message, problems }`;
   - `rule`: `element-fits-schema` or `enumerated-value-allowed`;
   - `message`: the finding's own words, the refusal's text, capped at twenty problems;
   - `problems`: `[{ path, message }]` in `X.PROBLEM`'s shape. For rule 7 that is the finding's `problems`, all of them. For rule 10 it is one problem, `{ path: finding.field, message: finding.message }`, since a rule-10 finding is about one field and already names each value and why.

   `note` gains one sentence when `tolerated` isn't empty: the node was added with tolerate, its JSON doesn't fit what `<concept label>` expects (the problems are in `tolerated`), and `graph history --node <concept key>` finds the entry. The result's description, and its `required` list, take `tolerated`.

6. **The change entry.** Each kept finding adds one change after the others: `{ change: 'misfit-tolerated', node: key, concept: concept.key, rule, problems }`, with the same `problems` as the answer.
   - `src/operations/changes.js`'s CHANGE gains `problems`: an array of `{ path, message }`, defined there rather than required from `_elements.js`, as CHANGE's other shapes are. Its description: for a misfit tolerated, each problem as the answer's `tolerated` lists it.
   - `rule`'s description widens to: "For a repair, the rule whose violation the change fixed; for a misfit tolerated, the rule whose refusal tolerate set aside".
   - `concept` is set, so `keysOf` files the entry under the concept, and `graph history --node <concept>` and `--node <node>` both find it (AC4).
   - No new history filter. A reader who wants only tolerated adds filters the page's `changes` by `change: 'misfit-tolerated'`.

7. **`findingsOf` in `_schemas.js`.** `findingsOf(read, name, items)` finds the rule named `name`, runs `rule.violations(items, read)`, and returns the findings with `rule` set on each. It throws "the rule … isn't loaded" as the other two do. `checkElements` and `checkRule` are rewritten over it, with the same throws, so the three can't drift. The module header's table gains its line.

8. **The declaration's words.** `description` gains a paragraph after the one on rule 4: what `tolerate` lets through, what it never lets through, where the problems go (`tolerated`, the change entry, `graph history --node <concept>`), and that fixing a tolerated node later is the epic's story 2. For a node kept beside, the only way today is a removal, then an add with the fields, while the node is in another concept too. `summary` is unchanged. `/docs` and the listing for agents are made from the declaration (ADR graph-operations-foundation/0004), so AC5's third bullet follows.

9. **The written rules.**
   - **`docs/GRAPH_RULES.md` §7, `element-fits-schema`.**
     - *Kind* gains: "An element the owner or an admin adds with `graph add-to-concept`'s `tolerate` is reported, never refused, as an import's is: the owner's principle `tolerance` (2026-12-01), 'add it now, reconcile later'."
     - *Refuses or reports* gains, after `invalid-fields`: "`graph add-to-concept` with `tolerate: true` adds the node instead, and lists every problem in its answer's `tolerated` and in a `misfit-tolerated` change of its entry; `no-schema` is still refused."
     - *Enforced by* names add-to-concept's tolerate. *Source* adds this ADR.
   - **§10, `enumerated-value-allowed`.** The same three changes, for `value-not-allowed`.
   - **Regeneration.** Run `node src/firmware/graph-rules.js` to remake firmware's graph-rule element files from the new text, and commit them in the same change. `--check` and the stack-free tests then pass.
   - **BIBLE §10's Intentional Violations** gains a bullet: "**Tolerated misfits** — an element the owner or an admin added with `graph add-to-concept --tolerate true` although its JSON doesn't fit its concept's schema, kept to be fixed later; its change entry lists every problem (the owner's principle `tolerance`; story dlist-watchlist #1)." Rule 4's MUST stays: it says what a fully realized element is, and the bullet names a sanctioned exception, as the list's other bullets do.
   - **`docs/GRAPH_OPERATIONS_CATALOG.md`**, add-to-concept's row, gains a clause: "with `tolerate`, a node that doesn't fit is added and its problems recorded".

10. **No TIP.** ADR graph-rules/0001's consequences say a change to a rule touches "the TIP that argues for the change, and the rulebook entry". This change leaves each rule's *Says* as it is. It changes how one write enforces them, which the owner decided on 2026-12-05 under his principle. Carrying `tolerance` into the protocol's docs as a whole (it amends graph-rules/0001 Decision 7) starts on Loom as a decision proposal and is outside this ADR.

## Consequences

- **What this enables.** The adopt tool's path 2: `import nostr`, then `graph add-to-concept --node <imported> --concept <watched> --tolerate true`, for an item whose shape doesn't fit. Vinney's "Dutch" can join rabbit breed with its missing `description`, and its `word` block if the schema asks for one, recorded.
- **Misfits accumulate.** They are added on purpose and found through `graph history --node <concept>`, filtered by `misfit-tolerated`. The entries are history: a tolerated node fixed later still has its old entry, so the current state is the node's verdict. That verdict is in the answer's `concepts` on any later add-to-concept, and in `graphContext.parentJsonSchemas` once the derive step runs. A check that lists a concept's misfits today, `rules check` running rule 7 over a concept's elements, which it skips now as `no-scan`, is a later story.
- **Fixing a tolerated node.** One of this instance's own nodes is fixed with `graph update-node`, which checks the section it changes whole, so one call must fix every problem of that section. A node kept beside has no path while the concept is its only one: update-node refuses it, and remove-from-concept refuses its last concept. That is story 2.
- **What it constrains.** `tolerated` joins the answer's required fields. A client that checks the answer's schema strictly sees a new field. The external CLI prints answers as they come, so it needs no change.
- **The owner's instance.** david.tapestry.ninja's graph-rule elements lag the rulebook: 6 of 12 on 2026-12-01. The owner edits firmware in the graph and doesn't reinstall it from the repository (2026-12-05), so his copies of entries 7 and 10 keep their old text until he edits them. The behavior doesn't read those texts.
- **Firmware reinstall required?** No. No concept definition changes. The regenerated graph-rule element files change only two rules' wording, and nothing reads that wording to decide a write.

## Implementation notes

- **`src/operations/catalog/graph/_schemas.js`**
  - Add `findingsOf(read, name, items)` (Decision 7). Rewrite `checkElements` and `checkRule` over it, with no change in what they throw.
  - Export it, and add its line to the header table.
- **`src/operations/catalog/graph/add-to-concept.js`**
  - `inputs.tolerate` (Decision 1). `const TOLERABLE = Object.freeze(['invalid-fields', 'value-not-allowed'])`.
  - Step 9 branches on `inputs.tolerate === true`.
    - The tolerate branch is Decision 3. Throwing a non-tolerable finding reuses the refusal `checkElements` would make: `refusal(f.code, f.message, { rule: f.rule })`.
    - The default branch is today's lines 205–214. The catch appends `M.say.tolerateWayOn()` to both tolerable codes (Decision 4). Today's catch only rethrows rule 7's. Wrap the `checkRule` call so that rule 10's `value-not-allowed` gets the sentence too.
  - Step 11: `tolerated` in both answers. The `already-element` answer at `:146` gets `tolerated: []`. Add the `misfit-tolerated` changes (Decision 6) and the note's sentence (Decision 5).
  - Result schema: `tolerated` with its item shape (`rule`, `code`, `message`, `problems: { type: 'array', items: X.PROBLEM }`), added to `required`.
  - The description paragraph (Decision 8). The file's header comment names story dlist-watchlist #1 and this ADR.
- **`src/operations/catalog/graph/_memberships.js`:** add `say.tolerateWayOn()`.
- **`src/operations/changes.js`:** add `problems` to CHANGE, and widen `rule`'s description (Decision 6). Add the misfit-tolerated sentence to the header comment's list of change shapes.
- **`docs/GRAPH_RULES.md` §7 and §10, `BIBLE.md` §10, `docs/GRAPH_OPERATIONS_CATALOG.md`:** as Decision 9. Then run `node src/firmware/graph-rules.js` and commit the element files it rewrites under `firmware/versions/v1.0.0/concepts/graph-rule/elements/`.
- **For the Tester** (Phase 3 writes these; listed here so the plan covers each decision):
  - The add-to-concept suite, `test/operations/graph/add-to-concept.test.js`, against its existing fixtures:
    - a tolerated misfit on one of the instance's own nodes (a required field missing): `outcome: added`, its `tolerated`, the `concepts` verdict, the entry's `misfit-tolerated`, and `graph history --node <concept>` finding it;
    - the same on a node kept beside, with no `fields`, its letter unchanged;
    - a tolerated `value-not-allowed`, alone, and together with an `invalid-fields`;
    - `tolerate: true` on a node that fits, giving `tolerated: []`;
    - `tolerate: true` against a concept with no schema, still refused `no-schema`;
    - `tolerate: true` with a name other than the node's, still refused, as one example of a refusal before step 9;
    - a repeat after a tolerated add, giving `already-element` with `tolerated: []`;
    - both refusals without `tolerate`, each message ending in the way-on sentence;
    - a call that writes no section, only `wordTypes`, tolerated.
  - The re-import case (AC2's last sentence) where the suite already re-imports a letter.
  - `findingsOf` in `element-schemas.test.js`.
  - The CLI's `--tolerate true` coercion, wherever the internal CLI's flag coercion is tested.
  - The rulebook and firmware-sync suites, which pass once the files are regenerated.
- **AC5's live check:** on a scratch stack (`scripts/scratch-stack.sh`), as story graph-operations-first-slice #22's AC9 ran. An admin agent with its own key, through the external CLI, adds a peer's item that lacks a required field: refused without `--tolerate`, added with it, then found through `graph history`.
- **Branches.** A feature, not a security fix: it ships to staging through the usual PR. No other long-lived branch needs a port. david.tapestry.ninja gets it when the hosted instances next take staging's changes.

## Out of scope

- `tolerate` on create-element, update-node, create-set and the property operations (Option B). update-node took it in ADR 0002, and create-element in ADR 0006, by the owner's ruling of 2026-12-15.
- Filling in a tolerated node's fields later: story dlist-watchlist #2.
- A check of a concept's elements against rule 7 as they stand: a later story for `rules check`.
- A filter in `graph history` by change type.
- The adopt tool and its trigger: later stories of this epic.
- Carrying the principle `tolerance` into the protocol's docs as a whole, and the amendment of ADR graph-rules/0001 Decision 7: on Loom, a decision proposal.

## Amendment 1 (2026-12-05, at Review) — a tolerated finding's words, the rules' names, and the owner's copies

Review round 1 (`engineering-team/reviews/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`, Blocking 1 and 2, Non-blocking 4) found three things this ADR got wrong. The owner approved fixing them on 2026-12-05.

1. **Decision 5: a tolerated finding's words leave out "Nothing changed."** Rule 10's refusal (`_enumerations.js`, `say.notAllowed`) ends with the sentence "Nothing changed.", as most refusals do. Decision 5 took "the refusal's text" whole. Under `tolerate` that sentence is false: the node was added, and the entry that records it is history, never rewritten. So `toleratedOf` drops a closing "Nothing changed." from the finding's `message` before using it, both as `tolerated[].message` and as rule 10's one problem's `message`, and so in the `misfit-tolerated` change. Only a closing sentence is dropped, never words inside the message, so a value quoted in it stays whole. Rule 7's `invalid-fields` message has no such sentence and is unchanged. The refusal without `tolerate` is unchanged too: there, nothing did change.
2. **Decision 8: the declaration names the two rules by name, never by number.** The description numbers rules as BIBLE §10 does ("BIBLE §10, rule 4: the rule `element-fits-schema`"), and in that numbering rule 10 is "Concept slugs MUST be locally unique", as five other operations already publish (`_concepts.js`'s slug description). The rulebook's numbers (7 and 10) are a second numbering. So the description's tolerate paragraph and the result's `tolerated` descriptions name the rules `element-fits-schema` and `enumerated-value-allowed`, the names the answer's `rule` carries, and say no "rule 10". Code comments and this ADR keep the rulebook's numbers, which don't reach `/docs` or the agent listing.
3. **Consequences, "The owner's instance": corrected.** The operations refuse to edit a graph-rule element (`_elements.js` and `_memberships.js`, `madeElsewhere`): a rule is changed in the rulebook and installed by firmware. So the owner's copies of rules 7 and 10 keep their old text until a firmware install, not "until he edits them", and until then `rules list-rules` shows the new words and reports the two rules `installed: differs`. The behavior still doesn't read those texts, so no reinstall is required.
