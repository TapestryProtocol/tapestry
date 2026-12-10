# Review: Story 72, how a person's words meet firmware's concepts

**Reviewer:** a Claude agent acting as Reviewer. It wrote neither the ADR nor the story.
**Date:** 2026-12-09
**Reviewed:** `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md` (Status Proposed) and its story, `engineering-team/stories/graph-operations-first-slice/72-a-persons-words-meet-firmware.md`. Both are uncommitted files on the story's branch, which is cut from `staging`. There is no diff of code.

## Checks made

- [x] Every `path:line` the ADR cites was opened. All but one say what the ADR says (finding 13).
- [x] The claims with no citation were checked against the code: what `firmware-concept` blocks, the `already-exists` answer for a firmware slug, `nearMatches`, the seven rows of Context 8's table, `graph search`, the manifest's 41 slugs, and the names of the eight everyday firmware concepts.
- [x] ADRs 0016, 0020, 0022, 0028, 0043, 0047 and 0057 and story 28 were read where the ADR leans on them.
- [x] Each treatise line cited was read on the treatise's `main`.
- [x] The ADR and the story were searched for a person's name, a task-board id, a pronoun for a person, and a meeting date. One pronoun was found (finding 12).
- [x] The prose scanner was run on the ADR. Section Prose gives the result.
- [ ] Nothing was run. The `already-exists` answer for `--name dog` is read from the code; the suite tests it for `set` only.

## Findings

### Blocking

1. **The ADR says it amends ADR 0028's approved call. On the record, Question 4's option B is that call.**

   Text at fault: the header's "**Amends:** ADR graph-operations-first-slice/0028, the third proposal its Context records as approved"; Context 9; Decision 4's "This amends ADR 0028's call"; the paragraph "How B meets ADR 0028", with "It changes the other half. Under B those nodes are required to fit"; and line 4 of "What the decider says to move it on".

   Why: ADR 0028's Context has one clause, "elements aren't checked against the schema of a concept a link brings them into". Story 28's open question 3 holds the call in full: "Should link-set check the elements a link brings into another concept? Resolved: no", then that `rules check` reports an element that doesn't validate against a concept it belongs to, and that a refusal would make every link wait on every element. Its Out of scope says the same. So the call was about what link-set does. It treats those nodes as belonging to the concept and names the check that reports them. It never said they need not fit. B refuses no link, reads no schema in link-set and reports misfits, which is the call as made. The ADR asks the decider to reopen an owner's call that B doesn't contradict, and its fallback ("leave 0028 alone") gives up link-set's new answer for no reason: an answer that names concepts checks nothing.

   What B does add is real and smaller: link-set's answer gains fields, and the report story 28 leaned on gets built, since rule 7 has no `scan` today.

   Fix, in words to paste:
   - Header: "**Amends:** ADR graph-operations-first-slice/0028, link-set's answer, if the decider accepts Question 4's recommendation: the answer gains the concepts the link brings the nodes into. The call that link-set checks no schema stands."
   - Context 9, first two sentences: "**ADR 0028's call.** Its Context records the owner's approval that "elements aren't checked against the schema of a concept a link brings them into". Story 28's open question 3 gives the call in full: link-set doesn't check them, `rules check` reports a node that doesn't fit a concept it belongs to, and a refusal would make every link wait on every node below it. The call is about what link-set does. The report it leans on isn't built: rule 7 has no `scan` (Context 8)."
   - Decision 4, last sentence: "link-set's answer changes; ADR 0028's call that it checks no schema stands."
   - "How B meets ADR 0028": "B keeps ADR 0028's call: no link is refused for a schema, and a node the link brings in is reported where it doesn't fit. Two things are new. link-set's answer names the concepts the link brought the nodes into. And the report story 28 named gets built, as rule 7's `scan`. The first changes an accepted ADR's answer for link-set, which the decider accepts or declines with this question. The owner's call isn't reopened."
   - Decider line 4: ""Fit every concept, reported" accepts, link-set's new answer with it. "Fit every concept, and leave link-set's answer as it is" accepts the rest. "Only the concept it was made in" changes it to A, and rule 7's text and BIBLE §29 then need changing too."
   - Consequences, third bullet: start it "link-set's answer says which concepts its nodes joined."

