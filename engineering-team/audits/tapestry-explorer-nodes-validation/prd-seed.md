# PRD Seed: The Explorer's whole-graph validation view (Nodes tab marks)

**Mode:** reconstructed from as-built *(no prior PRD for this feature)*
**Build audit:** `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium. The frame was confirmed with the owner, and every bullet is met in the code. The live check figures and the Light and Dark look are not yet verified (audit header).
**Date:** 2026-12-20

> This is a **reverse-engineered baseline** in the product-team PRD shape, built from what shipped. It is a strawman for the product team, not a ratified spec. Every section is tagged:
> - `[FROM FRAME]`: grounded in the owner's ask of 2026-12-19;
> - `[INFERRED]`: read off the built system;
> - `[UNKNOWN — product input needed]`.
>
> The feature lives inside a product that already has a PRD, `product-team/prd/tapestry-explorer.md`, whose rules on marks it followed: §5.9, §5.19, §6, D3, D26, D56, D57 and D59. **The likely home for this seed is a new section or decision in that PRD, not a PRD of its own.** That choice is the product team's.

## 1. Product vision

- `[FROM FRAME]` An instance's owner can see, from one tab, which words anywhere in the graph fail their validation nodes, and why. Before this, they had to open every concept or every word.
- `[INFERRED]` It serves the Explorer PRD's path "The Builder Checking the Graph", step 3 (tracking down what is broken), across the whole graph instead of one concept at a time.

## 2. Personas

- `[INFERRED]` The instance's owner or one of its admins: the builder who keeps the graph in shape. The story's "As a…" line names them.
- `[UNKNOWN — product input needed]` Whether a visitor without owner rights should see marks on a shared or public instance. The Nodes tab's own access rules apply unchanged; nothing here widened or narrowed them.

## 3. Scope (as-built)

- `[FROM FRAME]` A column on the whole graph's Nodes tab. Each word shows one mark, with the first reason when it fails. A node that is not a word shows nothing.
- `[FROM FRAME]` The page in view is checked on every visit, with nothing to press. No result is kept between visits.
- `[FROM FRAME]` "Check every word": it checks the whole graph, shows its progress, then gives a count of each mark, a filter to one mark, and a sort by mark.
- `[INFERRED]` Beyond the frame's "list only the words that fail":
  - the filter also offers Passes and Could not be checked;
  - the sort runs both ways (Fails first, Passes first);
  - the address carries both, so a copied link reopens the same view and starts the check by itself.
- `[INFERRED]` On a graph too large to list (staging, about 3.9 million nodes), the mark views still list words with no label pressed, though the plain table there needs a label.
- `[INFERRED]` Two reads that agents can call on their own, apart from the screen: every word's key, and every check of up to 100 nodes.
- **Out, as built:**
  - fixing a failing word, or building its Tapestry JSON;
  - storing any verdict;
  - validation nodes other than JSON Schemas;
  - counts anywhere outside the Nodes tab (the Dashboard, the Concepts table);
  - a mark for each concept inside the cell.

## 4. Domain model

- `[INFERRED]` **Word:** any concept's element. The Nodes table tells words from tag nodes, change entries, person nodes, placeholders and nodes outside every concept.
- `[INFERRED]` **Validation node:** today only a JSON Schema node, joined to a concept's header by `IS_THE_JSON_SCHEMA_FOR`. A word's validation nodes are those of every concept whose class thread reaches it, usually the concept word and the word's own concept, and up to four.
- `[INFERRED]` **Check:** one word against one validation node, read against the Tapestry JSON that the Tapestry LMDB holds for the word (D59). A check passes, fails with reasons, or could not be checked.
- `[INFERRED]` **Mark:** a word's worst check: Fails, then Could not be checked, then Passes. It is worked out on each visit and kept nowhere (D57).
- `[INFERRED]` **Reason:** the same text the word page shows, in the same order, so the three places a mark appears cannot disagree: the word page, the Elements table and the Nodes tab.
- `[UNKNOWN — product input needed]` The owner's validation vocabulary on his instance (the concept *validation method*, JPG and PNG validation nodes) has no edges yet. Product should say what a mark means once a word has a validation node that is not a schema.

## 5. Design rules (as-built)

- `[INFERRED]` The column follows the Elements table's marks column (design guide B7):
  - the three mark pills (W3);
  - "and {n} more reasons" (X106) as a text button that shows every reason, then reads "Show less" (X70);
  - "Checking…" (X104) while a mark is on its way;
  - "No mark" (X39) when its request failed.
- `[INFERRED]` The choices are Choice buttons in the table card's head. While a count is read, a skeleton bar stands in its place (design guide line 805).
- `[INFERRED]` "All" counts every node, with no labels, whatever labels are pressed. Each mark count covers every word in the graph. The total line still counts within the labels (B4: "1 to 25 of 610 that match, of 29,708").
- `[INFERRED]` While a check runs, "Check every word" stays focusable and pressing it does nothing (`aria-disabled`). It does not dim; "Checked {m} of {n}" beside it is the cue. **No rule was ever recorded for a design-system Button in this state.**
- `[INFERRED]` Three strips, each with "Try again" (X33):
  - the page's marks failed: X36, X37;
  - the full check failed: X36, VN3;
  - a count read failed: X35.
- `[UNKNOWN — product input needed]` **Strings not yet in the words file.** The owner approved them at Planning, and they ship as written:
  - VN1 "Checked against its validation nodes": the column heading;
  - VN2 "Check every word": the button;
  - VN3 "The checks did not finish. {m} of {n} words have no mark.": X38's sentence, with "words" in place of "elements".
- `[UNKNOWN — product input needed]` **X35 over a table that shows no rows.** On a graph too large to list (X244, X245), a failed count read shows X35. Its second sentence, "The rows below are the last ones it read", is not true there, because no rows stand below it. The owner kept X35 for now and asked for this to come to the product team.

## 6. Carry-forward & open questions

From the build audit §6:
- The words file: VN1 to VN3, and wording for a failed count read where no rows stand.
- Growth: at 20,000 words, checking every word takes 11 to 17 s (2.5 s at the owner's 3,036). Engineering has two levers ready. Product should say what size of graph the button must serve, and how fast.
- Validation nodes other than JSON Schemas: the column is built to show them once they have edges.
- A count of failing words outside the Nodes tab (the Dashboard, a concept's row): out of this book. Is it wanted?
- Whether the Elements table should share the Nodes tab's check, an engineering choice with no visible change.

## 7. What product must validate

- [ ] Fold this into the Explorer PRD (a §5 section and a decision), or keep it apart.
- [ ] Adopt VN1, VN2 and VN3 into the words file, or give new words.
- [ ] Give words for a failed count read where no rows stand (X35's case over X244 and X245), or confirm X35.
- [ ] Confirm "All" counts every node and the mark counts cover every word, whatever labels are pressed.
- [ ] Confirm the look of "Check every word" while a check runs: it does not dim.
- [ ] Say how large a graph "Check every word" must serve, and within what time.
- [ ] Say whether marks belong anywhere else (the Dashboard, the Concepts table), and what a mark means once a word has a validation node that is not a JSON Schema.
