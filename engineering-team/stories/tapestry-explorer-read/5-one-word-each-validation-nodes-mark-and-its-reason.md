# Story 5: One word: each validation node's mark and its reason

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#5), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.4 (https://loom.brainstorm.world/t/A11.4). Branch `A11.4-one-word-marks`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 4, "One word: each validation node's mark and its reason". The owner changed where a mark reads a word's JSON at this story's planning (D59, below).
**Depends on:** `tapestry-explorer-read` #3 and #4, which are Done and on staging and production. A word opens from a concept's Elements table, Core nodes table, Relationships table and Overview, which those stories build.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.11 (the head, and the cards "Validation nodes" and "Which concepts it belongs to"), §5.19 (loading, failure and nothing to show), §6 (Word, Validation node, Validation result) and §7.3, as D59 changes them
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P7 and B10 (the head, and the two cards), the rules of a mark under "The three tiers of a word's page", B11 (the order of a word's concepts), B24 (the word and the concept it is seen from in the address), B25 (what a name opens) and B34 (every part's three states), with the pieces The three marks, Mark row, Square tag, Mounted card, Skeleton with its caption and Failure panel. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id, with the changes D59 makes to §4.2. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it), kept in `product-team/guides/tapestry-explorer-wireframes/`. Screens R3-Rover, R3-WordFails, R3-WordMixed, R3-Marks, R3-LoadingWord and R3-DarkWordFails. Those screens also draw parts that later stories add: the tier line and the fields card, the switch "Seen from" or the line X125, the tabs "Overview" and "Relationships", the quiet link "Advanced", the trail, "Preview" and the hints. They draw the reasons RS4 and RS5 and the line RL2 in their words before D59, and D59 binds.

## Background

Story 3 and story 4 gave each concept a page with six tabs. A reader who sees a word in a concept's Elements table cannot yet open it. This story gives each word a page of its own, and on it the answer to the owner's question: which JSON Schemas is this word expected to validate against, and does it?

In the owner's words at planning (2026-12-11): "I want to go to a node such as the node for Spot, I want to see that this node is expected to validate against the JSON Schemas for word, animal, dog, and irish setter, I want to see that it validates against 3 but not 4 of them." A JSON Schema is expected to validate a node when a validation thread runs from that JSON Schema node to the node: the edge that joins the JSON Schema node to its concept's header, then that concept's class thread down to the node (BIBLE §9 and §10; ADR `tapestry-lmdb-protocol/0002`).

The page lists those JSON Schemas in the card "Validation nodes". Each row carries one of three marks, "Passes", "Fails" or "Could not be checked" (D31), every reason in plain words, and a line under the reasons. A second card, "Which concepts it belongs to", names the concepts the graph joins the word to and the sets that hold it directly.

At planning the owner settled where a mark reads the word's JSON. "Tapestry LMDB is the primary home for a word's JSON … For now, I want the explorer to tell me whether the JSON in Tapestry LMDB exists and validates." So the Explorer judges the Tapestry JSON that the Tapestry LMDB holds under the word's tapestryKey, whole, against each JSON Schema, and nothing else (D59). The product's own rule 4, `element-fits-schema`, judges a node as it stands the same way (BIBLE §10). D59 settles PRD open question 32: there is one place, so none of its three cases arises. A word whose Tapestry LMDB holds no Tapestry JSON fails, with a reason that says it has not been built (D33, D54).

Stories 5, 6, 9, 12, 18 and 25 of the queue reuse these marks. The Explorer still only reads (D3).

The paths it serves (PRD §4): The Builder Checking the Graph, steps 2 and 3; The Owner Organizing Their Graph, step 4; The Owner Who Is Not a Developer, step 3.

## User-facing description

As an instance's owner or one of its admins, I want to open a word and see every JSON Schema it is expected to validate against, and whether its Tapestry JSON exists and validates against each one, with the reason for each fail in plain words, so that I can find what is broken in a word without reading JSON.

## Acceptance criteria

