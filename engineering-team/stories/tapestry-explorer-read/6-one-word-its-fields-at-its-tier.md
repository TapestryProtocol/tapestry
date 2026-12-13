# Story 6: One word: its fields at its tier

**Status:** Done
**Created:** 2026-12-12
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#6), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.5 (https://loom.brainstorm.world/t/A11.5). Branch `A11.5-word-fields-at-tier`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 5, "One word: its fields at its tier". At this story's planning the owner decided where the fields card reads a word's values (D61, below).
**Depends on:** `tapestry-explorer-read` #5 (Loom A11.4), which is Done and on staging and production. The mark for the concept a word is seen from decides its tier, and story 5 built the word's page and its marks.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.11 (the tier line and the fields card), §5.19 (loading, failure and nothing to show) and §6 (Word, Rendering tier), with D59 and D61
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B10 (a word's page, its Overview top to bottom), "The three tiers of a word's page", B12 (field values; its links by key wait for queue story 10), B33 (a concept with no JSON Schema, and a word that lacks a section) and B34 (every part's three states, and the row "a word's tier line and fields"). Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id: §4.4 (TL1 to TL9) and §5.12 (L1, X127 to X129, X133), with X83 and X93. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57). Screens R3-Rover, R3-NarrowRover, R3-DarkRover, R3-WordFails, R3-WordNoSchema, R3-PhysicsOutside (the reading state TL6) and R3-Marks (the tier lines as specimens). Those screens also draw parts that later stories add: the switch "Seen from" and the line X125, the tabs, the quiet link "Advanced", the trail, "Copy link", "Show list", the block "Part of the concept" (R3-PhysicsOutside) and the hints. R3-WordFails draws a concept header's Names and Description from the graph of 2026-12-08, and D61 binds where they come from.

## Background

Story 5 gave each word a page with its head, its marks and the concepts it belongs to. The page does not yet show what the word holds. This story adds the word's fields, at a tier the word's own mark decides, with a quiet line that says which tier and why.

The tiers are the owner's brief's. "Tier 1, generic" shows a word's name and description and "Works for every word". "Tier 2, schema-driven" shows the fields a JSON Schema names, "Used when the word has a schema and passes it". "Tier 3, custom" is a page made for one concept: "None exist yet", and the first version builds none (open question 47). The owner's own concept **rendering tier** on david.tapestry.ninja names the same three generic, schema-driven and opinionated.

A word seen from a concept shows Tier 2 when it passes that concept's JSON Schema, and Tier 1 when it fails it or could not be checked (design call 8, D57). So one word can show Tier 2 seen from one concept and Tier 1 seen from another, and the switch "Seen from" (queue story 9) will change the tier. The fall to Tier 1 also sends a reader who does not read JSON to "Advanced" for the rest (X128).

At planning the owner settled where the fields come from (D61). A mark already judges the word's Tapestry JSON, the JSON that the Tapestry LMDB holds under the word's tapestryKey, and reads no other place (D59). The fields card reads the same Tapestry JSON. A word that has not been built has none: it fails, opens at Tier 1, and its Name and Description read "Not set". The Explorer still only reads (D3).

The paths it serves (PRD §4): The Owner Organizing Their Graph, step 4; The Owner Who Is Not a Developer, steps 2 and 3; The Builder Checking the Graph, step 2.

## User-facing description

As an instance's owner or one of its admins, I want a word's page to show what the word holds, as the fields its concept's JSON Schema names when the word passes that JSON Schema, and as its name and description when it does not, with a line that says which and why, so that I can read a word without reading its JSON.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. A check figure comes from that instance, read on 2026-12-12 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **The tier line.** Given a word's page, then a quiet row of its own stands under the head and over the fields card, and names the tier and its reason. The page reads, top to bottom: the head that story 5 built, the tier line, the fields card, "Validation nodes" and "Which concepts it belongs to" (B10). The tier follows the mark that the concept the word is seen from gives, the mark on that concept's row of "Validation nodes":
  - "Passes": "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names" (TL1);
  - "Fails": "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**" (TL2);
  - "Could not be checked": "Tier 1, generic · name and description, because the Explorer could not check this word" (TL3);
  - that concept has no JSON Schema: "Tier 1, generic · name and description, because the concept **{concept}** has no JSON Schema" (TL4).

  The tier name is plain text and carries no hint (D58). Opening the word's address seen from another concept shows the tier of that concept. Check figures: Rover, from the Elements table of dog, reads TL1 with **dog**. Rover seen from the concept **word** reads TL2 with **word**.
- [ ] **Tier 2.** Given a word that passes the JSON Schema of the concept it is seen from, then the fields card "Fields" (L1) holds one row for each field that JSON Schema names in the section of that concept, in the order the JSON Schema names them. Each row is the field's name and the value its Tapestry JSON holds in that section, as stored (B12, D61). A value that is text shows as stored. A number, true, false or null shows as JSON. A list shows its items one under another, each by the same rule, and an object shows as its JSON, in mono (the design guide's Field list piece; the owner chose it at Architecture, ADR 0006 Decision 7). A field that the JSON Schema names and the section lacks reads "Not set" (X83). A JSON Schema that names no field in that section gives "The Explorer finds no field that the JSON Schema of the concept **{concept}** names." (X247) in place of the rows (ADR 0006 Decision 7). A field that the section holds and the JSON Schema does not name does not show. In a narrow window each field's name stands above its value (R3-NarrowRover). Check figures: Rover seen from dog holds three rows, slug "rover", breed "goldenRetriever" and name "Rover". The concept header of dog, opened from "Open the concept header as a word" and seen from the concept **concept header**, holds six: oNames, oSlugs, oKeys, oTitles and oLabels, each an object in mono, as `{"singular":"dog","plural":"dogs"}`, then description "Dog is a concept.".
- [ ] **Tier 1.** Given a word that fails the JSON Schema of the concept it is seen from, or that could not be checked against it, or whose concept has no JSON Schema, then the fields card "Fields" (L1) shows "Name" and "Description" (X127), always both, then "Everything else this word holds is in Advanced." (X128). Each value comes from the word's Tapestry JSON: from the section of the concept the word is seen from, or else from the word's own section, **word**. A value neither holds reads "Not set" (X83), and so do both when the Tapestry LMDB holds no Tapestry JSON for the word, or one the Explorer cannot read (D61). A concept header shows "Names" (X93) in place of "Name", with the singular and plural names of its section **conceptHeader**, as a concept's overview shows them, and its description comes from the section of the concept it is seen from, then **conceptHeader**, then **word**. X128 stands as plain text until queue story 17 builds "Advanced" and makes it a link. Check figures:
  - Rover seen from the concept **word**: Name "dog: Rover", Description "Not set".
  - The concept header of dog seen from the concept **word**: Names "dog (singular) · dogs (plural)", Description "Dog is a concept.".
  - tapestry protocol, from the Elements table of tapestry: Name "Not set", Description "Not set". The Tapestry LMDB holds no Tapestry JSON for it, and RS5 stands under its title, as story 5 built.
  - The concept header of physics glossary entry, seen from the concept **concept header**: Names "Not set", Description "Not set", with RS4 under its title.
