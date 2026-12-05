# The offload can lose a node's content, two buttons run it, and the install guide told operators to click one

**Id:** 2026-12-01-offload-can-lose-node-content
**Type:** bug
**Opened:** 2026-12-01 (`tapestry-lmdb-protocol` #1, Loom A10.54, review round 1: blocking finding 1 and non-blocking 1)
**Status:** DONE
**Done:** 2026-12-04 (story `tapestry-lmdb-protocol` #4). Both routes refuse every caller, the owner included, and change nothing, and both buttons are gone. BIBLE §29 and §8 say so, and take the two wordings below: the backup clause, and short forms that point at "Whose content is lost" and say "only" no more.

**What was seen.**

- **What the offload does.** `POST /api/tapestry-key/offload` and `/offload-all` move a `json` tag's content out of Neo4j into the Tapestry LMDB, under the node's tapestryKey, and leave an `lmdb:<tapestryKey>` pointer in the tag (`src/api/tapestry-key/index.js:255`, `:345`).
- **Who can run it, and from where.**
  - Both routes answer the owner, admins and direct-local callers (`src/middleware/routeAccess.js:475–476`, `:12`).
  - A node's Overview page has an "Offload" button (`ui/src/pages/nodes/NodeOverview.jsx:155–163`).
  - The Dashboard has "Offload N tags", which offloads every inline tag after one confirm prompt (`ui/src/pages/Dashboard.jsx:559–576`, `:695–704`). It shows whenever every addressed node has a tapestryKey and any tag is inline.
- **How the content is lost.**
  - The store is on no Docker volume and in no backup, so a recreated container loses it (BIBLE §29).
  - The node's next derive writes over the entry, under the same tapestryKey. It carries the offloaded JSON across only when that JSON has a `word` block (`src/lib/derivers/word.js:61–63`, `:65–77`, `:94`; `src/lib/derivers/set.js:31–47`, `:104` in the same way). So a volume and a backup would not be enough.
- **Whose content.**
  - A node whose signed letter is in the instance's own relay has there the JSON as the letter has it. What the graph changed since the letter is not there: a graph write signs nothing, and the letter differs from the node until `export nostr` sends a new one (`src/operations/catalog/graph/update-node.js:324–327`). After an offload those changes are in the store's entry, and, where the write recorded them, value by value in the graph's change entries (`update-node.js:331–332`; `src/operations/changes.js:150–154`), from which nothing rebuilds a node today.
  - A node with no letter has its JSON nowhere else.
  - A node whose letter is not in the instance's own relay, such as one `import nostr` made from another relay, has it nowhere else on the instance. The relay it was read from may still hold its letter.
  - Outside Neo4j, the LMDB and the relay, the firmware's files can give the JSON of one of the firmware's own nodes, as the firmware has it, and a backup made before the offload has the JSON of each node the graph then held, as it was then. Neither has what was changed on the instance since.
- **The install guide told operators to click it.** README.md's step 8 said "Click the blue buttons on each line". Story `tapestry-lmdb-protocol` #1 corrected that sentence and made BIBLE §29 say "Don't offload, on any instance". The buttons and the routes are as they were.
- **Nobody is known to have used it.** Three instances were read on 2026-12-01, and none had an offloaded tag (ADR `tapestry-lmdb-protocol/0001`, fact 6).
- **One warning exists already.** `lifecycle backup` and `restore` count the offloaded tags and warn when there are any (`src/operations/catalog/lifecycle/_jobs.js:109`, `:237`, `:420`).

**Fix shape.** A guard, which is code: both buttons go or are disabled, and both routes refuse, until the owner decides what the offload becomes (ADR `tapestry-lmdb-protocol/0001`, Decision 13, e: closed, or turned into a write to the value table). The ADR asks for it ahead of the epic's builds. Whether it is a story of that epic or a Loom task of its own is the owner's to say.

**Pointer:** ADR `tapestry-lmdb-protocol/0001`, Decision 9 and Amendment 2; `engineering-team/reviews/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md`, blocking finding 1; BIBLE §29, "Write / derive path".

**Wording the review left open (2026-12-01, its round 4; both points are optional).** They are for whoever next changes BIBLE §29's text on the offload, which the guard will.

- **The backup clause** of "Whose content is lost" (BIBLE §29; part 3 of the ADR's Amendment 2; the fourth bullet above) says a backup made before the offload has the JSON of each node the graph then held. That is too much for a node whose tag an earlier offload had already moved: a backup does not carry an offloaded tag's content. The review's wording: "a backup has the JSON of each node whose `json` tag was inline when the backup was made, as it was then".
- **The short forms** (BIBLE §8; §29's "Where it lives" and its first obligation's status; the amendment's "read: its only whole copy" line) say "only" where the fourth bullet names two more places. They err toward care. If they are tidied, let them point at the bullets and restate nothing.
