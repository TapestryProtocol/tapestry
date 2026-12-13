# Story 4: Advanced, "Neo4j properties"

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-nodes` (#4), `engineering-team/epics/tapestry-explorer-nodes.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.17 (https://loom.brainstorm.world/t/A11.17). Branch `A11.17-advanced-neo4j-properties`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3, queue story 17, "Advanced: "Neo4j properties"". The queue order is the pickup order.
**Depends on:** `tapestry-explorer-read` #6 (a word's fields at its tier, with X128 under a Tier 1 card) and `tapestry-explorer-connections` #2 (the short address and the not-found card, ADR 0005), each Done and on staging. It builds on `tapestry-explorer-read` #5 (the word page), `tapestry-explorer-connections` #1 (the route, the trail and "Copy link", ADR 0001) and #5 (a word's tab row), `tapestry-explorer-nodes` #2 (the pages of a node that is not a word, ADR 0002), where the rows of "Tag nodes" lead, and `tapestry-explorer-nodes` #3 (the page of a node outside every concept, ADR 0003), each Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.17 (the way in, the head, "Neo4j properties", "Author on record"), §5.16 (the link "Advanced" on a node that is not a word), §5.19 (loading, failure, nothing to show) and §6 (Instance, Node, Tag node, Change entry), with D3, D9, D19, D36, D53, D57, D58 and D62.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P11 and B21 (Advanced, its first tab), B16 ("Address of this node"), B20 (a node that is not a word), B18 (a relationship's page has no Advanced), B13 rule h (Advanced is no step of the trail), B24 (addresses), B27 (worked-out names), B34 (every part's three states), and the pieces Neo4j properties, Field list, Table card, Square tag, Skeleton with its caption and Failure panel. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57): `R3-AdvancedNeo4j.dc.html` and `R3-AdvancedTagNode.dc.html`. R3-AdvancedNeo4j also draws the tab "Stored JSON" of story 18.

## Background

The owner's rule for every screen is "Plain language first; technical detail one step away" (D19). "Advanced" is that one step: it shows one node as the graph stores it. Today a word's page and the page of a node that is not a word end their tab row with "Advanced" as quiet plain text, and a word at Tier 1 shows "Everything else this word holds is in Advanced." (X128) as plain text too. Nothing opens.

This story makes "Advanced" open, with its head and its first tab, "Neo4j properties". There a reader sees the node's tapestryKey, its short address, its labels, its author on record, its tag nodes and every raw property. A builder checks that the key a tool reported is the key the graph holds. The owner judges what an agent made, and sees who the graph records as its author, which a word's own page never says (D36).

It leads to queue story 18, "Stored JSON", the second tab of Advanced, where a word's json tag node, tapestryValue and Tapestry JSON stand side by side. The owner wants that tab next, for reading a word's raw Tapestry JSON. This story leaves its place in the tab row and builds nothing of it.

The paths it serves (PRD §4): The Builder Checking the Graph, step 2 (Checking what they just built) and step 3 (Tracking down what is broken); The Owner Organizing Their Graph, step 4 (Judging what an agent made).

## User-facing description

As an instance's owner or one of its admins, I want the quiet link "Advanced" on a node's page to show that node as the graph stores it, so that I can check its key, its labels, its author on record, its tag nodes and every raw property without leaving the Explorer.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. "The owner's instance" is the PRD's term for the owner's own instance, david.tapestry.ninja. A check figure comes from that instance, read on 2026-12-13 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again. Public keys show here as the screen shows them, cut to 8 characters.

- [ ] **The way in and the head (P11, B21, B13 rule h, B24, D9).** On a word's page the quiet link "Advanced" is the last link of the tab row (X126). On a word at Tier 1 the line "Everything else this word holds is in Advanced." (X128) is a link to the same place. On the page of a tag node, a person node, a placeholder or a node outside every concept, "Advanced" is the last link of the tab row, and on a change entry it stands alone between the block sentence and "Overview", as R3-ChangeEntry draws it. Each opens Advanced, which shows, top to bottom:
  - the node's own kind line, the one its page shows (K26);
  - the node's name, or its worked-out name with "no name of its own" (X84) where its page shows one;
  - "Advanced. This is the node as the graph stores it. The Explorer only reads." (X196);
  - the link "Back to {name}" (X197), which opens the node's page on "Overview", with the route and the concept it is seen from kept.

  Advanced has no "Seen from" switch, no mark and no tier line. Its trail is the trail of the node's page, with no step added (B13 rule h). Its address carries "Advanced" and its tab, keeps the route and the concept the word is seen from, and opens Advanced again on the same tab. The browser's Back from Advanced returns to the page before. A relationship's page has no link "Advanced" (B18).

- [ ] **Its tabs (B21).** Advanced opens on "Neo4j properties" (X198). For a word, the tab row reads "Neo4j properties" as the tab in view, then "Stored JSON" (X198) as quiet plain text, until story 18 builds that tab and makes it a link (settled at planning, Q2). For a node that is not a word (a tag node, a change entry, a person node, a placeholder or a node outside every concept), Advanced holds "Neo4j properties" only, with no tab row (B20, B21). A node outside every concept is not a word (D53), so it has no "Stored JSON"; its json tag node, which holds its JSON, is among its tag nodes.

- [ ] **The key, the address and the labels (B21, B16).** "Neo4j properties" lists, top to bottom:
  - "tapestryKey" with the node's tapestryKey whole, in mono, and the button "Copy key" (X199), which copies the key;
  - "Address of this node" (X199) with the node's short address, in mono: the instance's web address, then `/explorer/node/`, then the tapestryKey. The button "Copy link" (X13) beside it copies that short address, and under them stands "Only the owner and the admins of this instance can open this link." (X200). Opened, the short address opens the node's page with no route (B16, story 8);
  - "Labels" (X199), each label as the graph stores it, as square tags.

  Check figure: on the owner's instance the JSON Schema node of the concept written content, which R3-AdvancedNeo4j draws, has the tapestryKey `0227ccfa-5684-4b0c-8795-965e76e44e7d` and the labels ListItem, JSONSchema and TapestryNode.

- [ ] **"Author on record" (D36, X201, X202).** The row "Author on record" (X199) reads one of four values (X201), by the public key the node records as its author:
  - "this instance's assistant", when it is the instance's assistant key;
  - "the instance's owner", when it is the instance's owner's key;
  - "another author", for any other key;
  - "No author recorded", when the node records none.

  Where a key is recorded, it follows the value, cut to 8 characters. The caption "A node that a graph operation makes carries this instance's assistant as its author, whoever made it. A change entry says who made a change." (X202) stands under every value, "No author recorded" included. The assistant key and the owner's key differ on every instance, so the Explorer reads them from the instance it runs on and never holds them as fixed values. A tag node and a change entry record no author and read "No author recorded". A person node reads "No author recorded": the public key it holds is the person it stands for, not an author (settled at planning, Q3). A word's own page still says nothing of its author (D36).

  Check figures on the owner's instance: the JSON Schema node of the concept written content reads "this instance's assistant", then `a7173e2c…`. The concept header tag by another author (`bcf39326-…`) reads "another author", then `82b75e47…`. The name tag node of "The RHF probability interpretation" reads "No author recorded", as R3-AdvancedTagNode draws it.

- [ ] **"Tag nodes · {n}" (B21, L25).** The row "Tag nodes · {n}" (X199) holds one entry for each tag node of the node. Each entry is a link to the tag node's page, whose words are the tag node's worked-out name, "{type} tag node of {name}" (B27, story 15). Under the link stands the first 80 characters of the tag's value, in mono. The json tag node's entry draws no value. Where an entry draws the value, the link's accessible name is its words, " · ", then the value as drawn (L25). A node with no tag node has no such row, as R3-AdvancedTagNode draws it for a tag node.

  Check figure: the JSON Schema node of the concept written content reads "Tag nodes · 7": tag nodes of type name, d, z, description, o, z and json.

- [ ] **The raw properties (B21, X203, L23, X204).** The table of every raw property the node stores follows, under "Property" and "Value" (X203). Each row holds the property's name as stored and its value as stored, both in mono, tapestryKey and tapestryValue among them. A property that holds a time as a number of seconds, such as created_at and tapestryJsonUpdatedAt, shows the stored number with the readable date under it, as in "19 Nov 2026, 17:41 UTC". A long value shows its first 300 characters, then "Show all", and "Show less" once open (X70), as a tag node's "Value" does on its page (settled at planning, Q1). The last row is "Neo4j id" (L23), with Neo4j's own id and, under it, "Neo4j's own id. It can change. Use the tapestryKey." (X204).

  Check figures on the owner's instance:

  | Node | Its raw properties | Neo4j id |
  |---|---|---|
  | JSON Schema node of the concept written content | 8: created_at (1795110103, 19 Nov 2026, 17:41 UTC), kind, name, pubkey, tapestryJsonUpdatedAt (1797101930, 12 Dec 2026, 18:58 UTC), tapestryKey, tapestryValue, uuid | `4:48890623-5340-4776-a924-86eff079a7b4:5174` |
  | name tag node of "The RHF probability interpretation" (`728c9b5a-…`) | 4: tapestryKey, type, uuid, value | `4:48890623-5340-4776-a924-86eff079a7b4:24593` |
  | json tag node of "installed firmware" (`964552a6-…`) | its value holds 409,029 characters | |

  The Neo4j id is Neo4j's element id, whole: the owner chose it at Architecture on 2026-12-13 over the integer id the drawing shows (5174, 24593), which Neo4j 5 deprecates (ADR 0004, Decision 6).

- [ ] **Every state, and "Copy key" and "Copy link" (B34, X14, X15).** While the Explorer reads, the page shows a skeleton under "Reading {name}…" (X85). When the read fails, the failure panel says "The Explorer could not read {name}." (X43) with "Try again" (X33), and "Try again" reads again. When the graph holds no node of that key, the page shows the not-found card of P14. "Copy key" and "Copy link" each read "Copied" (X14) for two seconds after a press, and "Could not copy. Select the text and copy it yourself." (X15) stands beside the button when the browser refuses. Each state shows in Light and in Dark. The refusal stands for a reader who is neither the instance's owner nor an admin, and Advanced reads nothing of the graph for that reader.

## Concepts touched

None changes. Advanced reads one node of the graph by its tapestryKey, as story 15's pages do: its labels, its raw properties, its tag nodes (`HAS_TAG`) with each tag's type and value, and Neo4j's own id. It compares the node's recorded author key with this instance's assistant key and its owner's key, each resolved on the instance at runtime (CLAUDE.md, "Per-deployment SBA pubkey"). No graph writes, no new firmware handles, and no hardcoded assistant key.

## Out of scope

- **"Stored JSON"**, the second tab, with its three cards and the card "Compared" (queue story 18). This story leaves "Stored JSON" in the tab row as quiet plain text.
- **Hints** on "tapestryKey" and "Author on record", and the terms panel (D58).
- **Any edit**, of a word's stored JSON or of anything else (D3, open questions 40 and 41). Advanced only reads.
- **A person's name** in "Author on record": the Explorer shows no names yet (D57, NW7).
- **The narrow window, the keyboard and accessibility as a whole** (queue story 28 checks them). This story gives its links and buttons their accessible names.

## Open questions

None left. The owner answered three questions at this story's planning on 2026-12-13, each with the recommended answer:

- **Q1. A long raw value.** On the owner's instance a json tag node's value runs to 409,029 characters (the word "installed firmware"), and a change entry's "changes" to 45,599. The design draws each value whole, wrapping in its cell, and gives no rule for a long one. The owner chose "300, then Show all (Recommended)": its first 300 characters, then "Show all" and "Show less" (X70), as a tag node's "Value" shows on its page, over "Whole, wrapped".
- **Q2. A word's tab row before story 18.** B21 gives a word two tabs, and Advanced with one tab has no tab row. The owner chose "Row, Stored JSON plain (Recommended)": a word's Advanced shows the tab row now, "Neo4j properties" in view and "Stored JSON" as quiet plain text until story 18 makes it a link, as "Advanced" stood in a word's tab row before this story. The other choice was no tab row for a word until story 18.
- **Q3. A person node's "Author on record".** A person node holds a public key, the person it stands for, and its tapestryKey, nothing else. No screen draws its Advanced. The owner chose "No author recorded (Recommended)", since that key is no author, over reading it as any recorded key, which would make the owner's own person node read "the instance's owner".

Settled by this story's reading of the design, without a question:

- "Back to {name}" opens the node's page on "Overview" (the queue's "returns to the node's page"). The browser's Back returns to whichever tab the reader left.
- A node with no tag node has no row "Tag nodes", as R3-AdvancedTagNode draws it for a tag node.
- The raw table shows every key whole. The canvas cuts keys to 8 characters by its privacy pass, not by a rule of the product ("How the privacy pass changed the values").
- A change entry's raw table shows every property it stores, its byPubkey whole among them. Its "Overview" leaves that key out (story 15), and Advanced shows the node as the graph stores it.