- [ ] **A missing section, and a concept with no JSON Schema.** Given a word whose Tapestry JSON lacks the section of the concept it is seen from, then the fields card shows "This word's JSON holds no section named {concept key}, so no field of the concept **{concept}** shows here." (X129), with the concept key in mono, and the mark follows story 5's rules (B33). At Tier 2 it stands in place of the rows. At Tier 1 it stands under Name and Description, above X128. A word whose Tapestry LMDB holds no Tapestry JSON shows no X129, since its mark's reason already says so. Given an element of a concept with no JSON Schema, seen from that concept, then it opens at TL4, and its card "Validation nodes" lists the JSON Schemas of the other concepts the graph joins it to, or reads "Nothing checks this word." (X133), as story 5 built. Check figures: the record "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays", seen from the concept **relationship**, reads TL2, Name "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays", Description "Not set", and X129 with `relationship` and **relationship**. No concept lacked a JSON Schema on 2026-12-08, so TL4 serves a declared sample (B33).
- [ ] **No Tier 3.** Given any word's page, then no page opens at "Tier 3, custom", and no page shows TL8, TL9 or the buttons "Show Tier 2" and "Show Tier 3" (§5.11, open question 47). The tier line stands as a row of its own on every word's page.
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when a read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. While the mark for the concept the word is seen from has not arrived, the tier line reads "Working out which view to show…" (TL6), and the fields card shows Name and Description, or Names and Description, over still skeleton rows (R3-PhysicsOutside). A mark that has not arrived never gives TL3. If the check does not run, the tier line reads "Tier 1, generic · the check did not run" (TL7), the fields card stays on Name and Description with X128, and "Validation nodes" holds "The Explorer could not work out the marks." (X36) with "Try again", as story 5 built. "Try again" repeats the check alone, and when the marks arrive the tier line and the fields card follow them. With no JSON Schema for the concept seen from, the tier line reads TL4 at once and waits for no mark.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. The JSON Schema of the concept a word is seen from names the fields Tier 2 lists, in that concept's section.
- `39998:<SBA>:word`: word. Its section **word** in a word's Tapestry JSON gives Tier 1 its name and description when the section of the concept seen from has none.
- `39998:<SBA>:concept-header`: concept header. Its section **conceptHeader** gives a concept header's Names, and its description where the section seen from has none.

