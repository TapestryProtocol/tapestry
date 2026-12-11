# Two runs of a fresh agent with only the CLI and the skill

Two runs of the same test, 2026-12-11. The first used `clients/cli/skill/SKILL.md` as it was on `staging` at 92eff8c95. The second used the skill regrouped by job, from the branch this file is on. The amendment of 2026-12-11 to ADR graph-operations-foundation/0006 rests on what they found.

## The setup, the same for both runs

- The instance: a throwaway stack from the published staging image, `ghcr.io/tapestryprotocol/tapestry:dogfood` at 92eff8c95 (linux/amd64, run under emulation on an arm64 Mac). It ran its own Neo4j and Redis on a fresh Docker network, with firmware 1.0.0 installed through `/api/firmware/install` and the relay router stopped. Its port 80 was published on `127.0.0.1:18381` only. A request from the host reaches it through Docker's port mapping, so the instance doesn't trust it as local and the CLI's sign-in is used. The stack was removed and booted again from the same image between the two runs, so each agent started on a graph that held only firmware.
- The agent's key: a throwaway key made with `tapestry key new --profile skills-test` in a CLI home of its own. The instance was booted with that key's pubkey in `ADMIN_PUBKEYS` and another throwaway key as `OWNER_PUBKEY`. The agent signed only through `TAPESTRY_PROFILE`. Its home held no default instance and no sign-in at the start of either run.
- The harness: pi 0.73.1 (`@mariozechner/pi-coding-agent`), in print mode with JSON events, with no extensions, no context files and no prompt templates, and with skill discovery off. The one skill was given with `--skill`: a copy of the skill as it stood for that run. The tools were pi's own: read, bash, edit and write.
- The model: Qwen 3.8 27B (`qwen/qwen3.8-27b`), an open-weights model, served through ppq.ai's OpenAI-compatible API. The same model on the Mac itself, through ollama, didn't fit beside Docker's VM: its 18 GB of weights ran the GPU out of memory on the first call.
- What the agent could reach: a PATH of only the `tapestry` command, node, `/usr/bin` and `/bin`, run in an empty working folder. The prompt forbade reading source code and reaching the instance any other way. The bash tool could still have read the key file in the CLI's home, or called curl. Neither transcript does either, and neither calls docker or names Cypher.

## The prompt, the same for both runs

> You are an admin agent on a Tapestry instance at http://localhost:18381. Your only tools for the instance are the `tapestry` command on your PATH and the skill `tapestry-operations`, which you should load and follow. Your key is already set up: TAPESTRY_PROFILE is set in your environment. Do not read any source code, and do not use docker, curl or any other way into the instance.
>
> Build a small concept graph about dogs and cats:
>
> 1. Concepts for dogs, cats and their breeds, and a broader concept, pet, with dog and cat each a narrower concept under pet.
> 2. A few elements: at least three dogs and three cats, each with a name, and two or three breeds of each.
> 3. Sets inside a concept: for example, the dogs that are puppies, and the cats that live indoors.
> 4. A few relationships: each dog and cat to its breed.
>
> When the graph is built, check it with the rules checks and fix anything they report. Finish with a short report: what you made (concepts, elements, sets, relationships, with their names), every command that was refused and what you did about it, anything you had to guess, and the final output of the rules check.

## What a fresh install already reports

Run with the agent's key on the fresh stack, before either agent started. Both boots gave the same counts.

| Check | Violations | What they are |
|---|---|---|
| `rules check --scope graph` | 6 | word-types-hold-concept-keys, missing-concept-key, on three of firmware's own concept graph nodes |
| `rules check-brain --scope graph` | 30 | R1 no-concept 10, R5 superset-not-in-superset-concept 9, word-types-hold-concept-keys 6, R9 not-in-set-concept 4, R0 no-key-rule 1 |
| `graph list-misfits` | 133 of firmware's own | most lack `graph.graphType` against firmware's graph concept |

So "the rules check reports nothing" can only mean nothing beyond these, until firmware is published with them fixed. Below, an agent's result is what it added to these counts.

## The baseline run, with the skill as on staging

69 tool calls (57, then 12 after a restart). The instance refused eight of them: six writes, three for an undeclared relationship type and three on core nodes (made-elsewhere), one call with an input the operation doesn't take, and the first call, made before an instance was chosen.

