# Story 2: Opening a node from its tapestryKey, and Not found

**Status:** Done
**Created:** 2026-12-12
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#2), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.8 (https://loom.brainstorm.world/t/A11.8). Branch `A11.8-open-by-key-not-found`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 8, "Opening a node from its tapestryKey, and Not found".
**Depends on:** `tapestry-explorer-connections` #1 (addresses that carry the route, the trail and "Copy link", ADR 0001 with its Amendments 1 to 3), Done and on staging. It builds on `tapestry-explorer-read` #1 (the gate, the refusal and the sign-in), #3 (the concept page, ADR 0003 Decision 7) and #5 (the word page, ADR 0005), each Done and on production.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.4 (opening a node by its key, the not-found page), §5.1 (the refusal), §5.19 (loading and nothing to show) and §6 (Node), with D2, D9, D18, D24, D56, D57, D58 and D62 (this story's planning, open question 7).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B16 (opening a node by its key), B24 (addresses), B13 rule f (the trail with no route), B11 (the concept a word with no route is seen from), B2 and P13 (the refusal and the role check), P14 (Not found), B34 (every part's three states) and the piece Card. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57). Screens R3-Addresses (the short form), R3-NotFound, R3-WordNoRoute, R3-LoadingWord, R3-Refused, R3-RefusedSignedOut and R3-DarkRefused. R3-NotFound also draws parts that later stories add: the graph picker button (story 20), the search box (story 19) and the link "Search the whole graph" (story 19, settled at planning, Q2).

## Background

An agent that changes the owner's graph should hand the owner a link to each thing it touched (D24), and agents keep to the graph operations, not the Explorer's pages (D18). A node's tapestryKey alone makes that link: the instance's web address, then the Explorer's path for a node, then the key (B16). Whoever holds a key can write it with no other read.

