# Story 137: the Explorer names the element a readable value stands for

**Status:** Approved
**Created:** 2026-12-29
**Type:** Bug. The owner approved it as described in the session, "Fix the sentence" (2026-12-29). Architecture is skipped, as the fix is plain.
**Builds on:** `graph-operations-first-slice` #136 (a property names the format of its values) and `tapestry-explorer-connections` #4 (links by key in a word).

## Background

Since #136 a property's values can be readable text, such as a rabbit breed's slug. On staging, *rabbit*'s breed takes `rabbitBreed.slug`, and Thumper holds `dutch`, which names the breed Dutch. The rules accept it and the edit form shows "Dutch". Thumper's page, read without editing, still says under `dutch`: "Plain text. It links to no element of the concept rabbit breed." That is untrue. The page knows only `tapestry:<tapestryKey>` values. Story #136 and its reviews missed it.

## User-facing description

As someone reading a word in the Explorer, I want a readable value to show the element it names, so that the page tells the truth and I can open the element.

## Acceptance criteria

- [x] **AC1.** Given a field whose property names a format, when a value in it names an element of the source concept, then the page shows the element's name as a link to it, with no caption. The same holds for each value of a list.
- [x] **AC2.** Given a value there that names no element, then the page shows the text with today's caption.
- [x] **AC3.** An element counts from the owner's point of view, as it does when the value is judged. Another author's element with the same text gives a value no other name.
- [x] **AC4.** A field whose property names no format reads as before, on the page and in `graph list-node-fields`.

## Out of scope

- Values below the top level of a section, for which the page shows no such caption today.
- Any change to what a word holds.

## Linked artifacts

- ADR: none
- Test plan: `engineering-team/stories/graph-operations-first-slice/137-the-explorer-names-readable-values.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/137-the-explorer-names-readable-values.md`
