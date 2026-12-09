# ADR 0064: `rules check-brain` says what each form of `lifecycle seed-firmware` puts back

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/64-check-brain-seed-firmware-texts.md`
**Builds on:** ADR graph-operations-first-slice/0037 (seed-firmware's outcomes, Decisions 7 and 8), 0057 to 0063 (the ways on and cannot-run reasons changed here); 0063 Decision 5 (a firmware node's way on by form)

## Context

1. **What a run puts back.** `lifecycle seed-firmware` takes `take` (`--take <ref>`, repeated for more, each a firmware node's tapestryKey or address) and `takeAll` (`--takeAll`); the CLI gives each input its name as a flag. `_seed.js`'s `plan` gives each node and link an outcome. A node the graph lacks is `added`, and so is each link to or from a node the run adds. A node edited since the install is `kept`, unless `take` names it or `takeAll` is set, when it is `changed`, written as its file says. A graph-rule item is `put-back` on every run. A link the last install made that is missing between two nodes that are both there is `kept` and missing, unless `takeAll` is set; `take` doesn't reach links. A link the firmware doesn't make is `others` and stays.
2. **What the texts said.** The ways on and reasons the story lists told the owner to install the firmware again, or that doing so "makes it as its file says" or "puts each of its concept headers in the concept for concepts". A finding about firmware's own node is nearly always about a link or membership taken out since the install, which a plain run leaves out; an edited node, which a plain run keeps; or a link added since, which no run takes out.

## Decision

Each text names the form that mends its case, or says that no form does. Where a text covers more than one case, it names each case's form in a clause of its own, in the words story 63 used: "lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is", "lifecycle seed-firmware with --takeAll puts it back, where a plain run leaves it out", "No run of lifecycle seed-firmware takes out … added since".

- **An edited node** (enumerated-value-allowed; R8's `not-an-instance`; R2's type nodes): `--take` naming it. enumerated-value-allowed adds that a value the firmware's file holds waits for a firmware release.
- **A link or membership taken out** (R1's firmware and structural nodes; R3; R5's `no-superset`, `superset-not-in-superset-concept` and `not-a-set`; R6; R7's `not-validated` and `not-an-intension`; R9): `--takeAll`, with a plain run named as leaving it out. R5's `not-a-set` and R6 name both cases of the link that makes a node a set: a plain run puts it back only when the node at its other end is gone too, since it makes that node with its links, and `--takeAll` puts it back either way.
- **A node that is gone** (R2 and R8 with ρ's header gone; R1's and the shared cannot-run, a concept's header gone; R5's `no-superset` with the superset gone): a plain run.
- **A link added since** (R3's IS_THE_CONCEPT_FOR from a node that is no header; R5's `many-supersets`, `not-a-set`, `no-superset` (a firmware node put in the concept for concepts) and `superset-not-in-superset-concept` (an IS_THE_CONCEPT_FOR link that ends at a firmware node); R6's ε and π links): no run takes it out. No graph operation makes the last two, so only a hand edit in Neo4j gets there.
- **The supersets the install leaves out of the superset concept**: no run puts them there; the way on stays a change to the install.

**What else `--takeAll` does.** It writes every firmware node edited since the install again as its file says, and brings each firmware link whose properties were changed back in line (`plan`'s `pick` and the links' loop). Fourteen texts send the owner to it, nearly all for one link or membership, so each says so right after the flag, in one clause, the same everywhere: "(it also rewrites every firmware node edited since)". `rules check-brain`'s description says it in full beside the cannot-run forms. `--take` doesn't reach links: naming both ends of a cut link left it missing in the run below, so no text offers it for a link.

R5's four codes each get a firmware text of their own, where three shared one, and R8 gets one text for each of its two codes. The cannot-run reason gives both of its cases: a plain run when the concept's header is gone, `--takeAll` when only its IS_THE_CONCEPT_FOR link is. `rules check-brain`'s description says the same of both cannot-runs.

R0's `no-node`, R4's firmware text, R7's `validates-many` and `tapestry-link-names-a-node`'s two firmware texts were already true and are unchanged. R4's and R7's say "Installing the firmware again … keeps a membership (link) added since", which holds of every form.

Only texts change: no read, finding, count, page or item order moves, so the cursor's version stays `brain-rules-7`.

## Consequences

- An owner who kept an edit to a firmware node on purpose is told, in every text that names `--takeAll`, that the run rewrites it.
- A test (CB66) pins, for each kind of case, the form its text names, the `--takeAll` clause after each of the fourteen and the description's sentence, from the texts the suite's other tests meet, and fails on any text in `src/operations/brain-rules/` or the command's description that says "install the firmware again".
- A concept header that lost its `TapestryNode` label makes R1 and the others `cannot-run`, and neither clause of the reason fits it: `plan` reads labels without comparing them. What a run does with such a node was not tried.
- A change to `plan`, such as a plain run that puts back missing links, means these texts change with it.

## Measured

On a throwaway `neo4j:5.26` container (auth off, bolt on 127.0.0.1 only), with the setup's constraints and indexes, firmware v1.0.0 installed by a plain run (460 nodes added, 936 links), and `rules check-brain` over the graph after each step. The fresh install's findings: R5's nine supersets and R0's `no-key-rule`.

| Change by hand | Plain run | `--take` | `--takeAll` |
|---|---|---|---|
| Class thread propagation's JSON alias edited (R2 and R8 find it) | kept; findings stay | naming it: changed; findings gone | |
| A graph-rule item's name edited | put back | | |
| Four links cut: the tag header out of κ, tag's IS_THE_JSON_SCHEMA_FOR, π out of ρ's set, that set out of τ (R1 twice, R9) | 4 links kept, missing; findings stay | naming the three ends: the same | 4 links added; back to the fresh install's findings |
| A second IS_THE_CONCEPT_FOR from tag's header (R5 `many-supersets`) | | | the link stays; the finding stays |
| ρ's and word's headers deleted with their tags (R1 `cannot-run`, R8 `no-concept`, 13 types R2 `not-declared`) | 2 nodes and 17 links added; back to the fresh install's findings | | |

The nine supersets stayed findings after `--takeAll`. The container was removed after the runs.
