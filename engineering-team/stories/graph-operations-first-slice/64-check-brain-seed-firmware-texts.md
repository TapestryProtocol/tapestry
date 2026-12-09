# Story 64: `rules check-brain` says what each form of `lifecycle seed-firmware` puts back

**Status:** Done
**Created:** 2026-12-09
**Type:** Fix (text only)

## Background

Stories 57 to 63 gave `rules check-brain` ways on and cannot-run reasons that tell the owner to "install the firmware again (lifecycle seed-firmware)". A run of `lifecycle seed-firmware` does less than that says, and what it does depends on its form (`catalog/lifecycle/_seed.js`, `plan`):

- A firmware node that is gone: a plain run makes it again, with its links.
- A firmware node edited since the install: a plain run keeps it as it is; `--take <ref>` naming it, or `--takeAll`, writes it again as its file says.
- A link gone between two nodes that are both there: a plain run leaves it out, and so does `--take`; only `--takeAll` puts it back.
- A link added since the install: no run takes it out.
- A graph-rule item: any run puts it back.

So a text that sends the owner to a plain run for a membership taken out since the install sends them to a run that changes nothing. Story 63 wrote `tapestry-link-names-a-node`'s ways on by form; the others still say "install the firmware again".

## User-facing description

As the owner, when `rules check-brain` sends me to `lifecycle seed-firmware`, I want it to name the form of the command that mends my case, or to say that none does, so that I run the right one.

## Acceptance criteria

- [ ] **AC1: Each text names its form.** Every way on and cannot-run reason in `src/operations/brain-rules/` that names `lifecycle seed-firmware` names the form that mends its case (a plain run, `--take` naming the node, `--takeAll`), or says that no run does (a link or membership added since; the supersets a fresh install of firmware v1.0.0 leaves out of the superset concept). Each text that names `--takeAll` says that it also rewrites every firmware node edited since, in one clause, the same everywhere.
- [ ] **AC2: The texts changed.** `enumerated-value-allowed`'s firmware way on (story 63's wording for an edited node); R1's structural and firmware ways on and its cannot-run reason; the cannot-run reason R3, R4, R5, R7 and R9 share; R3's, R5's (each code), R6's, R2's and R8's (each code) firmware ways on; R7's `not-validated` and `not-an-intension` and R9's firmware ways on, which now say `--takeAll` puts back what a plain run doesn't. The description of `rules check-brain` says the same of R1's and the others' cannot-run.
- [ ] **AC3: True texts stay.** R0's `no-node`, R4's firmware way on, R7's `validates-many` and `tapestry-link-names-a-node`'s are unchanged.
- [ ] **AC4: A regression fails.** A test pins, for each kind of case, the form its text names, and fails on any text in the folder or the description that says "install the firmware again".
- [ ] **AC5: Nothing else moves.** No rule finds, counts or pages differently, and the cursor's version stays `brain-rules-7`. Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes.

## Out of scope

- A change to `lifecycle seed-firmware`, such as a plain run that puts back missing links.
- The supersets a fresh install leaves outside the superset concept (ledger row `2026-12-08-install-leaves-supersets-outside-sigma`).
- A concept header that lost a label: what a run does with it was not tried, and the texts say nothing of it.
