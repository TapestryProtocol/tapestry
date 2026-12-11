# Epic: graph-operations-first-slice

**Created:** 2026-11-15
**Status:** Active

## Goal

Build the operations the rebuild of Avi's brain needs, one at a time and in the order it needs them, on the foundation of
[graph-operations-foundation](graph-operations-foundation.md); then rebuild the brain through them and rerun the race.
The operations are those of the catalog, [docs/GRAPH_OPERATIONS_CATALOG.md](../../docs/GRAPH_OPERATIONS_CATALOG.md),
each a task in Loom block A10 (A10.7 onwards) that anyone on the team can take.

This epic realizes the Rebuild, Ledger and Race bullets of book
[engineering-team/audits/graph-operations-first-slice/book.md](../audits/graph-operations-first-slice/book.md).

## Why it matters

The owner wants agents to change a Tapestry's concept graph through operations that keep it valid, and each teammate
wants to build the operation they need when they need it, and use it the day it lands (Loom A10, "Why it matters").
The rebuild (A10.39) is the test that the operations are enough: an agent with only its own admin key and the
instance's URL rebuilds the brain on a fresh instance, with no raw Cypher.

## Stories

Each story is planned when its task is taken, and is numbered by its Loom task, as the foundation's are (A10.n is story
n, and its first ADR 000n), because teammates plan them at the same time in different sessions.

8. `stories/graph-operations-first-slice/8-search.md` — find concepts and elements by the words in their names and
    fields, best first, each match with the field it matched in and a passage, from a point of view; the read the rerun
    of Avi's race (A10.40) waits on (Loom A10.8).
9. `stories/graph-operations-first-slice/9-resolve.md` — turn a name, slug or nostr address into the tapestryKeys it
    could mean, from a point of view, reporting any ambiguity; the resolution every input that names a node will use
    (Loom A10.9).
11. `stories/graph-operations-first-slice/11-list-elements.md` — list the elements of a concept or a set, a page at a
    time, from a point of view, the owner's by default; its ADR sets the paging, the point of view and the node shape
    every graph read follows (Loom A10.11).
13. `stories/graph-operations-first-slice/13-list-relationships.md` — list a node's relationships, in and out, each
    with the way it points, a page at a time, from a point of view; its ADR sets how a relationship is answered and
    judged, for graph walk and describe-node (Loom A10.13).
14. `stories/graph-operations-first-slice/14-walk.md` — follow chosen relationship types out from one or more nodes, up
    to a depth, from a point of view, each node reached once with a shortest path, nearest first, a page at a time,
    within a bound; the walk search (A10.8) will call (Loom A10.14).
16. `stories/graph-operations-first-slice/16-create-concept-and-update-concept.md` — make a concept with its eight core
    nodes and no event, and change its names, slug or description (Loom A10.16).
17. `stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md` — delete a concept with its core nodes
    and properties, or a set, once nothing depends on it: a dry run lists everything in the way, plain links go only
    when asked, and the change entry keeps each node whole (Loom A10.17).
18. `stories/graph-operations-first-slice/18-property-operations.md` — add, change and remove a concept's properties,
    or make them match a whole JSON Schema, with no event, the concept's schema following from its properties; the
    first write on a concept gives the fields its schema already lists their property nodes, and each write reports
    the elements that stop fitting (Loom A10.18).
19. `stories/graph-operations-first-slice/19-enumerate.md` — make a property's allowed values the elements of another
    concept, with one `ENUMERATES` from its superset to the property that carries only its type; each value is the
    `tapestry:<tapestryKey>` of one of its elements, checked by the element writes as the concept grows and shrinks;
    and take the link back with `graph unenumerate` (Loom A10.19).
20. `stories/graph-operations-first-slice/20-create-element.md` — make an element of a concept, or of a set in its class
    thread, with no event, its fields checked against the concept's schema; brings BIBLE §10's rule 4 into the
    rulebook as one check the later element writes reuse (Loom A10.20).
