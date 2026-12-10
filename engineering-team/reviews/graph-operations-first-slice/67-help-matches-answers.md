# Review: Story 67, each operation's help says what its answer holds, by the answer's own keys

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 532082dd7..d9ecb6423` (the story's three commits, on `origin/staging`'s merge of pull request #287).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/help-matches-answers.test.js`: 7 passed, 0 failed. `test/operations/graph/create-element.test.js`: 40 passed. `test/operations/rules/check-brain.test.js`: 66 passed. `test/operations/rules/repair.test.js`: 16 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once: 2,041 passed, 0 failed, 20 skipped, the builder's count. No suite timed out.
- [x] `~/.tapestry/lmdb` doesn't exist after any run.
- [x] The reviewer read the whole diff, the story, its test plan, the new suite, and the code the changed helps describe: `checkElements`, `throwFindings`, `checkRule`, `tolerateFindings`, `findingsOf` and `problemOf` in `_schemas.js`, the rule `element-fits-schema`, `elementJson` and the check of `fields` in `_elements.js`, `conceptNodes` in `_concepts.js`, the handlers of `rules repair` and `lifecycle upload-backup`, and the declared result of every operation whose help changed.
- [x] `rules check-brain`'s description at `532082dd7` and at `HEAD` were read side by side, each of the old text's 86 sentences found in the new. Every backticked word and every number of the old text is in the new one; the words that left are "finding" and "findings".
- [x] 90 mutation runs, one at a time, each file restored by `git checkout` after its run. Section Mutations lists them. `git status` afterwards shows this file and nothing else.
- [x] Five probes outside the suites: every declaration's top-level lists and how its help names each; every brace in every help, read and skipped; each handler's answer literal against its declared result; `graph create-element` on a schema that limits `name`'s length, and with `fields` that give a different name (finding 1), each run inside its suite on a change put back afterwards; and each shape in a help compared by hand with the part of the answer it describes.
- [ ] Nothing was run against Neo4j or a live instance, and no Docker. Nothing in the story reads or writes the graph differently.

## Spec adherence