The Tapestry JSON is no concept. It sits in the Tapestry LMDB under the word's tapestryKey, and only the build writes it. The rendering tier is no firmware concept: the owner's concept **rendering tier** lives on his own instance, and the page names the tiers in the words file's words. The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Building a word's Tapestry JSON stays on the Dashboard and in a firmware install.
- Every place but the Tapestry LMDB as the source of a field: the json tag node, tapestryValue and the instance's own sections laid over another author's word (D59, D61). "Advanced" and its places: queue stories 17 and 18.
- "Advanced" itself, the quiet link X126 and X128 as a link: queue story 17.
- Links by key in a field's value, with the captions X142 to X145: queue story 10. The caption X241 inside a tapestry: queue story 23.
- The switch "Seen from" (X124) and the line X125: queue story 9. The tabs "Overview" and "Relationships": queue story 11. Until then the page has no tab row, and Overview is the page's body under the head.
- The block "Part of the concept **{concept}**" (X146) above the tier line, the kind lines K8 to K18, and TL2's role words, as in "because this concept header fails…" (words file §4.4): queue story 12. Until then TL2 reads "this word".
- A Tier 3 view, TL8, TL9 and the buttons "Show Tier 2" and "Show Tier 3": a later phase (open question 47). TL5 is retired (D53).
- The hints on the tier names (T26 to T28) and the terms panel (D58).
- A relationship's page, which has no tier line (B18): queue story 13. The marks in the Elements table: queue story 6. The rest of the narrow window and the keyboard rules: queue story 28. The failure panel P15: queue story 27.

## Open questions

**Settled at planning (2026-12-12).** The owner's answers:

- **Q1, where the fields come from (D61).** Asked what Tier 1's Name and Description show for a word that has not been built, the owner chose "Not set, both (Recommended)" over "Node's name, then Not set" and "From the json tag node". So the fields card reads the word's Tapestry JSON alone, as the marks and the word types do (D59). Tier 2's values come from it, and with no Tapestry JSON, Name and Description each read "Not set". The title still gives the node's name from Neo4j, as story 5 built.
- **Q2, X128 before "Advanced" exists.** The owner chose "Plain text until 17 (Recommended)" over "Leave it off until 17". X128 shows its words as plain text, and queue story 17 makes it a link, as story 5 left the set names of X135 for queue story 12.
- **Q3, the check figures.** Read on the owner's instance at planning, with read-only calls, on the owner's yes (Planning evidence).

**The Product Owner's calls where the guides are silent.** For the owner to accept at this story's gate:

