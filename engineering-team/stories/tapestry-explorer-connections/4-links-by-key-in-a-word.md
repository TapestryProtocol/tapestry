# Story 4: Links by key in a word

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#4), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 10, "Links by key in a word".
**Depends on:** `tapestry-explorer-read` #6 (one word's fields at its tier) and `tapestry-explorer-connections` #1 (addresses that carry the route, the trail, and "Copy link"), both Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.11 (field values and links by key) and §6 (Link by key), with the owner's decisions D2, D3, D35, D40 and D57 (design calls 23, 47 and 94).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B12 (field values and links by key), B13 rule (f) (links leave the trail open so the target adds a step), B25 (what a name opens), B34 (loading, failed and absent states for linked names), B35 (no motion, Esc to dismiss a hint) and Accessibility baseline. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id (§5.3 X33, X41, X43, §5.12 X142 to X145, §6.2 AN9). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57): `R3-WordLinkValues` (links as values, dead value links, valid enumerated links in `glossaryTerms`) and `R3-WordLinksText` (links inside text in `motivation`, `summary` and `description`, with `AN9` accessible names, hover/focus hints and dead inline links).

## Background

`tapestry-explorer-read` #6 displays a word's stored fields in the "Fields" card at Tier 1 or Tier 2, showing any value as stored text, a list or JSON. Words frequently reference other nodes of the graph via `tapestry:<tapestryKey>` strings—either as whole values (single strings or list items) or inside Markdown text links (`[words](tapestry:<tapestryKey>)`, reference links or autolinks). Because the Fields card did not parse or resolve `tapestry:` references, readers saw raw `tapestry:` URIs instead of clickable node links, missed target names and hints in prose, and received no indication when a link named a node not in the graph or when a field whose property takes its values from a concept held plain text or an outside node.

This story implements link-by-key resolution in a word's "Fields" card (`B12`, `PRD §5.11`, `D35`, `D40`). It leaves existing words that hold no `tapestry:` references completely unchanged with no extra reads, resolves target names and concept memberships when present, renders clickable target links and accessible hints (`AN9`), and shows designed reading (`X145`), failed (`X41`, `X43` strip with `X33` retry) and missing-node (`X144`) states alongside enumerated-field captions (`X142`, `X143`). Making or editing links waits for Phase 2 (`D35`). The Explorer still only reads (`D3`).

## User-facing description

As an instance's owner or one of its admins, I want `tapestry:` links inside a word's fields—both as field values and inside text—to resolve to clickable node links showing the target's name, accessible hints, and clear captions when a target is missing or outside an enumerated concept, so that I can follow references across words directly.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. Every color and size comes from the Explorer's tokens, in Light and in Dark, and no piece holds a transition or an animation (`B35`).

- [ ] **AC1: Links by key as field values (`R3-WordLinkValues`, `D35`, `B12`).** Given a word field value (single string or list item) whose whole string is `tapestry:<tapestryKey>`, when its target exists in the graph, then it renders as a router link showing the target's name (or worked-out name if unnamed; or cut 8-character mono key if it has neither) with no caption when valid. Pressing the link opens `/explorer/node/{targetKey}` and adds a step to the trail (no `from=` parameter, so the target opens seen from its most specific concept).
- [ ] **AC2: Links by key inside text (`R3-WordLinksText`, `D40`, `AN9`).** Given a string field containing Markdown inline links (`[words](tapestry:<key>)`), reference links (`[words][id]` / `[id]: tapestry:<key>`), or autolinks (`<tapestry:<key>>`) outside code spans and fenced code blocks, when the target exists in the graph, then the link displays the link's own words (`words`), shows the target's name in a token-styled hint when pointed at or focused (dismissible with `Escape`), and carries `aria-label` formatted as `"{words}: {name}"` (`AN9`)—except where `words` equals `name` (case and surrounding whitespace ignored), where the accessible name is the words alone.
- [ ] **AC3: Missing targets (`X144`).** Given any `tapestry:<key>` link (value or text) whose target key the graph holds no node for once the resolved answer has arrived, then it renders as plain text (the key cut to 8 characters in mono for a value link; the link's own words for an inline text link) with the caption `"Names a node this graph does not hold."` (`X144`). `X144` never renders while the target's name is still being read.
- [ ] **AC4: Concept-enumerated field captions (`X142`, `X143`, `B12`).** Given a field at Tier 2 whose property has an `ENUMERATES` relationship incoming from a concept's `:Superset` (and **not** when `ENUMERATES` ends on a JSON Schema node or starts from a plain non-superset `:Set`):
  - A value (or list item) that is plain text (not a `tapestry:` link) carries `"Plain text. It links to no element of the concept **{concept}**."` (`X142`).
  - A resolved `tapestry:` value link whose target node is not an element of `{concept}` carries `"This node is not an element of the concept **{concept}**."` (`X143`). No screen draws `X143` statically (`D57` call 94), and Explorer renders it whenever that condition holds.
  - A link to an element of `{concept}` carries no caption.
- [ ] **AC5: Independence from marks and tier (`D57` call 23).** Captions (`X142`, `X143`, `X144`) belong solely to the field value in the "Fields" card and leave the word's validation marks (`"Validation nodes"`) and its tier (`TL1`–`TL7`) unchanged.
- [ ] **AC6: Designed states (`B34`, `X145`, `X41`, `X43`, `X33`) & no-op when unlinked.** A word whose displayed fields contain zero `tapestry:` links makes no `list-node-links` request. When one or more links exist, while the link-names read is in flight each unresolved link remains a link reading `"{8 characters}… reading the name…"` (`X145`) for values (or `words` with `X145` hint in text) and never shows `X144`. When that read fails, links stay clickable reading `"name not read"` (`X41`) for values (or `words` with `X41` hint in text), and a failure strip inside the Fields card reads `"The Explorer could not read the linked names."` (`X43` with `FILLS.linkNames`) with `"Try again"` (`X33`), which repeats the link read alone while keeping all field values intact; `401` / `403` forward to `onReadStatus`.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (`PRD §7.5`):

- `39998:<SBA>:superset`, `39998:<SBA>:property`, `39998:<SBA>:word`, `39998:<SBA>:concept-header`: inspected read-only to identify `ENUMERATES` sources on a concept's properties and resolved target node concept memberships.

## Out of scope

- Creating, editing, or repairing `tapestry:` links (`Phase 2`, `D35`).
- `X241` (`outside {tapestry}`) captions inside a chosen tapestry (`tapestry-explorer-search-tapestries` story 23, `D57`).
- Advanced raw `Neo4j properties` and `Stored JSON` tabs (`tapestry-explorer-nodes` stories 17–18).
