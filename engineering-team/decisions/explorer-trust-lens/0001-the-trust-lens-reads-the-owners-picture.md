# ADR 0001: The trust lens reads the owner's picture; graded trust waits for a server field

**Status:** Proposed
**Date:** 2026-12-20
**Story:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md`

## Context
`graph picture` already reads from a point of view (`pov=owner` default, `pov=everyone`), and the Explorer always asks for
everyone's (PRD 7.2, D57). From the owner's, a concept header counts by reads.js C2: no author, the instance's own, or its
author's `NostrUser.influence` above the cutoff, tested in the read's own Cypher at read time. The answer's `pov` says
whether any influence exists yet (`scored`). No Explorer read returns an author's influence value. `/api/get-profile-scores`
does, one pubkey at a time, but it answers 0 for an author with no score, which would fold "not scored" into "zero".

The picture "Concept headers only" (A11.35, in review) changes `GraphPicture.jsx`, `PictureCard.jsx`, `PictureFoot.jsx`,
`PicturePage.jsx`, `PreviewPanel.jsx`, `explorer.css`, `explorerWords.js` and `picture.js`.

## Options considered

### Option A — compare the everyone read with the owner read, in the browser
Read `picture?pov=owner` when the lens turns on. A concept kept there is trusted; one in everyone's picture but not in the
owner's is below the cutoff; `scored: false` makes every other author "not scored yet". No server change; the verdict is
exactly the server's own. Binary, not graded, and a per-author "has no score" reads as "below the cutoff".

### Option B — add `influence` to each node of the picture read
`graph picture` returns, beside C3's facts, the author's influence from the owner's web of trust (null when none). Graded
shading and a true per-author "not scored". Changes `picture.js`, its schema, the catalog doc and its tests, all of which
A11.35 is changing now.

### Option C — a new read `graph author-trust` (authors → influence, own, counts)
Graded and per author, in a file of its own, but a new operation also edits the operations catalog, the CLI skill's table
and the MCP pins.

## Decision
**Option A now**, because it needs no server change and touches the fewest files A11.35 is changing. **Option B** is the
proposal for graded trust, to be done after A11.35 merges: one optional field on C3's node, `influence`, null when the
author has no score, filled by the same `OPTIONAL MATCH (u:NostrUser {pubkey: …})` that `trust()` already makes.

## Consequences
- New pure module `src/lib/explorerTrust.js` (CJS, zero requires, `@tapestry/explorerTrust` alias): `trustVerdicts`,
  `withoutUntrusted`, `canShowOnlyTrusted`, `cardTrustName`, `TRUST_WORDS`.
- New `ui/src/pages/explorer/TrustLens.jsx` (the controls and legend), `useTrustLens.js` (its state and the owner read) and
  `explorer-trust.css`; `GraphPicture.jsx` gains the lens state and
  `PictureCanvas.jsx` an optional `trust` prop. `PictureCard.jsx`, `PictureFoot.jsx` and `PreviewPanel.jsx` are untouched.
- The lens's strings live in `TRUST_WORDS` until the product team puts them in the words file
  (ledger `2026-12-20-trust-lens-words-await-design`); engineering does not write into `product-team/`.
- One more read of `graph picture` while the lens is on.
- **Firmware reinstall required?** No.

## Implementation notes
- Band per card, from the pair's `concept`: `author === null` → noAuthor; `own` → own; owner read missing or
  `pov.scored !== true` → unknown; concept key in the owner read's pairs → trusted; else untrusted.
- "Only trusted" drops untrusted pairs and every relationship and join whose `fromConcept`, `toConcept` or `concepts`
  names one, then the picture is laid out as usual.
- The owner read is `useReadOne(lensOn ? PICTURE_API : null, { pov: 'owner' }, …)`, so it is made only while on.

## Out of scope
Points of view other than the owner's; the preview panel; the picture "Concept headers only". "Fit all" takes the
same `trust` map as the reading-size picture (AC-9).