- **D61 goes into the PRD in this story's pull request.** A `prd:` commit records D61 in Appendix A, says in §5.11 (the fields card at Tier 1 and Tier 2) and §6 (Word) that the fields card reads the Tapestry JSON, and points queue story 5 at D61. The words file and the design guide do not change: neither names a place. *At Architecture* the owner approved X247 for a JSON Schema that names no field, so the words file gains it in the same commit (ADR 0006 Decision 8).
- **Tier 2's rows follow the JSON Schema's order.** It is the JSON Schema that names the fields, and a field it names that the word lacks still has a row. R3-Rover orders Rover's rows slug, name, breed, as Rover's JSON holds them. The owner's JSON Schema of dog names them slug, breed, name, and the page follows the JSON Schema.
- **A value's form.** Text as stored (words file §2.11). A number, true, false or null as JSON. A list or an object as its JSON in mono, as a reason shows such a value (ADR 0005, Amendment 1). Values show in full and wrap. *Changed at Architecture (2026-12-12):* the owner chose the design guide's form for a list, one item under another (ADR 0006 Decision 7).
- **Tier 1's Name follows the rule B10 gives the description.** The section of the concept seen from first, then the section **word**. Rover's section **dog** names it "Rover", and its section **word** "dog: Rover".
- **A concept header at Tier 1.** "Names" reads its section **conceptHeader**, as the concept's overview reads the same row (words file §2.8). Its description comes from the section seen from, then **conceptHeader**, then **word**. So the concept header of dog, seen from the concept **word**, shows the concept's own description.
- **X129 needs a Tapestry JSON.** It shows when the word's Tapestry JSON is held and lacks the section, at either tier. A word with no Tapestry JSON shows none: X129's "This word's JSON holds no section" would say less than its mark's RS4 or RS5.
- **A concept with two JSON Schema nodes** (story 5 lists both as rows). Its tier is Tier 2 when every one of them passes, TL2 when any fails, and TL3 when none fails and any could not be checked. At Tier 2 its rows are the fields each names, the first JSON Schema's first, each field once. No such concept is on the owner's instance.
- **The tier names stay the words file's.** "Tier 1, generic" and "Tier 2, schema-driven" agree with the owner's concept **rendering tier**. That concept calls the third tier "opinionated", where the words file and the brief say "Tier 3, custom". No page of the first version shows a Tier 3 line, so nothing here turns on it.

**Engineering's, decided at Architecture:**