Strings are verbatim from the words file, with their ids, as D59 changes them. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. A check figure comes from that instance, read on 2026-12-11 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **Opening a word.** Given a concept's page, when the reader presses a word's name, then the word's page opens (P7, B25): an element's name in the Elements table, and in the Relationships table a name in "From" or "To" that is an element of this concept, each open the word seen from this concept (B11). The concept header's name in the Core nodes table, the same name in "From" or "To" of the Relationships table, and the quiet link "Open the concept header as a word" (X99) at the end of "Overview" open the concept header as a word. A word opened this way, with no concept to be seen from, is seen from the first concept of B11's order. The head shows the kind line "Word · an element of **{concept}**" (K5) for a word of one concept or "Word · an element of {n} concepts" (K6) for a word of several, the word's name as title, and "A node whose data is expected to be JSON." (T2). The page has its own address, which carries the word's tapestryKey and the concept it is seen from. Opening that address again shows the same word seen from the same concept (B24). Check figures: Rover, from the Elements table of dog, reads "Word · an element of **dog**". The concept header of dog, from X99 on dog's page, reads "Word · an element of 2 concepts" and is seen from the concept **concept header**.
- [ ] **The card "Validation nodes".** Given a word's page, then the card "Validation nodes", with the caption "What the Explorer checks this word against." (X130), holds one row for each JSON Schema node from which a validation thread runs to the word, in the order of B11, whoever wrote it (D2, D29). A row holds the JSON Schema node's name as a link to its page, the concept's name alone at semibold weight, one of the three marks, and every reason with its line (Mark row). The row of the concept the word is seen from carries "seen from here" (X131). Each mark is a pill with its word and its own shape, and the three differ without color (§5.21): "Passes" a tint pill with a filled circle, "Fails" a solid pill with a filled diamond, "Could not be checked" a hollow pill with a ring. A pass reads "It holds everything this JSON Schema requires, in the form the JSON Schema asks." (RS1). Check figures: Rover holds one row, the JSON Schema of dog, with "Passes". The concept header of dog holds two rows: concept header with "Passes", then word with "Fails".
- [ ] **How a mark is worked out (D59).** Given a word and one of its JSON Schemas, then the Explorer reads the Tapestry JSON that the Tapestry LMDB holds under the word's tapestryKey, and judges it against the JSON Schema strictly and whole, setting nothing aside (D30, D54). It reads no other place. The mark follows the first of these that holds:
  1. The Explorer cannot use the JSON Schema: "Could not be checked", with "The Explorer cannot use this JSON Schema." (RS11) and "The fault is in the JSON Schema. The Explorer can check no word against it." (RL5).
  2. The Tapestry LMDB holds no Tapestry JSON for the word: "Fails", with "The Tapestry LMDB holds no Tapestry JSON for this word. Building a word writes its Tapestry JSON, and no build has run on this word." (RS4) when the node carries no build date, or "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on {date}." (RS5), with the date as "16 Nov 2026", when it carries one. Each carries "The Explorer only reads. An instance's owner builds words from the Dashboard." (RL1).
  3. The Explorer cannot read the Tapestry JSON: "Could not be checked", with "The Explorer cannot read its JSON." (RS10) and "The Explorer could not check this word. Advanced shows its JSON as stored." (RL4).
  4. Otherwise "Passes" when the Tapestry JSON meets the JSON Schema, and "Fails" with a reason for each finding when it does not (the next criterion).

  The Explorer works each mark out when the reader opens the page and keeps none, so a new build shows in the mark the next time the page opens (D57). Check figures: tapestry protocol carries a build date, and the Tapestry LMDB holds no Tapestry JSON for it. Each of its three rows, graph, tapestry and word, reads "Fails" with RS5 and RL1.
