# Test Plan: Story 62, `rules check-brain` runs R4, R7 and R9

**Story:** `engineering-team/stories/graph-operations-first-slice/62-check-brain-runs-r4-r7-r9.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0062-check-brain-runs-r4-r7-r9.md`
**Date:** 2026-12-08

Stack-free, in story 57's suite, `test/operations/rules/check-brain.test.js`, on story 61's toys: `kernel16()`, the firmware engine's 16-node kernel, and `withConcept()`. A new helper, `withTau(t)`, adds the set concept as the engine's cases do: its header, superset and intension, with set's superset above σ's. Each case restates one of the engine's: run through `check()`, each breaks the rule it is named for (and R1 where it says so), and here each gives that rule's finding alone among R4, R7 and R9.

| Criterion | Tests |
|---|---|
| AC1 | **CB1** twelve built, in the list's order. **CB2** over a graph with κ, ρ, σ, ν and τ it runs R0 to R9 and the two kept entries, and names R10, R11 and `tapestry-link-names-a-node` `not-built`, in order. **CB10** `r10` named runs nothing, `not-built` |
| AC2 | **CB53** a concept also in ρ's superset: `two-sorts`, concept and relationship type; a concept's superset also in ν's superset: set and intension; a relationship type that is a set and a concept that is a set: `two-sorts`, naming those two; a node of three sorts names three; the 16-node kernel, alone and with a concept: nothing; an instance 12 sets down counts, 13 doesn't; a set alone and an instance of one concept alone hold; each kind of item listed once |
| AC3 | **CB54** a concept with no β link: `not-validated`; an intension that validates κ too: `validates-many`; a node outside ν's class thread that validates a concept: `not-an-intension`; one node with both codes; two β links to one concept from one intension: nothing; a concept with two intensions: nothing *(since Amendment 1, `validated-many`: see the follow-up below)*; controls: nothing |
| AC4 | **CB55** τ added with σ's superset under set's: nothing; τ added without it: `not-in-set-concept` on each superset, set's own among them; a set under κ's superset outside τ's: `not-in-set-concept` (R1 too); the same set an element of τ's superset: nothing; a π target that isn't a set: nothing from R9; 12 sets down counts as a set, 13 doesn't |
| AC5 | **CB56** a tag and a change entry in κ's, ρ's and ν's supersets, starting β links and ending ι and π links, are neither listed nor counted; unkeyed nodes of each kind are counted `no-key`, a node of two kinds once, in one call and in pages of 1; a placeholder, a person node and a card set of two sorts are judged and found, with a tag carrying `TapestryNode` and the person's key beside it; a key two nodes share is listed once, `key-shared`, and `violations` handed it says so |
| AC6 | **CB57** each rule's items by key, in one call, in pages of 1 and in reads of 1 inside a call; the scan alone with `after` and `inclusive`; the kinds merged, each key once |
| AC7 | **CB58** each code's way on, by the node: firmware's own, another author's (a concept header among them), a concept header by either label alone, a JSON schema, a superset or a property with or without an address, a set with an address, the instance's own (a set without one among them), each text naming what refuses; each finding's node, message (name, address and labels), no fix, `choice` and id; each case its own text |
| AC8 | **CB59** κ, ρ, ν each gone, unlinked or without `TapestryNode`: R4 `cannot-run`, and R7 for κ and ν, naming the address and `lifecycle seed-firmware`; no address: `cannot-run`, naming the assistant's key; behind `canRun`, `no-address`; a second node at κ's address without `TapestryNode` starts no class thread of κ. R9: no node at τ's address: `no-set-concept: …` in `notRun`, not `cannot-run`, and `complete` false; τ's header there without its ι link: `cannot-run`; no address: `cannot-run`. **CB9** and **CB16** the three judge the whole graph only |
| AC9 | **CB60** a ladder of sets two wide and twelve deep under κ's superset, with elements at the bottom: the three rules give the same findings as on a chain, and the sorts read is one statement a page that collects each set once (`collect(DISTINCT`), no `EXISTS` up-walk of `_thread.js` in any judging read of the three |
| AC10 | **CB11** the fingerprint holds `brain-rules-6`; cursors of `brain-rules-1` to `brain-rules-5` are `invalid-cursor` |
| AC11 | **CB13** the fresh process runs R4, R7 and R9 too and loads nothing of `src/operations/rules/`. **CB2** to **CB52** pass, with the rules run counted anew. The rules suites (`firmware-element-sync`, `list-rules`, `check-not-run`, `rules-agent-through-cli`, `check`, `repair`) pass unchanged |
| AC12 | **CB15** the description names R4, R7, R9, each code and `no-set-concept`; the catalog's row names them and ADR 0062. **CB14** the new files make no lookup by key outside `TapestryNode` |

Not covered here: a live instance. The reads, a fresh install's answer and each way on are run against a throwaway Neo4j 5.26 by hand, on a fresh install, on ADR 0061's large graph and on a ladder of sets; ADR 0062's section Measured says what that showed.

## Follow-up: ADR 0062 Amendment 1 (2026-12-09)

| Criterion | Tests |
|---|---|
| AC3 (Amendment 1) | **CB54** two intensions for one concept: `validated-many` on the concept; two links from each of two intensions: `validated-many`, its message counting 2 nodes and naming κ; two nodes for one concept, one no intension: `validated-many` on the concept and `not-an-intension` on that node; two links from one intension to one concept: nothing; two intensions that end at a node that is no instance of κ: nothing (added in review). Its earlier cases now expect `validated-many` where a concept has two sources: κ in "an intension that validates κ too", kettle and mug in "a node outside ν that validates two" |
| AC7 (Amendment 1) | **CB58** `validated-many`'s way on for firmware's own concept (`firmware-concept`, "keeps a link added since", `graph delete-node`), another author's (`not-own-node`, no seed-firmware), and the instance's own (`no-schema`, `graph delete-node`, `made-elsewhere`, `graph delete-concept`, `shared-part`); R7's findings these and no more. **CB66** the firmware text's kind, `r7 validated-many firmware`, says no run takes the link out and names no `--take` |
| AC10 (Amendment 1) | **CB11** the fingerprint holds `brain-rules-8`; cursors of `brain-rules-1` to `brain-rules-7` are `invalid-cursor` |
| AC12 (Amendment 1) | **CB15** the description and the catalog's row name `validated-many`, and neither says a concept two intensions validate passes |

Before the changes to `r7.js`, `check-brain.js` and the catalog's row, CB11, CB15, CB54, CB58 and CB66 failed: no `validated-many`, the old version, the old words. The scoped gate is this suite and the rules suites AC11 names, unchanged.
