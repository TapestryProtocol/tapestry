# The corrected concept *word* is on two instances and not in firmware

**Id:** 2026-12-22-corrected-word-not-in-firmware
**Type:** cleanup
**Opened:** 2026-12-22 (book close `word-property-nodes`)
**Status:** OPEN
**Done:** —

**What was seen.** Firmware 1.0.0 installs *word* with no property node for the six fields of its section, and with no `definitions` in its JSON Schema. So *word*'s JSON Schema fails one of its own JSON Schemas, and the Node reduction tab holds back every word. On 2026-12-22 `graph set-schema` put this right on david.tapestry.ninja and on staging (change entries `f2ce6ddd-b778-48f0-87af-bfa9704ff754` and `8ed5188e-6229-4319-a147-a50009071b0b`). Firmware wasn't changed.

**What that leaves.**
- **Other instances have the old *word*.** Production's was read the same day, over its public read route: no property nodes, no `definitions`, and a `wordTypes` list of 45. The other hosted Tapestries weren't read. A new instance gets the old one too.
- **An install can bring it back.** On the two fixed instances the next full install stops and lists the edit. Told to undo firmware edits, or told to take these nodes, it writes firmware's JSON Schema for *word* again, without `definitions`, until `set-schema` runs again.
- **The `wordTypes` list comes from the install.** `POST /api/normalize/apply-enumerations`, its last pass, writes the concept headers' keys into `word.wordTypes`, by the manifest's `concept-headers` enumeration. The owner had the list taken out on staging ("Drop the list"). It goes stale with the first concept made after it, and the graph writes already ignore it (ADR `graph-operations-first-slice/0104` Decision 20).

**Fix shape.** Take the corrected *word* into the next firmware version, exported from an instance, not edited by hand in `firmware/`. Decide there whether the `concept-headers` enumeration stays. Until then, production and any other instance can be fixed as these two were: a backup, then `graph set-schema` with *word*'s own JSON Schema and firmware safety off, on the owner's yes for each.

**Pointer:** `engineering-team/audits/word-property-nodes/audit.md` § 4 and § 6; `firmware/versions/v1.0.0/manifest.json:401-411`; `src/firmware/install.js:1329`.
