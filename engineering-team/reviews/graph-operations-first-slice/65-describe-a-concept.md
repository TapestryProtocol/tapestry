# Review: Story 65, `graph describe-concept`, a concept's definition in one read

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging..02ae3d770` (four commits on `A10.10.a-describe-concept`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/describe-concept.test.js`: 19 passed, 0 failed. `describe-concept-agent-through-cli.test.js`: 2 passed.
- [x] The suites of the code that moved: `list-elements` 30, `list-elements-agent-through-cli` 2, `list-misfits` 25, `list-misfits-agent-through-cli` 1, `resolve` 22, `resolve-agent-through-cli` 2. Under `test/operations/export/`: `nostr` 15, `nostr-send` 24, `nostr-letters` 12, `nostr-links` 8, `nostr-own` 6, `nostr-agent-through-cli` 1, `nostr-shared-concepts` 6, `markdown-links` 10, and `nostr-live` skipped its 6 (it needs a scratch stack). All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once at the end: 1940 passed, 0 failed, 20 skipped.
- [x] Both new suites, required in one fresh process and run, leave `process.env` as they found it. The main suite also loads under `env -i`. `~/.tapestry` doesn't exist after any run.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0065, the design the story came from, and the readers the new file calls: `rolesOf`, `headersByKey`, `schemaOf`, `schemaProblem`, `treeOf`, `planFor`, `marksOf`, `enumeratedFieldsOf`, `conceptsReaching`, `nodesWithJson`, `jsonFrom`, `resolveOne`, `resolvePov` and `externalCliServer.js`.
- [x] 103 mutation runs, one at a time, each file restored by `git checkout` after its run: 93 mutations against the story's suites and the moved code's, then 10 of them again against the older suites alone. Section Mutations lists them. `git status` afterwards shows this file and nothing else.
- [x] Four probes outside the suites, on a copy of `HEAD` in a scratch folder: every seed concept described through the declaration with its reads recorded; the seed with five cases added by hand (finding 2, finding 5, Left 3); bot's schema with seven malformed field definitions (finding 1); and the old and new Cypher texts compared as strings.
- [ ] Nothing was run against Neo4j by the reviewer, and no Docker. ADR 0065's Measured is the builder's. Its numbers were checked against each other only.

## Spec and ADR adherence

- [x] **AC1, the answer.** The fourteen fields are there and validate against the declared result for seventeen answers (DC1). Each field's reader is the one the ADR's Decision 1 names.
- [x] **AC2, a ref.** A key, a name, a plural, an address and a padded name reach the same concept. `pov` is resolved first, then the ref from that point of view. One gap: nothing tests that a name is narrowed to concepts (finding 3, D51).
- [ ] **AC3, a broken concept is answered.** True for the ten reports the story names. False for a schema the property writes can't read: one such schema makes the read throw, and the others get a report that sends the agent to a write that refuses (finding 1).
- [ ] **AC4, caps.** Properties, sets, nodes above, elements, the sample and the schema document are capped as the story says, and the element count is exact. Two lists in the answer have no cap (finding 2). `under.more` and `MAX_UNDER` work and no test holds them (finding 3).
- [x] **AC5, refusals.** `unknown-concept` for a key that names nothing, a change entry or a tag; `not-a-concept` for a set, a superset and an element, with `concepts`; `unknown-pov` and the built-in ones. Each has a test that fails when the behaviour goes (D47 to D50, D55, D56, R01, R03, X01).
- [x] **AC6, a read that reaches agents.** `externalCliServer.js` serves the real catalog behind the real auth middleware and sign-in handlers, and sends every request through as forwarded traffic, so the CLI has to sign in. The agent is `clients/cli/bin/tapestry.js` with an admin's own key in a key file. `git diff --stat origin/staging..HEAD -- clients` is empty, and CX1 checks that no file under `clients/cli` names the read. DC15 compares the graph whole before and after and finds the signing spy empty.
- [x] **AC7, the moves change nothing.**
  - `list-elements`, `list-misfits`, `_misfits.js`: the count and page statements the old files built were evaluated from `origin/staging`'s source and compared as strings with `countOf` and `pageOf`, for all four walks. They are the same text, byte for byte. The parameters and the page arithmetic around them read the same in the diff. The older suites alone kill a changed count (W01b, W05b, W09b) and a page that loses its trust filter (W02b). They let through a page that reads one row too many (W04b), which `list-elements` hides by slicing; DC11 catches it.
  - `export nostr`: `refOf` in `resolve.js` is the old helper with `kind`, `pov`, `tail` and `absent` made arguments. `quoted` is the same expression as export's `quote`. Export passes no `pov` and no `kind`, so it takes the old branch. The export suites don't hold this (finding 6).
  - `resolve`: `resolveOne`, `candidatesOf` and `kindOf` are untouched. `refOf` is added below them.
  - `_concepts.js`: `rolesOf` returns one more key, `supersets`. Its two other callers, `describeConcept` and `conceptFacts`, read `nodes` and `uuid` only.
