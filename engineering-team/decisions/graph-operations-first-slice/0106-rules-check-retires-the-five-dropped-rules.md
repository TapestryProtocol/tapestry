# ADR 0106: rules check and rules repair retire the five dropped rules

**Status:** Accepted under the owner's ruling of 2026-12-10 (the rule leaves check and repair) and his standing instruction of that night; open questions 2-4 take the design's defaults, listed for his review
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md`
**Builds on:** ADR graph-operations-first-slice/0101 (Decisions 12 to 18 and 23: the one list of retired rules, `rulesAsked`, `retired` in `notRun`, the install's check, the stopgaps), 0045 (the rule `property-has-one-parent`, its check and its repair), 0050 (the reasons in `notRun`), 0051 (`rules list-rules`), 0053 (the check goes rule by rule; Decision 7, the install's own list of rules), 0054 (the repair of `word-types-hold-concept-keys`), 0018 (the property writes refuse a tangled tree), 0057 (the fifteen rules `rules check-brain` runs)

## Context

1. **The five dropped rules.** The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. The epic's breakdown names five rules of the old rulebook that the fifteen dropped and that the operations still ran: `field-mark-allowed` (3), `concept-slug-unique` (4), `class-thread-acyclic` (5), `set-has-a-parent` (6) and `property-has-one-parent` (11).
2. **What the owner ruled** (2026-12-10). `rules check` gives `retired` as the reason it didn't run a dropped rule. `rules check` and `rules repair` stop running `property-has-one-parent`. The five rule files, `docs/GRAPH_RULES.md`, the firmware's graph-rule elements and the install's list of rules stay as they are until the task that rewrites the rulebook, and the install goes on running `set-has-a-parent` and `property-has-one-parent` over what it installs. The epic ends with this story.
3. **What story 101 built.** `catalog/rules/_rules.js` holds `RETIRED`, a frozen list with one name, `set-has-a-parent` (`_rules.js:108`). Three readers take it: `rulesAsked`, which `rules check` and `rules repair` call for their rules (`:115-123`); `coverageOf`, which gives each rule a check didn't run its reason (`:404-413`); and `listed` in `list-rules.js`, for `checked` (`list-rules.js:62`, `:78`). `rulesNamed`, which the install calls, reads the list only for one sentence of a refusal (`:94`).
4. **The order of the reasons.** `coverageOf` asks, for a rule that didn't run: did its file fail to load (`not-loaded`), does the code lack it (`no-code`), is it on the retired list (`retired`), has it no scan (`no-scan`), and otherwise `not-asked` (`_rules.js:409`). `retired` is already asked before `no-scan`.
5. **The gap.** The ruling covers every dropped rule, and one of the five is on the list. Three of the others have no scan, so `rules check` names them `no-scan` today, beside four rules of the old rulebook that the fifteen didn't drop by the breakdown's count. The designers of stories 102 and 105 found this; their stories change operations and leave `_rules.js` alone.
6. **What the rule files say** (read from `loadRules()` on this branch).

   | Rule | Number | Has a scan | `refuses` | `fixes` |
   |---|---|---|---|---|
   | `field-mark-allowed` | 3 | no | true | no |
   | `concept-slug-unique` | 4 | no | true | no |
   | `class-thread-acyclic` | 5 | no | true | no |
   | `set-has-a-parent` | 6 | yes | true | no |
   | `property-has-one-parent` | 11 | yes | false | yes |

   `rules list-rules` answers `refuses` and `refusals` from the file, `checked` from the scan and the retired list, and `repaired` from `fixes` alone (`list-rules.js:75-79`).
7. **What `rules repair` does for rule 11.** A fix with no `kind` is rule 11's: it takes off a property's `IS_A_PROPERTY_OF` link to its own concept's JSON schema node when the property also hangs under one parent in that concept's tree (`repair.js:200-220`). The input `firmwareOverride`, the refusal `firmware-concept` and the `removed`, `firmwareOverride` and `letters` fields of a fix serve this rule alone: `word-types-hold-concept-keys` plans no fix for firmware's own nodes (ADR 0054 Decision 3).
8. **The property writes need a tree, by a check of their own.** Every property write loads the concept's tree first and refuses `tangled-tree` when a property node has more than one parent (`_properties.js:577`, `:665-667`; ADR 0018). That check belongs to the property operations and names no rule. `graph describe-concept` reports the same shape, naming the property (`describe-concept.js:380-381`), and `graph describe-node` reports a property in two concepts' trees (`describe-node.js:492`). `graph delete-concept` refuses a concept with a shared part, and for a property its refusal says: "rules check names a property under two parents, and rules repair takes off an extra link to a JSON schema." (`delete-concept.js:126`).
9. **Where a property under two parents comes from.** Two old routes hung a property on its concept's schema node as well as under its primary property, until story 45 changed them (ADR 0045 Context 8 and 9, Decisions 11 and 12). No write of the operations makes the shape. ADR 0045 Context 11 found one such property on a live instance, of 175. An instance that used those routes before the change may hold more.
10. **What the firmware specification's engine says.** The engine has no rule named `property-has-one-parent` and none that counts a node's `IS_A_PROPERTY_OF` links. Its `check` was run on 2026-12-11 over the specification's own graph (165 nodes, 326 triples, no rule broken) with a concept `cat` added, its superset under word's, and the cases below. Each property is an element of the property concept's superset. Each line is the engine's whole answer.

    | Case | The graph | The engine |
    |---|---|---|
    | P1 | cat's primary property under cat's JSON schema node | no rule broken |
    | P2 | a property under cat's primary property | no rule broken |
    | P3 | that property also under cat's JSON schema node, the shape `rules repair` mends | no rule broken |
    | P4 | a property under two properties of cat's tree | no rule broken |
    | P5 | cat's primary property under its schema node and under one of its own properties | no rule broken |
    | P6 | a property under cat's primary property and under another concept's schema node | no rule broken |
    | P7 | a property under no parent | no rule broken |
    | P8 | a property under an element of cat | no rule broken |
    | P9 | a node that is an instance of no concept, with an `IS_A_PROPERTY_OF` link | R1 and R10 on the node |
    | P10 | P1, with `IS_A_PROPERTY_OF` no longer an instance of the relationship type concept | R1, R2 and R10 on `IS_A_PROPERTY_OF` |

    The specification's own graph hangs each of its four field properties on its concept's JSON schema node with no primary property between them, a shape the old rule calls `parent-not-a-property`.
11. **What the fifteen say of a property node.** R1: it is an instance of some concept. R2: each relationship type in use, `IS_A_PROPERTY_OF` among them, is an instance of the relationship type concept. R10: it is a word. R11: an enumeration ends at an instance of the property concept. None reads a property's parents.
12. **The other stories of the epic.** Story 101 is built and open as a pull request; this story's branch is cut from it. Stories 103 and 105 are built on branches of their own, cut from staging. Story 102 isn't built. Each of 102, 103 and 105 takes a guard off an operation: `class-thread-acyclic` off link-set, `concept-slug-unique` off create-concept and update-concept, `field-mark-allowed` off mark-field. Until each merges, its operation still refuses by its rule.
13. **Line numbers** were read on this story's branch at `64e3babf9`.

## Options considered

### What `notRun` says of a dropped rule with no scan

**Option A. `no-scan`, as today.** The reason is true: the file declares no scan. The help beside it says which other check covers each `no-scan` rule. For these three no other check does, since no rule of the fifteen asks what they asked, so a caller who reads `no-scan` for `class-thread-acyclic` goes looking for a check of loops that doesn't exist and isn't owed.

**Option B. `retired`, as for the two that have a scan.** The reason says where the rule stands: the firmware's rules dropped it. All five then read alike, and the ruling is met for every dropped rule.

B is chosen. `coverageOf` already asks `retired` before `no-scan`, so the three names on the list are the whole change. `not-loaded` and `no-code` still come first: when a retired rule's file fails to load, the answer says that.

### What `rules repair` keeps of rule 11's fix

**Option A. Leave the code that takes a link off, with nothing to reach it.** The story would be one line and its words. The path, the input `firmwareOverride` and the refusal `firmware-concept` would stay declared and do nothing, and the tests that hold them would have no call that reaches them.

**Option B. Take them out.** `rules repair` repairs one rule, and its declaration says only what it does.

**Option C. Keep the fix running while `rules check` retires the rule.** The repair would mend what no check lists, by `rule` and `scope` alone. It runs against the ruling.

B is chosen, as the default. Open question 1 comes first: if the owner keeps the mend, the code stays or moves, and this choice is made again.

### How `rules list-rules` shows a retired rule

**Option A. `checked: false` and nothing more.** Three of the five have `checked: false` already, for want of a scan, so a caller can't tell them from a rule the fifteen kept. Rule 11 would answer `repaired: true` while `rules repair` refuses it.

**Option B. A field of its own, `retired`, and `repaired` false for a retired rule.** The rulebook's words (`status`, `enforcedBy`, `refusesOrReports`) and the file's (`refuses`, `refusals`) stay as they are, since those paths don't change. The new field says which rules those words no longer describe.

B is chosen.

## Decision

1. **Five names on the one list.** `RETIRED` holds, in the rulebook's order: `field-mark-allowed`, `concept-slug-unique`, `class-thread-acyclic`, `set-has-a-parent`, `property-has-one-parent`. Nothing else in `_rules.js` changes to retire them: `rulesAsked`, `coverageOf` and list-rules' `listed` read the list as story 101 left them (ADR 0101 Decision 12).
2. **`rules check` runs one rule.** With no `rules` it runs `word-types-hold-concept-keys`. `notRun` holds eleven: the five as `retired`; `relationship-type-allowed`, `element-fits-schema`, `node-has-a-concept` and `enumerated-value-allowed` as `no-scan`; `tapestry-key-unique` and `tapestry-link-names-a-node` as `no-code`. It is the same on every call and every page. `complete` stays false.
3. **`retired` comes before `no-scan`** (Options, above). `NOT_RUN`'s gloss for `retired` says the firmware's rules dropped the rule and the check doesn't run it, whether or not its file has a scan.
4. **A retired rule named in `rules`** is refused `not-checkable` by `rulesAsked`, in the words story 101 wrote: the firmware's rules dropped it, neither the check nor the repair runs it, and `rules check-brain` judges the fifteen. For the three with no scan this replaces "it declares no scan". The sentence that lists what a check runs now names one rule.
5. **`rulesNamed` answers as it did.** `rulesNamed([...SEED_RULES])` gives the install its three rules, two of them retired, each with its scan. `rulesNamed()` gives the three rules that have a scan. A retired rule with no scan, named to `rulesNamed`, is refused `not-checkable` for having no scan, as today; no caller names one. `lifecycle/_seed.js` doesn't change, and `leftOutOf` reads no retired list. This was read from the code and is held by a test (the test plan's RF6); the seed-firmware suites pass untouched.
6. **`rules repair` refuses rule 11.** `rule: 'property-has-one-parent'`, and a `violation` whose rule it is, are refused `not-checkable` through `rulesAsked`, before anything is read. An id of such a violation taken before this change is refused the same way.
7. **`rules repair` repairs one rule, and declares no more.** The link-removal fix leaves `repair.js`: the delete, the read of the relationship elements that still record a link, the policy for a concept that is firmware's or another author's, the input `firmwareOverride`, the refusal `firmware-concept`, and the `removed`, `firmwareOverride` and `letters` fields of a fix. `repeatKey` becomes `['violation', 'rule', 'scope']`. A call that passes `firmwareOverride` is refused as any call with an input the operation doesn't declare. What it does for `word-types-hold-concept-keys` is unchanged in every answer. The rule's file still plans the fix in its findings; nothing runs it.
8. **`rules list-rules`.** `checked` is false for the five. `repaired` is false for a retired rule, whatever its file's `fixes` says. Each rule gains `retired`, a boolean, required: true for a rule on the list. Its description says that the rule was dropped from the firmware's rules and is no longer checked here, that `rules check` and `rules repair` don't run it, and that its other fields are the rulebook's and its file's words from before, so an operation named there as its guard may no longer run it. It also says that `retired` isn't the rulebook's `status`: a rule whose `status` the rulebook gives as retired answers that status and `retired: false` while this instance runs it (review finding 10; whether the field wants another name stays with the owner, Open question 3). `listed` takes the list as its argument, as today.
9. **A violation's shape stays.** `rules check` answers each violation with the fields it has today. The descriptions of `primary`, `concepts` and `fix` stop naming `property-has-one-parent` and its terms: `primary` is false on every violation today, and `concepts` says what it holds for the rules that run. `changed-since-check` and the check's description say an id changes with the key the node lacks (review finding 5).
10. **The cursor.** Its version stays. A cursor from a call that named no rules was made over two rule names, so its fingerprint no longer matches and it is refused `invalid-cursor` (ADR 0101 Decision 18).
11. **The words.**
    - `rules check`'s description says it runs one rule and leaves eleven out, names the five as `retired` in one sentence, and says that no check takes their place because the firmware's rules ask nothing of the kind. It drops what it says of `property-has-one-parent`'s scope and of its violations. It names `rules check-brain` for the fifteen. It doesn't say that no operation enforces a retired rule (Decision 13).
    - `rules repair`'s description says it repairs `word-types-hold-concept-keys`, and no longer describes the link it took off or `firmwareOverride`.
    - `NOT_CHECKABLE`'s `when` is as story 101 left it.
    - `complete`'s description counts eleven.
    - `graph delete-concept`'s refusal for a shared property drops its sentence on `rules check` and `rules repair`, and names `graph describe-concept`, which reports the property (Decision 12).
    - `graph list-misfits`' description says `rules check` runs "the old rulebook's rules that have a scan"; it becomes the one rule the check still runs.
    - `changes.js` names `property-has-one-parent` as its example of a repair's rule; the example becomes `word-types-hold-concept-keys`. Entries already recorded keep their rule's name and are read as before.
    - The catalog's rows for `check`, `repair` and `list-rules` follow.
    - `clients/cli/skill/SKILL.md` sends an agent to the rules group's help and names no rule, so it doesn't change.
    - No new or changed text names a task id or a person.
12. **A tangled tree, after this story** (a named stopgap). The property writes still refuse `tangled-tree`, and `graph delete-concept` still refuses a shared property. `graph describe-concept` and `graph describe-node` are how a caller finds the property. No operation takes the extra link off. The story adds an entry to `engineering-team/follow-ups.md` for what replaces the stopgap: a property operation that takes off a property's extra link to its own concept's schema node, by the policy ADR 0045 Decision 7 set, since the need is the property writes' own and no rule's. Open question 1 puts this to the owner.
13. **`retired` says what the firmware dropped, and nothing about guards.** Putting a name on `RETIRED` takes no guard off any operation: the write path finds a guard by the operation's declaration, and reads no retired list. Until stories 102, 103 and 105 merge, link-set, the two concept writes and mark-field refuse by their rules as today, whatever `rules check` says. So no words of this story say a retired rule is enforced nowhere, and `refuses` in `rules list-rules` stays the file's.
14. **Merge order.** This story's branch is cut from story 101's and merges after it. It conflicts in code with none of 102, 103 and 105: they change their operations, and this story changes `_rules.js`, `check.js`, `repair.js`, `list-rules.js` and one sentence each of `delete-concept.js`, `list-misfits.js` and `changes.js`. Three places are left to whichever merges second:
    - the epic's list of stories, where each adds its entry after 101's;
    - story 103's test SR16, which holds how many rules `rules check` runs on its seed (three on its branch, two once 101 is in, one after this story);
    - story 104, not yet built, which changes `delete-concept.js`, where this story changes one sentence.

    The default is that this story merges last of 102, 103, 105 and itself, so that on staging `rules check` never calls a rule `retired` while a write still refuses by it (Open question 4).
15. **Earlier ADRs.** Once this ADR is accepted, the story adds an Amendment section to ADR 0045 (the check and the repair of rule 11, Decisions 5 to 10, no longer run), to ADR 0050 (`retired` is given before `no-scan`), to ADR 0051 (`repaired` for a retired rule, and the field `retired`), to ADR 0054 (the repair has one kind of fix) and to ADR 0101 (Decision 12 said story 106 would add one name and change nothing else; it adds four and makes Decisions 7 and 8 here). Each points here, and the text above each amendment stays.

## The oracle

`rules check-brain` is this repository's reading of the engine's fifteen rules. For a property under two parents it reports nothing, as the engine reports nothing in cases P3 to P6 (Context 10). What it does report about a property node is what the fifteen ask of any node: R1 when no concept's class thread reaches it, R2 when `IS_A_PROPERTY_OF` isn't declared as a relationship type. R10 and R11 aren't built in `rules check-brain` yet; neither reads a property's parents.

So no finding moves from `rules check` to `rules check-brain`, and none needs to. Of what the firmware asks, nothing is lost: before this story `rules check` named as violations the shapes P3 to P6 and P8, which the firmware allows, and the specification's own graph holds one of them.

One thing is lost that the firmware doesn't ask for and the operations do: the check that listed properties under two parents over a whole graph, and the repair that took the extra link off. Decision 12 and Open question 1 are about that.

## Consequences

- **`rules check` runs one rule.** A property under two parents, a set with no parent, a loop of sets, two concepts with one slug and a field mark are no violations of anything it runs. Its answer names the five as `retired`.
- **`rules repair` no longer mends a tangled tree.** A concept whose property hangs on its schema node as well as under its primary property is refused by every property write (`tangled-tree`), and nothing in the catalog takes the link off. Before this story `rules repair` did, for the instance's own concepts and for firmware's with `firmwareOverride`. No write of the operations makes the shape; it comes from routes that stopped making it in story 45, so it is old data. An instance that holds some stays stuck on those concepts until the follow-up is built. This is a stopgap, named as one: the help says `graph describe-concept` reports the property, and the follow-up in `engineering-team/follow-ups.md` (Decision 12), a property operation that takes the extra link off a tangled tree, is what replaces it.
- **A caller that passes `firmwareOverride` to `rules repair` is refused.** The input is gone with the only fix it reached.
- **A repair's history stays readable.** Change entries that name `property-has-one-parent` as their rule are as they were.
- **`rules list-rules` shows a rule three ways until the rulebook is rewritten.** `status` still says `enforced` and `refuses` still says what the file says, beside `retired: true`. Story 101 accepted this for rule 6 (ADR 0101 Decision 23); it now holds for five rules. The task that rewrites the rulebook ends it: it retires the entries, deletes the files and empties `RETIRED`.
- **The install and the check disagree about two rules.** `lifecycle seed-firmware`'s `rulesCheck.rules` goes on naming `set-has-a-parent` and `property-has-one-parent` (the ruling, Context 2). What the install's run finds on firmware's own nodes is what it finds today. A finding of rule 11 there could be repaired with `firmwareOverride` before this story and can't after it.
- **A cursor made before the build** over no named rules is refused `invalid-cursor`.
- **The four other rules of the old rulebook that aren't among the fifteen by name** (`tapestry-key-unique`, `relationship-type-allowed`, `element-fits-schema`, `node-has-a-concept`) keep their reasons, `no-code` and `no-scan`. The breakdown counts five dropped rules, and operations still run three of these four as guards. Whether any of them is retired is the rulebook task's.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- Any change under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- Taking a guard off any operation: stories 102, 103 and 105.
- The property writes' `tangled-tree`, which stays their own check.
- The operation that takes a property's extra link off (Decision 12's follow-up).
- Building R10 and R11 into `rules check-brain`.
- What `rules check-brain` runs or answers. Its help's sentences about what `rules check` runs follow this story (review finding 1).

## Open questions

Each has a default, which the story and the test plan are written to. The owner rules on each.

1. **The mend for a tangled tree goes with the rule.** The ruling retires `property-has-one-parent` from `rules repair`. The property writes and delete-concept still refuse a tangled tree by their own checks, and the repair is the only operation that mends one (Context 7 to 9). **Default: as ruled.** The repair retires the rule in this story, the stopgap is named in the help and in `engineering-team/follow-ups.md`, and a later story builds the mend as a property operation. The other way: this story retires the rule from `rules check` alone, and `rules repair` goes on taking the rule by `rule` and `scope` until that operation exists. Decision 7 then falls away.
2. **The repair's link-removal code is taken out, with `firmwareOverride` and `firmware-concept`** (Decision 7). **Default: taken out.** The other way keeps them declared with nothing to reach them, to be deleted or moved by the follow-up.
3. **`rules list-rules` gains `retired`, and `repaired` is false for a retired rule** (Decision 8). **Default: both.** Without the field, three of the five look like any rule with no scan.
4. **This story merges after 102, 103 and 105** (Decision 14). **Default: last.** No code needs the order. Merged earlier, `rules check` would call `class-thread-acyclic`, `concept-slug-unique` or `field-mark-allowed` `retired` on staging while link-set, create-concept or mark-field still refuses by it.

## Implementation notes

- **`src/operations/catalog/rules/_rules.js`:** `RETIRED`'s five names and its comment; `NOT_RUN`'s gloss for `retired`; `FINDING`'s descriptions of `primary`, `parents` and `fix`. `rulesNamed`, `rulesAsked` and `coverageOf` don't change.
- **`src/operations/catalog/rules/check.js`:** the header comment and the description; `complete`'s description.
- **`src/operations/catalog/rules/repair.js`:** the header comment, the description, `DELETE_LINK`, `LETTERS`, `FIXED`, the input `firmwareOverride`, `X.FIRMWARE_CONCEPT` in `refusals`, `repeatKey`, and in `apply` the override, `ownConcept`, the two firmware branches and step 8's first loop. `FIRMWARE_CONCEPT` leaves `_rules.js` when nothing else reads it.
- **`src/operations/catalog/rules/list-rules.js`:** `retired` in `RULE` and in `listed`; `repaired`; the descriptions.
- **`src/operations/catalog/graph/delete-concept.js`:** the one sentence of the `shared-part` refusal.
- **`src/operations/catalog/rules/check-brain.js`:** two sentences of its description that say what `rules check` runs (added after the review, finding 1).
- **`src/operations/catalog/graph/list-misfits.js`, `src/operations/changes.js`:** one sentence each.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** rows `check`, `repair`, `list-rules`.
- **`engineering-team/follow-ups.md`:** the entry of Decision 12.
- **Not checked while this ADR was written:** which tests hold delete-concept's sentence and list-misfits' sentence; whether any operation but `rules repair` reads `FIRMWARE_CONCEPT`; what story 102's branch holds, since it isn't pushed. The test plan lists the suites that were read.
