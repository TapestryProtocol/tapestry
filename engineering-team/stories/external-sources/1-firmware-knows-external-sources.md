# Story 1: Firmware knows external sources

**Status:** Approved
**Created:** 2026-12-03
**Type:** Feature

## Background
Loom proposal P-177 asks that a person can adopt items other people add to a list of theirs: their own plain element, `SOURCED_FROM` an element of `external source` that says where it came from (`docs/EXTERNAL_SOURCES_DESIGN_HANDOFF.md` §2). Vinney ruled that these concepts ship in firmware (handoff §5, Q4), so that every instance can read and write them, and so that a `SOURCED_FROM` relationship letter yields its relationship: BIBLE §6 ("How `import nostr` records an event") lets a letter through only for a type firmware declares.

Today no instance has them except by hand. Vinney's vinney.tapestry.ninja made `source type`, `external source` and `SOURCED_FROM` itself on 2026-12-02 and published them on dcosl, and it holds two adopted rabbit breeds that use them.

Everything later in the epic (adopt one item, follow a list) reads and writes these concepts, so they come first. On its own, the story lets a person record an external source by hand in the concept pages.

## User-facing description
As the owner of a Tapestry instance, I want my instance to know what an external source is, so that when I keep my own element for something someone else published, I can record where it came from in a way every Tapestry reads the same.

## Acceptance criteria
- [ ] Given a fresh instance, when firmware is installed, then the concept `source type` exists, and firmware's existing `nostr event` concept is one of its elements.
- [ ] Given a fresh instance, when firmware is installed, then the concept `external source` exists with the properties `source type`, `b tag` and `b tag type`. The values `source type` allows are exactly the elements of the `source type` concept (it ENUMERATES the property), so `nostr event` is allowed and an arbitrary word is not.
- [ ] Given a fresh instance, when firmware is installed, then `SOURCED_FROM` is one of the firmware's relationship types.
- [ ] Given a relationship letter `SOURCED_FROM` from one of an author's elements to another of that author's elements, when the instance imports it, then the graph holds that `SOURCED_FROM` relationship between the two. Given the same letter between two nodes by different authors, nothing is derived, as today.
- [ ] Given an element of `external source` carrying `["b", "<another author's element address>", "inherit"]`, when the instance imports it, then the graph holds `INHERITS_FROM` from the external source to that element (Inherit-From's existing derivation, now checked for an external source).
- [ ] Given an instance that already made `source type`, `external source` or `SOURCED_FROM` by hand, with elements in them (as vinney.tapestry.ninja has), when firmware is reinstalled, then those elements and their relationships are all still there (BIBLE §30: a reinstall destroys no locally-authored state).

## Concepts touched
- `39998:<TA>:nostr-event` — `nostr event` (existing firmware concept; becomes the first element of `source type`)
- `39998:<TA>:source-type` — `source type` (new)
- `39998:<TA>:external-source` — `external source` (new)
- `39998:<TA>:relationship-type` — `relationship type` (gains `SOURCED_FROM`)
- `39998:<TA>:property`, `39998:<TA>:json-schema` — the new properties and schemas

`<TA>` is each instance's own assistant key, resolved at runtime (never hard-coded).

## Out of scope
- Adopting an item (story 2) and following a list (story 3).
- The docs that supersede the curated copy (story 4).
- Amending the `b` spec so element 2 may be an event id (see Open questions).
- Moving firmware to signed releases (Loom A10.45–A10.53, David's). This story adds to `firmware/` as it is today.
- Adopting the copies vinney.tapestry.ninja published on dcosl as these concepts' shared twins.

## Open questions
- **What `b tag` may name (Q3).** Vinney, 2026-12-03: the external source "probably doesn't care what is being b-tagged to". So `b tag` holds whatever the external source's `b` names: an address today, and an event id too if the `b` spec is amended to allow ids (Inherit-From's element 2 is an a-tag by wording, copied from `z`/`n`/`s` in `community-reference` ADR 0027, never argued against). No separate `event id` property. The amendment, if Vinney wants it, is its own docs-mode story, not this one.
- **Where the meaning lives (Q7, answered):** no new draft spec. The firmware concepts' descriptions carry what an external source is and how it is used (the `b` is `inherit`; `SOURCED_FROM` points from my element to the external source; one element per name), so their wording is part of this story; story 4 points the existing drafts at them.
- **A firmware version bump:** a new firmware version, or additions to v1.0.0? The Architect checks against David's firmware release work (Loom A10.45–A10.53) before choosing.
- Test Design applies (not docs-mode).

## Linked artifacts
- ADR: `engineering-team/decisions/external-sources/0001-firmware-external-sources.md`
- Test plan: `engineering-team/stories/external-sources/1-firmware-knows-external-sources.test-plan.md`
- Review: (filled in after Review phase)
