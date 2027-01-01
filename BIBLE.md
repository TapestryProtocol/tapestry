# Tapestry Bible

> **Audience:** AI agents and developers joining the Tapestry project.
> Read this file to fully onboard — it covers what Tapestry is, how it works, what's been built, what's in progress, and how to contribute.
>
> Specifics of the reference deployment at `tapestry.brainstorm.world` (deploy targets, droplet specs, CI/CD workflows, branch protection ruleset, active team, tracking issues, operational gotchas we've hit) live in a sibling document: [OPERATIONS.md](./OPERATIONS.md). If you're forking this repo to run your own instance, BIBLE is the doc you want — OPERATIONS describes someone else's running instance.

**Last updated:** 2026-12-21 (content: §7 and the API table, from firmware-safety-switch #4 / ADR firmware-safety-switch/0004: a load-bearing refusal names its case in `loadBearing` (and update-node's its `fields`), an accepted load-bearing delete says its case, `lifecycle firmware-edits` lists the firmware edits for the owner, and seed-firmware takes `takeRelationships`; prior: 2026-12-20 — §1, §3, §10, §12, §15, §16, and §21 — replaced references to the retired standalone `tapestry-cli` repository with the current external `tapestry` CLI in `clients/cli` and internal `bin/tapestry.js`, rewrote §12 to cover installing from `clients/cli`, instance selection, key/profile sign-in, and links to `clients/cli/README.md` and `clients/cli/skill/SKILL.md`, and pointed §10 at `docs/GRAPH_RULES.md` and the `rules` operations; prior: 2026-12-19 — §7 and the API table, from firmware-safety-switch #1 / ADR firmware-safety-switch/0001: today's install stops for firmware edits (409 `firmware-edited`) unless `undoFirmwareEdits` or `keepFirmwareEdits` is sent, the boot install sends `keepFirmwareEdits` and so runs seed-firmware alone over edits, and six files may read `firmware/active/`; prior: 2026-12-16 — §2, "Who builds on it", and §3, "Related projects": Tapestry has its own GitHub organization, and NosFabrica builds Brainstorm on it; prior: 2026-12-11 — §7, from graph-operations-first-slice #120 / ADR graph-operations-first-slice/0120: code reads the installed firmware from the graph through `src/lib/installedFirmware.js`, whose `KERNEL` table holds the reader's slug-and-address assumption, and the files that still build firmware addresses themselves are listed in a test; five files still read `firmware/active/` (today's install, the rules generator, seed-firmware's source and the carried-files reader), and a test holds that list; `install-status` counts seed-firmware's `TapestryNode` headers when the instance has an installed-firmware list, and the boot install still runs today's install over such an instance; prior: 2026-12-04 — §29 — a node is a Word if and only if its validation node is a JSON Schema, so a node whose content is a file, such as a JPEG, is not a Word, and only a Word has a tapestryJson; a validation node judges the element's whole Neo4j node, its tapestryValue, its tapestryCache and its other properties, as the node's state requires; ratified and not built, and stated apart from what an instance does today, with two more obligations and the points left open; §9, §10, §19 and §21 follow — tapestry-lmdb-protocol #2 / ADR 0002; prior: 2026-12-01 — §29 and §30 — a node's content is its tapestryValue and a copy the graph can rebuild is its tapestryCache, a node's state (Packed or Expanded) says which copy counts, and the Tapestry LMDB keeps values that exist nowhere else, which are part of the self, apart from its cache; §29 is retitled "A Node's Content and Its Copies" and states the ratified model apart from what an instance does today, since almost none of it is built; §4, §6, §8 and §21 follow — tapestry-lmdb-protocol #1 / ADR 0001; prior: 2026-11-29 — the whole BIBLE — the instance's own assistant is the Second Brain Assistant (SBA), a Tapestry Assistant always says whose it is, and Trust Assertions are written out, so "TA" leaves the living text; §21 points to NosFabrica/protocols' CONCEPTS.md for the words and keeps tapestry's facts, with an entry for the SBA, §14 says which assistant each key slot holds, §31 names the SBA and keeps its doctrine, and the code keeps its names — assistant-terms #1 / ADR 0001; prior: 2026-11-26 — §14 Assistant Keys — the generic signer signs as the TA only for the owner or a direct local call and refuses an admin 403, as it has since 2026-10-11 (security-auth-exposure ADR 0005, owner's decision 3; OPEN.md row 269), where the section still called it owner-or-admin — doc lane, review `security-auth-exposure/bible-14-generic-signer-owner-only`; prior: 2026-11-21 — §7 + §22 — firmware's community references import each letter, then prune what an earlier letter left, so each header, and each copy of a curator's header and superset, holds its letter's tags once; a reference whose curator is the instance's own assistant is skipped, in today's install and in seed-firmware's target alike; and a pass-2-only install puts seed-firmware's write on a community-reference header whose letter carries the `b` back as its letter says — community-reference #39 / ADR community-reference/0035; prior: 2026-11-21 — §7 + §11 — `lifecycle seed-firmware` (`POST /api/tapestry/lifecycle/seed-firmware`) installs the firmware as nodes of the instance's own, unsigned, keeping what was edited, beside today's install; its installed-firmware graph is at `39999:<assistant>:installed-firmware`; an instance it alone installed reads as not installed to `install-status`, so the boot install runs today's install over it; and the two installs mustn't run at once — graph-operations-first-slice #37 / ADR graph-operations-first-slice/0037; prior: 2026-11-17 — §6 — the property tree is the authority for a concept's JSON Schema: each property node holds its piece of the schema, and `graph add-property`, `update-property`, `remove-property` and `set-schema` change the property nodes and rebuild the JSON schema node from them in one write, with no event — graph-operations-first-slice #18 / ADR graph-operations-first-slice/0018; prior: 2026-11-17 — §10 + §21 + §29 — what a concept's schema describes: a node's tapestryJson, in its fully realized form; the rule `element-fits-schema` and the derive step judge it through one check, `_schemas.js`, and give one verdict; a write sets aside what only the derive step builds, its `graphContext` — graph-operations-first-slice #42 / ADRs graph-operations-first-slice/0020a and 0042; prior: 2026-11-13 — §6 + §29 — a tapestryKey on every node: every node carries the label `TapestryNode` and a `tapestryKey` from the moment it is made (`keyNode`), lookups by address name `NostrEvent|TapestryNode`, event-less nodes are made without `NostrEvent`, and `lifecycle migrate` (`tapestry-keys`, `event-less-nodes`) brings older nodes in line and adds the rule `tapestry_key` and the index `tapestry_node_uuid` — graph-operations-foundation #3 / ADR graph-operations-foundation/0003; prior: 2026-11-07 — §6 + §11 + §16 — confirming held removals on the tagging pipeline panel: the owner confirms a pass's held removals from the panel after a prompt, admins see the control disabled; `POST /api/tagging-edges/confirm-held-removals` runs as one controller step, refuses a second confirmation of a pending held list and one that cannot be recorded, and answers with an `outcome`; who confirmed is in the private record of actions, and the public status's pending confirmation carries no who; the status gains `overdue`, the server's verdict on whether the pass is overdue; a pass that took up a confirmation records when it was made — tagging-edges story #7 / ADR tagging-edges/0007; prior: 2026-10-29, §7 + §11 + §13 + §14 + §21 + §22 + §25 + §28 — facts checked against the code: §11 gains the concept-graph reads (`/neighbors` shows no direction), `GET /api/relay/external` (without `strict=1` an unreachable relay reads as empty; OPEN.md row 314), the list-header disposition routes (Me rows prepare, sign with NIP-07 and commit; My Assistant rows are signed by the server), `GET /api/trusted-dictionary`, `GET /api/assistant/roster` and `GET /api/setup/status`, what `create-set` and `add-to-set` really do, and `runCypher`'s `neo4j.int()` rule (OPEN.md row 178); §7 install step 1e walks only the manifest's concepts; §13 the naming rule, `DataTable`'s `filterKeys` and `renderExpanded`, the avatar menus' one link list, `SetupStatusProvider`, Simple Lists' scoring rule (`curated-dlist-update` ADR 0004), the curation plan computed in the browser, and Active b-tags' Showing × Signed by; §14 Assistant Keys — an admin's assistant key sits in the customer slot; §21 Tapestry Harness; §22 every firmware concept is to get a shared concept, and foreign community-reference headers are told from duplicates by the `ConceptHeader` label; § Assistant Keys, the glossary and §25 — Update publishes curation copies since `curated-dlist-update` story 6; §28 the ORE PRs are the pre-move repo's; prior: 2026-10-28 — §6 + §11 + §16 + §24 — running and stopping the gap-filling pass on the tagging pipeline panel: the owner or an admin runs a pass (`POST /api/tagging-edges/pass/run`, refused plainly while one is waiting or running) and stops one (`POST /api/tagging-edges/pass/stop`: a waiting pass is taken out of line, a running one stops at its next safe point with the outcome `stopped`, `reasonCode: 'requested'`); each start is its own job; who started or stopped each pass is a private record, read at the gated `GET /api/tagging-edges/pass/record`; the status gains `control` and each report `job`; `POST /api/run-task` answers for this pass as Run does, and refuses it with the task queue off; the real-time switch rows say which check answers and what the cross-site rule refuses — tagging-edges #6 / ADR 0006; prior: 2026-10-27 — §3 and §15 — this repo's address is `github.com/nousclawds4/tapestry` since the move of 2026-10-23; the CLIs stay under `nous-clawds4`; prior: 2026-10-11 — §11 `GET /api/assistant/attention` — Scores, Lists and Concepts are done when the viewer's Treasure Map gives the category to any Assistant, and carry `shared` (`partly` / `entirely`) when another Assistant holds it beside or instead of their own; the reason `other-assistants-only` is retired — assistant-shared-categories #1 (Design note, no ADR); prior: 2026-10-09 — §11 `GET /api/assistant/attention` — Scores, Lists and Concepts join the one attention answer: done when the viewer's newest Treasure Map gives the category to their own assistant, read through the Treasure Map page's category rule, now in `src/lib/treasureMapCategories.mjs` — assistant-trusted-content-status #1 / ADR 0001; prior: §11 `GET /api/assistant/attention` + §14 Assistant Keys — the attention answer checks `profile` too: seven items of the assistant's published profile, read for the viewer's own assistant, with a Done badge on the hub; the one writer gains a second caller, the checklist's one-click fixes at `/assistant/profile`; the stamped avatar becomes every person's own, at `GET /api/assistant/my-picture` behind one gate — assistant-profile-checklist #1–#3 / ADRs 0001–0003; prior: 2026-10-09 — §11 + §14 — the Outbox Relays action: `GET /api/assistant/attention` also answers `outbox-relays` (the outbox relays the assistant's newest kind 10002 names, local relay first, with the page's suggestions), and an assistant's key signs its NIP-65 relay list through the narrow `POST /api/assistant/outbox-relays/publish` — assistant-outbox-relays #1–#3 / ADRs 0001–0003; prior: 2026-10-01 — §4 + §6 + §11 + §16 — the real-time path's switch on the tagging pipeline panel: the owner or an admin turns the path on and off from Settings › Relays › Tagging pipeline, after a prompt before off; the server enforces who (`POST /api/tagging-edges/realtime/switch`, now owner or admin) and the last change wins; each change records who (owner or admin, an 8-character key) and when, the latest and the last 10, readable only by a signed-in owner or admin at the new `GET /api/tagging-edges/realtime/switch`; the public status's `onSince` is the last off-to-on time, and its new `inStartWindow` keeps a normal start from showing as a failure — tagging-edges #5 / ADR 0005; prior: §11 + §16 — the tagging pipeline panel: Settings › Relays › Tagging pipeline shows the gap-filling pass, the real-time path and the drift between relay and graph to the owner and admins, and changes nothing; §11 adds its drift count, `GET /api/tagging-edges/drift-counts`, for a signed-in owner or admin only — tagging-edges #4 / ADR 0004; prior: §4 + §6 + §11 + §16 — the real-time path writes `TAGS` within a minute of the relay storing a tagging or acting on its author's revoke: supervisord program `tagging-edges-realtime`, shipped off, with an owner-only switch at `POST /api/tagging-edges/realtime/switch` and a status at `GET /api/tagging-edges/realtime/status`; §11's rule for the pass's error text also replaces host names and bracketed IPv6 addresses with ports (CF-3 from tagging-edges #2's review) — tagging-edges #3 / ADR 0003; prior: §6 + §11 + §16 — the gap-filling pass writes `TAGS`: task `reconcileTaggingEdges` follows the relay's current version at each tagging address, holds large removals for owner confirmation, and reports at `GET /api/tagging-edges/status`; the uniqueness rule `tags_address` is created at control-panel start — tagging-edges #2 / ADR 0002; prior: §6 + §21 + §30 — the `TAGS` relationship (tagger → tagged person, one per tagging) is defined by a pure contract, `src/lib/tagging-edges/`; no pipeline writes it yet — tagging-edges #1 / ADR 0001; prior: §11 both assistant routes + §14 Assistant Keys — each identification tag's definition has its own author (Nous for "My Tapestry Assistant", Nous' Tapestry Assistant for "My Tapestry Owner"), and "My Agent" / "My Human" are parked — identification-tags-authorship #1 / ADR 0001; prior: §11 `POST /api/assistant/identification-tags/publish` + §14 Assistant Keys — an assistant's key signs its two identification taggings of its person through one narrow route — assistant-identification-tags #3 / ADR 0003; prior: §11 `GET /api/assistant/attention` — one answer for which Assistant Management actions need attention, for the signed-in viewer's own assistant; today the identification-tags check — assistant-identification-tags #1 / ADR 0001; prior: §14 Assistant Keys — the one writer's page is the Edit Assistant Profile page, `/assistant/profile/edit` — assistant-management #1 / ADR 0001; prior: §11 `/api/strfry/publish` row + §14 Assistant Keys — an assistant's kind 0 has one writer, `POST /api/assistant/publish-profile` (the signed-in person's own assistant, with content), and the generic signer never signs a kind 0 as the assistant — assistant-profile #5 / ADR 0005; prior: §25 + glossary + § Assistant Keys — the header endpoint writes `"pointer"` since curated-dlist-update story 2 (older headers keep `inherit-items` until Update upgrades them) — curated-dlist-update #2; prior: §25 + glossary + § Assistant Keys — the curation copy convention: curated lists link with `"pointer"` and hold curation copies (NIP-18 `q` back-references, removal by NIP-09); `"inherit-items"` stays registered, and the header endpoint stops emitting it with curated-dlist-update story 2 — curated-dlist-update #1; prior: §6 — the `NostrEvent` label also marks event-less nodes (an event-form address with no `id`); §11 — `POST /api/normalize/add-subset` + `GET /api/normalize/node-primitives` — node-primitives #1 / ADR 0001; prior: § Assistant Keys — the "TA designation on kind 10040" status paragraph refreshed at the book close: merge-preserve shipped (#7), per-DList entries wired (#4–#6), resolver still future — dlist-curation close; prior: §25 + glossary — the `b` type registry gains `"inherit-items"` (item inheritance, additive; `INHERITS_ITEMS_FROM` as the target relationship; derivation not yet updated) — dlist-curation #3; prior: § Assistant Keys — the "TA designation on kind 10040" paragraph now also covers **per-DList curation entries** (`dlist-curation` ADR 0002: `["<kind>:<d-tag>", <assistant>, <relay>]`, `dlist-header` reserved, wiring status) — dlist-curation #2; prior: §3 "The wider estate" — names the NosFabrica production repos and the shared `NosFabrica/protocols` spec repo (whose `ECOSYSTEM.md` is the canonical estate inventory); closes the gap where the sanctioned onboarding path never mentioned the production half of the estate — estate-wiring; prior: §31 The Self and Its Keys — ratifies the instance-identity doctrine (the TA pubkey is the instance's "me"; the Owner a distinct correspondent; absorption explicit, chosen per feature) + §30 cross-ref + §16 changelog row — self-ontology #2 / ADR 0002, F0 of the shared-concepts-adoption book; prior: §6 tapestry elements author `word` + brain-first authoring note (misdiagnosis corrected), §16 changelog row — brain-first-tapestry-authoring book / ADR tapestries/0007; prior: §30 The Self and Its Stores — ratifies the self ontology (Neo4j = the definitive "me"; LMDB = subordinate cache; events = "letters") plus the binding obligations it creates — self-ontology #1 / ADR 0001; prior: §29 Derived-JSON Store — documents the standalone tapestry-store LMDB layer (`tapestryKey` + `lmdb:` pointers), alongside a `handlePut` await fix; §6 graph-embedding convention + §13 Tapestries area + §16 changelog — tapestries book; §11 relationship primitives + probe, §13 set-detail route + owner placement affordances — graph-curation-ui / relationship-primitives)

---

## Table of Contents

1. [What Is Tapestry?](#1-what-is-tapestry)
2. [Vision and Why It Matters](#2-vision-and-why-it-matters)
3. [Repos and Branches](#3-repos-and-branches)
4. [Architecture](#4-architecture)
5. [The Tapestry Protocol](#5-the-tapestry-protocol)
6. [The Concept Graph Data Model](#6-the-concept-graph-data-model)
7. [Firmware](#7-firmware)
8. [Word-Wrapper JSON Format](#8-word-wrapper-json-format)
9. [Core Nodes of a Concept](#9-core-nodes-of-a-concept)
10. [Normalization Rules](#10-normalization-rules)
11. [API Reference](#11-api-reference)
12. [CLI Reference](#12-cli-reference)
13. [React UI Structure](#13-react-ui-structure)
14. [Configuration](#14-configuration)
15. [Development Workflow](#15-development-workflow)
16. [What's Been Built](#16-whats-been-built)
17. [What's In Progress](#17-whats-in-progress)
18. [What's Yet To Be Built](#18-whats-yet-to-be-built)
19. [Key Design Decisions](#19-key-design-decisions)
20. [People](#20-people)
21. [Glossary](#21-glossary)
22. [Community-Reference Model](#22-community-reference-model)
23. [Class Thread Relationships (`n`, `s`)](#23-class-thread-relationships-n-s)
24. [Task Queue (BullMQ behind /api/run-task)](#24-task-queue-bullmq-behind-apirun-task)
25. [The Inherit-From Tag (`b`)](#25-the-inherit-from-tag-b)
26. [Resolved Definition](#26-resolved-definition)
27. [Point of View (PoV) Resolution](#27-point-of-view-pov-resolution)
28. [Open Ranking (ORE) Provider](#28-open-ranking-ore-provider)
29. [A Node's Content and Its Copies: tapestryValue, tapestryCache and the Tapestry LMDB](#29-a-nodes-content-and-its-copies-tapestryvalue-tapestrycache-and-the-tapestry-lmdb)
30. [The Self and Its Stores](#30-the-self-and-its-stores)
31. [The Self and Its Keys](#31-the-self-and-its-keys)

---

## 1. What Is Tapestry?

Tapestry is a **decentralized knowledge graph protocol and application** built on [nostr](https://nostr.com). It lets communities collaboratively curate structured data — lists, categories, schemas, properties — without any central authority.

At its core, Tapestry takes flat nostr events (specifically "DList" events — Decentralized Lists) and weaves them into a navigable, validated **concept graph** stored in Neo4j. Think of it as a decentralized ontology engine where anyone can define concepts, anyone can contribute elements, and the community uses Web of Trust (GrapeRank) to achieve "loose consensus" on which definitions and curations are trustworthy.

**What this repo includes:**

- **tapestry** (server + UI) — Docker container running strfry (nostr relay) + Neo4j (graph DB) + Express (API + React UI), with an internal `tapestry` command (`bin/tapestry.js`) inside the container.
- **clients/cli** (`tapestry`) — External command-line tool that signs in with a nostr key and calls the instance's graph operations under `/api/tapestry/` (§12).
- **clients/mcp** (`tapestry-mcp`) — MCP server built beside the CLI, exposing the instance's operations over stdio ([`clients/mcp/README.md`](./clients/mcp/README.md)).

---

## 2. Vision and Why It Matters

### The Problem
Structured knowledge on the internet lives in centralized silos — Wikipedia, Wikidata, Google Knowledge Graph. These are maintained by gatekeepers. Decentralized alternatives (like plain nostr) give you free speech but no structured data.

### The Solution
Tapestry brings **structured, validated, community-curated data** to nostr. Any concept (dogs, programming languages, medical conditions, restaurant types) can be defined as a DList with:
- A concept header (what is this thing?)
- A superset (the set of all instances)
- A JSON schema (what properties should instances have?)
- Properties (name, breed, color...)
- Elements (Fido, Rover, Rex...)

Multiple people can define the same concept independently. The **Grapevine** (Web of Trust algorithm) determines which definitions achieve **loose consensus** — Alice's and Bob's webs of trust overlap enough to converge on shared definitions without any central coordinator.

### Who builds on it
The protocol is general-purpose: anyone can run an instance or build a product on it. The first product is Brainstorm, a search engine from [NosFabrica](https://nosfabrica.com). §3's [Related projects](#related-projects) says how the two fit together.

---

## 3. Repos and Branches

| Repo | URL | Default Branch | Description |
|------|-----|----------------|-------------|
| **tapestry** | `github.com/TapestryProtocol/tapestry` | `main` | Docker stack (strfry + Neo4j + Express + React UI + Meilisearch + NIP-50 proxy + firmware), the `tapestry` CLI (`clients/cli`), and the MCP server (`clients/mcp`) |

The older standalone CLI repository (`nous-clawds4/tapestry-cli`, last updated March 2026) is retired and replaced by [`clients/cli`](./clients/cli/README.md) in this repository (§12).

### Related projects

Tapestry is an open-source project with its own GitHub organization, [TapestryProtocol](https://github.com/TapestryProtocol). [NosFabrica](https://github.com/NosFabrica) is a company that builds Brainstorm on it ([brainstorm.world](https://brainstorm.world)), and its team does most of the work on Tapestry today. Features and protocols are often tried here first, then adopted by Brainstorm's production repos.

These repos are the closest to this one. [ECOSYSTEM.md in `NosFabrica/protocols`](https://github.com/NosFabrica/protocols/blob/main/ECOSYSTEM.md) lists every repository and deployment, with its role.

| Repo | Role |
|------|------|
| [`NosFabrica/protocols`](https://github.com/NosFabrica/protocols) | Shared protocol specifications, where drafts from [`protocols/`](./protocols/README.md) here go once they're ready for wider use, and the list of repositories and deployments |
| [`NosFabrica/Brainstorm-UI`](https://github.com/NosFabrica/Brainstorm-UI) | Brainstorm's production web UI |
| [`NosFabrica/brainstorm_server`](https://github.com/NosFabrica/brainstorm_server) | Brainstorm's production backend: event ingest, GrapeRank runs, Trusted Assertion publishing, Vespa profile search |
| [`NosFabrica/brainstorm_graperank_algorithm`](https://github.com/NosFabrica/brainstorm_graperank_algorithm) | The GrapeRank computation (Java worker) |
| [`nous-clawds4/brainstorm-cli`](https://github.com/nous-clawds4/brainstorm-cli) | CLI for LLM agents against the production Brainstorm backend |

### Recommended branch strategy

`main` is the production branch — direct push triggers a deploy via `.github/workflows/deploy-tapestry.yml`. Standard contribution flow uses an intermediate `staging` branch as a verification gate:

```
feat/foo (off staging)
  → PR → staging   → CI auto-deploys to a staging environment
  → verify
  → PR → main      → CI auto-deploys to production
```

Long-lived sandbox branches (e.g. for substantial in-progress features that need their own deploy environment) follow the same pattern: dedicated branch + dedicated workflow + dedicated droplet.

For the specific branches and deploy targets configured in the reference deployment at `tapestry.brainstorm.world` (including `staging`, `feature-magic-carpet`, and a few legacy/parked branches), see [OPERATIONS.md §1–§2](./OPERATIONS.md).

---

## 4. Architecture

```
┌──────────────────────────────────────────────────────────┐
│              tapestry container                           │
│                                                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐           │
│  │  strfry   │  │  Neo4j   │  │   Express    │           │
│  │  (relay)  │  │  (graph) │  │  (API + UI)  │           │
│  │  :7777    │  │  :7687   │  │  :7778       │           │
│  └─────┬────┘  └──────────┘  └──────────────┘           │
│        │                                                  │
│  ┌─────┴──────────┐                                      │
│  │  nip50-proxy   │  NIP-50 search → Meilisearch         │
│  │  :7780         │  all other traffic → strfry           │
│  └────────────────┘                                      │
│        │                                                  │
│  ┌─────┴──────────┐                                      │
│  │  nginx (:80)   │  reverse proxy                       │
│  └────────────────┘                                      │
│        │                                                  │
└────────┼─────────────────────────────────────────────────┘
         │
    Port 80 (host) — or 127.0.0.1:8080 behind host nginx

┌────────────────────────┐   ┌────────────────────────┐
│  nostr-search-api      │   │  nostr-search-meili    │
│  (Express, :3069)      │──→│  (Meilisearch, :7700)  │
│  Live ingestion +      │   │  Full-text search index │
│  search proxy          │   │  2M+ profiles          │
└────────┬───────────────┘   └────────────────────────┘
         │
         │ WebSocket (kind 0 events)
         ↓
    tapestry:80/relay (strfry)
```

### Services

| Service | Port | Role |
|---------|------|------|
| **strfry** | 7777 (internal WS) | High-performance C++ nostr relay, patched with Redis integration. After writing events to LMDB, pushes kind 3/10000/1984 events to Redis queue for streaming ETL. |
| **Neo4j** | 7474 (HTTP), 7687 (Bolt) | Graph database. Turns flat events into a navigable concept graph with labeled nodes and typed relationships. |
| **Express** | 7778 (internal) → 80 (host) | REST API server. Serves the React SPA from `dist/`, provides all API endpoints. Proxies search requests to nostr-search-api. In production behind host nginx, Docker binds to `127.0.0.1:8080:80`. |
| **nip50-proxy** | 7780 (internal) | NIP-50 relay proxy. Sits between nginx and strfry. Intercepts search REQs and routes them through Meilisearch + WoT scoring. Passes all other traffic to strfry transparently. Auto-triggers the WoT pipeline for new observers. |
| **stream-consumer** | — | Node.js process that reads events from Redis queue and writes NostrUser nodes + FOLLOWS/MUTES/REPORTS relationships to Neo4j via Bolt driver. Managed by supervisord. |
| **tagging-edges-realtime** | — | The tagging real-time path (§6 `TAGS`; ADR `tagging-edges/0003`). A bash wrapper, `src/pipeline/tagging-edges/realtime/run.sh`, idles while its switch is off (the shipped state; the owner or an admin turns it on and off, §11) and, while it is on, runs one Node process that holds a live subscription to strfry inside the container (`ws://127.0.0.1:7777`) and writes `TAGS` through the gap-filling pass's port. Separate from stream-consumer: it never reads the Redis queue. Managed by supervisord. |
| **nginx** | 80 (internal) | Reverse proxy routing `/api/*` to Express, `/relay` to nip50-proxy, etc. |
| **supervisord** | — | Process manager inside the container. Controls all services (neo4j, strfry, strfry-router, nip50-proxy, stream-consumer, brainstorm, tagging-edges-realtime). |
| **redis** | 6379 (Docker network only) | Separate Docker container. Message queue for streaming ETL — buffers events between strfry and the Neo4j consumer. ~50MB RAM. |
| **nostr-search-api** | 3069 | Search API server. Connects to strfry via WebSocket for live kind 0 ingestion, proxies search queries to Meilisearch, handles WoT score loading. |
| **nostr-search-meili** | 7700 | Meilisearch instance (pinned at `v1.12.8` in `docker-compose.yml`). Full-text search index for nostr profiles. Searchable by name, NIP-05, bio, website, Lightning address. **Known issue:** v1.12 panics on certain queries (e.g. `q=primal`) due to a milli interner u16 overflow — `nostr-search/src/search.js` catches the panic and returns a friendly notice in place of a 500. See §17 "Meilisearch upgrade" for the path to a real fix. |

### Docker Volumes

| Volume | Mount | Purpose |
|--------|-------|---------|
| `tapestry-neo4j` | `/var/lib/neo4j/data` | Neo4j database |
| `tapestry-strfry` | `/var/lib/strfry` | strfry LMDB event store |
| `tapestry-data` | `/var/lib/brainstorm` | App data + user settings |
| `tapestry-logs` | `/var/log/brainstorm` | Logs |
| `nostr-search-meili` | `/meili_data` | Meilisearch index data |

**On the data volume — the Tapestry LMDB.** Separate from strfry's LMDB above, the control panel keeps its own application-level LMDB (the `lmdb` npm package) at `/var/lib/brainstorm/tapestry-lmdb` on the `tapestry-data` volume, holding derived per-node JSON keyed by each node's `tapestryKey`; `lifecycle backup` carries it and `restore` puts it back (ADR tapestry-lmdb-protocol/0003). Nothing may be kept there as its only copy yet: the derive step writes over a node's entry, and the value table that would keep such values apart is not built (§29). Don't confuse it with strfry's event store. See §29.

### Data Flow

```
External relays ──strfry router──→ strfry (local) ──import──→ Neo4j (graph)
                                       ↑                         ↑
                                 Express API ←──── React UI (browser)
                                       ↑
                                   NIP-07 signing (nos2x / Alby)

Profile search pipeline:
External relays ──strfry router──→ strfry ──WebSocket──→ nostr-search-api ──→ Meilisearch
  (userProfiles preset)          (kind 0)   (live ingest)    (index)         (full-text search)
                                                                                    ↑
                                                              Express proxy ←── React UI

NIP-50 relay search pipeline (for external nostr clients):
Client ──wss://relay──→ nginx ──→ nip50-proxy ──search──→ nostr-search-api ──→ Meilisearch
                                      │                                         (WoT-scored)
                                      └──non-search──→ strfry (passthrough)
```

1. **Sync**: `strfry sync` pulls events from external relays
2. **Import**: Events are imported into Neo4j as nodes with tags, labels, and relationships
3. **Normalize**: The concept graph normalizer creates derived structure (Superset nodes, wiring, etc.)

---

## 5. The Tapestry Protocol

**The wire format is specified in [protocols/drafts/tapestry-concepts.md](protocols/drafts/tapestry-concepts.md) — normative:** event kinds, a-tag addressing, the `z` parent pointer and the Tapestry-layer multi-`z` stamping position (deliberately-published items MAY carry multiple `z` stamps — `community-reference` ADR 0029; the base NIP permits multi-`z` and only *recommends* one per event), kind unification, `json`-tag data storage, the `concept-graph` header tag and its tag-else-compute resolution contract, and the derived-vs-explicit relationships principle. This section covers how this codebase implements it.

- **Addressing:** the a-tag address is stored as the `uuid` property on Neo4j nodes — the primary identifier throughout the system.
- **`concept-graph` tag:** emitted by `create-concept` on every kind-39998 ConceptHeader. The off-relay resolution contract exists because the `IS_THE_CONCEPT_GRAPH_FOR` Neo4j edge is invisible off-relay. ADR 0007, hybrid design C; the consumer is the deferred element/superset materialization stream.
- **Derived relationships:** the graph engine materializes derived (implicit) relationships as Neo4j edges from event structure — see §6 for the data model and relationship inventory.

---

## 6. The Concept Graph Data Model

### Neo4j Node Labels

| Label | Source | Description |
|-------|--------|-------------|
| `TapestryNode` | Every node | Carried by every node, with its `tapestryKey` (§29), from the moment the node is made; the uniqueness rule `tapestry_key` and the index `tapestry_node_uuid` are on this label. **Find a node by its address as `(:NostrEvent\|TapestryNode {uuid: …})`**, which finds it whether or not it came from an event; a scan or walk that should reach sets too (a concept's elements, z-tag scans, searches by name) names `NostrEvent\|ListItem`, events plus event-less sets (graph-operations-foundation ADR 0003 Decision 9) |
| `NostrEvent` | All events | Base label for any imported nostr event: "came from a nostr event". An **event-less node** — one that holds an event-form `uuid` (a-tag address) with no event behind it, i.e. no `id` (e.g. a set made by the closed `add-subset` route, node-primitives ADR 0001) — is made without it since graph-operations-foundation #3, and `lifecycle migrate --migration event-less-nodes` takes it off older ones. An event published later at its address gives it back. The import's placeholders for a referenced event that hasn't arrived keep it. "No `id`" is a fact about the node, not §30's provenance marking, which remains open |
| `ListHeader` | kind 9998/39998 | DList header |
| `ListItem` | kind 9999/39999 | DList item |
| `ClassThreadHeader` | Derived | A node that initiates a class thread (concept definition) |
| `Superset` | Derived | Superset node in the hierarchy |
| `Set` | Derived | A subset of a superset |
| `Property` | Derived | Property definition for a concept |
| `JSONSchema` | Derived | JSON Schema associated with a concept |
| `NostrUser` | All events | User node, one per unique pubkey |
| `NostrEventTag` | All events | Tag on an event |

### Relationship Types

#### Class Thread Relationships
| Relationship | Direction | Phase |
|-------------|-----------|-------|
| `IS_THE_CONCEPT_FOR` | ConceptHeader → Superset | Initiation |
| `IS_A_SUPERSET_OF` | Superset → Superset/Set | Propagation |
| `HAS_ELEMENT` | Superset/Set → Element | Termination |

#### Core Node Wiring
| Relationship | Direction |
|-------------|-----------|
| `IS_THE_JSON_SCHEMA_FOR` | JSONSchema → ConceptHeader |
| `IS_THE_PRIMARY_PROPERTY_FOR` | PrimaryProperty → ConceptHeader, or → JSONSchema (both are read; see Property Tree Structure) |
| `IS_THE_PROPERTIES_FOR` | PropertiesSet → ConceptHeader |
| `IS_THE_PROPERTY_TREE_GRAPH_FOR` | PropertyTreeGraph → ConceptHeader |
| `IS_THE_CORE_NODES_GRAPH_FOR` | CoreNodesGraph → ConceptHeader |
| `IS_THE_CONCEPT_GRAPH_FOR` | ConceptGraph → ConceptHeader |

#### Property Relationships
| Relationship | Direction |
|-------------|-----------|
| `IS_A_PROPERTY_OF` | Property → Primary Property (top-level) or Property → Property (nested) |
| `ENUMERATES` | Superset → Property (horizontal integration). It carries its type and nothing else: `graph enumerate` makes it with no event, and today's `POST /api/normalize/enumerate` signs a relationship event for it |

**Allowed values (horizontal integration).** A property an `ENUMERATES` ends at takes the elements of the source concept, the one whose superset the link starts at, as its values (ADR graph-operations-first-slice/0019). A value is `tapestry:<tapestryKey>` (§29), naming one element of the source for good, through renames: a field of type string holds one, and a list of strings any number. That is the default. A property may name another format in its own schema, `x-tapestry.valuesFrom`, set by `graph enumerate`'s `format` (ADR graph-operations-first-slice/0136): the path of a text field of the source, such as `rabbitBreed.slug`, which the source's JSON Schema requires and lists in `x-tapestry.unique`. A value is then the text an element holds there, and a later graph write is refused when it would break the field's promise, leave it empty, repeat a value, or change one that elements still hold (`format-in-use`, `value-missing`, `value-taken`, `value-in-use`); one `graph batch` renames an element and corrects its holders together. The rule `enumerated-value-allowed` (docs/GRAPH_RULES.md, rule 10) checks each value when `graph create-element`, `update-node` or `add-to-concept` writes it, against the source's elements as they are then, from the owner's point of view, as a read counts a node (§27; ADR graph-operations-first-slice/0011). No copy of the allowed values is kept, in the link, the property or the schema, so they follow the source with no further call; nothing that today's routes or an import write is checked. `graph unenumerate` takes the link out. `graph update-property` refuses a change that would leave a linked property unable to hold a reference, a type or keyword `graph enumerate` would refuse at link time (`enumerated-field`, ADR tapestry-explorer-change/0016): the link comes out first. Firmware install still writes its own five enumerations from a superset to the target concept's JSON schema, naming the field in a `destinationPath`, and `POST /api/normalize/apply-enumerations` copies their bare values into that schema: nothing the graph operations build reads those edges (ledger row `2026-11-19-enumerates-has-two-shapes`). For `word.wordTypes` the values are the concept headers' keys, and they are all it writes: each entry of `wordTypes` must be one of them. For `dog.breed` and `graph.graphType`, whose manifest entries turn on `enforce-wordType-conditionals`, it also writes a pair of conditionals for each value, tying the field's value to `word.wordTypes`. The manifest leaves the pair off for `word.wordTypes` itself, where it would compare the list with itself (story graph-operations-first-slice #46).

##### Property Tree Structure
The property tree mirrors the JSON Schema structure:
- **JSON Schema** ← Primary Property ← top-level properties ← nested properties
- Top-level schema properties wire to the **Primary Property** (not directly to the JSON Schema)
- Nested object properties wire to their parent property
- Each property node holds its **piece** of the concept's JSON Schema, in its JSON's `property.schema`: the field's definition exactly as the schema holds it, minus the contents of its `properties`, which are its children's (an empty `properties: {}` stays where they go). Beside it, `property` holds the property concept's view of the piece, rebuilt on every write: `key`, `type`, `title`, `description`, `required` (an object's list of required children) and `properties` (each child's full definition, in order, as the concept's schema holds it). That list is a copy, for reading the tree one node at a time: each child's own `property.schema` decides, and every property write rebuilds the copies above it (ADR graph-operations-first-slice/0138). A concept made before that has types alone there until its next property write or `graph align-properties`. The primary property holds the section's piece, under the concept's key.
- The tree is the authority (D10; §30): the concept's section is its pieces with each child's definition put back in its parent's `properties`, and the JSON schema node holds the schema's top level with that section. The graph property writes keep the two in line, and the first one on a concept whose tree isn't in line with its schema brings it in line first (ADR graph-operations-first-slice/0018). A list's item fields stay in its own piece.

**The primary property's own link, in both shapes.** `IS_THE_PRIMARY_PROPERTY_FOR` runs either from the primary property to its concept's header, beside an `IS_A_PROPERTY_OF` to that concept's JSON Schema node, or to the JSON Schema node alone, with no `IS_A_PROPERTY_OF`: that node's `IS_THE_JSON_SCHEMA_FOR` then leads on to the header. Both shapes are read, and so is a concept with all three links, as one is while it is moved. The first is still made; the second is coming in a later story (ADR graph-operations-first-slice/0139). `src/lib/primaryPropertyLink.js` holds the patterns every reader uses.

##### Deterministic D-Tags for Properties
Property events use deterministic d-tags: `<property-slug>-<8-char-sha256(parentUUID)>`.
This makes `generate-property-tree` **idempotent**: re-running produces identical event IDs,
strfry replaces existing events (kind 39999 is replaceable), and Neo4j MERGEs on UUID.
The graph property writes make a property node with no event at the same d-tag, with the first free versioning nonce (`~1` to `~99`) when another node holds it.

##### Two-Way Sync: JSON Schema ↔ Property Tree
| Direction | Endpoint | Notes |
|-----------|----------|-------|
| Schema → Tree | `POST /api/normalize/generate-property-tree` | Idempotent, safe to re-run |
| Tree → Schema | `POST /api/property/generate-json-schema` | Reads tree, writes to JSONSchema node |
| Both, with no event | `graph add-property`, `update-property`, `remove-property`, `set-schema` (`POST /api/tapestry/graph/<operation>`) | Change the property nodes, then rebuild the JSON schema node from them, in one transaction; nothing signed; the first write on a concept brings its tree in line with its schema (ADR graph-operations-first-slice/0018) |

#### Editorial Relationships (explicit events)
| Relationship | Meaning |
|-------------|---------|
| `IMPORT` | "I agree with your concept definition" — implies IS_A_SUPERSET_OF between supersets |
| `SUPERCEDES` | "I've evaluated your definition and replaced it with mine" — non-destructive |
| `PROVIDED_THE_TEMPLATE_FOR` | Provenance link from original to forked node |
| `REFERENCES` (concept-level) | Non-committal pointer with **two producers**: the firmware-install stub (local Concept Header → an external curator's Concept Header; Neo4j-only, `source:'firmware-community'`) and pointer-typed `b` tags (asserted, wire-derived, `source:'b-tag'`, kinds 39998/39999 — `community-reference` ADR 0029). NOT agreement, NOT `IS_A_SUPERSET_OF`. Disambiguate from the tag-level `REFERENCES` (`NostrEventTag → NostrEvent`, every `e`/`a` tag) by `source` + endpoint labels. See §22. |
| `INHERITS_FROM` | "My definition defers to the parent's, unless I override" — child→parent, live. NOT IMPORT (no absorption), NOT `IS_A_SUPERSET_OF`. Canonical (no `source`). Encoded as the **inherit-typed** single-char `b` tag (`["b",…,"inherit"]` — explicit; pointer-typed or untyped `b` derives `REFERENCES` instead, `community-reference` ADR 0029), not a descriptor event. See §25. |

#### Infrastructure
| Relationship | Meaning |
|-------------|---------|
| `AUTHORED` | NostrUser → NostrEvent |
| `HAS_TAG` | NostrEvent → NostrEventTag |

#### Social Graph Relationships (NostrUser → NostrUser)
Relationships between two `NostrUser` nodes, each projected from one kind of signed event. Each is a raw assertion by its author: no trust, rank or count is stored on it, and trust is applied per POV at read time (§27).

| Relationship | Direction | Source events |
|-------------|-----------|---------------|
| `FOLLOWS` | NostrUser → NostrUser | kind 3 (follow list) |
| `MUTES` | NostrUser → NostrUser | kind 10000 (mute list) |
| `REPORTS` | NostrUser → NostrUser | kind 1984 (NIP-56 report) |
| `TAGS` | NostrUser → NostrUser (tagger → tagged person) | kind 39999 carrying the canonical `nostr-user-tag` stamp or this deployment's own (a tagging — [protocols/drafts/tags.md](protocols/drafts/tags.md)) |

**`TAGS`** — one relationship per tagging, identified by the tagging's replaceable address. Every property comes from the tagging, except that a tagging naming its tag only by id takes `tagAddress` and `tagSlug` from the tag element its `e` names:

| Property | Meaning |
|----------|---------|
| `address` | `39999:<tagger>:<d>` — the relationship's identity (one per address) |
| `eventId` | id of the version that stands |
| `createdAt` | that version's `created_at`, unix seconds (not `timestamp`) |
| `polarity` | the first `polarity` tag's value exactly as published (`"1"`, `"-1"`, `"0"`, …), or null when absent |
| `tagAddress` | `39999:<tagAuthor>:<slug>` of the tag applied — the event's `a` (the tag's identity), or resolved from the tag element its `e` names; null when unresolved |
| `tagEventId` | the tag-element version the event names in `e` (provenance), or null |
| `tagSlug` | the part of `tagAddress` after `39999:<tagAuthor>:`, or null |
| `zCanonical` / `zLocal` | whether the event carries the canonical `nostr-user-tag` stamp / this deployment's own (relative to the reading deployment) |

- **Absent stance counts as apply.** Graph readers bucket with `coalesce(toFloat(r.polarity), 1.0)`: ≥ 0.5 apply, ≤ −0.5 dispute, otherwise neutral. That matches today's tag surfaces for every value on the relays today (`"1"`, `"-1"`, `"0"`, absent); malformed values such as `""`, `"NaN"` or `"-Infinity"` can bucket differently in Cypher and in JS.
- **One version stands:** the newer `created_at`; on a tie, the lower event id (NIP-01, as strfry keeps). A newer version naming a different person moves the relationship to that person; a newer version at the same address that is not a tagging retires it. Writers follow the relay's current version at the address — strfry has already applied this order and every deletion it honours — including an older version re-sent after a revoke that named only the newer version's id (ADR `tagging-edges/0002`). The database keeps one relationship per address: the uniqueness rule `tags_address`, created at control-panel start and known to both constraints checks (`GET /api/status/neo4j-constraints` and the Dashboard's list).
- **Revokes:** the relationship follows the relay. It is removed when the relay no longer holds the tagging, by any route the relay honours — among them the tagger's kind-5 deletion (NIP-09) naming the standing version's id, or the tagging's address with a `created_at` no earlier than that version's — and it stays while the relay holds the tagging, even when a deletion the relay did not act on names it. No writer removes on a kind-5 alone. The pass reads none. The real-time path follows the same rule: a deletion from the tagging's author prompts a look at the relay, never a removal by itself, and another author's deletion prompts nothing. The path removes only in answer to a new version stored at the address or its author's deletion naming the address, or naming by id the version the relationship records, or the latest version the path has seen at that address when the relationship records one it saw there before; and only when its own later read of the relay there finds no accepted version (ADR `tagging-edges/0003`, Amendment A1). The path compares no `created_at` for this: the relay tells it about stores in the order it makes them, so a deletion naming a version the path has since seen replaced there prompts nothing. A removal it cannot tie to such an event (a relay wipe, an operator's delete, a NIP-40 expiry, a newer version the relay deleted by id before announcing it, or while the path's connection to the relay was interrupted) waits for the next pass.
- **§30 class: event-projection** — re-derivable from the local relay (the tagging, plus the tag element it names), with one exception: a resolution (`tagAddress` / `tagSlug`) kept after its tag element is replaced cannot be re-derived, so writers keep it for that version. Every delete is scoped to one `TAGS` relationship. It holds no trust, no counts and no display names.

**Status:** the gap-filling pass writes `TAGS` — task `reconcileTaggingEdges` (`src/pipeline/tagging-edges/`, ADR `tagging-edges/0002`), run on demand or on a schedule (a disabled daily entry on fresh installs) under the `neo4j-heavy` resource class. Each completed run brings every relationship at a tagging address into agreement with this instance's relay (a lost race or a conflicting address is counted and left to the next pass), holds large removals (more than 50 and more than a tenth of the tagging relationships) for the owner to confirm, and leaves a report at `GET /api/tagging-edges/status`. The owner or an admin runs a pass, and stops one that is waiting or running, from the tagging pipeline panel or `POST /api/tagging-edges/pass/run` and `/pass/stop` (tagging-edges story 6, ADR `tagging-edges/0006`): a waiting pass is taken out of line and writes nothing; a running one stops at its next safe point (before and after it claims an owner confirmation, after each read, before each write batch) with the outcome `stopped`, `reasonCode: 'requested'`, what it wrote standing. Each report carries `job`, `{ id }` of the task-queue job that ran it, or null when the pass ran with no job id that D10's pattern accepts (a run outside the task queue, or a queue-dashboard id such as `manual run`); a report from before story 6 has no `job`. The status carries `control`, `{ queue, busy, gaveUp }`: which passes are waiting or running, since when, what a waiting one waits behind and whether a stop was asked for, with no who. Who started or stopped each pass (the owner or an admin with an 8-character key, the schedule, the owner's confirmation, a local call, or another way) and when is a private record on the data volume, `control/record.json` beside the report, which only a signed-in owner or admin may read (`GET /api/tagging-edges/pass/record`, §11). The owner confirms a pass's held removals from the same panel, after a prompt (tagging-edges story 7, ADR `tagging-edges/0007`): each confirmation the server accepts is recorded there too, as the owner with an 8-character key and when, and a confirmation that cannot be recorded is refused. The public status's pending confirmation carries no who, a report whose pass took up a confirmation records when it was made (`latest.confirmation.mintedAt`), and the status carries `overdue`, the server's verdict on whether the pass is overdue against its enabled schedule entries. Every writer derives it through `src/lib/tagging-edges/` (ADR `tagging-edges/0001`) and writes it through `src/pipeline/tagging-edges/graph.js`: the graph read before the relay read, each change locked, re-read and verified, and the keys outside the nine recorded in a pre-image file before an edge carrying them is changed or removed (ADR `tagging-edges/0002`). The real-time path (tagging-edges story 3, ADR `tagging-edges/0003`; supervisord program `tagging-edges-realtime`) is the second writer. It ships off, and the owner or an admin turns it on and off per instance, from the tagging pipeline panel or `POST /api/tagging-edges/realtime/switch`, with a record of who did it and when (tagging-edges story 5, ADR `tagging-edges/0005`); once on, a tagging the relay stores, or its author's revoke the relay acts on, shows up within a minute, by any way in. It catches up by itself after downtime, never creates a relationship for a version the relay held before its first start (that is the backfill's), leaves to the next pass the removals it cannot tie to an event, takes no pass lock or `neo4j-heavy` lease, and reports at `GET /api/tagging-edges/realtime/status`.

### The Class Thread

Every concept, when fully normalized, has a **class thread** — a path through the graph:

```
Initiation                    Propagation (0+ hops)              Termination
ConceptHeader ──IS_THE_CONCEPT_FOR──→ Superset ──IS_A_SUPERSET_OF──→ ... ──HAS_ELEMENT──→ Element
```

**Minimal example:**
```
(dog:ListHeader)──[:IS_THE_CONCEPT_FOR]──→(allDogs:Superset)──[:HAS_ELEMENT]──→(fido:ListItem)
```

**Hierarchical example:**
```
(animal)──→(allAnimals:Superset)──→(allDogs:Superset)──→(allSheepDogs:Superset)──→(rover:ListItem)
```

### Graph-embedding convention (Tapestries)

A **Tapestry** (`39998:<SBA>:tapestry`) is a subset of Graph — "a graph of concept graphs." Its elements are self-describing: a tapestry element (kind-39999) carries a top-level **`graph`** block alongside `tapestry` — and, since tapestries #7 (ADR 0007), newly authored elements also carry a top-level **`word`** section (`{slug, name, wordTypes}`, mirroring the word deriver's defaults). Legacy elements may lack `word`; readers must tolerate both shapes, and the republish builders pass unknown top-level sections through without retrofitting:

- `nodes` — the member concepts / supersets / synthetic property nodes (`{slug, uuid?, name?}`)
- `relationshipTypes` — `{slug (semantic, e.g. CLASS_THREAD_PROPAGATION), alias (Neo4j edge label, e.g. IS_A_SUPERSET_OF)}`
- `relationships` — the asserted integrations `{nodeFrom, relationshipType, nodeTo}` (referenced by slug)
- `imports` — the member concepts' `*-concept-graph` core nodes, resolved at read time

The Tapestries UI (§13) renders this **as-authored**: it reads the element — and resolves its `imports` — from **strfry** (the shipped read-side convention, ADR tapestries/0001). Authoring, however, is **brain-first** since tapestries #7 (ADR 0007, per §30): the shared publish endpoint imports the instance's *own* tapestry letters into Neo4j in the same request — ListItem label, `HAS_ELEMENT` placement, `tapestryKey`, derived LMDB doc — so owner-authored elements exist in the brain from creation. (The earlier "a reconcile drops tapestry elements" reading, `OPEN.md` #88, was a misdiagnosis — no pruning mechanism ever existed; elements were simply never written to Neo4j. See #136.) The directory also lists the tapestries the graph holds under another author's tapestry concept, such as one made on another instance and brought in with `import nostr` (ADR tapestries/0009): one graph read finds the kind-39999 nodes whose `z` tag names a `39998:<pubkey>:tapestry` other than the instance's own, and each one's record is read from strfry by its address. A letter in strfry under another author's tapestry concept that the graph doesn't hold isn't listed. The own concept's rows and the tapestry's page still read strfry: flipping those to the brain is #136 stage 2. A third-party letter published through the client-publish route still isn't brain-imported; another author's letter enters the graph through an import, such as `import nostr` (below). The curator-facing authoring UX remains an open product question — see `engineering-team/audits/tapestries/prd-seed.md`.

### How `import nostr` records an event

`import nostr` (`POST /api/tapestry/import/nostr`, §11; ADR graph-operations-first-slice/0032) records the nostr events it reads from one relay — by id or address, by a graph's address (the element, the letters its `graph.nodes` list and the graphs its `graph.imports` list), or by a filter — each in a transaction of its own, whoever signed it, once its id and signature verify. Nothing is signed, published or kept in strfry, and no rule is checked: whether a claim counts is decided at read time, per point of view (§27).

- **Keys, by NIP-01.** One node per event: a replaceable kind (0, 3, 10000–19999) at `uuid` `kind:pubkey:`, an addressable kind (30000–39999) at `kind:pubkey:d-tag` (`''` without a `d`), with `aTag` the same; any other kind at its id. One node holds an address's newest version: the later `created_at`, and on a tie the lower id. An older version changes nothing (`older`); a newer one updates the node in place, which keeps its `tapestryKey`. A node today's builders made for the same event is that node, and a replaceable event's node they keyed by id moves to its address. **The uniqueness rules are a precondition, not a check:** the import is built on the assumption that `nostrEvent_id`, `nostrEvent_uuid`, `nostrEventTag_uuid`, `nostrUser_pubkey` and `tapestry_key` exist, and never checks them as it runs (ADR graph-operations-first-slice/0032, Decision 13). On an instance set up through the Dashboard, Install Firmware waits for the first four (`src/api/status/queries/expectedNeo4jSchema.js`), and `lifecycle migrate --migration tapestry-keys` adds `tapestry_key` (§29). Without them, two imports of one event at once can make two nodes at one address; imports one after another stay correct.
- **The node.** `NostrEvent` and `TapestryNode` with its key, `ListHeader` (9998, 39998), `ListItem` (9999, 39999) or `Reaction` (7), and the role labels its JSON's `word.wordTypes` give (`Superset`, `Set`, `Property` for `property` and `primaryProperty`, `JSONSchema`), added and never taken out. A foreign header stays a `ListHeader`, never a `ConceptHeader`. It holds `id`, `pubkey`, `created_at`, `kind`, `uuid`, `name` and `tapestryValue` (the first `name` tag, else `names`, else `title`), and `content` for kind 7. (By ADR tapestry-lmdb-protocol/0001 the name stays in `name` and `tapestryValue` becomes the node's content. That isn't built: §29.) Its author's `NostrUser` node `AUTHORS` it (the Infrastructure table's `AUTHORED`: ledger row `2026-09-27-bible-s6-relationship-name-drift`).
- **Tags.** A `NostrEventTag` for each tag, `uuid` `<event id>_<index>` (the whole id), with `type` and `value` to `value4`, the tag's first five values; the node `HAS_TAG` each. A newer version's tags replace the older's.
- **Claims.** Each `e` and `a` tag `REFERENCES` what it names; a `b` tag gives `INHERITS_FROM` (inherit-typed) or `REFERENCES {source: 'b-tag'}` (§25); a `z` tag gives `HAS_ELEMENT` from each superset the named concept's header `IS_THE_CONCEPT_FOR` (never for `word`, §7); an `n` or `s` tag gives `HAS_ELEMENT` from the set or `IS_A_SUPERSET_OF` from the parent only when that address carries the claimant's key (§23); a relationship letter (`nodeFrom`, `nodeTo`, `relationshipType`) and a graph's `graph.relationships` give the relationship named, only between two nodes their author signed, named by address, and only of a type firmware declares outside its `nostr` category or `IMPORT`, `SUPERCEDES` and `PROVIDED_THE_TEMPLATE_FOR`. A newer version's tag claims replace the older's; a relationship letter's or a graph's stay.
- **Placeholders.** A claim's other end the graph doesn't hold gets a placeholder, a `NostrEvent` with no `created_at`: by address (`uuid`, `kind`, `pubkey`) or by id (`id` and `uuid` both the id), made only when no node holds it. The event fills it when it arrives, in either order; a placeholder keyed by its id is merged into the node at its address. A `z` claim makes none: it is made when the concept's `IS_THE_CONCEPT_FOR` arrives through an import, which wires every node whose `z` names the header but the instance's own.
- **The instance's own nodes** (§30) stay as the owner made them: a letter at one of their addresses, or holding one's id, answers `own` and changes nothing, and another author's claim reaches them only as a membership (`z`) or a reference (`e`, `a`, `b`).

### What `export nostr` records on a node

`export nostr` (`POST /api/tapestry/export/nostr`, §11; ADR graph-operations-first-slice/0034) publishes a scope as letters the instance's assistant signs, and records what was sent on each node a letter went out for. It never changes what the graph says about a node, only what is recorded about its letters:

- **`id` and `created_at`** become the letter's, once the instance's own relay accepted it (read back by id). So the node has a letter: a graph write that changes it answers `letterOutOfDate` until the next export sends a new one, and a later export's `tapestry:` link to it becomes its `nostr:naddr1…`. A new version is dated one second after the node's last letter at the least, so each is newer than the one before (NIP-01). The node's `uuid`, its address, never changes, so a node made here with no letter gets its letter at the address its write gave it.
- **`sentTo`** lists the relays that hold that letter: `own` for the instance's own relay, and each other relay by its URL. A letter re-sent unchanged to a relay that didn't have it adds that relay.
- **`sentIds`** lists the ids of the newest 20 letters export signed for the node, each once, the latest recorded last: each the instance's own relay accepted, whether the record set it on the node, found the node already holding it or left it `raced`, and each whose read-back didn't answer (`unread`), which the instance's own relay may hold. A re-send adds none. The importers' guard reads it (below).
- Nothing else changes: not the node's tags, labels or relationships, and it gets no `NostrEvent` label (D7). The record takes each node's write lock before it reads what the node holds. A node is set while its `id` is still the one the export read, or while it holds an older letter another export sent (one its `sentIds` lists), so of the letters export sent for a node it keeps the newest (NIP-01's order). A node that already holds this very letter, which another export signed in the same second, gets the relays that accepted it added to its `sentTo`, as a re-send does. A node that holds a newer letter export sent, or a letter no export sent, is left as it is, and the change says `raced`.
- **The call's change entry**, operation `export nostr`, holds a `letter-sent` change for each letter some relay accepted, and for each whose read-back didn't answer (`unread`), which its node records only in `sentIds`: the node, the letter's address and kind, `was` (the version it replaced, or null; the same as `now` when the node already held it), `now`, and each relay's answer. `graph history` finds it by each node, and a node `graph delete-node` takes out keeps its `id`, `created_at`, `sentTo` and `sentIds` among the properties its deletion entry keeps.

Only the instance's own nodes whose letter is the assistant's are signed: one made here with no letter, at an address that carries the assistant's key, or one the assistant signed before. Another author's node, the owner's included, is named by its address and never signed. A letter carries the node's tags as the graph holds them, with a set's `s` from its parent links (`IS_A_SUPERSET_OF`), an element's `z` stamps for its concept's pointer `b` tags, and its stored JSON without `graphContext`. A letter export sent doesn't come back over its node. Import nostr answers it `own`. Event-update, the I/O import and the client-publish route's brain-write hook turn away a letter the node holds, one older than it, or one its `sentIds` lists, even a newer one (after two exports raced, or a read-back didn't answer). `sentIds` keeps the newest 20. So once more than 20 of one node's letters in a row went unrecorded or raced, a letter only an earlier export sent isn't turned away by it. The guard reads only the node, never a change entry, so its cost doesn't grow with the graph's history.

**`export file` reads the same scope and records nothing.** `GET /api/tapestry/export/file` (§11; ADR firmware-from-file/0001) writes a Tapestry, export nostr's scope for a graph plus each concept's property tree, as one JSON file that names no instance, for loading into another instance without nostr. It changes nothing on a node. The format, its placeholders and its reports: [docs/TAPESTRY_GRAPH_FILE.md](docs/TAPESTRY_GRAPH_FILE.md). **`import file` reads such a file back** (`POST /api/tapestry/import/file`, §11; ADR firmware-from-file/0002) into an instance, all or nothing, in one transaction, and a newer version of a tapestry already here replaces the instance's own copy of it, keeping each node's key and deleting nothing but replaced tags and the relationships the file no longer has (firmware-from-file #3): the instance's key in the placeholder's place, each element's, set's and property's address recomputed over its parent's address here (the file's `dParent`), and each `{{KEY:…}}` the new node's key. Its nodes have no letter (§30): nothing is signed or sent, and surfaces that read the relay don't see them.

---

## 7. Firmware

The **firmware** is the canonical set of JSON definitions that describe the tapestry protocol's own meta-concepts. It sits between the fixed logic of the code and the dynamic data of the graph.

### Location

```
tapestry/firmware/
  versions/
    v0.0.1/          ← legacy
    v1.0.0/          ← current version
  active/             ← symlink to current version (versions/v1.0.0)
```

These files are what an install writes from. Once firmware is installed the server reads it from the graph, through `src/lib/installedFirmware.js`: relationship names, firmware concepts and their addresses, the rulebook, and which nodes firmware made. Six files may read `firmware/active/`: today's install (`src/firmware/install.js`, `src/firmware/element-sync.js`), the rules generator (`src/firmware/graph-rules.js`), `lifecycle seed-firmware`'s source, read through `src/firmware/target.js`, the firmware edits today's install would undo (`src/operations/catalog/lifecycle/_edits.js`, which builds seed-firmware's plan the same way), and `src/api/firmware/carried.js`, which reports what files the instance carries. A test holds that list (`test/operations/firmware-files-readers.test.js`). An instance whose firmware folder is empty starts and answers from the graph.

### What Firmware Defines

The v1.0.0 manifest (`manifest.json`) contains:

- **11 relationship types** (CLASS_THREAD_INITIATION, CLASS_THREAD_PROPAGATION, CLASS_THREAD_TERMINATION, CORE_NODE_JSON_SCHEMA, CORE_NODE_PRIMARY_PROPERTY, CORE_NODE_PROPERTIES, CORE_NODE_PROPERTY_TREE_GRAPH, CORE_NODE_CORE_GRAPH, CORE_NODE_CONCEPT_GRAPH, PROPERTY_MEMBERSHIP, PROPERTY_ENUMERATION)
- **41 concepts** organized by category (some concepts belong to multiple categories):
  - **Core (8):** superset, concept-header, primary-property, properties-set, json-schema, property-tree-graph, core-nodes-graph, concept-graph
  - **Graph-theoretic (7):** node-type, relationship, relationship-type, neo4j-property, graph, graph-type, word
  - **Graphs (5):** graph, property-tree-graph, core-nodes-graph, concept-graph, tapestry
  - **Nostr (7):** nostr-user, nostr-relay, nostr-event, nostr-kind, nostr-user-tag, nostr-event-tag, tagging-with-specific-tag
  - **Tag (5):** tag, nostr-user-tag, tag-pinning, nostr-event-tag, tagging-with-specific-tag
  - **Tapestry (3):** class-thread, word-wrapper, graph-rule
  - **Web-of-trust (2):** graperank, web-of-trust
  - **No category (11):** set, property, json-data-type, list, validation-tool, validation-tool-type, image, image-type, image-validation-script, plus example concepts (dog, dog-breed)
- **Elements:** json-data-types (string, number, integer, boolean, object, array, null), node-types, graph-types, validation-tool-types
- **Sets:** graphs, relationship-types (class-threads, core-nodes), validation-tools, properties, sets

### Key Design: Deterministic D-Tags

Firmware concepts use the slug as the d-tag, making UUIDs deterministic:
```
39998:<SBA-pubkey>:<slug>
```

Code that asks the installed-firmware reader takes a firmware concept's address from `conceptAddress(slug)` in `src/lib/installedFirmware.js`. The reader holds the kernel's slugs, the kind 39998 and the relationship types' names in one table there, `KERNEL`, with the assumption that firmware keeps these slugs at these addresses. The reader answers from the graph where the graph has an installed-firmware list, and from `KERNEL` otherwise. Other files still build a firmware concept's address from a slug themselves: today's install, through `conceptUuid(slug)` in `src/api/normalize/firmware.js`, seed-firmware, ten server files and three UI files. `test/operations/firmware-address-builders.test.js` lists them, and moving them onto the reader is a follow-up.

### Firmware Install

The install is a **two-pass process**:
1. **Pass 1:** Bootstrap all concepts + elements (creates events, publishes to strfry, imports to Neo4j)
2. **Pass 2:** Enrich JSON Schemas with full content

Triggered via the Dashboard "Install Tapestry firmware" button or `POST /api/firmware/install`.

**While an install runs, the instance's deploy-safety answer is unsafe.** `GET /api/deploy-safety/status` gives the reason `FIRMWARE_INSTALL_RUNNING`, so the safe-to-merge check holds any merge that would redeploy the instance and cut the install off. This holds for today's install and for `lifecycle seed-firmware`, below.
- Today's install counts itself in the control panel's memory.
- seed-firmware is read from the lifecycle lock (ADR deploy-safety-gate/0004).

Before installing on a deployed instance, see [docs/SAFE_TO_MERGE.md](docs/SAFE_TO_MERGE.md), "Before a firmware install".

Pass 1 ends by wiring and pruning (`src/firmware/install.js`). Step 1d adds `HAS_ELEMENT` from every concept's Superset to each node whose `z` names that concept (`word` skipped). Step 1e prunes a Superset's direct `HAS_ELEMENT` and `IS_A_SUPERSET_OF` edges when a longer class-thread path already reaches the target. Step 1e walks only `manifest.concepts` (those with a concept manifest), so edges hanging off a local, non-manifest concept survive an install, while step 1d re-adds any direct edge a `z` tag backs, even one pruned by hand.

**Elements an install keeps in line.** Step 1b creates each concept's elements from its `elements/*.json` files and leaves an element that is already there as it was. A concept whose manifest entry sets `updateElements` (only `graph-rule`) is brought in line instead. Each of its elements that the instance's assistant signed is re-signed in place, at the same address, whenever its JSON in the graph differs from its file, and left alone while they match. They differ when the file has changed, and also when someone has edited the element in the graph: the install puts that edit back. Another author's element with the same name is never signed over, and no element is deleted (ADR graph-operations-first-slice/0041 Decision 6). `graph-rule`'s element files are made from the rulebook, `docs/GRAPH_RULES.md`, and the rules' code by `node src/firmware/graph-rules.js`, one per rulebook entry, and are never edited by hand: a test fails until the script is run again after a rule changes.

**lifecycle seed-firmware.** Beside today's install, `POST /api/tapestry/lifecycle/seed-firmware` (the owner only; `tapestry lifecycle seed-firmware`) writes the same firmware as nodes of the instance's own, at the same addresses, with no letter: nothing is signed or sent to any relay (ADR graph-operations-first-slice/0037). It rebuilds what today's install leaves from the firmware's files (`src/firmware/target.js`), with two departures: the schemas pass 3b fills (four on firmware 1.0.0) are installed as their files say, and three concept graphs keep the form create-concept gives them. Run again, it brings a node in line unless it was edited since it was installed: an edited node is kept, a re-pointed `b` included, and the answer names what differs. `take` or `takeAll` brings kept nodes in line anyway, and graph-rule's items always follow the rulebook. Each node it writes records `cameFrom` (its file) and `installed` (what was installed). An installed-firmware graph at `39999:<assistant>:installed-firmware` lists what it installed and, apart, the relationships it kept, and `lifecycle status` reports it. Today's install stays the install until export nostr can sign what seed-firmware writes, which has three consequences:
- **The boot install still runs today's install over an instance seed-firmware installed.** `GET /api/firmware/install-status` counts the installed firmware's headers. With an installed-firmware list it counts a header labelled `NostrEvent` or `TapestryNode`, so an instance seed-firmware installed reads as installed. With no list it counts only headers labelled `NostrEvent`. With `TAPESTRY_FIRMWARE_ON_BOOT` set, the boot install (`tools/firmware-on-boot.sh`) skips the install only when the instance reads as installed and the script's own marker names the active version, and only a signing install the script ran writes that marker. So it runs today's signing install over an instance seed-firmware installed at the next start, and that undoes edits made in between, unless the graph holds firmware edits: then it runs seed-firmware alone (next bullet). An install whose answer holds `incomplete` (steps that failed or can't be confirmed) writes the marker too, and the script logs the counts and says to run the install again.
- **Today's install stops for firmware edits** (story firmware-safety-switch #1, ADR firmware-safety-switch/0001). Before it writes anything, `POST /api/firmware/install` reads the edits it would undo: the firmware nodes and relationships seed-firmware keeps that a graph operation's change entry names as changed. A change names a node by `node` or `nodes`, or a concept's header by `concept-updated`'s `concept`, and a relationship by its type and its two ends. A property write also counts its concept's property tree graph and primary property, which it rewrites without naming them.
  - Not counted: deletions (the next install puts a deleted item back), seed-firmware's and the migrations' writes, sections kept beside a firmware element, the end a relationship change names (a membership or an enumeration counts only as firmware's own relationship), a tolerated misfit's record, an edit since brought back in line, and what today's install left with nobody editing.
  - With edits, a run that writes (a single pass included) answers 409 `firmware-edited` and writes nothing. The answer holds the count and the first 20, each with what differs and when and by whom it was last changed.
  - `undoFirmwareEdits: true` runs the install anyway. A dry run runs as before and adds the list. With no edits every answer is as before.
  - `keepFirmwareEdits: true`, which the boot install sends, skips today's install over edits and runs seed-firmware alone: 200 with `skipped: 'firmware-edits'`. The script writes its marker, so the instance starts. Firmware parts new in the version then come in unsigned, until seed-firmware signs what it writes.
  - When seed-firmware's commit can't be confirmed, after an install or run alone, the answer is 500 `outcome-unknown`: what it wrote may or may not be saved, and running seed-firmware again is safe.
  - Edits that can't be read answer 500 `edits-unreadable`, and nothing runs. The Settings → Firmware page shows the stop and its list, with no undo control.
- **Firmware safety locks firmware's own items** (story firmware-safety-switch #2, ADR firmware-safety-switch/0002). The owner's switch, `GET` and `PUT /api/firmware-safety`, is stored in settings.json as `firmwareSafety` and read at every call, with no restart. It is on by default, and on when the settings file can't be read. While it is on, the graph operations refuse firmware's own concepts (`firmware-concept`), memberships (`firmware-membership`), set links (`firmware-link`) and nodes (`firmware-node`), each refusal ending with how the owner opens them, and the reads that predict those writes say so.
  - While it is off, those writes go through for everyone who can write, each keeping its change entry; a section kept beside a firmware element stays beside it. A firmware delete's `note` says the next firmware install puts the item back. The installed-firmware record stays locked even while firmware safety is off (`firmware-record`), changing only when firmware is installed. The installed-firmware reader's facts don't change.
  - A few changes firmware's own code relies on by name stay refused while it is off (`load-bearing`, 409): deleting one of the kernel's concepts or changing its slug; deleting one of the kernel's relationship types or changing its slug, alias or category; and deleting the set of neo4j properties that are also fields or the set of general-purpose relays. `acceptBreaking: true` makes the change anyway.
  - That refusal names its case in `loadBearing`: `concept`, `concept-slug`, `relationship-type`, `fields-set` or `relays-set`; update-node's also names in `fields` each of slug, alias and category the save would change. A delete `acceptBreaking` let through says its case in `loadBearing`, on its dry run's `would-delete` and on `deleted` (story firmware-safety-switch #4, ADR firmware-safety-switch/0004).
  - `GET /api/tapestry/lifecycle/firmware-edits` (the owner only; `tapestry lifecycle firmware-edits`) lists the edits the next install would undo, as the install's stop reads them, for one node (`node`: its own item and the relationships into it) or the whole graph (`first`), each relationship's ends with their names and `from` with its concept, and `wouldAdd`, how many firmware nodes the graph lacks, such as ones deleted here, which seed-firmware would put back. seed-firmware's `takeRelationships`, each `{ type, from, to }`, brings named kept relationships in line, a membership taken out among them.
  - The other guards hold either way: graph rules, other authors' claims, protected concepts, `firmware-prunes`, `firmware-slug`, `reserved-key` and `firmware-unlisted`. Turning it back on keeps every edit made while it was off, and the next install stops for them, as above. No answer says whether it is off.
  - While firmware safety is on, writes through `POST /api/neo4j/query` return 409 unless they carry the server's internal firmware install mark (`POST /api/firmware/install`); reads answer as today.
- **Don't run today's install and seed-firmware at once.** Today's install takes neither of seed-firmware's locks, and the two together can leave two nodes at one address (ledger row `2026-11-21-todays-install-races-seed-firmware`; ADR 0037 Amendment 3, item 7).
- **An install with `pass1: false` puts seed-firmware's write on a community-reference header back as its letter says.** For each header with a community reference the instance doesn't curate itself, whose last letter already carries a `b`, the community references re-import that letter and prune the tag nodes beside it (§22). Run after seed-firmware brought such a header in line, a pass-2-only install undoes that write (`community-reference` ADR 0035 Amendment 1, item 3). A default install runs Pass 1 first, which signs every header again.

---

## 8. Word-Wrapper JSON Format

**The format is specified in [protocols/drafts/tapestry-concepts.md](protocols/drafts/tapestry-concepts.md) → "The word-wrapper format" — normative** (structure, the `word` block, type-specific keys, worked examples). In this codebase, all core nodes and firmware concepts carry word-wrapper JSON in their `json` tag; firmware schemas validate it at install time (§7).

A node's `json`-tag value may be held **inline** (as above) or **offloaded** to the Tapestry LMDB as an `lmdb:<tapestryKey>` pointer, resolved transparently on read (§29). That is a local storage detail; the wire format is unchanged. **Don't offload.** The node's next derive writes over the entry, so an offload can lose the tag's content; §29, "Write / derive path", says what else holds it. Both offload routes refuse every caller, and the buttons that called them are gone from the Dashboard and a node's Overview page (§29).

---

## 9. Core Nodes of a Concept

**The 8-core-node scheme and the core-node wire shape are specified in [protocols/drafts/tapestry-concepts.md](protocols/drafts/tapestry-concepts.md) → "Core nodes of a concept" — normative.** In this deployment the well-known core-node concepts (`superset`, `json-schema`, `primary-property`, `properties-set`, `property-tree-graph`, `concept-graph`, `core-nodes-graph`) are firmware-published (§7), and core-node `z` tags point at those firmware concept handles.

The eight core nodes are a concept's whose elements are Words, as every concept today is, and what another concept has is open (§29).

### Health Audit

The UI at `Concepts → Detail → Health Audit` checks:
- Do all 8 core nodes exist?
- Does each have JSON?
- Is the JSON valid against its firmware schema?
- Are all wiring relationships present?

Buttons: **Create** (for missing nodes), **Fix JSON** (for invalid JSON), **Rebuild** (for valid JSON you want to regenerate).

---

## 10. Normalization Rules

Current graph rules are specified in [docs/GRAPH_RULES.md](./docs/GRAPH_RULES.md) and queried or checked through the operations `rules list-rules` (`GET /api/tapestry/rules/list-rules`), `rules check-brain` (`GET /api/tapestry/rules/check-brain`, running the firmware rules that are built (R10 and R11 are listed but not built) and three kept rulebook rules), `rules check`, and `rules repair` ([docs/GRAPH_OPERATIONS_CATALOG.md §4](./docs/GRAPH_OPERATIONS_CATALOG.md#4-rules)). Element schema validation (`element-fits-schema`) and `enumerated-value-allowed` are also checked across the graph by `graph list-misfits`.

Original 11-rule summary (historical baseline from the earlier DList/event model; parts are superseded by [docs/GRAPH_RULES.md](./docs/GRAPH_RULES.md) and `rules check-brain`):

| Rule | Description |
|------|-------------|
| **1** | Every concept MUST have a Superset |
| **2** | Every ListItem MUST have at least one valid parent pointer (z-tag) |
| **3** | Every element MUST be reachable via a class thread |
| **4** | Elements MUST validate against their concept's JSON Schema: a node's fully realized tapestryJson does (§29; ADR graph-operations-first-slice/0020a) |
| **5** | Superset nodes MUST reference the canonical superset concept |
| **6** | Explicit relationship events MUST have nodeFrom, nodeTo, relationshipType tags |
| **7** | No hard duplication (uniqueness constraints on id, pubkey, uuid) |
| **8** | Soft duplication resolved via IMPORT and SUPERCEDES |
| **9** | The Class Thread Anomaly — exactly one node is an element of its own superset (the concept-header concept) |
| **10** | Concept slugs MUST be locally unique |
| **11** | Every concept MUST have exactly one active JSON Schema node |

Rules 4 and 11 speak of a concept whose elements are Words. In the model, a validation node judges the whole node, as its state requires (§29, ratified and not built).

### Intentional Violations

Not all violations are bugs:
- **Work in progress** — partially defined concepts
- **Cross-author soft duplication** — expected in decentralized systems
- **Inferrable HAS_ELEMENT** — z-tag makes the relationship deducible; explicit edge optional for large concepts
- **Tolerated misfits** — an element the owner or an admin made with `graph create-element --tolerate true`, added with `graph add-to-concept --tolerate true`, or changed with `graph update-node --tolerate true`, although its JSON doesn't fit its concept's schema, kept to be fixed later; its change entry lists every problem, and `graph list-misfits` lists a concept's elements that don't fit it now, judged at the call: what is left to fix (the owner's principle `tolerance`; stories dlist-watchlist #1, #2, #3 and #6)

---

## 11. API Reference

Base URL: `http://localhost:8080`

### Normalization / Concept Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/normalize/create-concept` | Create a full concept (all 8 core nodes). Refuses a name this instance's key has already used, unless `overwrite: true`, which replaces its definition and schema |
| POST | `/api/normalize/skeleton` | Create missing core nodes for an existing concept |
| POST | `/api/normalize/json` | Regenerate JSON for core nodes |
| POST | `/api/normalize/create-element` | Create a new element of a concept |
| POST | `/api/normalize/save-schema` | Save/update a concept's JSON Schema |
| POST | `/api/normalize/save-element-json` | Save/update an element's JSON |
| POST | `/api/normalize/create-property` | Create a property for a concept |
| POST | `/api/normalize/generate-property-tree` | Generate property tree from JSON Schema (idempotent) |
| POST | `/api/normalize/prune-superset-edges` | Prune redundant direct Superset edges |
| POST | `/api/normalize/add-relationship` | Add ONE typed edge `(fromUuid)-[relType]->(toUuid)` between two existing nodes — strfry-free reference-graph edit; owner-gated; relType whitelist `HAS_ELEMENT`/`IS_A_SUPERSET_OF` (either spelling); idempotent (`created`/`already-existed`); graph-changing success carries a firmware-install-overwrite hazard `note` |
| POST | `/api/normalize/delete-relationship` | Delete that same single typed, directed edge — same gate/whitelist/idempotency (`deleted`/`not-found`), same hazard `note` |
| GET | `/api/normalize/relationship-primitives` | Read-only, credential-free deployment probe advertising the two primitives (registration evidence, not health) |
| POST | `/api/normalize/add-subset` | Closed (410). Use `graph create-set` instead |
| GET | `/api/normalize/node-primitives` | Read-only, credential-free deployment probe for the node-primitives surface (empty `operations` list; `add-subset` is closed) |
| POST | `/api/normalize/add-node-as-element` | Wire an existing node as element of a concept |
| POST | `/api/normalize/link-concepts` | Create IS_A_SUPERSET_OF between concepts. Open for now, to be closed: use `graph link-set` |
| POST | `/api/normalize/enumerate` | Create ENUMERATES relationship. Open for now, to be closed: use `graph enumerate` |
| POST | `/api/normalize/set-slug` | Closed (410). Use `graph update-concept` instead |
| POST | `/api/normalize/create-set` | Create a Set under a Superset or Set (`{name, description?, parentUuid}`; a legacy `parent` concept name resolves to its Superset). Signs a kind-39999 Set event (`z` → the `set` concept, `s` → the parent) into local strfry, adds `IS_A_SUPERSET_OF` from the parent, and emits a relationship descriptor event. The d-tag is `slug(name)-hash8(parentUuid)` (`childDTag`, `src/lib/dtag.js`), so the name and the parent are part of the set's address: settle both first. Idempotent by address (`alreadyExisted`). It does **not** register the set under the `set` concept; `add-relationship` from that concept's Superset does, and so does the next firmware install (step 1d, from the `z`; §7) |
| POST | `/api/normalize/add-to-set` | Add an element to a Set **by name** (`{setName, itemName}`): the set, then the item (a header by `names`, else an item by `name`), each resolved case-insensitively with `LIMIT 1`, so a name another node shares — a foreign community-reference header among them (§22) — can resolve to the wrong one. Re-signs an SBA-authored item with an `n` tag naming the set, and emits a relationship descriptor event. Prefer `add-relationship` (`HAS_ELEMENT`, by uuid): exact, idempotent, Neo4j-only |
| POST | `/api/normalize/fork-node` | Fork another author's node |
| POST | `/api/normalize/set-json-tag` | Set/update any node's json tag. Open for now, to be closed: use `graph update-node` |
| POST | `/api/normalize/migrate-primary-property-ztags` | Migrate z-tags to point to primary property concept |

### Firmware

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/firmware/install` | Install/reinstall firmware concepts; stops for firmware edits (409 `firmware-edited`) unless `undoFirmwareEdits` or `keepFirmwareEdits` (§7) |
| POST | `/api/tapestry/lifecycle/seed-firmware` | `lifecycle seed-firmware` (ADR graph-operations-first-slice/0037; §7). Installs or updates the firmware the instance carries as nodes of its own, unsigned, keeping what was edited. Takes `version?`, `take?` (kept nodes to bring in line, by tapestryKey or address), `takeRelationships?` (kept relationships to bring in line, each `{ type, from, to }`; firmware-safety-switch #4) and `takeAll?`. Answers each node's outcome (`added`, `changed`, `unchanged`, `kept`, `put-back`, `not-in-source`, `blocked`), the relationships, rules check and one change entry. The owner only; the command `tapestry lifecycle seed-firmware` |
| GET | `/api/tapestry/lifecycle/firmware-edits` | `lifecycle firmware-edits` (ADR firmware-safety-switch/0004; §7). The firmware edits the next install would undo, for one node (`node?`, a tapestryKey or address) or the whole graph (`first?`, 0 to 500, 20 by default): `{ count, nodes, relationships, first, more, wouldAdd }`. Writes nothing. The owner only; the command `tapestry lifecycle firmware-edits` |

### Audit

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/audit/health` | Overall graph health summary |
| GET | `/api/audit/concepts-summary` | Summary of all concepts |
| GET | `/api/audit/concept?concept=<name>` | Detailed audit for one concept (skeleton, health checks) |
| GET | `/api/audit/stats` | Graph statistics |
| GET | `/api/audit/skeletons` | Check all concept skeletons |
| GET | `/api/audit/orphans` | Find orphaned nodes |
| GET | `/api/audit/wiring` | Check relationship wiring |
| GET | `/api/audit/labels` | Check Neo4j labels |
| GET | `/api/audit/firmware` | Check firmware installation status |
| GET | `/api/audit/threads` | Analyze class threads |

### Neo4j

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/neo4j/query` | Run Cypher query. Reads are public; writes require owner/local-trusted auth (see §Auth) and meet the firmware safety lock (409 while safety is on unless called through `POST /api/firmware/install`). |
| POST | `/api/neo4j/wipe` | Delete every Neo4j node and relationship in one transaction, ignoring any request body. Owner session or direct-local caller only (never an admin), and only while firmware safety is off (409 otherwise). Returns `{ success, deleted }`; handles database refusal and `outcome-unknown` (500), waits up to 600 s behind the container's nginx, and invalidates the cached installed-firmware list. |
| GET | `/api/neo4j/event-check?uuid=<uuid>` | Check if event exists in Neo4j |
| POST | `/api/neo4j/event-update` | Import/update a single event in Neo4j |
| GET | `/api/neo4j/event-uuids` | List all event UUIDs |

Server code reaches Neo4j through the pooled Bolt driver, `runCypher` / `writeCypher` (`src/lib/neo4j-driver.js`). A JS number travels as a Bolt float, so an integer-typed parameter (`LIMIT`, `SKIP`) must be wrapped in `neo4j.int()` — `neo4j.int(Math.trunc(limit))`, as in `src/api/open-ranking/inbound.js` — or Neo4j refuses it (22N03, "found 50.0"). The driver's doc comment does not say so yet (OPEN.md row 178).

### Concept Graph (read-only)

The orientation reads AGENTS.md §3 describes (`src/api/concept-graph/index.js`). All public.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/concept-graph/summaries` | Every ConceptHeader as a compact summary: `handle`, name, description, element, set and property counts |
| GET | `/api/concept-graph/concept-headers` | Every ConceptHeader with its JSON (`handle`, `name`, `json`, `own`), whether or not an event stands behind it; `own` says the header is the instance's assistant's (the installed-firmware reader's `ownsHeader`); the Tapestries concept picker's only source (ADR graph-operations-first-slice/0113) |
| GET | `/api/concept-graph/node-json?uuid=<address>&uuid=…` | The JSON of up to 50 nodes by their own addresses, `[{ uuid, json }]`, `json` null where the graph holds none; how a Tapestry's page resolves its imports from the graph before the relay (ADR graph-operations-first-slice/0113) |
| GET | `/api/concept-graph/firmware-concept/:slug` | Where a concept of the kernel table sits on this instance, from the installed-firmware reader: `{ slug, installed, address, basis }`, `address` null when the graph holds no concept header there, 404 for a slug the table does not name, and when the graph can't be read a 500 that still gives the kernel rule's address; the Tapestries pages take the `tapestry` concept's address from here and build none (ADR graph-operations-first-slice/0113) |
| GET | `/api/concept-graph/node/:handle` | One node's full content, by its uuid handle, with its labels and tags |
| GET | `/api/concept-graph/node/:handle/neighbors` | One-hop neighbours as summaries, grouped by relationship type. The match is undirected and the answer carries **no direction**: a Superset's `HAS_ELEMENT` group lists its own elements together with the incoming edge that makes it an element of the `superset` concept, so count elements with a directed query, never from this list |
| GET | `/api/concept-graph/node/:handle/core-nodes` | A concept's core nodes and their JSON, keyed by its header handle |
| GET | `/api/concept-graph/subgraph/:handle?depth=<n>` | A breadth-first tree of summaries rooted at the node (depth 1–3, default 1) |

### Strfry (Local Relay)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/strfry/scan?filter=<json>` | Scan events matching a filter |
| GET | `/api/strfry/scan/count?filter=<json>` | Count events matching a filter (can take minutes on large DBs; nginx timeout extended to 600s) |
| GET | `/api/strfry/scan/stream?filter=<json>` | Stream events as JSONL (no memory issues, nginx no-buffering) |
| POST | `/api/strfry/publish` | Sign and publish an event. `signAs: "assistant"` never signs a kind 0 (403, `code: "one-writer"`): an assistant's profile has one writer, `POST /api/assistant/publish-profile` (§14 Assistant Keys) |
| GET | `/api/assistant/attention` | Which of the signed-in viewer's Assistant Management actions need attention, for their own assistant — one read-only, session-shaped answer shared by the `/assistant` hub, the Assistant Alert and the action pages. It checks `profile`: seven items of the assistant's published profile — a stamped avatar this instance serves, a NIP-05 this instance's domain lists for it, this instance's website, a name and About text, this instance's client tag, a copy on an outside publish relay, and the background image (listed, never counted) — with a hub **Done** badge once every counted item is done (assistant-profile-checklist ADR 0001); `identification-tags`: the offered taggings between a person and their assistant ("My Tapestry Assistant", "My Tapestry Owner"; "My Agent" and "My Human" are listed but parked and never read), each looked up by its replaceable address, local relay first, and each definition at its own author's address (ADR assistant-identification-tags/0001; identification-tags-authorship ADR 0001); and `outbox-relays`: the outbox relays (no marker or `write`) the assistant's newest NIP-65 relay list (kind 10002) names, local relay first, then the general-purpose, profile and WoT relays — done with at least one — with the relays the Outbox Relays page suggests; a failing outbox check answers `check-failed` without failing the others (assistant-outbox-relays ADR 0001, 0002); and Scores, Lists and Concepts (`trusted-assertions`, `trusted-lists`, `dlists`): done when the viewer's newest Treasure Map gives each category to any Assistant, read local-first as `/setup` reads it, through the Treasure Map page's category rule (`src/lib/treasureMapCategories.mjs`; assistant-trusted-content-status ADR 0001), and `shared` (`partly` beside the viewer's own assistant, `entirely` without it) when any of them is another Assistant — still done, so neither the hub's count nor the Assistant Alert counts it, and the hub adds a Shared pill and a line to `/treasure-map` (assistant-shared-categories #1); and `duty-menu`: the Duty Menu this instance offers for the assistant (`offer`: the duties in the Assistant Duties settings, `assistantDuties`, the six by default, in their order and the same for every assistant, each at its typed relay or else this instance's public relay, a Concept key falling back to the first public DList relay when it has none and any other key then left out), the menu found for it now (`published`: this instance's relay first, and only when it holds no version `duty-menus.md` § 8.1's lookup, at most 50 relays named in events, each through the DNS guard), and whether they have the same rows in the same order (`current`) — done when found and current, unfinished with `no-relay-answered` when no relay answered (`src/lib/duty-menu`; assistant-duty-menu ADR 0001, 0002; assistant-duties-settings ADR 0001); and `treasure-map`: the assistant's self-Map (its own kind 10040 entries naming itself, `treasure-maps.md` § 9.2) — the duties the viewer's Treasure Map gives it, each part `active`, `offered` with a reason, `not-offered` or `elsewhere`, where live is read from what has landed (Scores by the newest 30382 against twice the shortest enabled schedule that re-signs them; Concepts by 39998 headers at their relay; Lists not yet, their `d` tags not being § 5.1's), the self-entries it should hold (`shouldSay`), the self-Map found (`published`, this instance's relay first, with the event itself as `event`), and whether they match (`current`) — done when current; `instanceMap` marks the Owner's, which is also this instance's own Map; `selfMapOn` is the remembered on/off choice for the assistant (null when its file cannot be read), which moves no mark (`src/lib/self-map`; assistant-self-map ADR 0001, 0002) |
| POST | `/api/assistant/identification-tags/publish` | Have the signed-in viewer's own assistant sign and publish its offered identification tagging of them (today "My Tapestry Owner"; "My Human" is parked and a body naming it is refused): session-bound, refusals before any key is read, the definition looked up first at its author's address, local relay first, each relay reported. Another narrow, session-bound route in the shape of `publish-profile`; the generic signer and the other assistant-key signers are unchanged (§14 Assistant Keys; ADR assistant-identification-tags/0003) |
| POST | `/api/assistant/outbox-relays/publish` | Have the signed-in viewer's own assistant sign and publish its NIP-65 relay list (kind 10002) from the Outbox Relays page's draft: session-bound, the body names relays only (up to 50), refusals before any key is read; each relay keeps its marker from the newest list, added ones are `write`, read-only entries are kept, removed ones dropped; local relay first, then every relay the new and previous lists name plus the general-purpose, profile and WoT relays, each reported. Only public relays: a plainly-private one is refused at entry, and every list relay is checked by `src/utils/ssrfGuard.js`'s rule and resolved off the threadpool within a 3 s budget before it is connected to (ADR 0003 Amendments 1 and 2). Another narrow, session-bound route in the shape of `publish-profile`; the generic signer and the other assistant-key signers are unchanged (§14 Assistant Keys; ADR assistant-outbox-relays/0003) |
| POST | `/api/assistant/duty-menu/publish` | Have the signed-in viewer's own assistant sign and publish its Duty Menu (kind 39999, `d` = `duty-menu`, one `p` the assistant itself, Nous' `z`): session-bound, the request names nothing, refusals before any key is read; one `duty` row per row of the offer this instance computes now, rows only, an empty offer publishing an empty menu; dated after the newest version found; checked to be the assistant's own Duty Menu by § 6.1 before anything is written; local relay first, then each once the relays its rows name and at most 50 relays from events (the assistant's write relays, the newest version's row relays, Nous' write relays), each resolved by the DNS guard (`src/utils/relayHostGuard.js`) within a 3 s budget before it is connected to; local-only mode keeps it here. Another narrow, session-bound route in the shape of the outbox publish; the generic signer is unchanged (ADR assistant-duty-menu/0002) |
| POST | `/api/assistant/self-map` | Turn the signed-in viewer's own assistant's self-Map on or off: session-bound, the body one bit `{ "on": true \| false }` (Turn on and Update now send true), refusals first (401 not signed in, 400 a non-boolean `on`, 403 no assistant), one press at a time per assistant. It reads this instance's relay, its copy of the newest version a press here has seen or signed (`lastSigned` in `assistant-self-map.json`, §15, which survives a strfry wipe), and the outside relays together for the assistant's kind 10040 (and, to turn on, the whole self-Map check), the newest winning, and answers 503 `not-read`, changing nothing, when a read does not finish or the version found is not the assistant's own validly signed one; with no version on this instance's relay and no copy (an assistant's first press here), the read finishes only when the assistant's relay-list lookup finished (a list found nowhere counting only when every outside configured publish relay answered) and one of its write relays answered (else one of the other outside relays, unless there are none to ask), a relay the DNS guard refuses counting as unanswered; then keeps the version found as the copy when newer (or in place of a copy that failed its check), remembers the choice (`assistant-self-map.json`, §15), publishes nothing when the self-entries found are already the target and this instance's relay holds that version (and, for a target that is not empty, no `expiration` or other owned tag sits beside them; a version held only in the copy or only outside gets a new version, signed and stored here), and otherwise signs a new kind 10040 whose self-entries are exactly what the self-Map should say (none, to turn off), every other tag and the content kept as found (an `expiration` dropped beside a self-entry), dated after the version it replaces, and keeps it as the copy; a removal retracts nothing. Local relay first, then each once the relays its self-entries name and at most 50 relays from events (the assistant's write relays, the relays the found version's self-entries named), each resolved by the DNS guard first; local-only mode keeps it here. The generic signer is unchanged (assistant-self-map ADR 0002) |
| GET | `/api/assistant/scores` | When the signed-in viewer's own assistant last published Trusted Assertions, for the Scores page (`/assistant/trusted-assertions`): session-shaped and read-only, no parameters, like `/api/assistant/attention`. Signed out `{ signedIn: false }` and no assistant `{ hasAssistant: false }`, reading nothing; otherwise `published.latestAt` is the `created_at` of the newest kind 30382 the assistant signed on this instance's strfry (every run re-signs every one) or null for none, `published.count` how many (null when the count failed), and `published` is `{ finished: false }` when strfry could not be read, never "none"; `pipeline` is `owner` (`updateAllScoresForOwner`), `customer` (an active Customer's own `processCustomer`, an Admin who is one included) or null; `run` is `running` / `queued` (a job that re-signs the viewer's scores, by the self-Map check's task lists, active / waiting or prioritized; never a delayed job), null, or `unknown` when the task queue is off, unavailable or unreadable (assistant-scores ADR 0001) |
| POST | `/api/assistant/scores/recalculate` | Recalculate and republish the signed-in viewer's own scores: session-bound, the request names nothing and none of it reaches the task. Refusals first, in order, each starting nothing: 401 (no session; the route table refuses it before the handler, with no `code`), 403 `no-assistant`, 403 `no-pipeline` (only the Owner and active Customers have a pipeline here), 503 `queue-unavailable`, 409 `already` (a run of the viewer's queued or running, with `run`). Otherwise it enqueues the Owner's `updateAllScoresForOwner` or the Customer's own `processCustomer` on its task-queue queue with run-task's jobId (`processCustomer-<pubkey>`), so a second press or an operator's trigger joins the same run, and answers 202 `{ run: "queued" }`. Another narrow, session-bound route; `/api/run-task` stays the owner's side's (assistant-scores ADR 0001) |
| GET | `/api/assistant/roster` | Which assistants this instance controls and whose account each belongs to → `{ success, assistants, viewer }` (author-scoped-inspection ADR 0001); Active b-tags and the Concepts dictionary scope by it (§13). **Session-shaped**, neither public nor private: every caller gets the owner's pair and the customers' (already public through `get-customers` and `/api/assistant/pubkey`); admins' pairs only when the owner asks, as `/api/admin/list` is owner-only; a signed-in caller always gets their own pair as `viewer`, so "Mine" resolves. Absence from it means "not one this instance controls", never "not an assistant". Read through `getAssistantPubkeyFor` and the other narrowed accessors (`src/utils/assistantKeys.js`), never a key object |
| GET | `/api/strfry/router-status` | Router sync status |
| POST | `/api/strfry/router-toggle` | Enable/disable a sync stream. Owner/local-trusted only, like `router-config`, `router-restart` and `router-restore-defaults`. Rebuilds the router config from saved state: an enabled stream whose saved plugin, URL, name or direction fails the checks is left out and listed in the response's `skipped` ([docs/CONFIGURATION.md § Checks on router values](docs/CONFIGURATION.md#checks-on-router-values)). |
| POST | `/api/strfry/router-restart` | Rebuild the router config from saved state (same checks as `router-toggle`), then restart strfry-router. Owner/local-trusted only. |
| POST | `/api/strfry/negentropy-sync` | Trigger negentropy sync from a relay |
| GET | `/api/strfry/negentropy-presets` | Saved negentropy-sync presets (relay, direction, filter, on/off switch, last run) and whether a presets run is going. Stored in `/var/lib/brainstorm/negentropy-presets.json` (ADR relay-stream-gaps/0003) |
| POST | `/api/strfry/negentropy-presets` | Save a preset (`{ name, relay, dir, filter }`), or replace the one with the same name. Needs event kinds, authors or a tag filter; since/until aren't saved. Owner/local-trusted only |
| POST | `/api/strfry/negentropy-presets/toggle` | Switch a preset on or off (`{ id, enabled }`). Owner/local-trusted only |
| POST | `/api/strfry/negentropy-presets/delete` | Delete a preset (`{ id }`). Owner/local-trusted only |
| POST | `/api/strfry/negentropy-presets/run` | Sync every switched-on preset, one at a time in the one-shot sync's slot, from its last successful run less an hour (7 days on a first run); 409 `alreadyRunning` while a run is going. Called over loopback by the `syncNegentropyPresets` scheduled task. Owner/local-trusted only |
| POST | `/api/strfry/wipe` | Wipe all strfry events (dangerous!) |

### Outside Relays (read path)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/relay/external?filter=<json>&relays=<csv>[&strict=1]` | Read the events matching a nostr filter from outside relays (`ws://` / `wss://` only), merged by id, within 8 s (`src/api/relay/fetchEvents.js`). **Without `strict`** the relays are read together through nostr-tools' `querySync`, which resolves empty when a relay refuses the connection, so an unreachable relay reads as **empty**: `{ success: true, events: [] }`, never an error (OPEN.md row 314 tracks the callers that still read this way). **With `strict=1`** each relay is read on its own through `readRelayEvents` (`src/api/_shared/relaySource.js`), which answers only from a relay proven reachable: `unreachable` lists the relays not read, and the answer is `success: false` when none was (`curated-dlist-update` ADR 0005). A reader that must tell "nothing there" from "could not ask" passes `strict=1`. Public |

### Graph writes (graph operations)

Every graph operation is listed in [docs/GRAPH_OPERATIONS_CATALOG.md](docs/GRAPH_OPERATIONS_CATALOG.md) and by `GET /api/tapestry/operations`; this one changes a node's kind and address, which no other does.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/tapestry/graph/promote-to-concept` | `graph promote-to-concept` (ADR graph-operations-first-slice/0135). For the owner and admins. Makes one of the instance's own elements (`node`, a tapestryKey; `plural?`, `description?`, `dryRun?`) a concept in place, in the graph only: the node becomes the header, keeps its tapestryKey and every relationship, and takes kind 39998 and a 39998 address |

### Import (graph operations)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/tapestry/import/nostr` | `import nostr` (ADR graph-operations-first-slice/0032; how it records an event: §6). Records nostr events as nodes with their claims as relationships, from one relay: `relay` (`ws://` or `wss://`, its host public addresses only, else `private-relay` 403) or, left out, the instance's own `ws://127.0.0.1:7777`. One source a call: `ids` and `addresses` (200 at most together), `graph` (a graph element's address, followed four levels and 50 graphs at most, the rest under `next.graphs`) or `filter` (a NIP-01 filter, paged by `until`, 1,000 events or its `limit` at most, `next.until` to go on). Answers each event's outcome (`recorded`, `updated`, `unchanged`, `older`, `own`, `not-found`, `invalid`, `unread`, `failed`) with its node's `tapestryKey`, the counts, and one change entry per event that changed the graph. An event whose commit can't be confirmed has none of these outcomes: the call stops there and answers 500 `outcome-unknown` (§29), and the events recorded before it stay recorded. Owner and admins; the command `tapestry import nostr` |

### Export (graph operations)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/tapestry/export/nostr` | `export nostr` (ADR graph-operations-first-slice/0034; what it records on a node: §6). Publishes one scope a call as letters the instance's assistant signs: `node` (a ref), `graph` (a ref to a graph element: what its `graph.nodes` lists, the graphs its `graph.imports` lists, and for a concept graph its concept's header, core nodes and class thread, the instance's own only) or `everything: true`. Sends to the instance's own relay (`strfry import`, each letter read back by id) and to each of `relays` (up to ten `ws://` or `wss://` URLs, their hosts public addresses only, else `private-relay` 403; none in local-only mode). Signs only what is new or changed; an unchanged letter goes as it was signed to a relay that doesn't hold it. Rewrites each `tapestry:` link and whole value to `nostr:naddr1…` or `nostr:nevent1…`, or drops and reports it. Answers the reports first (`link-dropped`, `value-left-out`, `pointer-unresolved`, `unsent-reference`, `uncarried-relationship`, `not-found`, `graph-not-followed`), then each node's letter with its outcome (`new`, `changed`, `unchanged`, `not-own`, `owner-signed`, `other-kind`, `no-address`, `unbuildable`) and each relay's answer (`accepted`, `refused`, `timeout`, `unreachable`, `held`, `not-sent`, `unread`), the counts, `next.after` for a scope bigger than one call (2,000 nodes classed, 500 letters signed, 30 s of sending), and the change entry. `dryRun: true` signs, sends and records nothing. Owner and admins; the command `tapestry export nostr` |
| GET | `/api/tapestry/export/file` | `export file` (ADR firmware-from-file/0001; the format: [docs/TAPESTRY_GRAPH_FILE.md](docs/TAPESTRY_GRAPH_FILE.md)). Answers one Tapestry (`graph`, a ref), and everything beneath it, as one JSON file of the format `tapestry-graph-file`, version 1, as an attachment: export nostr's scope for a graph plus each concept's property tree, each node a record of its address, kind, kept labels and properties, integers and tags, and the relationships among them. It names no instance: the assistant's pubkey is `{{ASSISTANT_PUBKEY}}`, and a `tapestry:<key>` link to a node in the file is `tapestry:{{KEY:<its address>}}`. What it leaves out is reported in the file. A read: it changes and sends nothing. Refuses `not-a-tapestry`, `offloaded-value` (an `lmdb:` value in scope), `too-big` (over 5,000 nodes) and `no-assistant-key`. Owner and admins; `tapestry export file --graph <ref>` writes it to stdout. |
| POST | `/api/tapestry/import/file` | `import file` (ADR firmware-from-file/0002; the format and "Reading a file": [docs/TAPESTRY_GRAPH_FILE.md](docs/TAPESTRY_GRAPH_FILE.md)). The body is a tapestry file, sent as `application/octet-stream` (up to 64 MiB); `?dryRun=true` answers the plan and changes nothing. In one transaction it makes the file's nodes, with no letter, and their tags and relationships, under this instance's assistant key, with each derived address recomputed from `dParent` and each `{{KEY:<address>}}` the node's key here; restores each left-out link whose other end is here (`MERGE`, no properties); and records one change entry. A newer version of a tapestry already here updates it (firmware-from-file #3): each of the instance's own nodes at an address of the file keeps its key and takes the file's labels, kept properties and tags, the relationships between two of the file's nodes here (one of them its own) become the file's, and a node the tapestry here brings that the file no longer holds is kept and reported `no-longer-in-file`; nothing else is deleted. Another author's node already here is reused and never changed (`already-here-reused`). Answers `{ dryRun, root, counts, changed, reports, change, landed, cacheOutOfDate }`, `counts` holding the nodes to create, change and leave unchanged and the relationships to add and remove. Refuses `bad-file`, `unknown-version`, `bad-record` (400), `too-big` (413; `too-large` past 64 MiB), `no-assistant-key` and `already-here` (409: a node arrived at an address of the file mid-import). Signs and sends nothing. Owner only; `tapestry import file [--dryRun] < tapestry.json`. |

### List Headers (disposition)

The disposition panel on Simple Lists › List Headers (`/tapestry/lists`, `ui/src/pages/lists/ListHeaderDispositionPanel.jsx`) acts on the signed-in person's own list headers (`list-headers-disposition` ADRs 0001–0005). Its two kinds of row are signed differently. A **Me** row's header was signed with the person's own key, so their browser signer (NIP-07) signs the new version — prepare, sign, commit — and this instance never looks up, receives or holds a key on that path. A **My Assistant** row's header was signed by the assistant this instance issued them, so the server signs with that assistant's key. Either way the new version goes to local strfry, is read back by id, and only then reaches the graph; the browser then sends a submitted or wired header to the community relay, and never a kept-private one. Every route is refused for another site or without a verified session.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/list-headers/my-assistant/:handle/<self-declare\|b-defer\|b-append>` | My Assistant rows: Submit as a Shared Concept, Keep private, or Wire to an external shared concept (`{ target }`, a `39998:` list-header address). Only with the caller's own assistant key, and only for a header that assistant authored; then the server signs. No owner, admin or loopback path |
| POST | `/api/list-headers/me/:handle/<self-declare\|b-defer\|b-append>/prepare` | Me rows, first step: every check that can fail without a signer (the account as the header's author, Wire's target, the latest version and its signature), then the unsigned template, `already`, or a refusal, so a doomed request never asks the person to sign |
| POST | `/api/list-headers/me/:handle/<self-declare\|b-defer\|b-append>/commit` | Me rows, second step (`{ event, target? }`): the same checks from a fresh lookup; the signed event is taken only if it is exactly that change, signed by the session's account, and verifies |

### Shared Concepts (Trusted Dictionary)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/trusted-dictionary?wotPov=<house\|user>&userPubkey=<hex>` | The Trusted Dictionary, computed at read time from the active PoV (`shared-concepts-adoption` ADR 0005; the arithmetic is `src/lib/trustedDictionary.js`). A concept header joins when at least `TRUSTED_DICTIONARY_MIN_USERS` (default 2) distinct qualifying authors file events under it by `z`; an author qualifies with influence above `VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF` (default 0.01), and neither the header's own author nor this instance's SBA ever counts. `wotPov=user` with a pubkey reads that observer's WoT metrics cards, and falls back to the house PoV, disclosed in `pov.fellBackToHouse`, when this instance holds none. → `{ success, metric, entries, snapshots, pov }`; `snapshots` lists the owner-minted snapshots (`POST /api/normalize/trusted-dictionary-snapshot`), newest first. Public |

### Setup

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/setup/status` | The signed-in viewer's three `/setup` steps, one answer shared by the `/setup` page and the Setup Alert (`setup-status-and-alert` ADR 0001; `src/api/setup/status.js`): `account` (this instance holds an assistant for them), `follow` (their follow list follows someone other than them), `activate` (their Treasure Map names their assistant for rank and followers). Steps 2 and 3 read this instance's relay first, then the configured outside relays, strictly; each step says whether its check finished, and is `pending` — what the alert counts — only when it finished, is not done, and (step 3) the Map names no other provider. Session-shaped: no parameter changes whose state is read; signed out → `{ success: true, signedIn: false }`. Read-only; public. In the browser `SetupStatusProvider` holds the answer (§13) |

### Auth (NIP-07)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/verify` | Get a challenge for NIP-07 signing |
| POST | `/api/auth/login` | Submit signed challenge, get session |
| GET | `/api/auth/status` | Check current auth status |
| POST | `/api/auth/logout` | End session |
| GET | `/api/auth/user-classification` | Get user role (owner/customer/guest) |

### NIP-05 Server (`.well-known`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/.well-known/nostr.json` | Public NIP-05 registry. Optional `?name=<x>` filter (per spec). CORS open (`Access-Control-Allow-Origin: *`). `Cache-Control: public, max-age=300`. Backed by the `nip05.names` and `nip05.relays` keys in the two-layer settings system (§14). |

Identifiers are managed via `PUT /api/settings` (owner-only — see below). The PUT handler validates `nip05.names` keys against `/^[a-z0-9._-]+$/`, pubkeys against 64-char hex, and relays against `wss://`/`ws://` prefixes. Any failure returns HTTP 400 with details.

### Settings (Owner only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/settings` | Get merged settings |
| PUT | `/api/settings` | Update settings (deep merge) |
| DELETE | `/api/settings/<keyPath>` | Reset a key to default |
| GET | `/api/firmware-safety` | Whether firmware safety is on: `{ success, on, source }`, `source` one of `owner`, `default`, `unreadable` (the owner, admins and the instance itself). firmware-safety-switch ADR 0002; §7 |
| PUT | `/api/firmware-safety` | Turn firmware safety off or on (body exactly `{ on }`, a boolean; the owner only, an admin gets 403); answers as GET does; 400 `bad-request` for any other body, 500 `settings-unreadable` when the settings file can't be read, writing nothing. `PUT /api/settings` never writes `firmwareSafety` |
| GET | `/api/settings/assistant-duties` | The Assistant Duties list — the duties every assistant here offers on its Duty Menu — as the offer uses it (`{ success, duties }`, entries `{ key, relay? }`; owner/admin). assistant-duties-settings ADR 0001 |
| PUT | `/api/settings/assistant-duties` | Replace the list (body `{ duties }`): checked by `src/lib/duty-menu` `validateDutyList` and stored normalized under `assistantDuties`; each key is a whole kind (five digits; ADR Amendment 1); a refusal is 400 `{ code, index }` (`bad-list`, `too-many`, `bad-key` — anything but a five-digit kind —, `duplicate-key`, `bad-relay`, `private-relay`) and writes nothing. `PUT /api/settings` runs the same rule on `assistantDuties` (owner/admin) |
| POST | `/api/settings/assistant-duties/reset` | Drop the saved list so the shipped six apply again (owner/admin) |

### Profiles

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/profiles?pubkeys=<csv>` | Fetch kind:0 profiles from external relays (cached) |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/get-user-data?pubkey=<x>&observerPubkey=<y>` | Detailed per-user data including `followingCount`, `followerCount`, `verifiedFollowerCount`, GrapeRank scores, and observer-relative graph metrics (frenCount, mutualFollowerCount, recommendation counts, etc.). Owner POV by default. Slow on populated graphs (~10s+) due to multiple `OPTIONAL MATCH` traversals. |
| GET | `/api/get-user-counts?pubkey=<x>` | Lightweight: returns just `{ followingCount }` from the user's most recent kind 3 event in strfry. No Neo4j traversal. Sub-second. Used by the profile page's Following count display. |
| GET | `/api/get-follows-hops?source=<x>&target=<y>` | Live **directed** FOLLOWS shortest-path hop distance from `source` to `target` (`shortestPath`, cap 20) via the pooled Bolt driver with a ~2.5s query timeout. `{ success, hops }` where `hops` is `0..20`, or `null` when no path within the cap. `400` on a non-64-hex pubkey. Public. Pubkeys bound as params. Backs the profile **HOPS** stat (#38). |
| GET | `/api/get-follows-hops-paths?source=<x>&target=<y>` | Up to 25 equally-short directed FOLLOWS paths (`allShortestPaths`, cap 20, `LIMIT 25`), each an ordered node list `[{ pubkey, influence }]` (Owner-PoV `influence` → per-card rank). `{ success, hops, paths, truncated }`; `{ hops:null, paths:[] }` when unreachable; self-view → a single-node path with `hops:0`. Public. Backs the follows-hops path page (#39). |
| GET | `/api/owner/pubkey` | The instance owner's hex pubkey. Public, no auth. Mirrors `/api/assistant/pubkey` for the SBA. Read at app mount via `ConfigContext`. |
| GET | `/api/owner-info` | Owner pubkey plus npub and domain name. Public. Pre-existing endpoint kept alongside the more focused `/api/owner/pubkey`. |
| GET | `/api/relays` | The configured `aRelays` object from settings. Public. UI components read this via `ConfigContext` instead of hardcoding relay arrays. |

### Notes & Events (read paths)

Public, read-only kind-1 read paths sharing the `enrichNotes` item shape (§13) and the general-purpose relay-set sourcing (slug-from-SBA, hardcoded fallback). All additive; no writes.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/feed` | Live Feed read path — recent kind-1 from the source identity's follows (see changelog / `feedReadPath.js`). `status` ∈ {OK, EMPTY, NO_SOURCE, FOLLOW_LIST_UNAVAILABLE} + `relaySource`. Public. |
| GET | `/api/user/:pubkey/notes?limit=<n>` | The N most-recent kind-1 authored by `:pubkey`, newest-first (cap 50), fetched from the general-purpose relays, enriched from local kind-0. `status` ∈ {OK, EMPTY, INVALID}; INVALID (malformed pubkey) → 400. Backs the profile **Content** section (limit 1) and the **`/user/:pubkey/notes`** page (limit 50). `src/api/notes/userNotesReadPath.js`. Public. |
| GET | `/api/event?id=<hex>&author=<hex>&relays=<csv>` | Resolve a single kind-1 by event `id`, or (by `author`) the author's most-recent kind-1, across a relay **union** = supplied hints + the author's NIP-65 (kind-10002) outbox write relays + the well-known set/fallback. `verifyEvent` + kind-gate. `status` ∈ {OK, UNSUPPORTED_KIND, INVALID_EVENT, NOT_FOUND, NO_AUTHOR_NOTE, INVALID}; INVALID → 400. Backs the **`/event`** view (the client decodes the six nevent/id/naddr/pubkey/npub/nprofile formats and passes id/author + hints). `src/api/event/eventReadPath.js`. Public. |

### API Documentation

Swagger UI is served at `/docs`, built from `src/api/openapi.yaml`. Publicly accessible (no auth required). It documents the routes the server registers under `/api/` except those listed in `test/fixtures/openapi-known-gaps.json`, the known gaps (196 on 2026-11-06, of 387 routes). `test/openapi-coverage.test.js` keeps it so: it fails when a registered route is neither documented nor listed, when a listed route has been documented, or when the document names a route the server doesn't register. The list can only shrink. Its **Try it out** sends real requests to the instance serving the page, with the visitor's session.

### Search (Meilisearch)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/search/profiles/meili?q=<query>&limit=<n>&offset=<n>` | Full-text profile search. Supports optional params: `wotPov=house\|user`, `userPubkey=<hex>`, `pubkeyLookup=<hex>` (direct lookup), `nip05Lookup=<identifier>` (parallel NIP-05 verification). |
| GET | `/api/search/profiles/meili/stats` | Index stats: document count, field distribution, profile freshness |
| GET | `/api/search/profiles/meili/document/:pubkey` | Fetch a single profile document from Meilisearch by pubkey |
| POST | `/api/search/profiles/meili/resync` | Trigger live ingester resync (clears dedup map, reconnects to relay) |
| GET | `/api/search/profiles/meili/bulk-status` | Status of bulk re-indexing from strfry |
| POST | `/api/search/profiles/meili/load-scores` | Batch-upsert WoT scores into profiles index. Scores must use suffixed field names: `wot_<metric>_<8char>`. |
| GET | `/api/search/profiles/meili/settings` | Meilisearch index settings (filterable/sortable attributes) |
| GET | `/api/search/profiles/meili/tasks` | Meilisearch task queue status |
| DELETE | `/api/search/profiles/meili/wipe` | Delete entire Meilisearch index (requires re-ingest) |
| POST | `/api/search/profiles/meili/backfill-profiles` | Restore profile data for scored profiles missing kind 0 data |

### NIP-50 Relay Search (WebSocket)

External nostr clients can search via the relay WebSocket at `wss://<host>/relay`.

**Protocol:** Standard NIP-01 REQ with NIP-50 `search` field:
```json
["REQ", "<subId>", {"kinds": [0], "limit": 20, "search": "jack observer:<pubkey> sort:followers:desc filter:rank:gte:2"}]
```

**Custom extensions** (in the search string, per NIP-50 key:value pattern):

| Extension | Format | Description |
|-----------|--------|-------------|
| `observer` | `observer:<hex-pubkey>` | User's pubkey for WoT point of view. Resolved to delegated pubkey via user prefs. Falls back to house POV if omitted. |
| `sort` | `sort:<metric>:<asc\|desc>` | Sort by WoT metric (e.g., `sort:followers:desc`) |
| `filter` | `filter:<metric>:<op>:<value>` | Filter by WoT metric threshold (ops: `gte`, `lte`, `gt`, `lt`, `eq`) |

**NIP-11 discovery:** `curl -H "Accept: application/nostr+json" https://<host>/relay` returns relay info with `50` in `supported_nips`.

**Auto-trigger:** If the observer's WoT scores aren't in Meilisearch, the proxy automatically runs the full pipeline in the background (find kind 10040, sync Trust Assertions, parse metrics, load scores). The current search returns unscored; the next search will be fully WoT-scored.

**Event signatures:** When the proxy returns events to clients, it fetches the **original events from strfry** via a temporary WebSocket REQ (by event ID), rather than reconstructing them from Meilisearch fields. This ensures the `content`, `id`, and `sig` are exactly as the author signed them — no reconstruction, no signature mismatch. Clients like `nak` will validate signatures correctly.

### Grapevine / Search Preferences

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/grapevine/preferences` | Get house-wide search preferences (POV pubkey, metrics, filters, sort). Public read — the inline picker and anonymous visitors need to be able to read the resolved house default. |
| PUT | `/api/grapevine/preferences` | Update house-wide search preferences. **Owner/admin only.** These are site-wide defaults that cascade to all users without per-user overrides (see §14 "Search-preferences cascade"). |

### User Preferences

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/user-prefs` | Get current user's saved preferences (requires session) |
| PUT | `/api/user-prefs` | Save user preferences (shallow merge). Key fields: `pov`, `rankAuthor`, `rankRelay`, `filters`, `sortConfig`, `selectedMetrics`. |

### Streaming ETL Control

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/streaming-etl/status` | Consumer status (supervisorctl), Redis queue depth, processed event counts |
| POST | `/api/streaming-etl/control` | Start/stop/restart the consumer. Body: `{ action: "start"|"stop"|"restart" }` |
| GET | `/api/streaming-etl/logs?lines=15` | Tail the consumer log file (max 100 lines) |

### Tagging Edges (the gap-filling pass)

The pass is started through the task system (`reconcileTaggingEdges`, §6 `TAGS`; ADR `tagging-edges/0002`); a hand-run of its Node file without the pass's lock is refused (the runner checks that fd 9 holds an exclusive flock on `pass.lock` itself, comparing inodes: ADR `tagging-edges/0002` C20, made by `tagging-edges/0003`). The owner or an admin runs a pass, and stops one that is waiting or running, with the routes below (tagging-edges story 6, ADR `tagging-edges/0006`). Every start and stop is one step of one serialised controller in the control-panel process (`src/pipeline/tagging-edges/control/`), shared by those routes, run-task's branch for this pass, the confirm route and the task queue's worker; each start is its own job, `reconcileTaggingEdges-<12 hex>`, so no start shares a job with another. Who started or stopped each pass, and when, is a private record beside the report (`control/record.json`), which only a signed-in owner or admin may read; no public route, job or log carries it. Through the proxy the route table's check answers first on every owner-or-admin route below (no session, or a sign-in that did not complete → 401 `Sign in as the owner or an admin to do this.`; any other session → 403 `Only the owner or an admin can do this.`; ADR `security-auth-exposure/0005`), then each handler re-checks with `ownerOrAdmin`, the cross-site rule last (as for the real-time switch, below).

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tagging-edges/status` | Public read. The latest pass report and up to nine before it (outcome `done` / `done-removals-held` / `refused` / `failed` / `stopped`, why, counts by reason, and since story 6 `job`, the task-queue job id or null), whether a pass is running now (from process liveness, never the stored value), any pending owner confirmation (since story 7 only `version`, `runId`, `heldDigest`, `heldCount`, `mintedAt` and `expiresAt`, plus `expired`, or `{ unreadable }`: no nonce and no who), `overdue` (story 7: `{ state }`, `on-time` or `overdue` with `latestBeganAt`, `expectedAt` and `periodMs`, else `no-entry`, `no-schedule`, `no-pass`, or `cannot-tell` with a `reason` `schedule` / `rule` / `report`; overdue when an enabled entry runs the pass and the latest pass began longer ago than the most frequent entry's interval, or a calendar rule's longest gap, plus one hour; judged by the server's clock, never failing the status), and `control`, what is busy now, with no who (story 6): `{ queue, busy, gaveUp }`, `queue` `ok` / `off` / `not-ready` / `read-failed` (anything but `ok`: the server cannot tell whether a pass is waiting, and lists only a live pass), `busy` each waiting or running pass, running first, `{ key, jobId, state: 'waiting' \| 'running', since, behind: 'pass' \| 'heavy-work' \| null, runId, stopAskedAt, startRecorded, confirmation: 'taken-up' \| 'cannot-tell' \| null }` (every time an ISO string, or null when it cannot be dated), and `gaveUp` `{ key, at }` for a pass that gave up waiting for the `neo4j-heavy` lock after 4 h, until a later pass starts, or null; a failed queue read never hides the report. It serves counts, run ids, timestamps, relay- and graph-derived values (tagging addresses, event ids, property-key names), the held list's digest, the pass's pid and process start time, reason text and redacted error text (fixed text for a Neo4j connection error; otherwise any URI, any `host:port` and any absolute path that starts a word are replaced: the host an IPv4 address, a letter-led name, single-label or dotted, with a 2–5-digit port, or a bracketed IPv6 address; the path a `/` at the start or after whitespace, a quote, `[`, `(` or `=`); the stamp identities appear as 8-character prefixes, while tagging addresses carry their author's full pubkey; no config value or credential |
| GET | `/api/tagging-edges/held?runId=&offset=&limit=` | Public read, paged (`limit` ≤ 1000): the latest report's held removals `{ address, seenEventId, reason }` and no other report's. A `runId` that is not a run id → 400; one that is not the latest → 404. Builds no path from the request |
| GET | `/api/tagging-edges/drift-counts` | Owner or admin (`requireOwnerOrAdmin` plus a handler re-check: a completed sign-in as the owner or an admin; no session → 401, loopback included; any other session → 403; cross-site → 403). Counts, in parallel and each within 10 s, this relay's taggings (kind 39999 carrying either `nostr-user-tag` stamp, each event once: one strict `strfry scan --count` over both stamps) and the graph's `TAGS` relationships → `{ success, limitMs, relay, graph, stamps }`: each count `{ known: true, count, takenAt, ms }`, or `{ known: false, code, takenAt, ms }` when it failed or ran past 10 s (`timeout`; `identity` when a stamp identity did not resolve, with nothing spawned, and then the count's `identity` field names which one: `canonical` or `local`), never 0; `stamps` the two identities' 8-character prefixes (`null` for one that did not resolve). A request made while a count runs shares it. Reads only: writes nothing and starts no pass. The Tagging pipeline panel's drift figure (tagging-edges #4, ADR `tagging-edges/0004`) |
| POST | `/api/tagging-edges/confirm-held-removals` | Owner only (`requireOwnerOnly` plus a handler re-check: no admins, no loopback; cross-site → 403, non-JSON → 415, a `runId` that is not a run id → 400). Body `{ runId }` of the latest held report. Runs as one step of the pass's controller (tagging-edges story 7, ADR `tagging-edges/0007`): the confirmation and, when it lines up a pass, that start are recorded first; then a single-use confirmation, bound to that report's held digest and valid 24 h, which the next pass to pass its start checks claims. Every accepted answer is `{ success: true, confirmed: true, outcome, enqueued, expiresAt, … }`, `outcome` one of `lined-up` (a pass lined up, `jobId`, `behindStopping` when it waits behind a stopping pass), `waiting-pass` (a pass already waiting with no stop asked for takes it up; `joined: true`, nothing added), `starting-pass` (a pass that had just begun takes it up), `taken-up` (a pass that started meanwhile claimed it; `claimedBy`), or `not-lined-up` (it stands, but no pass was lined up; `reason`, such as `QUEUE_UNAVAILABLE`, and `cause`). Refused, changing and recording nothing: 409 `already-pending` (a confirmation of this held list is pending; with its `runId` and `expiresAt`), `not-the-latest-report`, `nothing-held`, `running`, `held-list-changed`; 500 `record-unavailable` (the record cannot be written). Refused with the record taken back, best effort: 409 `pass-started` (a pass started meanwhile; the confirmation was withdrawn) and 500 `confirmation-unwritten` (nothing is pending). 500 `withdraw-failed` means the server cannot tell whether the confirmation stands; 500 `error` that the server could not carry it out (a re-read of the report that fails withdraws the confirmation, so nothing is pending). A confirmation that cannot be relied on (unreadable, an unreadable expiry, expired, or for an earlier pass) is replaced. Never a task argument or schedule entry |
| POST | `/api/tagging-edges/pass/run` | Owner or admin (the route table, then `requireOwnerOrAdmin` and the handler re-check, `ownerOrAdmin`: loopback is not admitted; cross-site → 403 `cross-site request refused`), then non-JSON → 415, a body other than `{}` → 400. Lines up a pass, its start recorded first with who (`owner` or `admin`, the 8-character key) → 200 `{ success, linedUp: true, key, recorded: true }`. Refused plainly, lining up and recording nothing: 409 `{ code: 'pass-busy', busy }` while any pass is waiting (a scheduled run whose time has come included) or running (`busy` the status's `control.busy` items, no who); 503 `{ code: 'QUEUE_UNAVAILABLE' }` with the task queue off, Redis not ready, or the queue unreadable; 500 `{ code: 'record-unavailable', cause }` when the start cannot be recorded. An add that fails afterwards takes the start back out of the record and answers 503 `QUEUE_UNAVAILABLE` (a time-out) or 500 `{ code: 'error', cause }`. Every refusal carries `error`, a sentence; `cause` is an allow-listed error code. A Run just after a pass ends lines up a new pass. Changes no schedule entry or the real-time switch |
| POST | `/api/tagging-edges/pass/stop` | Owner or admin, refused as Run is, then non-JSON → 415. Body `{ targets: [{ key, state: 'waiting' \| 'running' }] }`, the busy passes its prompt showed (1 to 50 keys, distinct as they are, each a string of 1 to 256 characters (UTF-16 code units) with no control character (U+0000–U+001F, U+007F–U+009F) and no U+2028 or U+2029; anything else → 400). Acts on exactly those: 409 `{ code: 'prompt-out-of-date', busy }` when a busy pass with no stop asked for is missing from the targets or is in another state; 409 `nothing-to-stop` when none is left (each ended, or already has a stop asked for); 409 `pass-not-reachable` when a starting pass has not written its first record within 3 s; 503 `QUEUE_UNAVAILABLE` when the queue cannot be read and a target is not the live pass; each changes nothing. Otherwise a waiting pass is taken out of line (its job completes without spawning: it never starts, writes nothing and leaves no report), and a running one is sent one SIGTERM at its own pid and stops at its next safe point (§6 `stopped`) → 200 `{ success, stopped: [{ key, how: 'taken-out-of-line' \| 'asked-to-stop' \| 'too-late' }], recorded }`, `too-late` when the pass had already ended (its own outcome stands). The stop takes effect even when it cannot be recorded (`recorded: false`). A recorded stop also skips the job's stalled re-run after a backend restart. Changes no schedule entry or the real-time switch; no force-stop |
| GET | `/api/tagging-edges/pass/record` | Owner or admin, refused as Run is, cross-site included. Reads who started and stopped each pass (`control/record.json`), writes nothing → `{ success, state, readError?, history, passes }`: `state` `recorded` / `empty` (no record yet) / `unreadable` (with an allow-listed `readError`) / `damaged`, which a reader branches on first; `history` the last 10 actions, newest first, each `{ action: 'start' \| 'stop', key, at, who }`, or since story 7 `{ action: 'confirm', key: null, at, who, runId }` for an owner's confirmation of `runId`'s held list; `passes` by key, `{ jobId, start, stop, skip, noRerun, gaveUpAt }`, with `start` `{ at, who }` and `stop` `{ at, runId, who }` or null. `who` is `{ kind }`: `owner` or `admin` with `key` (the first 8 characters), or `schedule`, `confirmation`, `local` or `other` (started another way) |
| POST | `/api/run-task?taskName=reconcileTaggingEdges` | Run-task's branch for this pass (`runTask.js` hands it to `handleRunTaskForPass` in `src/api/tagging-edges/pass.js`): answers as Run does, with a `message` for the Task Explorer beside `error` and `code`. For every task the route table admits only the owner, an admin or a direct local call (its 401 and 403 carry no `message`, so the Task Explorer shows "Task failed"). For this pass it adds: a direct local call is admitted and recorded as `local`; a request from another site → 403 `cross-site request refused` (direct local calls included); no JSON body is needed. Answers: 200 `{ success: true, message: 'A gap-filling pass was lined up.', queued: true, jobId }`; 409 `{ success: false, code: 'pass-busy', error, message: 'A pass is already waiting or running. Nothing new was lined up.' }`; 503 `QUEUE_UNAVAILABLE` with the task queue off (no legacy direct spawn for this pass), not ready or unreadable; 500 `record-unavailable` or `error`, with `cause`. A refusal lines up and records nothing. Every other task is unchanged |

### Tagging Edges (the real-time path)

The path is its own supervisord program, `tagging-edges-realtime` (§4, §6 `TAGS`; ADR `tagging-edges/0003`). It ships off; the owner or an admin turns it on and off per instance with the switch below (ADR `tagging-edges/0005`). The server enforces who may, and the last change wins, whoever made it. Each change records who made it (owner or admin, and an 8-character key) and when; only a signed-in owner or admin may read that record. Its state lives in `realtime/` beside the pass's report on the data volume, so the switch, its record and the status survive restarts and deploys.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tagging-edges/realtime/status` | Public read. Whether the path is on (from the switch file, so an off shows at once) and running (from process liveness, never the stored value), and since when: `onSince` is the last off-to-on time, which an on while on does not move; `inStartWindow` is true for less than 60 s from it, on the server's clock, while the path is on and no process started at or after it is running, so a start is shown as starting, never as a failure; it carries no who; its `state` (`off` / `starting` / `waiting-setup` / `waiting-graph` / `waiting-relay` / `catching-up` / `live` / `stopped`); its last successful relay read, the subscription, the last change it reflected and the last round's time; whether a catch-up is under way and how the last one ended (`done` / `not-established` / `stopped` / `failed`); counts since its first start (added, changed, removed, unchanged, people added, refused and left in place by reason, deletions that matched nothing, failed reads, lost races, changes the database kept refusing by reason, creates held as pre-existing, removals held as not prompted); the setup problem it waits on; its last error. `stale` is true when the path's status is more than 60 s old while it runs. All text is fixed, chosen by stage or code, and error codes pass an allow-list: no credential, URI, host name, IP address, port or strfry stderr |
| POST | `/api/tagging-edges/realtime/switch` | Owner or admin. Through the proxy the route table's check answers first: no session, or a sign-in that did not complete → 401 `Sign in as the owner or an admin to do this.`; any other session → 403 `Only the owner or an admin can do this.`. Then `requireOwnerOrAdmin` and a handler re-check, `ownerOrAdmin`, shared with the drift route (a completed sign-in as the owner or an admin, the role read from configuration on every request; loopback is not admitted): its 401 `Not authenticated` now reaches only a direct local call, and its 403 `Owner or admin access required` only where the two checks disagree. Its last check is the cross-site rule, `sameHost`, so 403 `cross-site request refused` reaches only the owner or an admin: no `Origin` passes; an `Origin` that does not parse (such as `null`), or one whose hostname differs from `Host`'s, is refused. Then non-JSON → 415. Body `{ "on": true }` or `{ "on": false }` (`on` missing or not a boolean → 400) → writes the switch file, version 2: the state with who and when (`role` `owner` or `admin`, the caller's 8-character key), then the history file beside it (the last 10 changes, best effort), and answers `{ success, on, changedAt, recorded: true, takesEffectWithinSeconds: 5 }`. Every accepted request is a change, and the last change wins. An off whose write fails removes the switch file, so it still takes effect, and answers `{ success, on: false, recorded: false, takesEffectWithinSeconds: 5 }`; a failed on answers 500 with a `code` and changes nothing. A refusal changes and records nothing. Off stops the path within 5 s; on starts it within seconds (up to about 30 s after a run that ended within a minute of starting), and every start after the first catches up on what the relay stored meanwhile. Sends no signal and enqueues nothing |
| GET | `/api/tagging-edges/realtime/switch` | Owner or admin, refused as the POST is: the route table's check first (401 `Sign in as the owner or an admin to do this.`, 403 `Only the owner or an admin can do this.`), then `ownerOrAdmin`, whose last check is the same cross-site rule (no `Origin` passes; an `Origin` that does not parse, such as `null`, or whose hostname differs from `Host`'s → 403 `cross-site request refused`, which only the owner or an admin reaches). No check follows it. Reads the switch file and its history, writes nothing → `{ success, on, switchUnreadable, historyUnreadable, state, latest, history }`: `state` `recorded` / `switch-unreadable` / `unrecorded-off` (the last change, an off, was not recorded) / `never-switched`, which a reader branches on first; `latest` is null for `never-switched` and `switch-unreadable`, and otherwise `{ on, at, role, key }` (`at` an ISO time, `role` `owner` or `admin`, `key` the 8-character key; all three null for a change not recorded, as the `unrecorded-off` latest is); `history` holds up to 10 entries of that form, newest first, and is empty for `never-switched`. A version 1 switch file, written before story 5, reads as the owner's change with its stored time and key |

---

## 12. CLI Reference

The `tapestry` external CLI lives in `clients/cli` in this repository (Node 20 or later; ADR `graph-operations-foundation/0006`). It defines no operations of its own: it signs in to a Tapestry instance with a nostr key, reads the operations that instance declares (`GET /api/tapestry/operations`), and calls them as `tapestry <group> <operation> [--input value]`. Inside a Tapestry container, `bin/tapestry.js` is linked as `/usr/local/bin/tapestry` and calls the same operations in-process without sign-in.

### Install (from a checkout of this repo)

```bash
which -a tapestry            # check whether an older tapestry binary is already on PATH
cd clients/cli
npm ci --omit=dev
npm link
tapestry --version
```

### Picking an instance

The target instance resolves in this order:

1. `--instance <url>` before the command
2. `TAPESTRY_INSTANCE=<url>`
3. Default saved in `$TAPESTRY_HOME/config.json` by `tapestry use <url>`

The URL must be an origin only (no path, query, or fragment) over `https://`; plain `http://` is allowed only for loopback (`localhost`, `127.0.0.1`, `[::1]`, or `*.localhost`). Redirects are not followed.

### Key and sign-in

You sign in with your own nostr key (the instance owner's key, or a key whose `npub` the owner has added as an admin at `/pages/manage/manage-administrators.html`).

Pass `--profile <name>` before the command or set `TAPESTRY_PROFILE=<name>` to pick a named entry from `$TAPESTRY_HOME/config.json` (`tapestry key new --profile <name>`, `tapestry key list`). When a profile is active, it is the only key source; combining it with `--key-file`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, or `TAPESTRY_SIGNER` is refused.

Without a profile, the CLI takes the first source set among `--key-file <path>`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY` (`nsec` or 64-character hex), `TAPESTRY_SIGNER` (with `TAPESTRY_PUBKEY`), `config.json`'s `keyFile`/`signer`, and `$TAPESTRY_HOME/key` (`tapestry key new`). Key files must be readable only by their owner (`chmod 600`).

On first call (or when a session expires), the CLI runs the signed-challenge flow (`POST /api/auth/verify-user` → sign a kind `22242` event with the challenge in a tag and the text `Tapestry authentication` as its content → `POST /api/auth/login-user`) and stores the session cookie in `$TAPESTRY_HOME/sessions.json` (`$TAPESTRY_HOME` defaults to `~/.config/tapestry`). The key signs only the sign-in challenge. Use `tapestry whoami`, `tapestry login`, and `tapestry logout` to check or manage sessions.

### Commands and full guides

Command lists change as instances add operations, so read them from the CLI itself:

- `tapestry --help` (or `tapestry` / `tapestry help`): setup instructions and built-in commands before configuration, or every operation your key may call on the instance once configured
- `tapestry <group>`: list operations in one group
- `tapestry <group> <operation> --help`: inputs, result shape, refusals, access level, and route from the instance's live declaration

Full documentation:

- [`clients/cli/README.md`](./clients/cli/README.md): installation, profiles, `--<input>-file`, `--all-pages`, loopback local-trust behavior, and exit codes
- [`clients/cli/skill/SKILL.md`](./clients/cli/skill/SKILL.md): agent guide for cold start, choosing operations by job, protected concepts, owner-only operations, and reading answers and refusals
- [`docs/STACK.md`](./docs/STACK.md): how firmware, `/api/tapestry/`, `clients/cli`, `clients/mcp`, and the skill fit together

---

## 13. React UI Structure

**Dev server:** `http://localhost:5173/` (Vite, proxies `/api` to :8080)
**Production:** `http://localhost:80/` (Express serves built files from `dist/`)

The React app is split into two top-level areas:
- **Brainstorm Search** — the public-facing search UI at root `/`
- **Tapestry Dashboard** — the knowledge graph management UI at `/tapestry/`

Legacy Brainstorm HTML pages are served at `/legacy/` (not part of the React SPA).

### Page Hierarchy

```
/                                 Brainstorm Search (landing + results)
├── user/:pubkey                  Profile detail (follow, mute, report)
├── settings                      Search settings (WoT pipeline, metrics, filters)
├── about                         Brainstorm + NosFabrica overview, links to nostr
├── how-search-works              Mechanics: Meilisearch + Verification (GrapeRank)
├── personalization               POV explainer (House vs My Point of View)
├── feed                          Live Feed — public kind-1 notes from the source identity's follows
├── user/:pubkey/notes            Per-user notes — the 50 most-recent kind-1 by that user
├── event                         Single-event view (kind-1) — nevent/id/naddr/pubkey/npub/nprofile + search fallback
└── developers                    NIP-50 developer integration docs

/tapestry/                        Dashboard (Getting Started + stats)
├── concepts/                     Concept list
│   ├── new                       Create new concept
│   └── :uuid/                    Concept detail (tabs):
│       ├── (overview)            Summary
│       ├── core-nodes            Core node listing
│       ├── health                Health Audit (skeleton checks + fix buttons)
│       ├── elements/             Element list
│       │   ├── new               Create element
│       │   ├── add-node          Add existing node as element
│       │   └── :elemUuid         Element detail (owner: Placements panel — move/add/remove)
│       ├── properties/           Property list
│       │   └── new               Create property
│       ├── dag/                  Organization (Sets) view (owner: per-row Place/move…)
│       │   ├── new-set           Create set
│       │   └── :setUuid          Set detail — supersets/subsets/elements (owner: add to set, remove direct placements)
│       ├── visualization         Graph visualization (placeholder)
│       └── schema                JSON Schema editor
├── lists/                        Simple Lists (raw DList browser)
│   ├── new                       Create DList
│   └── :id/                      DList detail (tabs):
│       ├── (overview)            Info + Neo4j import buttons
│       ├── items/                Item list
│       │   └── new               Create item
│       ├── raw                   Raw nostr event
│       └── actions               DList actions
├── databases/
│   ├── neo4j/                    Neo4j overview + node browser
│   │   └── nodes/:uuid           Node detail (JSON, concepts, relationships, raw)
│   └── strfry                    Strfry overview (lazy-load kind counts)
├── grapevine/
│   ├── meilisearch               Meilisearch admin (stats, scores, backfill)
│   ├── search-preferences        WoT search config (POV, metrics, filters)
│   └── ...                       Trust lists, assertions, determinations
├── users/                        Nostr user directory
│   ├── search                    Profile search (admin, backend)
│   └── :pubkey                   User profile
├── tapestries/                   Tapestries — View Tapestries directory (elements of the instance's tapestry concept, read from strfry, and the tapestries the graph holds under another author's tapestry concept)
│   ├── new                       Create New Tapestry (inert placeholder; create/edit authoring deferred)
│   └── :uuid                     Tapestry Exploration — concept sidebar + integration graph + enum/element/subset tables + JSON (as-authored: element graph block + resolved imports)
├── io/
│   ├── import                    Import tools
│   └── export                    Export tools
├── about/                        About page
└── settings/                     Settings (owner only)
    ├── (general)
    ├── relays                    Relay + negentropy sync configuration
    ├── databases                 Database management + wipe
    ├── auditing                  Graph audit tools
    ├── uuids                     Concept UUID config
    └── firmware                  Firmware explorer

/legacy/                          Legacy Brainstorm HTML pages
/relay                            NIP-50 relay proxy (nginx → nip50-proxy)
/browser/                         Neo4j Browser (nginx → Neo4j:7474)
/api/*                            REST API endpoints
```

### Key Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `DataTable` | `components/DataTable.jsx` | Reusable sortable, filterable table with row click. Two opt-in props: `filterKeys`, extra row fields the text filter matches (values kept out of the columns); `renderExpanded(row)`, a per-row disclosure control and a panel row beneath it. Open panels are keyed by the row's `uuid`, `id` or `pubkey`, else its index, so a caller using `renderExpanded` supplies a stable key, or an open panel follows a position across a re-sort |
| `AuthorCell` | `components/AuthorCell.jsx` | Author display with avatar + name |
| `NoteCard` | `components/NoteCard.jsx` | **Shared kind-1 note unit** — avatar + author link + relative time + actions menu + content. Reused by every note surface (see "Shared note rendering"). |
| `NoteContent` | `components/NoteContent.jsx` | Renders note text, linkifying NIP-21 `nostr:` entities (mentions → `/user/<pk>`, events → `/event?…`) |
| `NoteActionsMenu` | `components/NoteActionsMenu.jsx` | Per-note `⋯` menu (copy link / nevent / event id; tag stub) |
| `Breadcrumbs` | `components/Breadcrumbs.jsx` | Auto-generated from route handles |
| `Layout` | `components/Layout.jsx` | Sidebar navigation + main content |
| `Header` | `components/Header.jsx` | Auth UI + user dropdown |
| Avatar menus | `components/BrainstormUserMenu.jsx` (the Brainstorm pages' `TopBar`), the inline `UserMenu` in `pages/BrainstormSearch.jsx` (the landing page, beside the PoV controls), `components/Header.jsx` (Tapestry) | Three menus, one list: each renders `config/avatarMenuLinks.js` through `components/AvatarMenuLink.jsx`, so a destination changes there, never per menu. The only per-menu input is `profileBase` (`/user` or `/tapestry/users`), which decides where My Profile and My Treasure Map go (navigation-scaffolding #2) |
| `AuthContext` | `context/AuthContext.jsx` | NIP-07 auth state management |
| `SetupStatusProvider` | `context/SetupStatusContext.jsx`, mounted in `App.jsx` | Holds the signed-in viewer's `GET /api/setup/status` answer (§11) for `/setup` and the Setup Alert, and asks again when this app publishes the viewer's follow list (kind 3) or Treasure Map (kind 10040). It hears that through `onEventPublished` (`utils/nostrPublish.js`): each publish announces once, and `publishEverywhere` announces straight after its local write succeeds, so the re-check finds the event on this instance's relay (`setup-status-and-alert` ADRs 0001, 0003) |

### Hooks

| Hook | Purpose |
|------|---------|
| `useCypher(query, params)` | Run Neo4j query, return { data, loading, error } |
| `useProfiles(pubkeys)` | Fetch + cache nostr profiles |

### Conventions

- **Dark theme** — CSS variables in `styles.css` (`--bg-primary`, `--text`, `--accent`)
- **No markdown tables in Discord/WhatsApp** — bullet lists instead
- **API clients** in `ui/src/api/` (relay.js, cypher.js, normalize.js, audit.js)
- **Naming** — a workflow surface is named for the verb that produces its data; a wire inspector is named for the tag it shows (`Active b-tags`, `Active z-tags`): on a page whose job is showing raw tags, the mechanism is the question (`shared-concepts-legibility`, kept by `shared-concepts-seeding`)

### Shared note rendering (kind-1)

Every surface that shows kind-1 notes composes **one** rendering unit and **one** server
enrichment, so a per-note improvement is made once instead of per-surface. This split is
the load-bearing decision — honor it when adding new note surfaces.

- **Client — `NoteCard` (`components/NoteCard.jsx`).** Pure presentational: it takes an
  already-enriched note `item` and renders the whole card (avatar + author-profile link +
  relative timestamp w/ exact time on hover + `NoteActionsMenu` + `NoteContent`). No data
  fetching, no read logic. Markup uses surface-neutral `bsp-note-card-*` classes (not
  `bsp-feed-*`) so non-feed surfaces reuse it without inheriting feed styling. Layout
  variants arrive as explicit props, never forks.
- **Server — `enrichNotes(notes, scanStrfry)` (`src/api/_shared/noteEnrichment.js`).**
  Turns raw kind-1 events into the item shape every read path serves, resolving author +
  mention display names from **local kind-0 only** (one scan covers both; bounded by
  `PROFILE_LOOKUP_CAP`). Read paths differ only in how they **select** raw events; they
  all call `enrichNotes`.

**The enriched note item shape (the contract):**

```
{ id, pubkey, createdAt, content,
  author:   { displayName, avatar },          // local kind-0; null when not held locally
  mentions: { <pubkey>: <displayName> } }       // resolved nostr:npub/nprofile refs (others omit → UI shows truncated npub)
```

**POV boundary.** Display names are self-asserted kind-0 metadata — **not** POV-dependent —
so `enrichNotes` resolves them globally (mirrors author enrichment, consistent with the
WoT-score namespacing rule above where only `wot_*_<suffix>` columns are POV-scoped). A
*POV-dependent* decoration (e.g. "is this mentioned/replied-to author in **my** WoT?") must
take the POV/source as a parameter and compute per-view — never bake a global answer into
the shape. See the architecture invariants in `CLAUDE.md` (POV-first; filter at view time).

**Consumers (all reuse `NoteCard` + `enrichNotes`):** the Live Feed (`/feed`); the profile
**"Content"** section (the viewed user's most-recent kind-1, at the bottom of `/user/:pubkey`);
the per-user **`/user/:pubkey/notes`** page (their 50 most-recent); and the single-event
**`/event`** view. The latter three select raw events *by author* / *by id* rather than by a
follow list, but run the same `enrichNotes` and render the same `<NoteCard>`. Their read paths
(`src/api/notes/userNotesReadPath.js`, `src/api/event/eventReadPath.js`) share the
general-purpose relay-set sourcing via `src/api/_shared/relaySource.js` (the `/event` path adds a
NIP-65 outbox leg + on-fetch `verifyEvent`); see the API Reference "Notes & Events" rows and the
changelog. Future per-note features (reposts, reply indicators, event tags) extend `NoteCard` +
`enrichNotes` once. *(Note: `feedReadPath.js` and `userNotesReadPath.js` still carry private
copies of the relay-sourcing helpers pending the consolidation tracked in
`engineering-team/follow-ups.md`.)*

### List scoring and curation (in the browser)

**Simple Lists' scoring rule** lives in `ui/src/utils/dlistScore.js`, shared by Simple Lists' Generate Trusted List panel (`pages/lists/DListItems.jsx`) and the curation method on My Curated DLists, so both decide an item alike. `curated-dlist-update` ADR 0004 is its authority.

- **Votes** are kind-7 reactions, each credited to the item its **first `e` tag** names (`reactionsByItem`). Trimmed content `+`, 👍 or 🤙 is an upvote, `-` or 👎 a downvote, anything else adds 0. Votes are read by event id, so an edited kind-39999 item counts only the votes on its current version.
- **The author** gives an implicit upvote at the author's weight. The author's own downvote (their first reaction on the item) cancels it to 0, never below.
- **Everyone else** adds their weight for an upvote and subtracts it for a downvote. A **null weight counts 0**, and the breakdown says the weight is unknown.
- **Qualifying** is `score >= cutoff` (`qualifies`); the cutoff starts at 2 (`CUTOFF_DEFAULT`), and the curation page remembers each list's cutoff in this browser.
- **The weights** come from `useTrustWeights` through `TrustContext` (`context/TrustContext.jsx`), which keeps the point of view, the scoring method and the Trusted List in localStorage (`tapestry_trust_method`): they are **per browser**, not per account, and the point of view defaults to the instance owner, not the signed-in user.

**The curation plan is computed in the browser.** My Curated DLists' Update list (`/tapestry/grapevine/curated-dlists/:id`) builds its preview with the ESM planner in `utils/treasureMap.js` (with `dlistScore.js` and `bDisposition.js`): `lookupListItems` → `candidateVerdicts` → `updatePlan` → `planIntents`. `POST /api/dlist-curation/update` takes only the references and version pins that plan names, re-reads, and builds and signs each event itself (`curated-dlist-update` ADR 0006). The server has no planner, so a headless run — a script, a check against a live instance — imports those modules and feeds `lookupListItems` `/api/strfry/scan` as `scanLocal` and `/api/relay/external?…&strict=1` (§11) as `fetchRelay`. The browser-local settings above decide its verdicts.

### Active b-tags: Showing × Signed by

Active b-tags (`/tapestry/shared-concepts/b-tags`, `pages/shared-concepts/ActiveBTags.jsx`) reads b-tags from every author and narrows them as a view the reader chooses, on two independent axes (`author-scoped-inspection` ADR 0001; `utils/authorScope.js`):

- **Showing** — a person: their own account **and** the assistant this instance issued them. The choices are Everyone, Mine (signed in), then each person the roster lists. It opens on the signed-in reader, or on the owner when signed out. When the owner reads it, the owner's row is the reader's own, so the list offers "Mine" and no separate "Owner".
- **Signed by** — a class of author: Anyone, Assistants (those this instance controls), People (the accounts those assistants belong to), Everyone else.

The axes intersect, so a pair can select nothing (one person with Everyone else always does), and the page says why. The people come from `GET /api/assistant/roster` (§11), which is session-shaped: admins appear only to the owner. A b-tag whose target is its carrier's own coordinate is a self-declaration, tinted in the list and marked `* self-declaration` in the detail panel. The Concepts dictionary opens on the same person through the same helper.

### Brainstorm Search Features

The search UI at root `/` provides several smart lookup modes beyond standard text search:

**Direct Nostr Identity Lookup** — When the user enters a valid npub, hex pubkey, or nprofile, the frontend decodes it to a hex pubkey and passes `pubkeyLookup=<hex>` to the proxy. The proxy fetches the profile directly from Meilisearch by document ID, bypassing WoT filtering and sorting entirely. Returns a single result instantly.

**NIP-05 Verified Profile Lookup** — When the query matches a NIP-05 pattern (e.g., `bob@example.com`), the proxy verifies it in parallel with the normal search by fetching `https://<domain>/.well-known/nostr.json?name=<name>` (5-second timeout). If valid, the verified profile is returned as `nip05Result` in the response — the frontend renders it as a pinned card with a green "✅ NIP-05 Verified" badge above the normal results. The NIP-05 profile is deduplicated from the normal results list.

**Broken Avatar Fallback** — When a profile has a picture URL that fails to load (e.g., dead hosting), the `onError` handler replaces the broken `<img>` with a 👤 placeholder div, preventing layout collapse.

**Strfry Overview Lazy-Load** — The strfry database page (`/tapestry/databases/strfry`) loads the total event count on mount, then provides per-kind count buttons that load individually on demand. This avoids the previous approach of running 12 parallel `strfry scan --count` commands (which timed out on databases with millions of events).

### WoT Score Architecture

WoT scores in Meilisearch are **namespaced by observer POV** using an 8-character suffix derived from the delegated pubkey:

```
Field naming: wot_<metric>_<delegatedPubkey.slice(0,8)>
Example:      wot_followers_78ed0837  (House POV)
              wot_rank_a1b2c3d4       (User's POV)
```

**Score loading flow:**
1. User's kind 10040 event specifies a `rankAuthor` (delegated pubkey) and `rankRelay`
2. Trust Assertions (kind 30382 events) are synced from the relay into local strfry
3. Trust Assertions are streamed, parsed, and field names are constructed with the suffix: `wot_<metric>_<suffix>`
4. Scores are batch-upserted into Meilisearch via `POST /api/search/profiles/meili/load-scores`
5. The suffix is registered as a filterable+sortable attribute in Meilisearch

**POV resolution during search:**
1. Client sends `wotPov=user&userPubkey=<hex>` (or `wotPov=house`)
2. Proxy reads user prefs from `/var/lib/brainstorm/user-prefs/<pubkey>.json`
3. Extracts `rankAuthor` → derives `povSuffix = rankAuthor.slice(0, 8)`
4. Namespaces filter keys (`rank` → `wot_rank_<suffix>`) and sort fields
5. Falls back to house prefs if user's `rankAuthor` is not found

**User preferences** (saved to `/var/lib/brainstorm/user-prefs/<pubkey>.json`):
- `pov` — `'user'` or `'nosfabrica'` (house)
- `rankAuthor` — hex pubkey of the delegated trust authority
- `rankRelay` — relay URL for syncing Trust Assertions
- `filters` — per-metric filter config (e.g., `{ rank: { enabled: true, cutoff: 2 } }`)
- `sortConfig` — `{ metric: 'followers', direction: 'desc' }`
- `selectedMetrics` — array of metric names to use

**Score readiness check** (`checkMeiliScores`): Verifies that Meilisearch has fields matching the user's specific suffix (`wot_*_<suffix>`), not just any `wot_*` field. This prevents false positives from house POV scores or legacy unsuffixed fields.

### Streaming ETL Pipeline

Real-time event processing from strfry to Neo4j, keeping NostrUser nodes and FOLLOWS/MUTES/REPORTS relationships up to date as events arrive.

**Architecture:**
```
strfry (LMDB write) → redis_rpush("strfry:events") → Redis queue → stream-consumer → Neo4j (MERGE)
```

**strfry C++ patch** (`patches/strfry-redis/`): The upstream strfry source is patched during Docker build via `apply-patches.sh`. The patch adds:
- `redis.h` / `redis.cpp` — persistent Redis connection using hiredis
- `redis_init()` call in `main.cpp.tt` after config is loaded
- `redis_rpush()` call in `WriterPipeline.h` after LMDB commit, for kinds 3/10000/1984 only
- Config entries `redis.host` and `redis.port` in `golpe.yaml`
- `-lhiredis` linker flag in `rules.mk`

The patch is non-blocking — relay throughput is unaffected by Redis latency. If Redis is down, events are silently dropped (strfry continues normally).

**Node.js consumer** (`src/pipeline/stream/redis-consumer.js`): Blocking pop (`blpop`) from Redis, processes one event at a time:
- Kind 3: MERGE publisher + followed pubkeys, create FOLLOWS edges, delete stale follows
- Kind 10000: Same pattern with MUTES relationships
- Kind 1984: Additive only — MERGE REPORTS edges, never delete
- Uses `writeCypher()` from `src/lib/neo4j-driver.js` (Bolt driver, connection pooled)
- MERGE queries ensure idempotency — duplicate events are harmless

**Control panel:** Managed via the "⚡ Streaming ETL" tab on the Relays settings page (`/tapestry/settings/relays`). Shows consumer status, Redis queue depth, processed/error counts, and a live log viewer. Start/stop/restart via `supervisorctl`.

**Why not a strfry write plugin?** Write plugins run BEFORE the LMDB write and block the pipeline — every event waits for the plugin response. During negentropy syncs (millions of events), this would stall the relay. The C++ patch runs AFTER the LMDB commit, non-blocking.

### Graph Algorithms (GDS)

Neo4j's Graph Data Science library (GDS 2.13.4) is installed and configured (`dbms.security.procedures.unrestricted=gds.*`). Currently used for:

**Hop Distance Calculation** (`src/algos/calculateHopsFrontier.sh`): Calculates the shortest hop distance from the instance owner to every other NostrUser via the FOLLOWS graph. Uses a frontier-based BFS approach — each iteration only scans edges from the current hop level's nodes, not the entire graph.

Algorithm:
1. Initialize all NostrUser nodes to `hops=999` (batched, 50K rows per transaction)
2. Set owner to `hops=0`
3. For each hop level N (0→12): match nodes at hop N whose FOLLOWS targets are still at 999, set targets to N+1
4. Stop when no more updates or max hops reached

Performance comparison (2.46M nodes, 30M FOLLOWS relationships):
- **Legacy iterative Cypher** (`calculateHops.sh`): Each iteration scans ALL 30M edges looking for any node to update. Up to 12 × 30M = 360M relationship scans.
- **Frontier-based** (`calculateHopsFrontier.sh`): Each iteration only scans edges from the ~N nodes at the current hop level. Hop 1: 775 nodes × their edges. Hop 2: 309K nodes × their edges. Total work proportional to reachable graph, not total graph.

Empirical results: Hop 1 completes in 8ms (775 nodes), hop 2 in 1.5s (309K nodes). Total runtime is seconds, not minutes.

Three versions are retained for comparison/fallback:
- `calculateHopsFrontier.sh` — current default (frontier BFS, fastest)
- `calculateHopsGDS.sh` — GDS-based attempt (GDS BFS doesn't provide hop distances directly; retained for reference)
- `calculateHops.sh` — legacy iterative Cypher (slowest but simplest)

> **Precomputed (above) vs. live, on-demand distance.** The `hops` node property is owner-rooted and batch-computed. Separately, the public profile UI computes **live** directed-FOLLOWS distance between an *arbitrary* `(source, target)` pair on demand — `shortestPath` for the count (HOPS stat #38, `GET /api/get-follows-hops`) and `allShortestPaths` (cap 20, `LIMIT 25`) for the path page (#39, `GET /api/get-follows-hops-paths`) — both via the pooled Bolt driver with a short query timeout and the pubkeys bound as parameters. The source is the logged-in viewer (else the owner). This live distance is independent of — and deliberately **not** reconciled with — the precomputed owner-rooted `hops` property above (the profile surfaces both; see the changelog and `OPEN.md` #7).

**Personalized PageRank** (`src/algos/calculatePersonalizedPageRank.sh`): Uses `gds.pageRank.write()` with the owner as source node. Projects the FOLLOWS graph, runs PageRank with dampingFactor=0.85, writes results back as `personalizedPageRank` property.

**Graph Projection Caching** (`src/algos/projectFollowsGraphIntoMemory.sh`): Reusable script that projects the FOLLOWS graph into GDS memory as `followsGraph`. Checks if the projection exists and is < 3 hours old before re-projecting. Used by PageRank; the hop calculation uses its own temporary projection.

### GrapeRank (Customer Trust Scoring)

GrapeRank is the per-customer personalized trust scoring algorithm — "PageRank for people" with explicit handling of rating confidence, mutes, reports, and an attenuation factor for non-observer raters. Each customer's scorecards live on `NostrUserWotMetricsCard {customer_id, observer_pubkey, observee_pubkey}` nodes with properties `influence`, `average`, `confidence`, `input`. The owner's scorecards live directly on `NostrUser` nodes (same four properties).

**Pipeline** (`src/algos/customers/personalizedGrapeRank/personalizedGrapeRank.sh`), 5 phases:
1. **CSV initialization** — Cypher dumps of follows/mutes/reports/ratees into `/var/lib/brainstorm/algos/personalizedGrapeRank/tmp/` (skipped if cached; the CSVs are shared across customers in a batch run)
2. **Ratings interpretation** — `interpretRatings.js` combines the three relationship CSVs into `ratings.json` with precedence reports > mutes > follows
3. **Scorecards initialization** — `initializeScorecards.js` seeds the starting scorecards (see warm start below)
4. **GrapeRank iteration** — `calculateGrapeRank.js` iterates until max_diff < 0.001 or 60 iterations; each iteration recomputes every ratee's influence as a confidence-weighted, attenuated average of its raters' influence × rating × rating confidence
5. **Neo4j update** — `updateNeo4jWithApoc.js` writes scorecards back via APOC batched UPSERTs (batchSize 250)

**Warm start** — opt-in toggle exposed on task-explorer.html for `calculateCustomerGrapeRank` and its four ancestor tasks (`updateAllScoresForSingleCustomer`, `processCustomer`, `processAllActiveCustomers`, `processAllTasks`). The flag is passed as a positional arg and threaded through the shell hierarchy. When enabled, `initializeScorecards.js` runs a tiered fallback:
1. **`self`** — if the customer has prior `NostrUserWotMetricsCard` scores, seed from them (typical recalculation case; converges in 1–3 iterations instead of ~12–31).
2. **`owner`** — first-time customer: if the owner is reachable within 3 directed FOLLOWS hops *from* the customer (capped `shortestPath` query), seed from the owner's `NostrUser` scorecards. Directionality matters: GrapeRank influence propagates from observer outward along FOLLOWS, so the owner must be *downstream* of the new customer for their scores to approximate the customer's POV.
3. **`cold`** — no prior scores and no reachable owner; all ratees start at `[0, 0, 0, 0]` (legacy behavior).

The algorithm is a contraction mapping (ATTENUATION_FACTOR < 1), so any starting point converges to the same fixed point — warm start only affects iteration count, not the final scores.

**Observability**:
- `initialize_scorecards_summary` PROGRESS event: `warm_start_source` (`self`/`owner`/`cold`/`failed`/`disabled`), `owner_seed_hops`, `warm_started_count` vs `cold_started_count`, `total_scorecards`
- `iteration_complete` PROGRESS event: `iterations`, `converged`, `max_difference`, `calculation_time_ms`
- Each phase's success event includes `phase_duration_seconds`
- `/var/log/brainstorm/customers/<name>/graperank_history.jsonl` — per-run summary appended for each calculation (survives temp-dir cleanup on success)
- All events emit with the shell orchestrator's PID (via `BRAINSTORM_TASK_PID` env var), so child Node.js scripts appear in the same task-timeline session in `task-explorer.html` and `task.html`

**Typical runtime** (observer with ~287k-node network, April 2026):
- Cold start: ~20 min (~15 min in iteration phase, 31 iterations)
- Warm start (self): ~5 min (112 s iteration, 1 iteration)
- Ratings interpretation (~170 s) now dominates total runtime when warm-started; next optimization target

---

## 14. Configuration

### Environment Variables (`.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `OWNER_PUBKEY` | ✅ | Hex pubkey of the instance owner |
| `NEO4J_PASSWORD` | ✅ | Neo4j database password |
| `DOMAIN_NAME` | No | Domain name (default: `localhost`) |

### nostr-search-api Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `MEILI_URL` | `http://nostr-search-meili:7700` | Meilisearch URL |
| `RELAY_URL` | `ws://tapestry:80/relay` | strfry relay WebSocket URL for live ingestion |
| `TAPESTRY_URL` | `http://tapestry:80` | Tapestry API URL for bulk ingest streaming |
| `PORT` | `3069` | API listen port |
| `SYNC_ON_START` | `true` | Set to `false` to disable auto-ingestion on startup |
| `REINGEST_INTERVAL_HOURS` | `24` | Hours between automatic bulk re-ingestion (0 to disable) |

### Two-Layer Settings

```
defaults.json (shipped with code, git-tracked) + settings.json (user overrides, persistent volume) = merged config
```

Arrays are **replaced**, objects are **deep-merged**. The `getSettings()` accessor re-reads both files on every call — no in-process cache, so settings edits take effect on the next request without a restart.

**Top-level keys:** `aRelays`, `adminPubkeys`, `assistantDuties`, `firmwareSafety`, `grapevine`, `nip05`. `firmwareSafety` (`{ "on": false }` or `{ "on": true }`) is the owner's firmware safety switch, written only through `PUT /api/firmware-safety` (§7, §11).

The `nip05` key (added 2026-04-25) backs the `/.well-known/nostr.json` endpoint:

```json
{
  "nip05": {
    "names":  { "<name>": "<hex-pubkey>", ... },
    "relays": { "<hex-pubkey>": ["wss://...", ...], ... }
  }
}
```

`names` maps the local-part of the NIP-05 identifier (e.g., `"brainstorm"` for `brainstorm@brainstorm.world`) to a hex pubkey. `relays` advertises where the holder of that pubkey can be reached. Editing happens via the owner-gated `PUT /api/settings` (see §11) or — for first-time prod registration — directly in the volume's `settings.json` (see §15 "Editing settings.json on a deployed droplet").

### Search-preferences cascade

The Meilisearch proxy (`src/api/search/profiles/meili/index.js` lines 137–181) resolves `sort` and `filter` for each search request through three layers:

1. **User's per-user prefs** — `/var/lib/brainstorm/user-prefs/<pubkey>.json`, written via `PUT /api/user-prefs` by signed-in users. *(Underlying API works; no UI exposes sort/filter writes here today — see §17 "What's In Progress".)*
2. **House-wide prefs** — `settings.grapevine.searchPreferences.{filters,sort}`, written via `PUT /api/grapevine/preferences` (owner/admin only since 2026-04-25). The `/tapestry/grapevine/search-preferences` page is the UI.
3. **Text relevance** — Meilisearch's default ranking when no `sort` param is sent.

Three distinct sort intents on the user side:

| Intent | `userPrefs.sortConfig` value | Cascade behavior |
|--------|------------------------------|------------------|
| Use house default | `null` or absent | falls through to house prefs → if house has nothing, text relevance |
| Force text relevance | `{ metric: null, direction: 'desc' }` | overrides house, no sort param sent |
| Specific metric | `{ metric: 'rank', direction: 'desc' }` | overrides house, that metric used |

Same shape for filters: `null`/absent = use house, `{}` = explicit no filters, `{key: value}` = specific filters.

**Historical note:** prior to 2026-04-25, the proxy unconditionally forced `wot_followers:desc` whenever a POV suffix existed and no explicit metric was selected — so the user-side "None" option was unreachable, and the default for unconfigured installs was followers-desc rather than text relevance. Fix removed the forced fallback; default behavior now matches the cascade above.

### brainstorm.conf

Legacy server config at `/etc/brainstorm.conf` inside Docker. Contains:
- `BRAINSTORM_RELAY_PUBKEY` / `BRAINSTORM_RELAY_NPUB` — public key of the Second Brain Assistant (SBA), the instance's own assistant (private key is in SecureKeyStorage only, NOT in this file)
- `BRAINSTORM_OWNER_PUBKEY` — Owner pubkey
- Neo4j connection details
- Session secret

**Note:** `BRAINSTORM_RELAY_PRIVKEY` is no longer stored in brainstorm.conf (removed for security). Legacy code that reads it from there will fail — use SecureKeyStorage instead. See "Assistant Keys" section below.

### Neo4j Config Path (Docker)

Neo4j 5.x looks for its config at `/usr/share/neo4j/conf/` by default, but the Dockerfile installs it at `/etc/neo4j/neo4j.conf` (Debian convention). The `NEO4J_CONF="/etc/neo4j"` environment variable in `docker/supervisord.conf` bridges this gap. Without it, Neo4j falls back to defaults (localhost-only binding, no APOC/GDS procedure allowlists, default memory settings). On bare-metal installs, systemd handles this automatically — Docker/supervisord needs it explicitly.

**Memory, GC, and concurrency settings** are NOT in the Dockerfile — they are written dynamically by `entrypoint.sh` at startup based on the machine's actual RAM and CPU count. See the Memory Architecture section under Development Workflow for details. The Dockerfile only configures static settings (listen addresses, procedure allowlists, APOC config).

### Assistant Keys

Every owner, admin, and customer has an **assistant** — a server-side nostr identity that publishes kind 30382 Trust Assertions and other automated events on their behalf. Under the hood, all assistant keys are stored in SecureKeyStorage and accessed uniformly.

**The instance's own assistant** = the Second Brain Assistant (SBA). Created at first container startup by `setup/create_nostr_identity.sh`. Stored in SecureKeyStorage as `tapestry-assistant`: that slot holds the SBA. Signs firmware events, concept graph nodes, and other automated Tapestry operations.

**Customer's assistant** = the customer's Tapestry Assistant, their Customer Relay Key. Created at customer sign-up via `createSingleCustomerRelay()`. Stored in SecureKeyStorage under the customer's hex pubkey: a slot named by a person's hex pubkey holds that person's Tapestry Assistant.

**Admin's assistant** = the admin's Tapestry Assistant, provisioned on request through `POST /api/assistant/provision-key` (refused when the caller already has one), and stored in the customer slot: SecureKeyStorage under the admin's hex pubkey. So `getAssistantKeys` reaches it as it reaches a customer's, and `GET /api/get-customer-relay-keys?pubkey=<admin>` returns it to an owner or admin session, as it does a customer's. Add New Customer (`POST /api/add-new-customer`) checks only the customer list before `createSingleCustomerRelay()` writes that slot, so adding an admin's pubkey as a customer replaces the admin's assistant key. In the auth middleware, `isOwner()` is an alias of `isOwnerOrAdmin()`: an admin passes every check that calls it.

**Unified key access (`src/utils/assistantKeys.js`):**
- `getAssistantKeys(pubkey)` — routes to the correct key: owner pubkey → `tapestry-assistant` in SecureKeyStorage (the SBA), anyone else → customer relay key (their Tapestry Assistant).
- `getOwnerAssistantKeys()` — shortcut that always returns the SBA's key.
- `getOwnerAssistantPubkey()` — sync helper that returns just the SBA's pubkey (reads from env, brainstorm.conf pubkey, or SecureKeyStorage JSON file).
- The code keeps its older names for the SBA (ADR `assistant-terms/0001` decision 3): `getOwnerAssistantKeys` and `getOwnerAssistantPubkey` return it, and the `TA_PUBKEY` environment variable, the server's `TA_PUBKEY` constants set from `getOwnerAssistantPubkey()`, and `useConfig().taPubkey` hold its pubkey. A name alone doesn't say so: under ADR 0015's named exception, the `TA_PUBKEY` literals in `ui/src/hooks/useProfileTags.js` and `ui/src/utils/publishProfileTag.js`, and event-tags' canonical authority, are a legacy key, not this instance's SBA (CLAUDE.md, "Per-deployment SBA pubkey").
- All code that previously read `BRAINSTORM_RELAY_PRIVKEY` from brainstorm.conf now uses these functions. The legacy plaintext key file (`brainstorm_relay_keys.sh`) is no longer created on new installs.

**An assistant's profile (kind 0) has one writer:** `POST /api/assistant/publish-profile`, which the Edit Assistant Profile page (`/assistant/profile/edit`) calls, and the profile checklist's one-click fixes (`/assistant/profile`) call with the published fields and only their own field changed (assistant-profile-checklist ADR 0002). It publishes only the signed-in person's own assistant, with the profile's fields as `content`; anything else is refused before a key is read (403 `not-your-assistant`, 400 `no-content`). No other path signs an assistant kind 0 — `/api/strfry/publish` refuses it (assistant-profile ADR 0005).

**On the person's request an assistant's key also signs its offered identification tagging of them** (today "My Tapestry Owner", against the definition Nous' Tapestry Assistant published; "My Human" is listed but parked, and the route refuses it — identification-tags-authorship ADR 0001), through `POST /api/assistant/identification-tags/publish` — another narrow, session-bound route in the shape of `publish-profile`: the definition is looked up first at its author's address, this instance's relay is written first, and each relay is reported (assistant-identification-tags ADR 0003). Nothing publishes them when an assistant is created; the person presses the button on `/assistant/identification-tags`. The generic signer (`POST /api/strfry/publish`, `signAs: "assistant"`) signs only as the SBA, and only for the owner or a direct local call: an admin is refused 403 (security-auth-exposure ADR 0005, owner's decision 3; OPEN.md row 269, done 2026-10-11), by the handler's own owner check rather than the auth middleware's owner-or-admin `isOwner()` alias. The other assistant-key signers — trusted lists, curated DList headers and updates, normalization, NIP-85 — are unchanged.

**On the person's request an assistant's key also signs its NIP-65 relay list** (kind 10002) through `POST /api/assistant/outbox-relays/publish` — another narrow, session-bound route in the shape of `publish-profile`: the request names relays only, the newest relay list is read first (local relay first) so its markers and read-only entries carry over, this instance's relay is written first, and each relay is reported (assistant-outbox-relays ADR 0003). Nothing publishes it when an assistant is created; the person presses the button on `/assistant/outbox-relays`.

**Dynamic SBA pubkey in the React UI:**
- `GET /api/assistant/pubkey` returns the SBA's pubkey (no auth required — pubkey is public).
- `ConfigContext` (`ui/src/context/ConfigContext.jsx`) fetches the SBA's pubkey at app startup.
- All UI components use `useConfig().taPubkey` instead of a hardcoded constant.

**NIP-85 page (`nip85.html`):**
- Uses the same NIP-07 publish flow as `customer.html`: `POST /api/create-unsigned-kind10040` → NIP-07 sign → `POST /api/publish-signed-kind10040`.
- The `create-unsigned-kind10040` endpoint defaults to the session pubkey when no explicit pubkey is provided, so the owner doesn't need to pass one.

**Assistant designation on kind 10040 (target — `community-reference` ADR 0031; not yet wired).** A user's kind-10040 event MAY carry a `["39998:dlist-header", "<assistant-pubkey>", "<relayURL>"]` entry designating their Tapestry Assistant as the authoring provider for their kind-39998 DList/concept headers — the npub-rooted way to discover the pubkey of a user's Tapestry Assistant. The normative wire form, backward-compat, and the **dual-author header precedence rule** (personal-authored header wins; else the header their Tapestry Assistant authored; never recency; freshness via an inherit-typed `b` delegation) are specified in [protocols/drafts/assistant-designation.md](protocols/drafts/assistant-designation.md). The same draft specifies **per-DList curation entries** (`dlist-curation` ADR 0002): `["<kind>:<d-tag>", "<assistant-pubkey>", "<relayURL>"]`, kind 39998 or 39999, addressing the assistant-authored header `<kind>:<assistant>:<d-tag>` that curates a community DList via its `b` tag (`"pointer"`-typed; the assistant's curation copies are specified in the same draft — `curated-dlist-update` ADR 0001); `dlist-header` is reserved for the blanket entry. **Status today:** the 10040 generators do not yet emit the blanket entry, and no resolver applies the precedence rule — the resolver is a future engineering story; the generators now **merge-preserve** (`dlist-curation` #7, 2026-09-10 — `src/lib/treasureMapMerge.js`: every non-`30382:*` tag survives regeneration), so an entry, once on the Map, is no longer clobbered; per-DList entries are wired (`dlist-curation` #4–#6, 2026-09-10: `POST /api/dlist-curation/header`, the DList Curation panel, the Map Entries class); since `curated-dlist-update` story 2 that endpoint writes the `"pointer"` link (headers written earlier keep `inherit-items` until Update upgrades them); since story 6 (2026-09-18) the Update list on My Curated DLists publishes what its story-5 preview proposes — the assistant's curation copies and refreshes, NIP-09 deletion requests for copies, and that upgrade — through `POST /api/dlist-curation/update` (`curated-dlist-update` ADR 0006; §13 "List scoring and curation").

### Router Presets

#### Instances are self-contained

Each Tapestry instance's strfry is the **complete source of truth** for that instance. There is no canonical pool that instances must defer to:

- **Headers** (kind 39998) are written to local strfry by `POST /api/firmware/install` — every instance that has run firmware install has its own copy.
- **Elements** (kind 39999) and other UGC are written to local strfry by `publishEverywhere` (`ui/src/utils/nostrPublish.js`) — they land on the strfry of the instance where the user published, plus any external relays the client also targets.

Nothing in the protocol *requires* an instance to sync with another instance to function. A fresh instance that has run firmware install and accepts its own users' publishes is fully operational on its own. Treat any cross-instance mirror — `dcosl.brainstorm.world`, `dcosl.brainstorm.social`, or another instance's relay — as **just another relay**, not a canonical home.

#### Presets are opt-in cross-instance mirroring

Router presets exist so an operator can *choose* to share or pull state with other relays. Strfry sync streams are configured in `setup/router-presets.json`. All streams default to disabled. A preset must pass the same checks as a saved stream (plugin in `/usr/local/lib/strfry/plugins`, `ws(s)://` URLs; [docs/CONFIGURATION.md § Checks on router values](docs/CONFIGURATION.md#checks-on-router-values)); one that fails is ignored with a warning. Toggle via `POST /api/strfry/router-toggle` or the UI at `/tapestry/settings/relays`. Changing streams (toggle, save, Restore Defaults) rewrites the router config in place and strfry's router reloads it, reconnecting only the streams whose direction, filter or relays changed. The router is restarted only by the Restart button, or as a fallback when it isn't running, logs no reload within 3 s, or must restart to put the previous streams back after a rejected change (the response then says so) (ADR relay-stream-gaps/0001). A download stream's Limit is how many of each relay's newest matching events it refetches on every connect, so short outages refill themselves; the image's patched strfry router honors it (upstream strfry ignores it and fetches nothing on connect), and a blank or 0 Limit means live only (ADR relay-stream-gaps/0002).

| Preset | Direction | Kinds | Relays | Purpose |
|--------|-----------|-------|--------|---------|
| `dcosl` | both | 9998, 9999, 39998, 39999 | dcosl.brainstorm.world, dcosl.brainstorm.social | Opt-in mirror of list events with other instances' public relays |
| `dcosl2` | down | 9998, 9999, 39998, 39999 | relay.damus.io | Pull list events that appeared on a general-purpose relay |
| `userProfiles` | down | 0 | wot.grapevine.network, profiles.nostr1.com, purplepag.es | Continuous kind 0 profile sync for search |
| `trustedLists` | both | 30392–30395 | nip85.brainstorm.world, nip85.nostr1.com, nip85.grapevine.network | NIP-85 trusted list events |

> **Important:** Enable the `userProfiles` preset to keep the Meilisearch profile index up to date. Without it, only profiles already in strfry will be searchable.

> **Note on `dcosl` / `dcosl2`:** these are *not* required for an instance to host its own tags, concept graph, or UGC. Enable them only if you want this instance to receive list events that originated elsewhere (down), or republish its own to a shared mirror (up).

---

## 15. Development Workflow

### Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/TapestryProtocol/tapestry.git

# 2. Start the server
cd tapestry && git checkout main
cp .env.example .env   # edit OWNER_PUBKEY, NEO4J_PASSWORD, DOMAIN_NAME
docker compose up -d

# 3. Start the React dev server (optional, for UI development)
cd ui && npm install && npx vite --host
# → http://localhost:5173/        (Brainstorm Search at root)
# → http://localhost:5173/tapestry (Tapestry Dashboard)

# 4. Install the external CLI (in a new terminal, from the repo root; Node 20+, see §12)
cd clients/cli && npm ci --omit=dev && npm link
tapestry --help
```

### Two frontends during development

- **`:5173`** — Vite dev server. Always reflects latest source code (hot reload). Use this for development.
- **`:80` (or `:8080`)** — Production build served by Express inside Docker. Requires `cd ui && npm run build` to update after UI changes.

### Dev Mode (bind-mount code)

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

Server code changes are reflected after:
```bash
docker compose exec tapestry supervisorctl restart brainstorm
```

**Important:** With dev bind-mount, the container's `node_modules` volume may be empty on first start. If you get `Bad Request` errors from Express, run:
```bash
docker compose exec tapestry bash -c 'cd /usr/local/lib/node_modules/brainstorm && npm install'
docker compose exec tapestry supervisorctl restart brainstorm
```

### Building for Production

```bash
cd ui && npm run build   # outputs to dist/, served by Express at /
```

### Docker Rebuild (after server-side changes)

```bash
docker compose build tapestry && docker compose up -d tapestry
```

### Production Deployment (with host nginx + SSL)

For production behind a host nginx reverse proxy with Certbot SSL:
```bash
# Docker binds to localhost:8080 (not port 80, which host nginx owns)
sed -i 's/"80:80"/"127.0.0.1:8080:80"/' docker-compose.yml

# Host nginx proxies port 80/443 → 127.0.0.1:8080
# See .github/workflows/deploy-tapestry.yml for CI/CD reference
```

### CI/CD Pipelines

GitHub Actions workflows in `.github/workflows/` deploy long-lived branches to dedicated droplets via SSH. Each workflow follows the same shape — pull, port-remap (`sed 's/"80:80"/"127.0.0.1:8080:80"/' docker-compose.yml`), `docker compose up -d --build`, image prune. Secrets follow the convention `DEPLOY_HOST_<NAME>`, `DEPLOY_USER_<NAME>`, `DEPLOY_SSH_KEY_<NAME>`.

The reference deployment at `tapestry.brainstorm.world` runs three such workflows; specifics are documented in [OPERATIONS.md §1, §3](./OPERATIONS.md).

### Branch Promotion Flow

For all functional changes (and docs-only changes for consistency):

1. Branch off `staging` (e.g., `feat/foo`, `fix/bar`, `chore/baz`)
2. Open PR with base = `staging`
3. Merge → CI auto-deploys to your staging environment
4. Verify
5. Open PR `staging → main`
6. Merge → CI auto-deploys to production
7. Source feature branch is auto-deleted (assuming the repo has "Automatically delete head branches" enabled)

### Branch Protection

Recommended for any long-lived branch (`main`, `staging`, sandbox feature branches): protect against deletion **and** force-pushes. A minimal GitHub Ruleset with "Restrict deletions" + "Block force pushes" suffices.

- **Restrict deletions** prevents the "Automatically delete head branches" repo setting from auto-removing a long-lived branch when it's the *head* of a promotion PR (e.g., `staging → main` would otherwise delete `staging`).
- **Block force pushes** prevents history rewrites that would lose collaborator work and invalidate CI/CD's record of which SHA was deployed.

Short-lived feature branches (`feat/*`, `fix/*`, `chore/*`) are NOT protected and are auto-deleted by GitHub on merge — desired behavior for keeping the branch list tidy.

The specific ruleset configured in the reference deployment is in [OPERATIONS.md §4](./OPERATIONS.md).

### Server Recommendations

For a production instance serving Brainstorm Search to many users:

- **Memory-optimized** droplet (Meilisearch + Neo4j + strfry are all memory-heavy)
- **16GB minimum** — functional but tight
- **32GB recommended** — comfortable for millions of profiles and dozens of WoT users
- **CPU** — not a bottleneck; Meilisearch queries use microseconds of CPU per search
- AMD and Intel perform equivalently for this workload

### Memory Architecture

Neo4j memory is configured **dynamically at container startup** by `entrypoint.sh`. The script detects system RAM, reserves memory for non-Neo4j services, and allocates the rest to Neo4j heap and page cache. G1GC and concurrent transaction limits are also set based on machine size.

For empirical RAM/disk measurements on the reference deployment (32GB droplet, 2.6M profiles, 30M FOLLOWS), see [OPERATIONS.md §5](./OPERATIONS.md).

**Dynamic allocation formula** (in `docker/entrypoint.sh`):

| Machine | Reserved (non-Neo4j) | Neo4j Heap | Page Cache | Tx Memory | GC | Concurrent Txns |
|---|---|---|---|---|---|---|
| 8 GB | 3.5 GB | 1.9 GB | 1.9 GB | 0.9 GB | Default | 100-400 |
| 16 GB | 7.0 GB | 3.8 GB | 3.8 GB | 1.9 GB | G1GC | 200-800 |
| 32 GB | 12.0 GB | 8.3 GB | 8.3 GB | 4.2 GB | G1GC + 16m regions | 800 |

G1GC is enabled when heap ≥ 4GB (reduces GC pause times for large heaps). G1HeapRegionSize is set to 16m when heap ≥ 8GB. ExitOnOutOfMemoryError is always enabled.

**Incremental memory per WoT user** (personalized search):

Each user who loads WoT scores into Meilisearch adds POV-suffixed fields (e.g., `wot_rank_<8char>`, `wot_followers_<8char>`) to their scored profiles. Memory cost per user:

| Parameter | Typical Value |
|---|---|
| Profiles scored per user | 100K-200K |
| Metrics per profile | 2-5 |
| Bytes per numeric field | ~8 (value) + index overhead |
| **Incremental RAM per user** | **~15-25 MB** |
| **Incremental disk per user** | **~100-160 MB** |

At ~20 MB per user, a 32GB server with 12GB reserved for Meilisearch and other services can comfortably support **hundreds of concurrent WoT users** before memory pressure. The bottleneck is Meilisearch's filterable/sortable index structures, not the raw score values.

**Scaling guidance:**
- **< 50 WoT users**: 16 GB server is sufficient
- **50-500 WoT users**: 32 GB server recommended
- **500+ WoT users**: 64 GB or split Meilisearch to a dedicated server

### SSL Setup (one-time)

```bash
apt install -y nginx certbot python3-certbot-nginx

# Create nginx site config proxying to Docker on 127.0.0.1:8080
# (include proxy_set_header, WebSocket upgrade, 100m client_max_body_size)

certbot --nginx -d tapestry.brainstorm.world
# Certbot auto-renews via systemd timer
```

### Firewall (UFW)

Docker port forwarding requires UFW to be enabled on the host, even with permissive rules:

```bash
ufw allow 'Nginx Full'
ufw allow 22/tcp
ufw allow 7474/tcp
ufw allow 7687/tcp
ufw default allow incoming
ufw default allow outgoing
ufw --force enable
```

### Accessing Neo4j Browser (production)

The Neo4j browser at `/browser` on HTTPS sites doesn't work because the browser forces `bolt+s://` connections but Neo4j's Bolt port doesn't have SSL termination. Use an SSH tunnel instead:

```bash
# From your local machine (use non-standard ports if local Docker is also running Neo4j):
ssh -L 17474:localhost:7474 -L 17687:localhost:7687 root@<droplet-ip>

# Then open in browser:
# http://localhost:17474/browser/preview/
# Connect with: bolt://localhost:17687
```

### Editing `settings.json` on a deployed droplet

The `tapestry-data` Docker named volume mounts to `/var/lib/brainstorm/` **inside the container**. On the host, this volume's actual storage is at `/var/lib/docker/volumes/tapestry_tapestry-data/_data/` — **not** at `/var/lib/brainstorm/` on the host. Editing the host path has no effect; the brainstorm process reads from the volume.

Two ways to edit the right file:

```bash
# Option A — inside the container (cleanest)
cd /opt/tapestry
docker compose exec tapestry sh -c 'cat > /var/lib/brainstorm/settings.json' <<'EOF'
{ ... your JSON ... }
EOF

# Option B — write directly to the volume's host mountpoint
MP=$(docker volume inspect tapestry_tapestry-data --format '{{.Mountpoint}}')
nano "$MP/settings.json"
```

No restart needed — `getSettings()` re-reads on every request. (Hit on 2026-04-25 while registering the first NIP-05 identifier; documenting so it doesn't bite again.)

The remembered self-Map choice lives beside it, in `/var/lib/brainstorm/assistant-self-map.json`: `{ "version": 1, "assistants": { "<assistant hex>": { "on": true, "changedAt": <unix seconds> } } }`. It is locally authored state with no event behind it (§30), written only by `POST /api/assistant/self-map`, atomically; a missing file or entry is off, and a file that is not this shape reads as unknown and is never overwritten (assistant-self-map ADR 0002). The same file's optional `lastSigned` holds, per Assistant, the newest version of its kind 10040 that the press has seen or signed, as signed (`{ "lastSigned": { "<assistant hex>": <event> } }`), and read only by the press. A version replaces it only when newer, except that an entry that is not well formed reads as no copy, and a copy that fails the press's check (the assistant's own validly signed kind 10040) is replaced by that press's first copy write, whatever it holds. It lives apart from strfry's volume, so after a strfry wipe or an older restore the press builds on it rather than on nothing (ADR 0002 Amendments 3 and 4).

The Assistant Duties list, `assistantDuties`, can be edited here too: an array of `{ "key": "<kind>" }`, a whole kind of five digits such as `"30383"`, with `"relay": "wss://…"` for a typed relay (no `relay` is this instance's relay). It replaces the shipped six whole; an entry the rule refuses (`src/lib/duty-menu` `readDutyList`) is skipped and logged, never offered. The Settings page's Assistant Duties tab writes the same key (assistant-duties-settings ADR 0001).

### Docker Compatibility Notes

- **No `sudo` in scripts**: Inside Docker, everything runs as root. Scripts that use `sudo` will fail with "command not found" because `sudo` doesn't recognize scripts without execute permissions. Use `bash script.sh` instead of `sudo script.sh`.
- **Neo4j config path**: Requires `NEO4J_CONF="/etc/neo4j"` in supervisord (see Configuration section above).
- **Batch transfer scripts** (`transfer.sh`, `callBatchTransfer.sh`) have been updated to use `bash` instead of `sudo` for Docker compatibility.

### Useful Commands

```bash
# Service status inside container
docker compose exec tapestry supervisorctl status

# Run Cypher
docker compose exec tapestry bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME="$NEO4J_USER"; echo "MATCH (n) RETURN count(n)" | cypher-shell'

# Scan strfry
docker compose exec tapestry strfry scan '{"kinds":[39998]}'

# Count strfry events by kind (can take minutes on large DBs)
curl 'http://localhost:8080/api/strfry/scan/count?filter={"kinds":[0]}'

# Optional one-shot pull of list events from another instance's relay
# (only needed if you want that instance's data and aren't running the dcosl preset)
docker compose exec tapestry strfry sync wss://dcosl.brainstorm.world \
  --filter '{"kinds":[9998,9999,39998,39999]}' --dir down
```

---

## 16. What's Been Built

### Server (tapestry repo, main branch)

- ✅ Docker stack (strfry + Neo4j + Express + nginx + supervisord)
- ✅ NIP-07 authentication (owner/customer/guest roles)
- ✅ Two-layer settings system
- ✅ Full React UI with sidebar navigation, dark theme
- ✅ Concept browser with 8 tabs per concept
- ✅ Simple Lists browser with Neo4j import (3 import modes: header only, expand to concept, expand + import elements)
- ✅ Health Audit page with Create/Fix JSON/Rebuild buttons for all 8 core nodes
- ✅ New Concept form (creates all 8 core nodes automatically)
- ✅ New Element form
- ✅ New Property form
- ✅ JSON Schema viewer/editor per concept
- ✅ Organization (Sets/DAG) view
- ✅ Node detail browser (JSON, concepts, relationships, raw data, Neo4j)
- ✅ User directory with profile fetching
- ✅ Settings page (relays, databases, UUIDs, firmware explorer)
- ✅ Firmware v0.0.1 (24 concepts, 11 relationship types, elements, sets)
- ✅ Firmware install process (two-pass)
- ✅ All normalize/audit API endpoints
- ✅ Server-side signing via the SBA's key
- ✅ Strfry router with presets and toggle
- ✅ Word-wrapper JSON format for all node types
- ✅ Getting Started onboarding checklist on Dashboard
- ✅ Responsive mobile layout with collapsible sidebar
- ✅ Meilisearch profile search (nostr-search-api + nostr-search-meili containers)
- ✅ Search page with search-as-you-type, pagination, profile cards with banners/age/website/Lightning
- ✅ WoT-enhanced search with filters, sort, and score loading from Search Preferences
- ✅ Profile freshness pipeline: live ingestion, scheduled 24h bulk re-ingestion, retry logic
- ✅ `userProfiles` router preset for continuous kind 0 sync from profile-aggregating relays
- ✅ Firmware v1.0.0 with biconditional ENUMERATES schema conditionals
- ✅ NIP-50 relay proxy (nip50-proxy) — exposes Meilisearch + WoT search via standard nostr WebSocket protocol
- ✅ NIP-50 custom extensions: `observer:<pubkey>`, `sort:<metric>:<direction>`, `filter:<metric>:<op>:<value>`
- ✅ NIP-11 relay info advertising NIP-50 support with extension documentation
- ✅ Background WoT pipeline auto-trigger — when a NIP-50 search arrives for an observer whose scores aren't loaded, the proxy automatically runs the full pipeline (find kind 10040 → parse rank tag → negentropy sync Trust Assertions → parse metrics → load scores into Meilisearch)
- ✅ Direct nostr identity lookup — npub, hex pubkey, or nprofile bypasses text search and fetches profile directly from Meilisearch by document ID
- ✅ NIP-05 verified profile lookup — parallel verification pins verified profile at top of results with ✅ badge, deduplicated from normal results
- ✅ Broken avatar fallback — broken image URLs replaced with 👤 placeholder instead of collapsing layout
- ✅ WoT score POV suffix namespacing — scores stored as `wot_<metric>_<8char>` to support multiple simultaneous POVs
- ✅ Personalized search POV toggle — users can switch between House and personal WoT scores; `rankAuthor` persisted in user prefs
- ✅ Strfry lazy-load kind counts — individual on-demand counts replace monolithic 12-scan status endpoint
- ✅ URL path refactor — Brainstorm Search at root `/`, Tapestry dashboard at `/tapestry/`, legacy at `/legacy/`
- ✅ CI/CD deployment workflows — GitHub Actions auto-deploy to Digital Ocean on push
- ✅ Production SSL via host nginx + Certbot
- ✅ Streaming ETL pipeline — strfry → Redis → Neo4j for real-time FOLLOWS/MUTES/REPORTS processing
- ✅ strfry C++ Redis patch (non-blocking rpush after LMDB commit, applied during Docker build)
- ✅ Redis service in Docker stack (~50MB RAM, message queue buffer)
- ✅ Streaming ETL control panel on Relays settings page (status, start/stop, queue depth, log viewer)
- ✅ Swagger API documentation at `/docs`
- ✅ Customer GrapeRank warm start — initialize scorecards from prior Neo4j scores instead of `[0,0,0,0]`; converges in 1–3 iterations vs ~12–31 cold (~4× speedup, 20 min → 5 min observed)
- ✅ Warm Start UI toggle in task-explorer.html — exposed on `calculateCustomerGrapeRank`, `updateAllScoresForSingleCustomer`, `processCustomer`, `processAllActiveCustomers`, and `processAllTasks`
- ✅ Owner-seeded warm start for first-time customers — if the owner is within 3 directed FOLLOWS hops downstream of the customer, seed from the owner's `NostrUser` scorecards; otherwise cold start
- ✅ GrapeRank observability — per-phase timing in structured events, `iteration_complete` event with convergence metrics (iterations, max_diff, warm_start_source), persistent per-customer `graperank_history.jsonl`
- ✅ NIP-05 server endpoint at `/.well-known/nostr.json` — settings-backed registry under `nip05.names` and `nip05.relays`. Public read with CORS open + 5-minute soft cache. Owner-only writes via `PUT /api/settings` validated for name regex (`/^[a-z0-9._-]+$/`), 64-char hex pubkeys, and `wss://`/`ws://` relay URLs. First identifier in production: `brainstorm@brainstorm.world` (2026-04-25).
- ✅ Cosmetic refresh (2026-04-25) — Verification rename ("WoT Rank" → "Verification Score", "Followers" → "Verified Followers"); `/personalization` split into `/personalization` (POV philosophy) + new `/how-search-works` (Meilisearch + GrapeRank mechanics); new `/about` page; unified header (no back button, no wordmark) on all non-landing pages; experimental corner-anchored landing layout (About top-left, Developers / How search works / Settings spread across the footer corners + middle); MyPovLabel — the user's profile pic + name show in "Searching as:" when "My WoT" is the active POV.
- ✅ Meilisearch sort cascade fix (2026-04-25) — removed the forced `wot_followers:desc` fallback that was preventing the user-side "None (text relevance only)" option from taking effect. Three-layer cascade now resolves cleanly: user prefs → house prefs → text relevance. Default behavior for unconfigured installs becomes text relevance instead of followers-desc; owner can still establish a house-wide default via Search Preferences. See §14 "Search-preferences cascade".
- ✅ Owner/admin auth gate on `PUT /api/grapevine/preferences` (2026-04-25) — the dashboard's House Search Defaults page (`/tapestry/grapevine/search-preferences`) now requires owner/admin role for saves. Previously the endpoint was publicly writable; anyone could rewrite site-wide defaults. Page heading updated to "House Search Defaults"; non-owners see a view-only banner and disabled save button. GET stays public so anonymous visitors and the inline picker can read the resolved house defaults.
- ✅ Following count on `/user/:pubkey` (2026-05-03) — Twitter/Damus-style `X Following` row beneath the profile header on the public profile page. Initial implementation read from `/api/get-user-data`'s `followingCount`; replaced with the new lightweight `/api/get-user-counts` endpoint (below) for ~50× speedup over the multi-traversal handler. The Verified Followers card stays in the Reputation section as the single source of truth for that number.
- ✅ `GET /api/get-user-counts` endpoint (2026-05-03) — lightweight follow-count read backed by a strfry `kind 3` lookup + `p`-tag count. Sub-second response vs. the multi-second `/api/get-user-data` it replaced for the simple count case. The kind 3 event is the source of truth (no batch-recomputation lag) and works even before the Neo4j graph is crawled for a new user.
- ✅ Dynamic `OWNER_PUBKEY` and relay lists in the UI (2026-05-04) — replaced the hardcoded literal in `ui/src/config/pubkeys.js` (which was actually the wrong pubkey for production owner identification — Nous, not Dave) with `ConfigContext` reads from new `GET /api/owner/pubkey` and `GET /api/relays` endpoints. 9 OWNER_PUBKEY consumers and 4 hardcoded-relay consumers migrated. Real bug fix for any non-NosFabrica deployment plus a real fix on production.
- ✅ Dead-settings cleanup + System tab removal (2026-05-04) — removed the unused `trustScoreCutoff` and `neo4jCypherQueryUrl` keys from `defaults.json`, deleted the orphaned `src/concept-graph/deprecated-parameters/defaults.json`, deleted `ui/src/pages/settings/SystemSettings.jsx` and the `🖥️ System` tab from the Settings page (only existed to edit those dead keys). Settings page now has 5 tabs: `📡 Relays · 🗄️ Databases · 🔑 Concept UUIDs · 🔧 Firmware · 🔍 Auditing Tools`.
- ✅ Catch-all routes for unmatched URLs (2026-05-04) — direct navigation to any unmatched URL (`/foo`, `/tapestry/foo`, `/tapestry/settings/system`) now renders a friendly `NotFound` page with a link home, instead of React Router's default `Unexpected Application Error! 404 Not Found` developer-mode UI. Added at three nesting levels in `App.jsx`. The `/tapestry/settings/*` catch-all redirects to `/relays` (the default tab).
- ✅ Threshold consolidation at 0.05 (2026-05-04) — verified-follower/muter/reporter cutoffs in the legacy listings (previously hardcoded `0.05`) and the owner-side `calculateVerified*Counts.sh` (previously hardcoded `0.1`) now both read `VERIFIED_{FOLLOWERS,MUTERS,REPORTERS}_INFLUENCE_CUTOFF` from `/etc/graperank.conf` with `0.05` as the unified default. See [docs/PREFERENCES_AUDIT.md §6.2](./docs/PREFERENCES_AUDIT.md). Customer-side already had configurable cutoffs (defaulting to `0.01`); customer plane unchanged.
- ✅ Persistent sessions across deploys (2026-05-04) — sessions are now Redis-backed (`connect-redis` over the existing `ioredis` client + the `tapestry-redis` Docker container) AND `SESSION_SECRET` persists across container rebuilds via a file on the `tapestry-data` volume. Both halves are necessary: Redis alone leaves the secret rotating on every deploy and invalidates cookies; persistent secret alone leaves sessions in MemoryStore wiped by container rebuild. Together: signed-in users (and the autonomous-verification Chrome session) survive every deploy. See [OPERATIONS.md §8.5/§8.6](./OPERATIONS.md).
- ✅ `/cycle-*` slash commands and `docs/SMOKE_TEST.md` (2026-05-04) — four user-invocable skills at `.claude/skills/cycle-{local,staging,prod,full}/SKILL.md` encoding the deploy patterns: build → docker cp → `:8080`, push → PR → staging, promotion → main, and the chained version with halt-on-failure and explicit prod-merge gate. Companion `docs/SMOKE_TEST.md` is the canonical five-tier smoke-test definition (pipeline readiness, sanity reachability, PR-specific, Chrome visual, regression sweep). The `.gitignore` was switched from `.claude/` to `.claude/*` + `!.claude/skills/` so per-user state stays ignored but project skills ship with the repo.
- ✅ `CLAUDE.md` root pointer (2026-05-03) — short index file at the repo root pointing AI coding tools at BIBLE.md and OPERATIONS.md as the two canonical onboarding docs.
- ✅ Preferences audit (`docs/PREFERENCES_AUDIT.md`, 2026-05-03) — comprehensive inventory of every preference-shaped value across the codebase (5 storage planes, 5 fragmentation patterns) with a sequenced cleanup plan. §6.1 quick wins all shipped (this batch). §6.2 partially closed (verified-cutoffs unified at 0.05). §6.3 (owner ↔ customer parallel planes) is the open architectural question.
- ✅ Verified-followers count + followers table on `/user/:pubkey` (2026-06-06, staging) — the profile counter row now shows a **Verified Followers** count beside Following (#33; reads the PoV-resolved Meili `wot_verifiedFollowerCount`/`followers`, House PoV default + `?pov=`), and that count links to a new **`/user/:pubkey/followers`** table (#34) — the inbound mirror of the follows list (#29), backed by `GET /api/get-grapevine-followers` (owner-POV; inbound `(follower)-[:FOLLOWS]->(observee)` filtered to verified `influence > VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF`; whole-set + client 50/page; per-query 504 deadline). ADRs `engineering-team/decisions/profile/0029` + `0030`. On staging; later promoted to prod. Known limit: the inbound traversal for the very largest accounts (~23k+ verified) can hit the 15s deadline → intermittent graceful 504 (optimization deferred — see `docs/PROFILE_FOLLOWERS_HANDOFF_2026-06-06.md`).
- ✅ Verified-reporters count + reporters list on `/user/:pubkey` (2026-06-07, staging) — the profile counter row shows a **Verified Reporters** count beside Verified Followers (the NIP-56 report mirror of the followers count; verified-reporters #1), linking to a new **`/user/:pubkey/reporters`** table (#3) backed by `GET /api/get-grapevine-reporters` (#2; `(reporter)-[:REPORTS]->(observee)` filtered to verified, Owner PoV). ADRs `engineering-team/decisions/verified-reporters/0001`–`0003`.
- ✅ Profile verified counts moved to **Owner PoV** + verification explainer + dynamic reporter alarm (2026-06-08, staging) — the profile **Verified Followers / Verified Reporters** counts now read from Neo4j (Owner PoV) so the badge agrees with its list table, dropping the broken raw-follower Meili fallback (#35, ADR `profile/0031`); a shared **"What does verification mean?"** popover (profile + `/reporters`) shows the configured cutoff ×100 + owner name/avatar, and the Verified Reporters badge shows a red 🚩 alarm only past a popularity-adjusted threshold (`vr ≥ 3 + floor(vf/750)`) (#36, ADR `profile/0032`). The point-of-view model these counts use is the three-PoV standard ratified in **§27** (ADR `pov-resolution/0033`). On staging; later promoted to prod.
- ✅ Report Type + Reported columns on `/user/:pubkey/reporters` (2026-06-15, prod) — the reporters table now surfaces each NIP-56 report's `report_type` (humanized label) and `timestamp`, read from the `REPORTS` edge (`GET /api/get-grapevine-reporters` extended to return `rel.report_type` + `rel.timestamp` per edge). Default columns → **Picture / Report Type / Rank**; the **Reported** column shows relative "Xd, Yh ago" text but sorts by the **raw unix integer** (new opt-in `sortValue(row)` accessor on the shared `DataTable`, missing values sorted last in both directions — the existing string/`localeCompare` path is unchanged for all other consumers); a **"N reporters, M reports"** summary distinguishes distinct reporters from reports. Report-centric — one row per `REPORTS` edge, no client-side de-duplication (so duplicate-edge bugs stay visible). verified-reporters #4, ADR `verified-reporters/0004`.
- ✅ Live Feed at `/feed` (2026-06-15, prod) — a public, login-free, read-only feed of the most recent (≤50) kind-1 notes from the accounts the **source identity** follows (the logged-in user, else the House PoV identity), newest first. Follow list (kind-3) read from local strfry; followed authors' notes from the configured general-purpose relays; author name/avatar from local kind-0/Meilisearch. Additive and read-only — adds `GET /api/feed` (the read path) + the `/feed` page; no writes/publishes, no firmware/ranking/search changes. Intended as the host surface for a later tagging book. Direction-mode book; ADRs `live-feed/0001` (read path) + `0002` (page).
- ✅ Live Feed enhancements + shared note module (2026-06-18, staging) — a batch of additive `/feed` improvements, all behind the read path's existing contract: (1) author name/avatar link to `/user/<pubkey>`; (2) a per-note `⋯` actions menu (copy note link / nevent / event id; tag-event stub) + a placeholder `/event` page (`?id=`/`?nevent=`/`?naddr=`); (3) relative "time ago" timestamps (two y/d/h/m units, "just now" sub-minute, exact time on hover) reusing a parameterized `formatTimeAgo`; (4) NIP-21 `nostr:` entity linkification in note text (`npub/nprofile`→`/user`, `note/nevent/naddr`→`/event`; `nsec` never linkified); (5) mention **display-name** resolution (`@alice`, not `@npub1…`) resolved server-side in the read path from local kind-0. Then a **behavior-preserving refactor** extracted the shared seams so the two planned new note surfaces and future per-note features land once: client `NoteCard` + server `enrichNotes` (`src/api/_shared/noteEnrichment.js`) — see §13 "Shared note rendering". Staging only; prod promotion not yet done.
- ✅ Follows-hops **HOPS** stat on `/user/:pubkey` (2026-06-17, staging) — the profile counter row shows a **HOPS** value between Verified Followers and Verified Reporters: the **live, directed** FOLLOWS shortest-path distance from the source (logged-in viewer, else the **Owner** — not the House PoV) to the viewed profile. Computed on demand via `shortestPath((src)-[:FOLLOWS*..20]->(tgt))` through the pooled Bolt driver (~2.5s timeout, pubkeys bound) — **no** precomputed value, deliberately not reconciled with the owner-rooted `hops` property (§ Graph Algorithms). Loads async (own hook); renders **∞** for no-path-within-cap, **0** for self-view, and a non-misleading "—" on lookup error/timeout (never a false ∞). New public `GET /api/get-follows-hops`. profile #38, ADR `profile/0034`. On staging; **prod promotion held** (co-promotes with the tags bundle). Note: a second "Hops" figure also exists in the Reputation grid (precomputed, owner-rooted) — PoV reconciliation deferred (`OPEN.md` #7).
- ✅ Follows-hops **path page** + HOPS link activation (2026-06-17, staging) — the HOPS stat becomes a link to a new **`/user/:pubkey/follows-hops`** page showing one shortest follow-path as a vertical chain of profile cards (picture, name, Owner-PoV rank = `round(influence×100)`), ordered source→target, with a **re-roll** button that swaps in a random one of the equally-short paths (shown only when >1 exists). Backed by new public `GET /api/get-follows-hops-paths` (`allShortestPaths`, cap 20, `LIMIT 25`, returning up to 25 ordered `[{pubkey,influence}]` paths + a `truncated` flag); the client re-rolls client-side over the returned set. profile #39, ADR `profile/0035`. On staging; held with #38.
- ✅ Note surfaces — profile "Content" section + per-user `/user/:pubkey/notes` (2026-06-19, staging) — two read-only surfaces showing a *viewed user's own* kind-1 notes (no follow list, no PoV), reusing the shared `NoteCard` + `enrichNotes` seam (§13): a **"Content"** section at the bottom of `/user/:pubkey` showing the single most-recent note (empty state when none located) + a link, and a **`/user/:pubkey/notes`** page showing the 50 most-recent. New by-author read path **`GET /api/user/:pubkey/notes?limit=`** (`src/api/notes/userNotesReadPath.js`; `status` OK/EMPTY/INVALID; notes from the general-purpose relays, enriched from local kind-0). Additive; no firmware/ranking/search change. epic `note-surfaces`, ADRs `note-surfaces/0001` (read path) + `0002` (surfaces). Staging only; prod promotion not yet done.
- ✅ Event page — working `/event` single-event view (2026-06-19, staging) — replaces the placeholder. Resolves **kind-1** from six identifier formats (**nevent, id, naddr, pubkey, npub, nprofile**; precedence in that order), with a search-field fallback when no valid param. `nevent`/`id` → fetch the event (non-kind-1 → "kind N not yet supported"; fails verification → "does not validate"; valid → render like `/feed`); `pubkey`/`npub`/`nprofile` → the author's most-recent kind-1; `naddr` → "kind N not yet supported" from the coordinate (no fetch). New **`GET /api/event`** (`src/api/event/eventReadPath.js`): relay **union** = embedded hints + the author's NIP-65 (kind-10002) **outbox** write relays + well-known set/fallback; on-fetch `verifyEvent` (via a no-verify pool so the distinct does-not-validate outcome is reachable) + kind-gate; reuses `enrichNotes`. Introduced `src/api/_shared/relaySource.js` (extracted relay-sourcing; feed/user-notes re-point deferred — `follow-ups.md`). Additive; no firmware change. epic `event-page`, ADRs `event-page/0001` (read path) + `0002` (page UI). Staging only; prod promotion not yet done.
- ✅ Tapestries — browse & explore (2026-07-24, prod) — a public, read-only surface for **Tapestries** (curated collections of concepts; a Tapestry is a subset of Graph — "a graph of concept graphs"). A "🧵 Tapestries" nav group under Nostr Users → **View Tapestries** (directory of every element of the `tapestry` concept) + **Create New Tapestry** (inert placeholder; create/edit authoring deferred). Each row opens a per-tapestry **Exploration page** (`/tapestry/tapestries/:uuid`) modeled on the Firmware Explorer's read-only views — concept sidebar + vis-network integration graph + enumerations/elements/subsets tables + JSON viewer — rendered **as-authored** from the element's own `graph` block plus one-level-resolved `imports` (see §6 "Graph-embedding convention"). Reads tapestry elements from **strfry** via the existing `GET /api/strfry/scan` (not Neo4j — a reconcile drops tapestry elements; `OPEN.md` #88); additive, **no new backend/endpoints, no new deps** (vis-network already bundled); route by uuid (a-tag coordinate). epic `tapestries` (stories #1–#2), ADRs `tapestries/0001` (strfry read) + `0002` (as-authored render). Shipped staging (#438) + prod (#440).
- ✅ Brain-first tapestry authoring (2026-08-05, staging) — tapestry authoring writes the brain, per §30: a scoped post-import hook in `POST /api/strfry/publish` imports the instance's **own** tapestry letters (kind-39999, z-tagged to this instance's `tapestry` concept, authored by the SBA or owner — both runtime-resolved) into Neo4j in the same request — event node + tags, `ListItem` label, `HAS_ELEMENT` placement under the tapestry Superset, `tapestryKey` (assigned once, §29), and the derived LMDB doc (cache invalidated pre-derive so republishes re-derive from the brain's fresh json). Response gains an additive `brainWrite` field; a hook failure is reported alongside publish success, never conflated (the letter cannot be unsent). Create drafts now author **`word`** alongside `tapestry`+`graph` (§6); republish builders pass it through and never retrofit legacy letters. Third-party client-signed publishing stays permissionless with **no** brain import (stage-2 ingest's lane, OPEN.md #136). Ends the split-brain where View Tapestries (strfry) listed tapestries the concept's Elements view (Neo4j) said didn't exist. epic `tapestries` story #7, ADR `tapestries/0007`. Staging via PR #489; prod held with the #131 batch.
- ✅ The Self and Its Keys — BIBLE §31 (2026-08-05, staging) — ratifies the instance-identity doctrine (worksheet W15, graduated): the instance is its own person and the **SBA pubkey is its key**; the Owner is a distinct, maximally-trusted **correspondent** whose letters enter the brain only by explicit absorption (re-mint or SBA-authored pointer, chosen per feature); every first-person query answers `authors:[SBA]`. External readers resolving a *human's* headers keep assistant-designation's personal-wins rule byte-unchanged (ratified as a custody-asymmetry security posture); the tapestries-#7 owner lane is ruled an eager near-term absorption, with stage-2 ingest (OPEN.md #136) inheriting the general provenance lane — no permanent "counts as me" carve-out. Docs-only: no code, no wire format, no firmware change. epic `self-ontology` story #2, ADR `self-ontology/0002`. F0 of the `shared-concepts-adoption` book.
- ✅ The tagging gap-filling pass (2026-09-27) — the first writer of `TAGS` (§6): task `reconcileTaggingEdges` reads the graph, then this instance's relay in one strict `strfry scan` (taggings and tag elements, by their four `z` stamps), and brings each tagging address into agreement with the relay's current version — creating, updating, moving to a new person or removing its one relationship — in write transactions of at most 250 addresses: each update, move and removal is locked, re-read and verified inside its batch's transaction (a mismatch is a lost race, left to the next pass), and a create proceeds only while no relationship holds the address, adding a missing NostrUser by a bare keyed `MERGE`. Its first run is the backfill. It refuses to start without both stamp identities (lowercase 64-hex), and adds, changes or removes no relationship or person when a read its plan is made from (the graph snapshot or the relay scan) fails or comes back incomplete (on a confirmed run the confirmation it claimed is spent, owner decision 7); a batch's verify re-read that fails ends the run failed, with the batches already committed standing, each tagging at one version. It holds removals over its limit (more than 50 and more than a tenth) for an owner-only confirmation, never removes a person or a `TAGS` relationship whose `address` is not a tagging address, and leaves a report on the data volume (`GET /api/tagging-edges/status`). The uniqueness rule `tags_address` is created at control-panel start; both constraints checks know it. On demand or on a schedule (a disabled daily entry on fresh installs); `neo4j-heavy`. epic `tagging-edges` story #2, ADR `tagging-edges/0002`.
- ✅ The tagging real-time path (2026-09-29) — the second writer of `TAGS` (§6): supervisord program `tagging-edges-realtime`, a bash wrapper that idles while the owner's switch is off (the shipped state on every instance) and, while it is on, runs one Node process holding a live subscription to the relay inside the container (`limit:0` and no `since`, so every writer's stores arrive, back-dated history included). A delivered event is a prompt, never state: each address it touches is read graph-first, then relay-strict, decided by the pass's `decideAddress` and written through the pass's port (`graph.js`) in transactions of at most 25 rows. A kind-5 counts only from the tagging's author and only as a prompt to look, and by id only while it names the latest version the path has seen at the address; a removal also needs that revoke (or, for a refused version, a version stored at the address) and a later successful relay read, so a wipe, an operator's delete or an expiry waits for the next pass. After downtime it catches up by itself with an address-keyed id diff (strfry has no arrival cursor, and `since` compares `created_at`), and no start creates a relationship for a version the relay held before its first start (the backfill's). It takes no pass lock and no `neo4j-heavy` lease, and re-looks after a pass that overlapped its reads. Owner-only switch `POST /api/tagging-edges/realtime/switch` (owner or admin since story 5, below); public status `GET /api/tagging-edges/realtime/status`, fixed text only. epic `tagging-edges` story #3, ADR `tagging-edges/0003`.
- ✅ The tagging pipeline panel (2026-09-30) — Settings › Relays › **Tagging pipeline**, the sub-tab directly after ⚡ Streaming ETL, for the owner and admins: a read-only view of the `TAGS` pipeline (§6). It shows the gap-filling pass (running judged by its process, never by the stored outcome; the latest pass and up to nine before it; the held list, paged, with the owner confirmation's state; the backstop, the enabled `reconcileTaggingEdges` Scheduled Tasks entries), the real-time path (on, and running judged by its process; its state, warnings, counts and gauges, last catch-up and problems), and the drift between relay and graph: relay taggings minus `TAGS` relationships, the part the newest finished pass explains (its refused taggings, minus the removals it held, minus the relationships it left in place), and the rest shown as unexplained. Every code is shown with a sentence explaining it, or as itself with "not recognised"; a count that fails reads "unknown", never 0. It re-reads the pass and path status every 5 s, counts drift only when it opens and on Recount (`GET /api/tagging-edges/drift-counts`, owner or admin, §11), and sends only GETs. Its logic is plain ESM under `ui/src/utils/taggingPipeline*.js`. The real-time path's switch is story 5's (below), the pass's run and stop story 6's (below), and its confirm story 7's (below). epic `tagging-edges` story #4, ADR `tagging-edges/0004`.
- ✅ The real-time path's switch, on the tagging pipeline panel (2026-10-01) — the panel's real-time path section gains **Turn off** and **Turn on** for the owner or an admin, enforced by the server: `POST /api/tagging-edges/realtime/switch` moves to `requireOwnerOrAdmin`, with one shared re-check, `ownerOrAdmin`, that the drift route also uses, and the last change wins. Turning off asks first, in an inline prompt that says what keeps the graph in step meanwhile (the backstop schedule, as the panel's schedule section describes it) or, before the path's first start has completed, that what it gathered is dropped and the next start is a first start again; turning on asks nothing, with a warning while the pass's report holds no finished pass. A request with no answer in 15 s reads "outcome unknown". The public status gains one field, `inStartWindow`, a verdict on the server's clock that holds the panel at "starting" for up to 60 s from the last off-to-on time (`onSince`, which an on while on no longer moves), so a normal start is never shown as a failure. Each change records who (owner or admin, and an 8-character key) and when: `switch.json` version 2 holds the latest change, written with the state itself, and `switch-history.json` the last 10, best effort; the panel shows the latest change and the history, read from a gated `GET /api/tagging-edges/realtime/switch` that only a signed-in owner or admin may read. An off that cannot be recorded still takes effect, and its answer says so. The engine and the wrapper are unchanged, and a switch change starts, stops or queues no pass. epic `tagging-edges` story #5, ADR `tagging-edges/0005`.
- ✅ Running and stopping the pass, on the tagging pipeline panel (2026-10-28) — the panel's pass section gains **Run a pass now** and **Stop** for the owner or an admin, enforced by the server (`POST /api/tagging-edges/pass/run` and `/pass/stop`: the route table, then `ownerOrAdmin`, cross-site refused). Every start and stop is one step of one serialised controller in the control-panel process (`src/pipeline/tagging-edges/control/`), shared by the routes, the confirm route and the task queue's worker. Each start is its own job, `reconcileTaggingEdges-<12 hex>`, so no start shares a job with another (the confirm route's join of an ending job, ledger `2026-09-28-confirm-route-joins-finishing-job`, goes with it), and Run is refused plainly (409 `pass-busy`) while a pass is waiting, a scheduled run whose time has come included, or running. An opt-in job gate in the worker (`src/manage/taskQueue/queue/jobGates.js`, this task only) and a `shouldAbandon` hook in the `neo4j-heavy` semaphore let Stop take a waiting pass out of line, so it writes nothing and leaves no report; a running pass gets one SIGTERM at its own pid and stops at its next safe point with the new outcome `stopped` (`reasonCode: 'requested'`, exit 0), what it wrote standing. Stop asks first, in a prompt that says what happens to each busy pass and warns when a running pass has taken up, or may have taken up, the owner's confirmation; a prompt that is out of date is refused. A request with no answer in 15 s reads "outcome unknown". The public status gains `control` (what is busy, since when, behind what, whether a stop was asked for, and a pass that gave up waiting; no who), and each report `job`. Who started or stopped each pass (owner or admin and an 8-character key, the schedule, the owner's confirmation, a local call, or another way) and when is a private record, `control/record.json`; the panel shows it per pass with the last 10 actions, read from a gated `GET /api/tagging-edges/pass/record`. A Stop that cannot be recorded still takes effect; a Run that cannot be recorded is refused. For this pass `POST /api/run-task` answers as Run does, with a `message` for the Task Explorer, refuses a request from another site, and refuses this pass with the task queue off, with no legacy spawn. Confirming held removals from the panel came with story 7 (below). epic `tagging-edges` story #6, ADR `tagging-edges/0006`.
- ✅ Confirming held removals, on the tagging pipeline panel (2026-11-07) — the held section gains **Confirm held removals** for the owner, after a prompt that says how many removals of which pass it confirms, when they happen (a pass lined up now, a pass already waiting, or that the panel cannot tell), that it covers the held list once and lapses after 24 h, that a removal cannot be undone from the panel, and when it replaces an earlier confirmation no pass will carry out; admins see it disabled, with the reason beside it. It is offered only once the held list is read, while no pass runs and no confirmation of that list is pending. The confirm route runs as one controller step: it refuses a second confirmation of a pending held list, records the confirmation (the owner, an 8-character key, when) before anything else and refuses one it cannot record, and says what happened (`outcome`), never what the prompt expected. The pass that took a confirmation up names it and when it was made; the public status's pending confirmation carries no who. Every viewer sees a warning in the backstop section when the pass is overdue (an enabled entry runs it and the latest pass began longer ago than the most frequent entry's interval, or a calendar rule's longest gap, plus one hour), judged on the server, or that the panel cannot tell. Each of the panel's prompts (Turn off, Stop and Confirm) returns keyboard focus to its opener after Cancel, and otherwise to the line that says what happened or the section's heading. The console snippet stays as the way without the panel. A graph-only evidence fixture, `scripts/tagging-edges-held-fixture.js`, makes a held list of relationships created only for a test. epic `tagging-edges` story #7, ADR `tagging-edges/0007`.

### CLI and MCP clients (this repo)

- ✅ External `tapestry` CLI ([`clients/cli`](./clients/cli/README.md)) — thin client driven by `GET /api/tapestry/operations`, with signed-challenge auth, named profiles (`--profile` / `TAPESTRY_PROFILE`), file/stdin inputs (`--<input>-file`), cursor paging (`--all-pages`), and agent skill ([`clients/cli/skill/SKILL.md`](./clients/cli/skill/SKILL.md))
- ✅ Internal `tapestry` CLI (`bin/tapestry.js`) — in-container command calling the same operations module in-process without sign-in
- ✅ MCP server ([`clients/mcp`](./clients/mcp/README.md), `tapestry-mcp`) — stdio MCP client reusing `clients/cli`'s library
- *(Retired)* Standalone `nous-clawds4/tapestry-cli` repo (March 2026) — replaced by `clients/cli` above

---

## 17. What's In Progress

- **JSON validation** — audit validates core node JSON against firmware schemas; element validation against concept schemas exists but needs polish
- **Meilisearch scalability** — at 2M+ profiles on a 2-vCPU machine, indexing can saturate CPU; may need tuning for production
- **NIP-50 adoption** — relay proxy is live; working to get nostr client developers to integrate WoT-powered search results
- **GrapeRank performance optimization** — first wave (warm start) shipped; the ~55% of remaining runtime spent in the ratings-interpretation phase is the next optimization target
- **Relay Discovery** — Trust-weighted relay endorsement and tagging feature. Currently being developed on its own long-lived branch in the reference deployment. (See [OPERATIONS.md §2](./OPERATIONS.md) for the specific branch and history in this fork.)
- **Magic Carpet bounty system** — Experimental nostr-bounty feature: list curators offer Lightning sats to trusted contributors who add items to curated lists. SQLite-backed bounties + NIP-57 zap flow. Sandbox-only — not yet intended for production.
- **Meilisearch upgrade** — Currently pinned at v1.12.8 in `docker-compose.yml`. v1.12.x panics on certain queries (e.g. `q=primal`) due to an internal interner u16 overflow in milli. Workaround in place: `nostr-search/src/search.js` catches the panic and returns a friendly notice in place of a 500. Real fix is to upgrade to a version that resolves this; verify index compatibility, plan a reindex, and remove the workaround.
- **Per-user search-prefs UI** — The Meilisearch proxy resolves search sort/filter through a three-layer cascade (user → house → text relevance — see §14 "Search-preferences cascade"), but there is currently no UI letting a signed-in user override the house defaults. The third tier of the cascade exists in the code but is unreachable from the frontend. `PUT /api/user-prefs` is wired server-side; only the client-side UI is missing. Open design questions: where the picker lives (UserMenu inline picker? new page? section on the existing dashboard Search Preferences page?), and how to render the "Use House Default" / "None" / specific-metric three-state.
- **Unit tests for the meili-proxy cascade resolver** — The sort/filter cascade in `src/api/search/profiles/meili/index.js` is currently inline in the route handler with no isolated tests. Worth extracting a small `resolveSortParam(userPrefs, housePrefs, povSuffix)` helper and asserting the three states (user override / house default / text relevance) to lock in the regression that surfaced when "None (text relevance only)" was being silently overridden.

---

## 18. What's Yet To Be Built

### Near-Term

- [ ] **Element JSON validation against concept schemas** — full validation pipeline in the audit
- [ ] **Pruning UI** — standalone pruning buttons exist on Health Audit; consider auto-prune after firmware install
- [ ] **Loose consensus demonstration** — show how two users' WoTs converge on shared definitions
- [ ] **IMPORT/SUPERCEDES UI** — buttons to import or supercede another user's concept
- [ ] **Continuous normalization monitoring** — run checks on heartbeat/cron, alert on violations
- [ ] **Multi-user support** — different views based on trust scores
- [ ] **Client-side signing flow** — server returns unsigned event templates, client signs via NIP-07, posts back
- [ ] **Search for concepts/elements/properties** — extend Meilisearch to index concept graph data, not just profiles
- [ ] **Tier 2 warm-start heuristics** — nearest-customer seeding when the owner is not reachable; community-detection-based seed selection

### Medium-Term

- [ ] **Firmware Layer 2** — firmware defines structure too, code becomes generic interpreter
- [ ] **NIP-85 trusted assertions** — publish curated lists as NIP-85 events
- [ ] **Cross-instance federation** — multiple Tapestry instances syncing and discovering each other's concept graphs
- [ ] **SALUD protocol integration** — health data structured via tapestry concepts
- [ ] **GrapeRank integration** — full PageRank-style trust scoring applied to concept curation
- [ ] **GrapeRank Scoring Systems registry** — formalize multiple GR scoring systems (baseline influence, GR Community membership, future variants) as first-class addressable resources, so curators can reference a system by stable identifier (e.g. via a `weighting_model` field)

### Long-Term

- [ ] **Tapestry of Tapestries** — instances importing concepts from each other, WoT-weighted
- [ ] **Mobile client** — lightweight concept browser for nostr mobile apps

---

## 19. Key Design Decisions

1. **Kind unification** — Any event kind can be a concept. What matters is graph position, not event kind.
2. **Implicit relationships by default** — Only editorial relationships are explicit nostr events. This avoids infinite regress.
3. **Word-wrapper JSON** — Every Word's JSON is namespaced by its type roles, allowing multi-concept membership.
4. **Firmware over config** — Meta-concept definitions live in versionable JSON files, not hardcoded in the database.
5. **Deterministic d-tags** — Firmware concept UUIDs are computed from pubkey + slug, not random.
6. **Server-side signing** — The SBA's key signs automatically. Client signing is optional (not yet implemented).
7. **Targeted import over full resync** — Individual events are imported to Neo4j surgically, not via full database rebuild.
8. **Two-layer settings** — Shipped defaults + user overrides, deep-merged at runtime.
9. **The Class Thread Anomaly** — One self-referential concept (concept-header) is structurally necessary and by design.

---

## 20. People

| Person | Role | Nostr npub |
|--------|------|------------|
| **Dave Strayhorn** (wds4/straycat) | Creator of Brainstorm, DCoSL, GrapeRank. NosFabrica co-founder. | `npub1u5njm6g5h5cpw4wy8xugu62e5s7f6fnysv0sj0z3a8rengt2zqhsxrldq3` |
| **Avi Burra** | NosFabrica co-founder. Healthcare veteran, PlebChain Radio host. | — |
| **Jon Gordon** | NosFabrica co-founder. | — |
| **Vitor (Pamplona?)** | NosFabrica co-founder. NIP-82 medical data. | — |
| **Vinney** | Active DList contributor (Real Paid Gigs, Food Experts). | — |
| **Matthias DeBernardini** | Platform Engineer at AnchorWatch. WoT tooling. | `npub137wy27rlz7djjjtq3l724ea88dd86y4y45cft9xz5gp8xcq6uu8s53ked7` |

---

## 21. Glossary

| Term | Definition |
|------|-----------|
| **a-tag** | Stable address for replaceable events: `<kind>:<pubkey>:<d-tag>`. Same as UUID in Neo4j. |
| **Class Thread** | The path Concept → Superset → (Supersets) → Elements. Defines how a concept is structured. |
| **Class Thread Anomaly** | The one concept (concept-header) that is an element of its own superset. A structural necessity, not a bug. |
| **Core Nodes** | The 8 nodes a concept whose elements are Words should have: header, superset, schema, primary property, properties set, 3 graphs (§29). |
| **d-tag** | The `d` tag on a replaceable event. Combined with kind and pubkey, forms the a-tag. |
| **DCoSL** | Decentralized Curation of Simple Lists — the precursor protocol to tapestry. |
| **DList** | Decentralized List — a nostr event (kind 9998/39998 header + 9999/39999 items). |
| **ENUMERATES** | A relationship where a concept's elements define the allowed values for a property. Horizontal integration. |
| **Expanded** | A node's working state: for a field that is a Neo4j property, the property is the copy that counts. Ratified, not built (§29). |
| **Firmware** | The versioned set of JSON definitions for the protocol's own meta-concepts. Read by the server at runtime. |
| **graphContext** | Top-level sibling of `word` in tapestryJSON. Contains local, dynamic, non-portable metadata (identifiers, concept membership, schema validation). Firmware's `word` schema governs it, as part of every Word's tapestryJson, and only the derive step builds it (ADR graph-operations-first-slice/0020a). Stripped before sharing via nostr events. |
| **GrapeRank** | "PageRank for people" — iterative, personalized-per-observer trust scoring. Weighted average of raters' influence × rating × rating confidence, with an attenuation factor on non-observer raters. Converges to a fixed point determined purely by the observer pubkey and the rating graph. |
| **Grapevine** | The Web of Trust system that determines which curations achieve community consensus. |
| **IMPORT** | Editorial relationship: "I agree with your concept and want to benefit from your curated elements." |
| **INHERITS_FROM** | Canonical child→parent definitional-inheritance edge from **inherit-typed** `b` tags only (`["b",…,"inherit"]` — explicit; an absent type reads as `"pointer"` and derives no INHERITS_FROM): "I defer to the parent's definition, live, unless I override." Distinct from IMPORT (absorption; implies IS_A_SUPERSET_OF) and REFERENCES (non-committal pointer). No `source`. ADR 0027 as amended by `community-reference` ADR 0029. See §25. |
| **concept-graph (header tag)** | Self-describing tag on a kind-39998 ConceptHeader: `["concept-graph","39999:<pubkey>:<d-tag>-concept-graph"]` (computed). Resolution = tag-if-present else compute the same a-tag. Lets a single fetched Header resolve its full concept off-relay. ADR 0007. See §5. |
| **communityReference** | A firmware-concept field `{ headerATag, relayHints[], knownGoodEventId? }` naming an external curator's published concept — the **seed** of the deployment's affiliation. As of `community-reference` ADR 0034 / `tag-federation` ADR 0002: install **seeds** a `"pointer"`-typed `b` on the SBA-authored header (re-signed; never-clobber within a run) and the graph derives `REFERENCES {source:'b-tag'}`; the legacy `firmware-community` stub is skipped for `b`-carrying headers. Applied to `nostr-relay` + `tag`/`nostr-user-tag`/`tag-pinning`. See §22. |
| **grapevine → firmware → none** | The community-reference resolution precedence: the user's Grapevine is the correct selector of "the community's definition"; the firmware-baked pointer is only a cold-start default; else nothing. Mirrors Warm Start's `self → owner → cold`. See §22. |
| **Loose Consensus** | When two users' WoTs overlap enough to converge on the same definition without central coordination. |
| **REFERENCES (concept-level)** | Non-committal pointer edge, two producers: the firmware-install stub (local Concept Header → an external curator's Header; Neo4j-only, `source:'firmware-community'`) and pointer-typed `b` tags (asserted, wire-derived, `source:'b-tag'` — `community-reference` ADR 0029). NOT agreement/import. Overloaded with the tag-level `REFERENCES`; disambiguate by `source` + endpoint labels. See §22. |
| **Meilisearch** | Full-text search engine used for profile search. Runs as a separate Docker container (`nostr-search-meili`). Indexes 2M+ kind 0 profiles with sub-10ms query times. |
| **NIP-05** | Nostr verification standard. A NIP-05 identifier (e.g., `bob@example.com`) is verified by fetching `https://domain/.well-known/nostr.json?name=bob` and checking the pubkey mapping. |
| **NIP-07** | Nostr browser extension signing standard. Used for authentication. |
| **NIP-50** | Nostr search protocol. The nip50-proxy implements this to expose Meilisearch + WoT search via standard nostr WebSocket protocol. |
| **nip50-proxy** | Service inside the tapestry container (port 7780) that sits between nginx and strfry, intercepting search REQs and routing them through Meilisearch. |
| **Normalization** | The process of ensuring the concept graph follows structural rules. |
| **nostr-search-api** | Separate Docker container (port 3069) that handles live profile ingestion from strfry and proxies search queries to Meilisearch. |
| **Packed** | The state of a node whose imported JSON has not been unpacked into Neo4j properties: the JSON is the copy that counts. Ratified, not built (§29). |
| **POV (Point of View)** | The web-of-trust perspective a trust metric is computed relative to. There are exactly **three** — **Owner** (the instance owner's WoT, from Neo4j), **House** (the deployment's house WoT, kind-30382 → Meili), and **Personalized** (the end-user's own WoT). The search page's `house`/`user` toggle + `povSuffix` is the House↔Personalized pair; **Owner** is the Neo4j-sourced perspective (e.g. the profile verified counts + grapevine tables). See **§27 (Point of View (PoV) Resolution)** for the full standard, source map, and selection/fallback model. |
| **povSuffix** | 8-character prefix of the delegated pubkey (`rankAuthor.slice(0, 8)`). Used to namespace WoT score fields in Meilisearch (e.g., `wot_followers_78ed0837`). |
| **rankAuthor** | The hex pubkey of the delegated trust authority whose Trust Assertions (kind 30382) provide WoT scores for a given POV. Stored in user prefs. |
| **Second Brain Assistant (SBA)** | The instance's own assistant: defined in [CONCEPTS.md](https://github.com/NosFabrica/protocols/blob/main/CONCEPTS.md#cross-cutting-vocabulary). Made at first container startup by `setup/create_nostr_identity.sh` and kept in SecureKeyStorage as `tapestry-assistant`; its pubkey is `BRAINSTORM_RELAY_PUBKEY` in `brainstorm.conf`, and `GET /api/assistant/pubkey` serves it. It is the instance's "me" (§31). The code keeps older names for it, such as `getOwnerAssistantPubkey` and `useConfig().taPubkey`, though a few `TA_PUBKEY` constants hold ADR 0015's legacy key instead (§14), and records written before ADR `assistant-terms/0001` call it the Tapestry Assistant (TA). |
| **SUPERCEDES** | Editorial relationship: "I've evaluated your definition and chosen to replace it with mine." Non-destructive. |
| **Assistant** | Defined in NosFabrica/protocols' [CONCEPTS.md](https://github.com/NosFabrica/protocols/blob/main/CONCEPTS.md#cross-cutting-vocabulary). A Tapestry instance holds one Second Brain Assistant (SBA), its own, and a Tapestry Assistant for each person who has one, all in SecureKeyStorage (§14). |
| **TAGS** | The NostrUser → NostrUser relationship reflecting one tagging (a kind-39999 `nostr-user-tag` assertion): tagger → tagged person, with the raw stance and the tag applied. Not `HAS_TAG` (NostrEvent → NostrEventTag) and not a `NostrEventTag` node, which hold a nostr event's tag arrays. See §6. |
| **Tapestry Assistant** | A person's assistant, tied to that person's npub and always someone's: defined in [CONCEPTS.md](https://github.com/NosFabrica/protocols/blob/main/CONCEPTS.md#cross-cutting-vocabulary). Kept in SecureKeyStorage under that person's hex pubkey; a customer's is made at sign-up, an admin's on request (`POST /api/assistant/provision-key`). See §14. |
| **Tapestry Harness** | The display name (PRD `product-team/prd/second-brain.md`, epic `engineering-team/epics/second-brain.md`) of the product whose slug is `second-brain`: the owner's goals, proposals and work records kept in the concept graph, behind the owner-gated 🧠 Goals and 🗳️ Proposals entries. Code, records and branches use the slug. Everywhere else in this repo "harness" means process machinery — the product and engineering team flows, `scripts/harness-*`. |
| **tapestryCache** | A copy of a node's content that the graph can rebuild, kept in the Tapestry LMDB's cache table, and never the only copy of anything. Ratified, not built: today the store has one table, which holds the derive step's document for a node, its tapestryJson (§29). |
| **tapestryValue** | A node's own content, in the format its validation node gives: on the node when small, in the Tapestry LMDB's value table when large. Ratified, not built: today the property holds a node's name (§29). |
| **Trust Assertions** | Kind 30382 nostr events published by a `rankAuthor` that assign trust scores (rank, followers, etc.) to other pubkeys. Synced via negentropy and loaded into Meilisearch for WoT-powered search. |
| **validation node** | The node that says what a valid element of a concept is, and so the format of the element's tapestryValue; a concept's JSON Schema is one. It judges the element's whole node, its tapestryValue, its tapestryCache and its other properties, as the node's state requires. Firmware calls it a validation tool. Ratified, not built: today JSON Schema is the only method the code checks, and the rule `element-fits-schema` judges a node's JSON (§29). |
| **Warm Start** | An opt-in GrapeRank initialization mode that seeds scorecards from previously-computed scores instead of `[0,0,0,0]`. Three sources in tiered fallback: `self` (customer's own prior scores), `owner` (owner's `NostrUser` scores when the owner is within 3 directed FOLLOWS hops downstream of the customer), and `cold` (no seed available; legacy behavior). Typically cuts customer GrapeRank runtime from ~20 min to ~5 min. |
| **Word** | A node whose validation node is a JSON Schema, and so whose tapestryValue is JSON. Only a Word has a tapestryJson. A node whose content is a file, such as a JPEG, is not a Word, and nor is a node that no concept reaches. `word`, in lowercase, is the firmware concept. Ratified, not built: today the derive step gives a Word's JSON to any node with one of seven labels, whatever concepts reach it (§29). |
| **Word-wrapper** | The canonical JSON format where every Word's data includes a `word` section plus type-specific sections. |
| **b tag** | Single-char **typed** pointer on a kind-39998/39999 event: `["b","<target-a-tag>","<type>"]`, type registry `"pointer"` \| `"inherit"` \| `"inherit-items"` (absent or unknown type = `"pointer"`, fail-safe). Child-claims-parent. `"inherit"` — "my definition is the parent's, unless I override" → `(child)-[:INHERITS_FROM]->(parent)`; `"pointer"` — correspondence only, no deference → `REFERENCES {source:'b-tag'}`; `"inherit-items"` — "my list's items are the parent's, plus my own" (additive, v1) → `(child)-[:INHERITS_ITEMS_FROM]->(parent)` (target; derivation not yet updated — `dlist-curation` ADR 0003); no emitter in the reference deployment since `curated-dlist-update` story 2 — new curated headers link with `"pointer"`; older ones keep it until Update upgrades them; Update previews copies from story 5 and publishes them since story 6 (`curated-dlist-update` ADR 0001). ADR 0027 as amended by `community-reference` ADR 0029 and `dlist-curation` ADR 0003. See §25. |
| **z-tag** | The `z` tag on a ListItem that points to its parent concept's a-tag. Fundamental parent pointer. Deliberately-published items MAY carry multiple `z` stamps (Tapestry-layer position vs the base NIP's one-`z` recommendation — `community-reference` ADR 0029; see §5 and the tapestry-concepts spec). |

---

## 22. Community-Reference Model

A firmware concept may carry a `communityReference` — `{ headerATag, relayHints[], knownGoodEventId? }` — the firmware's **seed** for the deployment's community affiliation (`community-reference` ADR 0030, amending the original stub design of ADR 0005). Its four retained functions: the boundary-rule-sanctioned home for hardcoded handle literals (bootstrap), the fetch path (`relayHints`), optional install-time pin-verification (`knownGoodEventId`), and driving the Phase-A superset link (ADR 0008, below).

**Ratified semantics (`community-reference` ADR 0030; implemented — see Status today):** at firmware install, for each manifest concept carrying a `communityReference`: fetch the community Header from `relayHints` → pin-verify when `knownGoodEventId` is present (mismatch → log + skip the *foreign-node materialization*, never throw) → **if the SBA-authored local header carries no `b` tag of any type**, republish it with `["b", "<headerATag>", "pointer"]` appended (SBA-signed; pointer-typed per ADR 0029, so the seed is a bookmark, never deference). Any existing `b` — any type, seeded or operator-set — suppresses the seed within that run (**never-clobber**; see the reinstall caveat in Status today). The graph edge then derives from the published event (`REFERENCES {source:'b-tag'}`) like every other tag-derived relationship. **The general principle: the manifest seeds published tags; the graph derives from published events; Neo4j-only stubs were the interim form.**

**Status today (implemented — `community-reference` Story 38 / ADR 0034 + `tag-federation` Story 2 / ADR 0002):** `pass_communityReferences` **seeds**: for each manifest concept carrying a `communityReference`, it scans the SBA-authored local header (`39998:<localSBA>:<slug>`) and — if it carries no `b` — appends `["b","<headerATag>","pointer"]`, **re-signs it with the SBA's key** (`signAndFinalize`/`loadTAKey`), republishes to local strfry, and imports it; the derivation (`buildImportCypher`) then materializes `(localHeader)-[:REFERENCES {source:'b-tag'}]->(target)` — and `(child)-[:INHERITS_FROM]->(parent)` for an inherit-typed `b`, registry-correct though firmware seeds only `pointer`. The legacy `(localHeader)-[:REFERENCES {source:'firmware-community'}]->(communityHeader)` stub MERGE is **skipped** for a `b`-carrying header (the edge derives from the published event); pre-existing stub edges remain valid-but-legacy (consumers filter on `source`). Applied to `nostr-relay` + `tag` / `nostr-user-tag` / `tag-pinning` (live-verified at install: the seed, the derived `source:'b-tag'` edge, the stub-skip, and the Superset link intact). Idempotent in **outcome** (exactly one `b`, one edge per concept). Fully graceful: the local pointer-`b` seeds from the manifest `headerATag` literal **even when the community-header fetch or pin-verify fails** — the pointer carries zero consensus weight (ADR 0029), so only the *foreign-node materialization + Superset link* gate on a successful pin, never the local seed. **Never-clobber is within-run-only:** firmware `pass1`/`pass2` rebuild the SBA's header from the static concept definition (no `b`) *before* `pass_communityReferences` runs, so a **reinstall re-seeds the firmware-default `b`** — an operator's manual re-point does **not** survive a reinstall (accepted; restore-firmware-defaults is the intended reinstall semantics; tracked for a future "firmware update" path). **Each letter once, and no reference to itself (`community-reference` ADR 0035, story 39).** Each import in the step is followed, once it has resolved, by a prune (`buildPruneCypher`): the node keeps only the tag nodes its current letter's import makes, and a copy of a curator's header or superset only the `b`-derived relationships its letter makes, so every install leaves each of them holding its letter's tags once. A header that already carries a `b` is imported again and pruned, with no re-sign and no publish. A reference whose curator is the instance's own assistant names its own header (production's, for `nostr-relay`): the step skips it, with no seed, no fetch and no edge, and removes the relationships earlier installs made from that header and its superset to themselves. Seed-firmware's target (§7) skips it the same way. **Remaining debt:** a sweep of pre-existing `firmware-community` stub edges (harmless meanwhile under the collision contract below).

**The `REFERENCES` edge — stub or `b`-derived — is a bookmark, not agreement.** It means "this external curator's concept is a recognized reference for my local concept; I *may* later pull from it" — not agreement, not "imported," not `IS_A_SUPERSET_OF`. It is distinct from the (deferred) editorial `IMPORT`. One local concept may `REFERENCES` **many** external concepts (e.g. Miles's *Jazz Musicians* and Dizzy's) — many-to-one via distinct target nodes; provenance per-edge via `source`.

**Collision contract (binding).** `REFERENCES` is overloaded: event ingest builds high-volume `(:NostrEventTag)-[:REFERENCES]->(:NostrEvent)` for every `e`/`a` tag. Concept-level `REFERENCES` now has **two producers** — the firmware-community install stub (`source:'firmware-community'`, above) and pointer-typed `b` tags (`source:'b-tag'`, the first *asserted, wire-derived* producer — `community-reference` ADR 0029, §25). It is disambiguated by **`r.source`** (tag-level never sets it) **and** endpoint labels — noting the `b`-derived variant widens endpoints beyond `ListHeader→ListHeader`, since `b` rides on kinds 39998 *and* 39999. Any consumer traversal MUST filter on `source` (presence and value); a bare `MATCH ()-[:REFERENCES]->()` is a defect.

**Resolution model.** The *correct* long-term selector of "the community's definition" is the user's Grapevine (WoT loose consensus over published curations). The firmware-baked pointer is a **cold-start default**, not the truth. Precedence: **`grapevine-resolved → firmware-blessed → none`** — mirroring the Warm Start tiered fallback (`self → owner → cold`). The protocol-facing statement of this selector — and the cloud/aggregation model that consumes it — is normative in [protocols/drafts/shared-concepts.md](protocols/drafts/shared-concepts.md); this section remains the implementation-and-history record.

**Accepted compromise (Flaw A) and its exit.** A firmware-baked pointer is a *centralized* editorial choice (the dev team picks the blessed curator pubkey — currently the reference deployment's SBA). Accepted **temporarily**; the exit is the **registry-as-DList**: the per-concept pointer itself becomes a community-curated, Grapevine-ranked DList, retiring the hardcoded choice. `community-reference` ADR 0030 consciously **widens** the compromise as the cold-start tier only: every **manifest** firmware concept MAY carry a `communityReference` (per-concept explicit `headerATag` entries; mixed curators per concept possible; runtime-created concepts deferred — no blessing path exists). The widening does not strengthen the tier: seeds are `"pointer"`-typed (ADR 0029), so they carry **zero consensus weight** — the grapevine tier's ability to supersede the firmware tier is unimpaired and measurable.

**Candidate exit mechanism — the `b` / `INHERITS_FROM` tag (ADR 0027).** A `b` tag (§25) is a published, `#b`-queryable, per-pubkey pointer naming a preferred definition. Aggregating a concept's **incoming `INHERITS_FROM` edges, weighted by each child author's GrapeRank influence from the observer's PoV**, yields "which definition my web of trust loosely agrees on" — exactly the `grapevine-resolved` selector above. This makes `b`-edges a **candidate mechanism** for the registry-as-DList exit. Recorded as candidate only; the registry design is not ratified here (a future ADR in the 0006 line). Per `community-reference` ADR 0029, this consensus aggregation counts **inherit-typed** edges only — pointer-typed `b` tags derive `REFERENCES`, not `INHERITS_FROM`, and carry zero consensus weight in v1; discovery walks (enumerating correspondents, not deferrers) include every type (`dlist-curation` ADR 0003 added `inherit-items`).

**Invariants & principles.**
1. *Relay invariant:* concept export and `communityReference.relayHints` must target the same relay set (the purpose-built DList relay, not general-purpose relays) or the round-trip cannot close.
2. *Export is own-authored:* you never re-export another curator's concept under your identity.
3. *Materialization ≠ derive:* publishing to strfry does not create a Neo4j node — Pass-3 derive only computes `tapestryJSON` for nodes already present; ingesting a foreign event requires the explicit eventSync import path.
4. *Verification:* structural sentinels cannot prove relay + Neo4j + install round-trips — the local/staging/prod smoke is the authoritative behavioral gate (it caught the materialization defect that all structural tests missed).

**Foreign reference headers are not duplicates.** Each manifest `communityReference` whose community header is fetched and pin-verified materializes that foreign header in the local graph beside the SBA-authored one (`pass_communityReferences`), so the concept list shows same-named pairs: the local concept with its full skeleton, and the foreign header with none, which looks broken. Six firmware concepts carry one today: `nostr-relay`, `tag`, `nostr-user-tag`, `tag-pinning`, `nostr-event-tag`, `tagging-with-specific-tag`. Tell the two apart by the **`ConceptHeader` label**: the local header carries it, while the foreign header, imported through `buildImportCypher`, carries only `NostrEvent` and `ListHeader`. Equivalently, its author is not this instance's SBA (`GET /api/assistant/pubkey`). Never clean them up: the local header's `b` and the Superset link point at them. A route that resolves concepts by name can land on the foreign one (`add-to-set`, §11).

**Every firmware concept is to get a shared concept.** The owner's stated goal (2026-08-11; `engineering-team/audits/shared-concepts-seeding/prd-seed.md`) is that every firmware concept has a community shared concept — shared meaning published to a public relay, not merely declared locally. The Concepts list's *Not yet shared (mine)* filter (`ui/src/utils/conceptStateFilter.js`) is therefore a backlog whose goal state is empty, and a concept whose offer did not reach the community is a failure to retry, not a category.

**Header→ConceptGraph (implemented — ADR 0007, §5):** the `concept-graph` header tag + tag-else-compute resolution makes a single fetched Header self-resolve its full concept off-relay.

**Superset link, Phase A (implemented — ADR 0008):** at firmware install, `pass_communityReferences` also materializes the community Superset (deterministic `39999:<curatorPk>:<dtag>-superset`), explicitly labels it `:Superset` (`buildImportCypher` gives only `:ListItem` for 39999), and MERGEs the **canonical** `(localSup:Superset)-[:IS_A_SUPERSET_OF]->(communitySup:Superset)` edge — a structural bookmark that participates in class-thread traversals. The class-thread pull's anchor step makes the same node and edge when the graph lacks them (ADR graph-operations-first-slice/0098), so an instance that `lifecycle seed-firmware` installed, which reads no relay, gets them at its first pull. The step fetches the Superset's letter from the reference's relay hints, keeps it only when its kind, author, address, id and signature check out, writes and labels it through the bolt driver, and MERGEs the edge from the superset the local header is the concept for. *Follow-up (flagged by `community-reference` ADR 0030, not designed):* the seed-not-stub promotion applies in spirit here too, with a wire caveat the ADR 0008 line must resolve — the `s` tag is child-claims-parent with a flipped derived edge, so an `s` on the SBA's local superset would derive the *inverse* of the canonical Phase-A edge; an on-wire form needs either a curator-side tag or the reserved-unassigned uppercase inverse.

**Phase B (implemented — Story #14, ADR 0010 with mechanism amended by ADR 0011):** owner-on-demand class-thread closure pull via `POST /api/concept/:handle/pull-community-class-thread` (NIP-07-gated). Walks the curator's class-thread closure via `#n` + `#s` tag filters (single-char child-claims-parent tags — see §23) from the #11 community Superset anchor; back-compat z-at-Header walk at root depth covers curators that haven't migrated to `n`/`s` tags. Foreign Sets get explicit `:Set` label; canonical `HAS_ELEMENT` / `IS_A_SUPERSET_OF` edges MERGEd between foreign nodes (no `source` property — canonical relationships, not stubs). **Binding invariants:** authorship trust gate (refuses events whose `pubkey !== curatorPk`); no editorial relationships; no election into local class thread; local concept untouched. Idempotent + per-member graceful + visited-set + max-depth + max-fetch budget.

**Deferred (see ADR 0006 / ADR 0011):** privacy tiers; signed/first-class editorial relationship-type; registry-as-DList (flaw-A exit); cutover ADR (deprecate the descriptor-event dual-emit); migration CLI for existing local events; `IS_A_PROPERTY_OF` as a single-char tag (reserved-future candidate; `REFERENCES` no longer needs a letter — it rides the `b` tag's `"pointer"` type, `community-reference` ADR 0029); election surface; concept-graph fidelity upgrade.

---

## 23. Class Thread Relationships (`n`, `s`)

**The wire format is specified in [protocols/drafts/class-thread-relationships.md](protocols/drafts/class-thread-relationships.md) — normative:** the `n`/`s` tag definitions and direction flip, value format, multi-parent semantics, retrieval, the consumer security considerations, and the direction principle with reserved letters. Established by ADR 0011. This section covers how this codebase implements it.

- **Emission sites (dual-emit policy during back-compat cycle):** `handleCreateSet` emits the new `s` tag on the Set event before signing; `handleAddToSet` emits the new `n` tag via re-publishing the source event (locally-authored items only — foreign-authored items cannot be re-signed; descriptor event still fires for those). Both sites also continue publishing the prior relationship-descriptor events for one full release cycle. A future cutover ADR will deprecate the descriptor emission.
- **Trust-gate wiring (the spec's security considerations, concretely):** the authorship gate is `pubkey === curatorPk` — the curating instance's SBA, whose Header anchored the #11 `(localSuperset)-[:IS_A_SUPERSET_OF]->(communitySuperset)` edge (firmware install, or the class-thread pull's anchor step, which runs before the walk and writes that one edge and no other from a local node; see §22). Phase B's tag walk never MERGEs an edge whose parent endpoint is in the local SBA's sub-graph; that anchor is the only cross-pubkey edge in the graph.
- **Materialization:** consumers' derived relationships are MERGEd as Neo4j `HAS_ELEMENT` / `IS_A_SUPERSET_OF` edges — see §6 for the data model. For the editorial inherit-from tag (`b`) see §25.

---

## 24. Task Queue (BullMQ behind /api/run-task)

Operator-triggered tasks (recalculate scores, refresh search index, sync WoT, etc.) flow through a durable **per-task BullMQ queue** behind `POST /api/run-task`. The queue lives inside the `tapestry` container alongside Express and is backed by the same Redis container the strfry-stream-consumer and session store use (separate keyspaces; no conflict).

**Topology — per-task Queue + Worker.** At brainstorm startup, `bin/control-panel.js` reads `src/manage/taskQueue/taskRegistry.json` and for each registered task constructs one BullMQ `Queue` plus one in-process `Worker`. The Worker's processor (`src/manage/taskQueue/queue/processor.js#processJob`) spawns `launchChildTask.sh` with the right env + args — `pgrep` belt-and-suspenders inside the bash script still guards against concurrent spawns. Job deduplication uses BullMQ's native `jobId`: `${taskName}-${pubkey}` for customer-scoped tasks (`-`, because BullMQ rejects a custom jobId with one colon; assistant-scores ADR 0001 Amendment 1); `${taskName}` alone for non-customer ones. Concurrent submissions for the same `(taskName, pubkey)` while a previous attempt is in `wait` or `active` join one execution; once the previous attempt finalizes (completed or failed), the next submission creates a fresh execution. The wait/active-only dedup window is enforced by passing `removeOnComplete: true` + `removeOnFail: true` on `queue.add` — see ADR 0022 for the empirical investigation.

**Feature flag — `TASK_QUEUE_ENABLED`.** Boolean knob in `/etc/brainstorm.conf`. When `true` (default since story #17 / ADR 0015), `/api/run-task` enqueues; when `false` (rollback path), the legacy direct-spawn code runs unchanged, except for the tagging gap-filling pass, `reconcileTaggingEdges`, which is refused with 503 `QUEUE_UNAVAILABLE` (§11; ADR `tagging-edges/0006`). Redis-down with the flag on returns HTTP 503 + `{code:"QUEUE_UNAVAILABLE"}` so monitoring distinguishes it from generic 5xx.

**Source-of-truth chain (config flow).** The flag's lifecycle traces back through stories #16 + #17:
```
config/brainstorm.conf.template            (repo-tracked source of truth)
         │  (rendered at container start by tools/render-conf-template.js,
         │   substituting ${VAR_NAME} against process.env)
         ▼
/etc/brainstorm.conf                       (regenerated unconditionally on every restart)
         │  (sourced by start-brainstorm.sh)
         ▼
bin/control-panel.js                       (reads TASK_QUEUE_ENABLED via brainstormConfig.get)
```
The drift sentinels in `test/entrypoint-template-rendering.test.js` (T7 + T8) trip CI if a future change reintroduces a `<<CONFEOF` heredoc in `docker/entrypoint.sh` or moves off exactly-one `render-conf-template.js` invocation.

**Operator UI — BullBoard.** When the flag is on, BullBoard mounts at `/admin/queues/` behind a custom `requireOwnerOrAdmin` middleware (story #18 / ADR 0016). The session pubkey must equal `BRAINSTORM_OWNER_PUBKEY` or be in `BRAINSTORM_ADMIN_PUBKEYS`; everyone else gets HTTP 403 with `error: "Owner or admin access required"`. Admin-management endpoints (`/api/admin/list|add|remove`) deliberately stay on the stricter `requireOwnerOnly` — admins cannot promote or remove other admins (privilege-escalation guardrail).

**Cross-task serialization — `neo4j-heavy` resource class.** BullMQ's built-in concurrency cap is per-queue; story #15 / ADR 0013 adds a Redis-backed counted semaphore that gates cross-queue concurrency on registry-tagged tasks. The owner trio (`calculateOwnerHops`, `calculateOwnerPageRank`, `calculateOwnerGrapeRank`) is tagged `resourceClass: "neo4j-heavy"`; default cap = 1 (one heavy operation at a time). Cap configurable per class in `/etc/brainstorm-task-queue.json`. Wait events emit `resource_class_wait_begin` / `resource_class_wait_end` / `resource_class_released` tokens to `events.jsonl` for operator triage. Untagged tasks bypass the semaphore entirely (no overhead).

**Protection model — entry-point tagging is load-bearing** (story #26 / ADR 0023, 2026-05-24). The semaphore wrap lives inside the BullMQ Worker callback, so a tagged task's `resourceClass` only engages when the task is invoked via BullMQ — directly via `/api/run-task` or as a scheduled-tasks entry. When a parent script invokes a child via subshell (`launch_child_task`, `bash $script`, direct executable, or `node $script.js`), the child runs as a forked subprocess outside BullMQ and its tag is dormant on that path. The protection convention is therefore: **every entry-point in a tagged child's invocation chain must itself be tagged** — direct paths engage the wrap natively; subshell-spawned children inherit semaphore-held state from a tagged ancestor's still-running Worker callback. PR #201 + story #26 / ADR 0023 enforce this by tagging orchestrator-level parents (`updateAllScoresForOwner`, `processCustomer`, `processAllActiveCustomers`, `processAllTasks`, `processNpubsUpToMaxNumBlocks`). Dormant child tags are retained intentionally as defense-in-depth: they engage on direct invocation. **Adding a new tagged task means auditing its subshell-spawn parents and tagging any that aren't already.** See ADR 0023's audit-results table in ADR 0013 for the full mapping.

**Discoverability.** The dashboard at `/tapestry` shows an "Admin tools" panel (owner+admin only) with a one-click link to BullBoard — see OPERATIONS.md §10.2 for the operator-side details.

**ADRs:** [0012](engineering-team/decisions/task-queue-scheduler/0012-task-queue-phase-1-bullmq.md) (BullMQ phase 1); [0013](engineering-team/decisions/task-queue-scheduler/0013-task-queue-neo4j-resource-class.md) (resource-class semaphore); [0014](engineering-team/decisions/task-queue-scheduler/0014-entrypoint-template-rendering.md) (template-driven config); [0015](engineering-team/decisions/task-queue-scheduler/0015-task-queue-on-by-default.md) (default flipped on); [0016](engineering-team/decisions/task-queue-scheduler/0016-bullboard-admin-access.md) (owner-or-admin gate); [0022](engineering-team/decisions/task-queue-scheduler/0022-manual-task-retrigger-dedup-fix.md) (wait/active-only dedup window via `removeOnComplete`+`removeOnFail`); [0023](engineering-team/decisions/task-queue-scheduler/0023-task-queue-semaphore-protection-audit.md) (entry-point tagging is load-bearing — audit closes subshell-chain coverage gaps); [0024](engineering-team/decisions/task-queue-scheduler/0024-scheduled-task-timeout-propagation.md) (scheduled-task timeout propagation fix); [0025](engineering-team/decisions/task-queue-scheduler/0025-kill-timeout-orphans-by-default.md) (kill timeout-orphans by default).

---

## 25. The Inherit-From Tag (`b`)

**The wire format and resolution semantics are specified in [protocols/drafts/inherit-from.md](protocols/drafts/inherit-from.md) — normative:** the `b` tag (three-element form, kinds 39998/39999), the element-3 **type registry** (`"pointer"` \| `"inherit"` \| `"inherit-items"`; absent or unknown type reads as `"pointer"`, fail-safe), type-gated derivation, multi-parent semantics, the `INHERITS_FROM` / `INHERITS_ITEMS_FROM` derived relationships and their no-flip direction, the resolution algorithms (definition fields; item set — additive, v1), trust-coupling, and the editorial-relationship family contrast. Established by ADR 0027 (ADR 0006/0011 lineage), as amended by `community-reference` ADR 0029 (type registry) and `dlist-curation` ADR 0003 (the `inherit-items` facet). This section covers how this codebase implements it. **Status today for the facet:** no emitter since `curated-dlist-update` story 2 — the header endpoint (`POST /api/dlist-curation/header`) writes `pointer` (`curated-dlist-update` ADR 0001); headers written earlier keep `inherit-items` until Update upgrades them, and curated lists hold curation copies ([protocols/drafts/assistant-designation.md](protocols/drafts/assistant-designation.md) § "Curation copies"), which Update previews from story 5 and publishes since story 6. An `inherit-items` tag derives the pointer form (`buildImportCypher` in `src/api/neo4j/eventSync.js` gates on the literal `inherit`); the derivation update and the item-set resolver are parked (intake entry 2026-09-10, resolved).

- **Neo4j edges (type-gated, ADR 0029; implemented — `community-reference` ADR 0034):** an explicitly **inherit-typed** `b` tag derives `(child)-[:INHERITS_FROM]->(parent)` — a canonical, asserted relationship: unlike the concept-level `REFERENCES` variants and like `HAS_ELEMENT`/`IS_A_SUPERSET_OF`, it carries **no `source` property**. A **pointer-typed** (or untyped) `b` tag derives `(child)-[:REFERENCES {source:'b-tag'}]->(target)` instead — asserted and wire-derived, subject to §22's collision contract. Both are materialized in `buildImportCypher` (the strfry→Neo4j import chokepoint, so derivation runs on install *and* ongoing sync); the type-gate keys on the explicit string `"inherit"` (never "not pointer"). See §6 for the editorial-relationship family in the data model.
- **First consumer:** the Communities Protocol's participant-affiliation pointer (`affiliation` → `b` with type `inherit`); the primitive is **not** community-specific. The explicit `inherit` type is **load-bearing** — an absent type reads as `"pointer"` and confers no deference. Affiliation = membership in the inherit-only deference closure; a pointer-typed link breaks the chain (ADR 0029).
- **Trust gating:** PoV/GrapeRank re-gate visibility on every resolution.
- **Walk mechanics:** the bounded-walk pattern (maxDepth, visited-set) reuses ADR 0010/0011; resolution walks traverse inherit-typed `b` tags only, while discovery walks include every type (ADR 0029, extended by `dlist-curation` ADR 0003). See ADR 0027 for the full rationale, the rejected alternatives (folding into `IMPORT`; multi-char tags), and the deferred design questions.
- **A disposition written in the graph, with no letter (`graph-operations-first-slice` ADR 0048):** `graph declare-shared`, `graph wire-to-shared` and `graph defer-sharing` (`POST /api/tapestry/graph/<operation>`, for the owner and admins) write a `b` on one of the instance's own concept headers and sign nothing: the self-pointing pointer `b`, a pointer `b` naming another author's shared concept (its address, or an naddr of one), or the `b-tag-deferred` marker, which either real `b` replaces. Each pointer `b` draws its relationship as `buildImportCypher` would derive it, `REFERENCES {source:'b-tag'}`: a self-loop for a declaration, and, when the graph doesn't hold the target, to the placeholder at its address, or to one the write makes (a `NostrEvent` with no `created_at`) when no node is there. The marker draws none. So the graph holds what the header's letter will say (§30), and `export nostr` sends it. Today's signing routes (`self-declare`, `b-append`, `b-defer`) stay behind the concept page's buttons, owner only, and `normalize/set-b-tag` still does the rest: a `b` taken out, an inherit `b`, a note.

---

## 26. Resolved Definition

**The resolution algorithm is specified in [protocols/drafts/inherit-from.md](protocols/drafts/inherit-from.md) → "Resolution: the resolved definition" — normative** (own-fields-win; first-listed-wins among inherit-typed `b` tags for unstated conflicts; visited-set cycle guard; live read-time, observer-independent). Established by ADR 0028, the read-side companion to ADR 0027, as amended by `community-reference` ADR 0029 (the walk ranges over explicitly inherit-typed `b` tags only). This section covers how this codebase implements it.

- **Closure as a derived query:** `MATCH (n)-[:INHERITS_FROM*0..]->(x)` — computed on read, never stored. The query stays valid under ADR 0029 *because* derivation is type-gated: pointer-typed `b` never becomes `INHERITS_FROM`, so the closure is inherit-only by construction.
- **Named instance:** the Communities Protocol's `effectiveCD` is simply a named instance of Resolved Definition; §22's grapevine-resolution (which definition a web of trust converges on) selects among nodes' resolved definitions.
- **Rejected alternative:** WoT-weighted field resolution (which would make a node's own definition vary by observer) — see ADR 0028.

**Caching the resolved definition (Target — design; `community-reference` ADR 0032).** *Not wired:* no resolver and no cache exist (the merge-walk is itself a future implementation story — ADR 0028 §"Out of scope"). On-wire `b`-tags now exist (the `pointer`-typed firmware seed — ADR 0034), and pointer/inherit derivation is implemented (§25), but the *resolved-definition read* half needs **inherit-typed** `b`-tags in the wild plus the merge-walk resolver — both still future (firmware seeds only `pointer`, which doesn't participate in resolution). A deployment **MAY** maintain a **deployment-side materialized resolved definition** (Neo4j) to meet the "read one event, no repeated re-resolution" goal — with **zero wire change**.

- **Semantic transparency (cardinal).** The cache MUST NOT change what any node resolves to. On-read live resolution (above) stays authoritative; a cold, missing, or stale entry can never yield a different answer than a fresh walk. Equivalently: a conforming deployment could drop the entire cache at any instant with no observable effect but latency — pure on-read resolution is always valid, which is why the cache is a MAY, not a requirement.
- **Trigger:** maintained only for nodes carrying an **inherit-typed** `b` (the only nodes non-trivially resolved). Pointer-typed `b` derives `REFERENCES`, never enters the closure, and triggers nothing.
- **Refresh:** event-driven on ancestor edits **plus a periodic full re-resolve backstop**. Binding lesson from the reconciliation work (ADRs 0018/0020): the live path is lossy, so *consistency must re-derive edges, not trust bookkeeping* — an "id matches ⟹ cache fresh" fast-path is unsound; the backstop re-derives.
- **Never on-wire (load-bearing boundary).** The materialized definition lives **only** deployment-side. It is **never** republished into the header event as stated fields — that is the override-masquerade hazard (it would freeze ancestors' future edits and misrepresent authorial intent to other resolvers). The wire rule "computed on read … never snapshotted into the node" ([inherit-from.md](protocols/drafts/inherit-from.md)) keeps the cache invisible on the wire. The on-wire self-contained-snapshot variant is **deferred**; if a real offline-resilience consumer ever appears, the safe path is a stated-vs-synced field marking at inherit-from.md's open payload-binding item.
- **Composes from existing machinery (named, not built):** the `pass_communityReferences` fetch→publish→materialize path (§22), the strfry-router remote-subscription layer, BullMQ Job Schedulers (the periodic backstop, under the neo4j-heavy semaphore), ADR 0010's owner-consent / on-demand-pull posture, and ADR 0006's deferred element/superset materialization stream (§5) as the natural slot. Eviction/TTL is an implementation detail — always safe under the transparency invariant.

---

## 27. Point of View (PoV) Resolution

**Every trust metric in Tapestry is computed relative to a Point of View — and there are exactly three of them.** A "trust metric" is any count, score, or list derived from the web of trust (verified-follower counts, GrapeRank influence/rank, verified-reporter lists, search ranking). The same metric reads differently depending on *whose* web of trust answers it, so a surface that mixes sources can show the *same* number three different ways. This section is the canonical definition of the three PoVs, which source is authoritative for each, and the (target) model for selecting between them. Established by ADR 0033, ratifying the design captured in `docs/POV_RESOLUTION_DESIGN_HANDOFF.md`.

The section is split deliberately: **The standard** is normative and true today; **Status today** is what's actually wired; **Target direction** is direction, not yet built; **Open questions** are undecided. Do not read a target as a present-tense guarantee.

### The standard (ratified)

Every trust metric is computed relative to exactly one of three Points of View:

| PoV | Whose web of trust | Source of truth | Availability |
|---|---|---|---|
| **Owner** | the local Brainstorm instance's owner | **Neo4j** — `NostrUser` node properties (`influence`, `verified*Count`, `hops`) + live traversals | always locally available (the instance computes it) |
| **House** | the deployment's "house" web of trust | **kind 30382 Trusted Assertions** → Meili `wot_*_<houseSuffix>` | only if House assertions are published/imported |
| **Personalized** | the end-user's own web of trust | **kind 30382** per-user → Meili `wot_*_<userSuffix>` | only if that user's assertions exist |

Two normative rules accompany the table:

- **Following stays on strfry, non-PoV.** The Following count is read from strfry (kind-3 `p`-tags). It is **not** a trust metric and has **no** PoV — it is the freshest, cheapest count and is immune to the GrapeRank batch. (When the Owner scoring batch died mid-run on 2026-06-07, Following stayed correct while the PoV-derived counts went stale — evidence it must never be folded into the PoV machinery.)
- **Neo4j-sourced grapevine data is the Owner PoV — not "House."** Earlier copy and docs labeled Neo4j-sourced counts/lists "House (default)"; that was a **mislabel**. Anything read from Neo4j node properties or live traversals is the **Owner** PoV. "House" is specifically the kind-30382 → Meili `wot_*_<houseSuffix>` read.

### Status today

What each surface actually uses right now:

| Surface | Datum | Source today |
|---|---|---|
| Profile | Following count | strfry (`get-user-counts`) — non-PoV |
| Profile | Verified Followers / Verified Reporters counts | **Owner (Neo4j)** — shipped in profile #35/#36 (ADR 0031/0032); badge value agrees with the list table |
| Profile | HOPS stat + `/follows-hops` path | **Viewer→target, live** (logged-in viewer, else Owner) for the distance/path; per-card **rank is Owner PoV**. Shipped in profile #38/#39 (ADR 0034/0035) |
| `/follows`, `/followers`, `/reporters` tables | rows + count | **Owner** (live Neo4j) |
| Search page | ranking / scores | Meili, with a 2-way **House ↔ Personalized** toggle |

### Target direction (not yet built)

The following is the intended direction. **None of it is implemented yet** — it is recorded here so future work builds toward one model, not so surfaces can claim the behavior today.

- **Selection + persistence.** One **selected PoV** per end-user at a time (Owner / House / Personalized), **stored** (session and/or backend) and **sticky across pages** — change it on one page and it applies everywhere. A **3-way selector** UI: the search page's current 2-way House↔Personalized toggle gains **Owner**, and the same selector eventually appears on the profile, with the choice remembered when navigating back to search.
- **Fallback.** A surface always **attempts the selected PoV**; if the datum for that PoV is **unavailable**, it falls back along a **feature-specific chain** — the right fallback differs for the search bar vs a profile badge vs a list table vs future surfaces, so the chain is defined per feature, not globally.
- **Freshness is part of availability.** A PoV's data can be present-but-stale or mid-recompute (e.g. the interrupted Owner batch). "Available" is not just present/absent — stale/partial is a **state**, to be surfaced ("computing… / as of \<time\>") rather than silently shown as degraded numbers. A naïve "absent → fall back" rule is insufficient.

### Open questions

Undecided; each is a candidate for a future `pov-resolution` story (carried from the design handoff):

1. **Default selected PoV** for a new/anonymous user — Owner (always available) or House (richer, if present)?
2. **Resolver shape** — one unified PoV-aware endpoint vs a shared server module each endpoint calls (determines how many new endpoints exist).
3. **Freshness signaling** — how is "stale/partial" detected (batch run-state, timestamps on node props, a computed-at field), and do surfaces show a health indicator?
4. **Per-feature fallback chains** — enumerate them (search bar, profile badges, tables, future) across the three PoVs plus the raw/strfry primitives.
5. **Personalized source** — kind-30382-only, or also a local per-customer calculation?
6. **count = list-length guarantee** per PoV — exact (single live source) vs steady-state (precomputed badge + live table).

See ADR 0033 for the ratification decision (the normative/aspirational split) and the open questions it deliberately left undecided.

---

## 28. Open Ranking (ORE) Provider

Brainstorm exposes its web of trust over **[Open Ranking](https://github.com/Open-Ranking/protocol)** (ORE) — an external, MIT-licensed HTTP/JSON protocol for reputation/ranking/discovery on nostr. ORE is a **second, complementary export** alongside the NIP-85 (kind 30382/10040) publication: the *same* underlying GrapeRank / Neo4j / Meili data, but a **pull, request/response HTTP interface** for clients that don't speak the nostr relay protocol. It does **not** replace NIP-85 (which stays the signed, relay-native, independently-verifiable channel); ORE adds ad-hoc query patterns NIP-85 structurally can't serve (search by text; stats for an arbitrary pubkey). ORE is an external spec we *consume*, so it's documented here (per `protocols/README.md`'s boundary rule), not as a `protocols/` pre-NIP. Established by ADRs `open-ranking/0001` (provider + stats) and `open-ranking/0002` (search), book `engineering-team/audits/open-ranking/`; batch rank added by ADR `ore-parity/0001` and followers/muters by ADR `ore-parity/0002`, book `engineering-team/audits/ore-parity/`.

### Surface (as-built)

Public, read-only, **unauthenticated, unsigned**. All routes live **off the `/api/` prefix** (so `src/middleware/auth.js` auto-exempts them) and are served by the control panel from `src/api/open-ranking/`, registered next to NIP-05 in `src/api/index.js`. No firmware/schema/pipeline/nginx change; with the module unregistered the rest of the app is unchanged.

| Method | Path | ORE | Returns |
|---|---|---|---|
| GET | `/.well-known/open-ranking.json` | ORE-01 | Capability document — a JSON object keyed by endpoint path → arrays of Algorithm Objects (first element = default). |
| POST | `/stats/pubkey` | ORE-02 | `{ pubkey, rank, hops, followers, muters, reporters, follows, mutes, reporting, pagerank }` — inbound (followers/muters/reporters) **verified**; outbound (follows/mutes/`reporting`) exact totals; `pagerank` raw; no `ttl`. |
| POST | `/rank/pubkeys` | ORE-03 | `{ results: [{ pubkey, rank }] }` — batch rank of the supplied pubkeys (≤1000, duplicates collapsed), ranked desc, capped at `limit` (default = batch size, over-size silently clamped); every requested pubkey ranked, unknown → 0; no `ttl`. |
| POST | `/search/pubkeys` | ORE-05 | `{ results: [{ pubkey, rank }] }` — free-text profile search, ranked desc, capped at `limit` (no `ttl`). |
| POST | `/followers` | ORE-06 | `{ results: [{ pubkey, rank }], total }` — the target's **verified** followers ranked by their own global GrapeRank, desc; ≤`limit` (default 50, max 1000 → over `422`); `total` = live verified-set cardinality; unknown target → `200` empty (no 404); no `ttl`. |
| POST | `/muters` | ORE-07 | Same contract as `/followers` over the mute graph (verified muters). |

Each endpoint advertises a **global** algorithm `graperank` (`pov:false`, the default); `/stats/pubkey` additionally advertises a **personalized** `graperank-personalized` (`pov:true`). Personalized *search* is deferred (below). (Algorithm ids were renamed `grapevine`→`graperank` by ADR 0003, to match the GrapeRank algorithm and the kind-30382 metric vocabulary.)

### PoV mapping (ties to §27)

ORE's `pov` is §27's PoV machinery. The **global `graperank`** is the instance's **owner-anchored** view, but it is read from a different store per endpoint:

- **Stats** → **Neo4j**: `fetchProfileScores(pubkey, observerPubkey:'owner')` reads the `NostrUser` node — the **Owner PoV** (§27) — with `rank = round(influence × 100)`. The response also carries `hops`, raw `pagerank` (personalizedPageRank under the active POV), the **verified** inbound counts (`followers`=verifiedFollowerCount, `muters`=verifiedMuterCount, `reporters`=verifiedReporterCount, mirroring kind-30382), and the exact **outbound** totals `follows`/`mutes`/`reporting` (ADR 0003/0004 — "total" inbound is unknowable, so verified is the line; the outbound report count is named `reporting`, not ORE's *inbound* `reports`).
- **Batch rank** → **Neo4j**: one `UNWIND` over the same owner-baseline `NostrUser.influence` that stats reads (`rank = round(influence × 100)` — the two endpoints agree by construction); `OPTIONAL MATCH` + `COALESCE` ranks unknown pubkeys 0 (ORE-03's every-pubkey rule). One round trip per batch (`fetchInfluences`, `src/api/open-ranking/rank.js`).
- **Followers / muters** → **Neo4j**: live top-N + live count over the inbound `FOLLOWS`/`MUTES` edges filtered by the per-edge verified cutoffs (`VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF` / `VERIFIED_MUTERS_INFLUENCE_CUTOFF`, bound as `$cutoff`), each row ranked by the *follower's/muter's own* influence, ties broken `pubkey ASC`; both statements under the `NEO4J_QUERY_TIMEOUT_MS` deadline (`fetchVerifiedInbound`, `src/api/open-ranking/inbound.js`). `total` is the live count from the same scan — it can drift from `/stats/pubkey`'s batch-written `verified*Count` properties between recomputes (ADR ore-parity/0002 Option C, deliberate).
- **Search** → **Meili**: ranks by the owner's `wot_rank_<ownerSuffix>` column (`ownerSuffix = getOwnerAssistantPubkey().slice(0,8)` — the runtime SBA-pubkey helper, never hardcoded) via `nostr-search-api` with `sort=wot_rank_<ownerSuffix>:desc`; `rank` floors to 0 for unscored profiles. This is the kind-30382 → Meili read of §27, keyed to the owner's own delegated suffix.

The two stores key a PoV by **different pubkeys** — Neo4j cards by the human's **main pubkey** (`observer_pubkey`), Meili columns by the **delegated-key suffix** — which is the open seam recorded in worksheet **W13**.

**Personalized `graperank-personalized`** (stats only): the request `pov` is used directly as the Neo4j `observer_pubkey`, served **only for a provisioned PoV** — `isPovProvisioned(pov)` = (`pov === owner`) OR a `NostrUserWotMetricsCard {observer_pubkey: pov}` exists. An unprovisioned `pov` returns **`422`** with an `X-Reason` that explains the unavailability and names the endpoint's default global algorithm (the `pov not provisioned:` prefix is kept for log continuity), never a silent fallback to the owner view (the architecture-invariant rule: a global answer must not be presented as the caller's personal one). Upstream contract draft: `protocols/upstream/ore-01-pov-unavailable.md`.

### Conventions (ORE-00, as-built)

64-char-lowercase-hex pubkeys (npub rejected → `422`); `application/json` in/out; `Access-Control-Allow-Origin: *` on every response incl. errors; errors via HTTP status (`400` malformed JSON, `413` batch over the `/rank/pubkeys` 1000-pubkey provider max, `422` validation/algorithm/pov) + a human-readable `X-Reason` header; no `ttl` (dropped, ADR 0004); a `pov` sent to a global algorithm is **ignored**. Reads are synchronous → success is always `200` (no `202`/`Retry-After`). **`OPTIONS` preflight returns a `2xx` (204) via the platform's global CORS**, not a strict ORE-00 `200` — a documented cosmetic deviation (a strict-200 shim is a deferred follow-up). The outbound search call is bounded by `AbortSignal.timeout(5000)`.

### Security — personalized-stats enumeration oracle

The `graperank-personalized` **stats** path is an **unauthenticated provisioning-enumeration oracle**: a caller distinguishes provisioned (`200`) from unprovisioned (`422`) POVs, enumerating the instance's customer set. Acceptable on staging (test data); **it MUST be gated (ORE-A/NWT auth or a self-only check) before any production promotion.** Tracked in worksheet **W12**. The global algorithms and the global-only search carry no such oracle.

### Deferred

- **Personalized search** (`graperank-personalized` on `/search/pubkeys`) — needs a server-side **main→delegated PoV resolver** to bridge the two stores (worksheet **W13**); planned as `open-ranking` Story 3.
- **ORE-A / Nostr Web Token (kind 27519) auth**; the remaining ORE endpoints (`/recommend/pubkeys`, `/compromised/pubkeys` — unplanned); a standard PoV-availability mechanism / upstream ORE proposal (W12).

### Deployment

Live on **`staging.brainstorm.world`**: ORE-01 + ORE-02 via [PR #318](https://github.com/nous-clawds4/tapestry/pull/318) (2026-06-18, merge `c7f120e3c`); ORE-05 via [PR #322](https://github.com/nous-clawds4/tapestry/pull/322) (2026-06-19, merge `dfe55b3af`). Both PRs are on this repo's pre-move address, `nous-clawds4/tapestry`: PR numbers restarted at #1 on `github.com/nousclawds4/tapestry` after the move of 2026-10-23, so these links stay where the PRs live, and the merge commits are in this repo's history. **Also live on production (`tapestry.brainstorm.world`)** — the earlier "not on production" hold was resolved when ADR `open-ranking/0005` shipped the personalized-stats gate OFF by default (W12 gates *opening personalization*, not the global surface); both instances verified serving the ORE surface 2026-08-15. Sources: ADRs `engineering-team/decisions/open-ranking/0001`–`0002`; book `engineering-team/audits/open-ranking/`; worksheet W12/W13.

---

## 29. A Node's Content and Its Copies: tapestryValue, tapestryCache and the Tapestry LMDB

*Titled "Derived-JSON Store: tapestryKey and the tapestry-store LMDB" until 2026-12-01.*

> **Status: the model is ratified, and almost none of it is built.** "The model" below was ratified in two steps: on 2026-12-01 (ADR tapestry-lmdb-protocol/0001), and, for what a Word is and what a validation node judges, on 2026-12-04 (ADR tapestry-lmdb-protocol/0002). A running instance still does what "What an instance does today" describes, and "Obligations" says what each part of the model is missing.

Separate from strfry's internal LMDB event store (§4), the control panel keeps its **own** application-level LMDB key-value store, the [`lmdb`](https://www.npmjs.com/package/lmdb) npm package. This is the **Tapestry LMDB**, which the code calls the tapestry-store. It is unrelated to strfry's LMDB beyond both happening to use the LMDB library. This section says what a node's content is, where it and its copies live, which copy counts, and what that store holds. It also says what a Word is, and what a validation node judges.

### The model (ratified)

**Two names.** A node has content of its own, and the instance may keep a copy of it that the graph can rebuild.

| Name | What it is | Where it lives |
|---|---|---|
| **tapestryValue** | A node's own content, in the format its validation node gives. A validation node is the node that says what a valid element of a concept is, and a concept's JSON Schema is one. A node is a Word if and only if its validation node is a JSON Schema, and a Word's tapestryValue is JSON. A node whose validation node checks a file, such as a JPEG, is not a Word, and its tapestryValue is the file. | On the node, in its `tapestryValue` property, when it is small. In the LMDB's value table when it is large. Nowhere, when the graph already holds everything it would say. A value kept outside both stores, behind a property such as a URL, is not ruled out: that is story 3's to ratify, with the pointer. |
| **tapestryCache** | A copy the graph can rebuild, such as a Word's fuller JSON with the lists and context computed from the graph. | Always in the LMDB's cache table. It is never the only copy of anything. |

- `tapestryJson` means either one when the format is JSON, and `tapestryValueJson` and `tapestryCacheJson` say which. Another format follows the pattern: `tapestryCsv`, `tapestryValueCsv` and `tapestryCacheCsv`.
- The Neo4j property is `tapestryValue` for every format.
- A node's name is a property of its own, `name`, and not its tapestryValue.

**What a Word is.** A node is a Word if and only if its validation node is a JSON Schema. A validation node gives the format of an element's tapestryValue, so a tapestryValue need not be JSON: it can be a JPEG, a video, a CSV or any other file. A node whose tapestryValue is a file is not a Word. It is still an element of a concept, as a Word is: a JPEG is an element of a concept whose validation node checks JPEGs.

- **A validation node** is the node a validation thread starts from. The type of the edge that joins it to its concept's header names its method, when it names one, and the method gives the format. A JSON Schema, joined by `IS_THE_JSON_SCHEMA_FOR`, gives JSON.
- **A node has one format.** An element has a validation node from each concept whose class thread reaches it, so most elements have several. A node is a Word when its validation nodes are JSON Schemas. A node whose validation nodes give two formats can't be valid, since its one tapestryValue would have to fit each of them.
- **A node that no concept reaches is not a Word,** whatever it holds, since no validation node gives it a format. That is so of a tag or a change entry, which is part of a letter or of the history and not an element, and of a person node, a placeholder or an item imported before its concept, while no concept reaches it. Each becomes a Word when a concept whose validation node is a JSON Schema reaches it.
- **Only a Word has a tapestryJson.** The tapestryValueJson and the tapestryCacheJson are a Word's. A node that isn't a Word has a tapestryValue in its own format, and no tapestryJson. A Word owes the cache table its tapestryCacheJson: every Word has one, and that is the default the exceptions may relax (ADR graph-operations-first-slice/0020a, Decisions 2 and 4). A node that isn't a Word owes the cache table no JSON, and the derive step builds none for it.
- **A concept whose elements aren't Words has no JSON Schema as a validation node,** since a JSON Schema would make its elements Words. So rule 11's one active JSON Schema (§10) and the eight core nodes (§9) are a concept's whose elements are Words. What such a concept has in their place is open (below).

**One schema, two documents.** A concept's JSON Schema describes a Word's full document: its `word` block, a section for each concept it is an element of, and its `graphContext` (ADR graph-operations-first-slice/0020a; §10, rule 4). That document is the Word's tapestryCacheJson. A Word's tapestryValueJson is the same document without the sections computed from the graph, and it is judged with those set aside.

**Which copy counts.** One piece of data, such as a dog's breed, can be in a Neo4j property, in the tapestryValue and in the tapestryCache at once. A node's state says which copy counts, and every other copy is rebuilt from that one.

| State | What it is | The copy that counts |
|---|---|---|
| **Packed** | JSON has been imported from an outside source, such as a nostr event, and has not been unpacked. | The tapestryValue. Any properties the node has are copies. |
| **Expanded** | The working state. A node made on the instance starts in it. | The Neo4j property, for a field that is one. The tapestryValue, for any other field. |
| either | | Never the tapestryCache. |

- **Unpacking** takes a node from Packed to Expanded. It writes each marked field from the JSON to its property, and from then on the property counts.
- A state belongs to a node. One element of a concept can be Packed while another is Expanded.

**What a validation node judges.** A validation node judges the element's whole Neo4j node, and not only its tapestryValue: the tapestryValue, the tapestryCache and the node's other properties. Each node validates, as a whole, against each of its validation nodes. A validation node belongs to a concept and a state belongs to a node, so a validation node says what each state requires, and each node records which state it is in (how is open, below). A Word's JSON Schema says what each state requires with what it already has: its schema, its property tree and the concept's marks.

| A Word's state | What its validation node requires |
|---|---|
| **Packed** | The tapestryValue fits the schema, judged with the sections computed from the graph set aside. Properties are optional, and any that exist are copies. |
| **Expanded** | Each marked field is on the node, with the type its property node gives, and is the copy that counts. Every other field is in the tapestryValue, which counts for it. Read together, the copies that count make a document that fits the schema, judged with the computed sections set aside. |
| either | The fully realized tapestryCacheJson fits the schema. |

- **The type a property node gives** is its `property.type`, the JSON type: string, number, integer, boolean, object or array. A marked field with no value has no property, since Neo4j stores no null, and whether the field may be left out is the schema's to say.
- **A property that isn't a marked field,** such as `name`, is one a validation node says nothing of yet. How it would is open (below).
- **What a validation node that isn't a JSON Schema requires** is open (below).

**Which fields are properties.** A field is a Neo4j property when its concept marks it (`graph mark-field`), and the property is named `<concept key>_<field name>`, as in `dog_breed` (ADR graph-operations-foundation/0005). On an Expanded node that property is the copy that counts, where ADR 0005 made it a copy of the JSON's value. A field that can't be a Neo4j property, such as an object or a list of objects, stays in the tapestryValue in both states.

**What the LMDB holds.** Two tables in the one store, both keyed by tapestryKey, so a node can have an entry in each.

| Table | Holds | Backed up | A rebuild |
|---|---|---|---|
| **the value table** | Values that exist nowhere else: a tapestryValue too large for its node. | Yes | Never overwrites or drops an entry. |
| **the cache table** | Copies the graph can rebuild: the tapestryCache. | No | May overwrite or drop any entry, at any time. |

- Which table an entry goes in follows whether it is the only copy, not its file type. A large JSON that is still Packed can't be rebuilt from Neo4j, so it goes in the value table.
- The value table is part of the self, with Neo4j. The cache table is the subordinate cache (§30).

The decisions, what they weighed and whose words each statement is are in ADR tapestry-lmdb-protocol/0001 and, for what a Word is and what a validation node judges, ADR tapestry-lmdb-protocol/0002.

### What an instance does today

Almost none of the model is built. What is: a concept marks a field as a Neo4j property and the property is named as the model says, and a concept's schema describes a Word's full document. Three facts about today bear on what a Word is and what a validation node judges:

- **Every validation node is a JSON Schema,** so every node that has one is a Word. Of firmware's fourteen relationship types, `IS_THE_JSON_SCHEMA_FOR` is the only one that joins a validation node to a concept's header, and JSON Schema is the only method the code checks. Firmware also names a kind of validation node for images, `image-validation-script`, and ships none.
- **The derive step picks a deriver by a node's labels, not by its concepts** (`pickDeriver` in `src/lib/tapestry-derive.js`). It gives a Word's JSON, a `word` block and a `graphContext`, to any node with one of seven labels, `Set`, `Superset`, `ListItem`, `ListHeader`, `ConceptHeader`, `JSONSchema` and `Property` (`src/lib/derivers/index.js`), whatever concepts reach it, and no JSON to a node with none of them.
- **Nothing judges a node's properties against its concept.** The rule `element-fits-schema` judges a node's JSON, and `graph map-fields` corrects each marked property from the JSON (ADR graph-operations-foundation/0005).

The paragraphs below describe the store as it runs.

**Where it lives.** `src/lib/tapestry-store.js` opens a singleton LMDB at `storePath()`: `TAPESTRY_LMDB_PATH` when set, else `<BRAINSTORM_BASE_DIR>/tapestry-lmdb`, which in a container is `/var/lib/brainstorm/tapestry-lmdb`, on the `tapestry-data` volume (§4), its folder made mode 0700 when the store makes it (one already there keeps its own mode), compression on, 256 MB map (ADR tapestry-lmdb-protocol/0003 Decision 1 and Amendments 1 and 2). So the store outlives a recreated container. Before story tapestry-lmdb-protocol #5 it was at `~/.tapestry/lmdb`, which no volume held. At its first open with `TAPESTRY_LMDB_PATH` unset, the store takes in that legacy store's entries, each one whose key it lacks, in one transaction, and renames the old folder aside to `lmdb.moved-<UTC time>`; it deletes nothing, puts nothing over an entry it holds, and leaves an old folder it can't read where it is (Decision 2). It has one table today. Everything the derive step writes there can be rebuilt, by a derive pass when one is run. Nothing runs one on its own, with one exception: an instance set to install firmware at start (`TAPESTRY_FIRMWARE_ON_BOOT`, off by default) runs the install, whose last pass derives, at each start once the control panel answers, unless the instance reads as installed and the boot script's own marker holds the active version. The offload, below, is the exception to "can be rebuilt": an entry it wrote holds a `json` tag's content, and "Whose content is lost", below, says what else does.

**Keying — the `tapestryKey` node property.** Each Neo4j node carries a `tapestryKey` (a v4 UUID, assigned once and never changed) that **is** the LMDB key, and the label `TapestryNode` (§6). **Every node gets both when it is made**: each statement that makes a node applies `keyNode(v)` (`src/lib/tapestry-key-cypher.js`) — the label and a `randomUUID()` key where either is missing, writing nothing on a node that has both — and the shell and APOC loaders carry the same text written out (graph-operations-foundation ADR 0003 Decision 8; `test/operations/lifecycle/tapestry-key-paths.test.js` checks every path). Nodes from before that get theirs from `lifecycle migrate --migration tapestry-keys`, which then adds the uniqueness rule `tapestry_key` on `TapestryNode.tapestryKey` and the index `tapestry_node_uuid` on `TapestryNode.uuid` (OPERATIONS.md §17); keys already held by more than one node are left alone, with the rule, for the owner to decide. `POST /api/tapestry-key/initialize` and the firmware install's stamping (`src/firmware/install.js`) stay, and find nothing to stamp once every path sets keys. Stored values are envelopes: `{ updatedAt, rebuiltFrom?, data }`. A companion `tapestryJsonUpdatedAt` timestamp is written back onto the node whenever the LMDB entry is (re)written.

**The `lmdb:` pointer convention.** Any string property value may hold either the inline value **or** a pointer of the form `lmdb:<tapestryKey>`. `src/lib/tapestry-resolve.js` (`isLmdbRef` / `toLmdbRef` / `resolveValue` / `resolveDeep`) resolves these transparently server-side; the client does the same via `ui/src/utils/lmdb.js`, which fetches `/api/tapestry-key/:key`. A reader gets the data whether it is inline or offloaded — so **resolve through this layer rather than reading a raw property**, since you cannot assume which form a given node uses. A pointer is only as safe as the store behind it: see the offload, under "Write / derive path".

**Write / derive path.** `src/lib/tapestry-derive.js` computes derived JSON per node and calls `store.put(node.tapestryKey, data, …)`, then stamps `tapestryJsonUpdatedAt`. The "offload" endpoints (`POST /api/tapestry-key/offload`, `/offload-all`) took an inline `json`-tag value, wrote it into LMDB under the parent event's `tapestryKey`, and replaced the tag value with the `lmdb:` pointer; they now refuse every caller (below). The full API surface (`status` / `initialize` / `get` / `put` [closed 410] / `offload` [closed 410] / `resolve` / `derive`) lives in `src/api/tapestry-key/index.js`. All async `store.put` writes must be awaited before the node timestamp is written or the response is sent (regression-guarded by `test/tapestry-key-put-await.test.js`). **Don't offload, on any instance** (ADR tapestry-lmdb-protocol/0001, Decision 9 and Amendment 2).

- **What it did.** The offload moved a `json` tag's content out of Neo4j and into the store.
- **What its routes do now.** Both offload routes refuse the owner, admins and direct-local callers alike: they answer 410, say the offload is closed, and change nothing, whatever body the app's parsers accept. Anyone else is turned away first, as before, with 401 or 403. A body the parsers refuse gets their 400, 413 or 415 ahead of both, from anyone, as on any route. The routes keep their paths and their entries in the route table, and stay registered ahead of `POST /api/tapestry-key/:key` (`src/api/tapestry-key/index.js`), which would otherwise take a request to either. The buttons that called them are gone: "Offload" on a node's Overview page, and "Offload N tags" on the Dashboard. The old built interface under `public/kg/` still has both (OPEN.md row 68), and the routes refuse it as they refuse anyone. Both pages still say whether a `json` tag is inline or offloaded (story tapestry-lmdb-protocol #4), and that the node's next derive writes over an offloaded tag's entry. What the offload becomes is open (below).
- **What the next derive does.** It writes its own document over that entry, under the same tapestryKey. It carries the offloaded JSON across only when that JSON has a `word` block (`src/lib/derivers/word.js`, and `set.js` in the same way).
- **What a write does after it commits.** `graph update-node`, `create-element` and `add-to-concept` each derive the node they wrote again once the change commits, from the graph: the node's json tag, not its stored entry, and one `store.put` (`refreshFromGraph` in `src/lib/tapestry-derive.js`; ADR tapestry-explorer-change/0020 Decisions 1 and 2). When the stored entry carries that deriver's `derive:` stamp, the node's `tapestryJsonUpdatedAt` equals the entry's `updatedAt`, and the derived JSON matches what is stored (ignoring only `graphContext.derivedAt` and `graphContext.parentJsonSchemas[i].lastValidated`), `refreshFromGraph` skips both `store.put` and updating `tapestryJsonUpdatedAt`, leaving the node and stored entry untouched. When any of the three doesn't hold, it writes both, so a repeat also retries a refresh whose date write on the node failed. The entry stays as it is when the node's json tag is an `lmdb:` pointer, or when the derive step did not write it, since it may then be the only copy; a derive that fails also leaves it. `update-node` and `add-to-concept` then answer `cacheOutOfDate: true`. `import file` does the same for each node it made or changed and each node at either end of a relationship it added, removed or restored, and names in `cacheNotRebuilt` each it kept or could not rebuild (story firmware-from-file #4; ADR firmware-from-file/0003). The six property operations, `add-property`, `update-property`, `remove-property`, `set-schema`, `enumerate` and `unenumerate`, do it for the concept's property nodes, JSON Schema node, property tree graph and Properties Set, each when the write changed it, and for the *property* concept's superset when a property node was made or taken out; a write that puts the Properties Set in order (its label, its link under that superset, or a property already there made its element) takes in that superset and every property node; a write that changed none of these refreshes them all, so a repeat retries one that failed. `remove-property` made again is the exception: it answers `already-gone` and refreshes nothing, so after a removal the retry is `set-schema` with the concept's JSON Schema. All six answer `cacheNotRebuilt` the same way, with `cacheOutOfDate` true when it names any (ADR word-property-nodes/0001 Decision 5 and Amendment 1). `create-concept` does it, and answers so, for its eight core nodes, the three property nodes it makes and the *property* concept's superset; made again it answers `already-exists` and refreshes nothing, so the retry is `set-schema` with the concept's JSON Schema, for the nodes that operation refreshes (ADR graph-operations-first-slice/0132). `update-concept` does it, and answers so, for each node it changed: the header and the core nodes a rename changed, and the property nodes that follow the rename; a call that changes nothing refreshes all the concept's core nodes and property nodes, so a repeat retries one that failed (ADR graph-operations-first-slice/0133). A new singular name also reaches the concept's elements, whose JSON holds it ("gadget: spoon"): each that followed it is refreshed too, and a call that gives the name the concept holds refreshes those whose stored name is still behind (ADR graph-operations-first-slice/0134).
- **What a write answers when its commit can't be confirmed.** A graph write answers 500 `outcome-unknown`: the change may or may not be saved, so look in `graph history` before trying again. None of the steps above run then. It isn't `failed`, which says the operation failed, and no operation lists it among its refusals (ADR graph-operations-foundation/0004 Amendment 3, Proposed). A `lifecycle migrate` run of `installed-firmware-list`, which writes through `seed-firmware`, ends as `failed` instead, and its error says the change may or may not be saved.
- **What a recreated container does.** It keeps the store, which is on the data volume. Before story tapestry-lmdb-protocol #5, when no volume or backup held the store, a recreate lost it.
- **What a backup does.** `lifecycle backup` carries the whole store, every entry, as a compacted copy (`tapestry-lmdb/data.mdb`) taken in the same offline window as the graph's dump, so the graph and the store in one backup are as of one moment; its manifest and answer give the entry count (`holds.storeEntries`). `lifecycle restore` puts a backup's store in place of the live one, every entry or none, after the graph's load; its safety backup carries the store as it was. A backup taken before #5 holds no store, and restoring it leaves the store as it is and says so (ADR tapestry-lmdb-protocol/0003 Decisions 3–4; OPERATIONS.md §16).
- **Whose content is lost.**
  - **A node whose signed letter is in the instance's own relay** has there the JSON as the letter has it. What the graph changed since the letter is not there: a graph write changes the node and signs nothing, and the letter differs from the node until `export nostr` sends a new one (§11). Those changes are in the offloaded entry, and, where the write recorded them, value by value in the graph's change entries, from which nothing rebuilds a node today.
  - **A node with no letter** has its JSON nowhere else.
  - **A node whose letter is not in the instance's own relay,** such as one `import nostr` made from another relay, has it nowhere else on the instance, since that import keeps nothing in the relay (§6). The relay it was read from may still hold its letter.
  - **Outside Neo4j, the LMDB and the relay,** the firmware's files can give the JSON of one of the firmware's own nodes, as the firmware has it, and a backup has the JSON of each node whose `json` tag was inline when the backup was made, as it was then, and, in a backup taken since story tapestry-lmdb-protocol #5, the store's entries as they were then. None has what was changed on the instance since.

**Relationship to the protocol (§5, §8).** Node content is still *specified* in the event's `json` tag (word-wrapper format); the tapestry-store is a **local storage optimization** over that content, not a wire-format change. a-tag addressing and the `json`-tag spec are unaffected.

**The `tapestry:` reference.** `tapestry:<tapestryKey>` names the node in this graph that has that key, written as the graph stores it, in lowercase (ADR graph-rules/0002). It has two uses. In markdown a graph holds, it is a link's destination, as in `[concept header](tapestry:<tapestryKey>)`, beside `nostr:naddr1…` for a node with a letter; a renderer resolves it with `graph resolve` and shows the link's text. As a field's whole value, it is one of the allowed values of a field an `ENUMERATES` ends at (§6; ADR graph-operations-first-slice/0019), which the rule `enumerated-value-allowed` checks when an element write stores it; a renderer is to show its target's name. Keys are random per instance, so on another instance either form names no node, unless that instance was restored from this one's backup: the reference is dead there, never wrong. It is not a wire format: `export nostr` (§11; ADR graph-operations-first-slice/0034 Decision 7) rewrites each one in the letters it signs, never in the graph. It finds inline links, images, autolinks, and reference definitions with the references that use them, with a CommonMark parser (`src/lib/markdownLinks.js`, micromark), so a link in a code span or block is left as it is. A link becomes `nostr:naddr1…` for its target's address, with the same text, when the target has a letter or gets one in that call, or `nostr:nevent1…` when the target's address is an event's id. Otherwise the link is dropped and its text kept (an image's alt, a reference's text with its definition taken out, an autolink the target's name), and reported. A whole value is rewritten the same way, or left out of the letter and reported. The node keeps its `tapestry:` links and values, so a later export rewrites whichever have letters by then. It is not `lmdb:` either: `lmdb:<tapestryKey>` is a storage pointer, which a reader resolves through `tapestry-resolve.js` to the value stored under that key, while `tapestry:` names a node, and a reader sees the link's text or the target's name.

**What a concept's schema describes.** A concept's JSON Schema describes a node's tapestryJson, this store's entry, in its fully realized form, which the model above names the tapestryCacheJson: its `word` block, a section for each concept it is an element of, and its `graphContext` (ADR graph-operations-first-slice/0020a; §10, rule 4). The rule `element-fits-schema` and the derive step judge it through one check, `src/operations/catalog/graph/_schemas.js`, against the concepts whose class threads reach the node, so they give one verdict; the derive step keeps a dated copy in each node's `graphContext.parentJsonSchemas`, and the rule decides when asked (ADR graph-operations-first-slice/0042). A write judges its JSON before the derive step has built the `graphContext`, so it sets aside the problems only about that. The store stays rebuildable, since every section's facts stay in the graph too, in the node's `json` tag or its properties (ADR 0020a, Decision 9, which ADR tapestry-lmdb-protocol/0001 makes permanent for the cache table).

**Where the instances stand (2026-12-01).** Three instances were read that day (ADR tapestry-lmdb-protocol/0001, fact 6 and Amendment 1). On each, every node with an address (a `uuid` or an `id`) has a `tapestryKey`, no `json` tag is offloaded, and no such node has an entry in the store (`GET /api/tapestry-key/status` and `/offload-status`). So every `json` tag there is inline in Neo4j, and no `json` tag's content sits in a store as its only copy.

### Obligations (binding; not yet built)

**These are requirements the system must grow into. None is fully met today.** Each carries its current status.

- **No only copy goes into the LMDB until the store is safe.** Before the first entry is written to the value table, the LMDB is on the data volume, and `lifecycle backup` and `restore` carry the value table. Until then nothing is written to the LMDB as its only copy.
  *Status: half met. The store is on the data volume, and `lifecycle backup` and `restore` carry it whole (story tapestry-lmdb-protocol #5, ADR 0003); the value table is not built. The offload routes, which moved a `json` tag's content into it, refuse every caller (story tapestry-lmdb-protocol #4). What else holds the content of an entry an earlier offload wrote is under "Whose content is lost" (above), and no instance read has such an entry (above).*
- **Two tables.** The store keeps values that exist nowhere else apart from copies the graph can rebuild.
  *Status: one table, the store's root database, which holds the derive step's documents.*
- **A rebuild touches the cache table only.** The derive step, a derive pass, seed-firmware's cache refresh, the tapestry publish hook and the cache operations write and remove entries in the cache table, and the code that clears or rebuilds the cache can reach no other table.
  *Status: only the derive step writes to the store (`POST /api/tapestry-key/:key` is closed, 410). The two offload routes, which wrote to it too, refuse every caller (story tapestry-lmdb-protocol #4). Seed-firmware's cache refresh and the publish hook remove a node's entry before they derive it again. The cache operations (`cache get`, `check` and `rebuild`) aren't built.*
- **`tapestryValue` holds content, and the name is in `name`.** Names leave `tapestryValue`, and the reads with them, before any content is written there.
  *Status: `tapestryValue` holds a node's name on the nodes that the graph operations, `import nostr` and `lifecycle seed-firmware` make (§6), and reads take a name from it first. A Word's content is in its `json` tag (§8).*
- **Each node records its state, and unpacking makes the property the copy that counts.**
  *Status: no node records a state. Every write treats the JSON as the source, and `graph map-fields` corrects each marked property to match it (ADR graph-operations-foundation/0005).*
- **Nothing lives only in the cache table.**
  *Status: met for what the derive step writes, since every section's facts are also in the node's `json` tag or its properties. An entry an earlier offload wrote doesn't meet it, and the offload routes now refuse.*
- **The derive step builds a tapestryJson for each Word, and for nothing else.**
  *Status: it picks a deriver by label, and gives a Word's JSON to any node with one of seven labels, whatever concepts reach it.*
- **A validation node judges the whole node, as its state requires.**
  *Status: the rule `element-fits-schema` judges a node's JSON, `graph map-fields` corrects each marked property from the JSON, and no node records a state.*

### Deliberately open

Not yet decided. Each is the owner's to answer (ADR tapestry-lmdb-protocol/0001, Decision 13, and ADR tapestry-lmdb-protocol/0002, Decision 11).

- **How a node records its state.** Packed and Expanded can't be told apart by looking, since a node can hold both a JSON and properties.
- **What "large" is,** and the ceiling for one value in the LMDB, which is to be set by measuring.
- **Other people's nodes:** whether a node made from someone else's letter stays Packed for good.
- **The migration.** Names leave `tapestryValue` first (above). The rest is open: how and in what order each Word's JSON moves in from its `json` tag, and whether a letter's `json` tag stays as the record of what was received.
- **The state of the nodes that already exist,** when states are first recorded.
- **The instance's sections beside someone else's letter** (`tapestryOwnSections`): whether they are that node's tapestryValue, or stay a property of their own.
- **`name` and `word.name`:** which one counts on an Expanded node.
- **What an Expanded node's tapestryValue holds:** the whole document, or only the fields that can't be properties.
- **The offload routes:** closed for good, or turned into a write to the value table. Until the owner decides, both refuse every caller (story tapestry-lmdb-protocol #4).
- **The name "the value table".**
- **Concepts whose elements aren't Words:** what a validation node that isn't a JSON Schema holds and requires, and whether one serves every image concept or each has its own; where such a concept's superset sits, if not under `word`'s; and whether a file's node has properties of its own beyond its tapestryKey, or everything said about it is in a Word that points at it.
- **What such a concept has in place of the eight core nodes,** and so what rule 11 says of it.
- **Firmware's `image`, `image-type` and `image-validation-script`:** whether `image`, whose elements are Words that describe an image by its path or URL, stays so, or gives way to a concept of image files.
- **A tapestryCache for a node that isn't a Word,** in a format of its own, such as a smaller copy of an image.
- **What a validation node says of a property that isn't a marked field,** such as `name`, and whether it says anything of a node's labels.
- **The states of a node that isn't a Word,** since Packed and Expanded are about a JSON and its properties.
- **Labels:** whether a Word, or a concept, is a Neo4j label.
- **A node whose validation nodes give two formats:** whether it counts as a Word until it is reconciled, and what reports it.
- **A validation node whose edge names no method,** such as one joined by the owner's generic `IS_THE_VALIDATION_NODE_FOR`: what format it gives, and so whether the elements it judges are Words.

How a node points at a value in the LMDB is ratified separately, in story 3 of the epic `tapestry-lmdb-protocol`.

---

## 30. The Self and Its Stores

**Tapestry is, first and foremost, a local-first personal knowledge graph.** The same data may live in several stores at once — Neo4j, the tapestry LMDB, local strfry, and external homes such as nostr relays or the filesystem. This section defines **which store holds the self**, and what each of the others is for. It governs the *identity* axis; it does not change any wire format. Which *key* speaks for the self is **§31**'s subject.

### The ontology (ratified)

| Store | Role | Notes |
|---|---|---|
| **Neo4j** | **The definitive "me."** | Complete, and mortal. A Neo4j backup restores the self in full while the LMDB holds no value that exists nowhere else: no entry in its value table, and today, when it has no such table, no offloaded `json` tag (§29). That was so on the three instances read on 2026-12-01. Once the value table holds an entry, a backup of the self is the graph and the value table together. A `lifecycle backup` already carries both: the graph's dump and the whole store, as of one moment (story tapestry-lmdb-protocol #5). |
| **tapestry LMDB, value table** | **Part of the definitive "me," with Neo4j.** | Values that exist nowhere else; see §29. *Decided, not built: today's store has no value table.* |
| **tapestry LMDB, cache table** | **"Me," but a subordinate cache** — never a co-equal seat of self. | Derivable from Neo4j; see §29. *Today the whole store is this.* |
| **Signed nostr events** | **"Letters"** — authored by me, or received from peers. | The proof / communication / durability axis, **not** the identity substrate. |

**Derivability ≠ identity.** Events sit at the bottom of the *derivation* stack (events → graph → cache), but that does not make them the seat of self. A letter is derivable from me; a letter is not me. The derivation axis and the identity axis are different axes.

**Publishing is optional to selfhood.** A Neo4j write that is never published is a private thought; signing and publishing an event is writing and mailing a letter. A Tapestry instance may in principle operate without ever signing a single event. Consequently, unpublished state is **mortal and box-bound** — durability is provided deliberately (backup), never assumed.

**The asserted core.** The minimal full representation of the self is **"me minus everything recomputable."** Recomputable material includes (non-exhaustively):

- derived / implicit relationships, re-materializable from event structure and the normalization rules (§5–§6, §10);
- WoT scores (GrapeRank / influence / verified counts), recomputable from the follow / mute / report graph;
- JSON Schema documents, recomputable from a full property tree;
- everything in the tapestry LMDB's cache table, by definition (§29). Nothing in its value table can be recomputed from the graph.

This boundary is load-bearing: it scopes what a backup must preserve losslessly, and it bounds what a rebuild may legitimately touch.

### How this relates to principles 1–3

The architecture invariants in `CLAUDE.md` — POV-first, decentralized-first, filter-at-view-time — are **not repealed**. They continue to govern the **event and social axis unchanged**:

- Accept **all** signed events. Publication is never gated at write time, and this section grants no license to reject events from unknown or untrusted authors.
- Trust filtering stays at **read time, per POV**. There is still no global "the view."
- A trusted peer's incoming event is often more authoritative than the local graph's current belief — that is what learning from peers *is*. It **updates** the brain; it does not replace the brain as the seat of self.

On a multi-tenant instance, "me" is the **owner-POV slice**, not the whole database (§27). The ontology as stated targets the single-owner personal deployment.

### Obligations this creates (binding; not yet enforced)

**These are requirements the system must grow into. None of them is enforced today.** Each carries its current status; as the `self-ontology` epic lands, these statuses change.

- **Provenance taxonomy.** Every node and edge is exactly one of: **asserted / locally-authored** (precious — survives every rebuild), **event-projection** (disposable — re-derivable from the local event archive), or **peer-received** (recorded, trust-weighted per POV).
  *Status: no provenance marking exists. Representation, migration, and writer discipline are deferred.*
- **Non-destructive rebuild invariant.** No pipeline — strfry→Neo4j import, the stream-consumer ETL, normalization, firmware reinstall (including `tapestryKey` re-initialization), reconciliation, or dev tooling — may destroy locally-authored state. The same holds for an entry in the LMDB's value table, and the store's own pipelines join the list: the derive step, a cache rebuild, and a wipe of the store's directory (§29). **Interim rule until provenance exists: treat any state a rebuild cannot reproduce as precious by default.**
  *Status: not enforced; the risk surfaces above are unaudited. The value table isn't built (§29).*
- **The LMDB's three roles.** One store, three non-overlapping purposes: **the home of large values** — the value table, part of the self (§29); **primary / ongoing** — a compact low-latency cache, lossy and partial *by right*; **secondary / intermittent** — a full lossless serialization produced for backup. The value table and the cache table tell the first from the second. The cache and the serialization must be **distinguishable**, so a cache entry is never mistaken for backup-grade data (§29).
  *Status: only the cache exists; live instances report `derived: 0`. The value table and the serialization mode are unbuilt.*
- **Coverage.** A set of derived documents **covers** the graph iff every node and edge is losslessly represented in at least one document and the set reassembles the graph exactly. **Coverage is distinct from normalization:** the normalization rules (§10) guarantee the graph's internal consistency, not the completeness of the deriver set.
  *Status: today's derivers cover only concept-graph labels (Set, Superset, ListItem, ListHeader, ConceptHeader, JSONSchema, Property) — not the NostrUser / FOLLOWS / MUTES / REPORTS / TAGS social graph.*

### Deliberately open

Not yet decided. These are this epic's deferred work, not omissions:

- **Provenance representation** — property, label, or separate ledger — plus migration of the existing graph and per-write-path writer discipline.
- **Backup mechanics** — encryption scheme; **key custody** (the key protecting the self's backup must survive *outside* the self); chunking against relay event-size limits; manifest and reassembly design; relay choice; retention and rotation.
- **Serialization-mode marking and run manifests** — the *requirement* that modes be distinguishable is ratified above; the design is not.
- **The "normalization ⇒ covering" conjecture** — that error-free normalization makes a concept-graph covering achievable is considered plausible and is **deliberately deferred, not assumed**.

The **shape** of the backup pipeline is ratified — a lossless serialization, encrypted and chunked into nostr events, stashed on a mirror relay — while none of its mechanics are. Note the asymmetry this ontology forces: publishing the graph as its constituent *semantic* events is nostr-native and verifiable, but **necessarily lossy for the definitive-me**, because asserted state has no event form. "I can always reconstruct myself from my published events" is false here.

See ADR 0001 (`self-ontology`) for the ratification decision; working notes and the reasoning that produced this section live in `docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md`. ADR 0001 (`tapestry-lmdb-protocol`, 2026-12-01) amended it: the LMDB keeps values that exist nowhere else apart from its cache, and those values are part of the self.

---

## 31. The Self and Its Keys

**The Tapestry instance is its own person, and the Second Brain Assistant (SBA) pubkey is that person's key.** §30 defined which *store* holds the self; this section defines which *key* speaks for it. It governs the key axis of identity only — it defines no new tag, kind, or reader rule, and changes no wire format.

### The doctrine (ratified)

| Key | Role | Custody |
|---|---|---|
| **SBA pubkey** | **The instance's "me."** Signs the instance's own headers, brain writes, and letters; every first-person query answers `authors:[SBA]`. | Hot — created at first container startup, lives on the server. |
| **Owner main pubkey** | **The principal correspondent.** Maximally trusted, distinct in identity; letters absorbed only by explicit act (below). | Cold — interactive signing (NIP-07 / external signer); never held server-side. |
| **Customer relay keys** (multi-tenant; each customer's Tapestry Assistant) | Stated direction only, not normative — see Scope. | Server-side, per customer. |

- **The first-person rule.** Every "which events are mine?" question the instance asks — its own concept headers, its brain content, its first-person activity filters — is answered by author identity: `authors:[SBA]`. (The Owner is Tony Stark; the SBA is Jarvis.)
- **The Owner is a correspondent, not an alias.** Owner-authored events are letters *from* the Owner — privileged in trust, never conflated in identity. An owner-signed item filed under an SBA-authored header is a correspondent using the instance's concept, and it is counted as exactly that.
- **Identity attaches to the instance, not the key custodian.** In the default deployment one human holds both nsecs — "the same person" in the everyday sense. But the custodians can differ: a non-technical owner may pay an administrator — human or LLM — to run the server, and then the SBA nsec is handled by someone who is not the Owner at all. The doctrine holds unchanged in that world, which is precisely why the SBA is not "the owner's second key": it is the instance's own name.

### The external layer (unchanged)

"What does this *human* think?" is a different question from "what is in the instance's filing system?", and it keeps its own rule. External readers resolving a human's concept/DList headers follow [protocols/drafts/assistant-designation.md](protocols/drafts/assistant-designation.md): the personally-signed header governs; the SBA-authored header is the designated fallback. That specification's wire format and precedence are **byte-unchanged** by this section, and its personal-wins rule is ratified here as a **security posture**: the SBA nsec is a hot server key, the Owner nsec is cold and interactive, and a compromised server must never be able to shadow the owner's deliberate personal statements. (Assistant-designation is itself specified-not-yet-wired; its own deployment-status note governs that.) External callers name humans by their main pubkey throughout — the instance's SBA selfhood is never how the outside world addresses the human.

### Absorption (explicit, two modes)

Owner-authored letters enter the instance's brain only by an **explicit, auditable act** — never a silent identity merge. Two modes, both legitimate:

- **Re-mint** — the SBA re-signs the content as its own: first-class owned state the SBA can evolve and re-sign later (the restore-brain precedent, second-brain ADR 0008).
- **Pointer** — an SBA-authored pointer event references the original: provenance preserved, no copy drift.

The choice between them — and whether a re-mint carries a provenance link back to its source event — is made **per feature, in that feature's ADR**; this section supplies the vocabulary only.

**Ruling (tapestries #7; binds future work).** The brain-first publish hook (ADR `tapestries/0007`) imports the instance's own tapestry letters where "own" includes *owner-signed* — an eager absorption of a maximally-trusted correspondent's letters, acceptable near-term. Stage-2 letter ingest (OPEN.md #136) inherits the correction: owner letters route through the general provenance-carrying ingest lane like any correspondent's, with **no permanent "counts as me" carve-out**. Stage-2 does not exist yet; this is a ruling about future work, not a description of present behavior.

### Scope

Normative for the **single-owner personal deployment**, like §30. On a multi-tenant instance the stated *direction* — not yet built, not yet normative — is that each provisioned persona's instance-side identity is its **delegated key**: the owner's is the SBA; a customer's is their relay key (worksheet W13's resolver direction).

See ADR 0002 (`self-ontology`) for the ratification decision; the scoping that produced this section is preserved in `docs/INSTANCE_IDENTITY_DESIGN_HANDOFF.md` (superseded).

---

*This document is maintained by the development team. When making significant architectural changes, update this file.*