- [x] **`refusal.js`.** `concepts` is passed through only when `extra.concepts` is a list. A scan of every `refusal(` call under `src/` finds `concepts` in an extra in `describe-concept.js` alone, so no refusal that existed changes shape. `index.js` spreads `extra` into the body, which is how `concepts` reaches the CLI (CX2).
- [x] **Bounds.** The read runs 20 statements for a key, 23 for a name and 19 with `pov=everyone` on a concept with one set and nothing above, which matches Measured. Each superset among the listed sets adds none past the first, and each node above adds one. Which statements are capped and which aren't is finding 4.
- [x] **Measured adds up.** 150,000 + 30,000 + 20,000 is 200,000 kept, and the 2,000 by an unscored author are `leftOut`, 202,000 from everyone's. 202,000 elements at five hits each is 1,010,000, against 1,010,046 for the count and 1,010,646 for the page, whose extra 600 is three properties for each of 200 rows. 407,381 nodes less firmware's 3,245 is 404,136: two nodes an element and 136 more. 407,866 links less 3,714 is 404,152: two links an element and 152 more. Eight properties is create-concept's three and the five added. One set with 30,000 links is the first set, since the second hangs under it.
- [x] **`fieldsUsed`.** The sample is `pageOf` at `SAMPLE` with the trust test, so the first 200 by tapestryKey that the point of view keeps (D22). `declared`, `marked` and count 0 for a field declared and unused each have a killing mutation (D10 to D13). The JSON is read by `nodesWithJson` and `jsonFrom` with `keptIn` and `letter: true`. No seeded element is kept beside, so nothing tests the sections laid over (finding 3, D17).
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md` and `catalog/lifecycle/_seed.js` is empty. No person's name, task id or private path is in the added lines or the four commit messages.

## Findings

### Blocking

1. **A schema the property writes can't read is either not answered or answered with a remedy that doesn't work.** `schemaPart` calls `schemaProblem` and acts on `not-wrapped` alone. For `bad-type`, `bad-name`, `bad-description`, `bad-schema` and `schema-too-large` it reports nothing and hands the section to `planFor`, which the writes call only after `schemaProblem` passes.
   - A field defined as `null` (`"weird": null` under the concept's key) makes `planFor` throw `TypeError: Cannot read properties of null (reading 'properties')` at `_properties.js:265`. The route answers 500, so this broken concept isn't described at all.
   - The seed's own cat has a field with no type. Its answer has `treeInLine: false` and `tree-behind-schema`, whose text ends "The next property write (graph add-property, update-property, remove-property or set-schema) brings the tree in line." `graph add-property` on cat is refused 409 `unreadable-schema`. Only `set-schema` with a new schema works. DC5 checks one thing about cat, that `properties` is a list.

   Fix: when `schemaProblem` answers anything, keep the section out of `planFor`, leave `treeInLine` null and report it. `not-wrapped` stays as it is. The other codes get a report of their own, named as the writes name the refusal (`unreadable-schema`), with `schemaProblem`'s message and the one way on, `graph set-schema`. `fieldsUsed.declared` can still read the section's keys. Add the code to `PROBLEMS`, AC3, the ADR's table and the catalog row. Tests: cat reports it and not `tree-behind-schema`; a field defined as `null` is answered.

   Fixed: `schemaPart` reports any code of `schemaProblem`'s but `not-wrapped` as `unreadable-schema`, with `schemaProblem`'s message and `graph set-schema` as the way on. The section is still given to `fieldsUsed.declared`, and `planFor` is called only when `schemaProblem` finds nothing (`comparable`), so `treeInLine` is null and no `tree-behind-schema` follows. For a concept the writes don't change (another author's, or firmware's), both reports say so and name no write. The seed gives lamp a field defined as `null` (answered, `unreadable-schema` naming it). DC20 holds cat (its field named, `set-schema` and no `add-property`, `treeInLine` null), lamp, and beagle and cat made another author's. Calling `planFor` again (F1a), dropping the report (F1b) and always naming the writes (F1c) are each killed. `PROBLEMS`, AC3, the ADR's table and Decision 1, and the catalog row name the code.

2. **`fieldsUsed.fields` and `fieldsUsed.sections` have no cap, and the story, the ADR, the catalog row and the file's header say every list has one.** Each key under the concept's key in any sampled element becomes a row of `fields`, and each other top-level key a row of `sections`. One element with 3,000 keys under `bot` and 3,000 other top-level keys, added to the seed, gave 3,041 fields, 3,002 sections and an answer of 283,044 characters. With 200 sampled elements the answer is bounded only by the size of their JSON, and another author's elements count from `pov=everyone`. Three smaller lists are also uncapped: `problems` takes one `tangled-tree` for every tangled property, `under.listed[].concepts` takes every concept `conceptsReaching` finds, and so does the refusal's `concepts`.

   Fix: cap `fields` and `sections` (200 each would match the sample), keep every declared field, order the rest by count and then name, and add `fieldsMore` and `sectionsMore`. Report at most 10 tangled properties and say how many more, as `tree-behind-schema` does for paths. Cap the two `concepts` lists or say in the ADR that they aren't. DC11 gets a case for each.

   Fixed: `fieldsUsed` keeps every declared field and up to `MAX_FIELDS` (200) in all, the rest the most held first and then by name, with `fieldsMore`; `sections` up to `MAX_SECTIONS` (200) the same way, with `sectionsMore`. `fields` names `graph list-misfits`, the read that names each element whose fields the schema refuses. `tangled-tree` is reported for the first `MAX_TANGLED` (10), and one more report counts the rest. `under.listed[].concepts` holds up to `MAX_CONCEPTS` (50), with `conceptsMore`, and the refusal's `concepts` the same 50, its words counting the rest; both name `graph walk` by `IS_A_SUPERSET_OF` and `IS_THE_CONCEPT_FOR`, direction in. Only the first 50 are named, so only they are read by `headersByKey`. `problems` is then bounded: each other code is reported once. DC21 shrinks each cap in the child and checks each list and flag, crew's refusal included; ten mutations of the caps and flags (F2a to F2j) are killed. AC4, Decision 3 and the catalog row say the same.

### Non-blocking

3. **Twelve surviving mutations are behaviour the story states and no test holds.**
   - D51: `kind: 'concept'` changed to `'node'` in the call to `refOf`. AC2 says a name is narrowed to concepts. Seed a non-concept node named as a concept is, and check the name still describes the concept.
   - D02, D45: `under.more` forced false, and `MAX_UNDER` ignored. The seed puts one node above bot's superset and CAPS sets `MAX_UNDER` to 1. A second node above gives `count` 2, one listed and `more` true (the reviewer's probe did this).
   - D17: `keptIn` replaced by `'json-tag'`. Decision 6's "this instance's sections kept beside laid over" needs an element of another author with `tapestryOwnSections`, and a field counted from it.
   - D08: the `noJson` branch removed. An element with no json tag gives `noJson` 1 in the probe.
   - D15: the fall back to the tree's top level for `declared`. Stall has a tree and no schema; assert a declared field there.
   - D25: `schema.node` for a single schema node whose JSON can't be read.
   - D40: more than one primary property.
   - D34, D35: an old-shape property's description and type. Beagle's tree is old-shape and DC5 reads bot's only.
   - D37: `rootChanged` alone.
   - D14: a concept's key holding something other than an object.

   Fixed, each mutation rerun and killed (12 of 12). The seed adds: an element of agent's named agent (D51: `"agent"` still describes the concept); shelf, a set above bot's superset that no concept reaches, so bot's superset is under two nodes (D02, D45: DC7 lists both, DC11 one with `more`); hi's letter with this instance's bot section kept beside it, holding `besideField` (D17); an element with no json tag (D08) and one whose bot section is text (D14), both in DC9; tea house's one schema node holding JSON that doesn't parse (D25); cabin with a second primary property (D40); person's schema describing its section as its tree's root doesn't (D37). D15 is held by word, which has a tree and no schema, and D34, D35 by beagle's old-shape color and retired in DC5.

4. **Three of the caps are on the answer and the statements behind them read everything.** The ADR's Decision 3 and its Consequences name the count and the page as the costly reads. These are not capped either:
   - The property tree. `TREE_KEYS` has no `LIMIT`, and `treeOf` reads every property node within 33 levels whole, with its tags, before `MAX_PROPERTIES` cuts the list. The writes refuse a schema over 1,000 properties, so only a hand-made or imported tree gets there.
   - `marksOf` starts at the first set of the neo4j-property concept and reads every mark on the instance, then keeps this concept's.
   - `conceptsReaching` runs once for each listed node above, up to 50 reads, each an upward walk with no depth bound.
   - The schema document is read whole and then measured, and the 200 sampled elements' JSON is read whole.

   Fix: a paragraph in Decision 3 saying which caps bound the read and which bound the answer. A describe-only keys read with `LIMIT MAX_PROPERTIES + 1` would make the first one true.

   Left: Decision 3 now says which caps bound the statements (sets, the nodes above, the sample, and the concepts named, which are read for the first 50 only) and which are read whole and cut after, and a Consequences bullet gives the bound. None of the four is bounded in the read, because none is cheap to bound correctly. A `LIMIT` on the tree's keys takes an arbitrary part of the tree, so path order and the tangled test would be wrong for it; the writes refuse a schema past 1,000 properties, so only a tree made by hand or imported gets there. `marksOf` and `conceptsReaching` are shared readers whose statements other operations run. The schema and an element's JSON can only be measured once read, and the element writes cap each at 1,000,000 characters.

5. **`sampled` still can't be squared with the counts.** The ADR's difference 5 says `withSection` and `noJson` were added for that. An element with JSON and no object under the concept's key is counted in none of `unreadable`, `noJson` and `withSection`: android's R2 in the seed, and any element whose section is a string. The probe had 13 sampled against 1 + 1 + 9. An element that goes between the page and the JSON read is skipped the same way. Fix: add `noSection`, or say in the field's description that the three don't add up to `sampled`.

   Fixed: `noSection` counts an element whose JSON holds no object under the concept's key, and an element that went between the page and the JSON read is counted in `noJson`. `sampled`'s description says the four add up to it, and DC9 checks that they do (one unreadable, one with no JSON, two with no bot object). Not counting `noSection` (F5) is killed. The ADR's Decision 6 and difference 5 say the same.

6. **The export suites don't hold export's words after the move.** Run against `nostr`, `nostr-letters`, `nostr-send`, `nostr-agent-through-cli` and `resolve` alone, these survive: the tail dropped from the refusal (R04b, E01), the quoted ref cut at 8 characters (R07b), `input` dropped from the refusal (R10b), the tag and change-entry tests dropped from the confirming read (R01b, R02b), and a name resolved from everyone's point of view (E03). DC18 pins the words from the new suite, through `refOf` called directly with export's tail. Nothing calls `export nostr` with a key that names no node and reads the refusal. Fix: one case in `nostr.test.js` for that refusal, whole, and one for a name only everyone's point of view counts.

   Fixed: EN16 in `nostr.test.js` calls `export nostr` with a padded key that names no node and reads the refusal whole, with a tag's key and a change entry's (`unknown-ref`, naming the input), and with `cat`, which only alice's nodes carry (`unknown-ref` from the owner's point of view). Rerun against the export suites and `resolve` alone, E01, E03, R01b, R02b, R07b and R10b are killed; R04b is E01's mutation, and is killed with it.

7. **Prose that the code doesn't back, or that reads wrong.**
   - AC4, the catalog row and the declaration's header say each capped list names the read that pages it. `properties` and `fieldsUsed` name none, and no read pages either.
   - ADR Context 3: "`list-misfits` copies neither" and then says it wrote both statements again. It copied both.
   - Test plan, DC14: "an unscored pubkey `unknown-pov`". Any pubkey but the owner's is refused, scored or not.
   - ADR Consequences: "200,000 nodes and their authors". Measured visits 202,000.
   - `propertiesPart`'s comment says it returns `recs`. It returns `tree`.
   - The `tangled-tree` report reads `"door" (…) it hangs under 2 nodes`: a name and then "it". The words are the property writes' refusal's, copied. A colon after the label mends both.
   - `no-schema`'s message quotes the concept's name (`"stall" (…)`, `schemaOf`'s label) and every other report doesn't.

   Fixed, each of them. The header, AC4, the catalog row and Decision 3 say each capped list says when it is cut and names the read that pages it where there is one, and that none pages the properties, `fieldsUsed`'s counts or `problems`. Context 3 says `list-misfits` copied both. DC14's line in the test plan says a pubkey other than the owner's. Consequences says 202,000 elements, every one and its author. `propertiesPart`'s comment says `tree`. The `tangled-tree` report has a colon after the label. `no-schema` swaps `schemaOf`'s quoted label for the label the other reports use, and DC10 checks tea house's begins `tea house (`; leaving the quote (F7) is killed.

8. **One concept gets its name from two places.** `sets.listed[].concept.name` is `coalesce(h.tapestryValue, h.name)` from the node. `under.listed[].concepts[].name` is the `names` tag's singular from `headersByKey`. They agree in the seed and can differ on an imported header. Fix: read both through `headersByKey`.

   Fixed: DC1's third read returns the concept's key only, and both lists take the name from `conceptNames`, the names tag's singular through `headersByKey`. DC7 checks android's name; a name not read that way (F8) is killed.

9. **Small copies and one dead branch.** `asCount` left `list-elements.js` and `list-misfits.js` and is now in both `_walk.js` and `describe-concept.js`. `quoted` in `resolve.js` is export's `quote`, which stays in `nostr.js` for its other refusals. `requireHeader`'s own `unknown-concept` can't be reached once `refOf` has confirmed the node, except by a deletion between the two reads (R02 survives for that reason). With no superset the count statement still runs and the page doesn't (D20).

   Fixed: `asCount` is exported by `_walk.js`, and this read takes it from there. `nostr.js` imports `quoted` from `resolve.js` as its `quote`, so there is one copy. With no superset neither the count nor the page runs. Left: `requireHeader`'s `unknown-concept`, because it is reached when the node goes between `refOf`'s read and the label read; its comment now says so, and R02 survives for that reason.

### Left

1. A concept `graph create-concept` made and no property write has touched reports `tree-behind-schema` (the ADR's difference 6). Every new concept then starts with a problem in its answer. The ADR says so plainly; whether that should be a problem or a plain fact is the owner's call.
2. Nothing here ran on Neo4j. The fake runs `COUNT { }` by matching paths; that Neo4j reads a degree for it is Measured's 18 hits.
3. A set no concept reaches is refused `not-a-concept` with "No concept's class thread reaches it." and an empty `concepts`. The probe saw it; no test has the case.

   Fixed with finding 3's seed: DC13 refuses shelf and checks the words and the empty `concepts`.
4. Two survivors are older than this story. L05: `list-elements` counting with `direct` ignored passes its suite. N03: `_misfits.js` reading one row past its chunk passes `list-misfits`'.
5. Three survivors change nothing an answer shows: W06 (`pageOf`'s guard on its limit), R05 (the owner's point of view read for a key too, one read more), D58 (a sampled element gone before its JSON is read).
6. R08: a ref's white space is trimmed in export's refusal words, and no test passes a padded key that names nothing.

   Fixed with finding 6: EN16 passes one, and R08 is killed.

## Mutations

Ids: D in `describe-concept.js`, W in `_walk.js`, R in `resolve.js`'s `refOf`, X in `refusal.js`, C in `_concepts.js`'s `rolesOf`, L in `list-elements.js`, N in `list-misfits.js` and `_misfits.js`, E in `export/nostr.js`, F in `pathCypherFake.js`. A trailing b is the same mutation run against the older suites alone.

First pass, 93 mutations, each against the new suites and the suites of the file it is in.

Killed (71): D01, D03 to D07, D09 to D13, D16, D18, D19, D21 to D24, D26 to D33, D36, D38, D39, D41 to D44, D46 to D50, D52 to D57; W01 to W05, W07 to W09; R01, R03, R04, R06, R07, R09, R10; X01; C01, C02; L01 to L04; N01, N02, N04; E02; F01.

Survived (22): D02, D08, D14, D15, D17, D25, D34, D35, D37, D40, D45, D51 (finding 3); E01, E03 (finding 6); R02, D20 (finding 9); L05, N03 (Left 4); W06, R05, D58 (Left 5); R08 (Left 6).

Second pass, 10 runs against the older suites alone (`list-elements`, `list-misfits` and their agent suites for W; the export suites and `resolve` for R).

Killed (4): W01b, W02b, W05b, W09b.

Survived (6): W04b (AC7 above); R01b, R02b, R04b, R07b, R10b (finding 6).

After the fixes, by the builder, each run against the same suites (the new suites for D and F, the export suites and `resolve` alone for E and R), each file restored after its run.

Killed (37 of 37): D02, D08, D14, D15, D17, D25, D34, D35, D37, D40, D45, D51 (finding 3); F1a to F1c (finding 1); F2a to F2j (finding 2); F5 (finding 5); F7 (finding 7); F8 (finding 8); E01, E03, R01b, R02b, R07b, R10b (finding 6); R08 (Left 6). F1a calls `planFor` whatever `schemaProblem` finds, F1b drops the `unreadable-schema` report, F1c names the writes for every concept; F2a to F2j each drop one cap or flag of finding 2, or the most-held order.

Still surviving: R02 (finding 9, left), and W04b, L05, N03, W06, R05 and D58 as the review left them.

## Verdict

**PASS WITH FIXES**

Findings 1 and 2 block the merge. Finding 1 is a 500 on one kind of broken concept and a wrong way on for another, in the read whose purpose is to describe broken concepts. Finding 2 is an answer with no bound on two of its lists, against a claim made in four places. Both are small changes in `describe-concept.js` with a test each. Finding 3 is tests, and D51 is the one to write first. Findings 4 to 9 are sentences, one count and tidying. The moves are clean: the statements are the same text, and no refusal that existed changed.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, findings 1 and 2 fixed as above, with findings 3 and 5 to 9 and Left 3 and 6. Finding 4 is left with the bound in the ADR, and Left 1, 2, 4 and 5 stand as the review wrote them. The fixes haven't been read by a second reviewer, and the pull request's CI is still to come.