- **Open question 1, the reads.** The fields card needs the word's Tapestry JSON and, for each JSON Schema of the word's concepts, the fields it names in its concept's section, in order. TL6 shows Name and Description before the mark arrives, and TL7 keeps them when the check fails, so the page must hold them apart from the check's own answer. A new operation, or a new field on one, moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`. If the fields card reads on its own, a failed read reads "The Explorer could not read this word's fields." (X43, `{name}` "this word's fields") with "Try again", the Product Owner's words, and the tier line still follows the mark. *Answered by ADR 0006 Decisions 1 and 6:* a new read, `graph list-node-fields`.
- **The tier as a function of the concept in view.** Queue story 9's switch changes the concept seen from with no new page read, so the tier and the fields of each concept follow from what the page already holds. *Answered by ADR 0006 Decisions 4 and 5.*
- **What "the fields a JSON Schema names" is** for a JSON Schema whose section is no object of `properties`, such as one that reaches its section through `$ref` or `definitions`, or a schema that names no section of its concept. The Architect says what the card shows, with no false sentence. *Answered by ADR 0006 Decisions 2 and 5:* the keys of the section's `properties`, as `describe-concept` reads them, and X247 when there are none.

**The owner's, standing as drawn until answered.** Open question 47 (Tier 3 views in Phase 5) waits on nothing in this story. Open question 6 (point of view): every read takes everyone's point of view (D57).

## Planning evidence

On 2026-12-12, from 16:45 to 16:48 UTC, the Product Owner read the owner's instance with read-only calls, on the owner's yes: Zeus's `graph resolve`, `graph list-validation-nodes`, `graph check-node`, `graph list-node-concepts` and `graph describe-concept`, each with `pov=everyone` where it takes one, and the public read `GET /api/tapestry-key/{key}`. Nothing was written. The instance's Neo4j refused connections for under a minute after the first read, and every graph read was run again once it answered. The records are in `tmp/explorer-6/planning-reads/`, copied to the main checkout's `tmp/` before the worktree goes.

- **Rover** is now an element of dog and of word; on 2026-12-11 it was an element of dog alone. It passes dog's JSON Schema and fails word's on its word types: the instance's JSON Schema of the concept **word** is still older than firmware's (story 5, Planning evidence). Its Tapestry JSON holds the section **dog**, slug "rover", name "Rover" and breed "goldenRetriever", and the section **word** with the name "dog: Rover" and no description. Dog's JSON Schema names slug, breed and name in the section **dog**.
- **The concept header of dog** is an element of concept header and word. It passes the first and fails the second. Its Tapestry JSON holds the section **conceptHeader**, which holds "Dog is a concept." as its description, and its section **word** has no description. The JSON Schema of the concept **concept header** names oNames, oSlugs, oKeys, oTitles, oLabels and description in that section.
- **The record** "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays" is an element of relationship and word. Its Tapestry JSON holds the section **word** alone, and it fails relationship's JSON Schema with "The section relationship is missing."
- **tapestry protocol** is an element of tapestry, graph and word. A build ran on it on 5 Dec 2026, and the Tapestry LMDB holds no Tapestry JSON for it, so it fails all three with RS5.
- **The concept header of physics glossary entry** is an element of concept header and word. It carries no build date, and the Tapestry LMDB holds no Tapestry JSON for it, so it fails both with RS4.

## Deviations

Logged at Implementation (2026-12-12), each a judgment call too small for an ADR amendment.

- **X129 waits for the tier.** While the tier line reads TL6, the card shows Name and Description over the skeleton rows and no X129; X129 shows once the mark arrives. The waiting state then matches R3-PhysicsOutside. `fieldsOf` still gives `noSection` at TL6 (test plan, Notes for the Implementer).
- **X128 waits for the fields read.** X128 shows once the card's own read has answered. It does not show while that read runs or after it fails, since "Everything else this word holds" refers to fields the card shows. When the check fails (TL7) and the fields read answered, X128 shows, as criterion 6 asks.
- **A field name is mono at semibold weight.** R3-Rover, R3-NarrowRover and R3-PhysicsOutside draw every label cell semibold. The ADR's "a field name is mono" holds, and the weight follows the drawings.
- **`list-node-fields` copies two one-line formulas from `check-node`:** the label it gives `readSchema` and the ternary that decides `json`. Exporting them would change `check-node` beyond Decision 3. The label only shapes a problem text the read throws away.
- **`fieldsNamed`** returns null for an undefined key as well as a null one, and reads `schema.properties[key]` without an own-property check, as `describe-concept` does. A concept with no key still has its JSON Schema compiled before `fieldsNamed` returns null.
- **`sections`** keeps the stored Tapestry JSON's key order.
- **The CLI skill lists the new read** (`clients/cli/skill/SKILL.md`, the Read row and the bullet on a node's concepts). `help-matches-answers.test.js` HM23 requires every catalog operation there, as story 5's implementation did for its three reads. The ADR's Consequences did not name the file.
- **Test amendment.** `tapestry-explorer-wiring.test.js` S4's address list gained `/api/tapestry/graph/list-node-fields`, which the test plan missed (its Amendment at Implementation). The Tester made the change; no test was weakened.

## Evidence

**On staging (2026-12-12).** The story merged into staging at 20:07:54 UTC as `25d0d58be` (TapestryProtocol/tapestry#418), with `--match-head-commit` on the PR's head, `0ec715ed9`.
- **Before the merge:** CI passed on that head, all six parts and `stack-free`. The safe-to-merge check answered safe on its first attempt, at 20:07:48.
- **The deploy:** run 49020343214 succeeded, its deploy job taking 1 minute 48 seconds.

The smoke test passed signed out:
- **Readiness:** staging was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** all answered 200, `/explorer` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **A new bundle:** staging now serves `index-BdJx0dgt.js`, where it served `index-D2xuWA_q.js` before. The new bundle holds X247, TL6, X128, the read's address and the tier line's class.
- **The API document:** it lists 50 graph paths, where it listed 49. The one added is `/api/tapestry/graph/list-node-fields`, and none was removed. Signed out, the read answers 401.

A Chrome session already signed in on staging then opened the word page, read-only. Its reads answered, so the session is the owner's or an admin's. Each page sent one `list-node-fields` GET, `?node=<key>&pov=everyone`, which answered 200, and the console showed no error.
- **Rover**, seen from dog: TL1, with slug "rover", breed "goldenRetriever" and name "Rover", in the order of dog's JSON Schema.
- **Rover, seen from word:** TL2, Name "dog: Rover", Description "Not set", then X128. On staging, Rover fails word's JSON Schema on its third word type.
- **The record**, seen from relationship: TL2, Name its full name, Description "Not set", X129 with `relationship` and **relationship**, then X128. This is the story's check figure as stated.
- **The concept header of dog**, seen from concept header: TL1, with its six rows, the five o-objects as JSON and then "Dog is a concept.".
- **Tapestry for Cat**, seen from tapestry: TL2, Name "Tapestry for Cat", Description "Not set", X129 for its missing section **tapestry**, then X128.

The Concepts table (57 concepts) and the Nodes table still load.

Loom answered A11.5 "verified, weakly" on the merge: no teammate has reviewed it. The records are in the main checkout's `tmp/explorer-6/`.

**On production (2026-12-12).** The story reached main through TapestryProtocol/tapestry#421, a promotion pinned at staging's `7a133e750` on the branch `promote/a11-5-word-fields-2026-12-12`. Besides this story's #418 and #420, it carried A11.14's two docs-only records PRs, #416 and #417.
- **The merge:** at 20:37:08 UTC as `2a5645bb3`, with `--match-head-commit`. The owner said yes, CI passed on that head, and the safe-to-merge check answered safe on its first attempt, at 20:37:05.
- **The deploy:** run 49023328378 succeeded, its deploy job taking 1 minute 34 seconds.

The smoke test passed signed out:
- **Readiness:** production was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** all answered 200, `/explorer` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **The bundle:** production now serves staging's `index-BdJx0dgt.js`, where it served `index-D2xuWA_q.js` before.
- **The API document:** it lists 50 graph paths, where it listed 49. The one added is `list-node-fields`, and signed out it answers 401.

A Chrome session already signed in on production then opened the word page, read-only. Its reads answered, so the session is the owner's or an admin's.
- **The concept header of dog**, seen from concept header: TL2, with Names and Description "Not set", no X129, and X128. Its fields read answered 200, and the console showed no error. The Tapestry LMDB holds no Tapestry JSON for it, and the reason RS5 says a build ran on 22 Nov 2026. So no word with a held Tapestry JSON was found to show Tier 2 on production.
- **Rover**, from dog's Elements tab: the word page reads "No node in this graph has this tapestryKey." That is story 5's page read, and it fails before this story's read is sent. On production, Rover carries the labels NostrEvent and ListItem but not TapestryNode, which the word page's reads match. 148 of production's 466 list items lack that label; staging has none. OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label` holds the finding.
- **Later the same day:** production ran `lifecycle migrate --migration tapestry-keys`, which it had never run, and every node now carries the label. Rover's word page opens at Tier 1, marked Fails, because production's Tapestry LMDB holds no Tapestry JSON (RS5; OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json`). OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label` records the run and is closed.
- **After production's store was built:** on the owner's yes, a derive-all of the seven labels with derivers filled production's Tapestry LMDB (516 entries), from 22:04:20 to 22:05:05 UTC. At about 22:06, Rover's word page showed "Tier 2, schema-driven", with dog's fields: slug "rover", breed "goldenRetriever", name "Rover". It passes dog's JSON schema, and RS5 is gone. OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json` records the build and is closed.

The records are in the main checkout's `tmp/explorer-6/production/`.

## Linked artifacts

- ADR: [0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md](../../decisions/tapestry-explorer-read/0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md)
- Test plan: [6-one-word-its-fields-at-its-tier.test-plan.md](6-one-word-its-fields-at-its-tier.test-plan.md)
- Review: [6-one-word-its-fields-at-its-tier.md](../../reviews/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md)
