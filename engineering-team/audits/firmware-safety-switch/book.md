# Book of Work: An owner-only safety switch lets firmware be changed on the owner's own instance

**Slug:** firmware-safety-switch
**Status:** Open
**Opened:** 2026-12-19
**Closed:** —
**Gating:** **Human-gated.** Standard strictness, every story a Feature through all five phases. No Direction mode.

## Intent anchor

**Acceptance frame (no PRD).** The source is Loom epic A12.15, from proposal P-223. The frame is the "Done when" of its spec, [`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md), restated below. David confirmed it when he merged that spec in TapestryProtocol/tapestry#513 on 2026-12-19. Completion is *judged* against these bullets. The approved design is [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md).

### Acceptance frame

- [ ] With safety on, every graph operation and the Explorer behave exactly as they do on staging today, except that a firmware refusal adds one line about the switch. Safety is on by default, and also whenever `settings.json` can't be read.
- [ ] With safety off, the owner, the admins and their agents can change firmware's concepts, memberships, set links and nodes, through the operations and the Explorer.
- [ ] Only the owner can turn safety off, and only the owner can turn it back on. Turning it on keeps every edit.
- [ ] A change to what firmware's own code looks up by name (the 17 concepts and 14 relationship types `KERNEL` names) needs a confirm in the Explorer, or an acceptance input from an agent.
- [ ] No reinstall undoes a firmware edit without saying so first. Seed-firmware keeps the edits. The older route stops and lists them. The boot install runs seed-firmware alone, and the instance still starts.
- [ ] The owner can restore firmware's version of a node they edited.
- [ ] All four stories (Loom A12.15.a to A12.15.d) are Done and merged into staging.

## Epics in this book
- `firmware-safety-switch` — stories 1 to 4 (Loom A12.15.a to A12.15.d).

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/firmware-safety-switch/audit.md`
- Product feedback: `engineering-team/audits/firmware-safety-switch/prd-seed.md`