PRD open questions that stay open and bear on this story: 2 (the instance's own changes to another author's word, for story 18), 45 (who may read a graph, beside the line X200). Open question 7 is answered (D62).

## Planning evidence

Read-only calls to david.tapestry.ninja's public read endpoint on 2026-12-13:

- Property names on its 29,442 nodes: tapestryKey, uuid, value, type, at, operation, keys, byRole, changes, byPubkey, pubkey, kind, created_at, name, tapestryJsonUpdatedAt, tapestryValue, id, value1, installed, cameFrom, slug, aTag, sentIds, sentTo, content, tapestryOwnSections. The longest value of `value` is 409,029 characters, and of `changes` 45,599. created_at and tapestryJsonUpdatedAt hold seconds.
- A node has at most 12 properties and at most 17 tag nodes; 858 nodes that are not tag nodes or change entries have none.
- Every person node holds only `pubkey` and `tapestryKey`. Each of the three placeholders holds `tapestryKey`, `uuid`, `kind` and `pubkey`.
- The graph holds 22 AUTHORS relationships. Each runs from the person node whose key is the node's own `pubkey`.

## Linked artifacts

- ADR: [`engineering-team/decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md`](../../decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md)
- Test plan: [`engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md`](4-advanced-neo4j-properties.test-plan.md)
- Review: [`engineering-team/reviews/tapestry-explorer-nodes/4-advanced-neo4j-properties.md`](../../reviews/tapestry-explorer-nodes/4-advanced-neo4j-properties.md) (PASS, 2026-12-13)

