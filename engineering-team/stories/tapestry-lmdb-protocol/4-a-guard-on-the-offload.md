# Story 4: A guard on the offload: both routes refuse and both buttons go, until the owner decides what the offload becomes

**Status:** Done
**Created:** 2026-12-03
**Type:** Bug
**Ledger:** `2026-12-01-offload-can-lose-node-content`
**Loom:** no task of its own. A10.54 is the parent decision task, and a memo there names the pull request once it is open (the owner, 2026-12-03).

## Background

The offload moves a node's JSON out of Neo4j. `POST /api/tapestry-key/offload` and `/offload-all` take the content of a `json` tag, put it in the Tapestry LMDB under the node's tapestryKey, and leave an `lmdb:<tapestryKey>` pointer in the tag. The Tapestry LMDB is the key-value store an instance keeps beside Neo4j (BIBLE §29).

That can lose the content, on any instance (ADR tapestry-lmdb-protocol/0001, Amendment 2, part 3):

- the store is on no Docker volume and in no backup, so a recreated container loses it;
- the node's next derive writes over the entry, and carries the offloaded JSON across only when that JSON has a `word` block.

Story 1's review found this. The rule it led to is in ADR 0001 (Decision 9, as Amendment 2 reads it): no one offloads a `json` tag, on any instance. Only the docs hold that rule today. The README and BIBLE §29 say not to offload, and the code is as it was:

- the owner, an admin or a direct-local caller can call both routes;
- a node's Overview page has an "Offload" button;
- the Dashboard has "Offload N tags", which moves every inline tag on the instance after one confirm prompt.

Nobody is known to have used it. Read on 2026-12-03, staging has 482 inline `json` tags and none offloaded, and production has 455 and none.

ADR 0001 asks for a guard, as code, ahead of the epic's builds. What the offload becomes is still open, and it is the owner's to say (ADR 0001, Decision 13, e): closed for good, or turned into a write to the value table. This story decides neither. It stops the action until he does.

**Who is affected.** The owner and the admins of every instance, who can lose content with one click. An operator who follows an older copy of the install guide, which told them to click the Dashboard's button. A script inside the container, which reaches both routes as a direct-local caller.

## User-facing description

As the owner of a Tapestry instance, I want the offload closed to everyone, me included, so that no click and no request can move a node's JSON out of Neo4j into a store that can lose it, until I decide what the offload becomes.

## Acceptance criteria

- [ ] **AC1 — Both routes refuse.** `POST /api/tapestry-key/offload` and `POST /api/tapestry-key/offload-all` refuse the owner, an admin and a direct-local caller alike.
  - The answer is a failure, never a success. It says the offload is closed, why, and where to read more (BIBLE §29).
  - Nothing changes: every `json` tag keeps its value, and the store gains no entry and none of its entries changes. That holds whatever the request's body holds.
  - Who may reach the two routes doesn't change. A caller who is not the owner, an admin or direct-local is turned away as before.
- [ ] **AC2 — Neither button offers it.** A node's Overview page has no "Offload" button, and the Dashboard has no "Offload N tags" button. That holds for the owner, an admin and anyone else, whether the instance's `json` tags are all inline, partly offloaded or all offloaded. Neither page calls either route.
- [ ] **AC3 — The pages say where a tag's JSON is, and inline is not shown as unfinished.**
  - A node's Overview page still says whether its `json` tag is inline or offloaded, and the Dashboard still counts both.
  - Inline reads as where a tag belongs: no warning colour or light, and not "still inline".
  - Offloaded reads as a caution, not as a success: the page says the content is in the LMDB and not in Neo4j, and that a backup doesn't carry it.
- [ ] **AC4 — An instance that had already offloaded still reads its tags.**
  - `GET /api/tapestry-key/offload-status` answers as before: how many `json` tags are inline, how many are offloaded, and the total.
  - An `lmdb:<tapestryKey>` pointer still resolves to its stored JSON, on the server and in the pages that show a node's JSON.
  - The test suites that cover an instance with offloaded tags (seed-firmware, its install record, search, backup and restore) still cover it, and no test runs an offload through a route to get there.
- [ ] **AC5 — The docs say what is true.**
  - BIBLE §29 and §8 say that both routes refuse and both buttons are gone. They keep the rule and why it exists, and "what the offload becomes" stays on §29's open list. No sentence says a button or a route can still move content.
  - The API reference says both routes refuse.
  - README's step 8 quotes the Dashboard as it now reads, and names no button the Dashboard no longer has.
  - The two wordings the ledger row left for whoever next changes §29's text on the offload are taken: the backup clause, and the short forms.
  - The ledger row is closed as OPEN.md's rules say, and the epic file lists this story.

## Concepts touched

None. No concept and no firmware definition changes, so no firmware reinstall is needed.

## Out of scope

- **What the offload becomes** (ADR 0001, Decision 13, e): closed for good, or turned into a write to the value table. Both routes keep their paths and their place in the route table, and refuse.
- **Bringing an offloaded tag's JSON back into Neo4j.** No instance read has an offloaded tag.
- **`POST /api/tapestry-key/:key`,** the other place besides the derive step that writes to the store. It stores what it is given and moves nothing out of Neo4j. ADR 0001's Decision 10 has it go or change with the builds.
- **The old built interface under `public/kg/`** (OPEN.md row 68). It has both buttons. Its source is not in the repo, and the Docker image leaves it out, so only a stack that serves the repo's own `public/` folder shows it. The routes refuse its buttons as they refuse any other caller.
- **The builds:** the store on the data volume and in the backup, and two tables in it.
- **ADR 0001's text.** It is accepted, and changes only by another amendment. Its Amendment 2 keeps the backup clause as the owner accepted it, and the ledger row holds the correction.
- **Production.** The change goes to staging. The owner says when it is promoted.

## Notes

- **No architecture phase** (the owner, 2026-12-03). ADR 0001 holds the rule (Decision 9 and Amendment 2), and the fix shape is the ledger row's.
- **The owner's choices, 2026-12-03:**
  - a story of this epic, not a task of its own;
  - the buttons removed and the routes refusing, not the action kept behind a switch;
  - on Loom, one memo on A10.54 once the pull request is open, and nothing before.
- **Why the routes refuse where they are.** Both paths also match `POST /api/tapestry-key/:key`, which stores what it is given. A request to either path must never be answered by that route. AC1's "whatever the request's body holds" is there for this.
- **Two suites run the real `offload-all` route today** to stage an instance with offloaded tags: `seed-firmware` (SF33) and `seed-firmware-record` (SR7). AC4's last line is for them.
- **Never run an offload on any instance to test this.** Staging is checked by reading: the status route, the two pages, and the API reference.

## Deviations

- **Implementation judgment calls** (Implementation, 2026-12-04):
  - **Inline is green.** With every `json` tag inline, the Dashboard's row shows 🟢 and green text, as its first line does when every node has a key. AC3 rules out a warning colour or light for inline; green says there is nothing to do. With any tag offloaded, the row shows 🟡 and amber, and a node's Overview page shows ⚠️ and amber: the caution colour the Dashboard already uses.
  - **One handler for both routes.** `handleOffloadClosed` answers both paths. `handleOffload` and `handleOffloadAll` are no longer exported; nothing imported them.
  - **The ledger row's body is left as written.** Its line citations were right on 2026-12-01, and some have moved since (the route table's offload entries are now at `src/middleware/routeAccess.js:477–478`). Only its Status and Done lines changed.

## Linked artifacts
- Test plan: `engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.test-plan.md`
- Review: `engineering-team/reviews/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md`

Link by path only — never record verdicts or round history in this file. Outcomes live in the review file.
