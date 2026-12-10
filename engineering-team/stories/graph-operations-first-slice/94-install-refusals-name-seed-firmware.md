# Story 94: The graph operations' "install it first" refusals name lifecycle seed-firmware

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 73 made `POST /api/firmware/install` refuse while local trust is off: with `TAPESTRY_LOCAL_TRUST=off` the owner or an admin who calls it is answered 409 `local-trust-off`, and its sentence says to put firmware in with `lifecycle seed-firmware` instead. Its Follow-up names the refusals that still send a caller to the route.

When the graph has no firmware, or the instance has no assistant key, these refusals end with the same advice, "Install it first (POST /api/firmware/install), then try again":

| File | Line on `staging` | What it reports |
|---|---|---|
| `src/operations/catalog/graph/_properties.js` | 599 | no assistant key, the author of every property node |
| `src/operations/catalog/graph/_properties.js` | 606 | no property concept with a superset |
| `src/operations/catalog/graph/_elements.js` | 172 | no assistant key, so no element can be made |
| `src/operations/catalog/graph/_concepts.js` | 738 | no concept a new concept's nodes join |
| `src/operations/catalog/graph/_concepts.js` | 766 | no concept-header concept |
| `src/operations/catalog/graph/_memberships.js` | 103 | no assistant key, so no membership can be judged |
| `src/operations/catalog/graph/_removal.js` | 69 | no assistant key, or no concept-header concept (one builder, two callers) |
| `src/operations/catalog/graph/_fields.js` | 80 | no set of neo4j properties that are also fields ("Install the firmware first") |
| `src/operations/catalog/graph/create-set.js` | 77 | no assistant key, or no set concept with a superset |
| `src/operations/catalog/graph/update-node.js` | 212 | no assistant key |
| `src/operations/catalog/graph/delete-node.js` | 159 | no assistant key |
| `src/api/concept/pullClassThread.js` | 135 | no community superset for the class thread's anchor ("Run firmware install first") |

That is twelve sentences in ten files. Each graph operation's refusal has the code `not-installed` and the status 409; the class-thread route answers 400 with `success: false` and an `error`.

On an instance run from a checkout, where local trust is off, a caller who follows the advice is refused a second time before the route's own sentence names the operation that works. `docs/GRAPH_OPERATIONS_CATALOG.md` already lists `lifecycle seed-firmware` as the operation that stands for the route.

No suite pins the advice. The suites that reach these refusals check the code and the status, and some check that the sentence names a missing address; none reads the words "Install it first".

## User-facing description

As a person or an agent who calls a graph operation on an instance with no firmware, I want the refusal to name the operation that puts firmware in on this instance, so that I don't try a route that refuses me first.

## Acceptance criteria

- [x] **AC1: The graph operations' advice names seed-firmware.** Of the eleven sentences under `src/operations/catalog/graph/` in the table above, in the ten outside `_fields.js`, `Install it first (POST /api/firmware/install), then try again.` becomes `Install it first with lifecycle seed-firmware, then try again.` In `_fields.js`, `Install the firmware first (POST /api/firmware/install), then try again.` becomes `Install the firmware first with lifecycle seed-firmware, then try again.` The rest of each sentence is as it was, character for character: what it says is missing, the addresses it names, and `Nothing changed.` where it ends with it.
- [x] **AC2: Each sentence is held by running it.** For each of the eleven sentences, a test reaches the refusal by calling the operation (or the helper that throws it) with the graph or key it reports missing, and checks that the message contains the AC1 sentence and does not contain `/api/firmware/install`. `_removal.js`'s builder is reached through both of its callers, and `create-set.js`'s through both of its causes. A test that reads the source does not count for this criterion.
- [x] **AC3: No graph operation sends a caller to the route.** A sweep over every `.js` file under `src/operations/catalog/graph/` finds no `/api/firmware/install`, so a refusal added later can't bring the route back.
- [x] **AC4: The class-thread refusal says what the route needs.** In `src/api/concept/pullClassThread.js`, `Run firmware install first (POST /api/firmware/install) to wire the #11 anchor before invoking Phase B.` becomes `Run firmware install first (POST /api/firmware/install), which needs TAPESTRY_LOCAL_TRUST on, to wire the #11 anchor before invoking Phase B; lifecycle seed-firmware doesn't fetch the community Superset.` What comes before it, the status 400 and the body's shape are as they were. A test holds the sentence to these words.
- [x] **AC5: Nothing else changes.** No refusal code, status or declared `when` changes. No suite's existing assertion is loosened. Nothing under `src/firmware/`, `src/operations/rules/` or `firmware/` changes, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Decisions

