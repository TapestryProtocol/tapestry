# Renaming a concept whose JSON stores no concept key moves its key and hides its elements' fields

**Id:** 2026-12-15-update-concept-keep-old-key
**Type:** bug
**Opened:** 2026-12-15 (tapestry-explorer-change, ADR 0011 owner decision 1; review 1 of "rename and delete a concept", non-blocking 2)
**Status:** OPEN
**Done:** —

Some concepts' JSON stores no concept key; they come from the Dictionary's "create from the finder". `update-concept` derives such a concept's key from its name, so a rename moves the key, and each element's section under the old key stops showing. Nothing is deleted, but the fields disappear from view.

Story 11 works around it: for such a concept the Explorer offers only a Plural rename, with CH303 saying why (owner decision 1). One path stays open. If the concept's JSON loses its key after the page read it, the form still offers Name, and the server moves the key, unless another concept already holds the new key (then CH289 shows).

The fix: `update-concept` keeps the old key on a rename, by writing it into the JSON before renaming, or by refusing a name change that would move it. Once that ships, the Explorer can offer the full rename for these concepts again.

**Pointer:** `engineering-team/decisions/tapestry-explorer-change/0011-*.md`, owner decision 1; `engineering-team/reviews/tapestry-explorer-change/11-rename-and-delete-a-concept.md`; `ui/src/pages/explorer/RenameConceptForm.jsx:67`.