21. `stories/graph-operations-first-slice/21-update-node.md` — change one of this instance's own elements' name,
    description or fields, with no event, each section it changes checked against its concept's schema; brings the
    check that refuses a node from someone else's event (D4), which merge-nodes and delete-node will reuse (Loom A10.21).
22. `stories/graph-operations-first-slice/22-add-to-concept-and-remove-from-concept.md` — make any node an element of
    another concept, or put it in a set, its new section checked against the concept's schema and kept beside another
    author's letter, and take the owner's claim out again, never out of the node's last concept; brings D9's rule into
    the rulebook (Loom A10.22).
23. `stories/graph-operations-first-slice/23-move-element.md` — move an element from one set or superset of a concept
    to another in one write, never in both or in neither, its concepts, JSON and fields left as they were; refuses sets
    of different concepts, a set that doesn't hold the node directly, and a link that isn't the owner's (Loom A10.23).
26. `stories/graph-operations-first-slice/26-delete-node.md` — delete one of this instance's own elements, with its
    relationships and tags, the whole node kept in its change entry so a mistake can be undone; teaches the shared test
    of whose node it is the person nodes and placeholders the import makes (Loom A10.26).
27. `stories/graph-operations-first-slice/27-create-set.md` — make a set under a concept's superset or another set,
    with no event, safe to repeat by name under the parent; the last write the rebuild waits on (Loom A10.27).
28. `stories/graph-operations-first-slice/28-link-set-and-unlink-set.md` — put an existing set, or a concept's
    superset, under another parent, refusing a cycle, and take a set out from under one of its parents, refusing its
    last parent (Loom A10.28).
32. `stories/graph-operations-first-slice/32-import-nostr.md` — record nostr events as nodes, by id, by address, by
    a graph's address with what its graphs list, or by a filter, each event one node with its claims as relationships,
    the same in any order and on repeat; never changes the instance's own nodes, and gives another author's claim on
    them only its membership; the first import operation, and the piece a firmware Tapestry's install waits on (Loom
    A10.32).
34. `stories/graph-operations-first-slice/34-export-nostr.md` — publish a node, a graph or everything of the instance's
    own as letters its assistant signs, built from what the graph says now, its `tapestry:` links rewritten or
    reported, someone else's nodes named by address and never signed, only what is new or changed signed again, and
    each letter recorded; the first export operation, and the install's signing step for firmware by import (Loom
    A10.34; status and retract follow as its subtask).
41. `stories/graph-operations-first-slice/41-graph-rule-concept.md` — the graph rules as a firmware concept on every
    instance, one item per rulebook entry, made from the rulebook and the rules' code; the items `rules list-rules`
    (A10.31) will read (Loom A10.41).
42. `stories/graph-operations-first-slice/42-both-readers-judge-tapestryjson.md` — the rule `element-fits-schema` and
    the derive step both judge a node's tapestryJson, and give one verdict, as ADR 0020a decides; the writes stop
    reporting `word` as failing for `graphContext` (Loom A10.20.b). A subtask has no A10 number of its own, so it takes
    the next number free; a later A10.42 takes another.
43. `stories/graph-operations-first-slice/43-concept-writes-take-header-lock.md` — a rename by graph update-concept,
    or a field mark by graph mark-field, beside a property write on the same concept: the two go one after the other,
    and neither is lost; closes ADR 0018's known limit of the lock (Loom A10.18.a, a subtask, numbered as story 42).
44. `stories/graph-operations-first-slice/44-concepts-list-shows-concepts-with-no-event.md` — the Concepts page and
    the Dashboard's Concepts tile show a concept made with no event, as they show any other, and its row offers no
    Disposition… until it has an event; a bug left by story 16, with no Loom task of its own, so it takes the next
    number free.
