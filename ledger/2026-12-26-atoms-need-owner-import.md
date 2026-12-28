# An instance can't make Atoms until its owner imports two concepts and three relationship types, which aren't in firmware

**Id:** 2026-12-26-atoms-need-owner-import
**Type:** feature
**Opened:** 2026-12-26 (book close `node-reduction-verdict`)
**Status:** OPEN
**Done:** —

**What was seen.** `graph create-atoms` needs the concepts *atom* and *tapestry value*, and the relationship types `IS_ATOMIZED_INTO`, `IS_AN_ATOM_OF` and `HAS_TAPESTRY_VALUE`. Firmware 1.0.0 has none of them. On staging, on 2026-12-25, "Create its Atoms…" led the owner to the refusal that names all five.

**Where they are.** david.tapestry.ninja has them since 2026-12-21 and 2026-12-22, and staging since 2026-12-25. Both got them from a file the owner imported, since `import file` is the owner's alone, and no operation an admin may call makes a concept without a JSON Schema. The file isn't in this repository. Production and every other instance lack them.

**Fix shape,** the owner's to choose:
- **In firmware,** so that every instance has them. That goes through an instance and an export, not an edit of `firmware/` by hand. Row `2026-12-20-integration-types-in-firmware` asks the same of three other types.
- **A file in the repository,** with a line in the docs on importing it, for an instance whose owner wants Atoms.

Either way, an instance also needs the corrected *word*, or no word there can be reduced: row `2026-12-22-corrected-word-not-in-firmware`.

**Pointer:** `engineering-team/audits/node-reduction-verdict/audit.md` § 3 and § 6; story `node-reduction-verdict` #5, "What staging was given"; `src/operations/catalog/graph/create-atoms.js` (`not-ready`).
