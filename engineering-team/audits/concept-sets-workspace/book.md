# Book of Work: A concept's sets workspace in the Explorer: see its elements in their sets, and rearrange them

**Slug:** concept-sets-workspace
**Status:** Open
**Opened:** 2026-12-20
**Closed:** —
**Gating:** **Human-gated.** Standard strictness, every engineering story a Feature through all five phases. No Direction mode. Loom's story c (the design addition) goes through the product team's Experience Design phase, with David's approval as its gate.

## Intent anchor

**Acceptance frame (no PRD).** The source is Loom epic A12.16, from proposal P-225. The frame is the "Done when" of its spec, [`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md), restated below. David confirmed it when he merged that spec in TapestryProtocol/tapestry#521 on 2026-12-20. Completion is *judged* against these bullets. The approved design is [`docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`](../../../docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md).

### Acceptance frame

- [ ] A concept's Sets tab opens on Tree, with Table one click away and unchanged. The view and the selection are in the address, so a link reopens them.
- [ ] The tree, the no-set row, the counts and the selection of several sets agree with `list-sets` and `list-elements` (both read with `pov: 'everyone'`), for concepts with nested sets, a set with two parents, a loop, and elements in several sets.
- [ ] The owner and admins add, take out and move an element, and make a set, by chooser and menu and by drag. Each change goes through `add-to-concept`, `remove-from-concept`, `move-element` or `create-set` only, and saves the way every Explorer change saves.
- [ ] A take-out that would also leave sets below, or the concept, asks first and lists what it leaves. The list comes from `remove-from-concept`'s dry run.
- [ ] A membership the operations always refuse shows no control. A firmware membership says it changes only with safety off. With safety off, firmware's memberships act like any other.
- [ ] Other concepts' sets and word's workspace show no write controls.
- [ ] Word's workspace (2,929 elements, 269 sets) loads in full and stays usable.
- [ ] All seven stories (Loom A12.16.a to A12.16.g) are Done and merged into staging.

## Epics in this book
- `concept-sets-workspace`: engineering stories 1 to 5 (Loom A12.16.a, b, d, e and f) and 6 (a bug found at the close, with no Loom task), and Loom A12.16.c through the product team. Loom A12.16.g is folded into story 4.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/concept-sets-workspace/audit.md`
- Product feedback: `engineering-team/audits/concept-sets-workspace/prd-seed.md`