- [ ] **Reasons built by rule.** Given a Tapestry JSON that fails a JSON Schema, then each finding the check returns becomes one sentence, in the order the check returns them: "The field {path} is missing." (RS2) for a name a section requires, "The section {name} is missing." (RS3) for a name the top of the JSON requires, "{path} must be {value}. It holds {what it holds}." (RS6) for a value the JSON Schema fixes, or its second form "{path} must be the one value {value}. It holds a list: {items}." where the JSON Schema asks for one value and the word holds a list, "Its word types do not say it is a {kind}." (RS7) for a "must contain" finding on the word types, with the findings on single word types that go with it folded into the same sentence, or its second form where the word passes the JSON Schema of the concept the constant names, and "The JSON Schema reports a finding that the Explorer has no sentence for." (RS8) for any other, with "Show details" (X33), which shows the check's own words in mono. A finding that says only that the JSON must match a "then" branch never shows alone (words file §4.2). Each reason carries "The Explorer only reads. It changes no word." (RL6). A line that serves several reasons of one row shows once, under the last of them. Check figures: the record "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays" fails the JSON Schema of the concept **relationship** with "The section relationship is missing.", and the JSON Schema of the concept **word** with "word.wordTypes must be the one value “word”. It holds a list: “word”.". The concept header of dog fails the JSON Schema of the concept **word** with "word.wordTypes must be the one value “conceptHeader”. It holds a list: “word” and “conceptHeader”." and "word.wordTypes must be the one value “word”. It holds a list: “word” and “conceptHeader”.", with RL6 once under the second.
- [ ] **A fail under the title.** Given a word that fails the JSON Schema of the concept it is seen from, then the "Fails" mark, its first reason and that reason's line stand under the title, above the cards (B10). A word that passes it, or that could not be checked, shows nothing there. Check figures: tapestry protocol, opened from the Elements table of tapestry, shows "Fails", RS5 and RL1 under its title. Rover and the concept header of dog show nothing there.
- [ ] **The card "Which concepts it belongs to".** Given a word's page, then the card "Which concepts it belongs to" (X134) holds one row for each concept the graph joins the word to, in the order of B11: "An element of the concept **{concept}**. Directly in: {sets}." (X135), naming every set of that concept that holds the word itself, or "An element of the concept **{concept}**." (L19) where no read gives that concept's sets. Then the label "Word types, from this word's own JSON" (X136) shows the word types its Tapestry JSON holds, as stored, each a square tag, or "Not set" (X83) with no Tapestry JSON. Where they name a concept key that is not the key of a concept the graph joins the word to, the note "Its word types also name {names}. The graph joins this word to none of them." follows, or its one-name form "Its word types also name {name}. The graph does not join this word to it." (X137). The graph decides what a word belongs to (D29). Check figures: Rover reads "An element of the concept **dog**. Directly in: superset for the concept of dogs.", the word types word, dog and goldenRetriever, and "Its word types also name word and goldenRetriever. The graph joins this word to none of them.".
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. The page first reads under "Reading this word…" (X85) while the top bar stays, and a failed page read shows "The Explorer could not read this word." (X43) with "Try again". Until a mark arrives its place in the row reads "Checking…" (X104), and a mark that has not arrived never reads "Could not be checked". If the marks fail, "Validation nodes" holds "The Explorer could not work out the marks." (X36) with "Try again", and "Try again" repeats that read alone while the rest of the page stays. With no JSON Schema to list, the card holds "Nothing checks this word." (X133). The card "Which concepts it belongs to" shows skeleton lines under its title while it reads, and "The Explorer could not read the concepts this word belongs to." (X43) with "Try again" when its read fails. An address whose key names no node shows "No node in this graph has this tapestryKey." (X49) and X50 with "Go to Concepts", as story 3 built.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. Each row of "Validation nodes" is a node of it, joined to its concept's header by `IS_THE_JSON_SCHEMA_FOR`.
- `39998:<SBA>:word`: word. Its JSON Schema judges every word the graph joins to it.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`: the class thread that a validation thread follows down to the word, and the sets of X135.
- `39998:<SBA>:relationship-type`: the validation edge and the class thread's three types, which firmware names.

The Tapestry JSON is no concept. It sits in the Tapestry LMDB under the word's tapestryKey, and only the build writes it. The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Building a word's Tapestry JSON stays on the Dashboard and in a firmware install, outside the Explorer.
- Every place but the Tapestry LMDB as the source of a mark: the json tag node, tapestryValue and the instance's own sections laid over another author's word (D59). "Advanced" and its places come with queue stories 17 and 18, whose planning takes up D55 again in the light of D59.
- The line RL2 under the word types reason against an older JSON Schema of the concept **word**, and a control that reinstalls installed firmware. That reason carries RL6 here, as the words file allows where the Explorer does not tell (D57). A follow-up on Loom adds the reinstall control and then RL2 (Planning decisions, Q3).
- The tier line and the fields card: queue story 5. The switch "Seen from" (X124), the line X125, and the other ways in with no route: queue story 9. The tabs "Overview" and "Relationships": queue story 11. The quiet link "Advanced" (X126): queue story 17.
- The block "Part of the concept **{concept}**" and the kind lines K8 to K18 of a part of a concept: queue story 12, which also makes each set's name a link. Until then a set's name in X135 stands as plain text.
- The marks in the Elements table: queue story 6. The page of a node that is not a word, and of a node outside every concept: queue stories 15 and 16.
- The trail and "Copy link": queue story 7, which also sets the address grammar. "Preview" and the list panel: queue story 25. The failure panel P15: queue story 27. The rest of the narrow window and the keyboard rules: queue story 28. No hint and no terms panel (D58).

## Open questions

**Settled at planning (2026-12-11).** The owner's answers:

- **Q1, where a mark reads a word's JSON (D59).** The owner: "I am inclined to say that Tapestry LMDB is the primary home for a word's JSON. So we should build the explorer, today, with Tapestry LMDB as being THE home for a word's JSON. We might put JSON in more locations in the future, but let's not think about those locations until we need to. For now, I want the explorer to tell me whether the JSON in Tapestry LMDB exists and validates." So a mark judges the word's Tapestry JSON whole. The rule that looked for graphContext in the Tapestry JSON and judged the rest on the json tag node (D33's second half, PRD §5.11 rules 2 and 3) goes, and so does open question 32. The rule "the word holds no JSON document" (RS9, RL3) no longer serves a mark on this page: a word with no Tapestry JSON fails, by Q2.
- **Q2, the mark of a word with no Tapestry JSON.** The owner chose "Fails, not built" over "Could not be checked". RS4 and RS5 change their words to say that the Tapestry LMDB holds no Tapestry JSON, and RL1 stays. "Could not be checked" serves a Tapestry JSON the Explorer cannot read and a JSON Schema it cannot use.
- **Q3, what is expected to validate a word.** In the owner's words: "there is a validation thread from the JSON Schema validation node to the node in question." That is the row rule of "Validation nodes" (criterion 2).
- **Q4, the check figures.** Read on the owner's instance at planning, with read-only calls, on the owner's yes (Planning evidence).

**The Product Owner's calls where the guides are silent.** The owner accepted each on 2026-12-11:

- **D59 goes into the PRD and the words file in this story's pull request.** PRD D59 records Q1 and Q2. §5.11's rules, §6's Validation result and the words file's §4.2 (RS4, RS5, the rule table's graphContext row, RS9's use) change to match, and the queue's stories 4, 6 and 18 point at D59, so the stories that reuse the marks build them the same way. No engineering record changes. On D59, the BIBLE agrees: a concept's JSON Schema describes the Word's full document, which the Tapestry LMDB holds (§10, rule 4; "One schema, two documents"). Whether the Tapestry LMDB is the home of a word's JSON for the whole product, beyond the Explorer's marks, runs against BIBLE §29 and §30 and principle 4. Loom's open decision A10.54 holds that question, and a memo there carries the owner's words.
- **RL2 waits for a reinstall control.** The owner did not follow RL2's words at planning. Once firmware is installed, no screen reinstalls it (`ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`), so this story shows RL6 under the word types reason, as the words file does where the Explorer does not tell. A Loom follow-up adds an owner-only reinstall control in Settings, then RL2, in words the owner reads again first. The ledger row points to it.
- **The concept header opened as a word** (X99, the Core nodes row and the Relationships table) is seen from the first concept of B11's order, the rule queue story 9 gives every node opened with no route. Its kind line is K5 or K6 until queue story 12 brings K8.
- **A name in "From" or "To" of the Relationships table** opens a word page only when it names the concept header or an element of this concept. Every other name stands as plain text until the story that builds its page.
- **No tab row** until queue story 11 adds "Relationships". The address has no tab step until then.
- **An address that names a concept the graph does not join the word to** opens the word seen from the first concept of B11's order.
- **The page's own read** reads "Reading this word…" (X85) and fails with "The Explorer could not read this word." (X43). The card "Which concepts it belongs to" fails with "The Explorer could not read the concepts this word belongs to." (X43).
- **Word types** come from the Tapestry JSON (D59), and read "Not set" (X83) with none. X137 compares each word type with the concept key of each concept the graph joins the word to.
- **A concept's name in a row of "Validation nodes"** stands as semibold plain text, as the Mark row draws it. The JSON Schema node's name is the link.

**Engineering's, decided at Architecture:**

- **Open question 1, the reads.** The page needs: the JSON Schema nodes from which a validation thread runs to a node, with their concepts, in B11's order; the sets of each concept that hold the node directly; the node's build date; and the marks, which read the Tapestry LMDB, check strictly and build the reason sentences. Each new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`. How the marks share the product's one check (`_schemas.js`) without its set-asides is the Architect's call.
- **B11's order** ("most specific first") for a word of several chains, and for a node that two concepts reach on chains that do not meet.
- **Cases the owner's instance shows or may show.** A concept with two JSON Schema nodes (both are rows, each with its own mark, or the Architect brings back a choice). A JSON Schema whose fixed list is long, for RS6's {value} (the old JSON Schema of the concept **word** holds 47 word types). The install record's sections, `cameFrom` and `installed`, which the build puts in a firmware word's Tapestry JSON and which a JSON Schema that takes no other field would refuse: D54 sets nothing aside, so the Architect says what the reason reads. A key on a word's address that names a node no concept reaches, a tag node or a change entry: the Architect brings it back with a choice that shows no false sentence, until queue stories 15 and 16 build those pages. RS7's second form, which needs another row's mark.
- **The date of a build** in RS5: which property of the node holds it, and what the page reads when it cannot be read.

