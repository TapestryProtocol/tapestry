# Epic: firmware-from-file

**Created:** 2026-12-07
**Status:** Active

## Goal

Install an instance's firmware from one file rather than from the JSON files in the repo. A small firmware graph, authored on a dedicated clean instance and published as a tapestry, is exported from the Tapestries page to a single JSON file. The file names no instance: a placeholder stands in for the exporting instance's assistant key. An empty instance then imports the file, first from a local file and later from a URL such as an S3 object, and ends up with the same graph under its own key.

This epic realizes book [firmware-from-file](../audits/firmware-from-file/book.md).

## Why it matters

Firmware in the repo means a firmware change ships only with new code. The team wants firmware to be something an instance fetches and installs, as you would flash a chip or install an operating system on a blank drive. Signed nostr releases (ADR graph-operations-first-slice/0043) remain the later end state. The operator chose this plain-file step first, on 2026-12-07, as the simplest working bootstrap, and David knows about it.

## Stories

1. **Export a tapestry to a file** ([story](../stories/firmware-from-file/1-export-a-tapestry-to-a-file.md)).
2. **Import a tapestry file** ([story](../stories/firmware-from-file/2-import-a-tapestry-file.md)): into any instance that holds none of the file's own nodes (widened from "an empty graph" by the operator, 2026-12-09).
3. **Import a newer version of a tapestry** ([story](../stories/firmware-from-file/3-import-a-newer-version.md)): the file's version replaces what is here, keys kept, nothing deleted (operator, 2026-12-10).

**To come,** numbered when they are planned:

- **Import a file into an empty graph:** from a local file, with the local key in place of the placeholder and fresh node keys in every `tapestry:` link, so links between nodes still work, all or nothing.
  - *For import's design (story 2), from story 1's review, 2026-12-08:* the file's `integers` names only a property whose value is a single integer. A list of integers is written as plain numbers but not named, since Neo4j types it `LIST<INTEGER…>`, so an import that follows `integers` alone would write it back as floats. No kept property holds such a list today. An integer past JavaScript's safe range never reaches the file: it is left out and reported.
  - *For import's design (story 2), from aburra16 on PR #270, 2026-12-08; checked against the code:* the ADR 0001 open question on element d-tags is answered **yes, code recomputes them**.
    - `firmwareElements()` in `src/operations/catalog/graph/_elements.js:436` builds each firmware element's address as `39999:<TA>:<childDTag(name, 39998:<TA>:<slug>)>`, under the instance's own key.
    - `firmwareElementOf` (`:465`) and the firmware pass in `_memberships.js` (`:237`, `:531`) rely on it.
    - An exported element's d-tag ends in a hash computed under the exporting key, so after the key swap imported firmware elements won't match. The import must recompute each element's d-tag under the local key, and its address and every reference to it with it.
- **A fresh clone installs from the file:** the instance reports firmware installed and its firmware concepts resolve. This story makes the readiness check read the graph itself. David has stepped off Loom A10.47, which held this, and the work moved here (aburra16 on PR #270, 2026-12-10).
    - **What counts today:** `readInstallState` (`src/api/firmware/index.js`), `GET /api/ready`, `GET /api/firmware/install-status` and the Firmware Explorer count only firmware headers labelled `NostrEvent`. An instance whose firmware came from an import has none.
    - **Why it breaks:** the launcher (`deploy/launcher/backends/compose.js`) never calls it ready, and `tools/firmware-on-boot.sh` would run the normal install over it.
    - **The fix:** count the node at each firmware address whatever its label, reusing `firmwareHeadersIn` (`src/operations/catalog/graph/_concepts.js`), as `lifecycle status` already does. Narrow the check to the twelve concepts in `FIRMWARE_SLUGS`, so it doesn't depend on which firmware version is loaded.
    - **Optional:** the import could write the `installed-firmware` record node (`seeded()` in `src/operations/catalog/lifecycle/_seed.js`), so status names the version. Without it, status reports firmware installed with no version.
- **Import from a URL,** such as an S3 object.

## Key facts / guardrails

- **"Firmware" is the only name for this work,** in this epic, its book, its branches and its artifacts. The team reserves another term for something different (operator, 2026-12-07).
- **Tests use a generic dummy tapestry,** never the real firmware, which is still being authored.
- **No nostr in this epic:** nothing is signed, nothing is sent to a relay, and no release pin is used.
- **An accepted gap:** surfaces that read the local relay rather than Neo4j (the Tapestries page list, for one) won't see an imported firmware graph at first. Ratified 2026-12-07.
- **The SBA key is never hardcoded.** It is resolved at runtime (CLAUDE.md).