## Evidence

**On staging (2026-12-13, UTC).** On the owner's yes, the story merged into staging at 15:53:25 UTC as `eba40bc41` (TapestryProtocol/tapestry#450). The merge used `--match-head-commit` on the PR's head, `44f6ae4f8`. That head holds one merge of staging, which brought in #447, #448 and #449.
- **Before the merge:** CI passed on that head (the six `stack-free-part` jobs and `stack-free`). The safe-to-merge check answered safe on its first attempt, at 15:53:18.
- **The deploy:** run 49130518028 succeeded, its deploy job taking 1 minute 55 seconds.

The smoke test's first three tiers passed:
- **Readiness:** staging was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** `/`, a user page, `/tapestry`, `/tapestry/concepts`, `/tapestry/settings`, `/developers`, `/about`, `/explorer/concepts`, `get-user-counts`, `/api/owner/pubkey`, `/api/relays` and `/api/auth/status` answered 200. `get-user-data` for the known-active key answered the expected 504 in 16.7 s. The profile search found 2 of 314 hits for "jack".
- **The read:** the served docs list 278 API paths, one more than before the deploy: `/api/tapestry/graph/describe-properties`. Signed out, it answers 401 with "Sign in as the owner or an admin to do this.", by POST and by GET.
- **The bundle:** staging served `index-CNnceVA8.js` in place of `index-DWcR1nT-.js`. It holds "Neo4j properties", "Stored JSON", "Show all", "Show less", "No author recorded" and `explorer-raw-table`.

