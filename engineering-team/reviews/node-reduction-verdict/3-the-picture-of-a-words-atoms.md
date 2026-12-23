# Review: Story 3 — The picture of a word's Atoms, seen from one concept

**Reviewer:** Claude (acting as Reviewer), with an independent read by a second reviewer that was given the code and not the Implementer's view
**Date:** 2026-12-23
**Diff:** `git diff origin/staging...HEAD` (staging `92cce0f8b`, merged in; tests `aaa021d99`; fixes after round 1 `81f7c775f`, `1e06e614c`)
**Story:** `engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.md`
**ADR:** `engineering-team/decisions/node-reduction-verdict/0003-one-read-places-a-words-atoms.md`, with Amendment 1, which waits for the owner
**Test plan:** `engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md`

## In short

The read places every Atom where `create-atoms` puts it, and the picture matches the sketches the owner approved. Round 1 found a line that could run through another field's node, and three sentences that could be false on unusual words. All nine findings are fixed. Two of the fixes need a new sentence each, and one approved test expects one of them, so the owner decides on Amendment 1.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, in a cloud session: `20261223T170048Z-17877-1844 [atoms-final] on 1e06e614: 801/801 suites, 14371 passed, 143 failed, 665 skipped`. No product code of this story changed after it. The skipped ones need a live instance. Three suites failed, and each passes now, run alone:
  - `loops-sweep`, 1 test: its list of reads that walk up sets lacked `_atomPlaces.js`. Added, with SW47, which calls the new read over sets in a circle: 47 passed.
  - `mcp-server` (36) and `mcp-server-http` (106): `clients/mcp`'s own packages weren't installed here. After `npm ci` there: 55 and 109 passed.
- [x] After the run, staging's `92cce0f8b` (PR 616, the caption on *tapestry value*) was merged in. The suites both touch pass, and the UI builds. The whole gate runs again in the pull request.
- [x] The approved tests are as approved, but for WA-L16's one expectation and WA-L2's two new rows (Amendment 1).
- [x] UI build: `vite build` in `ui/` succeeds.
- [ ] `npm run test:playwright`: not run, since it needs a full stack. The built app was opened in Chromium instead, below.
- [x] `scripts/harness-lint.sh`: 0 violations. _Lint and typecheck not configured — skipped._

## Spec adherence

| AC | Result |
|---|---|
| AC1, the tab | Met |
| AC2, one concept at a time | Round 1: a false reason for an Atom in none of its concepts (Blocking 2). Round 2: met |
| AC3, the frame | Met |
| AC4, the Atoms | Round 1: a line could cross another field's node (Blocking 1). Round 2: met, for every arrangement of up to seven fields |
| AC5, proposed Atoms | Round 1: said to be dashed with none drawn (Blocking 4). Round 2: met |
| AC6, no Atom | Round 1: "not filled" for data nobody could read (Blocking 3). Round 2: met |
| AC7, when they differ | Met |
| AC8, using it | Met. At 390 px it opens at about half size, as the plan says |

## ADR adherence

- [x] One read, on `readinessOf`'s own plan, so the rules for a field's place are written once. `check-reduction-readiness` and `create-atoms` answer as before.
- [x] `explorerWordAtoms.js` decides what stands where. The tab only draws. A concept's Graphical View and this one share `WholePicture.jsx`.
- [x] No new dependency. No on-screen words beyond AT1 to AT13 and ids already in the words file.

## Seen and measured

On Neo4j 5.26.10, the Dockerfile's version, with stand-in data shaped like Holland Lop, and the built app in Chromium:

- **Proposed against made:** "Create its Atoms" made nine Atoms and nine values, the ones the read proposed before.
- **Speed:** about 90 ms for each read after the first, with 178 nodes and with 50,178.
- **The look:** Light and Dark, at 1,280, 760 and 390 px; an Atom pressed; a node dragged; another concept chosen, which empties the preview and turns "Put back" off. No page errors.
- **Not seen:** the owner's instance.

## Findings, round 1

### Blocking, all fixed in round 2

1. **An Atom's lines could run through another field's property node,** for some arrangements of objects. Now the Atoms stand under the whole property tree (WA-L19).
2. **"1 of its Atoms doesn't say which field it holds" after a word left a concept.** It does say it. Now AT13, "1 of its Atoms belongs to none of its concepts."
3. **"not filled" everywhere when the word's Tapestry JSON is missing or unreadable.** Now "no Atom", with AT12 (DA20).
4. **"The dashed ones are proposed." with nothing dashed.** Now AT12, "It has no Atoms yet, and none are proposed here."

### Non-blocking, all fixed in round 2

5. An object's own line could run along the line of a field inside it (WA-L19).
6. "The others belong to …" while some belonged nowhere, and "None of its 1 Atoms" (WA-L20).
7. A dot in a field's name mixed up two fields (WA-L21, DA22).
8. A property node under two nodes for one field gave its Atom two rows (DA21, WA-L22).
9. A long list made a tree "too large to check" that "Node reduction" had checked (DA23).

### Left as they are

- **AT3's "Its one Atom belongs to …"** also names another concept than the one seen, for a word with a single Atom. The other wording was "None of its 1 Atoms".
- **Pressing a proposed line** opens its Atom's preview, since the graph has no such line to open.
- **Pressing a property** shows the preview a concept's own picture gives it, with that picture's words.
- **A property tree that is too large through further nodes for one field** still says so where "Node reduction" doesn't. By reading only.

### Harness friction
1. none

## Verdict
**CHANGES_REQUESTED**

One thing is left, and it is the owner's: ratify Amendment 1, with its two new sentences and the approved test that expects one of them. No code is asked for. With their yes this becomes PASS and the story Done.