2. **Question 2's rule has no move for the case that set this story off: the person means firmware's concept, and firmware's schema lacks a field the person needs.**

   Text at fault: "Three relations can hold between what the person means and the firmware concept, and each has one move", and under "The same concept": "this works only when firmware's schema as shipped holds what the person wants to say". Option B's cost names the case ("any concept whose schema lacks the person's fields, which no property write can add"). Option D never says what the agent does in it. Decision 2 has the same gap.

   Why: on 1.0.0 the ADR settles `dog` by naming it. Take the examples away and the case is still there for `image` or `nostr-relay` with one more field. An agent following D reads the concept, judges "the same concept", and has no move. The skill's story would have to invent one.

   A second gap sits in the same bullet. "The agent uses firmware's concept: create-element and create-set under it" is refused for three of the eight words Question 2 itself lists: `set` and `property` answer `made-elsewhere`, and `word` answers `reserved-key`.

   Fix: add to "The same concept": "For the eleven slugs of Context 5, create-element answers `made-elsewhere` and names the operation to use: `graph create-set` makes a set, `graph add-property` a property. `word` takes no instance by create-element (`reserved-key`)." Then add a fourth case and change "three" to "four" in Decision 2 and option D: "**The same concept, and its schema lacks a field the person needs.** The agent can't add the field (Context 5). It makes the person's own concept under a narrower name, links its superset under firmware's, and tells the person the name is narrower because firmware's schema is closed. Each instance then needs both sections (Question 4)." If the decider wants another move here, such as asking the firmware's owner for the field, the ADR should name it as the alternative. Either way the case needs a move before the ruling.

### Should fix

3. **Decision 1 decides what the ADR says is out of scope.** Text: "**Firmware ships no example concepts.** The new firmware leaves them out, as planned." Out of scope lists "The contents of the new firmware", and the recommendation says those "are its owner's to set". Fix: "**The operations and their tests depend on no example concept.** The plan for the new firmware leaves the examples out, and that is its owner's call. Firmware 1.0.0 is not edited. Tests keep their own copies." Decider line 1 then reads: ""Depend on no example; tests keep their own" accepts."

4. **Decision 3 describes a wider match than option C defines.** Text: "lists concepts that share a whole word with the asked name". Under C, `pet dog` asked where `show dog` exists lists nothing: `show dog` isn't one of the asked words, and its name doesn't hold `pet dog`. Fix: "a fourth match, `shares-word`, lists a concept whose singular or plural is one of the asked name's words, or whose name holds the asked name as a whole word."

5. **Option C's cost misreads today's query.** Text: "`nearMatches` reads every header's names and filters in code (it reads every header today, `LIMIT 500`)". Today the database does the matching, and `LIMIT 500` caps the keys that matched (`_concepts.js:596-609`). C needs either every header's names sent back, which that limit would cut short on an instance with more than 500 concepts, or the word match written in Cypher. Fix: "today the database matches whole names and returns at most 500 keys; a word match needs every header's names in code, with no such cap, or a word match in the query. The create-concept story picks one."

6. **Option A of Question 3 overstates what search returns.** Text: "Search answers with nodes of every kind". `graph search` takes `kind: 'concept'`, which keeps concept headers only (`search.js:117`). Fix: "With `kind: concept` search answers with concept headers only. Its matches have no firmware flag, and the agent is one more call away". Decider line 3 should name `graph search` with `kind: concept`. The recommendation still holds.

7. **Two costs of Question 4's B are missing.**
   - Text: "An agent that links `pet dog` under `pet` has a step to do afterwards". The step never ends. create-element writes the named concept's section alone (Context 8), so each later `pet dog` is made without its `pet` section and reported as a misfit of `pet`. Add: "Each instance made after the link needs the same second call, until a write can fill more than one section."
   - Text, option C: "It also keeps a statement out for a failure, against 8.01." B keeps today's refusals for the named concept, which keep a statement out too. Add to B: "8.01 counts against these refusals as well. B adds none and removes none; whether the element writes should refuse at all is not asked here."