**The CSS break and its fix.** The visual pass, in a Chrome session signed in on staging, found Advanced's raw table running past its card. The cause: the merge of staging into the branch dropped the closing brace of `.explorer .explorer-col-preview, .explorer .explorer-cell-preview` in `ui/src/pages/explorer/explorer.css`. Git counted the final `}` of both sides' new blocks as shared, and the resolution left it closing the wrong block.
- **The effect:** Vite bundles every stylesheet into one file, so every rule after the unclosed one nested inside it: 74% of the served CSS (458 KB of 618 KB). That included all four `@font-face` rules and the shared `app-`, `btn-`, `nav-`, `header-` and `form-` styles. Pages outside the Explorer rendered unstyled, in Times; Advanced lost its own rules. Production was never affected.
- **Why nothing caught it:** no test checked that explorer.css parses, and the UI was not rebuilt after the merge. OPEN.md row `2026-12-13-merge-resolution-broke-staging-css`.
- **The fix:** TapestryProtocol/tapestry#452 added the brace and AP10, which checks that explorer.css closes every block it opens. AP10 failed before the fix, naming line 1877, and passed after it. Every suite that reads explorer.css passed, CI passed, and a `vite build` gave flat CSS. On the owner's yes, it merged at 16:29:25 UTC as `4faf7b49b`, after a safe verdict at 16:29:20. Deploy run 49134353046 succeeded in 1 minute 32 seconds.
- **After the fix:** staging serves `index-p7QTx3KV.css`, 430 KB, with nothing nested under the preview rule and the four `@font-face` rules at the top level. `/tapestry/concepts` renders styled again. A hold on promoting staging to main was set at about 16:05 and lifted at 16:36.