45. `stories/graph-operations-first-slice/45-property-has-one-parent.md` — the rule `property-has-one-parent`, with
    `rules check` to find a property hung under more than one parent and `rules repair` to take off its extra link to
    its concept's JSON schema (firmware's only with an override); the old enumerate and create-property routes stop
    hanging properties on the schema (Loom A10.31.a, a subtask, so it takes the next number free).
46. `stories/graph-operations-first-slice/46-word-elements-fit-the-installed-word-schema.md` — an element of `word`
    fits the `word` schema an install leaves: install stops writing the wordType pair for `word.wordTypes`, which
    compares the list with itself, and nothing else changes; a reinstall clears the pairs already written. A bug from
    story 42's live check, filed on Loom as P-156, an open proposal with no task yet, so it takes the next number free.
47. `stories/graph-operations-first-slice/47-wordtypes-hold-each-concepts-key.md` — a node's `wordTypes` hold the key
    of each concept whose class thread reaches it: the rule `word-types-hold-concept-keys`, which `rules check` runs
    and which only reports; and firmware's nodes and each new concept's JSON schema get their keys. The owner's question
    at story 46's planning, with no Loom task yet, so it takes the next number free.
52. `stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md` — a link write says when a node it
    needs is gone, and concept headers are read by their index: two ledger rows from story 17, with no Loom task, so it
    takes the next number free.
50. `stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.md` — `rules check` names each rule of
    the rulebook it didn't run, with why, and says whether its answer is complete (part of Loom A10.31, with no subtask
    yet, so it takes the next number free).
51. `stories/graph-operations-first-slice/51-rules-list-rules.md` — `rules list-rules` answers the rulebook's rules,
    what the operations do with each, and whether the graph's element for it is up to date (part of Loom A10.31, with no
    subtask yet, so it takes the next number free).
