# Story 1: Addresses that carry the route, the trail, and "Copy link"

**Status:** Done
**Created:** 2026-12-12
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#1), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.7 (https://loom.brainstorm.world/t/A11.7). Branch `A11.7-addresses-trail-copy-link`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 7, "Addresses that carry the route, the trail, and "Copy link"".
**Depends on:** `tapestry-explorer-read` #3 (the concept page and its tables, ADR 0003) and #5 (the word page and its card "Validation nodes", ADR 0005), with #4 (the other three tables), #6 (a word's fields, ADR 0006), #7 (the marks in the Elements table, ADR 0007) and `tapestry-explorer-nodes` #1 (the Nodes table). Each is Done and on staging. All but `tapestry-explorer-read` #7 are on production too.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.4 (addresses, the trail, "Copy link"), §5.19 (loading, failure and nothing to show) and §6 (A reader's visit), with D9, D53, D57 and D58
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B13 (the trail and its nine rules), B24 (addresses), B25 (what a name opens), B34 (every part's three states), B11 (the concept a word with no route is seen from) and the context row under the top bar (B1). Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id, with §6.2 (the steps of the trail). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57). Screens R3-TrailRules (the rules as before-and-after strips), R3-Addresses (the address forms), R3-Concepts, R3-Nodes, R3-Dog, R3-DogElements, R3-Rover, R3-WordNoRoute, R3-Schema, R3-Superset, R3-PropertyReportsTo, R3-StoredTwoTags, R3-LoadingWord, R3-DarkRover and R3-States. Those screens also draw parts that later stories add: the graph picker button (story 20), the search box (story 19), the list toggle (story 25) and "Advanced" (story 17).

## Background

The Explorer's pages each have an address today: the Concepts table and the Nodes table with their filter, sort and page; a concept's page and each of its tabs; a word's page with the concept it is seen from. None of those addresses says how the reader got there, and no page shows the way back.

D9 asked for both. Every screen has its own address, and the address carries the route. The owner asked the team to keep track of the route, to let a reader share a link that keeps it intact, and to "try not to get tripped up by all these options". A reader who arrives with no route sees a trail built from where the thing sits in the graph. B13 settled the cases that round 2 left undrawn in nine rules, which the owner confirmed on 2026-12-11 (design call 7, D57).

This story builds the trail with six of those rules, (a), (b), (e), (f), (g) and (i), puts the route in every address the Explorer writes, and adds "Copy link" beside the trail. Rules (c), (d) and (h) come with the stories that build the list panel, the switch "Seen from" and "Advanced". The Explorer still only reads (D3).

It opens Block 2, "Follow how it connects". Queue story 8 (a node's short address, and Not found) waits on it, then queue stories 17 and 18, "Advanced" and its "Stored JSON", which the owner wants for reading a word's raw Tapestry JSON.

The paths it serves (PRD §4): The Owner Organizing Their Graph, steps 3 (Seeing how it hangs together), 4 (Judging what an agent made) and 7 (The first place they look); The Builder Checking the Graph, steps 2 (Checking what they just built) and 5 (Working in the owner's graph).

## User-facing description

As an instance's owner or one of its admins, I want every Explorer screen to show the way I came and take me back along it, and to give me a link that opens the same screen with the same way, so that I never lose my place and can hand a screen to someone else.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. "The owner's instance" is the PRD's term for the owner's own instance, david.tapestry.ninja. A check figure comes from that instance, read on 2026-12-12 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again. A name in a check figure is written as the trail shows it, cut by criterion 3.

- [ ] **The trail goes with the reader (rules a, b, g, i).** Given the concept dog, whose trail reads "Whole graph › Concepts › dog" (B13), when the reader chooses the tab Elements, then no step changes (rule g). When the reader opens Rover from the Elements table, then the trail reads "Whole graph › Concepts › dog › Elements › Rover" (rule b: a name opened from a table adds two steps, the table and the node). When the reader chooses the step dog in that trail, then dog's overview opens and the later steps drop (rule a). When the reader instead opens Rover's validation node from the card "Validation nodes" (X130), then the trail gains one step, "JSON schema … concept of dogs", although dog's Core nodes table also lists that node (rule i). The Concepts page reads "Whole graph › Concepts", and the Nodes page reads "Whole graph › Nodes", as R3-Concepts and R3-Nodes draw.
- [ ] **The trail as a landmark, and a long trail (rule e).** The trail is a navigation landmark named "Where you are" (X12), and a screen reader skips its separators. Each step but the last is a link, and the last step is the page in view: plain text that tells assistive technology it is the current page. A trail of more than six steps shows its first two steps and its last three, with the button "… {n} more" (X17) between them, {n} the steps it hides. Pressing that button shows the hidden steps in its place, and the trail stays whole until another page opens (rule e). Check figure: from "Whole graph › Concepts › dog › Elements › Rover › JSON schema … concept of dogs", opening "primary property for the concept of dogs" reads "Whole graph › Concepts › … 2 more › Rover › JSON schema … concept of dogs › primary … concept of dogs" (R3-TrailRules, rule e).
- [ ] **A long name, cut in the middle.** A step whose name runs past 32 characters reads cut in the middle, in whole words (B13): at most 14 characters from its start, then " … ", then at most 16 from its end. Check figures: "superset for the concept of physics manuscripts" reads "superset for … manuscripts", "JSON schema for the concept of dogs" reads "JSON schema … concept of dogs", and "primary property for the concept of dogs" reads "primary … concept of dogs". A cut step that is a link keeps the whole name as its accessible name, the last step reads its cut form, and the page's main heading shows the whole name. A concept header opened as a word from its concept's Core nodes table reads its concept's name twice, as in "Whole graph › Concepts › tag › Core nodes › tag" (design call 95).
- [ ] **No route: a trail from where the thing sits (rule f, D9).** Given an address that carries no route, then its page opens with a trail built from where the thing sits. A concept, on any tab, reads "Whole graph › Concepts › {concept}". An element reads "Whole graph › Concepts › {concept} › Elements › {word}" through the concept B11 picks for it, the first of its concepts most specific first. A set or a superset reads "Whole graph › Concepts › {concept} › Sets › {set}", through the concept it is a set of. A property reads "Whole graph › Concepts › {concept} › Properties › {property}", through the concept it is a property of. A JSON Schema node, a primary property, a concept header opened as a word, or another core node reads "Whole graph › Concepts › {concept} › Core nodes › {node}", through its concept. Check figures, each a word page opened with no route: Rover reads "Whole graph › Concepts › dog › Elements › Rover"; Decentralized Lists reads "Whole graph › Concepts › nostrhub nip › Elements › Decentralized Lists"; "superset for the concept of dogs", 32 characters and so not cut, reads "Whole graph › Concepts › dog › Sets › superset for the concept of dogs"; reportsTo reads "Whole graph › Concepts › grok bot › Properties › reportsTo"; "JSON schema for the concept of dogs" reads "Whole graph › Concepts › dog › Core nodes › JSON schema … concept of dogs"; "primary property for the concept of dogs" reads "Whole graph › Concepts › dog › Core nodes › primary … concept of dogs"; the concept header irish setter reads "Whole graph › Concepts › irish setter › Core nodes › irish setter". A row of the Nodes table opens its word with no route (B25), so it starts a new trail this way.
- [ ] **Old addresses keep opening (settled at planning, Q1).** Every address of the Explorer's pages from before this story opens the same page as before: the Concepts table and the Nodes table with their filter, choice, sort and page; a concept's page and each of its tabs, with each table's view; a word's page with or without the concept it is seen from. Each opens as an address with no route, so criterion 4 builds its trail.
- [ ] **"Copy link", and the browser's Back (B24, D9).** Given any Explorer page, when the reader presses "Copy link" (X13) beside the trail, then the screen's whole address goes on the clipboard and the button reads "Copied" (X14) for two seconds. When the browser refuses, "Could not copy. Select the text and copy it yourself." (X15) stands beside the button. That address, opened in a new window, opens the same page and tab, the same table filter text, filter choice, sort and page number, and the same trail. The browser's Back returns to the address before, trail included, and a change of tab adds a history entry.
- [ ] **The route an address keeps, and steps that are gone.** Given a route of more than twelve steps, then the address keeps its first two steps and its last ten, and the trail shows "… earlier steps not kept" (X18) in place of the steps it did not keep. Given a kept address that names a step whose node the graph no longer holds, then on opening, that step drops and X18 stands in its place.
- [ ] **Each part's three states (B34).** The trail and "Copy link" show their designed states while the Explorer reads, when a read fails, and with nothing to show, in Light and in Dark. A step whose name has not arrived shows its key cut to 8 characters, and the key stays when the Explorer cannot read the name. The context row stays while the page reads (B34, the whole page). A refusal shows no context row (B2).

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`: where an element and a set sit, through a concept's class thread, for rule (f).
- `39998:<SBA>:property` and `39998:<SBA>:primary-property`: where a property sits, through a concept's property tree.
- `39998:<SBA>:json-schema` and the other core node roles (set of properties, property tree graph, concept graph, core nodes graph): the core nodes of rule (f), each joined to its concept's header by its wiring type.
- `39998:<SBA>:relationship-type`: the class thread's types and the wiring types, which firmware names.

The route, the trail and the graph in view are no concepts. They belong to one reader's visit, and nothing stores them (PRD §6, A reader's visit). The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3).
- Rule (c), a row of the list panel (queue story 25). Rule (d), the switch "Seen from", and a step that keeps a concept the reader chose on it (queue story 9). Rule (h), "Advanced" and "Back to {name}" (queue story 17).
- The rows of rule (f) for a relationship (queue story 13), for a word of no concept and a node that is not a word as pages of their own (queue stories 15 and 16), and for the results page (queue story 19).
- A node's short address, the refusal on opening one, and the not-found page as queue story 8 builds it (P14 with "Search the whole graph"). An address the Explorer cannot read (queue story 8).
- The graph picker button and a change of the graph in view, which starts a new trail (queue story 20). Inside a tapestry the first step reads the tapestry's name (queue story 22). The search box and the results page (queue story 19). The list toggle and both panels (queue story 25). "Address of this node" in "Advanced" (queue story 17). Which picture, in the address (queue story 24).
- The trail of a narrow window, the first step and the last two around "… {n} more" (PRD §5.20), and the keyboard rules (queue story 28).
- The terms panel, its link and every hint (D58).

## Open questions

**Settled at planning (2026-12-12).** The owner's answers:

- **Q1, old addresses.** The Explorer's addresses from before this story are in production. The owner chose "Keep every one (Recommended)" over "Old forms may change": each keeps opening the same page, as an address with no route (criterion 5).
- **Q2, the check figures.** The owner chose "Owner's instance (Recommended)" over "Staging instead" and "No reads now". The Product Owner read the owner's instance read-only (Planning evidence). The same answer gives no yes for reads on staging: the Architect asks again before any.

**The Product Owner's calls where the guides are silent.** The owner accepts or changes each at this gate:

- **The graph's own page.** On the Concepts page and the Nodes page the last step names the table: "Whole graph › Concepts" and "Whole graph › Nodes", as R3-Concepts and R3-Nodes draw. Those two tabs of the graph each open a table, so the move between them changes that last step, and rule (g) holds for the tabs of a concept's page. The step "Whole graph" opens the Concepts table, the graph's first tab.
- **A table step opens its table as it first shows.** The route keeps a table step as one short word (B24), so choosing "Elements" in a trail opens that concept's Elements with no filter, no choice, the first sort and page 1. The browser's Back still returns to the view the reader left.
- **Which step rule (a) goes back to.** A concept's page and its header's word page are two things, though one node holds both: so the trail "tag › Core nodes › tag" holds the concept tag, then its header as a word. When the same thing stands twice in a trail (rule i), a link to it goes back to its later step, the nearer one.
- **A step that drops takes its table with it.** A table step belongs to the node before it, as "Elements" in "dog › Elements" is dog's. When a kept address names a node the graph no longer holds, its table step drops with it, and one X18 stands for the steps that dropped together.
- **The twelve steps count the trail's steps**, "Whole graph" included, so the two an address keeps at the start are the two that rule (e) keeps.
- **A name with no whole word to keep.** The middle cut keeps whole words, and 16 names on the owner's instance start with a word longer than 14 characters and 46 end with one longer than 16, such as "NosFabrica/brainstorm_graperank_algorithm" (Planning evidence). There the cut keeps the first 14 characters, or the last 16, inside the word: "NosFabrica/brainstorm_graperank_algorithm" reads "NosFabrica/bra … perank_algorithm", and "Standardization of Trust Metric Delivery Protocols" reads "Standardizatio … Protocols". The other choice keeps such a word whole, past the limit.
- **The trail while it is worked out.** Until the Explorer knows where a thing opened with no route sits, the trail shows "Whole graph" and the page's own step. If the Explorer cannot work it out, the trail stays so, and the page's own step keeps its name or its key (B34: "the key stays").
- **A node that sits in no concept.** A word page opened for a node no concept reaches shows its name today (story 5). Its trail reads "Whole graph › Nodes › {name}", B13's row for a node outside every concept, until queue stories 15 and 16 give such a node its own page.
- **A page whose own node the graph does not hold** shows X49 and X50 today, and its trail reads "Whole graph", as R3-NotFound draws. Queue story 8 builds the rest of that page.
- **"… {n} more" stays open** through a change of tab or of a table's view, since neither opens another page by rule (g). A press on a link that changes the route folds it again.
- **X15 stays** beside "Copy link" until the next press or until another page opens.
- **The context row** holds the trail and "Copy link" in this story. The picker button (queue story 20), the search box (queue story 19) and the list toggle (queue story 25) join it later in B1's order.

**Engineering's, decided at Architecture:**

- **The spelling of each address.** B24's forms are a design proposal, and engineering sets the spelling; what each form carries binds. Q1 asks that every old address keeps opening, so the new forms build on today's.
- **How rule (f) learns where a thing sits.** For a node that is a set, a property or a core node, the word page's own read gives the concepts the node is an element of, not the concept it is a part of, so the trail needs to learn that. For a word that several concepts reach it uses the concept B11 picks, as stories 5 and 6 do. The Explorer's reads keep to their 2 s bound (ADR tapestry-explorer-read/0003), and the Architect measures this one.
- **The names of a route's steps.** A route opened in a new window names keys whose names the page has not read. They load on their own (B34), and the Architect says how, within the same bound.
- **A word step's concept.** Without the switch of queue story 9, a word step is seen from the concept whose table it was opened from (B11), or from B11's first concept when it was opened another way. Queue story 9 adds the concept the reader chose.

**The owner's, standing as drawn until answered.**

- **Open question 6, point of view.** Every list reads from everyone's point of view (D57). The trail reads structure, which the point of view does not change.

## Planning evidence

On 2026-12-12 the Product Owner read the owner's instance with read-only calls, on the owner's yes (Q2): Zeus's `graph resolve`, `graph describe-node` (its `partOf`, the concepts whose structure a node is part of, and as what) and `graph list-validation-nodes` (a node's concepts in B11's order), each with `pov=everyone`, for nine real cases; and three counts through the instance's read-only query endpoint. Nothing was written. The records are in `tmp/explorer-connections-1/planning-reads/`, copied to the main checkout's `tmp/` before the worktree goes.

| Node | Where it sits (`partOf`) | Its concepts, B11's order | Its trail with no route |
|---|---|---|---|
| Rover | none | dog, word | dog › Elements › Rover |
| Decentralized Lists | none | nostrhub nip, custom nip, written content, word | nostrhub nip › Elements › Decentralized Lists |
| superset for the concept of dogs | superset of word, superset of dog | superset, set, word | dog › Sets › superset for the concept of dogs |
| superset for the concept of physics manuscripts | superset of physics manuscript, physics document and word | superset, set, word | physics manuscript › Sets › superset for … manuscripts |
| reportsTo | property of grok bot | property, word | grok bot › Properties › reportsTo |
| JSON schema for the concept of dogs | JSON Schema of dog | json schema, validation tool, word | dog › Core nodes › JSON schema … concept of dogs |
| primary property for the concept of dogs | primary property of dog | primary property, property, word | dog › Core nodes › primary … concept of dogs |
| tag (its concept header) | concept header of tag | concept header, word | tag › Core nodes › tag |
| irish setter (a concept header) | concept header of irish setter | concept header, word, dog breed | irish setter › Core nodes › irish setter |

Each trail starts "Whole graph › Concepts ›".

- **A set reached by several concepts.** dog's superset is part of the structure of dog and of word, since dog sits under word. The superset of physics manuscripts is part of three. The trail runs through the most specific, as B11 orders concepts.
- **A part of a concept is an element of another.** The JSON Schema node of dog is an element of json schema, validation tool and word, and the trail runs through dog's Core nodes (B13). The page shows such a node seen from the concept of its kind (B25), so the trail's concept and the page's differ, as B13's own case reportsTo says.
- **A concept header that is an element.** irish setter, the one element of dog breed, heads its own concept, so its trail with no route runs through irish setter's Core nodes.
- **Two nodes named tag.** One is the concept header of tag. The other is a header that no concept reaches.
- **Long names are common.** Of the 3,044 keyed items, headers, properties and JSON Schema nodes, 2,026 have a name longer than 32 characters, the longest 196, and none has no name. 16 of the long names start with a word longer than 14 characters and 46 end with a word longer than 16, mostly repository names such as "NosFabrica/brainstorm_graperank_algorithm" and "Pretty-Good-Freedom-Tech/brainstorm".

## Linked artifacts

- ADR: [0001-the-route-in-the-address-the-trail-in-the-frame-and-where-a-node-sits.md](../../decisions/tapestry-explorer-connections/0001-the-route-in-the-address-the-trail-in-the-frame-and-where-a-node-sits.md)
- Test plan: [1-addresses-that-carry-the-route-the-trail-and-copy-link.test-plan.md](1-addresses-that-carry-the-route-the-trail-and-copy-link.test-plan.md)
- Review: [1-addresses-that-carry-the-route-the-trail-and-copy-link.md](../../reviews/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.md)

## Evidence

**On staging (2026-12-13, UTC).** The story merged into staging at 00:30:40 UTC as `b730d2728` (TapestryProtocol/tapestry#430), with `--match-head-commit` on the PR's head, `aa7fe8357`. That head holds the merge of staging and ADR Amendment 3, the Picture page's trail. The owner's yes to the merge ratifies that amendment.
- **Before the merge:** CI passed on that head, all six parts and `stack-free`. The safe-to-merge check answered safe on its first attempt, at 00:30:34.
- **The deploy:** run 49046035168 succeeded, its deploy job taking 1 minute 41 seconds.

The smoke test passed signed out:
- **Readiness:** staging was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** all answered 200, `/explorer/concepts` and `/explorer/picture` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **A new bundle:** staging now serves `index-C7DEcBhk.js`, where it served `index-DvbvvpK0.js` before. The new bundle holds the trail's class `explorer-trail-name`, the text control's class and "Where you are".

A Chrome session already signed in on staging then ran Decision 8's checks, read-only. Its reads answered, so the session is the owner's or an admin's, and the console showed no error.
- **The context row:** on the Concepts page the trail reads "Whole graph › Concepts". "Copy link" is the 44 px text control, and each step stands 44 px.
- **Rule (b), by presses:** dog, then its Elements tab, then Rover. Rover's link carries the route `concepts.c-<dog>.elements`, seen from dog, and its page reads "Whole graph › Concepts › dog › Elements › Rover". The word page's read, `list-validation-nodes`, answered in 413 ms.
- **Rule (f): six words by a bare address, with no route,** each from a full page load:

  | Word | Its trail | Its read |
  |---|---|---|
  | Rover, an element | Whole graph › Concepts › dog › Elements › Rover | 131 ms |
  | superset for the concept of dogs | … › dog › Sets › superset for the concept of dogs | 131 ms |
  | primary property for the concept of dogs | … › dog › Core nodes › primary … concept of dogs | 180 ms |
  | JSON schema for the concept of dogs | … › dog › Core nodes › JSON schema … concept of dogs | 105 ms |
  | dog, the concept header as a word | … › dog › Core nodes › dog | 113 ms |
  | httpUrl, a property that is no concept's primary | … › nostr relay › Properties › httpUrl | 167 ms |

  The last row is Amendment 1's property walk, from the `tapestryKey` index, on staging's graph of 3,884,428 nodes. On every page, all the reads were back within 0.5 s of the load.
- **A copied address with a route of five node steps:** httpUrl, reached by dog's Elements, Rover, dog's JSON Schema, its superset, its primary property and its concept header.
  - The trail folds to "Whole graph › Concepts › … 5 more › primary … concept of dogs › dog › httpUrl".
  - "Copy link" answered "Copied".
  - The same address in a new tab gave the same trail. The page's read answered in 91 ms. The five names were read in parallel and came back 80 to 117 ms after the first request, well within Decision 8's 2 s.
  - "… 5 more" showed all ten steps and moved focus to "dog", the first step it revealed (Amendment 2, item 3).
- **The Picture page** reads "Whole graph › Picture" (Amendment 3), with "Picture" as the current step and "Whole graph" opening the Concepts table.

Loom answered A11.7 "verified, weakly" on the merge: no teammate has reviewed it. The records are in the main checkout's `tmp/explorer-connections-1/`.

**On production (2026-12-13, UTC).** The story reached main through TapestryProtocol/tapestry#432, a promotion pinned at staging's `b2c35adbc` on the branch `promote/a11-7-trail-2026-12-13`.
- **What it carried:** besides this story's #430 and #431, Avi's A11.21, the picture of a graph (#427). #430 had been merged on top of #427, so no pin could leave it out. It also carried four docs-only PRs: #425, #426, #428 and #429. The owner approved the whole bundle.
- **The merge:** at 01:10:45 UTC as `2db30eb8c`, with `--match-head-commit`. CI passed on that head, `main-source-guard` among its checks. The safe-to-merge check answered safe on its first attempt, at 01:10:43.
- **The deploy:** run 49049681347 succeeded, its deploy job taking 1 minute 42 seconds.

The smoke test passed signed out:
- **Readiness:** production was stable after five polls, and Neo4j answered after seven.
- **Pages and public APIs:** all answered 200, `/explorer/concepts` and `/explorer/picture` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **The bundle:** production now serves staging's `index-C7DEcBhk.js`, where it served `index-HyIfBtak.js` before.
- **The API document:** it lists 52 graph paths, where it listed 51. The one added is A11.21's `/api/tapestry/graph/picture`, and none was removed. Signed out, the read answers 401.

A Chrome session already signed in on production then looked, read-only. Its reads answered, so the session is the owner's or an admin's, and the console showed no error.
- **The Concepts page:** reads "Whole graph › Concepts", with "Copy link" 44 px high.
- **Rover, by presses:** dog, its Elements tab, then Rover gives "Whole graph › Concepts › dog › Elements › Rover". The word page's read answered in 350 ms. Before production's tapestry-keys run this word answered X49.
- **Rover by a bare address, with no route:** the same trail by rule (f). Its read answered in 155 ms.
- **dog's concept header as a word:** "Whole graph › Concepts › dog › Core nodes › dog".
- **The Picture page:** reads "Whole graph › Picture". Its read, `graph picture`, answered in 921 ms.
