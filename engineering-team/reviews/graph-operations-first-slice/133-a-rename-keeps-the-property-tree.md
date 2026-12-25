# Review: Story 133, a rename keeps the property tree and the stored JSON right

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff, and was given the diff and the three documents, not the builder's conclusions.
**Date:** 2026-12-24
**Diff:** `git diff 6e292432..fb4281e8` on `fix/rename-keeps-property-tree`: the story, design, test plan and failing tests (`bc58b9ec`), the code (`fb4281e8`). `6e292432` was staging's tip.
**Written down by:** the builder, from the reviewer's report, with what was done about each finding.

## Quality gates

- [x] `npm test` on `850d2006`, read with `npm run gate:status`: run `20261224T200747Z-28122-feca`, 808 of 808 suites run, 806 passed. The two that failed, `mcp-server` and `mcp-server-http`, failed because the packages of `clients/mcp` weren't installed on that machine. With them installed and the code unchanged, each was run again alone and passed (56 and 112 tests, none failed or skipped). In the full run 674 tests were skipped, many because they need a live stack.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] Nothing was run against Neo4j.

## Findings

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Should fix | A property node's tag with no tapestryKey failed the whole rename, which landed before | Fixed, with RN20; ADR 0133 Amendment 1, item 1 |
| 2 | Should fix, or the owner's to accept | An admin's rename can be refused `protected-concept` when a property node is an element of a protected concept | Kept, since the rename now changes that element. Recorded in ADR 0133 Amendment 1, item 2, and pinned by RN22; the owner is told |
| 3 | Minor | A `property-changed` entry could say nothing changed, for a node whose tag and JSON disagree, and for one in the older shape | Fixed, with RN21 and RN16 |
| 4 | Minor | `cacheNotRebuilt`'s description was wrong for a call that gives one held value and one new | Fixed |
| 5 | Minor | `renamedTree`'s comment said another author's nodes stay, which isn't so for the primary property | Fixed; ADR 0133 Amendment 1, item 5 |
| 6 | Minor | No test for tags with no key, an `lmdb:` json tag or an admin caller | RN20 and RN22 added. The `lmdb:` case the reviewer ran by hand: the rename lands and the entry is reported `kept` |

## Checked and found sound

- **The suite on staging's code:** 17 of its first 19 tests failed there, for the right reason. RN14 and RN17 pass, since they hold what stays the same.
- **Odd graphs,** each renamed: no primary property, two, or one without its label; two JSON Schema nodes; an unwrapped schema; a header with no `oKeys`; no json tag, an `lmdb:` reference, a dangling one; two property nodes at one place; a chain of 40 levels; and the concept *word* with its tree filled in.
- **The writes.** Each tag has one row, and the primary property's JSON is written once.
- **The refresh** runs after the commit and never on a refusal, and one failure doesn't stop the others.
- **Readers of the answer and the entries:** the rename form, its toast, firmware edits and history. By reading, history aside.

## Not checked

- A real Neo4j: locks, timing, and the read of the property tree, which is new to renaming.
- A call that changes nothing, or a rename, on a concept with thousands of elements.
- The Explorer in a browser.
