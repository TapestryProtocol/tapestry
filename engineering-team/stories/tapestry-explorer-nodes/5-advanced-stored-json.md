# Story 5: Advanced, "Stored JSON"

**Status:** In Progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-nodes` (#5), `engineering-team/epics/tapestry-explorer-nodes.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3, queue story 18, "Advanced: "Stored JSON"".
**Depends on:** `tapestry-explorer-nodes` #4 (Advanced, `"Neo4j properties"`), Done and on `staging`. Builds on `tapestry-explorer-read` #5 (`check-node`, validation marks & reasons) and `tapestry-explorer-connections` #1 (trail and addresses).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.17 ("Stored JSON", three places, viewer, strict comparison), §5.19 (loading, failure, empty states), with D3, D19, D34, D37, D38, D55, D57, D59.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`P11`, `B21`, `B24`, `B34`, Stored JSON, JSON viewer, Stored place card, Compared card), `product-team/guides/tapestry-explorer-design-words.md` (`RA1`–`RA15`, `AN8`, `L7`, `L15`, `X46`, `X47`, `X205`–`X211`), and `product-team/guides/tapestry-explorer-style-guide.md`.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`: `R3-StoredToday.dc.html`, `R3-StoredBuilt.dc.html`, `R3-StoredBuiltGone.dc.html`, `R3-StoredInvalid.dc.html`, `R3-StoredThree.dc.html`, `R3-StoredTwoTags.dc.html`, `R3-StoredView.dc.html`, `R3-DarkStoredToday.dc.html`.

## User-facing description

As an instance's owner or admin, I want to open the `"Stored JSON"` tab in Advanced on any word so that I can inspect what each of the three storage places (`json` tag node, `tapestryValue`, and the Tapestry LMDB) holds on its own, see which JSON Schemas each place passes or fails independently, view the raw stored text line by line, and see strictly where any two places holding JSON differ.

## Acceptance criteria

All user-facing strings come verbatim from `product-team/guides/tapestry-explorer-design-words.md` via `src/lib/explorerWords.js`.

