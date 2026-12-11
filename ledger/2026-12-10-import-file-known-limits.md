# Import file's review findings, left as known limits: the feature is for three people sharing their own firmware files

**Id:** 2026-12-10-import-file-known-limits
**Type:** cleanup
**Opened:** 2026-12-10 (firmware-from-file #2, review round 1; operator disposition)
**Status:** OPEN
**Done:** —

The operator closed story firmware-from-file #2 without a fix round (2026-12-10). The feature exists so that the operator, Avi and David can share firmware concepts as files and get good firmware into Neo4j. The review's findings don't arise in that use. Each is kept here in case the import's use widens.

1. **Another author's hashed node is moved to an address its author never signed.**
   - **Where:** `src/operations/catalog/import/_file.js:173` (`recomputeAddresses`).
   - **What happens:** it recomputes every node with a `dParent`, whoever wrote it. An element by another author, filed under one of the exporting instance's concepts (as `add-to-concept` can make), gets a new address under that author's key.
   - **The consequence:** the reuse check then misses the author's real copy, so the import makes a duplicate.
   - **The fix:** recompute only nodes whose author, after the key swap, is this instance. ADR firmware-from-file/0002 Decision 4's sentence "for another author's node … the hash comes out the same" needs the same correction.
2. **A reused node with no `tapestryKey`.** It becomes the key `null`: a dry run succeeds and writes links as "null", and the real import fails with an unworded 500, rolled back (`import/_file.js:245-250`, `import/file.js:163-167`).
3. **The file's `reports` aren't validated.** A left-out-link report naming a node not in the file previews as restored, then fails the real import with a 500, rolled back (`import/_file.js:255-275`, `import/file.js:208-214`).
4. **On an instance with no firmware, the lock matches nothing** (`import/file.js:96`). Two imports at once are stopped only by the tag-id uniqueness constraint.
5. **`docs/TAPESTRY_GRAPH_FILE.md:147` lists two reasons a link isn't restored;** the code has four.
6. **The key swap rewrites strings inside other authors' nodes too.** Strings that named the exporting instance now name the importing one. It is a property of format version 1.
7. **The `tapestry` CLI doesn't exist in the scratch image (built 2026-09-25) or the operator's container,** so `tapestry import file < file` can't be checked live. Loopback HTTP was used instead. That is a harness gap, not the import's.

**Pointer:** `engineering-team/reviews/firmware-from-file/2-import-a-tapestry-file.md`
