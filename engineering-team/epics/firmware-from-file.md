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
4. **A newer import shows the file's values, not the old ones** ([story](../stories/firmware-from-file/4-newer-import-refreshes-stored-json.md)): bug from the 2026-12-15 round trip. The stored Tapestry JSON of changed elements kept the old values. Draft, awaiting the owner.
5. **`import file` refuses a clash with another tapestry, installed firmware, or hand-made own node** ([story](../stories/firmware-from-file/5-import-refuses-tapestry-clash.md)): validates that the root is a tapestry here (or new), refuses the installed-firmware record (`firmware-record`; `export file` omits and reports it), refuses duplicate concept keys within a file, refuses `held-by-another-tapestry` when an arriving tapestry claims another tapestry's node, would change an existing own node belonging to another tapestry, installed firmware, or no tapestry (other than a bare placeholder), would add/change/remove a link with neither end among the file's own nodes, or would introduce a duplicate concept key at another address, reports non-own left-out links as `link-not-restored`, and names added/updated tapestries and taken-over hand-made concepts in both dry run and real run (ADR 0002 Amendment 2, Proposed).

**To come,** numbered when they are planned:

- **Import a file into an empty graph:** from a local file, with the local key in place of the placeholder and fresh node keys in every `tapestry:` link, so links between nodes still work, all or nothing.
  - *For import's design (story 2), from story 1's review, 2026-12-08:* the file's `integers` names only a property whose value is a single integer. A list of integers is written as plain numbers but not named, since Neo4j types it `LIST<INTEGER…>`, so an import that follows `integers` alone would write it back as floats. No kept property holds such a list today. An integer past JavaScript's safe range never reaches the file: it is left out and reported.
  - *For import's design (story 2), from aburra16 on PR #270, 2026-12-08; checked against the code:* the ADR 0001 open question on element d-tags is answered **yes, code recomputes them**.
    - `firmwareElements()` in `src/operations/catalog/graph/_elements.js:436` builds each firmware element's address as `39999:<TA>:<childDTag(name, 39998:<TA>:<slug>)>`, under the instance's own key.
    - `firmwareElementOf` (`:465`) and the firmware pass in `_memberships.js` (`:237`, `:531`) rely on it.
    - An exported element's d-tag ends in a hash computed under the exporting key, so after the key swap imported firmware elements won't match. The import must recompute each element's d-tag under the local key, and its address and every reference to it with it.
- **A fresh clone installs from the file — deferred (operator, 2026-12-11).** For now the export and import are an interim tool: the operator, Avi and David pass revised firmware between booted instances and re-import it over and over until the firmware settles. How a fresh instance gets the settled firmware at boot is worked out after that.
    - **When it's taken up (aburra16 on PR #270, 2026-12-11):** staging's readiness already reads the graph (ADR graph-operations-first-slice/0096), and `firmwareHeadersIn` is gone (ADR 0110 Decision 2). The work is writing the installed-firmware list at `39999:<assistant>:installed-firmware` (ADR 0110, 0120), whose absence leaves a firmware-less instance `firmware-unlisted` after an import.
- **Import from a URL,** such as an S3 object.

## Key facts / guardrails

- **"Firmware" is the only name for this work,** in this epic, its book, its branches and its artifacts. The team reserves another term for something different (operator, 2026-12-07).
- **Tests use a generic dummy tapestry,** never the real firmware, which is still being authored.
- **No nostr in this epic:** nothing is signed, nothing is sent to a relay, and no release pin is used.
- **An accepted gap:** surfaces that read the local relay rather than Neo4j (the Tapestries page list, for one) won't see an imported firmware graph at first. Ratified 2026-12-07.
- **The SBA key is never hardcoded.** It is resolved at runtime (CLAUDE.md).
