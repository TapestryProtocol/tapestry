# Story 1: A concept's Health Audit tab, with its first three checks

**Status:** Approved
**Approved:** David, 2026-12-23: "Approve the story"
**Created:** 2026-12-23
**Type:** Feature

**Epic:** `concept-health-audit` (#1), `engineering-team/epics/concept-health-audit.md`
**Book:** `engineering-team/audits/concept-health-audit/book.md` (acceptance frame)
**Loom:** none. E8.1, "Check the graph against its rules" (proposed, no owner), overlaps with the whole graph's page, not with this tab.
**Mockup:** [Concept Health Audit mockup](https://claude.ai/artifact/M1CFL6nGxSAMTpwEaLMPtQ) (private to the owner)

A string marked *(new words)* binds: the owner approved it with the story.

## Background

The whole graph's Health Audit tab holds its place in words, and its audit is not designed (ledger row `2026-12-22-health-audit-tab-holds-placeholder`). On 2026-12-22 the owner asked whether a Health Audit for one concept should come first, had it mocked up, and settled its design:

| # | What he settled |
|---|---|
| 1 | Validation checks a concept's elements and no other node: "Only its elements". |
| 2 | The Tapestry LMDB's JSON Schema decides, with a note when the graph's differs: "I agree." |
| 3 | Core nodes and Orphans are two checks. Core nodes: all eight exist. Orphans: each core node, Set and property is an element of some concept. The concept's own elements always are, so they are left out: "Yes, both checks". |
| 4 | Reduction shows as not built, and the answer at the top leaves it out: "Agree". |
| 5 | Each fault links to where it is fixed, with no fix buttons: "Agree, for now. We might be more feature-rich in the future, but not yet." |

This story is the first version he was offered: Core nodes, Orphans, and JSON Schema and property tree.

**What an instance will show.** On david.tapestry.ninja on 2026-12-21, 46 of 92 concepts had a property tree that matched their JSON Schema (story `node-reduction-verdict` #1), so expect real fails. On 2026-12-08 four supersets there were in no concept (story `tapestry-explorer-nodes` #1). A fresh install of firmware v1.0.0 leaves no orphan (ADR `graph-operations-first-slice/0059`).

**What not to repeat.** The older concept pages have a Health Audit with two open bugs. It finds its concept by name, so for six names it audits another author's concept (`OPEN.md` row 230). It also fails almost every concept for JSON that is not at fault (row 219).

## User-facing description

As the owner or an admin looking at one concept, I want a tab that says whether the concept is put together properly and, if not, what is wrong and where to go, so that I can find and mend its faults without checking each tab.

## Acceptance criteria

- [ ] **AC1. The tab.** A concept's page has a ninth tab, "Health Audit" *(new words)*, after "Graphical View", with an address of its own. It audits the concept whose tapestryKey is in the address, also when another concept has the same name. The other eight tabs do not change.

- [ ] **AC2. The answer comes first.** The top of the tab reads one of these, from the checks this version runs:
  - "All {m} checks pass." *(new words)*, with the "Passes" mark.
  - "{n} of {m} checks don't pass." *(new words)*, with the "Fails" mark when any fails, and "Could not be checked" when none fails but one could not be checked.

  Under it stands "{k} more checks aren't built yet." *(new words)*. Six rows follow: the three below, then "Validation", "Uniqueness" and "Reduction" *(new words)*. Those three read "Not built yet" *(new words)*, carry no mark, and count in neither {n} nor {m}.

- [ ] **AC3. "Core nodes".** It passes when each of the concept's eight roles has a node. Otherwise it fails and names each role that has none. The Explorer sees only nodes with a tapestryKey, so for each such role the row says that no node with a tapestryKey holds it *(new words)*, and never that the node doesn't exist.

- [ ] **AC4. "Orphans".** It judges each core node, Set and property of the concept, each once.
  - It passes when each is an element of some concept, and says how many it judged.
  - It fails when any is an element of no concept, and names each one, with a link to its page.
  - A node that is an element of the concept **word** alone passes. The row says how many there are *(new words)*, because the graph rules report them.

- [ ] **AC5. "JSON Schema and property tree".** It gives the same result as "It has a property tree" and "Its property tree and it match" on a word's Node reduction tab, for each JSON Schema node of this concept, whether or not the concept has elements.
  - It fails when either does, and lists each field that differs, in that tab's words.
  - It could not be checked when the concept has no JSON Schema node, or the Tapestry LMDB holds no JSON Schema for it that can be used, and says which.
  - When the json tag node holds a different JSON Schema, the row says so *(new words)* and links to that node's "Stored JSON". The result does not change.

- [ ] **AC6. Where to go.** A check that does not pass links to the tab or page where the fault is mended. When no page of the Explorer can mend it, the link goes to where the fault shows, and the row says "The Explorer can't fix this yet." *(new words)*. The tab has no button that changes the graph.

- [ ] **AC7. Reading, failing and checking again.** Long lists stay folded under "Show details". "Check again" runs every check. While a check reads, or when its read fails, it never shows as passing, and neither does the answer; a failed read offers "Try again". Opening the tab and checking again change nothing, and no result is kept.

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:json-schema`, `39998:<SBA>:primary-property`: core nodes, among the eight roles.
- `39998:<SBA>:set`, `39998:<SBA>:property`: the Sets and properties that Orphans judges.
- `39998:<SBA>:word`: the one concept that AC4 treats apart.

## Out of scope

- **Validation, Uniqueness and Reduction.** Each is a later story. Reduction waits until words have Atoms.
- **The mockup's sub-tabs and its picture with faults marked** (question 1 below).
- **Fix buttons,** and any new way to mend a fault.
- **The whole graph's Health Audit tab,** and one row for each concept there.
- **A concept header with no superset.** Its page keeps its two tabs, and already says how many core nodes it has.
- **The older Health Audit** and its two bugs.
- **The Elements tab,** which reads the json tag's JSON Schema today. That is settled with Validation.

## Open questions

None. Each had a pick, and the owner's approval of 2026-12-23 took all three. The question he answered also named AC4's third point, a node in **word** alone.

1. **One page, or the mockup's four sub-tabs and its picture?** *Pick: one page.* The sub-tabs "Node Status" and "Node Reduction" would be mostly empty until the later checks are built. The picture can come as a story of its own.
2. **Do the mockup and his answers count as the design step?** The ledger row says the audit "starts with the product team's flow and not with code". *Pick: yes, for this tab alone.* His answers settle what it checks, for whom and how it looks. The new words and the tab's look still go into the Explorer's words file and design guide, as a product team change, before the tab merges. The row stays open for the whole graph's audit: its database stats, its sub-tabs' names and the PRD's list of tabs.
3. **What should a fault with no repair in the Explorer say?** No page there makes a missing core node, or puts a core node, Set or property into the concept for its kind; `graph add-to-concept` refuses to. So choice 5 can't be met for Core nodes and Orphans yet. *Pick: AC6's sentence and a link to where the fault shows.*

## Linked artifacts
- ADR: `engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md`
- Test plan: `engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md`
- Review: `engineering-team/reviews/concept-health-audit/1-core-nodes-orphans-and-property-tree.md`
