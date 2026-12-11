# Story 113: The Tapestries pages read the instance's concepts from the graph

**Status:** Built, review round 1 fixed, awaiting re-review
**Created:** 2026-12-10
**Type:** Feature (two reads move from the relay's letters to the graph)

## Background

The Tapestries pages are View Tapestries, the form that makes a Tapestry, and a Tapestry's own page (`ui/src/pages/tapestries/`, routes under `/tapestry/tapestries`). Two of their reads still go to the relay for the instance's own concepts:

1. **The concept picker** (`useConceptOptions.js`) loads the graph's concept headers and also scans the relay for kind 39998 letters signed by the instance's assistant. It offers a concept that only a letter names.
2. **A Tapestry's imports** (`useTapestryGraph.js`) resolve from the graph only through a member concept's core nodes. Every other import is read from the relay, even when the graph holds its node.

The pages also build a firmware concept's address themselves. The directory and the create form write `39998:<assistant>:tapestry`, and the picker builds the prefix of every such address. The kernel table in `src/lib/installedFirmware.js` is meant to be the one place that holds that rule.

A firmware installed by `lifecycle seed-firmware`, or from a file, has no letters. An instance updated from an older firmware may hold that firmware's letters. In the first case the relay has nothing to add. In the second it can show an older copy, or offer a concept the installed firmware no longer has.

Story 80 added the installed-firmware reader, and story 96 moved status and the Firmware Explorer onto it. This story is the Tapestries pages' part of the same epic.

## User-facing description

The owner opens Create New Tapestry and searches for a concept. The picker offers the concepts in the instance's graph: the installed firmware's and the owner's own. A firmware concept is offered whether or not the relay holds a letter for it, under the name the graph has.

The owner opens a Tapestry. Each member concept shows with its own graph, read from the instance's graph. The relay is asked only for an import the graph does not hold, such as another author's concept graph. If the graph can't be read, the page says that it shows what the relay holds.

On an instance whose graph holds no `tapestry` concept, View Tapestries and the create form say that the concept is not installed.

## Acceptance criteria

- [x] **AC1: the picker reads the graph alone.** The picker's options are the concept headers the server marks `own`, one per handle, sorted by name. The create form, the add control and the take-out control make no relay scan for kind 39998. A header letter the graph has no node for is not offered.
- [x] **AC2: a firmware concept with no letter is offered and picked.** Over the answers of a graph that seed-firmware filled alone, with a relay that holds no header letter, Create New Tapestry offers `word` and `dog`. The Tapestry it publishes names the picked concept as a member and imports its concept graph at the address the graph holds.
- [x] **AC3: the graph's copy wins over an older letter.** When the relay holds a header letter for a concept under another name, the picker shows the graph's name. When the relay holds a letter for a concept graph the graph also holds, the Tapestry's page shows the graph's copy and does not ask the relay for it.
- [x] **AC4: one read answers nodes' JSON by address.** `GET /api/concept-graph/node-json` takes one to 50 `uuid` values and answers `{ success, count, nodes: [{ uuid, json }] }`, one entry per distinct address in the order asked. `json` is the node's JSON with an `lmdb:` reference followed, or null when the graph has no JSON object there. It is a public read, it is in the OpenAPI document, and it runs with no firmware folder.
- [x] **AC5: an import resolves by its own address, graph first.** The Tapestry's page asks the new read for the addresses of the Tapestry's imports, and uses the `graph` block of each node the graph holds. This covers an import with no member node in the Tapestry. It no longer fetches a member's core nodes to resolve imports.
- [x] **AC6: the relay is asked only for what the graph lacks.** An import the new read answers with no `graph` block is read from the relay by its address, as today. Another author's concept graph that the graph does not hold still shows from its letter.
- [x] **AC7: the three states of the graph.** The picker's read answers the same headers for a firmware with its installed-firmware list and for today's install with no list. Over a graph that holds only the kernel table's concepts it answers those. Over an empty graph it answers none: the add control on a Tapestry's page shows no match, and the create form says the `tapestry` concept is not installed and draws no form (AC14).
- [x] **AC8: a failed graph read is said.** When the picker's read fails, the picker shows "Could not load concepts:" with the message and does not stay loading. When the import read fails on a Tapestry's page, the imports resolve from the relay and the page shows "The graph couldn't be read, so this page shows what the relay holds."
- [x] **AC9: the reader's names.** `src/lib/nodeJson.js` takes its relationship name from the installed-firmware reader, after the route has loaded it, and builds no address. No server file of these reads requires the files module or reads the firmware's folder.
- [x] **AC12: the server answers the `tapestry` concept's address.** `GET /api/concept-graph/firmware-concept/tapestry` answers `{ success, slug, installed, address, basis }` from the reader. With or without a list it takes the address from the reader's `conceptAddress`, the kernel rule's address for a slug in the kernel table. It is installed only when the graph holds a concept header there. Otherwise it answers `installed: false` and `address: null`. A slug the kernel table does not name answers 404.
- [x] **AC13: the UI builds no firmware concept's address.** The directory scans and the create form tags with the address the server gave, whatever it is. No file under `ui/src/pages/tapestries/` builds `39998:<key>:<slug>`. The picker keeps the headers marked `own` and builds no prefix.
- [x] **AC14: not installed is said, and Neo4j down keeps the own list.** With `installed: false`, View Tapestries shows "The tapestry concept is not installed on this instance, so it has no Tapestries of its own." and still lists Tapestries held under another author's concept. The create form shows "The tapestry concept is not installed on this instance, so a Tapestry can't be made here." and draws no form. When the graph can't be read, the read answers 500 with the kernel rule's address: View Tapestries lists the instance's own Tapestries the relay holds there, as it did before this story, and shows "The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept." When the read fails with no address, View Tapestries shows "Could not read the tapestry concept:" with the message. The create form shows that line on any failed read and draws no form. With the graph up, the picker reads the graph alone.
- [x] **AC10: the allowed list is unchanged.** The list of files that may read the firmware's files holds 19 before and after. This story does not edit `test/operations/firmware-files-readers.test.js`.
- [x] **AC11: the pages show a seeded firmware in a browser.** A browser check answers the pages' routes from a fixture that a Node suite pins to the real handlers' answers over a seeded graph. It covers AC2, AC3, AC6, AC7's empty graph, AC8, AC13 and AC14.

## Out of scope

- Opening a Tapestry whose own letter the relay lacks. The page shows "Tapestry not found." as today (ADR 0113 Decision 8, a proposal for the owner).
- Where a row of View Tapestries comes from: the relay for the instance's own, the graph for those held under another author's concept.
- The add and take-out builders in `tapestryDraft.mjs`, the publishing paths, and the graph write behind `POST /api/strfry/publish`.
- A member's detail pane, which already reads the graph.
- Marking which concepts in the picker are firmware's.
- The addresses ADR 0113 Decision 13 lists as left: a concept graph's address, the match for another author's `tapestry` concept, and three files outside these pages.
- The graph helpers' firmware checks, the normalize routes, the audit route and the class-thread pull, which other stories of this epic change.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Departures

From the build:

- The fixture `tests/brainstorm/fixtures/tapestries-seeded.json` arrived with the code, since it holds the real handlers' answers.
- TR14 reads the `LISTED` array of the readers suite, not the whole file, whose comments name the reader's file.
- `test/create-tapestry.test.js` R2 was re-aimed. It asserted the text `:tapestry` in `Index.jsx`, which AC13 forbids.
- `tests/brainstorm/tapestries-nav-and-directory.spec.js` AC-5 fails, and fails the same way at this story's base: it expects the create form's old placeholder.

From review round 1:

- Two of the round's new cases were wrong as first committed and were fixed with the code. TC11 expected a 500 with no assistant key, where nothing is read and the answer is a 200 not installed with no address. P14's guard address was one character short of 512.
- The batch limit is enforced on the client by chunking, not by a POST body (ADR 0113 Amendment 2).

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0113-tapestries-pages-read-the-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.test-plan.md`
- Builds on: stories 80 and 96 of this folder; ADR `tapestries/0008` (graph-first concept reads), which this story supersedes in part; ADR `tapestries/0009` (the directory's second source), which is unchanged
- Ledger: `2026-12-05-tapestry-page-reads-the-relay-only`, which stays open
