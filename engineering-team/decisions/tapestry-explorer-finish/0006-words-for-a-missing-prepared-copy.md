# ADR 0006: Words for a missing prepared copy

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/tapestry-explorer-finish/10-a-word-whose-prepared-copy-is-missing.md`

## Context

The Explorer checks a word against the word's Tapestry JSON, which it keeps in the Tapestry LMDB and derives from the graph. When that JSON is missing, the word's mark is "Fails" with reason RS4 or RS5 (PRD D59).

The two reasons told the reader about the Tapestry LMDB, Tapestry JSON and builds. The line under them, RL1, said that the Explorer only reads and that an owner builds words from the Dashboard. The Explorer now writes, and on firmware v2 the server prepares each node after an install or a change without anybody asking.

A reader who meets RS4 on a table sees "Fails" and has no way to learn that nothing is wrong with the word. The table's mark and the preview panel show the reason without its line.

The words file, section 2.2, asks for the storage terms by name and bars the noun "copy" for any stored place. That rule was written so that Advanced tells the three stored places apart.

## Decision

### Decision 1: Outside Advanced, the missing thing is "the Explorer's prepared copy"
RS4, RS5, RL1, CH258 and the two sentences of the preview panel use that phrase, or "its copy". They name no store and no build. Section 2.2 of the words file gains this exception. Advanced keeps the storage terms, since comparing the stored places is what it is for.

### Decision 2: The reason says that the word is not at fault
RS4 and RS5 each say that the word is saved in the graph, that the copy is missing, that the word's details cannot be shown or checked here, and that this does not mean the word is wrong. The last sentence is part of the reason, because a table shows no line under it.

### Decision 3: RL1 gives the likely cause and names no remedy
RL1 says the Explorer may still be preparing the copy, for example just after an install. The Dashboard's "Derive All" is not named: nobody has checked that it prepares every node of firmware v2.

### Decision 4: "only reads" is said of the part that only reads
RL6 now says it of the check, and X196 of the tab it stands on.

### Decision 5: The mark stays "Fails"
PRD D59 stands. A word whose copy is missing is still marked "Fails", counted as failing, and shows "Not set" for its fields. Changing that is a decision of its own.

## Alternatives considered

- Keep the storage terms and explain them. The reader does not need them to know what happened, and a table's mark has no room.
- Say only "This word could not be checked." It leaves out that the word is saved, which is what a person asks first.

## Consequences

- RL1's words in PRD D57 and in the wireframes are history. The words file holds the ones in use.
- The mark says "Fails" and its reason says the word may be right. That is the cost of Decision 5.
- **Firmware reinstall required?** No.
