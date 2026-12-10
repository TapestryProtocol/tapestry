# ADR 0069: `lifecycle status` counts firmware concepts by the node at each address, from either install

**Status:** Accepted (the owner, 2026-12-10; open question 1 stays with the release story)
**Date:** 2026-12-09
**Reviewed:** 2026-12-09, review round 1 (PASS WITH FIXES), with its findings 1 to 3 folded into Decisions 3 and 4, Consequences and Amendment 1.
**Amended:** 2026-12-09, Amendment 2: `withLetters` and the note count the `NostrEvent` label, which a letter export nostr signs doesn't add; open question 2 answered.
**Story:** `engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md`
**Amends:** ADR graph-operations-first-slice/0037 Decision 12, its "What stays" (the all, some or none of today's reader)
**Builds on:** ADR graph-operations-first-slice/0016 (`supersetsOf`, the writes' `not-installed`), 0037 (seed-firmware, the installed-firmware graph, `seeded`), 0043 (firmware ships as pinned releases)

## Context

1. **The bug.** On an instance where seed-firmware installed firmware 1.0.0 from the repo's files, `lifecycle status`'s firmware part answered `installed: 'none'`, `conceptsInGraph: 0` of 41 and every slug `missing`, while `seeded` beside it said 1.0.0, 460 nodes. The writes that refuse `not-installed` worked. An agent reading status would run seed-firmware again.
2. **Two readers of one question.** Status counts with `readInstallState()` (`src/api/firmware/index.js`), which matches `(h:NostrEvent {uuid})` at `39998:<assistant>:<slug>` for each concept in the active manifest. Seed-firmware writes each header as a `TapestryNode` with no letter and no `NostrEvent` label (ADR 0037 Decision 10). The writes' guard, `supersetsOf` in `_concepts.js`, matches `(h:NostrEvent|TapestryNode)` at the same address, and finds them.
3. **Decision 12 kept today's reader on purpose.** Its Consequences say an instance installed by seed-firmware alone isn't ready by today's readers, and the story's "reading the installed firmware from the graph" closes that. SF9 pins `installed === 'none'` for a seeded instance. Status is the one reader an agent is told to read before changing anything (`clients/cli/skill/SKILL.md`), so this story fixes it first.
4. **`readInstallState` has other readers.** `GET /api/ready` (`src/api/firmware/ready.js`), which the brains launcher polls, and `GET /api/firmware/install-status`, which the Firmware Explorer page reads. Another task moves them onto the installed-firmware graph.
5. **What each install leaves.** Today's install signs a letter for each header, so each has `NostrEvent` and an `id`, and it records no version in the graph. Seed-firmware writes eventless `TapestryNode`s and the installed-firmware graph at `39999:<assistant>:installed-firmware`, whose `installedFirmware.version` `seeded` reads. Seed-firmware run over today's install adopts its headers and keeps their letters (ADR 0037 Decision 13, L1), so both can be true of one instance.

## Options considered

### Where status gets the count

- **Change `readInstallState` to match `NostrEvent|TapestryNode`.** One fix for status, `/api/ready` and the Firmware Explorer page. But `/api/ready` is what the launcher reads, its meaning there is "the headers are labelled `NostrEvent`", and another task is moving these readers. Rejected here.
- **Count from the installed-firmware graph's own node list.** It names every node seed-firmware wrote. After an admin removes a header, it would still list it, and status would say installed while `supersetsOf` refuses `not-installed`. It also says nothing for today's install. Rejected.
- **Count by the node at each address, with the guard's own label match.** Chosen. Status and the guard share one constant for the label match. The guard also needs each header's link to its superset, which status doesn't check, so the two can still disagree on a graph neither install leaves (Consequences).

### What version to report for today's install

- **The version the instance carries (its active manifest's).** A guess: the files may have changed since the install ran, and nothing in the graph says which version it installed. Rejected.
- **null, and the note names the carried version beside it.** Chosen.

## Decision

### Decision 1. What "a firmware concept is in the graph" means

A node labelled `NostrEvent` or `TapestryNode` at its header's address, `firmwareUuid(slug)` (which keeps the address logic), whichever install wrote it. `_concepts.js` exports the label match once:

- `FIRMWARE_HEADER_LABELS = 'NostrEvent|TapestryNode'`. `supersetsOf` and `lock` build their queries from it; their answers don't change.
- `firmwareHeadersIn(read, slugs)` → `{ present, withLetters }`, each a list of slugs in the order given, from one query: `MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid, h:NostrEvent AS letter`. A slug with no address (no assistant, or not a firmware concept) is never present. `withLetters` lists the headers labelled `NostrEvent`, the label `readInstallState` counts. A letter export nostr signs doesn't add that label (Amendment 2).

### Decision 2. Where the list of concepts and the carried version come from

Unchanged: `readInstallState()`, for its `installed` and `missing` slugs (taken together, installed first, as the list of concepts), `totalCount` and `activeVersion`. Status reads no firmware file of its own. When another task moves that list onto the installed-firmware graph, status takes it from there.

### Decision 3. The firmware part's answer

Every key stays. Three change meaning and three are added.

| Key | Answer |
|---|---|
| `installed` | 'all', 'some' or 'none', counting the concepts `firmwareHeadersIn` finds present |
| `conceptsInGraph` | how many are present |
| `missing` | the slugs not present |
| `withLetters` (new) | how many present concepts' headers are labelled `NostrEvent`, the label a node gets when an event is imported at its address, as today's install imports each header; a letter export nostr signs doesn't add it, and importing that letter does. That label is what `GET /api/ready` and `GET /api/firmware/install-status` count |
| `installedBy` (new) | `'seed-firmware'` when the installed-firmware graph exists (`seeded` isn't null); else `'install'` when any concept's header is labelled `NostrEvent` (today's install, which imports each header as an event signed with the assistant key); else null. Null whenever `installed` is 'none'. When both installs have run, `'seed-firmware'`, whichever install wrote the headers first |
| `installedVersion` (new) | `seeded.version` when `installedBy` is `'seed-firmware'`; null otherwise, since today's install records no version in the graph |
| `version`, `concepts`, `seeded` | unchanged |

`installedBy` is null when nothing is present, even if the installed-firmware graph is still there: it names what put the concepts that are in the graph, and `seeded` still reports the last seed-firmware run.

### Decision 4. The note

The first sentence gives the answer:

- "Firmware 1.0.0 is installed: all 41 of its concepts are in the graph, put there by lifecycle seed-firmware at <at>."
- "Firmware is installed: all 41 of its concepts are in the graph, put there by today's install, which records no version in the graph; this instance carries 1.0.0."
- "Firmware 1.0.0 is partly installed: 40 of its 41 concepts are in the graph, put there by lifecycle seed-firmware at <at>; missing: dog." The missing slugs are named ten at most, then "and N more".
- "Firmware is not installed: none of the 41 concepts of the firmware this instance carries (1.0.0) are in the graph; lifecycle seed-firmware installs it."
- With no assistant key: "Firmware is not installed: this instance has no assistant key, so none of the 41 concepts of the firmware it carries (1.0.0) has an address here, and nothing can be installed until it has one." Seed-firmware refuses `no-assistant` there, so the note doesn't send the agent to it.
- When seed-firmware recorded a version other than the one the instance carries, the concepts counted are the carried firmware's, and the sentence names both: "Firmware 1.0.0 is installed, and this instance carries 1.1.0: all 41 of 1.1.0's concepts are in the graph, put there by lifecycle seed-firmware at <at>; lifecycle seed-firmware updates it to 1.1.0." With some missing, "41 of 1.1.0's 42 concepts" and the missing list come before the last clause.

So `installed: 'all'` alone doesn't mean there is nothing to do. 'all' with `installedVersion` equal to `version` does; when the two differ, seed-firmware updates the firmware. For today's install `installedVersion` is null, and the note names the version carried. The `installed` description, the operation's description and the CLI skill say this.

When concepts are present with no install to name (no header labelled `NostrEvent` and no installed-firmware graph), the first sentence says neither install's record is in the graph. When `withLetters` is less than `conceptsInGraph`, the next sentence says how many of the concepts in the graph have no `NostrEvent` label, so `GET /api/ready`, `GET /api/firmware/install-status` and the Firmware Explorer page count them missing, whether or not export nostr has signed them, until those readers count the node at each address as status does (Amendment 2). The sentence about `seeded` follows, as before, without its time when the first sentence already gives it.

### Decision 5. What stays

A part whose read throws answers `{ known: false, problem }`. `readInstallState`, `src/api/firmware/index.js` and `src/api/firmware/ready.js` don't change.

## Consequences

- **Status, the guard and `seeded` agree on the graphs either install leaves.** On an instance seed-firmware installed, status says 'all', the writes find their supersets, and `seeded` names the run. After a header is removed, status says 'some' and names it, and the writes that need it refuse `not-installed`.
- **They can still disagree on a graph edited by hand.** Status counts the header alone. `supersetsOf` needs the header and its `IS_THE_CONCEPT_FOR` link to a `Superset`. With a header present and that link gone, status counts the concept and a write that needs it refuses `not-installed`; seed-firmware run again leaves the graph as it is. The same holds for a graph that has only the headers, each labelled `NostrEvent`. `readInstallState` counted the header alone before this ADR too. Counting supersets here would part status's meaning from `withLetters`' and from the readers the next task moves, so this is recorded, not fixed. The refusal names the missing superset, and `installed`'s description says a write also needs it.
- **`/api/ready` and `/api/firmware/install-status` still count only the headers labelled `NostrEvent`.** On an instance seed-firmware alone installed they still say not installed, after export nostr has signed its headers too, and so does the Firmware Explorer page. Status says so in its note. The task that reads the installed firmware from the graph closes this, as ADR 0037's Consequences said.
- **A release install.** Under ADR 0043 Decision 1, seed-firmware installs a pinned release, writes the installed-firmware graph naming it, and export nostr then signs the headers. That instance reads as `installedBy: 'seed-firmware'` through `seeded`, with no change here. `withLetters` stays 0 after the signing step, since export nostr's letter adds no `NostrEvent` label (Amendment 2). Amendment 2 also records that a release is installed by importing a firmware graph file. `installedVersion` is whatever `seeded.version` holds.
- **One query more** per status call: one read over 41 addresses.
- **Firmware reinstall required?** No. No firmware file changes.

## Open questions

1. **The form of a release's version.** ADR 0043 says the installed-firmware graph names the release by its element's address and id, and that status reports that release as the firmware version. Whether `installedFirmware.version` then holds a version string or the release's address is for the release story; `installedVersion` passes it on either way.
2. **The name `'install'`.** It names today's install, `POST /api/firmware/install`. Once seed-firmware replaces it (ADR 0043 Decision 8), that route may run seed-firmware, and `'install'` would then name only instances installed before the change. Whether to rename it then, for example to `'signed-install'`, is for the task that makes the change. *(Answered by Amendment 2, item 3.)*

## Amendment 1 (2026-12-09, at review round 1)

- **Finding 1.** A seeded instance whose carried firmware is newer read 'all' with a note naming the old version alone, and three descriptions said 'all' meant nothing to do. Decision 4 now names both versions and says seed-firmware updates it; the descriptions say 'all' with matching versions is what leaves nothing to do.
- **Finding 2.** "Status and the guard can't disagree" was too strong. Options and Consequences now say where they can.
- **Finding 3.** With no assistant key, the note says so instead of pointing at seed-firmware (Decision 4).
- **Finding 5.** The letters sentence counts "the concepts in the graph", the note gives seed-firmware's time once, and `installedBy`'s description says "whichever install wrote the headers first". The refusals that say "Install it first (POST /api/firmware/install)" stay: the words are in eleven refusals across nine files, several for an instance with no assistant key, where seed-firmware refuses too. The task that makes seed-firmware the install changes them together.

## Amendment 2 (2026-12-09)

1. **`withLetters` counts the `NostrEvent` label, and the words now say so.** `export nostr` signs a letter for a node and records it in the node's `id`, `created_at`, `sentTo` and `sentIds`, and adds no `NostrEvent` label (`src/operations/catalog/export/_record.js`). `withLetters` counts the headers labelled `NostrEvent`, as `GET /api/ready` and `GET /api/firmware/install-status` do. So on an instance seed-firmware installed and export nostr then signed, `withLetters` stays 0, and the note said those concepts had "no letter yet" and would be counted missing "until they are signed". They were signed, and those readers still count them missing; an agent could have signed them again. The count stays as it is, since it mirrors what those readers count. The words change:
   - `withLetters`' description: how many of the concepts in the graph have a header labelled `NostrEvent`, the label a node gets when an event is imported at its address, as today's install imports each header; a letter export nostr signs doesn't add that label, and importing that letter does. That label is what the two routes count.
   - The note: how many of the concepts in the graph have no `NostrEvent` label, so `GET /api/ready`, `GET /api/firmware/install-status` and the Firmware Explorer page count them missing, whether or not export nostr has signed them, until those readers count the node at each address as status does.
   - Decisions 1, 3 and 4, Options and Consequences above, `installed`'s and `installedBy`'s descriptions, the first sentence's clause for neither install's record, the operation's description, the catalog's `status` row and `firmwareHeadersIn`'s comment say "labelled `NostrEvent`" where they said "a letter". The Consequences bullet that said `withLetters` rises to all once export nostr signs a release's headers was wrong, and now says it stays 0. `firmwareHeadersIn`'s query doesn't change.
   - The label comes back when the letter is imported: an import at a node's address gives an event-less node `NostrEvent` before it merges the event (`src/api/neo4j/eventSync.js`, `src/api/normalize/helpers.js`). The note's sentence shows only while some header lacks the label, so it stays true either way, whether those readers change or the letters are imported.
2. **The name `withLetters` stays.** It is a field of a merged read that agents and the CLI already parse, and a rename would break them to fix one word. Its description says what it counts.
3. **Open question 2 is answered.** The team settled on 2026-12-09 that a published firmware release is installed by importing a tapestry graph file (the `tapestry-graph-file` format, book `firmware-from-file`). Neither the book nor the format's document is on staging yet; both are open in a pull request. ADR 0043 Decision 8 has seed-firmware install a pinned release, and this ADR's "A release install" bullet repeats it. How the file import meets Decision 8 is for that book's decision, not this ADR. When the import exists, `installedBy` should take the import's name rather than `'install'`, and `'install'` then names only instances today's install set up.
4. **What the import must write for status to name it.** Status reads the install and its version through `seeded()` in `_seed.js`, which needs all three of these, as seed-firmware writes them:
   - a node labelled `NostrEvent` or `TapestryNode` at `39999:<assistant>:installed-firmware`;
   - on that node, an `installed` property holding a JSON object, seed-firmware's mark (the import writes it itself if the file doesn't hold it; a node at that address without the mark also makes a later seed-firmware refuse `address-held`);
   - a `json` tag on that node (inline, or an LMDB reference that resolves) holding an object with an `installedFirmware` object, its `version` set and a `source.kind` naming the file, and `graph.nodes` listing the nodes it installed, each with its own `installed` record, for `changedSince`.

   Without any one of them, `seeded` is null and status says the firmware is installed with neither install's record in the graph, and gives no version. With all three, status reads the instance today as `installedBy: 'seed-firmware'` and its note says "put there by lifecycle seed-firmware": `installedBy` doesn't read `source.kind`. Status names the import only once the import's task changes `installedBy` and the note's first sentence to read it.

Open question 1 stays open.