**The owner's, standing as drawn until answered.** The story follows each as drawn. A different answer changes the criterion named.

- **Open question 60, a line that says nothing is lost.** As drawn, no such line. Criteria: how a mark is worked out, reasons built by rule.
- **Open question 6, point of view.** Every list reads from everyone's point of view (D57). Criteria: the two cards.

## Planning evidence

On 2026-12-11 the Product Owner read the owner's instance with read-only calls, on the owner's yes: Zeus's `graph list-concepts` (with counts and placement), `graph list-elements`, `graph describe-concept` and `graph describe-node`, each with `pov=everyone` where it takes one, and the public reads `GET /api/tapestry-key/derive-status` and `GET /api/tapestry-key/{key}`. A planning script judged four Tapestry JSONs against their JSON Schemas with the check's settings (draft-07 keywords, every error, no strict mode). Nothing was written. The records are in `tmp/explorer-5/planning-reads/`, copied to the main checkout's `tmp/` before the worktree goes.

- **The Tapestry LMDB is no longer empty.** A build ran on 2026-12-11 at 09:08 UTC. The build-status read counts the nodes with a build date under each of the seven labels the build covers, 871 in all, a node with two of those labels counted under each, among them 564 of 2,946 items. Rover, dog's concept header, the concept header concept's header and the record named above each have a Tapestry JSON. The seven tapestries, the concept word's header and its JSON Schema node, and physics glossary entry's header have none. tapestry protocol carries a build date and has none, the case of RS5. The PRD's facts of 2026-12-08 ("no node had one") are behind.
- **Rover** is an element of dog alone, directly in its superset. Its Tapestry JSON passes the JSON Schema of dog, and holds the word types word, dog and goldenRetriever.
- **The JSON Schema of the concept word on this instance is older than firmware's.** It holds the old install's allowed list of 47 word types and 95 "if, then" pairs. 47 of them, one for each listed type, say: if the word types hold that type, they must be that type alone, as in "if wordTypes contains word, word.wordTypes must be word". So every Tapestry JSON whose word types hold "word" fails it. Firmware's own JSON Schema of the concept word holds neither.
- **The concept header of dog** is an element of the concepts concept header and word. Its Tapestry JSON passes the first, and fails the second twice on its word types.
- **The record** "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays" is an element of relationship and word. Its Tapestry JSON has no section relationship, and fails both.
- **tapestry protocol** is an element of graph, tapestry and word.

