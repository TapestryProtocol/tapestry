# Live check: the protected-concepts guard with local trust off

**Date:** 2026-12-11
**Code:** `staging` at `d2a8ef911`, which holds story 100's guard (ADR graph-operations-first-slice/0100)
**Instance:** run from a checkout (`node scripts/run-from-checkout.js up`, docs/DEVELOPMENT.md), so local trust is off, with `neo4j:5.26` and `redis:7-alpine` in containers. The server ran with node 24 on an Apple M4 Pro laptop; Neo4j's container had 2 GB, a 768 MB heap and a 384 MB page cache.
**Callers:** two external CLI profiles in one throwaway home, each with a key made for this check. `owner` signed in as the instance's owner and `agent` as its one admin. `tapestry whoami` answered `owner` and `admin`.

Story 100's suites run the guard on the test fake and on the Cypher engine. This is its first run against Neo4j, with each caller's sign-in deciding who it is.

## Setup

1. The owner ran `lifecycle migrate --migration tapestry-keys` and `lifecycle seed-firmware`.
2. The owner made three concepts with `graph create-concept`: `protected`, `ruling` and `puzzle`.

## The check

| Step | Who | Command | Answer |
|---|---|---|---|
| 1 | agent | `graph create-element --concept <puzzle> --name Jigsaw` | Made. `puzzle` isn't marked yet. |
| 2 | owner | `graph add-to-concept --node <puzzle> --concept <protected> --fields '{"description": …}'` | Marked. |
| 3 | agent | `graph create-element --concept <puzzle> --name Rubik` | Refused 403 `protected-concept`, exit 1. `concepts` is puzzle's header. The words: it would change "puzzle", which the owner protects, and it cites no ruling; stop, ask the owner for a ruling that names it, and send the same write again with `ruling`. |
| 4 | agent | `graph remove-from-concept --node <puzzle> --concept <protected>` | Refused `protected-concept`: it would change "protected", the owner's own list, which no ruling opens. |
| 5 | owner | `graph create-element --concept <ruling> --name puzzle-ruling --fields '{"description": …, "concepts": ["<puzzle>"]}'` | Made. Its tapestryKey is the ruling. |
| 6 | agent | step 3 again with `--ruling` set to a ruling that names another concept | Refused: the ruling it cites doesn't name "puzzle". |
| 7 | agent | step 3 again with `--ruling <puzzle-ruling>` | Made. Its change entry has `by: { role: admin, pubkey: <the agent's> }` and `ruling: <puzzle-ruling>`. |

An earlier try at the same check showed two more things:

- **The mark takes fields.** `protected`'s schema, as `graph create-concept` makes it, asks each element for a `description`. Without `--fields`, the owner's `add-to-concept` is refused `invalid-fields`, so the concept isn't marked and an agent's writes to it still pass.
- **An agent can't write a ruling.** The agent's `graph create-element` in `ruling`, naming another concept, was refused `protected-concept` as a change to the owner's own list.

## Timing

Each figure is wall-clock time for one CLI call, from start to answer, with the CLI's sign-in already made. Each single write is the median of five calls and each 20-step batch the median of three. Every write is `graph create-element` in `puzzle`. The agent cites the ruling, so the guard reads the protected state before and after each write and passes it. The owner's calls aren't held and serve as the control. The elements were put in by the owner with `graph batch`, 500 steps at a time. Each timing round added about 130 elements of its own, so the sizes are approximate.

| Elements in `puzzle` | Owner, one write | Agent, one write | Owner, batch of 20 | Agent, batch of 20 |
|---|---|---|---|---|
| ~10 | 0.12 s | 0.16 s | 0.66 s | 0.91 s |
| ~1,000 | 0.15 s | 0.17 s | 0.64 s | 1.03 s |
| ~5,000 | 0.15 s | 0.19 s | 0.81 s | 1.75 s |

One batch of 200 steps at about 5,400 elements took 7.7 s for the owner and 16.2 s for the agent.

## What it shows

- The guard holds and opens as ADR 0100 says on Neo4j, with each caller's sign-in deciding who is held. The refusals' words and `concepts` are the ones ADR 0100 Decision 4 gives.
- A single write costs an agent 0.02 to 0.04 s more than the owner on a protected concept of up to 5,000 elements.
- A batch costs more as the protected concept grows. The guard reads the whole protected state twice for each step (ADR 0100, Consequences). At about 5,400 elements that is about 43 ms a step, so an agent's batch at the cap of 500 steps would take about 40 s there, against about 19 s for the owner. The follow-up in ADR 0100's Out of scope (a step takes the state the step before it read) is what would cut it.
- Not measured: a concept with deep subconcepts, several protected concepts at once, or a hosted brain's Neo4j.
