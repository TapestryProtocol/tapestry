# ADR 0072: How a person's words meet firmware's concepts, and what a node in two concepts must fit

**Status:** Accepted (the decider, 2026-12-10, every recommendation as written)
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/72-a-persons-words-meet-firmware.md`
**Reviewed:** 2026-12-09, review round 1 (CHANGES NEEDED), with its findings folded in.
**Amends:** ADR graph-operations-first-slice/0016, `similar`'s entries and matches, if the decider accepts Question 3's recommendation.
**Builds on:** ADR graph-operations-first-slice/0016 (create-concept, `similar`), 0020 (create-element), 0022 (add-to-concept), 0028 (link-set), 0043 (firmware ships as pinned releases), 0047 (`wordTypes` hold each concept's key)

This ADR decides nothing by itself. It sets out four questions, the options for each, and a recommendation. The decider rules on each one. No code changes with it.

Treatise lines are cited by number from [Tapestry from First Principles](https://github.com/TapestryProtocol/first-principles/blob/main/treatise.md). In this ADR a node is an instance of a concept, or an element of a superset or a set. Words inside quotation marks are the code's or a document's own.

## Context

1. **What happened.** An agent with the external CLI and `clients/cli/skill/SKILL.md` was asked to model a person's dogs and cats on firmware 1.0.0. Firmware has its own `dog`. The agent tried to reuse it, met the refusal `firmware-concept` on a property write, and made `pet dog` and `pet cat`. `create-concept`'s `similar` list was empty for "pet dog". The agent also left out a `pet` concept above the two, because nothing said how a node under two concepts is judged.
2. **Firmware 1.0.0's examples.** `dog` and `dog-breed` are manifest concepts (`firmware/versions/v1.0.0/manifest.json:241-254`), and `dog` has one instance, Rover (`concepts/dog/elements/rover.json`). `BIBLE.md:414` calls them "example concepts". Dog's schema requires `word` and `dog` at its top level (`concepts/dog/json-schema.json:24-27`) and allows two breeds (`:63`).
3. **No code needs them.** Every mention of dog under `src/` is help text or a comment. `lifecycle status` takes its list of concepts from the manifest. Tests do name them. The seed-firmware suites use Rover and dog's header as their samples. Five other suites, four Playwright specs and one fixture helper read dog from the real firmware folder or a live instance (Question 1, option B).
4. **How a concept is firmware's.** By address alone: its header sits at `39998:<assistant>:<slug>` for a slug in the active manifest (`src/operations/catalog/graph/_concepts.js:89-98`). Firmware headers are authored by the instance's assistant, as are the concepts a person makes through the operations, so both count as the instance's own (`_concepts.js:475-487`).
5. **What the firewall covers.** `firmware-concept` is thrown by the shared first step of every property write (`_properties.js:646`), and by update-concept, delete-concept and the three sharing writes. It covers a firmware concept's schema, properties, names and existence. It does not cover its extension: create-element, create-set, link-set and add-to-concept all take a firmware concept. create-element and add-to-concept refuse eleven firmware slugs `made-elsewhere` (`_elements.js:88-100`): ten whose nodes another operation makes, and `graph-rule`, whose nodes the rulebook makes. create-element also refuses a concept keyed `word` or `graphContext` (`reserved-key`, `create-element.js:120`). create-set and link-set have no such list.
6. **One author, one slug, one key.** Asked for a name whose slug one of the instance's own concepts has, create-concept answers `already-exists` with that concept (`create-concept.js:81-90`). Asked for a name whose key another own concept has, it refuses `key-in-use` (`src/operations/rules/concept-slug-unique.js:23`). A concept's key is the short name of treatise 8.51, and 8.51 says no two concept nodes of one author share one. So a person cannot have a `dog` of their own beside firmware's on one instance: `graph create-concept --name dog` answers `already-exists` with firmware's dog, and the answer's `concept` has no field saying it is firmware's.
7. **How `similar` matches.** `nearMatches` (`_concepts.js:591-627`) reads every concept header, firmware's included, and keeps those whose name, plural or slug equals the asked singular or plural as a whole string. "pet dog" equals none of `dog`, `dogs`. An entry has `own` and `address` and no firmware flag (`_concepts.js:832-848`). `same-slug` is for other authors' concepts only (`:613`); an own concept with the slug is the `already-exists` answer itself.
8. **A node in two concepts, today.** Rule 7's text says such a node "has two schemas to fit" (`docs/GRAPH_RULES.md:123`), and BIBLE §29 says a node has a validation node from each concept whose class thread reaches it (`BIBLE.md:2027`). What judges it:

   | Reader or write | What it judges |
   |---|---|
   | `graph list-misfits` | The one concept named, over every node its class thread reaches: "Only this concept is judged" (`list-misfits.js:35`, `_walk.js:35-44`) |
   | Rule 7 as a check | Each concept that reaches the node (`src/operations/rules/element-fits-schema.js:20-28`). No check runs it over the graph yet: `rules check` runs only rules with a `scan` (`catalog/rules/_rules.js:88`), and rule 7 has none |
   | Rule 12 | Reports a node whose `wordTypes` lack a reaching concept's key; `rules repair` adds the key on the instance's own nodes (`docs/GRAPH_RULES.md:182-186`) |
   | create-element | Refuses for the named concept, reports the others in `concepts` (`create-element.js:184`, `:203-208`); writes every reaching concept's key into `wordTypes` and only the named concept's section (`_elements.js:377-386`) |
   | add-to-concept | Refuses for the named concept when it changes the JSON, reports the others (`add-to-concept.js:225-240`). It gives a missing section to a node a link already brought in, with no new link (ADR 0022, Amendment 2) |
   | update-node | Judges the concepts whose sections the call changes; with several concepts and none named it refuses `concept-needed` (`update-node.js:257-259`, `:384`) |
   | link-set | Checks kinds, a cycle and firmware's prune. It reads no schema and writes nothing to the nodes below `set` (`link-set.js:63-92`) |
9. **ADR 0028's call.** Its Context records the owner's approval that "elements aren't checked against the schema of a concept a link brings them into". Story 28's open question 3 gives the call in full: link-set doesn't check them, `rules check` reports a node that doesn't fit a concept it belongs to, and a refusal would make every link wait on every node below it. The call is about what link-set does. The report it leans on isn't built: rule 7 has no `scan` (Context 8). The treatise agrees with the call. 8.4 requires that any node placed in the extension of a concept meets that concept's schema. 8.51 gives each concept a short name so one node's content keeps each concept's values apart. 8.01 says a failure is found and reported, and no statement is kept out because of it.
10. **The firmware being rebuilt.** The firmware's owner is rebuilding it by hand, tier by tier, from the kernel. The plan for the first tiers leaves out `dog`, `dog-breed` and Rover. Nothing is published, so every instance on 1.0.0 keeps them. The firmware's owner has described an instance of several concepts as JSON with one top-level section for each concept, and `word.wordTypes` listing each concept's key.

## Decision

Proposed, for the decider:

1. **The operations and their tests depend on no example concept.** The plan for the new firmware leaves the examples out, and that is its owner's call. Firmware 1.0.0 is not edited. Tests keep their own copies.
2. **An agent reads the firmware concept and picks one of four cases.** The same concept: use firmware's and make no second one. The same concept, with a field the person needs missing from its schema: the person's own concept under a narrower name, with its superset linked under firmware's. A kind of it: the same move. Another concept with the same word: the person's own concept under another name, with no link. It asks its person when it can't tell which, and always says what it chose. On 1.0.0 it never uses `dog` or `dog-breed`.
3. **`similar` marks firmware's concepts and matches by word.** Each entry gains `firmware`, and a fourth match, `shares-word`, lists a concept whose singular or plural is one of the asked name's words, or whose name holds the asked name as a whole word.
4. **A node fits the schema of every concept whose class thread reaches it.** A write refuses for the concept it names and reports the others, as today. link-set still refuses nothing for schemas, and its answer names the concepts the link brings the nodes into. ADR 0028's call that link-set checks no schema stands.

## Question 1. Whether firmware ships example concepts

**Options.**

- **A. Keep them.** No work. Every agent that models a pet meets a `dog` it can't change, with a breed list of two. Anything a person files under it sits under test data.
- **B. Depend on none; examples live in tests and documents.** The operations and their tests need no example concept in firmware, whatever the new firmware holds. The tests that name dog against the real firmware folder are re-aimed when a firmware without it becomes the active one. The seed-firmware suites pick another sample instance and header. `test/graph-rule-firmware.test.js`, `test/neo4j-property-firmware.test.js`, `test/word-elements-fit-the-installed-word-schema.test.js` and `test/operations/lifecycle/status-firmware.test.js` drop or replace their dog assertions. `test/create-concept-duplicate-check.test.js` H3, a live test, edits firmware's dog and expects a reinstall to restore it, so it takes another concept. `test/helpers/seedFirmwareFixtures.js` counts dog among the five concepts with enumerations. Four Playwright specs under `tests/brainstorm/` name dog (`tapestry-add-concept`, `tapestry-remove-concept`, `tapestry-create`, `tapestry-exploration`); this ADR did not read them further. Fixtures that copy firmware's dog files (`test/helpers/createElementGraph.js`) get copies under `test/`. `BIBLE.md:406` and `docs/STACK.md:21` change their counts, `BIBLE.md:414` and `docs/STACK.md:21` lose the names dog, dog-breed and Rover, and `test/graph-rule-firmware.test.js` GF13, which asserts that BIBLE says "41 concepts", changes with them.
- **C. Ship them as a separate examples file a person may import.** As B, plus a second file to build and keep in step with the schema format. Nobody has asked for it.
- **D. Take them out of 1.0.0 now.** A pinned release would change after instances installed it (against ADR 0043), and every test in B changes today instead of with the new firmware.

**If firmware drops them.** B is ready for it. Until the new firmware ships, Question 2's rule for 1.0.0 covers the gap.

**Recommendation: B.** Firmware is what every instance must have to work, and no code path needs `dog`. The contents of the new firmware are its owner's to set; this records the position the operations and their tests take, which is to depend on no example concept.

## Question 2. What an agent does when a person's word matches a firmware concept

Four cases can hold between what the person means and the firmware concept, and each has one move.

- **The same concept.** One node is enough. A second node by the same author for the same concept adds nothing, and 8.51 with Context 6 rules out the same name. An import edge (9.41) joins concept nodes of different authors, so it is for another author's concept. Between one author's two nodes the edge would be a same-as edge (17.0), which has no type yet. The agent uses firmware's concept: create-element and create-set under it. The firewall leaves this open (Context 5). For the eleven slugs of Context 5, create-element answers `made-elsewhere` and names the operation to use: `graph create-set` makes a set, `graph add-property` a property. `word` takes no instance by create-element (`reserved-key`). This case holds when firmware's schema as shipped takes what the person wants to say.
- **The same concept, and its schema lacks a field the person needs.** The agent can't add the field (Context 5). It makes the person's own concept under a narrower name, links its superset under firmware's, and tells the person the name is narrower because firmware's schema is closed. Each instance then needs both sections (Question 4): create-element writes the person's concept's section, and `graph add-to-concept` gives firmware's. The other move would be to ask the firmware's owner for the field, which waits on a release; the decider may prefer it.
- **A kind of it** (3.3, 16.0). The person's own concept, under a narrower name, with its superset linked under firmware's superset by link-set. The link claims that every instance of the one is an instance of the other (5.6), which is less than "a kind of" (5.61, 16.01). Each instance must then fit both schemas (Question 4).
- **Another concept with the same word** (11.02). The person's own concept under a name that differs, with no link. One word may name two concepts; the second name is needed because both nodes have one author (8.51, Context 6).

**Options.**

- **A. Always make the person's own concept under another name.** What the agent did. No build. It is wrong whenever the person does mean firmware's concept: a person's relays filed under a second `relay` concept are lost to everything that reads `nostr-relay`.
- **B. Always use firmware's.** Wrong for 1.0.0's `dog`, and for any concept whose schema lacks the person's fields, which no property write can add.
- **C. Always ask the person.** Every clash costs the person a question about firmware they have never seen.
- **D. The agent reads the concept and picks by relation.** It runs `graph describe-concept` on the match, reads `firmware`, the description and the schema, and picks one of the four cases. It asks only when the description doesn't settle same or different. It tells its person the name it chose and why. On 1.0.0 the two example concepts are always "another concept": the agent never files under `dog` or `dog-breed`, and never links to them.

**Costs of D.** A section in the skill, a sentence in create-concept's help, and two small changes to create-concept's answer (below). The agent makes one extra read on a clash. A concept made under another name on 1.0.0 keeps that key after `dog` is free. Renaming it changes its names and slug, never its key. Debt: this ADR does not know what a firmware update does with a person's nodes under a concept the new firmware leaves out. That is recorded as an open question, and it is why D keeps a person's data out of the examples.

**If firmware drops the examples.** D holds unchanged, and its 1.0.0 sentence goes when 1.0.0 is retired. Clashes do not go away with dog: `image`, `tag`, `list`, `graph`, `word`, `set`, `property` and `relationship` are firmware concepts, and all are words a person uses.

**Recommendation: D.** It is the only option with a right move in all four cases, and the agent has the read it needs.

## Question 3. Whether `similar` includes firmware's concepts, and how it matches

Firmware's concepts are already read (Context 7). The gaps are that an entry doesn't say it is firmware's, and that only a whole-name match counts.

**Options.**

- **A. Leave it, and have the skill tell agents to run `graph search` first.** No build. `graph search` matches by whole word, so "pet dog" finds firmware's dog. With `kind: concept` search answers with concept headers only (`search.js:117`). Its matches have no firmware flag, and the agent is one more call away from the answer at the moment it is making the concept.
- **B. Add `firmware` to each entry, and to the answer's `concept`.** Small: one boolean from `K.isFirmware`. An `already-exists` answer for a firmware concept then says so, and its note says property writes will refuse. "pet dog" still lists nothing.
- **C. B, plus a match by word.** A fourth `match`, `shares-word`: a concept whose singular or plural is one of the asked name's words, or whose name holds the asked name as a whole word, stop words aside. Asked `pet dog`, it lists `dog`; asked `dog` where `pet dog` exists, it lists `pet dog`. The three whole-name matches sort first, so the cap of ten drops word matches first. Costs: today the database matches whole names and returns at most 500 keys (`_concepts.js:596-609`); a word match needs every header's names in code, with no such cap, or a word match in the query. The create-concept story picks one. `SIMILAR`'s `match` enum gains a value, which an agent that switches on it must tolerate; `test/operations/graph/create-concept.test.js` gains cases and any assertion on a whole entry gains the key. A common word such as `list` will bring a few entries that don't matter.
- **D. Fuzzy matching through the full-text index.** Finds misspellings too. The index covers every node, and its ranking would need tuning to keep `similar` to concepts. More than the gap needs.

**If firmware drops the examples.** C holds. It serves a person's own concepts as much as firmware's: "show dog" asked where `dog` is the person's.

**Recommendation: C.** It is what the agent asked for, at the call where it decides. `same-slug` stays as it is, since an own concept with the slug is the `already-exists` answer.

## Question 4. What a node that is an instance of two concepts must fit

**Options.**

- **A. One schema: the concept it was made in.** Needs a "first concept" on each node, which nothing records (`graph describe-node` marks none). It contradicts 8.4, rule 7's own text and BIBLE §29. A `pet` concept above `pet dog` would then say nothing about its instances.
- **B. Every reaching concept's schema, reported.** Each concept's values sit in its own section, under its key (8.51, and the firmware's owner's description in Context 10), so two schemas don't collide. A write refuses for the concept it names and reports the others, which is what the element writes do today. link-set refuses nothing for schemas. A misfit is found by `graph list-misfits` on either concept, by the write's `concepts` report, and by `rules check` once rule 7 has a `scan`. The way to mend one exists: `graph add-to-concept` gives a node the section it lacks, with no new link. 8.01 counts against the refusals for the named concept as well. B adds none and removes none; whether the element writes should refuse at all is not asked here.
- **C. Every reaching concept's schema, refused.** link-set would refuse when any node below `set` lacks the parent concept's section. Nodes can't get that section before the link without becoming direct elements of the parent concept's superset, so the link could rarely be made. It also keeps a statement out for a failure, against 8.01.
- **D. The narrower concept's schema includes the broader one's.** Fitting `pet dog` would then mean fitting `pet`. That is subsumption by meaning (3.3): a kind-of edge between concept nodes (16.0), which Tapestry has no type for yet. Out of scope here. B's answer holds under D too: an instance that fits `pet dog` would fit `pet`.

**How B meets ADR 0028.** B keeps ADR 0028's call and story 28's: no link is refused for a schema, and a node the link brings in is reported where it doesn't fit. That is 8.4 with 8.01: the node is required to fit, and the failure is reported while the link stands. Two things are new. link-set's answer names the concepts the link brought the nodes into. And the report story 28 named gets built, as rule 7's `scan`. The owner's call isn't reopened. The decider may accept B and still leave link-set's answer as it is.

**Costs of B.** No reader changes its verdict. Builds: link-set's answer and help; a `scan` for rule 7; a fit verdict for each concept in `graph describe-node`; the skill. link-set's answer names the concepts and leaves the count of nodes to `graph list-misfits`, so the write walks up from `parent` and never down through `set`. An agent that links `pet dog` under `pet` has a step to do afterwards: give each instance its `pet` section with add-to-concept, one call a node. Each instance made after the link needs the same second call, until a write can fill more than one section. Debt: there is no write that gives a section to many nodes at once. Rule 12's repair adds the key to `wordTypes` and no section, so after a repair a node can hold a concept's key and still not fit its schema; rule 7's check is what finds that.

**If firmware drops the examples.** The answer doesn't turn on them. It matters most for a person's own concepts: `pet` above `pet dog` and `pet cat`.

**Recommendation: B.** It is what rule 7, BIBLE §29, story 28 and the treatise already say, and what every write but link-set already reports. What is new is that link-set says so and that a check over the graph reports it.

## Where the answers are written, and the stories they imply

Each story below is drafted after the ruling, and none is built here.

1. **The skill** (`clients/cli/skill/SKILL.md`). A section "Before you make a concept": read `similar`; on a match that is firmware's, read `graph describe-concept`; the four cases and their moves; never file under 1.0.0's `dog` or `dog-breed`; tell the person the name chosen. A section "A node in more than one concept": it has a section for each and must fit each; after link-set, run `graph list-misfits` on the parent concept and give each misfit its section with `graph add-to-concept`. One story (Questions 2 and 4).
2. **create-concept** (`create-concept.js`, `_concepts.js`). `firmware` on the answer's `concept` and on each `similar` entry; the `already-exists` note for a firmware concept; `shares-word` in `nearMatches` and in `SIMILAR`; the description's paragraph on `similar`. One story (Questions 2 and 3).
3. **link-set** (`link-set.js`). Its answer gains the concepts whose class threads newly reach `set`, with a note naming `graph list-misfits`; no schema is read inside the write, and the nodes below `set` aren't counted. Its description changes "makes the one concept a kind of the other" to say what the link claims: every instance of the one is then an instance of the other, and must fit its schema. One story (Question 4), which also adds the sentence to rule 7's entry in `docs/GRAPH_RULES.md`.
4. **Rule 7 over the graph** (`src/operations/rules/element-fits-schema.js`). A `scan`, so `rules check` runs it, as its entry already promises (`docs/GRAPH_RULES.md:130`), or a kept entry of `rules check-brain` (open question 3). One story (Question 4).
5. **describe-node** (`describe-node.js`). Each entry of `concepts` gains whether the node's JSON fits that concept. One story (Question 4).
6. **Tests off firmware's dog** (Question 1). One story, drafted when the new firmware is ready to become the active one.

## Consequences

- **An agent no longer guesses on a clash.** The skill names the move, create-concept names the firmware concept, and the person hears the choice.
- **The firewall stays where it is.** Firmware's schema is closed and its extension is open. This ADR adds no refusal for example concepts: nothing marks a concept as an example, and guidance covers the time until a firmware without them is installed.
- **link-set's answer says which concepts its nodes joined.** "Fit every concept, reported" is already the rule for them (ADR 0028, story 28), and a check over the graph now reports it. Nodes linked under a second concept before this show as misfits of that concept in `graph list-misfits`, as they do today.
- **Open debt.** A bulk way to give sections; what a firmware update does with a person's nodes under a concept the new firmware drops; a type for the kind-of edge.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- Building any of it.
- The contents of the new firmware.
- A kind-of edge between concept nodes, and schemas that include another concept's schema.
- A refusal that keeps a person's nodes out of example concepts.

## Open questions

1. **A dropped concept's nodes.** When an instance moves from 1.0.0 to a firmware without `dog`, what happens to nodes a person filed under dog's superset. For the story that installs a release over an older one.
2. **Stop words for `shares-word`.** Whether it reuses `graph search`'s list (`_search.js`) or needs its own. For the create-concept story.
3. **Where "fit every schema" is checked over the graph.** As a `scan` for `rules check`, or as a kept entry of `rules check-brain` (ADR 0057). For the decider, with Question 4.

## What the decider says to move it on

1. **Question 1.** "Depend on no example; tests keep their own" accepts. "Keep dog in firmware" changes it to A, and Question 2's 1.0.0 sentence becomes permanent.
2. **Question 2.** "Pick by case, ask when unsure, always tell" accepts. "Always ask", "always use firmware's" or "always make a new one" changes it to C, B or A. "Ask the firmware's owner for a missing field" changes the second case's move.
3. **Question 3.** "Flag firmware and match by word" accepts. "Flag only" changes it to B, and the skill then sends agents to `graph search` with `kind: concept` first. "Leave `similar` as it is" changes it to A, with the same line in the skill.
4. **Question 4.** "Fit every concept, reported" accepts, link-set's new answer with it. "Fit every concept, and leave link-set's answer as it is" accepts the rest. "Only the concept it was made in" changes it to A, and rule 7's text and BIBLE §29 then need changing too.

## Amendment 1 (2026-12-11, story graph-operations-first-slice #102): link-set's answer names a loop

ADR graph-operations-first-slice/0102 Decision 3 adds `loop` to `graph link-set`'s answer, beside Question 4's `concepts` and `note`: the length of the loop the link closes and its first 12 sets, from `set` down to `parent`, or null when it closes none. `note` is null only when the link brings no concept and closes no loop. When it does both, the sentence on the concepts comes first and the one on the loop, which names `graph unlink-set`, after it. The text above stays as it was written.
