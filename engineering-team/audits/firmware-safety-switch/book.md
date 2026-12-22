# Book of Work: An owner-only safety switch lets firmware be changed on the owner's own instance

**Slug:** firmware-safety-switch
**Status:** Closed
**Opened:** 2026-12-19
**Closed:** 2026-12-22, with all four stories merged into `staging` (the last, story 4, in TapestryProtocol/tapestry#573, `47d5e4a44`)
**Gating:** **Human-gated.** Standard strictness, every story a Feature through all five phases. No Direction mode.

## Intent anchor

**Acceptance frame (no PRD).** The source is Loom epic A12.15, from proposal P-223. The frame is the "Done when" of its spec, [`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md), restated below. David confirmed it when he merged that spec in TapestryProtocol/tapestry#513 on 2026-12-19. Completion is *judged* against these bullets. Judged complete at the close, 2026-12-22: every bullet is met in code and tests, and two are not yet seen working on a deployed instance (audit § 4 row 12). The approved design is [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md).

### Acceptance frame

- [x] With safety on, every graph operation and the Explorer behave exactly as they do on staging today, except that a firmware refusal adds one line about the switch. Safety is on by default, and also whenever `settings.json` can't be read.
  *Evidence:* story 2 (`firmware-safety-switch.test.js` R cases, `firmware-safety-locks.test.js`); story 3 reworded seven of the Explorer's lock sentences, at its approved design addition (audit § 4 row 1). `staging` answers `{"on":true,"source":"default"}`.
- [x] With safety off, the owner, the admins and their agents can change firmware's concepts, memberships, set links and nodes, through the operations and the Explorer.
  *Evidence:* story 2 (operations) and story 3 (Explorer), with the guards the epic keeps (audit § 4 row 2). Tested in suites; never yet done on a deployed instance (§ 4 row 12).
- [x] Only the owner can turn safety off, and only the owner can turn it back on. Turning it on keeps every edit.
  *Evidence:* story 2, `PUT /api/firmware-safety` (owner's sign-in or the instance itself; `firmware-safety-switch.test.js` A and E cases); story 3, the menu's switch for the owner.
- [x] A change to what firmware's own code looks up by name (the 17 concepts and 14 relationship types `KERNEL` names) needs a confirm in the Explorer, or an acceptance input from an agent.
  *Evidence:* story 2, refusal `load-bearing` and input `acceptBreaking`; story 4, the Explorer's load-bearing cards on deletes and edits (audit § 4 row 4).
- [x] No reinstall undoes a firmware edit without saying so first. Seed-firmware keeps the edits. The older route stops and lists them. The boot install runs seed-firmware alone, and the instance still starts.
  *Evidence:* story 1, 409 `firmware-edited`, `keepFirmwareEdits`, `undoFirmwareEdits` and `tools/firmware-on-boot.sh` (`firmware-install-stops-for-edits.test.js`, `brains-launcher-repo.test.js`), for edits the graph operations record (audit § 4 row 6).
- [x] The owner can restore firmware's version of a node they edited.
  *Evidence:* story 4, "Restore firmware's version…" on each node's own page, seed-firmware `take` and `takeRelationships`, and "Move it back" (audit § 4 row 9). Tested in suites; never yet seen live (§ 4 row 12).
- [x] All four stories (Loom A12.15.a to A12.15.d) are Done and merged into staging.
  *Evidence:* #517, #525, #562 and #573, all on `staging`; stories 1 to 3 also on `main` via #569.

## Epics in this book
- `firmware-safety-switch` — stories 1 to 4 (Loom A12.15.a to A12.15.d).

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** high (the owner's acceptance frame; four stories Done, every one merged into `staging` with every check green; two bullets not yet seen working on a deployed instance)

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/firmware-safety-switch/audit.md`
- Product feedback: `engineering-team/audits/firmware-safety-switch/prd-seed.md`