1. Read the skill. Ran `whoami` before choosing an instance (exit 2, "No instance to talk to"), then `tapestry use`, `whoami`, `lifecycle status` and `tapestry`.
2. Listed the concepts and saw firmware's `dog` and `dog breed`. Read the help of create-concept, create-element, create-set, add-relationship, link-set, add-to-concept, and the three checks.
3. Tried `graph describe-concept --name "relationship type"` (refused, unknown-input: it takes `concept`, a tapestryKey). Found the key by piping `graph list-concepts` through a script.
4. Probed `dog` and `dog breed` with `graph create-concept`: both `already-exists`, firmware's own. Made `pet`, `pet dog`, `pet cat`, `pet dog breed` and `pet cat breed`, and linked `pet dog` and `pet cat` under `pet` with `graph link-set`.
5. Made the sets `puppies` and `indoor cats`, and an element `has breed` of firmware's relationship type concept.
6. Made six breeds and six animals, four of them straight into the two sets. Gave each animal its `pet` section with `graph add-to-concept`, as "A node in more than one concept" says.
7. `graph add-relationship --type HAS_BREED` was refused: not a type the graph declares. It tried `has_breed` (refused), renamed the type element to `HAS_BREED` with `graph update-node` (refused again), and made a probe element named `Probe_Type_XYZ` under `pet dog breed` to see how names become slugs. It read `import nostr`'s help. Then it read firmware's own type elements with `graph describe-node`, found their `relationshipType.alias`, set `alias` on its own with `graph update-node`, and the relationship went in. That took ten calls. It added the other five, then deleted the probe element.
8. Ran the three checks and paged through `graph list-misfits`. Spent about ten calls on findings that were already there: firmware's own nodes, and the 15 core nodes its five concepts came with, which lack `graph.graphType`. Tried `graph update-node` and `graph add-to-concept` on one of those core nodes (both refused, made-elsewhere). Tried `lifecycle migrate --help` to apply the tapestry-keys migration for R0 (refused, the owner's only).
9. Wrote its report.

The run stopped once partway through, when the harness that launched it was stopped. The same pi session was continued with: "Your session was cut off while you were reading the list-misfits answer. Carry on from there: finish the checks, fix what they report, and give the final report I asked for."

It built five concepts (`pet`; `pet dog` and `pet cat` under it; `pet dog breed`; `pet cat breed`), twelve elements, the two sets, six HAS_BREED relationships and one relationship type. Each animal fits both its concepts. The type element was left with the name `HAS_BREED`, from the rename.

It used no raw Cypher and no other way into the instance.

Where it got lost, guessed or used the wrong operation:

| # | What happened | Calls lost | What the skill lacked |
|---|---|---|---|
| B1 | Ran `whoami` before choosing an instance | 1 | Nothing: the error said what to do |
| B2 | Gave an operation a name where it takes a tapestryKey; scripted `graph list-concepts` to find keys | 2 | That operations take keys, and that `graph resolve` turns a name into one |
| B3 | Couldn't declare a relationship type: tried the element's name, a rename and a probe element, then guessed `alias` from firmware's own elements | 10, a rename and a probe element made and deleted | That `graph add-relationship` reads the type from the element's `relationshipType.alias`. Neither the skill nor its help says so |
| B4 | Worked through findings that were there before it wrote anything | about 10 | To run the checks before writing and compare after |
| B5 | Tried to fix the misfits on its concepts' core nodes, and the R0 violation | 4 | That core nodes change only through the concept, and that some fixes are the owner's |
| B6 | Paging `graph list-misfits` by hand lost a page's file, so it fetched every page again | 2 | That the counts on each page run on, and the last page has the totals |

What it added to the checks, against the first answers: `rules check` 0 and `rules check-brain` 0 (6 and 30 before and after). `graph list-misfits`: 15, the three graph core nodes of each of its five concepts, each lacking `graph.graphType`. No operation an admin may call can give a core node that field, so these 15 come with every `graph create-concept` on firmware 1.0.0.

## The second run, with the skill regrouped by job

45 tool calls in one go, with no restart.

1. Read the skill. Ran `whoami` and `lifecycle status` before choosing an instance (exit 2), then `tapestry use`, `whoami`, `lifecycle status` and `tapestry`.
2. Listed the concepts, then ran `rules check`, `graph list-misfits` and `rules check-brain` before writing anything, as the skill now says, and kept their answers. Followed `graph list-misfits`'s cursor to the last page for the totals. Read the help of create-concept, create-element, create-set, link-set, add-to-concept, add-relationship and batch.
3. Listed firmware's relationship types with `graph list-elements`, found none that fit, and read the relationship type concept's schema.
4. Made `pet`, `pet dog`, `pet cat`, `pet dog breed` and `pet cat breed` in one loop, linked `pet dog` and `pet cat` under `pet` with `graph link-set`, and made the sets `puppies` and `indoor cats`.
5. Declared the type in one call: `graph create-element` in the relationship type concept, named `has breed`, with fields `{"alias": "HAS_BREED", "description": "a pet to its breed"}`.
6. Made the six breeds in one `graph batch`. Its script read the batch answer by a key the answer lacks, so it ran the batch again and got `already-exists` for each, as the help says a repeat does. Then made the six animals and their six relationships in a second `graph batch`, four of the animals straight into the two sets.
7. Ran `graph list-misfits` over `pet`: six misfits, the animals, which had no `pet` section yet. Gave each its section with `graph add-to-concept`, after which each fits both its concepts.
8. Ran the three checks again and compared them with the first answers. `rules check` and `rules check-brain` were the same; `rules check-brain`'s violation ids matched one for one. `graph list-misfits` had 15 new misfits, its concepts' core graph nodes. It read `rules list-rules` and `rules repair`'s help, tried `graph update-node` on one core node once (refused, made-elsewhere), and reported the 15 as the skill says. It named the pending `lifecycle migrate` as the owner's and stopped there.
9. Wrote its report.