**Advanced on staging, after the fix.** The same Chrome session ran these checks, read-only.

| Node | What it showed |
|---|---|
| dog's concept header (`beec32c2-7e1f-4031-bddd-c1a7cdccf2bc`), from the last link of its tab row | the kind line "Word · concept header of dog · the node the concept starts from"; "Back to dog", linking to Overview with the route kept; X196. The tabs: "Neo4j properties" in view, then "Stored JSON" as plain text. The labels NostrEvent, ListHeader, ConceptHeader and TapestryNode. "this instance's assistant" `8e901369…`, with X202. "Tag nodes · 5": concept-graph, d, json, names, slug, with value previews and none under json. Ten raw properties and "Neo4j id" `4:de0869ec-cbc7-42dc-bad2-03248d71aaa7:1633`, with X204. Readable dates under `created_at` (21 Nov 2026, 22:08 UTC) and `tapestryJsonUpdatedAt` (12 Dec 2026, 23:03 UTC). "Show all" under `installed` opened it (308 to 682 characters) and became "Show less". |
| its d tag node (`fb9937a6-9e46-4a17-b414-f47d4d765f7f`), from its "Tag nodes" link | the kind line "Node · a tag node, which is not a word", "no name of its own", and no tab row. The labels NostrEventTag and TapestryNode. "No author recorded", with X202. No "Tag nodes" row. Four raw properties and "Neo4j id" `…:3326499`. The browser's Back returned to the tag node's page, with its route. |