1. **Tab and address (`B21`, `B24`, `X198`, `ADVANCED_TABS`).** On a word's Advanced view (`?advanced=properties` or `?advanced=stored`), `"Stored JSON"` (`X198[1]`) in the tab row (`L4`) is a link to `?advanced=stored`, keeping `from` and `route` intact with no trail step added (`B13` rule h). On `?advanced=stored`, `"Stored JSON"` carries `aria-current="page"`, `"Back to {name}"` (`X197`) returns to the word's Overview, and the browser's Back returns to the previous view. A node that is not a word has no tab row and renders `"Neo4j properties"` even if `?advanced=stored` is visited.
2. **Page header and `tapestryKey` (`RA1`, `X199`).** Below the Advanced head and tab row, `"Stored JSON"` shows the node's `tapestryKey` whole in mono with `"Copy key"` (`X199[0]`, `X199[1]`), followed by `RA1` (`"The Explorer checks each place on its own. The word's page shows one mark for the word."`).
3. **Three places in order (`X205`, `X206`, `RA2`, `RA7`–`RA9`).** Cards appear in a 3-column grid on wide screens (1 column at `<= 760 px`) in order: `json tag node` (`RA7`), `tapestryValue` (`RA8`), and `Tapestry JSON` (`RA9`). If the node has multiple `json` tag nodes, one card is shown per tag (`"json tag node 1 of 2"`, `"json tag node 2 of 2"` via `X206` for 2 tags, `"json tag node {i} of {n}"` for more). Each card shows what it holds as plain text (`RA2`: `"Holds · JSON"`, `"Holds · text that is not JSON"`, `"Holds · nothing"`, never a pill and never red). Under `tapestryValue`, when the stored text equals the node's name (and is not JSON), `RA3` (`"Today it holds this node's name."`) appears.
4. **Independent schema validation (`RA4`–`RA6`, `D55`).** Each place holding a JSON object is checked strictly on its own against every JSON Schema node of the word's concepts in `schemaOrder`, with no fallback across places. Missing root `graphContext` reads `RA4` (`"graphContext is missing."`). Non-JSON text shows `RA5` (`"Could not be checked. This place holds text that is not JSON."`) once in place of marks; nothing shows `RA6` (`"Could not be checked. This place holds nothing."`) once.
5. **Tapestry JSON build line (`RA10`–`RA12`).** The `Tapestry JSON` card shows `"Built {date}."` (`RA10`) when built and holding JSON, `"Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now."` (`RA11`) when built and holding nothing (or unreadable), and `"Never built."` (`RA12`) when no `tapestryJsonUpdatedAt` is stored, with UTC date formatted as `"16 Nov 2026, 07:23 UTC"`.
6. **Read-only JSON viewer (`X207`, `AN8`, `L7`).** Places holding text (JSON or non-JSON) render secondary button `"View"` (`X207[0]`, `aria-label` `AN8[0]`). Pressing it expands an inline read-only viewer region (`role="region"`, `aria-label` `L7`), changes the button to `"Hide"` (`X207[1]`, `aria-label` `AN8[1]`), spans the card full-width, displays a non-AT line-number column (`aria-hidden="true"`) alongside every line of text (horizontal scroll, no line truncation, no fixed height), and leaves the URL untouched (`B24`). Places holding nothing show no `"View"` button.
7. **`Compared` card (`RA13`–`RA15`, `X208`–`X210`, `X83`, `D38`).** Below the place cards stands `"Compared"` (`X205[3]`). While any place is reading, it shows `"Comparing…"` (`X210[0]`) and `"Waiting for {place}"` (`X210[1]`) for pending places. Once settled:
   - With 0 or 1 places holding JSON, it shows `"Compared · nothing to compare"` (`RA14[0]`) and `"No place holds JSON."` (`RA14[2]`) or `"Only one place holds JSON."` (`RA14[1]`).
   - With 2 or more places holding JSON, every pair (in card order) shows its pair heading (`X208`), a non-red result line (`RA13`: `"Compared · strictly equal"`, `"Compared · different, 1 difference"`, or `"Compared · different, {n} differences"`), and for differing pairs a 3-column table (`"Where"`, `"{place} holds"`, `"{place} holds"` via `X209`) showing `"Not set"` (`X83`) for absent keys/elements, capped at 20 rows with `"Show all {n}"` (`X209[3]`). Differing pairs involving `Tapestry JSON` show `RA15` underneath (`form 0` for `json tag node`, `form 1` for other places).
8. **Independent loading and error states (`B34`, `L15`, `X46`, `X47`, `X211`).** Each place loads independently: while loading, its card keeps its title, shows caption `"Reading the {place}…"` (`L15`), and renders 3 skeleton bars. If reading Neo4j places fails, those cards show `X211` (`"Holds · not read"`), `X47` (`"Neo4j did not answer, so the Explorer cannot say what this place holds."`), and `"Try again"`; if reading Tapestry LMDB fails, the `Tapestry JSON` card shows `X211`, `X46` (`"The Tapestry LMDB did not answer, so the Explorer cannot say what this place holds."`), and `"Try again"`. Other places stay visible and `"Try again"` retries only the failed read. Reads returning `401`/`403` trigger the gate; `404 unknown-node` renders `<NoNode>`. Light and Dark appearances render from design tokens with zero motion.

## Out of scope

- Editing or repairing stored JSON from Advanced (`D3`).
- Resolving open semantic questions around multi-tag precedence or `tapestryOwnSections` application (the tab strictly displays each place as stored).
- Changing `"Neo4j properties"` beyond making `"Stored JSON"` an active link in `AdvancedTabs`.

## Linked artifacts

- ADR: [`engineering-team/decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md`](../../decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md)
- Test plan: [`engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.test-plan.md`](5-advanced-stored-json.test-plan.md)