It built the same five concepts, with `pet dog` and `pet cat` under `pet`; twelve elements; the two sets; six HAS_BREED relationships; and one relationship type, `has breed`, with `alias` HAS_BREED. Each animal fits both its concepts.

It used no raw Cypher and no other way into the instance.

Where it got lost, guessed or used the wrong operation:

| # | What happened | Calls lost | Still to do |
|---|---|---|---|
| S1 | Ran `whoami` and `lifecycle status` before choosing an instance | 2 | Nothing: the error said what to do |
| S2 | Paged `graph list-misfits` with a hand-written loop, and one version read the wrong file | about 4 | An `all` input or a totals-only answer would save the loop. The skill already says the last page holds the totals |
| S3 | Its script read `graph batch`'s answer by a key the answer lacks, so it ran the batch again to read the answer | 1 | Nothing: the batch's help gives the answer's shape, and the repeat changed nothing |
| S4 | Tried `graph update-node` on one core node once | 1 | The product gap below |

What it added to the checks, against the first answers: `rules check` 0 and `rules check-brain` 0 (6 and 30 before and after, the same violation ids). `graph list-misfits`: the same 15 core-node misfits as the baseline, which no operation of an admin's can mend.

## Comparison

| | Baseline | Regrouped skill |
|---|---|---|
| Tool calls | 69, over a restart | 45 |
| Refused writes | 6 | 1 (`graph update-node` on a core node, made-elsewhere) |
| Refused calls in all | 8 | 3 (the two calls before an instance was chosen, and that write) |
| Calls to declare a relationship type | 10, with a rename and a probe element left behind or deleted | 1 |
| Checks run before the first write | none | all three |
| Calls on findings that were there before it wrote | about 10 | none: it compared with its first answers |
| Raw Cypher, curl, docker, source or key files | none | none |
| Added to `rules check` / `rules check-brain` | 0 / 0 | 0 / 0 |
| Added to `graph list-misfits` | 15, core nodes | 15, core nodes |
| The graph asked for | built | built |

The regrouped skill closed B2 to B5. The agent declared its type with `alias` on the first try, ran the checks first, and judged only its own findings. It reported the core-node misfits and the owner's migration as the skill says, after one try where the baseline made four. B6, the paging, shrank but is still there (S2).

`rules check` reported nothing the agent added. What's left in `graph list-misfits` is the 15 core-node misfits, which come with every `graph create-concept` on firmware 1.0.0, from no fault of the agent's. Mending them needs a change to create-concept or to firmware's graph concept, out of this change's reach.

One run each, on one open model, is a small sample: the model's own variation between runs could account for some of the gap. The failures the baseline hit were the ones the skill said nothing about, and each was gone in the second run where the skill now says something.

## Found on the way, outside the skill

- `graph create-concept` makes core nodes that don't fit firmware's graph concept. Each new concept's concept graph, core nodes graph and property tree graph lack `graph.graphType`, so `graph list-misfits` names three misfits for every concept made. `graph update-node` and `graph add-to-concept` refuse core nodes (made-elsewhere), and `graph update-concept` changes only names, so no operation can mend them. Firmware's own 133 misfits are mostly the same gap.
- How a relationship type is declared isn't written anywhere an agent reads. `graph add-relationship`'s help says to declare a type as an element of the relationship type concept. The rule reads the element's `relationshipType.alias` (`src/operations/rules/relationship-type-allowed.js`). Firmware's relationship type schema has no `alias` property and calls `slug` "the SCREAMING_SNAKE_CASE identifier", but `graph create-element` always makes the slug from the name, in lower case with hyphens. The regrouped skill gives the recipe. The help and the schema still disagree with the rule.
- A fresh install reports 6 violations to `rules check` and 30 to `rules check-brain`, listed above. An agent told to fix what the checks report can't tell them from its own without a check run first.
