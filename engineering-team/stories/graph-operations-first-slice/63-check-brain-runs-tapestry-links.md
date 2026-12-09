# Story 63: `rules check-brain` runs the kept entry `tapestry-link-names-a-node`

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

Stories 57 to 62 built R0 to R9 and two of the three entries the firmware keeps from the old rulebook. The third, `tapestry-link-names-a-node`, answers `not-built`. `docs/GRAPH_RULES.md` section 9 states it: every `tapestry:` link in the markdown of the instance's own nodes names a node in this graph, other than a change entry or a tag, whatever the point of view. Links in other people's letters are left alone, a `nostr:` link isn't judged, a value held as an `lmdb:` pointer is read from the text it resolves to, and markdown is read with a CommonMark parser, so that a link inside code isn't one and a reference definition is. The rule only reports (ADR graph-rules/0002, Decisions 2 to 6 and its Implementation notes).

Nothing judges these links today. Export nostr finds them with `src/lib/markdownLinks.js` (`rewriteLinks`, on `findLinks`'s parse) and drops a dead one from the letter it sends, with a report, but leaves the node as it is (ADR graph-operations-first-slice/0034 Decision 7). No schema marks which fields hold markdown: the glossary's says so in a field's description, and ADR graph-rules/0002 leaves the marker to the rendering story.

Nothing in `src/operations/rules/` holds this rule, so the rulebook's "Enforced by" line for it stays "nothing yet". `docs/GRAPH_RULES.md` is not changed here.

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each node of the instance's own whose markdown links to a key no node of this graph has, with the field and the key, so that I can point each link at a node that exists or make it plain text.

## Acceptance criteria

- [ ] **AC1: Built.** The list's entry `tapestry-link-names-a-node` has a rule the walk runs. `rules check-brain` over the whole graph runs R0 to R9 and the three kept entries, in that order, and names R10 and R11 `not-built`, in that order.
- [ ] **AC2: Items.** Over the whole graph its items are the `TapestryNode`s whose `tapestryKey` is text other than `''` and `'{}'`, tags and change entries aside, by key, a page at a time from the key's index, each read cut by `LIMIT`. Over a concept, its header and the nodes its class thread reaches by `HAS_ELEMENT`, 12 sets down at most, each once. Over a node, that node, with no read.
- [ ] **AC3: What is read.** In a node of the instance's own (not a person node, not a placeholder, its author none or one of the instance's keys, firmware's own included): its JSON as the writes keep it, its json tag with this instance's sections kept beside it laid over. In any other node: the sections kept beside it alone; its letter's JSON is left alone and isn't counted. Each string value at any depth is markdown. A string whose whole value is `lmdb:<key>`, the key in the store's form, is read from what the store holds for it; any other string that starts with `lmdb:` is text. The `description` tag a concept header, a set or a property carries beside the same text in its JSON isn't read again.
- [ ] **AC4: What a link is.** `findLinks` finds the links: inline links, images, autolinks, definitions and references; none inside a code span or a code block. A link is judged when its destination, as written, starts with `tapestry:`, as export nostr's rewrite reads one. `TAPESTRY:`, `nostr:` and every other scheme aren't judged.
- [ ] **AC5: What is dead.** A link is dead when the rest of its destination isn't a key in the graph's form (8-4-4-4-12 hexadecimal, in lower case), or when no `TapestryNode` but a change entry or a tag has that key. Whose node it is, and whether it counts from a point of view, don't matter. A key two nodes share names a node.
- [ ] **AC6: Findings.** One `dead-link` finding for each node with a dead link, about `{ kind: node, key }`, with `node` given, `key` null, no fix, and a message naming the node, each field that holds a dead link (marked when it is in a section kept beside the node) and each dead key in it, each once a field, in the order they stand; a key not in the graph's form is said to be one. The message names at most 20 links and counts the rest.
- [ ] **AC7: The way on.** It fits the node and where each link is: one of firmware's graph rules, which any install puts back; one of firmware's other nodes, refused `made-elsewhere` or `firmware-node` as `graph update-node` refuses it; a node another operation changes (a concept header, whose description `graph update-concept` changes; a property, `graph update-property`; a JSON schema; a set or superset; a concept's other core nodes; a graph rule); a link in this instance's section kept beside a node, which `graph update-node --fields` changes while the section's concept reaches the node, and which waits on `graph add-to-concept` when no concept but word reaches it; a node of the instance's own that no concept but word reaches (`not-an-element`); the instance's own element, whose section `graph update-node --fields` changes. Each was checked against what the operation accepts.
- [ ] **AC8: Counts.** A key two nodes share is listed once and left unjudged, `key-shared`. A node whose markdown can't be read is `unreadable-json`: two json tags that differ, a json tag that doesn't parse or isn't an object, sections kept beside it that aren't an object, an `lmdb:` reference, whole or inside the JSON (`lmdb:` and a key in the store's form), that the store has no entry for or that throws. Over the whole graph, once a check, `no-key`: each node the scan can't list that holds something it would read (a node of the instance's own with a json tag, or any node with sections kept beside it). A node with no json tag and none beside has nothing to read and is judged.
- [ ] **AC9: Cost.** No read grows with the graph: the scan passes about a page of the key's index; the judging read reads the page's nodes; the keys found are looked up 1,000 at a time; a node's concepts are read, as `graph update-node` reads them, only for the nodes with a finding. Only strings that hold `tapestry:` are parsed. Measured on a fresh install and on a large graph with many own nodes carrying markdown with links, some dead.
- [ ] **AC10: The cursor.** The cursor's version is `brain-rules-7`. A cursor of `brain-rules-6` or before is refused, `invalid-cursor`.
- [ ] **AC11: Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes, and the new file requires nothing of `src/operations/rules/` or `catalog/rules/`. The other twelve rules answer as before. `rules check` answers as before.
- [ ] **AC12: It reaches agents.** The declaration's description and the catalog's row say the entry runs, what it reads, what its findings hold and what it counts in `notJudged`.

## Out of scope

- A repair. The rule reports only.
- `docs/GRAPH_RULES.md`'s "Enforced by" and "Status" lines for the rule, which change when the old rulebook is taken out.
- A marker for which fields hold markdown (ADR graph-rules/0002, Implementation notes).
- Links in tags other than the json tag, and in other authors' letters.
- R10 and R11.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0063-check-brain-runs-tapestry-links.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/63-check-brain-runs-tapestry-links.test-plan.md`