- **The table:** in fixed layout, it is as wide as its card (1,194 of 1,196 px), with names and values aligned to the top and left and wrapping anywhere. The page doesn't scroll sideways.
- **Light and Dark:** read in both; the colors come from the tokens.
- **The console:** no errors.
- **Not run on staging:**
  - what "Copy key" and "Copy link" put on the clipboard;
  - X128's link at Tier 1;
  - a change entry's solo "Advanced";
  - the reading, failure and not-found states.

  The rendered tests hold them: AP4 the copies, AP1 X128's link, AP2 the change entry, and AP8 the states.
- **Seen in passing:** staging's preview column is left-aligned. `.explorer .explorer-table td` outranks the preview rule's `text-align: right`, which predates this story. OPEN.md row `2026-12-13-explorer-preview-cell-align-overridden`.

Loom answered A11.17 "verified, weakly" on the merge: no teammate has reviewed it. The records are in the main checkout's `tmp/explorer-nodes-3/`, `tmp/a11-17-owner-check/` and `tmp/a11-17-gate-runs/`.

**On production (2026-12-13, UTC).** The owner approved the whole bundle ("Yes, all of it"), and the story reached main through TapestryProtocol/tapestry#455. That PR's branch, `promote/a11-17-advanced-2026-12-13`, was pinned at staging's `4faf7b49b`, #452's merge and the last commit smoke-tested in full. It merged at 19:20:15 UTC as `114f4a813`, with `--match-head-commit`.
- **The bundle:** besides this story and its fix (#450, #452), it carried A11.9 (#443), A11.16 (#444), A11.12 (#445), A11.4.a (#446), A11.24 (#448), A11.25 (#449), the fixes #447 and #453, and A11.8's production records (#442). It left out A11.19 (#451) and this story's staging records (#454), which landed after the pin. None of the bundle changes firmware files, setup, packages or workflows, so nothing ran at deploy.
- **Before the merge:** CI passed on that head (the six `stack-free-part` jobs, `stack-free`, `main-source-guard`). The safe-to-merge check answered safe on its first attempt, at 19:20:09.
- **The deploy:** run 49152538105 succeeded, its deploy job taking 1 minute 45 seconds.

The smoke test passed:
- **Readiness:** production was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** the same set as on staging answered 200. `get-user-data` gave the expected 504 in 16.2 s, and the profile search found 2 of 384 hits for "jack".
- **The reads:** the served docs list 278 API paths (276 before). `describe-part` (#445) and `describe-properties` join, and both answer 401 signed out.
- **The bundle:** production serves `index-D0L8Qxms.js` and `index-p7QTx3KV.css`, the files staging served at `4faf7b49b`. The CSS is flat: nothing nested under the preview rule, and all four `@font-face` rules at the top level.

A Chrome session signed in on production then read Advanced, read-only. Its reads answered, so the session is the owner's or an admin's.
- **dog's concept header** (`87f09952-a14f-47eb-98f7-ff7a9aed81c0`), from the last link of its tab row:
  - the tabs "Neo4j properties" and "Stored JSON";
  - the labels NostrEvent, ListHeader, ConceptHeader and TapestryNode;
  - "this instance's assistant" `919ba08a…`;
  - "Tag nodes · 5";
  - eight raw properties, with readable dates under `created_at` (22 Nov 2026, 06:08 UTC) and `tapestryJsonUpdatedAt` (12 Dec 2026, 22:29 UTC);
  - "Neo4j id" `4:9dce8f2e-ee7d-4e72-bfb5-38d49106456c:1633`.

  The table fits its card, and the page doesn't scroll sideways.
- **Its d tag node** (`b3437458-35f0-43b7-aa14-ea0e9a0ef34b`):
  - "Node · a tag node, which is not a word", "no name of its own", and no tab row;
  - "No author recorded" and no "Tag nodes" row;
  - four raw properties and "Neo4j id" `…:4625385`.
- **Light and Dark:** read in both. No console errors.
- **Outside the Explorer:** `/tapestry/concepts` renders styled, with its four font faces.