**Name seed-firmware alone.** Seed-firmware installs under either setting of local trust, and the route under one. `lifecycle status` already tells a caller with no firmware that "lifecycle seed-firmware installs it" (`src/operations/catalog/lifecycle/status.js`), and `docs/GRAPH_OPERATIONS_CATALOG.md` lists it as the operation that stands for the route. A sentence that named both, each under a condition, would ask the caller to know a setting the refusal can't show them. ADR 0043 says the route stays the install because it signs what it writes, and seed-firmware's own answer says that nothing was signed or sent to any relay, so a caller learns it there. This story doesn't amend ADR 0043: the route is unchanged and still the install that signs.

**Change the advice, not the diagnosis.** Seven of the sentences fire because the instance has no assistant key, and they call that "the firmware isn't installed". Seed-firmware refuses `no-assistant` on such an instance, as the route fails on it, so for those sentences the new advice leads to a second refusal, as the old one did. Saying what makes an assistant key is a change to what each refusal reports, and is left to a follow-up.

**The class-thread refusal keeps the route, and says what it needs.** This one differs from the task, which asks every one of these refusals to name seed-firmware as the way in. It fires when the community superset a class-thread pull starts from (`39999:<curator>:<slug>-superset`) isn't in the graph. Only the route makes that node: `src/firmware/install.js` (lines 1197 to 1233 on `staging`) fetches it from the community reference's relay hints, publishes it and labels it `Superset`, and wires its `IS_A_SUPERSET_OF` link after. Seed-firmware's source, `src/firmware/target.js`, asks no graph, relay or key, as its header says. For a community reference it writes the header's `b` pointer and its `REFERENCES` claim (lines 478 to 492), and no superset. So a sentence sending the caller to seed-firmware would send them to an install that doesn't make what is missing. Left as it was, the sentence would send a caller on an instance with local trust off to a 409, with nothing in it to say why. So it keeps the route, says the route needs `TAPESTRY_LOCAL_TRUST` on, and says seed-firmware doesn't fetch the community superset. That is true with local trust on or off.

**A Decisions section, no ADR.** No route, code, status or earlier decision changes.

## Out of scope

- Retiring the HTTP route. Another task may.
- What each refusal says is missing. The refusals that fire on "no assistant key" call it "the firmware isn't installed", and neither the route nor seed-firmware makes an assistant key: seed-firmware refuses `no-assistant` itself. Saying so is a change to each refusal's diagnosis, not its advice.
- The refusal codes, statuses and the `when` text of each operation's declared refusals.
- `AGENTS.md` §6 and other docs that show the route as the way to reinstall firmware.

## Follow-up

- **Seed-firmware and the community superset.** Seed-firmware can't wire the community superset a class-thread pull starts from, so with local trust off nothing can. A follow-up could have it fetch and write that node, or give the class-thread pull another way to its anchor.
- **A rule's own advice.** `src/operations/rules/relationship-type-allowed.js` ends a refusal with "Install the firmware first." and names no way to do it. The rules folder is protected, so this story leaves it.
- **The assistant key.** The refusals that fire on "no assistant key" could say what makes one, instead of sending the caller to an install that refuses too.

## Linked artifacts

- Story 73: `engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md` (its Follow-up)
- Test plan: `engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.test-plan.md`
