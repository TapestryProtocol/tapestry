# Epic: tapestry-lmdb-protocol

**Created:** 2026-12-01
**Status:** Active

## Goal

Ratify the core of the Tapestry LMDB protocol, then build it. The core is ten decisions, C1 to C10, that the owner settled on 2026-11-30, recorded in [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md) §3. They say what a node's content is, where it and its rebuildable copy live, which copy of a piece of data counts, what the Tapestry LMDB holds, and how a node points into it. The Tapestry LMDB is the key-value store an instance keeps beside Neo4j (BIBLE §29). Loom tracks the ratification as decision task A10.54, drafted from proposal P-168.

This epic realizes book [tapestry-lmdb-protocol](../audits/tapestry-lmdb-protocol/book.md).

## Why it matters

The owner wants large values, such as an image or a long text, kept in the Tapestry LMDB and not in Neo4j, so that Neo4j stays lean (2026-11-29). When this epic opened, on 2026-12-01, the spec called that store a cache that can always be rebuilt (BIBLE §29 and §30, as they stood before story 1), and the store was on no data volume and in no backup. So nothing can be kept there as its only copy until the spec says which part of the store is part of the self, and the store is made safe to match.

## Stories

**The ratifications come first,** in docs mode ([Protocol-Spec Workflow](../workflows/protocol-spec-workflow.md)): a thin story, an ADR, no Test Design, the BIBLE's prose, a review. The owner settled the split into three ADRs, and their order, on 2026-12-01.

1. **Where a node's content lives, and which copy counts** (C3, C10, C4, C5, C6) ([story](../stories/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md), [ADR 0001](../decisions/tapestry-lmdb-protocol/0001-where-a-nodes-content-lives-and-which-copy-counts.md), [review](../reviews/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md)). It amends BIBLE §29 and §30 and the fourth invariant in CLAUDE.md, and the other two rest on it. Done: merged into `staging` on 2026-12-01 by [TapestryProtocol/tapestry#234](https://github.com/TapestryProtocol/tapestry/pull/234), and on `main` since. The owner accepted the ADR's two amendments on 2026-12-01.
2. **What a Word is, and what a validation node judges** (C1, C2) ([story](../stories/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md), [ADR 0002](../decisions/tapestry-lmdb-protocol/0002-what-a-word-is-and-what-a-validation-node-judges.md), [review](../reviews/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md)). Loom A10.54.b. Done: the owner approved the story and accepted ADR 0002 on 2026-12-04, and the BIBLE is brought in line; reaches staging with its PR. Review rounds 1 and 2 asked for changes, and round 3 passed with seven optional points. ADR 0002's Amendment 1 makes them all, and review round 4 passed it with four more, all optional. The owner accepted the amendment as it stands on 2026-12-04.
3. **The pointer,** `lmdb:<tapestryKey>` (C7, C8, C9). Not planned yet.

**A guard ahead of the builds,** in code:

4. **A guard on the offload** ([story](../stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md), [test plan](../stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.test-plan.md), [review](../reviews/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md)). Both offload routes refuse and both buttons go, until the owner decides what the offload becomes (ADR 0001, Decision 13, e). Two buttons and two routes could lose a node's content (ADR 0001, Amendment 2; OPEN.md row `2026-12-01-offload-can-lose-node-content`). The owner made it a story of this epic on 2026-12-03 and approved it on 2026-12-04, with no Architecture phase. Done; reaches staging with its PR.

**The builds,** in code:

5. **The Tapestry LMDB on the data volume, and in `lifecycle backup` and `restore`** (handoff doc §7 step 1; ADR 0001 C6) ([story](../stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md), [ADR 0003](../decisions/tapestry-lmdb-protocol/0003-the-lmdb-on-the-data-volume-and-in-the-backup.md), [test plan](../stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.test-plan.md)). The store moves to `/var/lib/brainstorm/tapestry-lmdb`, takes in the old store once, and travels in every backup. The owner approved it on 2026-12-08. In progress.

**To come,** numbered when they are planned:

- **The glossary.** The entries of the owner's glossary that the three ADRs change, on david.tapestry.ninja, each edit with his yes. It is one pass after the third ADR is accepted, as a story of its own (the owner, 2026-12-01).
- **The builds,** which the handoff doc's §7 outlines and proposal P-168 lists:
  - the LMDB on the data volume and in `lifecycle backup`;
  - two tables in the store;
  - the pointer as a whole value;
  - `tapestryValue` as the node's content, with names moved out first;
  - the state on the node, and unpacking;
  - the derive step and the cache operations (Loom A10.36) leave values that exist nowhere else alone;
  - last, concepts whose elements aren't Words, starting with images.

## Key facts / guardrails

- **The handoff doc is the source for what was settled,** with the owner's words. Where his Keynote deck and the doc differ, the doc has the later answer (its §8).
- **The research half is outside this epic:** atoms, value nodes, the reduced state and the `.tsy` file (the doc's §4, R1 to R6). Nothing in the core depends on it. The owner takes it up step by step in the Explorer's "Node reduction" tab (epic `node-reduction-verdict`, 2026-12-21).
- **The doc's open questions (§6) are the owner's to answer.** An ADR records one as open, or as he answered it, and never settles one itself.
- **Protocol words are checked against the owner's glossary first:** the concept *tapestry glossary entry* on david.tapestry.ninja. Editing an entry is a write to his instance and waits for his yes.
- **What is decided is kept apart from what is built.** Until a build lands, the BIBLE says what an instance does today beside what was decided.
- **The store comes first in the build** (the doc's §7, step 1). Nothing that exists only in the LMDB is written before the LMDB is on the data volume and in the backup.
