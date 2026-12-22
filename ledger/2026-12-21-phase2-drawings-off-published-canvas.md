# Up to ten phase 2 drawings of the Explorer stand in the repo's wireframes folder and not on the design canvas the folder copies

**Id:** 2026-12-21-phase2-drawings-off-published-canvas
**Type:** docs
**Opened:** 2026-12-21 (Loom A12.16.c, the sets workspace's design addition, PR #541)
**Status:** OPEN
**Done:** —

The folder `product-team/guides/tapestry-explorer-wireframes-phase2/` says each `.dc.html` file in it "is a copy of one screen on the design canvas" "Tapestry Explorer: changing the graph, the shared pieces" (https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd), and that `canvas.json` is the canvas's layout (its `README.md`, line 3). Since 2026-12-15 each design addition has drawn its screens into the folder and marked them "not yet on the canvas". Nobody has put them on the canvas since.

| Drawing | Added | README says off the canvas | Guide says off the canvas | Node in `canvas.json` |
|---|---|---|---|---|
| `DescriptionOptional.dc.html` | 2026-12-15 | yes | yes (`:3113`) | yes, 11 |
| `Relationships.dc.html` | 2026-12-15 | yes | yes (`:3113`) | no |
| `Sets.dc.html` | 2026-12-15 | yes | yes (`:3113`) | no |
| `MoveElement.dc.html` | 2026-12-15 | yes | yes (`:3113`) | no |
| `NewConcept.dc.html` | 2026-12-15 | yes | yes (`:3113`, "in the folder only") | yes, 12 |
| `Properties.dc.html` | — | no | yes (`:3454`) | yes, 16 |
| `RenameDeleteConcept.dc.html` | — | no | yes (`:3766`) | yes, 14 |
| `PlaceInConcept.dc.html` | — | no | in the folder (`:3113`, "stands there too") | yes, 15 |
| `FirmwareSafety.dc.html` | 2026-12-20 | yes | yes (`:3868`) | yes, 17 |
| `SetsWorkspace.dc.html` | 2026-12-20 | yes | yes (`:4006`) | yes, 18 |

Line numbers are the design guide's, `product-team/guides/tapestry-explorer-design-guide.md`, on staging at `05252d941`. The README and the guide disagree on Properties, RenameDeleteConcept and PlaceInConcept, and the guide doesn't say where EditWord stands. `canvas.json` gives nodes to seven of the ten, so it already describes a canvas that may not exist. The canvas itself couldn't be read from the session that opened this row: the artifacts connector answered "not found" for it, so how many screens it lags the folder by, seven or up to ten, wasn't checked.

Nothing is lost: the drawings are in the repo, and each story builds from the guide and the words file, not from the canvas. What lags is the one place the owner can browse every screen side by side, and the README's statement of what the folder is.

**Fix shape:** whoever holds the canvas publishes the missing drawings to it at their `canvas.json` positions, giving Relationships, Sets and MoveElement nodes as well. Then they read the canvas back, flip the README's and the guide's "not yet on the canvas" notes, and settle the three disagreements. Or the owner decides the folder is the source from now on: the README's line 3 and the guide's "Where the screens are" (`:3113`) then say so, and the notes go. Close this row with the PR that does either.

**Pointer:** `product-team/guides/tapestry-explorer-wireframes-phase2/README.md` (line 3, and the rows marked "not yet on the canvas"); `product-team/guides/tapestry-explorer-design-guide.md:3113`.