8. **The ADR doesn't say how rule 7 stands beside the rules `rules check-brain` runs.** Text: story 4, "A `scan`, so `rules check` runs it ... One story, unless one is already drafted", and the recommendation's "It is what rule 7 ... already say". ADR 0057 fixed check-brain's list at the firmware's rules R0 to R11 and three entries kept from the older rulebook. `element-fits-schema` is not one of the three. A decider reading "rules check once rule 7 has a scan" can't tell which check will report a misfit, or whether rule 7 is to be a kept entry. Fix: add an open question, "**Where "fit every schema" is checked over the graph.** As a `scan` for `rules check`, or as a kept entry of `rules check-brain` (ADR 0057). For the decider, with Question 4.", and drop "unless one is already drafted" from story 4.

9. **The list of tests that depend on firmware's dog is short.** Text: Context 3's "four other suites", and option B of Question 1. Also against the real firmware folder:
   - `test/create-concept-duplicate-check.test.js` H3, a live test that runs only when asked: it edits firmware's dog and expects a reinstall to restore "Dog is a concept."
   - `test/graph-rule-firmware.test.js` GF13 asserts that BIBLE §7 says "41 concepts". The ADR has BIBLE's count change and doesn't say a test holds it.
   - `test/helpers/seedFirmwareFixtures.js` lists dog among the five concepts with enumerations.
   - The Playwright specs under `tests/brainstorm/` (`tapestry-add-concept`, `tapestry-remove-concept`, `tapestry-create`, `tapestry-exploration`) name dog. This review didn't read them further.

   Fix: change "four other suites" to "at least six other suites and one fixture helper", and add the three files and the specs to option B.

10. **ADR 0016 is missing from the header.** `similar`, its three matches, `already-exists` and `key-in-use` are ADR 0016's (create-concept), which Context 6, Context 7 and all of Question 3 rest on. Question 3's C changes that ADR's answer. Fix: add "0016 (create-concept, `similar`)" to Builds on, and to Amends: "ADR graph-operations-first-slice/0016, `similar`'s entries and matches, if the decider accepts Question 3's recommendation."

11. **Question 2 leaves out the lasting cost of the 1.0.0 rule.** A person who models dogs on 1.0.0 gets a concept under another name, and a concept's key never changes (the `key-in-use` refusal's own words). When a later firmware frees `dog`, the person's concept keeps its other key. Add to "Costs of D": "A concept made under another name on 1.0.0 keeps that key after `dog` is free. Renaming it changes its names and slug, never its key."

12. **A pronoun for the decider, and three places where "element" stands alone.**
    - One sentence of "How B meets ADR 0028" names the decider by a pronoun. Finding 1's paragraph removes it; otherwise write "If the decider declines".
    - Option C of Question 4: "without becoming direct elements of the parent" follows "the parent concept's section", so it reads as elements of a concept. Fix: "direct elements of the parent concept's superset".
    - Context 8: "BIBLE §29 says an element has a validation node from each concept". Quote it, or write "a node".
    - Option B of Question 1: "another sample element and header". Fix: "another sample instance and header".

### Nits

13. Context 2 cites dog's breed list at `json-schema.json:62`. The `enum` is on line 63.
14. Context 5: "except the eleven slugs" reads as applying to all four writes. It applies to create-element and add-to-concept. create-set and link-set have no such list. One of the eleven, `graph-rule`, is made by the rulebook, which isn't an operation.
15. Question 2, "so it is for another instance's concept". 9.41 says another author's. An instance's owner and its assistant are two authors on one instance. Fix: "another author's concept".
16. Consequences: "guidance covers the months until they are gone". Nothing in the ADR supports "months". Fix: "until a firmware without them is installed".
17. Option D of Question 4: "Under it, B's answer still holds; it would be met by construction." Two "it"s with different referents. Fix: "B's answer holds under D too: an instance that fits `pet dog` would fit `pet`."
18. Story 3 has link-set's answer count the nodes below `set`. That is a walk inside the write, and under a large set it is not small. Say so in "Costs of B", or have the answer name the concepts and leave the count to `graph list-misfits`.
19. "What the decider says to move it on" has no line for "always use firmware's" (Question 2, B) or "leave `similar` as it is" (Question 3, A). One clause each would close the list.
20. `BIBLE.md:414` and `docs/STACK.md:21` name dog, dog-breed and Rover. Option B of Question 1 has their counts change and should have the names go too.