## Evidence

**On staging (2026-12-11).** The story merged into staging as `4c6e609b4` (TapestryProtocol/tapestry#406) at 00:08:39 UTC on 12 December, with `--match-head-commit` on the PR's head, `81e9905b7`. CI had passed on that head: all six parts and `stack-free`. The safe-to-merge check answered safe on its first attempt, at 00:08:36. Deploy run 48903510136 succeeded in about 2 minutes. The smoke test passed signed out:

- staging served a new bundle, `index-DfaXjNLc.js`, that holds the page's words: X130, X134, X136 and W3;
- the served API document gained exactly `graph list-validation-nodes`, `graph check-node` and `graph list-node-concepts`, 262 paths before and 265 after, and lost none;
- the three reads answered 401 to a signed-out caller, as `owner-and-admins` asks;
- the neighboring pages answered 200, and the neighboring reads 401 signed out.

A Chrome session already signed in on staging then opened the word page, read-only. Its reads answered, so it is the owner's or an admin's. The console showed no error on any page.
- **A key that names no node** shows "No node in this graph has this tapestryKey."
- **The concept header of dog**, opened from Overview's "Open the concept header as a word", is an element of 2 concepts. It passes both JSON Schemas: concept header's, seen from there, and word's. Its word types are `word` and `conceptHeader`. On the owner's instance it fails word's (Planning evidence), and staging's data differs there.
- **Rover**, opened from dog's Elements table with `?from=` dog, is an element of dog and passes dog's JSON Schema, seen from there. Its word types are `word`, `dog` and `goldenRetriever`. X137 names `word` and `goldenRetriever`, which the graph doesn't join it to.
- **Tapestry for Cat**, opened from tapestry's Elements table (staging holds no tapestry protocol), is an element of tapestry, graph and word.
  - Under its title: the Fails mark, "The section tapestry is missing." and its line.
  - Tapestry's JSON Schema fails, seen from there, with that reason.
  - Graph's fails with four RS7 reasons and RS2, its line once under the last.
  - Word's passes.

The record was not looked at on staging. The three reads have not been measured there; that waits on the owner's yes, as story 4's did. Loom answered A11.4 "verified, weakly" on the merge: no teammate has reviewed it. The records are in the main checkout's `tmp/explorer-5/staging/`.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md`
- Test plan: `engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`
