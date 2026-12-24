# ADR 0013: A retired concept takes nothing new

**Status:** Proposed
**Date:** 2026-12-23
**Story:** `engineering-team/stories/fibercode-v2/13-a-retired-concept.md`

## Context

An update keeps what its weft retires, marked with the weft and version (ADR 0005). A form offers no retired field (ADR 0007, Decision 5). A retired concept had only the mark: the app listed it as any other and took new things in it.

## Decision

1. **`graph create-element` and `graph add-to-concept` refuse a retired concept** (`retired-concept`), naming the weft and version. A repeat of a call that already made its element still answers `already-exists`.
2. **What is in it is not touched.** It can be renamed, changed, moved between the concept's sets, put in one more of them, and taken out.
3. **`graph list-concepts` and `graph describe-concept` give `retired`** on such a concept alone, and `takes` is false for it, so the chooser of concepts leaves it out.
4. **The Explorer says so** on the concept's page and beside its name in the table, and shows no "New element" there.

## Consequences

- A person's own concept under a retired one still takes new things: nobody retired it.
- A newer version that takes the mark off gives the concept back.
- On a clean install a retired concept isn't there at all, unless something uses it (ADR 0005).
- **Firmware reinstall required?** No.
