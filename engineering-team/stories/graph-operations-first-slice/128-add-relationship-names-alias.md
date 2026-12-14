# Story 128: add-relationship's help and refusal say the type is read from `alias`

**Status:** Approved
**Created:** 2026-12-14
**Type:** Bug

## Background

`graph add-relationship` adds a relationship only of a type the graph declares. The rule `relationship-type-allowed` (`src/operations/rules/relationship-type-allowed.js`) guards it: a type no element of the instance's relationship type concept declares is refused `undeclared-type`. The rule reads one field of each element's JSON, `relationshipType.alias` (`aliasOf` and `declaredTypes`); it never reads the element's name or slug.

The help doesn't say so. Its description says `type` must be "a relationship type the graph declares, as an element of its relationship type concept", and ends "Declare a type before adding relationships of it." The refusal says "Declare it first, as an element of the relationship type concept (`39998:<TA>:relationship-type`), then add relationships of it." Neither names the field, and neither gives a call. Firmware's relationship type schema has no `alias` property and calls `slug` "the SCREAMING_SNAKE_CASE identifier", while `graph create-element` makes the slug from the name, so a reader who goes by the schema declares a type the rule can't see. An agent given only the CLI and its skill took ten calls to find `alias` (`engineering-team/audits/skills-layer/fresh-agent-test.md`).

The CLI skill already has the recipe (`clients/cli/skill/SKILL.md`, Make, "A relationship"): an element of firmware's relationship type concept, made with `graph create-element`, whose fields hold `alias` with the type's name; the type is read from `alias` alone. The brain rule R2 already words its way on the same way: "with relationshipType.alias <TYPE> in its json" (`src/operations/brain-rules/r2.js`). This story makes the operation's help and its refusal say the same, with a call that works as written.

Who it is for: an instance's owner and admin agents, who add relationships through the CLI and read its help and its refusals to learn what to do next.

## User-facing description

As an owner or admin agent, I want `graph add-relationship`'s help and its `undeclared-type` refusal to say that a type is declared by an element whose `alias` holds its name, and to give me the `graph create-element` call that declares it, so that I can declare a type in one call and then add relationships of it.

## Acceptance criteria

- [ ] AC1. The description names `alias`. `graph add-relationship`'s description says a type is declared by an element of the relationship type concept whose `alias` field holds the type's name; it gives an example `graph create-element` call with `--concept`, `--name` and `--fields` holding `alias`; and it says the element's name and slug are not read.
- [ ] AC2. The refusal names `relationshipType.alias` and gives the call. On a graph that holds the relationship type concept, the `undeclared-type` message names `relationshipType.alias` and ends with a `graph create-element` call that has this instance's relationship type concept (its header's tapestryKey) and the refused type filled in.
- [ ] AC3. The call works as written. Given an instance whose relationship type concept has firmware v1.0.0's JSON schema, when an owner's `graph add-relationship` is refused `undeclared-type`, the call at the end of its message is run through the command line as written, and the same `graph add-relationship` is run again, then the call makes the element and the second add-relationship answers `added`.
- [ ] AC4. The other branch is unchanged. The `undeclared-type` message for a graph with no relationship type concept, with and without the assistant key, is as it was, character for character; so is the `reserved-type` message.
- [ ] AC5. No firmware file changes. Nothing under `firmware/` changes, nor `docs/GRAPH_RULES.md`. The rule's `summary` and its refusals' `when` texts are as they were, so `node src/firmware/graph-rules.js --check` exits 0.

## Decisions

The refusal reads the header's tapestryKey. `graph create-element` takes the concept as its header's tapestryKey; the rule held only the header's address. The rule's header read now returns the header's tapestryKey too, and the message puts it in the call. Only a key of a tapestryKey's shape counts. A header with no tapestryKey, or only the `'{}'` placeholder an older import left, can't be named to `graph create-element`, and `graph resolve` never lists such a node, so its call says in place of the key that the header has none yet and that the owner's `lifecycle migrate --migration tapestry-keys` gives it one (review round 1, finding 1).

The same message reaches two other callers. `graph remove-relationship` has the same guard, so its refusal gives the same call, with the old words "then add relationships of it". `graph adopt`'s set-up check puts the message inside its own `not-set-up` refusal, which now holds the call too. Neither needs a change: the call is right for both.

The call's name is the type's words in lower case. `MENTIONS` gets `--name 'mentions'`, `PART_OF_2` gets `--name 'part of 2'`. The rule never reads the name, so any name works; this one reads as firmware's own elements' names do. Name and fields are quoted for a shell.

This story records its decisions here rather than in an ADR, since it changes no refusal's status or code, and no route, schema or earlier decision. This touches `src/operations/rules/`, which changes only with the repo owner's word; the book of work this story belongs to was approved with this change in it.

## Concepts touched

- `39998:<TA>:relationship-type` (firmware's relationship type concept): its elements declare the types `graph add-relationship` takes. No change to the concept or its schema.

## Out of scope

- Firmware's relationship type schema gaining an `alias` property, and `slug` described as the slug the name gives. That is a firmware change, made in a firmware release.
- The brain rule R2's own message, which already names `relationshipType.alias`.
- An element already named as the call names it, but without `alias`: `graph create-element` answers `already-exists`, naming `fields.alias` in `differs`, and the call doesn't declare the type. `graph update-node --fields` gives such an element `alias`; neither text says so.

## Linked artifacts

- Test plan: `engineering-team/stories/graph-operations-first-slice/128-add-relationship-names-alias.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/128-add-relationship-names-alias.md`
