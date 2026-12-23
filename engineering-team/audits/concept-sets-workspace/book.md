# Book of Work: A concept's sets workspace in the Explorer: see its elements in their sets, and rearrange them

**Slug:** concept-sets-workspace
**Status:** Closed
**Opened:** 2026-12-20
**Closed:** 2026-12-22, with all six engineering stories merged into `staging` (the last, story 6, in TapestryProtocol/tapestry#603, `96eeb1181`)
**Gating:** **Human-gated.** Standard strictness, engineering stories 1 to 5 Features through all five phases, and story 6 a bug that skipped Architecture. No Direction mode. Loom's story c (the design addition) goes through the product team's Experience Design phase, with David's approval as its gate.

## Intent anchor

**Acceptance frame (no PRD).** The source is Loom epic A12.16, from proposal P-225. The frame is the "Done when" of its spec, [`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md), restated below. David confirmed it when he merged that spec in TapestryProtocol/tapestry#521 on 2026-12-20. Completion is *judged* against these bullets. Judged at the close, 2026-12-22: all eight are met, the seventh by a bug story the close itself opened (audit § 4 row 7). The approved design is [`docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`](../../../docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md).

### Acceptance frame

- [x] A concept's Sets tab opens on Tree, with Table one click away and unchanged. The view and the selection are in the address, so a link reopens them.
  *Evidence:* story 3 (AC1, AC2), seen on `staging` after #563: the bare path opened Tree, `?view=table` the table, and an address with two sets reopened both in order.
- [x] The tree, the no-set row, the counts and the selection of several sets agree with `list-sets` and `list-elements` (both read with `pov: 'everyone'`), for concepts with nested sets, a set with two parents, a loop, and elements in several sets.
  *Evidence:* story 3 (AC3 to AC5): `test/tapestry-explorer-sets-workspace-lib.test.js` and `test/tapestry-explorer-sets-workspace.test.js`, and word's counts compared with the read on `staging`.
- [x] The owner and admins add, take out and move an element, and make a set, by chooser and menu and by drag. Each change goes through `add-to-concept`, `remove-from-concept`, `move-element` or `create-set` only, and saves the way every Explorer change saves.
  *Evidence:* stories 4 and 5, each change made on a scratch stack. The design settled what each way does: a drag adds or moves, and choosers and a × stand in for a menu (audit § 4 rows 2 to 4). This book made none on a deployed instance (row 11).
- [x] A take-out that would also leave sets below, or the concept, asks first and lists what it leaves. The list comes from `remove-from-concept`'s dry run.
  *Evidence:* story 1 (`dryRun`) and story 4 (`TakeOutCard.jsx`), against a real graph on a scratch stack.
- [x] A membership the operations always refuse shows no control. A firmware membership says it changes only with safety off. With safety off, firmware's memberships act like any other.
  *Evidence:* story 2 (the reasons) and story 4 (the locks and the line). `staging` was looked at with safety on and with it off: with it off, integer offers "Move out of numeric json data types…". One control still shows that may be refused (audit § 4 row 6).
- [x] Other concepts' sets and word's workspace show no write controls.
  *Evidence:* story 4, seen on `staging` on graph and word, and at this close on word on david.tapestry.ninja.
- [x] Word's workspace (2,929 elements, 269 sets) loads in full and stays usable.
  *Evidence:* on david.tapestry.ninja it loads in full, now 2,959 elements and 274 sets, in about 12 s, and then filters and selects in under 50 ms. Set names printed over each other there, on 711 of its rows. Story 6 (#603) fixed that, seen on `staging`'s word (528 elements). At full size the fix was tried as a style only; a look at the real build there is still to come (audit § 4 row 7, § 6).
- [x] All seven stories (Loom A12.16.a to A12.16.g) are Done and merged into staging.
  *Evidence:* #526, #534, #541, #563, #580 and #597. A12.16.g was folded into story 4 and retired on Loom (audit § 4 row 8).

## Epics in this book
- `concept-sets-workspace`: engineering stories 1 to 5 (Loom A12.16.a, b, d, e and f) and 6 (a bug found at the close, with no Loom task), and Loom A12.16.c through the product team. Loom A12.16.g is folded into story 4.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** high in the record (the owner's acceptance frame; six stories Done, every one merged into `staging` with every check green); no change made by this book on a deployed instance

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/concept-sets-workspace/audit.md`
- Product feedback: `engineering-team/audits/concept-sets-workspace/prd-seed.md`
