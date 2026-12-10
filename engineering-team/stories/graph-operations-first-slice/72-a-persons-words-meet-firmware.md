# Story 72: Decide how a person's words meet firmware's own concepts

**Status:** Draft
**Created:** 2026-12-09
**Type:** Decision

## Background

An agent with only the external CLI and `clients/cli/skill/SKILL.md` was asked to model a person's dogs and cats on an instance running firmware 1.0.0. Firmware already has a `dog` concept, with a breed list of two and an instance called Rover, and the property writes refuse to change a firmware concept (`firmware-concept`). Nothing told the agent what to do. `graph create-concept`'s list of similar concepts didn't name firmware's `dog` when the agent asked for "pet dog". The agent made `pet dog` and `pet cat`, a naming guess its person would have to confirm.

The agent also left out a `pet` concept above the two. It could have linked both supersets under a `pet` superset with `graph link-set`, but nothing says how a node reached through two concepts is judged against both schemas.

The firmware is being rebuilt by hand, tier by tier, from the kernel. The plan for its first tiers leaves out `dog`, its breeds and Rover. Until that firmware ships, every instance on 1.0.0 has them.

## User-facing description

As an agent building a person's concepts, I want to know what to do when the person's word names a concept firmware already has, and how a node that is an instance of two concepts is judged, so that I don't guess and my person doesn't have to undo the guess.

## Acceptance criteria

The ADR answers each question with its options, what each costs, which answer holds if firmware drops its example concepts, and a recommendation:

- [ ] **AC1.** Whether firmware ships example concepts such as `dog`.
- [ ] **AC2.** When a person's word matches a firmware concept, whether an agent makes its own concept, extends firmware's, or asks its person.
- [ ] **AC3.** Whether `create-concept`'s `similar` list includes firmware's concepts.
- [ ] **AC4.** What a node that is an instance of two concepts must fit: one schema, both, or something else, read against what `graph list-misfits` and the rules judge today.
- [ ] **AC5.** The ADR names where each answer is written for agents to read (the CLI skill, an operation's help) and the build work each answer needs, so the stories that follow can be drafted from it.

## Concepts touched

- `dog` (firmware 1.0.0), with its breed list and its instance Rover.
- Any concept a person makes, and the meta-concepts that hold concepts and supersets.

## Out of scope

- Building any of it. Changes to the skill, help text, `similar`, `list-misfits` or the rules come in stories drafted after the ruling.
- The contents of the new firmware, which its owner decides.
- Subsumption by meaning (a kind-of edge between concept nodes), beyond saying how it bears on question 4.

## Open questions

None for the story. The ADR lists the questions for the decider.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md`
- Test plan: none; a decision with no code.
- Review: `engineering-team/reviews/graph-operations-first-slice/72-a-persons-words-meet-firmware.md`