- [ ] **AC1, lists by their keys.** The twelve helps now name `copies`, `skipped`, `filledIn`, `partOf`, `letterOutOfDate` and `fixed` in backticks, and each sentence is true of its handler: `copies` and `skipped` are what the element writes answer, `filledIn` is the property writes' list, `fixed` and `left` are `rules repair`'s. `rules check`, `check-brain`, `repair` and `list-rules` say violation in every text the declaration holds, and `_rules.js`'s item schema does too. `graph describe-concept` gives each set's element count "in `links`". No key changed. Two things fall short: `docs/GRAPH_OPERATIONS_CATALOG.md` still says findings in those four operations' rows (finding 2), and HM1 passes 34 of the 100 lists on a plain word (finding 3).
- [x] **AC2, shapes by their keys.** All 32 shapes HM2 reads name keys their answers have, and by hand each names keys of the part it describes. `lifecycle restore`'s outer shape, which HM2 doesn't read, is true too: its eleven keys are the declared result's eleven. `lifecycle upload-backup` declares `offlineMs`, an integer, and its handler answers it from the backup's manifest. What HM2 can't see is finding 4.
- [ ] **AC3, `invalid-fields` names its input.** For the six cases whose problems are in the section the refusal has `input: fields`, and for the one in `word.wordTypes` it has none; its words, `rule` and status are as before. `no-schema`, `bad-fields` and `value-not-allowed` are unchanged. One case names the wrong input (finding 1), and "no other refusal changes" has no test for the other writes (finding 5).
- [x] **AC4, a new concept's schema.** The paragraph is true of `conceptNodes`: the schema requires the concept's key alone, the section requires `name`, `slug` and `description`, each a string, and `x-tapestry.unique` is `name` and `slug`. `elementJson` fills `name` and `slug`, so a call with no `description` in `fields` is refused `invalid-fields` (CE20's beagle-missing). "No write checks the mark" is true: nothing under `catalog/graph` refuses on `x-tapestry.unique`. HM6 reads the schema from `conceptNodes` itself and fails when it changes (F03, F04, F10). It holds the help's words loosely (finding 8).
- [x] **AC5, `check-brain` in parts.** 27 paragraphs, the longest 169 words; the old text had four, the longest 960. Every fact, code, rule, input, counted thing and caveat of the old text is in the new one. Three sentences read less clearly where they now sit (finding 7). The longest paragraph of any description is `graph adopt`'s, 335 words.
- [x] **AC6, held by a test.** The suite loads the catalog in a child, as the routes do, and walks all 51 declarations. `git diff --stat 532082dd7..HEAD -- clients test/external-cli.test.js` is empty. Findings 3, 4, 6 and 8 are what the suite lets through.
- [x] **`inputOf` changes no other refusal.** `checkElements` has four callers: `create-element`, `create-set`, `add-to-concept` and `update-node`. Only `create-element` passes `inputOf`. With none, `throwFindings` builds `{ rule }` and nothing else, the object it built before. `checkRule` and `tolerateFindings` don't take it, so `value-not-allowed` and a refusal tolerate doesn't save are untouched. `no-schema` has no `problems`, so `create-element`'s own function answers null for it.
- [x] **The section test.** A problem's `path` is ajv's instance path with dots, or "the element's JSON" at the root. A required field left out has the section's own path, the concept's key, which the test takes (H04). A problem at the root, such as the "then" a schema's condition fails, is outside it, so fido's refusal names no input; so would a schema that requires another top-level key. The rule hands over every problem, not only the 20 its words name, so "every" is over all of them. A refusal with problems in both places would name no input, by the code; no test makes one (finding 5).
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/operations/brain-rules`, `src/firmware`, `firmware`, `docs`, `clients`, `test/external-cli.test.js` and `catalog/lifecycle/_seed.js` is empty. No person's name, task id or private path is in the added lines or the three commit messages.

## Findings

### Blocking

1. **A problem at the section's `name` or `slug` is refused with `input: fields`, and `fields` can't mend it.** The story's second choice rests on "`fields` may give them too". It may only repeat them: `_elements.js` refuses `fields` that give a `name` or `slug` other than the one the name gives (`bad-fields`, "Leave name out of fields, or give the same one"). So when a concept's schema asks more of `name` or `slug` than text, the refusal sends the agent to an input that can't fix the call. Seen on the suite's gadget concept with `maxLength: 5` put on `name`, and a call with sound `fields`:

   `gadget.name must NOT have more than 5 characters`, `code: invalid-fields`, `input: fields`.

   The input at fault is `name`. A concept `graph create-concept` makes can't reach this, since its schema asks only that both be text; one whose schema `graph set-schema` wrote can, with a `maxLength` or a `pattern` on either. The story exists so that `input` names the input at fault, and this is the one case where it now names another.

   Fix: in `create-element.js`, a problem whose path is `<key>.name` or `<key>.slug` (or below either) isn't one `fields` mends. Name `name` when every problem is one of those, `fields` when every problem is elsewhere in the section, and no input for a mix or for anything outside the section. Say so in the description and in the story's second choice. Tests: a schema with a limit on `name` answers `input: name`; one that breaks `name` and a field answers no input.

   Fixed: `create-element.js` sorts each problem by its path. One at `<key>.name` or `<key>.slug`, or below either, is the name's; one elsewhere under `<key>` is the fields'. The refusal names `name` when every problem is the name's, `fields` when every one is the fields', and no input otherwise. The description gives the three cases in one sentence, and AC3 and the story's second choice say the same. CE61 runs on two concepts the suite makes with `graph create-concept`. `graph set-schema` refuses on this suite's seed, because the property nodes it makes are elements of firmware's property concept and the seed gives that concept no JSON schema. So CE61 writes each schema into its concept's JSON schema node, as the seed writes its own. On gizmo, whose schema gives `name` a `maxLength` of 8 and `slug` a pattern of letters only, CE61 checks four calls: a name too long (`input: name`), a name too long whose slug misfits too (`name`), a name too long with a `size` of the wrong type (no input), and the `size` alone (`fields`). CE60's regex now holds the whole sentence. Six mutations die (see Mutations): H01, H01n, H05, H17, H18 and H19.

### Non-blocking

2. **`docs/GRAPH_OPERATIONS_CATALOG.md` still calls them findings.** The rows of the four rules operations say "finding" eleven times: `list-rules` once ("fixes some of its findings"), `check` once ("Each finding has a `subject`"), `check-brain` eight times and `repair` once. The story's first choice says the catalog's rows already say violations. The `check` and `repair` rows do in places; the `check-brain` row says violation once. An agent or a person who reads the catalog and then `--help` meets the two words the story set out to make one. Fix: say violation in those four rows, leaving `list-misfits`' `findings`, which is its answer's key.

   Fixed: the four rows say violation in all eleven places, and the `list-misfits` row is unchanged. The story's first choice now says the rows said violation in some places and finding in eleven others. Nothing else in the catalog changed.

3. **HM1 takes any whole-word occurrence of the key, so an unrelated word names a list.** 34 of the 100 top-level lists are named in their help only as a plain word, with no backticks and no shape. For most the word does describe the list ("the links taken out", "each relationship removed"). For some it doesn't:
   - `graph search`'s `words`: the help says "found by the words in their names", and the result's description calls the list "what was searched for".
   - `graph remove-property`'s `removed`: the description says "the answer is removed all the same" and "a removed field's place", and the result's description calls the list "the properties taken out".
   - `graph update-node`'s `changed` ("is changed in its JSON") and `import nostr`'s `crowded` ("too crowded to read whole") are close to the same.

   A new list called `left` added to `graph create-element`'s result passes with no help written, because the description says "a field left out" (A12). A list declared `type: ['array', 'null']` isn't walked at all (A11). Fix: have HM1 ask for the key in backticks or in a shape, add the key to the helps that then fail as the twelve were done, and count a schema that can be an array as a list.

   Fixed: HM1 takes a key only in backticks or as a key of a shape the help gives, and counts any schema whose `type` is or holds `array`. 37 lists failed it. Each now has its key in backticks in its result's description, beside the words that already described it: `reports` and `letters` (export nostr), `items` (adopt), `nodes` and `relationships` (delete-concept, delete-set), `concepts` and `relationships` (delete-node), `properties` and `problems` (describe-concept), `tags`, `concepts` and `problems` (describe-node), `entries` (history), `elements` (list-elements, list-misfits), `relationships` (list-relationships), `marks` (map-fields), `concepts` and `letters` (move-element), `links`, `left` and `concepts` (remove-from-concept), `removed` (remove-property), `candidates` (resolve), `matches` and `words` (search), `changed` (update-concept, update-property), `changed` and `concepts` (update-node), `nodes` (walk, seed-firmware), `events`, `graphs` and `crowded` (import nostr) and `rules` (list-rules). delete-set's description gains "each node that went or would go", since it didn't mention `nodes` at all. A11 and A12 die.

4. **HM2 reads less than it seems to.**
   - A shape inside a shape hides the outer one. The reader's pattern takes the innermost braces only, so of `lifecycle restore`'s `{ restored, safetyBackup, graph: { transaction, counts }, … }` it reads `{ transaction, counts }` and never the other ten keys. A made-up key added to the outer shape passes (B04).
   - A key is looked for anywhere in the answer, at any depth. `{ id, name, why }` for `notRun` still passes after `notRun`'s `why` is renamed in the schema, because `notJudged` has a `why` (B05b), and `{ rule, why, kind }` for `notJudged` passes because a violation's `subject` has a `kind` (B06). A renamed key is caught only when no other part of the answer has the old name.
   - An item it can't read is dropped without a word. `{ bogus?, id, … }` passes (B07), and one bracket in a shape, `{ bogus[], id, … }`, skips the shape whole (B11). The five braces skipped today are code (`{source: 'b-tag'}` three times, two JSON Schema examples), so nothing true is skipped now.

   Fix: read braces with their nesting; check a shape in a result's description against the top-level keys, and any other shape against one object of the answer that has all its keys; take a trailing `?` off a key; and fail on a shape that can't be read unless it is on a short list of code examples.

   Fixed: HM2 reads each brace group with the groups nested in it, and splits items at commas outside braces and `<placeholders>`. A key may end in `?`, which is taken off. A shape in the result's description is held to the answer's top-level keys. Any other shape is held to one object of the answer that has all its keys, and a nested shape to the object under its key. A group that isn't `key`, `key?`, `key: value` or an ellipsis fails the test, unless it is one of four listed code examples: `{source: 'b-tag'}`, the two JSON Schema examples and `{}`. The walk reads 32 shapes and 100 lists today. B04, B05b, B06, B07 and B11 die. Left 2 (shapes inside the result schemas' own descriptions) stands.

5. **AC3's "no other refusal changes" is held for `create-element` only, and its own test has no mixed case.**
   - With `checkElements` changed to name `fields` for every caller, the suites of `add-to-concept`, `add-to-concept-tolerate`, `update-node` and `create-set` all pass (H08). The story puts those writes' `input` out of scope, and nothing would say if it crept in.
   - `every` changed to `some` passes (H01): no case has a problem in the section and one outside it. The suite's dog schema ties `word.wordTypes` to the breed and refuses nothing else, so it can't make one as it stands; a schema with that condition and a required field would.
   - The prefix test without its dot passes (H05): no case has a top-level key that begins with the concept's key.
   - CE60 asks the description for `` `invalid-fields` ``, `` `input` `` and `` `fields` `` in that order within a sentence. A sentence that says the opposite passes (H17).

   Fix: one assertion in each of the three other suites that an `invalid-fields` body has no `input`; a mixed case in CE60; and a regex that holds "when every problem is in the concept's section".

   Fixed: AT57 (`add-to-concept`), TT9 (`add-to-concept-tolerate`), UN20 (`update-node`) and CS29 (`create-set`) each assert that their `invalid-fields` body has no `input`, and H08 dies on all four. CE61 has the mixed cases. wor is a concept whose key, `wor`, begins the word block's, and its schema asks the word block for a wordType no set gives. A problem in wor's word block alone names no input, which kills H05. A problem in wor's section together with one in its word block names no input, which kills H01, and gizmo's name-and-size case covers the mix within the section. CE60's regex holds the whole sentence, so H17 dies.

6. **Nothing holds the words of `rules repair`'s refusals.** AC1 says the words that name an id say a violation's id. With "a finding's id" put back in `repair.js`'s `bad-target` message, or in `_rules.js`'s `unknown-violation` message, the new suite, `repair` and `check` all pass (D04, D04b). HM4 reads the declared `when` of each refusal, which is a different text. HM4's check of the result's description is `/violations/`, which the sentence "how many violations there are" satisfies with the key's backticks gone (D06); HM1 has the same hole there. Fix: an assertion in `repair.test.js` that neither refusal's words say finding, and the backticked key in HM4's test of the result.

   Fixed: RP13 in `repair.test.js` reads the words of all three `bad-target` refusals and both `unknown-violation` refusals. Each must say "a violation's id" and never say finding. HM4 asks for `` `violations` `` in backticks in the result's description. D04, D04b and D06 die.

7. **Three sentences of `check-brain`'s description lost their footing in the move.**
   - "The three kept entries count in `notJudged` `key-shared` the same way". In the old text "the same way" followed the sentence about R3 to R9 that says how: once a check, a node once however many ways it is reached. That sentence is now five paragraphs up, after three paragraphs about other rules. Say the way again, or name the paragraph.
   - "A fresh install of firmware v1.0.0 breaks none of R4, R7 and R9" is in R4's paragraph alone. A reader who looks up R7 or R9 by its paragraph, which is the point of the third choice, doesn't meet it. Put it in the shared paragraph, or in each.
   - "R3, R4, R5, R6, R7 and R9 share these." opens a paragraph whose next sentence is about R3, R4, R5 and R7 only. Start with what the four share and then what the six do.

   Nothing is false. `scope`'s own description says a concept header's key runs a concept, and "What it takes" says "`graph` … or a node's tapestryKey", as the old text did; a clause there would help the kept entries' "a concept or a node" make sense.

   Fixed, each of them, with every fact kept. The kept entries' paragraph says they count `key-shared` "as R3, R4, R5, R6, R7 and R9 do, once a check and a node once however many ways it is reached". R7's and R9's paragraphs end with the fresh-install sentence, as R4's does. The shared paragraph opens with what R3, R4, R5 and R7 share, then says "Each violation of R3, R4, R5, R6, R7 and R9 gives `node` and a way on". "What it takes" says a concept header's key stands for that concept. The longest paragraph is 169 words. The story's third choice names these joins.

8. **The suites would let these help texts go.**
   - `check-brain`: the paragraph on what the three kept entries count in `notJudged` can be deleted whole (G12); so can "A fresh install … breaks none of R4, R7 and R9" (G08) and "`node` is null on the violations of R0, R2 and R8" (G20). The test plan says CB15 and CB66 hold each word and code the description said. They hold many: seven other deletions were caught by them and not by HM7 (G06, G09, G13, G15, G17, G19, G21).
   - HM7's "a paragraph for each rule" passes for R3 with R3's own paragraph gone, because the shared paragraph begins "R3, R4, …" (G06; CB15 caught it). Its test of the list of 15 is `includes`, so "R1" taken out of the list passes on "R10" (G05).
   - HM6: "`name`, `slug` and `description` are required" can lose `description`, since the word comes again later in the paragraph (F02); "must give a `description`" can become "may leave `description` out" (F07); and the example key `coffeeHouse` can be wrong (F09), though the test builds that concept and has its key.

   Fix: in HM7, find each rule's paragraph by its opening "R3, " or "R3: " and match the list's ids as whole words; add the three sentences to CB15's list; in HM6, match the required fields in one clause, hold "must give", and compare the example with the key the child printed.

   Fixed: HM7 matches each id in the list of 15 as a whole word. It finds each built rule's paragraph by its id followed by a comma or a colon, and not by a list of rules (`^R3[,:] (?!R\d)`). CB15 now holds "`node` is null on the violations of R0, R2 and R8" and the kept entries' `key-shared` sentence, and it checks that R4's, R7's and R9's paragraphs each hold the fresh-install sentence. HM6 asks for "`name`, `slug` and `description` are required, each text" in one clause and for "its `fields` must give a `description`". It also asks for the example "(`coffeeHouse` for a concept named coffee house)", with the key the child built. G05, G06, G08, G08b, G12, G20, F02, F07 and F09 die.

9. **`upload-backup`'s `offlineMs` is declared and nothing checks it is answered.** With `offlineMs` taken out of the handler's answer, the new suite and `upload-backup.test.js` pass (K02). AC2's words are "declares the `offlineMs` it answers", and HM2 holds the first half. Fix: one assertion in `upload-backup.test.js` that the answer has an integer `offlineMs`.

   Fixed: U2 asserts that the answer's `offlineMs` is an integer equal to the uploaded backup's manifest. K02 dies.

### Left

1. No test holds any operation's answer to its declared result. A key added to `create-element`'s answer and not to its schema passes its suite and the new one (K01), and so does one added to `upload-backup`'s (K03). A static read of every `data: { … }` literal under `catalog/` found no undeclared key today. A walk that validates each suite's answers against the declaration is a story of its own, and this story's Background is a fair argument for it.
2. The 226 braces in the result schemas' own descriptions aren't read by HM2. `--help` doesn't show them; /docs does. `check-brain`'s `[{ rule, why, count }]` with a made-up key passes (B09).
3. `lifecycle seed-firmware`'s `rulesCheck` answers `rules check`'s violations under the key `findings`, and its help says findings. That agrees with the story's rule, the key's own word, and renaming a key is out of scope. The same things now have two names across two operations.
4. `throwFindings` asks `inputOf` about the first finding only, while with `every` the words join them all. No caller passes both today. A line in its comment would stop the next one.
5. H09 and H10 change nothing an answer shows: a `no-schema` finding has no `problems`, and an `invalid-fields` the rule makes has at least one.
6. Nothing here ran on Neo4j or through the CLI against a live instance.

## Mutations

Ids: A against HM1, B against HM2, C against HM3, D against HM4, E against HM5, F against HM6, G against HM7, H in `create-element.js` and `_schemas.js`, K in handlers' answers. Each ran against `help-matches-answers`, except: D04 with `repair` too, D04b with `repair` and `check`; G05, G06, G08, G09, G12, G13, G15, G17, G19, G20 and G21 with `check-brain` too; H against `create-element`, but H08 against `add-to-concept`, `add-to-concept-tolerate`, `update-node` and `create-set`, H11 against `create-element`, `add-to-concept` and `update-node`, and H17 with the new suite too; K01 with `create-element`, K02 and K03 with `upload-backup`.

90 runs, 63 killed and 27 survived.

| Id | Mutation | Result |
|---|---|---|
| A01 | `repair`: `` `fixed` `` out of the description and the result | killed, HM1 |
| A02, A03 | `create-element`: `` (`copies`) ``, then `` (`skipped`) ``, out | killed, HM1 |
| A04, A14 | `enumerate`, `update-property`: `` (`filledIn`) `` out | killed, HM1 |
| A05 | `describe-node`: `` (`partOf`) `` out | killed, HM1 |
| A06 | `seed-firmware`: `` (`letterOutOfDate`) `` out | killed, HM1 |
| A07, A08 | `update-node`, `remove-from-concept`: `` (`copies`) `` out | killed, HM1 |
| A15 | `add-to-concept`: `` (`skipped`) `` out | killed, HM1 |
| A09 | `describe-node`: a new list `extras` in the result, no help | killed, HM1 |
| A10 | `check`: the result's `violations` renamed, the help left | killed, HM1 |
| A11 | `describe-node`: a new list declared `['array', 'null']` | survived (finding 3) |
| A12 | `create-element`: a new list `left` in the result, no help | survived (finding 3) |
| B01, B02 | `upload-backup`: `offlineMs` undeclared; declared a number | killed, HM2 |
| B03 | `check`: `severity` added to the violation's shape | killed, HM2 |
| B08 | `list-backups`: a made-up key in `{ backups, next }` | killed, HM2 |
| B12, B13 | `upload-backup`: `warnings`, then `format`, added to its shape | killed, HM2 |
| B05 | `check-brain`: `{ id, name, why }` to `{ id, name, reason }` | killed, HM2 |
| B04 | `restore`: a made-up key in the outer shape | survived (finding 4) |
| B05b | `check-brain`: `notRun`'s `why` renamed in the schema, the help left | survived (finding 4) |
| B06 | `check-brain`: `{ rule, why, count }` to `{ rule, why, kind }` | survived (finding 4) |
| B07 | `check`: `bogus?` added to the violation's shape | survived (finding 4) |
| B11 | `check`: `bogus[]` added to the violation's shape | survived (finding 4) |
| B09 | `check-brain`: a made-up key in `notJudged`'s schema description | survived (Left 2) |
| C01, C02 | `describe-concept`, `check`: a paragraph padded past 400 words | killed, HM3 |
| D01 | `check`: "Each finding comes as" | killed, HM4 |
| D02 | `_rules.js`: "The finding's id" in the item schema | killed, HM4 |
| D03 | `_rules.js`: "a finding's id" in `unknown-violation`'s `when` | killed, HM4 |
| D05, D10 | `list-rules`: "findings" in the description; in the schema | killed, HM4 |
| D07 | `check`: `` `violations` `` out of the description | killed, HM4 |
| D08 | `check`: `found` no longer says violations | killed, HM4 |
| D09 | `repair`: "A finding's id" in the input `violation` | killed, HM4 |
| D11 | `check-brain`: "a finding's id" in `notRun`'s schema | killed, HM4 |
| D04 | `repair.js`: "a finding's id" in `bad-target`'s words | survived (finding 6) |
| D04b | `_rules.js`: "a finding's id" in `unknown-violation`'s words | survived (finding 6) |
| D06 | `check`: `` (`violations`) `` out of the result's description | survived (finding 6) |
| E01 | `describe-concept`: "in `links`" out | killed, HM5 |
| F01 | `create-concept`: the schema paragraph out | killed, HM6 |
| F03, F04, F10 | `_concepts.js`: `description` not required; `slug` not unique; `description` an integer | killed, HM6 |
| F05 | `create-concept`: "each a number" | killed, HM6 |
| F06 | `create-concept`: `graph set-schema` out | killed, HM6 |
| F08 | `create-concept`: `x-tapestry.unique` out | killed, HM6 |
| F11 | `create-concept`: "at the top of its JSON" for "under the concept's key" | killed, HM6 |
| F02 | `create-concept`: `description` out of the required three | survived (finding 8) |
| F07 | `create-concept`: "may leave `description` out" | survived (finding 8) |
| F09 | `create-concept`: the example key made `coffee-house` | survived (finding 8) |
| G01 | `check-brain`: `notRun`'s and `complete`'s paragraphs joined | killed, HM7 |
| G02 | `check-brain`: R1's two paragraphs joined, 248 words | killed, HM7 |
| G18 | `check-brain`: a paragraph padded to 209 words | killed, HM7 |
| G03, G04 | `check-brain`: `limit` out of "What it takes"; `stopped` out of "What it answers" | killed, HM7 |
| G06b, G14 | `check-brain`: R6's paragraph out; word-types' paragraph out | killed, HM7 |
| G07 | `check-brain`: "Paging:" out | killed, HM7 |
| G10 | `check-brain`: "Each entry in `violations`" | killed, HM7 |
| G06 | `check-brain`: R3's paragraph out | killed, CB15 only |
| G09 | `check-brain`: the `no-address` sentence out | killed, CB15 only |
| G13 | `check-brain`: the `dead-link` paragraph out | killed, CB15 only |
| G15 | `check-brain`: the shared `cannot-run` paragraph out | killed, CB66 only |
| G17 | `check-brain`: what `--takeAll` also does, out | killed, CB66 only |
| G19 | `check-brain`: "R0 doesn't yet list keys two nodes share" out | killed, CB15 only |
| G21 | `check-brain`: "It reports only" out | killed, CB15 only |
| G05 | `check-brain`: R1 out of the list of 15 | survived (finding 8) |
| G08 | `check-brain`: "A fresh install … breaks none of R4, R7 and R9" out | survived (finding 8) |
| G12 | `check-brain`: the kept entries' `notJudged` paragraph out | survived (finding 8) |
| G20 | `check-brain`: "`node` is null on the violations of R0, R2 and R8" out | survived (finding 8) |
| H02, H13 | `create-element`: `fields` for every `invalid-fields` | killed, CE60 |
| H03 | `create-element`: never an input | killed, CE60 |
| H04 | `create-element`: a path that is the section's own no longer counts | killed, CE60 |
| H06 | `_schemas.js`: `inputOf` never asked | killed, CE60 |
| H07 | `_schemas.js`: `input: fields` on every refusal `throwFindings` makes | killed, CE60 |
| H11 | `_schemas.js`: `checkRule` names `fields` too | killed, CE60 |
| H12 | `create-element`: the sentence about `input` out of the description | killed, CE60 |
| H01 | `create-element`: `every` to `some` | survived (finding 5) |
| H05 | `create-element`: the prefix test without its dot | survived (finding 5) |
| H08 | `_schemas.js`: `checkElements` names `fields` for every caller | survived (finding 5) |
| H17 | `create-element`: the description says `fields` whatever the problem | survived (finding 5) |
| H09 | `create-element`: the test of the code dropped | survived (Left 5) |
| H10 | `create-element`: the test for an empty list dropped | survived (Left 5) |
| K02 | `upload-backup`: `offlineMs` out of the answer | survived (finding 9) |
| K01 | `create-element`: an undeclared key in the answer | survived (Left 1) |
| K03 | `upload-backup`: an undeclared key in the answer | survived (Left 1) |

After the fixes, by the builder, each mutation made again on `d2f2c7d49` and run against the same suites as above. H01n, H18 and H19 are new: H01n turns the name test's `every` into `some`, H18 drops the name test, and H19 counts a problem at `name` or `slug` as the fields'. G08b drops the fresh-install sentence from R7's paragraph. Each file was restored by `git checkout` after its run.

Killed (27 of 27): A11, A12 (HM1); B04, B05b, B06, B07, B11 (HM2); D06 (HM4); D04, D04b (RP13); F02, F07, F09 (HM6); G05 (HM7); G06 (HM7 and CB15); G08, G08b, G12, G20 (CB15); H01, H01n, H05, H18, H19 (CE61); H17 (CE60); H08 (AT57, TT9, UN20 and CS29); K02 (U2).

Still surviving: B09 (Left 2), H09 and H10 (Left 5), K01 and K03 (Left 1), as the review left them.

## Verdict

**CHANGES_REQUESTED**

One finding blocks the merge, and its fix is small. Finding 1: the story gives `invalid-fields` an `input` so an agent knows which input to change, and for a problem at the section's `name` or `slug` it names one that can't change it. The fix is a few lines in `create-element.js`, a sentence in its description and two tests. Finding 2 is eleven words in four rows of the catalog. Findings 3, 4, 6 and 8 are about how tightly the new suite holds the helps to the answers: it catches today's twelve gaps and a new list or a stray key in a flat shape, and it lets through a list named by an unrelated word, a nested shape, a key renamed where another part of the answer keeps the name, and three of `check-brain`'s paragraphs. Finding 5 is three assertions and one case, finding 7 three sentences, finding 9 one assertion. The help texts themselves are true to the code everywhere but finding 1's sentence, and `check-brain`'s description lost nothing in the split.

## Next

- [ ] The story's status stays `In review` until finding 1 is fixed and read again. The other findings can be fixed in the same round or filed.

## Fixes, by the builder

Findings 1 to 9 are fixed as each one's Fixed note says, in `46bef4856` (the failing tests) and `d2f2c7d49` (the fixes). Left 1 to 6 stand as the review wrote them. After the fixes, `node test/operations.test.js` ran once in full: 2,042 passed, 0 failed, 20 skipped, one more than the review's count, CE61. `scripts/harness-lint.sh` is clean, and `~/.tapestry/lmdb` doesn't exist after any run.

- [ ] The verdict above stands, and the story stays `In review`, until a reviewer reads these fixes again, as Next asks for finding 1.

## Second read

**Reader:** a Claude agent acting as second Reviewer. It wrote none of the diff and none of the fixes.
**Date:** 2026-12-09
**Diff:** `git diff 6f79f6bfb..bd56fbd9d` (the builder's three commits after the review).

### What was checked

- [x] The suites, each run alone: `help-matches-answers` 7 passed, `create-element` 41, `check-brain` 66, `repair` 16, `check` 11, `upload-backup` 10, `add-to-concept` 60, `add-to-concept-tolerate` 19, `update-node` 46, `create-set` 35; 0 failed and 0 skipped in each. `scripts/harness-lint.sh` is clean. `~/.tapestry/lmdb` doesn't exist after any run. The full `node test/operations.test.js` wasn't run again; 2,042 passed is the builder's count.
- [x] **Finding 1, fixed.** A problem's `path` is ajv's instance path with its slashes turned to dots (`problemOf` in `_schemas.js`), so a problem at the section's name has the path `<key>.name`, and a required field left out has the section's own path, `<key>`. `inputOf` takes a path that is a place or begins with the place and a dot. So `<key>` and `<key>.size` are the fields', `<key>.name` and `<key>.slug` and anything below them are the name's, and `word.wordTypes` is neither for a concept keyed `wor`. A field called `nameplate` is the fields', since `<key>.nameplate` doesn't begin `<key>.name.`. The description's sentence, AC3 and the story's second choice each give the same three cases as the code. One edge is Left 7 below.
- [x] **CE61's setup is sound, and the test plan says what it does.** `graph set-schema` was run on the suite's seed for gizmo with CE61's schema: it answers 409 `no-schema`, because firmware's property concept has no JSON schema node on this seed, as the Fixed note says. CE61 makes both concepts with `graph create-concept` and swaps the document inside each JSON schema node's json tag, keeping the rest of the tag. The rule then reads the schema the way it reads any concept's. The test plan's AC3 row says the schemas are put in the JSON schema nodes and why.
- [x] **Findings 3 and 4, fixed.** HM1 asks for the key in backticks or as a key of a shape, and counts a type that holds `array`. HM2 reads nested braces, holds a result description's shape to the top-level keys and any other to one object of the answer, takes a trailing `?` off, and fails on a brace it can't read. Its list of code has four entries, and each is in a help today: `{source: 'b-tag'}` in three, `{}` in two, and the two JSON Schema examples in `graph update-property`. A new help that shows JSON in braces will fail HM2 until its brace is added to that list; the failure names the brace. See Left 8 for HM1's floor.
- [x] **The 37 keys added to 24 result descriptions.** Each addition is the key in backticks, in parentheses after the words that already described the list; `git diff --word-diff` shows no other word changed, but for `graph delete-set`. Seventeen operations were read against their result schemas' own descriptions of those keys: export nostr, adopt, delete-set, delete-concept, delete-node, remove-from-concept, remove-property, search, update-node, update-property, map-fields, move-element, import nostr, seed-firmware, list-misfits, walk and list-rules. Each key sits beside words that describe its list. `graph delete-set`'s "each node that went or would go (`nodes`)" is its schema's "Each node that went, or would go, as it was".
- [x] **Finding 7, fixed.** The word diff of `check-brain`'s description shows five changes. Three add words: the clause on a concept header's key, and the fresh-install sentence in R7's and R9's paragraphs. One replaces "the same way" with how R3 to R9 count `key-shared`. One drops the opener "R3, R4, R5, R6, R7 and R9 share these." and turns "Each of R3's … violations gives" into "Each violation of R3, R4, R5, R6, R7 and R9 gives". No fact left. 27 paragraphs, the longest 169 words.
- [x] **Finding 2, fixed.** The word diff of `docs/GRAPH_OPERATIONS_CATALOG.md` is eleven words in four rows, each "finding" or "findings" made "violation" or "violations". `list-misfits`' row is unchanged.
- [x] **Findings 5, 6, 8 and 9, fixed**, by the mutations below.
- [x] **Hard rules.** `git diff --stat 532082dd7..HEAD` over `src/operations/rules`, `src/operations/brain-rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js`, `clients` and `test/external-cli.test.js` is empty. No person's name and no private path is in the added lines or the commit messages. The task id in the catalog's `check` and `repair` rows was there before the branch.

### Mutations, by the second reader

28 runs, one at a time, each file restored by `git checkout` after its run. All 28 were killed. An id ending in n or c is new in this read.

| Id | Mutation | Killed by |
|---|---|---|
| A11, A12 | as the review's | HM1 |
| A16n | `graph search`: `` (`words`) `` made `(words)` | HM1 |
| A17n | `graph delete-set`: `` (`nodes`) `` out | HM1 |
| B04, B06, B07 | as the review's | HM2 |
| B14n | `lifecycle restore`: the nested shape made `graph: { transaction, restored }`, a key of the outer object | HM2 |
| B15n | `rules check`: `id: [text]` in the violation's shape | HM2, unreadable |
| B16n | `lifecycle upload-backup`: `transaction`, a key of a deeper object, added to its shape | HM2 |
| D04, D06 | as the review's | RP13; HM4 |
| G05 | as the review's | HM7 |
| G08b, G12 | as the builder's and the review's | CB15 |
| G08c | `check-brain`: the fresh-install sentence out of R9's paragraph | CB15 |
| H01, H01n, H05, H18, H19 | as the review's and the builder's | CE61 |
| H20n | `create-element`: a problem at the slug no longer the name's | CE61 |
| H21n | `create-element`: a path equal to a place no longer under it | CE60 and CE61 |
| H22n | `create-element`: a problem at the name no longer the name's | CE61 |
| H23n | `create-element`: `fields` for a mix | CE60 and CE61 |
| H08 | as the review's | AT57, TT9, UN20 and CS29 |
| K02 | as the review's | U2 |

### Left, by the second read

7. A schema whose section refuses `name` or `slug` outright, with `additionalProperties: false` and no `name` among its properties, is refused with `input: fields`. ajv reports that problem at the section's path, so `inputOf` reads it as the fields'. Seen on a third concept put beside CE61's two: `` `prb.name` isn't a field the schema takes ``, `input: fields`. No input mends it, since every element's section has a name; such a schema fits no element at all. The answer ought to name no input. Fix, when it is wanted: give each problem the field it is about, and sort by that.
8. HM1's floor is `lists >= 100`, and the catalog has 100 lists today, no more. Taking a list out of any answer fails HM1 with "read 99" until the number is lowered. HM2's floor of 30 has two to spare.
9. No test has a problem below `<key>.name`, such as a schema that asks `name` to be an object. The code takes it as the name's.

### Verdict after the second read

**PASS WITH FIXES**

Finding 1 is fixed: the refusal names `name`, `fields` or no input as the description, AC3 and the second choice say, and CE61 holds each case. Findings 2 to 9 are fixed as their notes say, and nothing the fixes changed broke a fact in a help. Left 1 to 9 stand.

## On PASS

- [x] Story `**Status:**` flipped to `Done`. Findings 1 to 9 are fixed and read again by a second reviewer. The pull request's CI is still to come.

## Left 7 to 9, by the builder

`6db32223c` adds the failing tests, `978d9d4ea` fixes Left 7 and `e6abd29ff` fixes Left 8. Left 9 needed no change to the code, only the CE61 case in `6db32223c`. The verdict after the second read stands, and the story stays `Done`.

- **Left 7.** `_schemas.js` keeps a note beside each problem in a `WeakMap`, never inside it: ajv's keyword and the field the problem names, so `<key>.name` for a `name` the section doesn't take. `checkElements` hands these notes to `inputOf` as a second argument, one per problem in the problems' order. No other operation passes `inputOf`, so no other answer or refusal changes, and a problem is still `{ path, message }`. `create-element`'s `inputOf` gives no input when the section doesn't take `name` or `slug`, since every element's section holds both. For every other problem, it reads the place from the field the problem names. A `required` field is then `<key>.<field>` where it was `<key>`, which is still the fields'. The description, AC3, the second choice and the test plan's AC3 row each say so in the same words. CE61 makes three more concepts, each with its schema put in its JSON schema node as CE61's first two are: `prb`, whose section doesn't take a name (no input), `prs`, whose section doesn't take a slug (no input), and `obj` (Left 9). gizmo's section no longer takes fields it doesn't list, and a field `fields` gave that it doesn't take names `fields`. CE61 also checks that `problemOf` gives `path` and `message` alone, with `path` the section's for a field not taken. CE60 asks the description for the new sentence.
- **Left 8.** HM1's floor is 80 of today's 100 lists, and HM2's is 24 of today's 32 shapes. Each still fails a walk that reads nothing (L8a, L8b below).
- **Left 9.** `obj`'s schema asks the name to be an object, and the refusal names `name`, as the code reads a problem at the section's name. A problem below `<key>.name` can't arise: the name in the JSON is always text, since `fields` may only repeat it (`bad-fields`), and ajv finds nothing below a string. So the `startsWith` half of the name's test is held by no case, and L9a survives.

`create-element` 41 passed, `help-matches-answers` 7, `add-to-concept` 60, `add-to-concept-tolerate` 19, `update-node` 46, `update-node-shared` 13, `update-node-beside` 27, `create-set` 35 and `element-fits-schema` 11. Each ran alone with 0 failed and 0 skipped. `node test/operations.test.js` ran once in full: 2,042 passed, 0 failed, 20 skipped. CE61 grew new assertions, not new tests, so the count is the same as before. `scripts/harness-lint.sh` is clean, and `~/.tapestry/lmdb` doesn't exist after any run.

13 mutations, one at a time, each file restored by `git checkout` after its run:

| Id | Mutation | Killed by |
|---|---|---|
| L7a | `inputOf`'s test for a section that doesn't take name or slug taken out | CE61 |
| L7b | `inputOf` reads each problem's `path` and ignores the notes | CE61 |
| L7c | `throwFindings` passes `inputOf` no notes | CE61 |
| L7d | `problemOf` keeps no note | CE61 |
| L7e | the test looks for `name` alone, not `slug` | CE61 |
| L7f | every field the section doesn't take names no input | CE60 and CE61 |
| L7g | every problem at `name` or `slug` names no input, whatever its keyword | CE61 |
| L7h | the field put inside the problem, as `field` | CE61 |
| L7i | the description's new sentence taken out | CE60 |
| L9a | a problem below `<key>.name` is no longer the name's | survived, as no such problem can arise |
| L9b | a `type` problem at the name names no input | CE61 |
| L8a | HM1 reads no list | HM1 |
| L8b | HM2 reads no shape | HM2 |