53. `stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md` — `rules check` goes rule by rule and stops at a
    limit, a finding can be about more than one node, rule 6 gains a scan, and `lifecycle seed-firmware` keeps its own
    list of rules (part of Loom A10.31; 52 is taken by another branch's story).
54. `stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md` — `rules repair` gives the
    instance's own nodes the concept keys their `wordTypes` lack (rule 12's repair, story 47's follow-up), leaving
    firmware's own nodes to a reinstall and another author's to their letter (part of Loom A10.31).
68. `stories/graph-operations-first-slice/68-paths-from-settings.md`: the server takes its modules, its data folder,
    its conf and the router's config file from its settings, so it boots from a checkout with environment settings
    alone while every container loads and writes what it did; and an empty quoted conf value reads as unset, so the
    admin list holds no `""` entry (the first of three stories toward an instance run from a checkout, with 70 and 71).
70. `stories/graph-operations-first-slice/70-listen-host-and-local-trust.md`: `CONTROL_PANEL_HOST` names the address the
    server listens on, and `TAPESTRY_LOCAL_TRUST=off` turns off the trust it gives loopback, so that every request is
    judged by its sign-in and the external CLI signs in as an admin with no proxy; with neither set, every container
    listens and trusts as it did (the second of three stories toward an instance run from a checkout, with 68 and 71).
71. `stories/graph-operations-first-slice/71-run-from-a-checkout.md`: `scripts/run-from-checkout.js up` starts a throwaway
    instance from a checkout, with plain Neo4j and Redis containers on localhost, its files in one run folder, an
    assistant's key and the setup's constraints and indexes, and `down` removes what `up` made and nothing else; the
    external CLI signs in to it as an admin and seeds the firmware, and `docs/DEVELOPMENT.md` says how and what it doesn't
    run (the third of three stories toward an instance run from a checkout, with 68 and 70).
73. `stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md`: with
    `TAPESTRY_LOCAL_TRUST=off`, `POST /api/firmware/install` refuses the owner or an admin with a 409 that names the
    setting and points to `lifecycle seed-firmware`, where it answered success and installed nothing; both of its
    registrations refuse, a visitor still gets the central check's 401, and with the setting unset or `on` the route is
    as it was (answers the open question of ADR 0070).
76. `stories/graph-operations-first-slice/76-link-set-names-the-concepts-a-link-brings-nodes-into.md`: `graph link-set`'s
    answer names each concept whose class thread the link newly brings the nodes below `set` into, by key and name, with
    a note naming `graph list-misfits`; it walks up from both ends and reads no schema, and its help says what the link
    claims (ADR 0072 Question 4).
101. `stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.md`: `graph unlink-set` stops running the old
    rule `set-has-a-parent` and refuses, `not-empty`, only a removal that would leave elements or sets under a node no
    superset reaches (R6), so an empty set can leave its last parent; `graph create-set` and `graph link-set` refuse a
    parent no superset reaches; and `rules check` names `set-has-a-parent` in `notRun` as `retired` (the first of six
    stories, 101 to 106, that bring the write guards into line with the firmware's fifteen rules).
102. `stories/graph-operations-first-slice/102-link-set-allows-a-loop.md`: `graph link-set` stops running the old rule
    `class-thread-acyclic`, so a set may go under one of its own subsets, and its answer names the loop it closed; a loop
    through a firmware superset the old install prunes stays refused, `firmware-prunes`; `graph unlink-set` locks the
    path by which its set is still reached, which closes the race of two unlink-sets on one loop; four statements Neo4j
    can't prune are rewritten; and one sweep runs every operation that walks a class thread over loops (ADR 0102).
103. `stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.md`: `graph create-concept` and
    `graph update-concept` stop running the rule `concept-slug-unique`, which the firmware's fifteen rules dropped, so two
    of the instance's concepts may hold one slug; create-concept finds a repeated call by the address the name gives and
    the slug the concept was made with, and refuses a key another of the instance's concepts holds (`key-in-use`) by its
    own check, read after its lock; update-concept checks a slug's shape and refuses a firmware concept's
    (`firmware-slug`) (ADR 0103).
104. `stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md`: `graph create-concept` puts the
    new concept's superset under word's superset, the link the firmware's R10 is kept by, and `graph delete-concept`
    takes it away with the concept; `graph link-set` leaves that link in place when a concept goes under another and
    doesn't refuse for it; `graph unlink-set` refuses to take it out (`word-link`) and gives it back to a superset
    that leaves its only way down from word's; and the lifecycle migration `word-over-concepts` adds it to the
    instance's own concepts made before, and does nothing on a second run (ADR 0104).
105. `stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.md`: `graph mark-field` stops running the
    rule `field-mark-allowed`, which the firmware's fifteen rules dropped, and keeps its eight refusals as checks of its
    own inputs, with the same codes, statuses and words and no `rule` in the answer; the checks live in `_fields.js` and
    run once, after the lock on the concept's header, so a mark reads its concept and its elements once (ADR 0105).
106. `stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md`: `rules check` and
    `rules repair` stop running the old rule `property-has-one-parent`, and the five rules the firmware's fifteen
    dropped (`field-mark-allowed`, `concept-slug-unique`, `class-thread-acyclic`, `set-has-a-parent` and
    `property-has-one-parent`) are each named `retired` in `rules check`'s `notRun` and in `rules list-rules`; the
    check runs one rule, `rules repair` repairs one, and the install's own check is as it was (the last of the six
    stories, 101 to 106; ADR 0106 names the mend for a tangled property tree as a stopgap).

## Key facts / guardrails

- **One declaration per operation, in files of its own,** through the write path for every graph write (ADR
  graph-operations-foundation/0004), so parallel builders never edit the same file.
- **Routes live under `/api/tapestry/<group>/<operation>`** (D13); the command is `tapestry <group> <operation>`.
- **Callers:** the owner and admins. New reads stay behind sign-in until read visibility is decided (catalog §10,
  question 1).
- **Nothing here signs a nostr event** (D1). Publishing is `export nostr` (A10.34).
- **Live checks run on a scratch stack** (`scripts/scratch-stack.sh`), never on a shared or private instance.
- **Loom tracks each story as its A10 task;** the story's pull request names the task id.
