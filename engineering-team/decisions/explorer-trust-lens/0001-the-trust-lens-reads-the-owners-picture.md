# ADR 0001: The trust lens reads the owner's picture; graded trust waits for a server field

**Status:** Accepted (the owner, 2026-12-23, with Amendment 1: "Approve and open the PR")
**Date:** 2026-12-20
**Story:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md`

## Context
`graph picture` already reads from a point of view (`pov=owner` default, `pov=everyone`), and the Explorer always asks for
everyone's (PRD 7.2, D57). From the owner's, a concept header counts by reads.js C2: no author, the instance's own, or its
author's `NostrUser.influence` above the cutoff, tested in the read's own Cypher at read time. The answer's `pov` says
whether any influence exists yet (`scored`). No Explorer read returns an author's influence value. `/api/get-profile-scores`
does, one pubkey at a time, but it answers 0 for an author with no score, which would fold "not scored" into "zero".

The picture "Concept headers only" (A11.35, then in review, merged since) changes `GraphPicture.jsx`, `PictureCard.jsx`, `PictureFoot.jsx`,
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
proposal for graded trust, now that A11.35 has merged: one optional field on C3's node, `influence`, null when the
author has no score, filled by the same `OPTIONAL MATCH (u:NostrUser {pubkey: …})` that `trust()` already makes.

## Consequences
- New pure module `src/lib/explorerTrust.js` (CJS, zero requires, `@tapestry/explorerTrust` alias): `trustVerdicts`,
  `withoutUntrusted`, `canShowOnlyTrusted`, `cardTrustName`, `TRUST_WORDS`.
- New `ui/src/pages/explorer/TrustLens.jsx` (the controls and legend), `useTrustLens.js` (its state and the owner read) and
  `explorer-trust.css`; `GraphPicture.jsx` gains the lens state, and `PictureCanvas.jsx` and `FitAllPlot.jsx` an optional
  `trust` prop. `PictureCard.jsx`, `PictureFoot.jsx` and `PreviewPanel.jsx` are untouched.
- The lens's strings live in `TRUST_WORDS` until the product team puts them in the words file
  (ledger `2026-12-20-trust-lens-words-await-design`); engineering does not write into `product-team/`.
- One more read of `graph picture` while the lens is on.
- **Firmware reinstall required?** No.

## Implementation notes
- Band per card, from the pair's `concept`: `author === null` → noAuthor; `own` → own; `pov.scored !== true` → unknown;
  concept key in the owner read's pairs → trusted; else untrusted. Bands are shown only once the owner read is in
  (Amendment 1).
- "Only trusted" drops untrusted pairs and every relationship and join whose `fromConcept`, `toConcept` or `concepts`
  names one, then the picture is laid out as usual.
- The owner read is `useReadOne(lensOn ? PICTURE_API : null, { pov: 'owner' }, …)`, so it is made only while on.

## Out of scope
Points of view other than the owner's; the preview panel; the picture "Concept headers only". "Fit all" takes the
same `trust` map as the reading-size picture (AC-9).

## Amendment 1 — after the review (2026-12-23)

The independent review (`engineering-team/reviews/explorer-trust-lens/1-trust-lens-on-the-picture.md`, two rounds) asked
for these; each is built on the review's fix branch, with a test where a test can see it. The CSS (item 3) was checked in a
real browser and by computing its contrast; the tapestry key (item 6) by reading the code.

1. **Bands only once the owner read is in.** `useTrustLens` returns `ready`, `reading` and `failed`. The `trust` map
   reaches the cards and Fit all only when `ready`, and the legend and "Only concepts by trusted authors" show only then.
   Before, a slow or failed read made every other author read "Not scored yet", in the cards' accessible names too.
   Turning the lens on again starts the owner read afresh (`retry`), so nothing from the last read, or its failure,
   shows while the new one runs.
2. **A refused owner read (401/403) is the lens's failure**, set by the read's status callback, so it no longer reads for
   ever.
3. **No band by colour alone** (design guide rule 19). Each band sets an edge colour, an edge pattern and a ground:
   own solid, trusted double, not trusted dotted, not scored dashed, no author a hairline; edges are two `--line-2` wide
   and use the tones' text colours, 3:1 or better in both themes. Own and not scored keep the card's own ground and trusted and not
   trusted a tint, so the card's small text stays at 4.5:1 or better (light: caption 5.0 on the card, 4.74 on the emerald
   tint, 4.57 on the red tint; band words 4.74 to 7.90; dark: caption 5.75 and up, band words 6.69 and up). Fit all marks take a dash pattern each. A concept card
   shows its band in words after its role (" · "); a superset card keeps the look without the words.
4. **"Not trusted", not "Below the trust cutoff".** `pov.scored` is about the whole instance (reads.js), so once any
   score exists an author with none is left out of the owner's picture like one below the cutoff. "Not trusted" is true
   of both. A per-author "not scored" still needs Option B.
5. **Class threads under only-trusted.** A hidden concept takes its superset and every line and join that touches it,
   so a chain A → B → C through a hidden B loses both its lines; no line is made up to join A and C. The showing line
   says lines to the hidden ones go too.
6. **Smaller points:** the unavailable only-trusted button is `aria-disabled` with `aria-describedby` on its reason (the
   X105 pattern, no tooltip); Fit all's accessible name counts the concepts shown; turning on only-trusted drops a
   selection it would hide and closes its preview; the tapestry picture has `key={graphKey}`, so the lens starts off on
   each tapestry.

"Only concepts by trusted authors" stays as built and off by default, by the owner's decision (2026-12-23).