## Treatise use

Each cited line says what the ADR uses it for. Notes on five of them:

- **8.4, 8.01, 8.51.** Quoted fairly. That a concept's key is 8.51's short name is the ADR's own mapping, and it holds: the key is what a node's JSON files each concept's values under.
- **9.41.** The ADR is right. "An import edge runs from one author's concept node to another author's", and 17.02 repeats it. The edge between one author's two nodes for one concept would be a same-as edge (17.0), which has no type yet. A clause saying so would complete "A second node by the same author ... adds nothing". Finding 15 is the one slip here.
- **5.6, 5.61, 6.23.** Right, and in the right direction: the edge runs from the broader concept's superset to the narrower one's, and claims the inclusion only.
- **3.3, 16.0.** Right. 16.01 would back the sentence "which is less than "a kind of"" better than 6.23 does.
- **11.02.** It says one lexicon entry may be an entry for two concept nodes. The ADR's move still gives the second concept another name. That follows from 8.51 and Context 6, since both nodes have one author. The bullet would be clearer for saying so.

## The case

- **Question 1.** The options are complete enough. A fifth, a manifest flag marking a concept as an example, would mean editing 1.0.0 or a list in code; the ADR's last Out of scope line covers it in effect. "If firmware drops them" holds. B is the best option, worded as finding 3 has it.
- **Question 2.** D is the best option once finding 2's case has a move. The cost in finding 11 is missing. "If firmware drops the examples" holds: all eight words named are manifest concepts whose names are those words.
- **Question 3.** C is the best option. Findings 4 to 6 correct its wording and its costs and don't change the ranking.
- **Question 4.** B is the best option, and it is what the code, rule 7, BIBLE §29 and story 28 already say. Finding 1 changes what the decider is asked, and findings 7 and 8 add what B costs and where it is checked.
- **Ruling from the Decision section and the last section alone.** Not yet. Decision 1 claims the firmware's contents (finding 3), Decision 2 lacks a case (finding 2), Decision 3 is wider than its option (finding 4), and Decision 4 and line 4 ask for a reopening that isn't needed (finding 1).

## Public repo rules

No person's name, no task-board id and no meeting date is in the ADR or the story. `docs/GRAPH_RULES.md:130`, which the ADR cites by line, holds a task id of its own; the ADR doesn't quote it. Context 10 speaks of "the firmware's owner" and a plan, and names no one. The one pronoun is finding 12.

## Prose

The scanner gave 75 candidates and none is real. The three em-dash hits are `--name` and the table's rule. Both "tapestry" hits are the proper noun. The 66 markdown hits are the bold lead-ins and the header block that ADR 0069 uses too. The three "think X but for Y" hits are the verb "meets". By reading, the ADR has no em dash, no "not X but Y" frame and no stacked hedge. Findings 16 and 17 are the two sentences a reader would trip on, and "unless one is already drafted" (finding 8) is the one hedge.

## Mutations

None. This is a decision with no code, so there is nothing to mutate and no suite to run against it.

## Verdict

**CHANGES NEEDED**

The four recommendations stand: B, D, C and B are each the best option on this evidence, and the facts under them are right but for the small slips listed. Two things have to change before the decider rules. Question 4 asks for an owner's call to be reopened when its option B is that call (finding 1), and Question 2's rule has no move for the case the story began with (finding 2). Both are changes of wording to the ADR, with no new research. Findings 3 to 12 should go in with them, since most touch the Decision section or a cost the decider weighs.

## Fixes

All twenty findings are folded into the ADR on this branch, none rejected. Finding 1 drops the Amends line for ADR 0028 entirely, since option B keeps that call. Finding 9's list was checked file by file: five other suites, four Playwright specs and one fixture helper name dog or Rover. Finding 18 takes the second choice: link-set's answer names the concepts and leaves the count to `graph list-misfits`.