Story 7 (`tapestry-explorer-connections` #1) already opens a node's address with no route through rule (f)'s trail, and it keeps every address the Explorer wrote before. Three things are still missing.

- **The not-found page.** It shows today as stories 3 and 5 built it: X49, X50 and "Go to Concepts", in the look of the refusal. P14 draws one card of three lines, the key in mono, with the line X51.
- **What an address that arrives mangled opens.** A full stop after the key, capital letters, or more path after it opens the Concepts table or the not-found page today.
- **Where an agent or a tool reads the link's form.** No place says it (PRD open question 7). The owner chose the tapestry skill at this story's planning (D62).

Story 8 also pins, with tests, what story 7 and story 1 already give a short address: the trail of rule (f), the refusal with no name of the node, and the same node after sign-in.

It leads to queue stories 17 and 18, "Advanced" and its "Stored JSON". There "Address of this node" (X199) shows the short address that this story opens. The owner wants that tab for reading a word's raw Tapestry JSON.

The paths it serves (PRD §4): The Builder Checking the Graph, step 2 (Checking what they just built) and step 5 (Working in the owner's graph); The Owner Organizing Their Graph, step 4 (Judging what an agent made).

## User-facing description

As an instance's owner or one of its admins, I want a link made from a node's tapestryKey to open that node's page, and a key that names nothing here to say so plainly, so that I can follow each link an agent hands me to the thing it touched.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. "The owner's instance" is the PRD's term for the owner's own instance, david.tapestry.ninja. A check figure comes from that instance, read on 2026-12-12 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **A node's short address opens its page with no route (B16, B24, B13 rule f).** Given a node's short address, the instance's web address, then `/explorer/node/`, then the node's tapestryKey as R3-Addresses draws it, then the Explorer opens that node's page with the trail of rule (f). The address carries no route, and the browser keeps showing the short address. A word opens seen from the first of its concepts in B11's order (B11; story 9 builds the switch). Check figures on the owner's instance:

  | Node | Its tapestryKey | Its trail |
  |---|---|---|
  | Rover, an element | `12173775-1e3c-4b35-925f-1cf0f4e6c0b1` | Whole graph › Concepts › dog › Elements › Rover, seen from dog |
  | superset for the concept of dogs | `b34f223d-4d93-467a-a162-fb3e2eaa2b6d` | Whole graph › Concepts › dog › Sets › superset for the concept of dogs |
  | reportsTo, a property | `5aa2700a-acc3-46aa-b713-87a3b1b9ee69` | Whole graph › Concepts › grok bot › Properties › reportsTo |
  | JSON schema for the concept of dogs | `d27cdb5e-ba95-4a02-830a-0972fda0bbb7` | Whole graph › Concepts › dog › Core nodes › JSON schema … concept of dogs |

- [ ] **The refusal, and the same node after sign-in (P13, B2).** Given a reader signed in as neither the instance's owner nor an admin, when they open a short address, then they see the refusal: X22, X24 and X25 under the top bar alone. The refusal has no role line, no context row and no name of the node the address asked for, and the Explorer reads nothing of the graph. Given a reader who is signed out, then they see X26, "This address opens the same page after you sign in." (X27) and "Sign in" (X28). When they sign in as the instance's owner or an admin, the same address opens the same node, with its trail.
- [ ] **The not-found page (P14).** Given a short address whose tapestryKey names no node in this graph, such as a key of another instance or R3-NotFound's sample key `0a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d`, then the page shows the frame with the context row, then one card, as R3-NotFound draws it:
  - its title, "No node in this graph has this tapestryKey." (X49);
  - "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only." (X50), with the key in mono;
  - "Check the key, or search by name." (X51's first string);
  - the link "Go to Concepts" (X51's third string), which opens the Concepts table of the whole graph.

  The page has no kind line, no tabs and nothing else. Its trail reads "Whole graph" (X8), as plain text that tells assistive technology it is the current page, and "Copy link" stands beside it. "Search the whole graph" (X51's second string) waits for story 19 (settled at planning, Q2).
- [ ] **A kept address whose own node is gone (B24).** Given a kept address of a page whose own node the graph no longer holds, then it opens the not-found page of criterion 3, with that node's key in X50 and the trail "Whole graph". The address can be a word page, with or without a route and with or without the concept it is seen from. It can also be a concept page, on any tab, with or without a route.
- [ ] **An address the Explorer cannot read (B24; settled at planning, Q3).** These open the node with no route:
  - **Parts the Explorer can't read.** An address of a node whose route or "Seen from" concept the Explorer cannot read opens that node with no route, its trail by rule (f) and its concept by B11, as story 7 built it.
  - **A key with something around it.** A node's address can hold more than its key in the part after `/explorer/node/`. Two examples: characters a chat or a mail adds, such as a full stop, a comma, a bracket, a quotation mark, angle brackets or spaces; or more path after the key. When that part holds one tapestryKey, and only one, the node opens with no route. A key in capital letters is the same key.
  - **The address the browser then shows.** It is the node's short address, the key in small letters. The browser's Back does not return to the address as it arrived.

  Two cases open the not-found page of criterion 3:
  - **No key, or two.** When that part holds no tapestryKey, or more than one, X50 names that part as the address held it.
  - **A key that names nothing here.** The page names the key.
- [ ] **Each part's three states (B34).** The not-found card and the opening of a short address show their designed states, in Light and in Dark. While the Explorer reads the node a short address names:
  - the top bar and the context row stay;
  - the trail reads "Whole graph" and the page's own step, its key cut to 8 characters in mono until its name arrives (story 7);
  - the main area shows the skeleton, a bar for the title over a mounted card of bars, under "Reading this word…" (X85's fourth string, as story 5 built it).

  When that read fails, the page shows X43 for "this word" with "Try again", as story 5 built it. The not-found page is the whole page's state with nothing to show.
- [ ] **Where an agent or a tool reads the link's form (D62).** Given the tapestry skill, which every admin agent reads to use the `tapestry` command, then it says in its own short section:
  - a node's link is the instance's web address, then `/explorer/node/`, then the node's tapestryKey, with an example;
  - an agent writes it from a key it holds, with no other read;
  - only the instance's owner and its admins can open it;
  - an agent hands it to its person and opens no page itself (D18, D24).

  The graph operations catalog, which tools read, says the same in its conventions.

## Concepts touched

The Explorer reads and writes no concept for this story (PRD §7.5). A short address reads what story 7's word page and concept page already read, and the trail reads as story 7 built it: `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set`, `39998:<SBA>:class-thread`, `39998:<SBA>:property`, `39998:<SBA>:primary-property` and `39998:<SBA>:json-schema`, each handle with the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The short address, the not-found page and the reader's visit are no concepts, and nothing stores them (PRD §6, A reader's visit).

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3).
- **"Search the whole graph" on the not-found page, with the search box it puts the cursor in (D56):** queue story 19. A pasted tapestryKey in search, with "Open the node with this tapestryKey" (X55): queue story 19.
- **"Address of this node" (X199) with "Copy link" and the line X200:** "Advanced", queue story 17.
- **Inside a tapestry:** a short address whose node sits outside the tapestry in view follows B28, queue story 23. The graph picker and the graph in view: queue story 20.
- **The pages of nodes that are not words.** A short address of a tag node, a change entry, a person node or a node outside every concept opens what the word page shows for it today: its name and "Go to Concepts" (story 5). Their own pages come with queue stories 15 and 16. A concept address whose key names a concept header with no superset, or a node of another kind, keeps its page from story 3 (ADR tapestry-explorer-read/0003 Decision 7).
- **The page that cannot read the graph (P15):** queue story 27.
- **A concept page's address with marks around its key** opens the not-found page with what it held. Only a node's address is searched for its key, since the owner's answer to Q3 names a node's link. An Explorer address of none of its page forms keeps opening the Concepts table, as story 1 built it. One such address is `/explorer/node/` with nothing after it.
- **A command or an operation that writes the link** for an agent (settled at planning, Q1).
- The terms panel, its link and every hint (D58).

## Open questions

**Settled at planning (2026-12-12).** The owner's answers, verbatim in `tmp/explorer-connections-2/owner-answers-planning-2026-12-12.md`:

- **Q1, PRD open question 7: where an agent or a tool reads the link's form.** The owner chose "The tapestry skill (Recommended)" over "Skill, and CLI writes it" and "Operations answer with it": the skill every admin agent reads gets a short section, and the graph operations catalog says the same for tools. Documentation only. Recorded in the PRD as D62 (criterion 7). The must-ship line on opening a node from its tapestryKey no longer waits.
- **Q2, "Search the whole graph" until story 19.** The owner chose "Leave it out (Recommended)" over "Plain text until story 19". The card shows X49, X50, X51's first string and "Go to Concepts", and story 19 adds the link with the search box it works with (D56).
- **Q3, an address that arrives mangled.** The owner chose "Find the key in it (Recommended)" over "Exact key only": the Explorer looks for one tapestryKey after `/explorer/node/`, in any letter case, past the marks around it. Found, the node opens with no route and the browser shows its short address. None, the not-found page (criterion 5).
- **The concept a word opened by its short address is seen from** is the first of B11's order, as stories 5 to 7 already pick it. Story 9 builds the switch (D57). No question was needed.

**The Product Owner's calls where the guides are silent.** The owner accepts or changes each at this gate:

- **The caption while a short address reads** stays "Reading this word…", X85's fourth string with story 5's {name}, and the failure stays X43 for "this word". R3-LoadingWord draws "Reading Rover…" for a word whose name came with the link that opened it; a short address brings no name. The other choice reads "Reading this node…" on every node's page, since a short address can name a node that is not a word, and changes story 5's two strings.
- **X50 names what the address held** when no key or two keys stand after `/explorer/node/`, as the address held it, so the reader sees what arrived. Today's page does so for a key that is no tapestryKey at all.
- **A mangled address becomes the short address.** It does not keep its other parts, a route or a "Seen from" concept, since the Explorer cannot tell they arrived whole.
- **One key, and only one.** An address holding two tapestryKeys after `/explorer/node/` names no one node, so it opens the not-found page.
- **The rest of the not-found card is drawn as R3-NotFound draws it,** the card and its links included. The pages that stories 3 and 5 draw with "Go to Concepts" for other cases, a concept header with no superset, a node of another kind or a node no concept reaches, keep their look until their own stories.

**Engineering's, decided at Architecture:**

- **How the Explorer finds the key** in what follows `/explorer/node/`, and how the browser comes to show the short address with Back skipping the address as it arrived.
- **The not-found card's parts** from the design system, and how the two pages that show it share it.
- **How the tests pin** the refusal's "no name of the node" and "nothing of the graph read", and the same node after sign-in.

**The owner's, standing as drawn until answered.**

- **Open question 6, point of view.** Every list reads from everyone's point of view (D57). A short address opens any node the graph holds, whoever wrote it, with no mark of its author (D2).

## Planning evidence

The check figures of criterion 1 come from the read-only reads that story 7's planning made of the owner's instance on 2026-12-12, on the owner's yes: Zeus's `graph resolve` and `graph describe-node`, each with `pov=everyone`. This story made no new read. The records are in the main checkout's `tmp/explorer-connections-1/planning-reads/` (`places.json`, `resolve-rover.json`).

- **The nodes and their places.** Rover's concepts are dog and word, in B11's order, and it sits in none. dog's superset is part of the structure of dog and of word. reportsTo is a property of grok bot. The JSON Schema of dog is wired to dog's header as its JSON Schema.
- **A tapestryKey names a node on one instance only.** The same Rover on staging has a key of its own, so the smoke test opens the owner's Rover key on staging for the not-found page.
- **Keys are written in small letters.** Every tapestryKey the product makes is a random UUID, from Neo4j's `randomUUID()` or Node's `crypto.randomUUID()`, and both write small letters. The graph operations take a key in either case and match it exactly, so a key in capital letters names no node today.

## Linked artifacts

- ADR: [0005-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md](../../decisions/tapestry-explorer-connections/0005-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md)
- Test plan: [2-opening-a-node-from-its-tapestrykey-and-not-found.test-plan.md](2-opening-a-node-from-its-tapestrykey-and-not-found.test-plan.md)
- Review: [2-opening-a-node-from-its-tapestrykey-and-not-found.md](../../reviews/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md)

## Evidence

**On staging (2026-12-13, UTC).** The story merged into staging at 05:10:49 UTC as `597b3b459` (TapestryProtocol/tapestry#439), with `--match-head-commit` on the PR's head, `0838f5dca`. That head holds two merges of staging, which brought in this epic's stories 4, 5 and 7 and tapestry-explorer-nodes #2. It also holds ADR Amendment 3: the ADR's move to 0005, story 5's routes in place of this story's catch-all route, and the guard's move of more path after a key. The owner's yes to the merge ratifies that amendment.
- **Before the merge:** CI passed on that head (`stack-free-part` and `stack-free`). The safe-to-merge check answered safe on its first attempt, at 05:10:43.
- **The deploy:** run 49070313462 succeeded, its deploy job taking 1 minute 25 seconds.

The smoke test passed signed out:
- **Readiness:** staging was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** `/`, `/explorer`, `/api/assistant/pubkey` and `get-user-counts` answered 200.
- **The bundle:** staging serves `index-CJCMK-2s.js`. It holds the reader's new outcome, `more`, and the card's classes, `explorer-no-node`, `explorer-no-node-key` and `explorer-no-node-link`.
- **The reads, signed out:** `list-validation-nodes` and `resolve` answer 401 to a request without cookies.

A Chrome session already signed in on staging then ran Decision 6's checks, read-only. Its reads answered, so the session is the owner's or an admin's. Staging's Rover is `e1828fb7-f31e-4a88-aa04-baaf1af2019c` (`graph resolve` there).

| Address | Lands on | Shows |
|---|---|---|
| Rover's short address | itself | Rover, the trail "Whole graph › Concepts › dog › Elements › Rover" |
| dog's JSON schema, short | itself | the trail "… › dog › Core nodes › JSON schema … concept of dogs" |
| dog's concept header, short | itself | the trail "… › dog › Core nodes › dog" |
| Rover's key with a trailing `.` | the short address | Rover, the trail of rule (f); Back opens `/explorer/concepts` |
| Rover's key in capital letters | the short address | the same; Back opens `/explorer/concepts` |
| Rover's key, then `/x?route=concepts` | the short address with `?route=concepts` (Amendment 3) | the trail "Whole graph › Concepts › Rover"; Back opens `/explorer/concepts` |
| Rover's key, then `/Relationships` | `…/relationships` (Amendment 3) | the Relationships tab, current; the trail of rule (f) |
| the owner's Rover key `12173775-…` | itself | the card: X49, X50 with the key in IBM Plex Mono, X51's first string, "Go to Concepts" 44 px high; the trail "Whole graph"; "Copy link" |
| `/explorer/node/hello` | itself | the card naming `hello`; the trail "Whole graph" |
| a concept address whose key names nothing | itself | the card naming the key; the trail "Whole graph" |
| the owner's Rover key, then `/more?route=concepts` | the short address with `?route=concepts` (Amendment 3) | the card; Back opens `/explorer/concepts` |

- **Light and Dark:** each card was read in both. "Go to Concepts" is #a78bfa in Dark and #7237ff in Light. The title is #f3f3f1 on #0b0f19 in Dark, and #0b0f19 on #f3f3f1 in Light.
- **Not run on staging:** X26, X27 and X28 on screen for a signed-out window. Seeing them needs a browser that isn't signed in, and the session's sign-in was left alone. NK2 holds them in the rendered tests, and the reads answer 401 signed out.

Loom answered A11.8 "verified, weakly" on the merge: no teammate has reviewed it. Two follow-ups are in the ledger: OPEN.md rows `2026-12-13-change-entry-trailing-slash-skips-redirect` and `2026-12-13-parallel-stories-clash-on-adr-numbers`. The records are in the main checkout's `tmp/explorer-connections-2/`.

**On production (2026-12-13, UTC).** The owner approved the whole bundle, and the story reached main through TapestryProtocol/tapestry#441. That PR's branch, `promote/a11-8-open-by-key-2026-12-13`, was pinned at staging's verified `8df09cae5`. It merged at 06:03:58 UTC as `9b80d079e`, with `--match-head-commit`.
- **The bundle:** besides this story and its records (TapestryProtocol/tapestry#439, #440), it carried A11.11 (#434), A11.13 (#436), A10.86 (#435), A11.10 (#437), A11.15 (#438) and A11.7's production records (#433). A10.86's migration, `properties-sets-are-sets`, was not run.
- **Before the merge:** CI passed on that head (all six `stack-free-part` jobs, `stack-free`, `main-source-guard`). The safe-to-merge check answered unsafe five times while a scheduled task was due and then ran (`NEXT_FIRE_WITHIN_BUFFER`, then `QUEUE_TASK_RUNNING`). It answered safe at 06:03:51.
- **The deploy:** run 49074747358 succeeded in 4 minutes 27 seconds.

The smoke test passed signed out:
- **Readiness:** production was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** `/`, `/explorer`, `/api/assistant/pubkey` and `get-user-counts` answered 200.
- **The bundle:** production serves `index-CJCMK-2s.js`, the same bundle as staging, holding `more` and `explorer-no-node-link`.
- **The API document:** it lists 276 paths, the same list as staging. Before the merge it listed 270; the six added are graph reads of the bundled stories (`describe-non-word`, `describe-relationship`, `find-relationship-record`, `list-node-links`, `list-node-relationships`, `lookup-nodes`). None was removed.
- **The reads, signed out:** `list-validation-nodes` and `resolve` answer 401 to a request without cookies.

A Chrome session already signed in on production then ran Decision 6's checks, read-only; its reads answered. Production's dog is `87f09952-a14f-47eb-98f7-ff7a9aed81c0`, and its Rover, found through dog's Elements, is `40f952d9-224a-4794-ba0a-48fc4ae23ab6`. Staging's Rover key `e1828fb7-…` names nothing on production, so it serves as the missing key here.

| Address | Lands on | Shows |
|---|---|---|
| Rover's short address | itself | Rover, the trail "Whole graph › Concepts › dog › Elements › Rover" |
| Rover's key with a trailing `.` | the short address | the same; Back opens `/explorer/concepts` |
| Rover's key in capital letters | the short address | the same; Back opens `/explorer/concepts` |
| Rover's key, then `/x?route=concepts` | the short address with `?route=concepts` | the trail "Whole graph › Concepts › Rover"; Back opens `/explorer/concepts` |
| Rover's key, then `/Relationships` | `…/relationships` | the Relationships tab, current |
| staging's Rover key | itself | the card: X49, X50 with the key in IBM Plex Mono, X51's first string, "Go to Concepts" 44 px high; the trail "Whole graph"; "Copy link" |
| `/explorer/node/hello` | itself | the card naming `hello` |
| a concept address with staging's Rover key | itself | the card naming the key; the trail "Whole graph" |
| staging's Rover key, then `/more?route=concepts` | the short address with `?route=concepts` | the card; Back opens `/explorer/concepts` |

- **Light and Dark:** each card was read in both, with the same colours as on staging. "Go to Concepts" is #a78bfa in Dark and #7237ff in Light. The title is #f3f3f1 on #0b0f19 in Dark, and #0b0f19 on #f3f3f1 in Light. Light was set on the page's `data-appearance` attribute only, so the session's stored choice was left alone.
- **Not run on production:** X26, X27 and X28 on screen for a signed-out window, for the same reason as on staging.

