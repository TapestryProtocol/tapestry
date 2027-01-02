# Design Guide: Tapestry Explorer

**Slug:** tapestry-explorer
**Date:** 2026-12-09

> Visual rules, design tokens and component patterns for the Tapestry Explorer, each with a screen to look at. Binding during engineering review. Honors the product team's design guardrails.

The Tapestry Explorer is a page of the product. On it an instance's owner browses the knowledge graph in the instance's Neo4j database. An admin of the instance can open it too. In its first version the Explorer only reads: no screen creates, edits or deletes anything. Phase 2 adds changes, in the last section.

This guide tells a builder how the Explorer looks and how it behaves. The first five sections say how the Explorer looks and which pieces make up a screen. The later sections say how a reader moves, what each page holds, which screens show it, how each part loads, how the page fits a narrow window, what accessibility asks, and what the owner has still to confirm.

**Contents**

1. [Design principles](#design-principles)
2. [Visual identity](#visual-identity)
3. [Design tokens](#design-tokens)
4. [Component patterns](#component-patterns)
5. [Gaps in the design system](#gaps-in-the-design-system)
6. [The layout of the Explorer, and how a reader moves](#the-layout-of-the-explorer-and-how-a-reader-moves)
7. [Page types](#page-types)
8. [Screen inventory](#screen-inventory)
9. [Journeys](#journeys)
10. [Loading, failure and nothing to show](#loading-failure-and-nothing-to-show)
11. [Responsive behavior](#responsive-behavior)
12. [Accessibility baseline](#accessibility-baseline)
13. [What the canvas cannot show](#what-the-canvas-cannot-show)
14. [Real data and samples](#real-data-and-samples)
15. [The product team's calls](#the-product-teams-calls)
16. [Changing the graph: the pieces every change shares](#changing-the-graph-the-pieces-every-change-shares) (Phase 2, draft)

**Where the screens are.** The design step drew 111 screens in its third round. They stand on one page of the design canvas: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#page-round3. The canvas itself opens at https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm. A screen has a canvas name, such as R3-Concepts, and this guide links a screen by that name: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts. A link of the form https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts plays a journey from that screen. The section "Screen inventory" links every screen.

**The second picture of a graph.** "Concept headers only" has no screen on the canvas. Its screens stand on one clickable page beside this guide, [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html), with a strip of fifteen states, Light and Dark, at 1440 and 760 px (PRD D68). The page is laid out from a saved read of the owner's instance on 2026-12-19. Its entry under "Pictures" says how the picture looks, and B22 how it behaves.

**The version engineering keeps.** The owner reviewed round 3 on 2026-12-11 (PRD D57). Engineering keeps version 1796823049-08f2 of the canvas, the version round 3 was saved as on 2026-12-09. The folder [tapestry-explorer-wireframes](./tapestry-explorer-wireframes/README.md) beside this guide holds that version's 111 screens and the canvas's layout file, unchanged. Twelve screens are behind this guide and the words file, and each says so on its line in "Screen inventory": eleven draw the old words of RL2, and R3-WordNoConcept draws a reading that PRD D53 replaced. Where a screen and this guide differ, this guide binds.

**Where the words are.** The words file of this guide stands beside it and holds the exact words of every label, sentence and accessible name. Each stands under a string id: letters and a number, such as X124 or TL1. The strings L1 to L30 give words to pieces and states that had none, and they are words of the Explorer like every other string. This guide cites a string by its id and quotes it where a builder needs the words at hand. Where a quoted string and the words file differ, the words file binds.

**Handles.** The later sections define the page types P1 to P15 and the behaviors B1 to B35. Each behavior stands once, in full, under its number, and a builder builds from these. The entries below cite them by those handles. The section "Visual identity" defines the visual decisions V1 to V25.

**The terms panel and the hints wait for a later phase (PRD D58).** The owner moved them out of the first version on 2026-12-11. Wherever this guide names the link "Glossary of terms" (X4), the terms panel, a hint or a term button, the first version builds none of it. A label that would carry a hint stands as plain text, and a column heading holds its words, then the sort button. The guide keeps those parts as drawn, for that later phase. When they come, the terms live in each instance's graph, as elements of a concept, and not in the words file.

**Terms of this guide.**

- "The owner" is the person who asked for the Explorer. "An instance's owner" is the role.
- "A reader" is the person who has the Explorer open.
- "The graph in view" is the whole graph or one tapestry, as the reader chose.
- "The switch" is the control "Seen from" on a word's page.
- "Mounted" means that a builder uses a piece of the Brainstorm design system as it is. A page also mounts a part: it uses one of the four parts as that part stands.
- "A token" is a named value, such as a color or a size, that a piece refers to by its name. Most tokens belong to the Brainstorm design system. The section "Design tokens" adds a few for the Explorer.
- "Hand-built" means that a builder makes the piece from tokens.
- "A part" is one of four pieces that a builder makes once and every page reuses: the top bar, the list panel, the preview panel and the graph picker.
- "A saved read" is one answer that the product team fetched from the owner's instance and kept. The screens take their real values from saved reads.

**Sources.** The owner's brief and answers come first. The approved product documents and the product team's two guardrails come second. Where a value on a screen is a sample or an inference, this guide says so: on the screen's own line where the value is the subject of the screen, and by kind of value in the section "Real data and samples". Where the product team made a call, this guide names it as the product team's. The owner reviewed every such call on 2026-12-11, kept all but call 20 and changed that one (PRD D57).

## Design principles

Each principle binds every screen and every piece, and a reviewer can check each one. Each ends with its reason or its source.

1. **The Explorer only reads.** (Phase 2 rewrites this principle: see "Changing the graph: the pieces every change shares".) No control adds, edits, deletes, connects, saves or publishes anything. The theme of the first version is "Read the graph", and every change to the graph belongs to a later phase. Advanced says so under its title (X196), but not on "Node reduction", which makes a word's Atoms (X301). In a later phase the terms panel says so too, in a standing line (X7, PRD D58).

2. **The graph decides.** The Explorer reads what a word belongs to from the graph alone. A count equals the number of rows in the table it stands for. The owner's answer on membership was "Follow the graph", and the approved discovery brief sets the rule for counts.

3. **Three marks, each with its reason.** Each validation node of a word gets one mark: Passes, Fails or Could not be checked. A reason stands beside or under the mark. The owner chose three marks. A mark that has not arrived shows the plain word "Checking…". The mark Could not be checked is kept for a check that ran and could not reach an answer. So a reader does not take a check that still runs for a check that could not run.

4. **The three marks differ without color.** The marks share one pill shape and differ in fill. Passes is a tint pill with a filled circle. Fails is a solid pill with a filled diamond. Could not be checked is a hollow pill with a ring. Each carries its word. The fills differ in lightness before they differ in hue, so a reader who cannot tell red from green still tells the three apart.

5. **Only a mark is a pill, and only a fail is red.** Every other fact is text, label then value: "Holds · JSON", "Compared · strictly equal", a reader's role. A stored label is a square tag. Nothing is red except a Fails mark and a failure panel. A reader cannot tell three kinds of neutral pill apart, so the pill shape stays with the marks.

6. **One accent color.** Every control takes the accent: a link, a text button, the edge of an outlined control, the one filled button of a page. Nothing that a reader cannot press takes it. What is current, and what a reader cannot press again, takes the body color. The only other colors are success, for the Passes mark, and error, for the Fails mark and the failure panel. The first version uses no warning color. The product team's design guardrail asks for one accent and bars decorative color.

7. **No icon kit.** Words name actions: "Preview", "Close", "Copy", "View", "Open". A builder draws five shapes by hand: the disclosure triangle, the graph mark and the three mark shapes. Each shape has one meaning and one size. The design guardrail bans icon kits. The design system's notes say that its interface pictograms come from an icon kit, so the two rules clash. The section "Gaps in the design system" states the clash for the owner.

8. **An input stands out from the page.** A search box or a filter box has a visible label, a ground that differs from the ground round it and an edge that meets 3:1. It holds no placeholder text. The design guardrail asks that a reader sees at once where to type.

9. **Every part that loads has three designed states.** While the Explorer reads, the part shows a skeleton under a caption that says what the Explorer is reading. Where the reading state is one value or one line, words stand in the value's place and no bar shows: "Checking who is signed in…" (X21), "Checking…" in place of a mark (X104), the tier line TL6, the name of a link's target (X145), a trail step's cut key, and the card "Compared" (X205) while it reads X210. A failure says what happened and what to do. It sits inside the part that failed, and the rest of the page stays readable. A part with nothing to show says what the Explorer lists there. Where a control leads somewhere useful, the part offers it: "Clear the filter" under a filter, the two links of X51 on the not-found page, "Open Properties" under X120, and "Search the whole graph" (X59) under X58 inside a tapestry. Some places with nothing to show hold one sentence and no control, such as X61, X64, X65, X98 and X109. The design guardrail asks for all three states. It also asks that an empty state say what will appear and how to start, and that a part show a skeleton at least while it reads. The one-sentence empty states and the reading states made of words set those two rules aside, and the owner confirmed both on 2026-12-11 (calls 83 and 84).

10. **The brief's terms, exactly.** Labels use the terms of the owner's brief: Node, Relationship, Word, Concept, element, set, superset, property, core nodes, concept header, JSON Schema, Validation node, Graph, tapestry, brain, and Tier 1, Tier 2 and Tier 3 with "generic", "schema-driven" and "custom". Labels use the owner's storage terms exactly: tapestryValue, Tapestry LMDB, tapestryKey, json tag node, Tapestry JSON. Plain language holds everywhere else. A person who has never met the terms must get through each step. In the first version the kind line and the sentence under each title serve that person. The terms panel and the hints wait for a later phase (PRD D58).

11. **Rendering tiers stay apart from the design system's tiers.** The brief's Tier 1, Tier 2 and Tier 3 say how a page lays a word out. They never use the design system's TierTile, its VerificationCoin or any `--trust-*` token. The brief keeps the rendering tiers apart from the design system's verification tiers.

12. **The design system comes first.** The Explorer mounts a piece of the Brainstorm design system where that piece meets the rules of this guide. Where it does not, a builder makes the piece from the design system's tokens, and this guide lists the piece as a gap with the figure or the rule that fails. The brief says "Use its real components where it has them". The owner has not yet accepted the hand-built pieces.

13. **Tokens only.** No piece holds a color, a space, a radius, a size or a type size of its own. Every such value comes from a token: a token of the Brainstorm design system, or one of the few tokens that this guide adds for the Explorer. Each token that the Explorer adds is a gap in the design system. The section "Design tokens" lists them, and then the few values that no token can name, such as a position inside a picture. The design guardrail bars hardcoded values in components.

14. **Clean modular design.** Each piece is self-contained. A piece does not know what page it is on. The four parts show it: a builder makes each one once, and every page that needs it mounts it.

15. **Minimal coupling.** A change to one piece requires no change to another. Shared state is explicit and documented. A part takes a few named settings from the page that mounts it, such as the reader's role or the appearance, and reads nothing else from that page.

16. **Zero tech debt by design.** No hack ships for later repair. Where the right solution costs too much for the first version, the product team defers the feature.

17. **A link opens a page, and a button changes the page in place.** A control that opens another page is a link. A control that changes the page where it stands is a button. A table row is no control: its name is the link. So a reader can select the text of a row, and the controls in a row do not collide.

18. **Every control is 44 px high, and focus shows.** A link inside a sentence is the one exception: it carries an underline and keeps the height of its line. Controls in a row of controls stand 8 px apart. In a table, targets of 44 px may touch. A focused control shows a 2 px outline in the accent, 2 px off the control. The design system's own focus ring is cyan and measures 1.45:1 on a Light card, under the 3:1 that an outline needs.

19. **Light and Dark draw the same things.** A reader chooses "System", "Light" or "Dark" under "Appearance" in the account menu. "System" follows the device and has no look of its own. Every look and every state exists in Light and in Dark, with the same words. Text meets 4.5:1 at every size under 24 px in both. Nothing depends on color alone.

20. **No motion.** A change of state is instant. No hand-built piece holds a transition or an animation, and no one-key shortcut exists. The mounted Button and the mounted Card keep the design system's own 180 ms change on hover.

21. **Desktop first.** The screens stand at 1440 px wide, as the brief asks. Every page must hold in a window of 760 px, and the narrow window hides nothing. A window under 1024 px takes the narrow layout, and a window under 760 px keeps that layout and scrolls sideways. The owner confirmed the width of 1024 px on 2026-12-11 (call 87). Phones are out of scope for the first version, and the owner named a layout for phones for a later phase (PRD D57). *(Proposed on 2026-12-30, not decided: under [ADR tapestry-explorer-finish/0008](../../engineering-team/decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md), the 760 px floor would become a rule a page can be let out of, with Set up as the first page drawn down to 320 px without sideways scroll. Under [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md) the concepts page would be the second.)*

22. **Real data and declared samples.** The screens show real names, descriptions and counts from the owner's instance wherever a saved read holds them. Every invented value is a declared sample, and this guide marks every value that the product team worked out as inferred. The canvas is public. So the screens show no person's name, cut every key to 8 characters and "…", and show the sample host home.tapestry.example in place of the instance's web address. One declared sample tapestryKey shows whole.

### The product team's calls in these sections

The product team made each call below, and the owner kept each one at the review of round 3 on 2026-12-11 (PRD D57). The table holds the calls that the sections on looks and pieces rest on. The later section "The product team's calls" holds the full list for the whole guide, and the first column gives each call's number there. The rows run in the order of those numbers.

| No. | The call the screens draw | What the owner could choose in its place, or what the source says |
|---|---|---|
| 1 | The switch on a word's page reads "Seen from". | The brief says "Embedded in". The owner's later words were about seeing a word from a concept's perspective. |
| 6 | The graph picker lists no names for a kind that a reader cannot choose. It shows the count and one line. | The option that the owner chose says the kinds "are listed". The other choice: list the names as plain text. |
| 10 | Words stand where pictograms would stand, and links take the accent color. | Three rules clash. The brief says to use the design system. The design system's notes say its pictograms come from an icon kit. The design guardrail bans icon kits. The owner kept the guardrail on 2026-12-11. |
| 12 | As it opens, the picture of a graph draws no HAS_ELEMENT from a superset to a concept header directly in it. Pressing the type in the picture's foot draws them. | Draw them from the start. Or never draw them. |
| 17 | The graph picker files each concept's concept graph under "One concept's own graph" and its two other graphs under "Other". That gives the counts 92 and 184. | The owner chose this filing already: the option the owner chose for decision 8 of the discovery brief names it. The other choice: file all three graphs under the first kind, which gives 276 and 0. |
| 18 | The marks read "Passes", "Fails" and "Could not be checked". | The brief says "marked pass or fail". The owner chose three marks. The forms "Passes" and "Fails" are the product team's. |
| 21 | The Explorer works a mark out when the reader opens the page, and it keeps none. | Keep marks, and show when the Explorer worked each out. |
| 22 | Only the three marks are pills. A Fails mark is solid. What a stored place holds is plain text. | Show what a stored place holds as a pill too. |
| 25 | The top bar gains four things: the page's name, the instance's web address, a role line and the link "Glossary of terms". | The brief asks for the wordmark at the left and the account menu at the right. |
| 26 | The account menu gains one entry, "Explorer". On the screens words stand where the menu's pictograms are, and "House" stands for the name of the house point of view. | Another place in the menu, or another way into the Explorer. |
| 27 | "Searching as" in the account menu changes nothing in the Explorer. | This is the product team's reading of an approved decision. The choice could change what the Explorer lists. |
| 28 | A table row is no control. Its name is the link. | The brief says that each row opens. |
| 29 | A table's filter box stands apart from search, and the label of each says which it is. | One box that does both. |
| 30 | A table shows 25 rows to a page, and a row is 48 px high. | The brief calls the Explorer a dense tool. The reason for the call: a control needs a 44 px target, and one page fits two screens. |
| 31 | A page opens with a kind line, a title and one sentence. | The sibling pages of the product open with a kicker, a bold title and a lede. |
| 33 | A term with a hint is a button, and a column heading holds two buttons: the term and the sort. | One button in a heading, which sorts. The terms panel alone would explain the terms. *(Proposed on 2026-12-30, not decided: one button that sorts, under [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md).)* |
| 35 | No motion, and no one-key shortcut. | Motion on a change of state, or a key that moves focus to search. |
| 41 | Inside a tapestry the picture follows the graph. The preview of a line says for each property whether the tapestry's own list names it. | Follow the tapestry's own list only. |
| 48 | The picture of the whole graph opens at reading size, with "Fit all" as its second state. On the whole graph a line between two pairs shows for the selected pair only. | Open on "Fit all". Or draw every line at once. |
| 49 | A concept that takes values from itself draws no line, and its pair carries a text button. One dashed line stands for every property and set that joins the same two concepts. | A line for each property, and a loop for a concept that takes values from itself. |
| 50 | The picture draws no superset whose concept header is outside the graph in view. | Draw it, marked as outside. |
| 57, 58, 60 | Advanced opens on "Neo4j properties". The tapestryKey and tapestryValue show among the properties, and the author shows as "Author on record". | The brief leaves those two properties out of the list. The approved journey "The Builder Checking the Graph" counts the two steps to the stored JSON as a friction. |
| 59 | Stored JSON shows one card for each place. | One table with a column for each place. |
| 69, 70 | A builder makes some pieces by hand where the design system has a piece, and focus is an outline in the accent. This guide lists each as a gap to fix in the design system. | Mount the design system's pieces as they are and accept their faults. Or fix the design system first. |
| 71 | The page ground is flat. | The product's own pages have a wash. |
| 78 | The Explorer adds tokens of its own for the sizes that the design system does not name, and each is a gap in the design system. A few values stay literal: a position inside a picture, a column's share of a table, the width of a skeleton bar, and the colors of a picture's lines on the design canvas. | The design guardrail bars a hardcoded color or size in a component. The owner could have the design system add the tokens first. |
| 83, 84 | Some places with nothing to show hold one sentence and no control, and some reading states are words with no bar. | The design guardrail asks that an empty state say what will appear and how to start, and that a part show a skeleton at least while it reads. |
| 85 | An empty Concepts table reads the title "No concepts yet." (L16), and an empty Nodes table reads "No nodes yet." (L17). No screen draws either state. | Other words for either, or a screen that draws each. |
| 86 | A reader who is signed out during a visit sees X29 and "Sign in" alone in the main area, in the look of a refusal. | A panel over the page, with the page kept in view under it. |
| 87 | Confirmed by the owner on 2026-12-11, with a layout for phones named for a later phase (PRD D57, open question 58). The narrow layout starts under 1024 px. A window under 760 px keeps the narrow layout at 760 px wide and scrolls sideways. *(Proposed on 2026-12-30, not decided: [ADR tapestry-explorer-finish/0008](../../engineering-team/decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md) would let pages opt out of the 760 px floor one by one, starting with Set up. [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md) would add the concepts page.)* | Another width for the change, between 761 and 1439 px. A layout for phones in a later phase. |
| 88 | The box "Go to page" takes a whole number, and Enter opens that page. Pressing "… {n} more" in the trail shows the hidden steps in its place. No screen draws either at work. | A floating list of the hidden steps. A sentence under the box for an entry that is not a page number. |
| 89 | The account button and the identity header of the account menu are the product's own. The plain disc and the bare role are the canvas's stand-ins. | The plain disc and the bare role in the product too. |
| 90 | A value in a cell that the Explorer could not read keeps its words in the cell, and the strip X43 with "Try again" stands over the card. | The words in the cell alone, with no strip. |
| 91 | The trail cuts a long step's name in the middle and keeps whole words from its start and its end. A cut link carries the whole name as its accessible name. | Cut at the end of the name. Or cut in the middle only where two steps of one trail would read alike. |
| 93 | A Property tree draws only the nodes that IS_A_PROPERTY_OF joins, so it leaves out the set of properties. | Draw the set of properties in the tree too. |
| 94 | The guide keeps the caption X143 in words, for a link that names a node outside the source concept, and no screen draws it. | A screen that draws X143. Or no such caption. |
| 96 | The caption X202 stands under "Author on record" whatever the value. | The caption only where an author is on record. |

## Visual identity

> **Proposed on 2026-12-29, not decided: an exception for Linen.** Where the page wears Linen (`data-skin="2"` on `<html>`), the Explorer would take its colors, corners, shadow, type and control sizes from the Tapestry design system, in place of the values in this section, and principles 12 and 13 would hold for that system's tokens. Every other rule of this guide would stand. The owners decide it with [ADR tapestry-explorer-finish/0004](../../engineering-team/decisions/tapestry-explorer-finish/0004-a-skin-on-the-page-and-linen.md), Decision 7. Until they do, this section and both principles are the rule.
>
> **Proposed on 2026-12-30, not decided: the arrangement, in both looks.** The two rows of the bar, the page as wide as the window, and the left column would hold in Kilim and in Linen, with one markup and one order. Where the two looks measure differently, the sections below give both measures. The sections it changes carry the words "Proposed on 2026-12-30", and the owners decide it with [ADR tapestry-explorer-finish/0007](../../engineering-team/decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md).

Every color, space, radius and shadow of the Explorer is a value of the Brainstorm design system, and so is every type size but one. The Explorer adds a few tokens of its own for sizes that the design system does not name, such as the height of a control and the type size of the label on a line in a picture.

This guide names a color by its role: `--surface-page`, `--surface-card`, `--surface-muted`, `--text-body`, `--text-muted`, `--text-link` and `--border-hairline`. The section "Design tokens" gives the token and the value behind each role, and says how a builder writes it.

### Color palette

One accent serves every control. Success and error are the only other colors. The selection tint is the design system's own brand tone, and this guide counts it as a tint of the accent: it marks what is selected, and it is never a control. The hex values below are the design system's values, as the product team resolved them for Light and for Dark.

| Role | Light | Dark | How the Explorer uses it |
|---|---|---|---|
| Page ground, `--surface-page` | `#f3f3f1` | `#0b0f19` | The ground of every page. It is flat. |
| Card ground, `--surface-card` | `#ffffff` | `#151c29` | Cards, the top bar, floating things, an input on the page ground, the current tab, the text of a Fails pill, a skeleton bar inside a pressed filter choice. |
| Muted ground, `--surface-muted` | `#f0f1ef` | `#2a3441` | An input inside a card, the JSON viewer, a skeleton bar on a card, the disc of the account button, a pressed filter choice. |
| Body text, `--text-body` | `#0b0f19` | `#f3f3f1` | All text that is no link, on every ground. |
| Muted text, `--text-muted` | `#66707f` | `#a1a1aa` | Quiet text on a card only. Also the 1 px edge of an input, of the hollow pill, of the account disc, of a pressed filter choice, and of a floating thing in Dark. |
| The accent, `--text-link` | `#7237ff` | `#a78bfa` | Every link and text button, the edge of an outlined control, the selected outline and the focus outline. |
| The accent as a fill, `--brand-primary` | `#7237ff` | `#7237ff` | The fill of the one filled button of a page, with a white label. |
| Hairline, `--border-hairline` | `#d6d9db` | `#2a3441` | The edge of a card, the line between table rows, the edge of a square tag. Decoration only. |
| Selection tint, `--tone-brand-bg` with the edge `--tone-brand-border` | `#eef2ff` and `#c7d2fe` | 10% and 25% of `rgb(99 102 241)` | The selected row of a table, the row in view in the list panel, the marked search result, the kind a reader points at in the graph picker, and in the picture "Concept headers only" the cards that a selected count stands for. Always on a card. |
| Outline shade, `--button-outline` | 10% of `rgb(0 0 0)` | 10% of `rgb(255 255 255)` | A skeleton bar on the selection tint, such as the count bar of the kind a reader points at in the graph picker. Nothing else. The design system names it for the outline of a button. |
| Success, `--tone-emerald-bg`, `--tone-emerald-text`, `--tone-emerald-border` | `#ecfdf5`, `#047857`, `#a7f3d0` | 10% of `rgb(16 185 129)`, `#6ee7b7`, 25% of the same | The Passes pill, and nothing else. |
| Error, `--tone-red-text`, `--tone-red-bg`, `--tone-red-border` | `#b91c1c`, `#fef2f2`, `#fecaca` | `#fca5a5`, 10% of `rgb(239 68 68)`, 25% of the same | The Fails pill and the failure panel, and nothing else. |
| Warning | none | none | The first version uses no warning color. |
| Pointed-at wash | 10% of the accent | 10% of the accent | The look of a secondary button while a reader points at it. |
| Picture lines, `--text-muted`, and `--text-link` for a selected line | `#66707f`, and `#7237ff` for a selected line | `#a1a1aa`, and `#a78bfa` for a selected line | The lines of a picture only. The design canvas writes these four values as literals, because of a limit of the canvas. |

Rules for color:

- **The accent marks what a reader can press.** Text and outlines of a control take `--text-link`. A link in running text carries an underline. A name in a table is `--text-link` at regular weight, and semibold only in the selected row.
- **One filled button to a page.** It is the design system's Button `primary`, or the link twin of it. Every other mounted Button is `secondary`.
- **What is current takes the body color.** The current tab, the row in view and a pressed filter choice are `--text-body`, because a reader cannot press them again.
- **Selection.** A selected card or picture node has a 2 px outline in `--text-link`. A selected row has the selection tint, semibold text and, in the list panel, the caption "You are here" (X20). No piece draws a bar on its left edge.
- **Muted text has one ground: a card.** On the page ground, on the muted ground, on the selection tint and on the failure panel, small text is `--text-body`, or `--text-link` for a link.
- **A link never sits on the muted ground.** The JSON viewer and an input inside a card hold body text only.
- **No piece writes a hex value.** A line of a picture takes `--text-muted`, and a selected line takes `--text-link`. Only the design canvas writes those two as hex values, because of a limit of the canvas.
- **No gradient, no emoji, no card with a thick left border.**

### Typography

The Explorer uses the design system's two families and six of its type classes. It adds one type size of its own, for the label of a line in a picture.

- **Families.** `--font-sans` for all text. `--font-mono` for a key, a stored label, a relationship type as stored, stored JSON and an address.
- **Weights.** `--font-weight-body` (500) and `--font-weight-semibold` (600). The Explorer uses no bold weight.
- **Letter spacing.** Each type class sets it to 0. `--tracking-normal` stands on the root, so only text with no class takes it: the label of a line in a picture.
- **Case.** Sentence case everywhere.

| Class | Size over line height | Weight | Family |
|---|---|---|---|
| `h2` | 32 over 40 px | 500 | sans |
| `h4` | 20 over 28 px | 500 | sans |
| `body` | 16 over 24 px | 500 | sans |
| `body-small` | 14 over 20 px | 500 | sans |
| `caption` | 12 over 16 px | 500 | sans |
| `mono` | 12 over 18 px | 500 | mono |

Each text role has one class, so no builder picks one.

| Text role | Class | Weight | Color |
|---|---|---|---|
| Page title, the page's one top-level heading | `h2` | 500 | body |
| Title of a card, a table or a panel, a second-level heading | `h4` | 500 | body |
| A count that is a link | `h4` | 500 | accent |
| Head of the list panel, of a pane of the graph picker and of a group in a menu | `body-small` | 600 | body |
| Title of a failure panel and of a nothing-to-show block | `body` | 600 | `--tone-red-text` for a failure, body otherwise |
| Description and other running text | `body` | 500 | body |
| Kind line | `body-small` | 500, with the kind word at 600 | body |
| Lede, reason, notice line | `body-small` | 500 | body |
| Table cell, field value, list row, search result | `body-small` | 500 | body, or accent for a link |
| Field label | `body-small` | 600 | body |
| Tab, trail step, text button | `body-small` | 500, and 600 for the current one | accent, and body for the current one |
| Text typed in an input, label of an input | `body-small` | 500 | body |
| Column heading of a table | `caption` | 600 | body |
| Mark | `caption` | 600 | by mark |
| Caption, tier line, "You are here", role caption of a picture node | `caption` | 500 | body. Muted on a card where the caption is quiet. |
| Key, stored label, relationship type as stored, JSON, address | `mono` | 500 | body |
| Name in a picture node | `body-small` | 500, and 600 when the node is selected | accent. Body when the node is selected. Muted when the filter does not match the node. |
| Label of a line in a picture | no class: the mono family at `--line-label-size` over `--line-label-leading`, 13 over 16 px | 500 | body |

The label of a line in a picture is the one text with a size of its own. Its size and its line height are two of the Explorer's own tokens.

### Spacing

The Explorer uses thirteen steps of the design system's spacing scale: 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48 and 64 px. The tokens are `--space-0-5` to `--space-16`.

| Measure | Value |
|---|---|
| Width of a page (Proposed on 2026-12-30) | the width of the window, with `--page-pad` at each side: 32 px, and 16 px in a window of 860 px or less. Content is 1376 px wide in a 1440 px window and 728 px wide in a 760 px window. The Set up page keeps `--container-app` (1280 px). |
| Left column (Proposed on 2026-12-30) | `--side-w`, then a gap of `--side-gap`. Kilim: 332 px and 36 px. Linen: 300 px and 64 px. In a window of 1300 px or less it stands above the content. A docked panel changes nothing in this: only the content narrows. |
| Width of reading text and of a field list | `--container-prose` (768 px) |
| Width of a table and of a picture | the full width of the content |
| Padding of the page | `--page-pad` at the sides (Proposed on 2026-12-30), `--space-6` above and below |
| Gap between the blocks of a page | `--space-4` |
| Padding of a mounted card | `--space-6` |
| Height of every control | `--control-h`, 44 px, at least. It is a token of the Explorer's own, because the design system has none for it. |
| Gap between controls in a row of controls | `--space-2` (8 px) |
| Padding of a table cell that holds text | `--space-3` above and below, `--space-4` at the sides |
| Padding of a table cell that holds a control | `--space-0-5` above and below, `--space-2` at the sides |
| Height of a table row | `--row-h`, 48 px, plus its 1 px line |
| Rows to a page of a table | 25 |
| Numbers in a table | right-aligned, in tabular figures |

Radius uses six tokens of the design system.

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 3 px | square tag |
| `--radius-md` | 6 px | input, skeleton bar, JSON viewer, disclosure button |
| `--radius-lg` | 9 px | outlined control, tab, filter choice, failure panel, link twin of the Button |
| `--radius-xl` | 12 px | node card of a picture |
| `--radius-2xl` | 16 px | card, floating card |
| `--radius-full` | 9999 px | mark pill, disc of the account button |

### Elevation

The Explorer has three layers.

1. **The page ground** is `--surface-page`.
2. **A card** is `--surface-card` with a 1 px `--border-hairline` edge, the radius `--radius-2xl` and the shadow `--shadow-sm`. These are the values of the design system's Card.
3. **A floating thing** is a card with the shadow `--shadow-lg`. In Dark the shadow does not show, so a floating thing takes a 1 px `--text-muted` edge in place of the hairline.

A floating thing is never the design system's Dialog, which lays a black scrim over the whole page. Floating things stack in a fixed order, and one is open at a time. Each stacking order is a token of the Explorer's own.

| Layer | Stacking order |
|---|---|
| a hint | 60 |
| the account menu | 50 |
| the top bar | 40 |
| the graph picker, the search panel, the terms panel, the open menu of the switch | 30 |
| the list panel and the preview panel, where they float in a narrow window | 10 |
| the page | none |

### Appearance: Light, Dark and System

A reader chooses "System", "Light" or "Dark" under "Appearance" in the account menu. "System" follows the device and has no look of its own. So the Explorer has two looks, and every piece exists in both.

Dark holds the same pieces in the same places. Four things change.

1. The root of the page takes the design system's Dark values.
2. The lines of a picture take the two Dark literals.
3. The edge of a floating thing is 1 px `--text-muted` in place of the hairline.
4. Each of the four parts takes the appearance from the page that mounts it. The top bar then shows the white wordmark in place of the black one.

The design system's seven role names follow Dark only when the Dark class sits on the root element of the document. The section "Design tokens" says how a hand-built piece writes a color so that it follows Dark anywhere.

Twelve screens draw Dark. Among them: [R3-DarkConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkConcepts) for a table, [R3-DarkRover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkRover) for a word, [R3-DarkPhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPhysicsPicture) for a picture, [R3-DarkPickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPickerOpen) for a floating thing and [R3-DarkFailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkFailurePart) for a failure. The sheet [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) shows the three marks in Light and in Dark side by side.

### Contrast

The product team worked out every figure below by script on 8 Dec 2026, from the design system's own values. The script resolved each token for Light and for Dark, laid each see-through tint over the ground under it and took the contrast ratio of the pair. Rows 73 to 75 came on 21 Dec 2026, worked out the same way, for skeleton bars that stand on a ground other than a card.

Three limits apply.

- **4.5** for text under 24 px.
- **3** for the edge of an input, the shape in a mark, an outline and a line of a picture.
- **No limit** for decoration: hairlines, card edges, tints and skeleton bars. Nothing depends on decoration alone.

In the tables, "passes" means that the pair meets its limit in Light and in Dark. "Not used" means that the Explorer bars the pair. "Rejected" names a choice that the product team weighed and turned down. "Decoration" carries no limit.

**Text**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 1 | Body text on the page ground | 4.5 | 17.29 | 17.29 | passes |
| 2 | Body text on a card | 4.5 | 19.19 | 15.45 | passes |
| 3 | Body text on the muted ground: an input in a card, the JSON viewer | 4.5 | 16.89 | 11.36 | passes |
| 4 | Body text on the selection tint | 4.5 | 17.16 | 13.94 | passes |
| 5 | Body text on the failure panel, in a card | 4.5 | 17.54 | 14.14 | passes |
| 6 | Body text on the failure panel, on the page ground | 4.5 | 17.54 | 15.98 | passes |
| 7 | Muted text on a card, its one ground | 4.5 | 5.00 | 6.69 | passes |
| 8 | Muted text on the page ground | 4.5 | 4.50 | 7.49 | not used |
| 9 | Muted text on the muted ground | 4.5 | 4.40 | 4.92 | not used |
| 10 | Muted text on the selection tint | 4.5 | 4.47 | 6.04 | not used |
| 11 | Muted text on the failure panel | 4.5 | 4.57 | 6.13 | not used |
| 12 | A link on the page ground | 4.5 | 5.11 | 7.05 | passes |
| 13 | A link on a card | 4.5 | 5.67 | 6.30 | passes |
| 14 | A link on the muted ground | 4.5 | 4.99 | 4.63 | not used |
| 15 | A link on the selection tint | 4.5 | 5.07 | 5.68 | passes |
| 16 | A link on the failure panel, in a card: "Try again" | 4.5 | 5.18 | 5.77 | passes |
| 17 | A link on the failure panel, on the page ground | 4.5 | 5.18 | 6.52 | passes |

**The three marks**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 18 | Passes: its text on its tint, on a card | 4.5 | 5.21 | 9.67 | passes |
| 19 | Passes: the same, on the page ground | 4.5 | 5.21 | 11.09 | passes |
| 20 | Passes: the same, in a selected row | 4.5 | 5.21 | 8.69 | passes |
| 21 | Fails: its text and its diamond, in the card color, on its red fill | 4.5 | 6.47 | 9.04 | passes |
| 22 | Could not be checked: its text and its ring, on a card | 4.5 | 19.19 | 15.45 | passes |
| 23 | Could not be checked: the same, on the page ground | 4.5 | 17.29 | 17.29 | passes |
| 24 | Could not be checked: the same, in a selected row | 4.5 | 17.16 | 13.94 | passes |
| 25 | Could not be checked: its 1 px edge against a card | 3 | 5.00 | 6.69 | passes |
| 26 | Could not be checked: its edge against the page ground | 3 | 4.50 | 7.49 | passes |
| 27 | Could not be checked: its edge against the selection tint | 3 | 4.47 | 6.04 | passes |
| 28 | Fails: its fill against a card | 3 | 6.47 | 9.04 | passes |
| 29 | Fails: its fill against the page ground | 3 | 5.83 | 10.11 | passes |
| 30 | Fails: its fill against the selection tint | 3 | 5.79 | 8.15 | passes |

**The failure panel**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 31 | Its title in `--tone-red-text` on the panel, in a card | 4.5 | 5.91 | 8.27 | passes |
| 32 | Its title, with the panel on the page ground | 4.5 | 5.91 | 9.34 | passes |
| 33 | Its edge, `--tone-red-border`, laid over a card alone | none | 1.45 | 1.32 | decoration |
| 34 | Its edge laid over the page ground alone | none | 1.30 | 1.31 | decoration |
| 35 | Its fill against a card | none | 1.09 | 1.09 | decoration |
| 36 | `--tone-red-icon` as the edge, against a card | none | 4.83 | 6.20 | rejected |

**Inputs and buttons**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 37 | Edge of an input, `--text-muted`, against the input's own card ground | 3 | 5.00 | 6.69 | passes |
| 38 | Edge of an input against the page ground round it | 3 | 4.50 | 7.49 | passes |
| 39 | Edge of an input against the input's own muted ground | 3 | 4.40 | 4.92 | passes |
| 40 | The hairline as the edge of an input, on a card | 3 | 1.41 | 1.36 | rejected |
| 41 | The hairline as the edge of an input, on the muted ground | 3 | 1.25 | 1.00 | rejected |
| 42 | Filled button: its white label on its fill | 4.5 | 5.67 | 5.67 | passes |
| 43 | Filled button: its fill against a card | none | 5.67 | 3.03 | decoration |
| 44 | Filled button: its fill against the page ground | none | 5.11 | 3.39 | decoration |
| 45 | Secondary button: its 2 px edge against a card | 3 | 5.67 | 6.30 | passes |
| 46 | Secondary button: its edge against the page ground | 3 | 5.11 | 7.05 | passes |
| 47 | Secondary button: its edge against the failure panel | 3 | 5.18 | 5.77 | passes |

**Outlines and edges**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 48 | Focus outline and selected outline, `--text-link`, against a card | 3 | 5.67 | 6.30 | passes |
| 49 | The same against the page ground | 3 | 5.11 | 7.05 | passes |
| 50 | The same against the muted ground | 3 | 4.99 | 4.63 | passes |
| 51 | The same against the selection tint | 3 | 5.07 | 5.68 | passes |
| 52 | The design system's cyan focus ring against a card | 3 | 1.45 | 3.69 | a gap: under the limit in Light |
| 53 | The design system's cyan focus ring against the page ground | 3 | 1.38 | 3.81 | a gap: under the limit in Light |
| 54 | The design system's `--primary` as an outline, on a card | 3 | 5.60 | 3.06 | rejected |
| 55 | The design system's `--primary` as an outline, on the muted ground | 3 | 4.93 | 2.25 | rejected |
| 56 | Disc of the account button: its 1 px edge against the top bar | 3 | 5.00 | 6.69 | passes |
| 57 | Disc of the account button: its edge against its own muted fill | 3 | 4.40 | 4.92 | passes |
| 58 | The 1 px `--text-muted` edge of a floating thing, against a card. The Explorer draws it in Dark only. | none | 5.00 | 6.69 | decoration |
| 59 | The same edge against the page ground | none | 4.50 | 7.49 | decoration |

**Decoration**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 60 | A skeleton bar, `--surface-muted`, against a card | none | 1.14 | 1.36 | decoration |
| 61 | The hairline against a card | none | 1.41 | 1.36 | decoration |
| 62 | The hairline against the page ground | none | 1.27 | 1.52 | decoration |
| 63 | The hairline against the muted ground | none | 1.25 | 1.00 | decoration |
| 64 | The edge of the selection tint against a card | none | 1.49 | 1.33 | decoration |
| 65 | The selection tint against a card | none | 1.12 | 1.11 | decoration |
| 73 | A skeleton bar inside a pressed choice, `--surface-card`, against the choice's muted ground | none | 1.14 | 1.36 | decoration |
| 74 | A skeleton bar on the selection tint, `--button-outline`, against the tint on a card | none | 1.25 | 1.36 | decoration |
| 75 | A skeleton bar in `--surface-muted` against the selection tint on a card | none | 1.02 | 1.23 | rejected |

**Pictures**

| # | Pair | Limit | Light | Dark | Standing |
|---|---|---|---|---|---|
| 66 | A line of a picture against a card | 3 | 5.01 | 6.69 | passes |
| 67 | A line of a picture against the page ground | 3 | 4.52 | 7.49 | passes |
| 68 | A selected line against a card | 3 | 5.67 | 6.30 | passes |
| 69 | A selected line against the page ground | 3 | 5.11 | 7.05 | passes |
| 70 | A mark of Fit all that the filter does not match: its 1 px outline against a card | 3 | 5.00 | 6.69 | passes |
| 71 | A mark of Fit all that the filter matches: its fill against a card | 3 | 5.67 | 6.30 | passes |
| 72 | The selected mark of Fit all: its outline against a card | 3 | 19.19 | 15.45 | passes |

Decisions that follow from the figures:

1. **Every pair that the Explorer uses and that carries a limit passes it by more than 0.1, in Light and in Dark.** The script fails a pair that is under its limit or within 0.1 of it.
2. **Muted text has one ground, a card** (row 7). The figures that decide this are the Light ones. On the page ground muted text measures 4.50, which leaves no margin. On the muted ground it measures 4.40 and on the selection tint 4.47, both under the limit. On the failure panel it measures 4.57, which is within 0.1 of the limit, and the script counts a pair that close as unproven. So the Explorer bars muted text on those four grounds (rows 8 to 11).
3. **A link does not sit on the muted ground** (row 14). It passes there, but the Dark figure is 0.13 over the limit and no piece needs it.
4. **The three marks pass on a card, on the page ground and in a selected row** (rows 18 to 30). Their fills differ in lightness. In Light the relative luminance is 0.947 for the Passes fill, 0.112 for the Fails fill and 1.000 for the card under the hollow pill. In Dark it is 0.021, 0.503 and 0.011. The Fails fill stands 6.14:1 from the Passes fill in Light and 7.76:1 in Dark. Passes and Could not be checked differ by fill, edge, shape and word.
5. **The edge of an input is `--text-muted`.** It passes 3:1 against the input's own ground and against the ground round it (rows 37 to 39). The hairline does not (rows 40 and 41).
6. **The failure panel carries its state in its title and its words.** The title and the sentences pass (rows 5, 6, 31 and 32), and "Try again" passes as a secondary button (rows 16 and 47). The panel's edge is decoration. Laid over the panel's own fill, it measures 1.45:1 against a card in Light and 1.48:1 in Dark. Against the page ground it measures 1.30:1 and 1.48:1. The token `--tone-red-icon` would give an edge of 4.83:1 and 6.20:1 (row 36). The screens keep `--tone-red-border`, and this guide lists the faint edge as a gap.
7. **A skeleton bar is decoration** (rows 60, 73 and 74). The caption in `--text-body` carries the state of a part that loads. A bar still takes a color that differs from the ground under it, or it does not show at all: `--surface-muted` on a card, `--surface-card` on the muted ground of a pressed choice, and `--button-outline` on the selection tint. On the tint `--surface-muted` measures 1.02 in Light, and the bar cannot be seen (row 75).
8. **The label carries the filled button.** In Dark its fill stands 3.03:1 from a card (row 43), and its white label passes at 5.67:1 (row 42).
9. **The focus outline is the accent.** The design system's cyan ring fails 3:1 on every Light ground (rows 52 and 53). The 2 px outline in `--text-link` passes on every ground (rows 48 to 51).
10. **A picture always sits on a card.** Its lines pass 3:1 there in Light and in Dark (rows 66 and 68).

### The visual decisions, by handle

The later sections cite a visual decision by its handle. Each row gives the decision in one line and the place in this guide that holds the detail.

| Handle | The decision | Detail |
|---|---|---|
| V1 | The screens of the third round stand on one page of the canvas, named "Round 3 · first version, all screens". | the opening of this guide |
| V2 | Proposed on 2026-12-30: a page is as wide as the window. Tables and pictures take the full content width. Reading text and field lists take `--container-prose`. | Spacing |
| V3 | A page opens with a kind line, the name as the page title, and one sentence. It has no kicker. | Title block |
| V4 | One accent for every control. One filled button to a page. What is current takes the body color. | Color palette |
| V5 | No icon kit. Words name actions. A builder draws five shapes by hand. | Design principles, and The three marks |
| V6 | The three marks are pills that differ in fill, shape and word. | The three marks |
| V7 | Only the three marks are pills. Other facts are text. Only a fail is red. | Design principles |
| V8 | A stored label is a square tag in mono. | Square tag |
| V9 | Tokens only, in Light and in Dark. Muted text sits on a card only. | Color palette, and Design tokens |
| V10 | Three layers: the page ground, a card, a floating thing. | Elevation |
| V11 | The spacing scale, the 44 px control, the 48 px table row, 25 rows to a page. | Spacing |
| V12 | The design system's type classes only, in sentence case. | Typography |
| V13 | An input is hand-built: a visible label, 44 px high, a ground that differs from the ground round it, a 1 px `--text-muted` edge, no placeholder. | Input with its label |
| V14 | Reading shows a skeleton under a caption. Where the reading state is one value or one line, words stand in its place: a mark that has not arrived is the word "Checking…". | Skeleton with its caption |
| V15 | A failure is a panel inside the part that failed, with a title, two sentences and "Try again". | Failure panel |
| V16 | Nothing to show is a title and one sentence that says what the Explorer lists there, with a control where one leads somewhere useful. | Nothing to show |
| V17 | A picture is node cards joined by straight lines. Solid is a relationship that the graph holds. Dashed is a join. | Pictures |
| V18 | Every control is 44 px high. Focus is a 2 px outline in the accent, 2 px off the control. | Design principles, and Text button and text link |
| V19 | Tabs are links. "Advanced" is the last link of the row. | Tabs |
| V20 | No motion. | Design principles |
| V21 | A floating thing is a hand-built card. One is open at a time, in a fixed stacking order. | Elevation |
| V22 | A control that opens another page is a link. A control that changes the page in place is a button. | Design principles |
| V23 | The top bar holds the design system's Wordmark, the account button and the reader's role as text. On the canvas the account button is a plain disc. | Top bar |
| V24 | A term with a hint is a button with a dotted underline. A column heading holds the term button, then the sort button. Proposed on 2026-12-30: a heading that sorts is one button. | Term button and hint, and Table card |
| V25 | Each line of a picture that a reader can select carries one clear control, 44 px high. | Line target |

## Design tokens

The tokens below are CSS custom properties. The first block holds the tokens of the Brainstorm design system that the Explorer uses, and this guide takes each value from the design system's two stylesheets. The second block holds the tokens that the Explorer adds for sizes that the design system does not name. Each of those is a gap in the design system. A piece takes every color and size from a token. The few values that no token can name follow the second block.

The first block lists every token of the design system that the Explorer uses. `:root` holds the Light value. `.dark` holds the Dark value of each token that changes. A token with no line under `.dark` keeps its `:root` value in Dark.

```css
:root {
  /* color: channels. Each holds three numbers. Wrap it: hsl(var(--card)), rgb(var(--brand-link)). */
  --background: 80 8% 95%;           /* page ground */
  --card: 0 0% 100%;                 /* card ground: cards, the top bar, floating things, a bar in a pressed choice */
  --muted: 80 6% 94%;                /* muted ground: an input in a card, the JSON viewer, a skeleton bar on a card */
  --foreground: 223 41% 7%;          /* body text, on every ground */
  --muted-foreground: 216 11% 45%;   /* quiet text on a card; the 1 px edge of an input and of the hollow pill */
  --brand-link: 114 55 255;          /* the accent: links, text buttons, outlined controls, focus */
  --border: 204 7% 85%;              /* hairline: the edge of a card, the line between table rows */
  --brand-primary: 114 55 255;       /* fill of the one filled button of a page */
  --primary-foreground: 0 0% 100%;   /* the white label on that fill */

  /* color: role names. The mounted Button and Card read these. This guide names a role by them. */
  --surface-page: hsl(var(--background));
  --surface-card: hsl(var(--card));
  --surface-muted: hsl(var(--muted));
  --text-body: hsl(var(--foreground));
  --text-muted: hsl(var(--muted-foreground));
  --text-link: rgb(var(--brand-link));
  --border-hairline: hsl(var(--border));

  /* color: the selection tint */
  --tone-brand-bg: #eef2ff;          /* ground of a selected row */
  --tone-brand-border: #c7d2fe;      /* the 1 px edge of that tint */

  /* color: the outline shade. A skeleton bar on the selection tint only. */
  --button-outline: rgb(0 0 0 / 0.10);

  /* color: success. The Passes pill only. */
  --tone-emerald-bg: #ecfdf5;        /* ground of the pill */
  --tone-emerald-text: #047857;      /* its word and its circle */
  --tone-emerald-border: #a7f3d0;    /* its 1 px edge */

  /* color: error. The Fails pill and the failure panel only. */
  --tone-red-text: #b91c1c;          /* fill of the Fails pill; title of a failure panel */
  --tone-red-bg: #fef2f2;            /* ground of a failure panel */
  --tone-red-border: #fecaca;        /* the 1 px edge of a failure panel */

  /* spacing */
  --space-0-5: 0.125rem;             /* 2 px: above and below a control in a table cell */
  --space-1: 0.25rem;                /* 4 px: between a label and its input; between tags */
  --space-1-5: 0.375rem;             /* 6 px: a step of the scale; no piece fixes a use for it */
  --space-2: 0.5rem;                 /* 8 px: between controls in a row; the sides of a text button */
  --space-2-5: 0.625rem;             /* 10 px: a step of the scale; no piece fixes a use for it */
  --space-3: 0.75rem;                /* 12 px: above and below the text of a table cell */
  --space-4: 1rem;                   /* 16 px: between the blocks of a page; the sides of a table cell */
  --space-5: 1.25rem;                /* 20 px: a step of the scale; no piece fixes a use for it */
  --space-6: 1.5rem;                 /* 24 px: padding of the page and of a mounted card */
  --space-8: 2rem;                   /* 32 px: padding of a specimen sheet on the canvas */
  --space-10: 2.5rem;                /* 40 px: padding round a picture in a narrow window */
  --space-12: 3rem;                  /* 48 px: the inset of the first column heading over the names */
  --space-16: 4rem;                  /* 64 px: width of the words "Before" and "After" on the trail screen */

  /* widths */
  --container-app: 80rem;            /* 1280 px: the page */
  --container-prose: 48rem;          /* 768 px: reading text and field lists */

  /* radius */
  --radius-sm: 0.1875rem;            /* 3 px: square tag */
  --radius-md: 0.375rem;             /* 6 px: input, skeleton bar, JSON viewer, disclosure button */
  --radius-lg: 0.5625rem;            /* 9 px: outlined control, tab, filter choice, failure panel */
  --radius-xl: 0.75rem;              /* 12 px: node card of a picture */
  --radius-2xl: 1rem;                /* 16 px: card, floating card */
  --radius-full: 9999px;             /* mark pill, disc of the account button */

  /* shadow */
  --shadow-sm: 0 1px 3px 0 rgb(0 0 0 / 0.08), 0 1px 2px -1px rgb(0 0 0 / 0.08);          /* card */
  --shadow-lg: 0 20px 25px -5px rgb(0 0 0 / 0.08), 0 8px 10px -6px rgb(0 0 0 / 0.08);    /* floating thing */
  --shadow-primary-lg: 0 10px 15px -3px rgb(var(--brand-primary) / 0.25);                /* link twin of the filled button only */

  /* type. Sizes come from the classes h2, h4, body, body-small, caption and mono. */
  --font-sans: "Figtree", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;     /* all text */
  --font-mono: "IBM Plex Mono", "SF Mono", "Fira Code", monospace;                       /* keys, stored labels, JSON */
  --font-weight-body: 500;           /* regular text */
  --font-weight-semibold: 600;       /* labels, marks, what is current */
  --tracking-normal: -0.011em;       /* letter spacing, set on a root */
}

.dark {
  /* color: channels */
  --background: 223 41% 7%;          /* page ground */
  --card: 219 33% 12%;               /* card ground */
  --muted: 214 22% 21%;              /* muted ground */
  --foreground: 80 8% 95%;           /* body text */
  --muted-foreground: 240 5% 64.9%;  /* quiet text on a card; edges; the edge of a floating thing */
  --brand-link: 167 139 250;         /* the accent */
  --border: 214 22% 21%;             /* hairline */
  --primary-foreground: 0 0% 100%;   /* the white label on the filled button */

  /* color: the selection tint */
  --tone-brand-bg: rgb(99 102 241 / 0.10);
  --tone-brand-border: rgb(99 102 241 / 0.25);

  /* color: the outline shade */
  --button-outline: rgb(255 255 255 / 0.10);

  /* color: success */
  --tone-emerald-bg: rgb(16 185 129 / 0.10);
  --tone-emerald-text: #6ee7b7;
  --tone-emerald-border: rgb(16 185 129 / 0.25);

  /* color: error */
  --tone-red-text: #fca5a5;
  --tone-red-bg: rgb(239 68 68 / 0.10);
  --tone-red-border: rgb(239 68 68 / 0.25);

  /* shadow */
  --shadow-sm: 0 1px 3px 0 rgb(0 0 0 / 0.4), 0 1px 2px -1px rgb(0 0 0 / 0.4);            /* card */
  --shadow-lg: 0 20px 25px -5px rgb(0 0 0 / 0.4), 0 8px 10px -6px rgb(0 0 0 / 0.4);      /* floating thing */
}
```

### The Explorer's own tokens

The design system names no token for the sizes below, so the Explorer adds its own. Each is a gap in the design system, and row 20 of the table under "Gaps in the design system" covers them. A token of this block holds the same value in Light and in Dark. The screens of the canvas write these sizes as px values, and the product writes the tokens. If the design system adds a token for one of these sizes, a builder takes the design system's token in its place.

```css
:root {
  /* controls, rows and marks */
  --control-h: 44px;             /* the height of every control, at least */
  --row-h: 48px;                 /* a body row of a table, before its 1 px line */
  --top-bar-h: 64px;             /* the top bar, with its 1 px line */
  --mark-h: 24px;                /* a mark pill */
  --tag-h: 20px;                 /* a square tag */

  /* lines */
  --line-1: 1px;                 /* an edge, a hairline, the line between rows */
  --line-2: 2px;                 /* a line of a picture, an outline, the offset of an outline, the edge of a secondary button */
  --line-3: 3px;                 /* a selected line of a picture */

  /* hand-drawn shapes */
  --shape-sm: 10px;              /* the disclosure triangle, the shape in a mark */
  --shape-md: 16px;              /* the graph mark */

  /* skeleton bars */
  --skeleton-h: 16px;            /* a bar for a line of body or body-small */
  --skeleton-h-sm: 12px;         /* a bar for a line of caption, or for a count */

  /* widths */
  --panel-list-w: 256px;         /* the list panel */
  --panel-w: 320px;              /* the preview panel, the account menu, a hint */
  --panel-wide-w: 560px;         /* the graph picker, the search panel */
  --terms-w: 720px;              /* the terms panel */
  --input-w: 240px;              /* an input beside its label, such as the search box */
  --input-wide-w: 280px;         /* a wider input */
  --menu-min-w: 280px;           /* the open menu of the switch, at least */

  /* flexible bases */
  --basis-work: 560px;           /* the work column */
  --basis-trail: 320px;          /* the trail */
  --basis-pane: 240px;           /* a pane of the graph picker */
  --basis-place: 360px;          /* a card of a stored place */

  /* heights */
  --picture-max-h: 640px;        /* the scroll box of the whole graph's picture at reading size */

  /* the label of a line in a picture */
  --line-label-size: 13px;
  --line-label-leading: 16px;

  /* stacking order */
  --z-panel: 10;                 /* the list panel and the preview panel, where they float */
  --z-float: 30;                 /* the graph picker, the search panel, the terms panel, the open menu of the switch */
  --z-top-bar: 40;               /* the top bar */
  --z-menu: 50;                  /* the account menu */
  --z-hint: 60;                  /* a hint */
}
```

A builder writes a size that joins two tokens with `calc()`. The top of a floating thing under its control is `calc(var(--control-h) + var(--space-2))` below the top of the control.

### How a builder writes a color

- **A channel token holds three numbers.** Written bare, as in `color: var(--card)`, it draws nothing. A builder wraps it: `hsl(var(--card))`, `rgb(var(--brand-link))`.
- **A hand-built piece writes the channel form.** The channels follow Dark wherever the `.dark` class sits. The seven role names follow Dark only when the class sits on the root element of the document. So a hand-built piece writes `hsl(var(--background))`, `hsl(var(--card))`, `hsl(var(--muted))`, `hsl(var(--foreground))`, `hsl(var(--muted-foreground))`, `rgb(var(--brand-link))` and `hsl(var(--border))`.
- **The tone tokens and the outline shade are ready to use.** A builder writes `var(--tone-red-text)` or `var(--button-outline)` as it stands.
- **The pointed-at wash** is `rgb(var(--brand-link) / 0.10)`.
- **The design system's `--primary`** stays in reserve for a hand-built fill. No piece of the first version uses it.

### One name, two values

The design system defines some names twice. Its first stylesheet and its token notes give `--space-4`, `--space-8`, `--space-12` and `--space-16` as 4, 8, 12 and 16 px. Its second stylesheet gives the same names as 16, 32, 48 and 64 px. The second stylesheet loads after the first, so its values hold on a page. The same is true of `--radius-sm`, `--radius-md` and `--radius-lg`. In the first stylesheet `--text-body` is a font shorthand. In the second it is a color. A builder takes the value of each token of the design system from the first block under "Design tokens".

### Values that no token names

The design guardrail bars a hardcoded color or size in a component. A builder writes the values below as they stand, because no token can name them. Each is a position, a share or a size that belongs to one element, or a limit of the design canvas. The owner confirmed these exceptions on 2026-12-11 (call 78).

| Value | Where a builder writes it | Why no token serves |
|---|---|---|
| Whole px for a position and a size | Inside a picture: each node card, line, label, button and target, and each mark of Fit all | A picture places each element at a point that the layout works out. |
| `%` for a width | A table, and the cells of its first row | A column's width is its share of the table. |
| The minimum width of a wide table, in px | A table that must show every column | Each table has its own, set by its columns. |
| The width of a skeleton bar, in px | Each bar | A bar is as wide as the text it stands for. |
| `100vh` | The minimum height of the root of a page | The root is as high as the window or higher. |
| `#66707f`, `#7237ff`, `#a1a1aa`, `#a78bfa` | The lines of a picture, on the design canvas only | On the canvas the head of a line takes its color from an attribute, and an attribute cannot read a token. The four values equal `--text-muted` and `--text-link` in Light and in Dark. In the product a line takes those two tokens, and engineering decides how the head of a line reads them. |

Padding, gap, margin, radius, font size and line height take a token or 0.

### What the Explorer does not use

| Not used | Why |
|---|---|
| A channel token written bare: `--background`, `--foreground`, `--card`, `--border`, `--muted`, `--muted-foreground`, `--primary`, `--primary-foreground` and every `--brand-*` | Each holds three numbers and draws nothing until a builder wraps it. |
| `--slate-*`, `--color-*` and every color of the first stylesheet, such as `--neutral-*`, `--aurora-*`, `--ink`, `--bg` and `--link` | Fixed values that do not follow Dark. |
| `--trust-*`, the TierTile and the VerificationCoin | The brief keeps the rendering tiers apart from the design system's verification tiers. |
| `--status-*`, `--chart-*`, every `--tone-*-dot`, `--tone-accent-icon`, `--shadow-hero`, `--shadow-cta` | No Dark value. |
| Every tone other than brand, emerald and red, and every `--tone-*-icon` | No piece needs one. A new color needs a new visual decision. |
| `--tone-slate-text` | It measures 3.91:1 on its own tint in Light. |
| `hsl(var(--destructive))` as a text color | It measures 3.8:1 on a Light card and 1.7:1 on a Dark card. |
| `rgb(var(--brand-accent))`, `--focus-ring-brand`, `--shadow-accent-glow` | The design system's cyan is a second accent. Its focus ring measures 1.45:1 on a Light card. |
| Any gradient | The page ground is flat. |
| `--space-24`, `--space-32`, `--space-48`, `--space-64`, `--radius-pill` | Names of the first stylesheet only. The scale of the second stylesheet covers them. |
| A font shorthand token, and a font size token | Text takes a type class. |
| The `data-theme` switch | It belongs to the first stylesheet, and it breaks a color inside the mounted pieces. |
| An opacity under 1 on a box that holds text | It takes the text under 4.5:1. |

## Component patterns

Each entry below is one piece of a screen. An entry has five lines.

- **Source** says whether a builder mounts the piece from the Brainstorm design system or makes it by hand from the design system's tokens.
- **Screen** links one screen that shows the piece.
- **Visual** gives the look: the tokens, the sizes and where the piece sits.
- **Behavior** says what the piece does, and names the behavior that governs it.
- **Empty / loading / error** gives the exact state the piece shows, with the id of each string.

Sizes are CSS px. Three looks repeat, so the entries name them.

- **A text control** is 44 px high with `--space-2` at each side, no ground and no edge, in `body-small` and `--text-link`.
- **A card** is `--surface-card` with a 1 px `--border-hairline` edge, the radius `--radius-2xl` and the shadow `--shadow-sm`.
- **A floating card** is a card with the shadow `--shadow-lg`. In Dark it takes a 1 px `--text-muted` edge in place of the hairline.

Three rules hold for every state of every piece.

- While the Explorer reads a part, a caption in `--text-body` says what it is reading, and the bars stand under it. One bar may stand alone where it holds the place of one late value in a part that already shows: a count in a cell, a count in a choice or in the graph picker, the record of a relationship. Where the reading state is one value or one line, words stand in its place and no bar shows.
- A failure sits inside the part that failed, says what happened and offers "Try again". The rest of the page stays readable.
- A mark that has not arrived is plain text. It is never a pill, and it never reads "Could not be checked".

Dark draws the same states with the same words.

Some entries rest on a call that the product team made, which the owner reviewed on 2026-12-11 (PRD D57). The table under "Design principles" lists the calls about looks and pieces, and an entry names its own call where that call shapes the piece. The later section "The product team's calls" holds every call of the guide, the calls about behavior included.

A screen on the canvas is a still. It cannot show these things, so this guide gives each in words:

- the focus outline and the pointed-at wash. The sheet [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States) draws each once, as a still;
- a heading row that stays in view while its table scrolls;
- a hint open over a table;
- the word "Copied" that shows for two seconds;
- what a key does, such as Esc and Tab;
- zoom and drag in a picture, and the rows of the whole graph's picture below the first two.

### Page furniture

#### Page frame

- **Source:** hand-built from tokens. It mounts the top bar and, when they are open, the list panel and the preview panel.
- **Screen:** [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts)
- **Visual:** The root paints `--surface-page` and is as high as the window or higher. The top bar comes first, 64 px high, and stays at the top of the window while the page scrolls. Proposed on 2026-12-30: the context row is the bar's second row, on the bar's own ground, and it scrolls away with the page. Under it the main area is as wide as the window, with `--page-pad` at each side and `--space-4` between its blocks. The main area holds the page line on a page with no left column, then the notice line when one applies, then one row of up to three columns. The list panel stands at the left, 256 px wide. The preview panel stands at the right, 320 px wide. The work column stands between them on a flexible basis of 560 px and takes the width that the panels leave. The work column holds the title block, the tabs and the content blocks. On the six pages of a graph and on the search results it holds the left column and the content beside it (see Left column).
- **Behavior:** B1 gives the frame, and every page shares it. A page mounts each part once and no more. B14 rules the two panels. In a window of 760 px the two panels float over the page, and the work column keeps its full width (B23).
- **Empty / loading / error:** While the Explorer reads who the reader is, the main area holds one caption line, "Checking who is signed in…" (X21), and no bars. The top bar then shows no role line. If that read fails, the failure panel stands alone in the main area with X212 and "Try again". While the Explorer reads a whole page, the top bar and the context row stay. The main area holds the caption (X85), one bar of 320 by 16 px for the title on the page ground, and a mounted card with three bars. When the Explorer cannot read the graph, the failure panel takes the place of the title block and the content (X30 to X33, or X34), and the context row stays. When the address names nothing, the nothing-to-show block stands in a mounted card with links for where to go (X49 to X51). A refusal puts the refusal block alone in the main area, with no context row. A reader who is signed out during a visit gets the look of the refusal for a reader who is signed out: the line X29 and the filled button "Sign in" (X28) stand alone in the main area, the top bar shows no role line, and the context row goes. After sign-in the same address opens. No screen draws this state.

#### Context row

Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0007](../../engineering-team/decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md). Until the owners decide, it is a proposal.

- **Source:** hand-built from tokens.
- **Screen:** none of the third round. [R3-Physics](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Physics) draws the row that this one would replace.
- **Visual:** The second row of the bar, on every page that has a graph to show. Left to right:
  1. The tabs of the graph (X172): "Concepts", "Nodes", "Picture" and "Health Audit". The whole graph has "Findings" and "Wefts" after them on newer firmware. In Kilim the current tab is a slanted block on the page's ground that meets the page. In Linen it is a white sheet.
  2. The graph picker button. Its words are "Whole graph" (X8), or "Tapestry: {tapestry}" (X9), and it is 320 px wide at most.
  3. Inside a tapestry only, the link "Whole graph" (X8).
  4. The search box: an input with its visible label beside it, X10 or X11.

  The row is one line when its parts fit beside each other. When they don't, the tabs take a line of their own, and the picker and the search box take the next together. The search input is never narrower than 240 px, and its label stays on one line unless the name of the graph is long. A long name wraps, and the row grows with it.
- **Behavior:** The tabs stay where they are while a page reads or fails, and none is current on the page of a concept, a word, a relationship or a node. The picker button opens the graph picker under it (B3). B15 rules search. When a link leaves a tapestry, the picker button changes to "Whole graph" (B28).
- **Empty / loading / error:** The row has no failed state and no empty state of its own. It is absent on Set up, on a refusal, for a reader who is signed out, and while the Explorer reads who the reader is or fails to.

#### Page line

Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0007](../../engineering-team/decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md).

- **Source:** hand-built from tokens.
- **Screen:** none. [R3-TrailRules](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TrailRules) draws the trail.
- **Visual:** The trail, then "Copy link" (X13). On a page with a left column they stand one under the other at the top of that column, and the trail wraps. On any other page they stand in one line above the content, with the list toggle after them: "Show list" or "Hide list" (X16).

  Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md): a concept and a word have the left column too, and there "Show list" follows "Copy link" under the trail.

  The trail is a navigation landmark with the accessible name "Where you are" (X12). Each step but the last is a link. The last step is plain text in `--text-body` at semibold weight, and it tells assistive technology that it is the current page. The separator is the character "›", which assistive technology skips. The trail cuts a name of more than 32 characters in the middle and keeps whole words: at most 14 characters from its start, then " … ", then at most 16 characters from its end. A cut link carries the whole name as its accessible name. The last step is a plain span, and the page's main heading holds its whole name. The owner confirmed the middle cut on 2026-12-11 (call 91).
- **Behavior:** The toggle shows only when the route holds a table step (B14). B13 rules the trail. A trail of more than six steps shows its first two and its last three, with the button "… {n} more" (X17) between them. The button is a text control. Pressing it shows the hidden steps in its place, and the trail stays whole until another page opens. No screen draws the trail after that press.
- **Empty / loading / error:** A trail step whose name has not arrived shows its key cut to 8 characters, in `mono`. If the Explorer cannot read the name, the key stays. After a press of "Copy link" that worked, the button reads "Copied" (X14) for two seconds. After a press that the browser refused, a `body-small` line in `--text-body` follows the button (X15).

#### Left column

Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0007](../../engineering-team/decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md).

- **Source:** hand-built from tokens.
- **Screen:** none of the third round. The Tapestry design system draws it on its concepts page.
- **Visual:** The six pages of a graph and the search results have it, at the left of the content. Top to bottom it holds the page line, the line that names the graph (K1 or K2), the title, the page's sentence where it has one, a tapestry's description cut at six lines with "Show all", and the two file controls as text controls. On the Concepts page the filter box follows, then the filter choices as one list with the figure at the end of each, then the filled button "New concept" for a reader who may add one.

  The title is the name of the page's tab. The line above it holds the graph's name at semibold weight: "Whole graph · everything this instance holds", or "{name} · a tapestry, a group of concepts woven together". On the search results the title and the total stand there instead.

  In a window of 1300 px or less the column stands above the content in two columns of its own: the words and the filter box, then the choices and "New concept". In a window of 860 px or less it is one column in the order above. A preview that opens beside the content makes the content narrower and moves nothing else: the pressed row stays on its line of the window ([ADR tapestry-explorer-finish/0011](../../engineering-team/decisions/tapestry-explorer-finish/0011-the-preview-stays-in-view.md)).

  Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md): the page of a concept, of a word and of a word's Advanced has the column too. Top to bottom it holds the page line, the name as the title, the kind line, the rest of the head's sentences and controls, and the tabs one under the other. In a window of 1300 px or less the tabs stand at the right of the head, two in a row when there are more than four. In a window of 860 px or less they stand under it, two in a row. A node that is no word keeps its head and its row of tabs over the content.
- **Behavior:** The filter box and the choices work on the table beside them (B4). The form for a new concept opens over the table. Proposed on 2026-12-30: "Rename {concept}" and "Delete {concept}…" stay in the column, and what they open stands at the top of the content.
- **Empty / loading / error:** The name of a tapestry reads as the first 8 characters of its key until it arrives. A tapestry without a name reads "no name of its own" (X84).

#### Title block

- **Source:** hand-built from tokens.
- **Screen:** [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) shows the switch with its menu open. [R3-WordFails](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordFails) shows a Fails mark under the title.
- **Visual:** Top to bottom:
  1. The kind line in `body-small` and `--text-body`, with the kind word semibold. The kind lines are the strings K1 to K26. Proposed on 2026-12-30: on the pages of a graph the line names the graph, with the name semibold, and the title is the name of the tab (see Left column).
  2. The name, as the page title in the class `h2`.
  3. One sentence in `body-small`, no wider than `--container-prose`. The page has no kicker.
  4. On a word that fails the concept it is seen from: a row with the Fails mark and its first reason, and the reason's line under them.

  On a word's page the switch stands at the right of the title. It is the term button "Seen from", a colon, and a menu button that shows the concept's name. The menu button is 44 px high with a 1 px `--text-link` edge. The two read together as "Seen from: {concept}" (X124), which is also the accessible name of the menu button. A word with one concept shows the line X125 under the sentence in place of the menu. The open menu is a floating card, 280 px wide or wider, with the stacking order 30 and rows 44 px high. The concept in use is semibold in `--text-body`. A page with a kind line, a title and a sentence of one line each is 88 px high, or 92 px with the switch. At 760 px the switch takes its own line under the title.
- **Behavior:** B10 gives the head of a word's page, and B11 gives the order of the switch. Choosing a concept in the menu changes the address and changes no step of the trail. Esc closes the menu (B35). A page that is not a word's page has no switch. The label "Seen from" stands where the brief says "Embedded in", and the owner kept that wording on 2026-12-11 (call 1).
- **Empty / loading / error:** The block has no state of its own. The state of the page decides it. See Page frame.

#### Tier line

- **Source:** hand-built from tokens.
- **Screen:** [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover). The sheet [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) holds three tier lines as specimens.
- **Visual:** One line in `caption` and `--text-body`, with the concept's name semibold. It has a row of its own above the fields card. A line that carries a button is 44 px high, and the button is a text control after the words. The name of the tier carries a hint.
- **Behavior:** The line says which rendering tier the page uses, and why (B10). Its wordings are the strings TL1 to TL9. No Tier 3 view exists yet, so the Tier 3 line on R3-Marks is a specimen. The first version builds TL1 to TL7. TL8 and TL9, with the buttons "Show Tier 2" and "Show Tier 3", wait until a Tier 3 view exists, and no page of the first version shows them.
- **Empty / loading / error:** Reading and failed are wordings of the same line. The line reads TL6 while the mark for the concept seen from has not arrived. It reads TL7 when the check did not run. The line has no bars.

#### Tabs

- **Source:** hand-built from tokens. The design system's Tabs draws buttons, and its unselected labels measure 4.40:1 on a Light card.
- **Screen:** [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog)
- **Visual:** A navigation landmark that holds one row of links. Each tab is 44 px high with `--space-4` at each side and the radius `--radius-lg`, in `body-small`. The current tab is `--text-body` and semibold, on `--surface-card` with a 1 px `--border-hairline` edge. Every other tab is `--text-link` with no ground. "Advanced" is the last link of the same row, and an empty spacer pushes it to the end of the row. At 1440 px the row is one line. At 760 px the seven tabs of a concept wrap to two lines, 8 px apart.

  Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md): in a left column the tabs are a stack of bars. In Kilim a bar is 46 px high with slanted ends, and the current one is filled. In Linen it is 44 px high, and the current one is a small white sheet. The gap is 5 px in Kilim and none in Linen. "Elements", "Sets" and "Properties" have their count at the right end once the page has read it, on the Overview or in the tab's own table. No other tab has a count, and the page sends no read for one.
- **Behavior:** A tab is a link, because it opens a page with an address of its own (B24). A tab changes no step of the trail (B13). The current tab tells assistive technology that it is the current page. The landmark's accessible name is "Tabs of {name}" (L4), as in "Tabs of dog". "Advanced" opens Advanced (B21). The tabs of each page are the strings X126, X172, X177, X178 and X198. The Health Audit tab holds a second row inside its card: its sub-tabs, HA2. *(Proposed on 2027-01-01, not decided: under ADR tapestry-explorer-finish/0015 the four sub-tabs stand in the left column beside the content.)* For the whole graph all four are built. For a tapestry they are placeholders.
- **Empty / loading / error:** None.

#### Notice line

- **Source:** hand-built from tokens.
- **Screen:** [R3-PhysicsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsOutside)
- **Visual:** One sentence in `body-small` and `--text-body`, under the context row. A link inside the sentence carries an underline and takes no 44 px box.
- **Behavior:** The line shows when a link took the reader out of a tapestry and the graph in view became the whole graph (B28). It reads X67 and holds the link "Back to {tapestry}".
- **Empty / loading / error:** None.

#### Refusal

- **Source:** hand-built from tokens, with the mounted Button `primary` for "Sign in".
- **Screen:** [R3-Refused](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Refused) for a reader who is signed in. [R3-RefusedSignedOut](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RefusedSignedOut) for a reader who is signed out.
- **Visual:** The block stands alone in the main area, no wider than `--container-prose`. Its title is the page title in the class `h2`. Under it stand one or two lines in `body-small`, 16 px apart. A reader who is signed in and is neither the instance's owner nor an admin gets two lines and no button. A reader who is signed out gets one line and the filled button "Sign in" (X28), the one filled control of the page. The page has no context row, no title block and no tabs, and the top bar shows no role line.
- **Behavior:** B2 gives the refusal. A signed-in reader sees X22, X23 and X25. A signed-out reader sees X26, X27 and X28. On the screens the line that names the reader shows a cut sample key, because the canvas is public. The product shows the account's name there (X24).
- **Empty / loading / error:** The block is itself a state of the page. It has no other.

### Controls

#### Text button and text link

- **Source:** hand-built from tokens. The design system's Button in its forms `link`, `sm` and `icon` is under 44 px high, and its form `ghost` takes the body color, against the one-accent rule.
- **Screen:** [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) shows "Preview" at the end of every row. [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States) shows the focus outline and the pointed-at wash.
- **Visual:** One look for two elements. The control is 44 px high with `--space-2` at each side, no ground and no edge, in `body-small` and `--text-link`. It is as wide as its words. A control that a reader cannot use now keeps its 44 px box and takes `--text-muted`. That look stands on a card only. A focused control shows a 2 px outline in `--text-link`, 2 px off the control.
- **Behavior:** A control that opens another page is a link. A control that changes the page in place is a button. Where one word repeats on a page, as "Preview" does on every row, each control carries an accessible name that says which thing it serves (the AN strings). A control that opens something in place tells assistive technology whether that thing is open.
- **Empty / loading / error:** None.

#### Button and its link twin

- **Source:** mounted. It is the design system's Button in its forms `primary` and `secondary`, at the default size. The link twin is hand-built with the Button's own values.
- **Screen:** [R3-FailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailurePart) shows "Try again" as a secondary button. [R3-RefusedSignedOut](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RefusedSignedOut) shows "Sign in" as the filled button. [R3-ConceptsPreview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPreview) shows "Open" as the link twin of the filled button.
- **Visual:** The Button is 44 px high. `primary` has the fill `--brand-primary` and a white label. `secondary` has a 2 px `--text-link` edge and a `--text-link` label. The link twin gives the same look to a control that opens another page. It is 44 px high with `--space-2` above and below, `--space-6` at each side and the radius `--radius-lg`. Its label is `body-small` at semibold weight, on one line. The twin of `primary` has the fill, the label in `--primary-foreground` and the shadow `--shadow-primary-lg`. The twin of `secondary` has the 2 px `--text-link` edge. The Explorer uses no small size and no pill form of the Button. While a reader points at a secondary button, it takes the pointed-at wash.
- **Behavior:** A page holds one filled control and no more, mounted or twin. A mounted Button never sits inside a link, because a button inside a link swallows the press. The mounted Button serves "Try again" (X33), "View" and "Hide" (X207), "Clear the filter" and "Sign in" (X28). The twin serves "Open" in the preview panel (X194). The mounted Button keeps the design system's own 180 ms change on hover.
- **Empty / loading / error:** None.

#### Choice button

- **Source:** hand-built from tokens. The design system's Checkbox, Switch and Chip do not serve: a choice here filters a table, and those three pieces are made for a setting.
- **Screen:** [R3-ConceptsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsOutside) shows a filter choice pressed. [R3-NodesLabels](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NodesLabels) shows two label buttons pressed.
- **Visual:** The button is 44 px high with the radius `--radius-lg`, in `body-small`. It holds its words and, where it has one, its count in tabular figures. Unpressed, it has a 1 px `--text-link` edge, `--text-link` text and no ground. Pressed, it has a 1 px `--text-muted` edge, the ground `--surface-muted` and semibold text in `--text-body`. A relationship type as stored takes the class `mono`.
- **Behavior:** The piece serves a filter choice above a table. Four tables use it: the Concepts table for its choices (B5, X87), the Elements table for its mark choices (B7, X103), a Relationships table for its type buttons (B8) and the Nodes table for its label buttons (B27). It also serves a relationship type in the foot of a picture (B22, X186). A choice changes the page in place, so it is a button, and it tells assistive technology whether a reader has pressed it. The three pictures of a concept each have an address, so their choices are links, and the current one tells assistive technology that it is current. A change of choice returns a table to its first page (B4).
- **Empty / loading / error:** While the Explorer reads a count, a skeleton bar of 24 by 12 px stands in the count's place. It is `--surface-muted` in an unpressed choice, and `--surface-card` in a pressed one, whose ground is `--surface-muted` (row 73). A count that the Explorer could not read is absent. While the marks of the Elements table arrive, a reader cannot use the three mark choices yet. Each takes the look of a control that a reader cannot use now and carries the hint X105.

  *Proposed on 2026-12-31, not decided:* under [ADR tapestry-explorer-finish/0014](../../engineering-team/decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md), the seven controls where a reader chooses several options at once (relationship types on a concept and on a word, node labels on the whole graph and on a tapestry, line kinds in Graphical View, relationship types under a picture, and the trust controls under the whole picture) carry `explorer-several` so Kilim draws them as leaning overlapping buttons (46 px high, no edge, `--tp-wash` on a pale card, no line-through on hidden line kinds) and Linen draws them as outlined buttons 8 px apart (44 px high). In forced colours a pressed one has a double edge in the highlight colour. The name of a relationship type on a button breaks after an underscore where it has to. The trust controls keep that button form with their existing words pending a decision on switches with "On" and "Off". Choices of one do not change.

#### Input with its label

- **Source:** hand-built from tokens. The design system's Input and Select are 36 px high with a transparent ground, and their hairline edge measures 1.41:1. Its Label measures 2.6:1 to 2.9:1 in Dark.
- **Screen:** [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) shows the search box in the context row and the filter box of the table.
- **Visual:** A visible label in `body-small` stands beside the input, or above it with `--space-1` between the two. The input is 44 px high with the radius `--radius-md` and a 1 px `--text-muted` edge. Its text is `body-small` in `--text-body`. Its ground is `--surface-card` on the page ground and `--surface-muted` inside a card. It is 240 px wide (`--input-w`), 280 px wide (`--input-wide-w`) or as wide as its box. It holds no placeholder text.
- **Behavior:** The label names the input for assistive technology too. The search box (B15) and the filter box of a table (B4) are two controls, and the label of each says which it is. Search takes X10 or X11. A filter box takes X79. A filter box shows when its table holds more than 10 rows.
- **Empty / loading / error:** None.

#### Term button and hint

- **Status:** a later phase (PRD D58). The first version builds no term button and no hint, and a label that would carry one stands as plain text.
- **Source:** hand-built from tokens. The design system's Tooltip measures 3.6:1 in Dark, and a screen cannot draw it open.
- **Screen:** [R3-Hint](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Hint)
- **Visual:** The term is a button, 44 px high, that shows the term with a dotted underline. In a column heading the term is `caption` at semibold weight. The hint is a floating card, 320 px wide, with `--space-4` of padding and the stacking order 60. It holds the term in semibold, its definition, then "Example: " (X19) and the example where the term has one.
- **Behavior:** B1 names the labels that carry a hint. Pressing the term or pointing at it opens the hint, and Esc closes it (B35). The words of a hint come from the terms table (the T strings). A hint must open clear of any box that clips, so a hint on a column heading opens outside the scroll box of its table. No screen draws a hint open over a table.
- **Empty / loading / error:** None. The words of a hint are fixed.

### Marks and labels

#### The three marks

- **Source:** hand-built from tokens. The design system's Badge fails contrast in Dark in its forms `success` and `warning`, its neutral Chip measures 3.91:1 in Light, and neither has a solid form for Fails.
- **Screen:** [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks)
- **Visual:** One pill shape: 24 px high, the radius `--radius-full`, `caption` text at semibold weight. A hand-drawn shape of 10 px comes first, then the word. The shape takes the color of the text.
  - **Passes** is a tint pill: the ground `--tone-emerald-bg`, the text `--tone-emerald-text`, a 1 px `--tone-emerald-border` edge, a filled circle.
  - **Fails** is a solid pill: the ground `--tone-red-text`, the text `--surface-card`, a filled diamond.
  - **Could not be checked** is a hollow pill: no fill, the text `--text-body`, a 1 px `--text-muted` edge, a ring.

  The reason stands beside the mark or under it, in `body-small` and `--text-body`.
- **Behavior:** The word is the mark's own and never changes. A mark is no control. The reasons are the RS strings, and the lines under them are the RL strings. A mark stands on a word's page (B10), in the Elements table (B7) and on each stored place in Advanced (B21). In a table cell a Fails mark shows its first reason under the pill. The Explorer works a mark out when the reader opens the page and keeps none. The owner confirmed that last call on 2026-12-11 (call 21).
- **Empty / loading / error:** A mark that has not arrived is the word "Checking…" (X104), as plain `body-small` text in `--text-body`. A mark that did not arrive after a failure is the words "No mark" (X39), as plain text in the same way. Neither is a pill. A cell never reads "Could not be checked" for a mark that has not arrived.

#### Square tag

- **Source:** hand-built from tokens. The design system's Chip is a pill, and the Explorer keeps the pill shape for the marks.
- **Screen:** [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) holds one tag as a specimen.
- **Visual:** `mono` text in a box 20 px high, with a 1 px `--border-hairline` edge, the radius `--radius-sm` and no fill. Several tags stand in a row that wraps, `--space-1` apart.
- **Behavior:** A tag shows a stored label or word type as the graph stores it, such as ListItem or NostrEventTag. It is no control. It serves the Nodes table (B27), the row "Labels" of Advanced (B21) and the word types on a word's page (B10).
- **Empty / loading / error:** None.

#### Mark row

- **Source:** hand-built from tokens, inside a mounted card.
- **Screen:** [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover) shows the card "Validation nodes".
- **Visual:** A list in a card, one row for each validation node, with a 1 px `--border-hairline` line between rows. It is a list, so it has no column headings. A row holds the node's name as a link 44 px high, the concept's name alone at semibold weight, the mark, and under them each reason with its line in `body-small`. The row of the concept that the word is seen from carries the quiet caption "seen from here" (X131). That caption is `--text-muted`, which the card under it allows.
- **Behavior:** The rows fill the card "Validation nodes" on a word's page (B10, X130). They follow the order of the switch (B11). A name opens the page of that JSON Schema node.
- **Empty / loading / error:** While the Explorer reads, the name stays and the word "Checking…" stands in the pill's place. After a failure the failure panel takes the list's place in the card, with X36 and "Try again". With nothing to list, the card holds one `body-small` sentence: X133. X132 is retired (B19).

  *Proposed on 2026-12-31, not decided:* under [ADR tapestry-explorer-finish/0014](../../engineering-team/decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md), the rows carry the two threads on the left side: the first over a row that reads "Passes", the second over a row that reads "Fails", and both under the row while checking or when it reads "No mark".

### Cards and tables

The last three entries of this group are the state blocks: the reading state, the failed state and the empty state that the other pieces show.

#### Mounted card

- **Source:** mounted. It is the design system's Card, with no accent form and no interactive form.
- **Screen:** [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) shows the cards of a concept's overview.
- **Visual:** A card with `--space-6` of padding. Its title is in the class `h4`. A caption may follow the title. The content follows. The card is as wide as the work column, or no wider than `--container-prose`. It never holds a table.
- **Behavior:** The card holds content that is no table. It serves the cards of a concept's overview (B6), the card "Validation nodes" (B10), the cards of the stored places (B21) and the list of the results page (B15). The mounted Card keeps the design system's own 180 ms change on hover.
- **Empty / loading / error:** While the Explorer reads, the title stays. The caption (X85) stands over three skeleton bars, 320, 240 and 96 px wide, in the content's place. After a failure the failure panel stands in the card under the title, with X43 and "Try again". With nothing to show, the card holds one `body-small` sentence, such as X97 or "No tapestry lists this concept." (X98).

#### Table card

- **Source:** hand-built from tokens, with the values of the design system's Card. The design system has no table piece.
- **Screen:** [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts). [R3-ConceptsPreview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPreview) shows a selected row. [R3-NarrowConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowConcepts) shows the table at 760 px.
- **Visual:** Every list of rows with column headings is this piece. The card holds four things, top to bottom.
  Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md): on the tabs of a concept and of a word the tab's name stands over the table as a heading, with the caption under it and the filled change button at its right. "Tree" and "Table" follow, then the filter box, at most 380 px wide, then the filter choices. In a box of less than 640 px the table keeps 640 px and scrolls sideways in its box. The box takes the keyboard's focus, and its accessible name is the heading's. A form or a card that a row opens under itself is as wide as the box and does not move while the columns scroll.

  Proposed on 2026-12-30: on the pages of a graph the head's title and caption stand in the left column, and on the Concepts page the filter row does too. In Kilim the table stands on the page's ground, with no card. In Linen one white sheet holds the whole content.

  1. **The head**, with `--space-4` of padding: the title in the class `h4` and one caption sentence (the CP strings). A table card that is the one table of a tab takes the tab's name as its title, as in "Elements" or "Concepts". A table card that shares its tab with other cards keeps its own title, such as "From this word" and "To this word" (X138), "Fields it names" or "Elements directly in it" (X147). With one caption line it is 84 px high.
  2. **The filter row**, 60 px high: the filter box at the left, then a spacer, then the choice buttons.
  3. **The scroll box**, which holds the table and nothing else. Proposed on 2026-12-30: a table takes the width it has and its long cells wrap, so it does not scroll sideways. On the concepts page in one column the list has no scroll box, and the page scrolls.
  4. **The foot**, 61 px high: the total line, and "Previous" and "Next" (X71) as text controls.

  The heading row is `caption` at semibold weight in `--text-body`. It is 48 px high when a heading holds a button. A body row is 48 px high plus a 1 px `--border-hairline` line above it, so a plain row takes 49 px. A page of 25 plain rows makes a card 1480 px high.

  Where any row of the table has a description, the name cell holds the disclosure triangle and then the name. The triangle is a button of 44 px with a hand-drawn shape of 10 px. It points right when the description is closed and down when it is open. The name is a link in `--text-link` at regular weight. Every row ends with the text control "Preview" (X69).

  Rules that a builder must keep for every table:

  1. The table has one heading row, and every row has the same number of cells. No cell spans two columns or two rows.
  2. Each cell of the first row carries its column's width in `%`, and the widths add up to 100. No other cell carries a width. Proposed on 2026-12-30: no table sets a minimum width.
  3. A heading cell is the header of its column. The name cell is the header of its row.
  4. A cell of text has `--space-3` above and below and `--space-4` at the sides. A cell that holds a control has `--space-0-5` above and below and `--space-2` at the sides. Text and controls then start 16 px from the edge of the cell.
  5. An element inside a cell lays out the content of that cell. A builder leaves the table's own parts as table parts.
  6. An open description stands inside the name cell, under the name. The cell shows three lines of it and "…", and then the text control "Show all" or "Show less" (X70).
  7. In a table where any row has a description, a row with no description keeps an empty space of 44 px in the triangle's place, so the names line up. The first heading of that table takes an inset of `--space-12`, so "Name" stands over the names. A table where no row has a description has no triangle, no empty space and no inset.
  8. Proposed on 2026-12-30: a heading that sorts is one button, which holds the column's words and an arrow. The arrow points up for A to Z and for low to high, and down for the reverse. It shows on the sorted column, and on another column under the pointer or in focus. In a column of numbers it stands before the words. In a box of 900 px or less the words wrap, and an arrow with no room beside them goes under them. On the marks column of an Elements table the sorted heading also reads "Fails first" or "Passes first" (X243, B7), because an arrow can't say that. The button's accessible name is "Sort by" and the column. On the sorted column the name ends with a comma and the order in words (X78, X243). The sorted column also tells assistive technology its direction.
  9. The triangle serves the disclosure and nothing else.
  10. A number is right-aligned, in tabular figures.
  11. A mark stands in its cell with its reason under it. A Fails mark shows its first reason under the pill, in `body-small`.
  12. The selected row takes the selection tint on each of its cells, with a 1 px `--tone-brand-border` line above it and below it. Its name is semibold. No row draws a bar on its left edge.
  13. The scroll box holds the table and nothing else.
  14. The foot always shows the total. "Previous" and "Next" show when the table holds more than 25 rows. A table of more than 40 pages adds the box "Go to page" after "Next": the visible label "Go to page" (X76) beside an input 240 px wide on the muted ground. The box takes a whole number, and Enter opens that page. A number past the end opens the last page. Any other entry opens no page, and the table stays as it is. R3-Nodes and R3-NodesLabels draw the box. No screen draws it at work.
  15. The filter box shows when the table holds more than 10 rows.
  16. A table may put its filter box in a panel with more controls (the whole graph's "JSON Schemas and Property Trees", B31). A text button opens and closes it, and says beside it how many filters are on. The choice buttons then stand over the panel. Such a table may also offer 25, 50 or 100 rows a page.
  17. Proposed on 2026-12-30: on the concepts page in one column a row folds into one bar. The name stands on the first line with "Preview" at its right. The three counts follow in words, as on a concept's overview (X94, W6), then where the concept sits. A count or a place that could not be read stands after its column's words, and a row with none of its three counts reads "Not counted" once. The headings stay over the bars, as the row of sort controls. The bars are still the rows of a table to a screen reader. No other table folds.
- **Behavior:** B4 gives the rules that every table shares. B5, B7, B8, B9, B27 and B31 give the columns of each table. The name is the link, and the row is no control. Every table opens sorted by name, A to Z, but one: the whole graph's "JSON Schemas and Property Trees" opens on its problems, then by name. Typing in the filter box, pressing a choice or sorting returns the table to its first page. The heading row stays in view while the table scrolls. No screen shows that.
- **Empty / loading / error:**
  - **Reading, first read.** The head stays. The caption (X85) and five skeleton rows take the place of the filter row, the scroll box and the foot.
  - **Reading, with rows shown.** The rows stay. The total line reads X77. "Previous" and "Next" take the look of a control that a reader cannot use now.
  - **Failed, first read.** The failure panel stands in the card under the head, with X43 and "Try again".
  - **Failed, with rows shown.** The strip form of the failure panel stands between the filter row and the scroll box, with X35 and "Try again". The rows stay.
  - **Nothing to show.** The nothing-to-show block takes the place of the scroll box, and the foot is absent. Each table has its own words: X107 and X108, X109, X115 or X141. A filter that matches nothing reads X80 or X81, with the button "Clear the filter", and the filter row stays. An empty Concepts table reads L16, and an empty Nodes table reads L17, each a title and a body in the form of X107 and X108. A new instance has an empty Concepts table before Tapestry's own concepts are installed. No screen draws either state.
  - **A count of nothing.** The cell shows the figure 0 as text.
  - **A node that a tapestry lists and the graph does not hold.** The row stays, with no link. Its name cell reads "Not in this graph · {slug}" (X175) as plain text, with the slug as the list stores it.
  - **A value that arrives late.** A cell whose value has not arrived holds a skeleton bar 12 px high. In the Concepts table the three counts and "Sits under" can arrive after the names, and each such cell holds a bar of 32 by 12 px. A cell whose value the Explorer could not read holds the words "Not counted" or "Not read" (X40) as plain text, and the strip X43 stands over the table.
  - **The marks of the Elements table.** While the marks arrive, each cell reads "Checking…" (X104), and one caption over the table says how far the check is (X111). If the marks fail, the rows stay, each cell reads "No mark" (X39), and the strip stands over the table with X36, then X37 or X38, and "Try again". The sort on the marks column stays usable. For a concept with no JSON Schema the table has no marks column and no mark filter, and one sentence stands over it (X110). No real concept lacks a JSON Schema, so that state is a sample.

#### Field list

- **Source:** hand-built from tokens, with the values of the design system's Card.
- **Screen:** [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover). [R3-NarrowRover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowRover) shows the stacked form at 760 px.
- **Visual:** A table with no heading row, in a card no wider than `--container-prose`. The card's title is in the class `h4`. On a word's page it reads "Fields" (L1). Each row is a label and a value. A 1 px `--border-hairline` line stands between rows, and the first row has none above it. The label is semibold `body-small` for a word of the Explorer's own, and `mono` for a field name as stored. A value is one of these:
  - text, drawn as stored;
  - a link, 44 px high;
  - a link by key whose target the graph does not hold: plain text, with a `caption` in `--text-muted` under it;
  - the words "Not set" (X83), in `--text-muted`;
  - a key in `mono`, followed by a text control such as "Copy key";
  - square tags, in a row that wraps;
  - a list of values, one under another.

  At 760 px the list stacks: a row for the label, then a row for its value. Rules 1 to 5, 10 and 13 of the table card bind here too, except that a field list has no heading row.
- **Behavior:** The piece serves a word's fields (B10), the first rows of Neo4j properties (B21) and every other list of a label and a value. B12 says what each kind of value shows, with the captions X142, X143, X144 and X241. No screen draws X143 (call 94). At Tier 2 the rows are the fields that the JSON Schema names. At Tier 1 they are "Name" and "Description".
- **Empty / loading / error:** While the Explorer reads, the title stays. The name and the description show, and every other value cell holds a skeleton bar 16 px high beside its label. After a failure the failure panel stands under the title. With nothing to show, one `body-small` sentence stands under the title, such as X129 for a word that lacks the section of the concept it is seen from.
  - **The name of a link's target.** While the Explorer reads the name, the cell reads X145 in `--text-body`. If it cannot read the name, the link stays a link: the key cut to 8 characters, in `mono`, with a `caption` under it that reads "name not read" (X41). The strip X43 with "Try again" stands over the card. If the graph holds no such node, the cell shows plain text with the caption X144 in `--text-muted`.
  - **The record of a relationship.** While the Explorer reads it, the value cell holds one bar of 240 by 16 px. If the read fails, the cell reads "Not read" (X40), and the strip X43 with "Try again" stands over the card. If no word records the relationship, the row is absent.

#### Neo4j properties

- **Source:** hand-built from tokens: a field list, then a table card.
- **Screen:** [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j)
- **Visual:** The field list comes first, with five rows:
  1. "tapestryKey", with the key in `mono` and the text control "Copy key";
  2. "Address of this node", with the short address in `mono`, "Copy link" (X13) and, under them, the line X200;
  3. "Labels", as square tags;
  4. "Author on record", with the caption X202 under its value, whatever the value (call 96);
  5. "Tag nodes · {n}". Each tag node is a link. Where the row draws the tag's value after the link, the link's accessible name adds that value, cut as drawn (L25). The json tag node's row draws no value.

  The table of raw properties follows. It has the headings "Property" and "Value" (X203) at 30% and 70% of its width, and no sort. Its values are `mono`. A `mono` line is 18 px high, so a plain row takes 43 px. Its last row is "Neo4j id" (L23), Neo4j's own id, with the caption X204 under the value.
- **Behavior:** B21 gives the tab, and Advanced opens on it. The table lists every property as the graph stores it, tapestryValue included. A timestamp shows the stored number and the readable date. On the screens a key is the declared sample tapestryKey or a key cut to 8 characters and "…".
- **Empty / loading / error:** As the field list and the table card. After a press of "Copy key" that worked, the button reads "Copied" (X14) for two seconds. After a press that the browser refused, the line X15 stands beside the button.

#### Skeleton with its caption

- **Source:** hand-built from tokens. The caption has to stand with the bars, and the bars have to hide from assistive technology. The design system's Skeleton offers neither.
- **Screen:** [R3-LoadingConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingConcepts) for a table, [R3-LoadingWord](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingWord) for a word and [R3-LoadingPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingPicture) for a picture.
- **Visual:** A caption in `body-small` and `--text-body`, then bars 12 px apart. A bar is `--surface-muted` with the radius `--radius-md`. It is 16 px high for a line of `body` or `body-small` and 12 px high for a line of `caption`, and as wide as the text it stands for. A skeleton row of a table takes 49 px, as a plain row does. The bars of a part stand on a card. A lone bar in a count's place stands on the ground of its row or its control, and there it takes a color that differs from that ground: `--surface-card` on the muted ground of a pressed choice, and `--button-outline` on the selection tint (rows 73 and 74). No bar moves.
- **Behavior:** B34 names every part that loads on its own. The caption always says what the Explorer is reading, and assistive technology announces it as a status. The bars are decoration and hide from assistive technology.
- **Empty / loading / error:** This piece is the reading state of the others.

#### Failure panel

- **Source:** hand-built from tokens, with the mounted Button `secondary` for "Try again". The text of the design system's Alert measures about 2:1 on a Dark card in its forms `success`, `warning` and `destructive`, and its form `info` is cyan, a second accent.
- **Screen:** [R3-FailureGraph](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailureGraph) shows the panel. [R3-FailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailurePart) shows the strip.
- **Visual:** The panel has the ground `--tone-red-bg`, a 1 px `--tone-red-border` edge, the radius `--radius-lg` and `--space-4` of padding. Its title is `body` at semibold weight in `--tone-red-text`. Two sentences in `body-small` and `--text-body` say what happened and what to do. Then come "Try again", a secondary button, and "Show details", a text control (X33). With one line each the panel is 166 px high. The strip is the form for a part that keeps what it already shows. It has the same ground and edge, one sentence and "Try again" on one line, and it is 62 px high. Open details show the technical message in `mono` and `--text-body`, and the message wraps. Nothing in the panel is `--text-muted`. A panel holds one secondary button and no more. The edge of the panel is decoration: the title, its color and its words carry the state.
- **Behavior:** The panel stands inside the part that failed, and the rest of the page stays (B34). Assistive technology announces it as an alert. "Try again" repeats the read. A panel inside a floating thing keeps that thing's close control. The technical message holds no host, no path and no key.
- **Empty / loading / error:** This piece is the failed state of the others. A page that the Explorer cannot read shows X30 to X33, or X34. A part shows X43. A table that keeps its rows shows the strip X35.

#### Nothing to show

- **Source:** hand-built from tokens, with the mounted Button `secondary` for "Clear the filter". The title of the design system's EmptyState measures 2.6:1 to 2.9:1 in Dark, and the piece draws a purple disc with a glow.
- **Screen:** [R3-EmptyConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-EmptyConcept) for a concept with no elements. [R3-FilterNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FilterNothing) for a filter that matches nothing.
- **Visual:** The block stands on a card, with `--space-6` above and below and `--space-4` at the sides. It holds a title in `body` at semibold weight, one sentence in `body-small` and, where one leads somewhere useful, one control: a link, a text button, or the secondary button "Clear the filter". With one line each it is 152 px high. It draws no picture, no disc and no glow.
- **Behavior:** The sentence says what the Explorer lists in this place. The control, where the block has one, leads somewhere useful from there. The first version cannot make anything, so the block offers no way to create.
- **Empty / loading / error:** This piece is the empty state of the others. A concept with no elements reads X107 and X108, and the real case is the concept image. A filter that matches nothing reads X80 or X81. A Concepts table with no row reads L16, and a Nodes table with no row reads L17. No screen draws either. An address that names nothing reads X49 to X51, on [R3-NotFound](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NotFound).

### Panels

Each panel of this group is a floating card. One floating thing is open at a time, and Esc closes it (B35). The list panel, the preview panel and the graph picker are reused parts, and their entries stand in the last group.

#### Terms panel

- **Status:** a later phase (PRD D58). The first version builds no terms panel and no link to it.
- **Source:** hand-built from tokens.
- **Screen:** [R3-Terms](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Terms)
- **Visual:** A floating card at the top right of the page's content, 720 px wide, with `--space-6` of padding and the stacking order 30. It holds the title "Glossary of terms" (X4) in the class `h4`, the text control "Close" with the accessible name "Close what the terms mean" (L5), the standing line X7, and then the terms in two columns. A term is its name, its definition in `body-small` and its example in `caption`. Under the entry of Word a block spans both columns, with a title and four lines. The panel never scrolls. At 760 px it takes the full width of the content.
- **Behavior:** The link "Glossary of terms" in the top bar opens the panel (B1). "Close" or Esc closes it. The panel lists every term of the Explorer in a fixed order, and the T strings hold the words.
- **Empty / loading / error:** None, because its words are fixed. A term whose example this graph does not hold shows "None in this graph yet." (T-none) in the example's place.

#### Search panel and result rows

- **Source:** hand-built from tokens. The results page sets the same rows in a mounted card.
- **Screen:** [R3-SearchOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchOpen) shows the panel. [R3-SearchResults](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchResults) shows the results page. [R3-SearchNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchNothing) shows a search that finds nothing.
- **Visual:** The panel floats under the search box, 560 px wide, with the stacking order 30. Its accessible name is "Search results for “{words}”" (L6). It holds up to eight result rows and then the link "Open the results page" (X213). A row holds four things. The name is a link 44 px high. The kind line is `caption`. The line "Found in: {places}" (X54) is `caption`. The passage is `body-small`, and the found term in it is semibold with an underline. With one line of passage a row is 120 px high. The marked row has the selection tint and its edge. The two caption lines are `--text-body` in every row, because a tinted row is no card. At 760 px the panel takes the full width of the context row. The results page sets the same rows in a mounted card with `--space-2` of padding, 25 to a page, with the foot of a table card under them. Its rows carry no "Preview".
- **Behavior:** B15 gives search. Typing two or more characters opens the panel. The arrow keys move the marked row. Enter opens the marked row, or the results page when no row is marked. Esc closes the panel. A result opens with no route.
- **Empty / loading / error:** While the Explorer reads, a caption line (X57) stands over three skeleton rows. Each is a bar of 240 by 16 px over a bar of 160 by 12 px. Earlier rows stay above them until new ones arrive. After a failure the strip form of the failure panel stands in the panel or in the card, with X42 and "Try again", and the typed words stay in the box. A search that finds nothing shows one `body-small` sentence (X58), and inside a tapestry a link under it that offers the whole graph (X59). Fewer than two characters show "Type two or more characters." (X56).

#### Account menu

- **Source:** hand-built from tokens, inside the top bar. It draws the product's own menu.
- **Screen:** [R3-TopBarMenu](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBarMenu), and [R3-DarkTopBarMenu](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkTopBarMenu) in Dark.
- **Visual:** A floating card under the account button, 320 px wide, with the stacking order 50. Its groups stand one under another with a 1 px `--border-hairline` line between them. The head of a group is `body-small` at semibold weight. Each entry is a link 44 px high. Top to bottom:
  1. the reader's role as text: "Owner" or "Admin". The screens show no name, no picture and no key;
  2. "Searching as", with the two choices "House" and "My WoT", and under them the caption X6;
     On the Explorer only, the group "Firmware safety" follows, with its switch (A12.15; see "Firmware safety, and firmware's own items (A12.15)");
  3. the personal links;
  4. the destination links. "Explorer" is the page in view, so it is plain text, and it tells assistive technology that it is the current page;
  5. the account links;
  6. "Appearance", with the three choices "System", "Light" and "Dark";
  7. the last links, which end with "Settings" and "Sign out".

  Words stand where the product's menu has pictograms. In the narrow layout the menu starts with the instance's web address in `mono` and the link to the terms panel. With every entry the menu is 1,076 px high. The identity header at the top of the menu is the product's own. The screens show the role alone there because the canvas is public, and the product shows what its own menu shows. The owner confirmed this reading on 2026-12-11 (call 89).
- **Behavior:** B1 lists every entry, and the entries keep the product's spelling. The account button opens the menu and Esc closes it. "Explorer" is the one new entry. It stands after "Tapestry Dashboard", and only an instance's owner or an admin sees it. "Searching as" changes nothing in the Explorer, and the caption X6 says so. The group "Firmware safety" (CH320) is the Explorer's one setting in the menu: the owner turns firmware safety on and off there, and an admin sees its state.
- **Empty / loading / error:** None. The words of the menu are fixed.

### Stored JSON

The three pieces of this group serve the tab "Stored JSON" of Advanced (B21). Advanced shows three places for a word's JSON, in the owner's terms: the json tag node, tapestryValue, and the Tapestry JSON, which sits in the Tapestry LMDB under the node's tapestryKey.

#### JSON viewer

- **Source:** hand-built from tokens.
- **Screen:** [R3-StoredView](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredView)
- **Visual:** A named region with the ground `--surface-muted` and the radius `--radius-md`. Its accessible name is "The {place} of {name}" (L7). It shows the stored text in `mono` and `--text-body`, with lines 18 px high. The line numbers stand in a column of their own, which hides from assistive technology. The box scrolls sideways and has no fixed height. It holds no link. On the canvas a screen cuts a stored text of more than 40 lines at 40, and one `caption` line under the box says so. In the product the box has no fixed height and shows every line.
- **Behavior:** "View" on a stored place card opens the viewer inside that card, and "Hide" closes it (X207). The viewer only reads. It shows the text as the place stores it.
- **Empty / loading / error:** The viewer has none of its own. The reading state and the failed state belong to the card that holds it.

#### Stored place card

- **Source:** mounted. It is the design system's Card, with hand-built content.
- **Screen:** [R3-StoredToday](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredToday) shows the three cards as the owner's instance stands today. [R3-StoredTwoTags](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredTwoTags) shows four cards.
- **Visual:** One card for each place, in this order: json tag node, tapestryValue, Tapestry JSON (X205). The cards stand in a grid of three columns at 1440 px and one column at 760 px. A card holds, top to bottom:
  1. the name of the place in the owner's term, in the class `h4`;
  2. where the place is (RA7, RA8 or RA9);
  3. what it holds, as text, label then value: "Holds · JSON", "Holds · text that is not JSON" or "Holds · nothing" (RA2). This line is never a pill and never red;
  4. one mark for each validation node, each with its reasons under it, when the place holds JSON. Otherwise one line stands in their place (RA5 or RA6);
  5. on the Tapestry JSON, the build line (RA10, RA11 or RA12);
  6. the secondary button "View", when the place holds text. A place that holds nothing has no button.

  With the viewer open, the button reads "Hide", the viewer follows the button, and the card spans the full row. A word with two json tag nodes has four cards, named by X206, and the fourth wraps to a second row at 1440 px.
- **Behavior:** B21 gives the tab. Advanced judges each place alone, so a mark here can differ from the mark on the word's page. The line RA1 says why. The owner gave the rule for two places, and on 2026-12-11 applied it to all three (PRD D55). Every place is marked against the word's own validation nodes, whole, and no place has a JSON Schema of its own.
- **Empty / loading / error:** While the Explorer reads a place, the name stays, and the caption "Reading the {place}…" (L15) stands over three bars, 240, 160 and 96 px wide. If the read fails, the line reads "Holds · not read" (X211), one sentence follows (X46 or X47), and then "Try again". The other cards still show. A place that holds nothing reads "Holds · nothing" (RA2), one line takes the marks' place, and the card has no button.

#### Compared card

- **Source:** hand-built from tokens, with the values of the design system's Card. It can hold a table, so a builder cannot mount the Card.
- **Screen:** [R3-StoredBuilt](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredBuilt) shows two places that differ. That state is a sample.
- **Visual:** The card has the title "Compared". For each pair of places that hold JSON it shows the pair's name and one result line as text, such as "Compared · strictly equal" (RA13). The result line is never red. A pair that differs has a table under it with three headings: "Where", and "{place} holds" for each of the two places (X209). The values are `mono`. The card shows the first 20 differences and then the text control "Show all {n}". The line RA15 stands under a pair that holds the Tapestry JSON and differs. Its first form names the json tag node, and its second names the other place of the pair. Rules 1 to 5 and 13 of the table card bind each table.
- **Behavior:** B21 gives the card. Two places are equal only when what they hold is identical: the owner chose "Strictly equal". The owner gave that answer for two places, and on 2026-12-11 applied it to every pair of the three (PRD D55). Whether "Compared" stays strict comes back to the owner at story 18's architecture gate (PRD open question 13).
- **Empty / loading / error:** While the Explorer reads the places, the title stays and one `body-small` line gives the reading words (X210). After a failure one `body-small` sentence in `--text-body` stands under the title (X48). The card shows no failure panel, because the failure belongs to a place card. With fewer than two places that hold JSON, the card shows the result line and one sentence (RA14).

### Pictures

A picture is one box of a fixed size in px, the host, with every element placed at a whole px inside it. The pieces of this group build it. B22 governs all of them. These rules hold for every picture:

- **A node is a card with its name and its role.** No shape carries meaning alone.
- **A line is a chain of straight segments.** Each segment runs across or down through a gap. No line is diagonal, no line curves, and no line crosses a card.
- **Solid and dashed mean two things.** A solid line with a filled head is a relationship that the graph holds, with its type in `mono` beside it. A dashed line with no head is a join between two concepts. The picture "Concept headers only" is the one exception: there solid, dotted and dashed name its three kinds of line, and every line carries a head (see its entry).
- **Gaps are wide enough to read.** A gap is 48 px or wider. It is 96 px where a line runs. Where a label stands, it is the width of the label plus 16 px.
- **The order inside the host is fixed:** every line, then every node card, then every line label, then every own-concept button, then every line target.
- **A picture always stands on a card,** and it holds no motion.

Four pieces build any picture: the node card, the line, the line label and the line target. The own-concept button belongs to the picture of a graph, and the count on a card to the picture "Concept headers only". Five layouts place them: the picture of a graph, the tree, the main picture of a concept, Fit all, and "Concept headers only".

#### Picture card

- **Source:** hand-built from tokens, with the values of the design system's Card.
- **Screen:** [R3-PhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsPicture), and [R3-DarkPhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPhysicsPicture) in Dark.
- **Visual:** The card holds four things, top to bottom.
  1. **The head:** the title in the class `h4`. On a graph's picture two choice links stand under it, "Concepts with their supersets" and "Concept headers only" (X248), as text links 44 px high, the one in view plain and semibold. Under them stands the line of the picture in view: X185 on the whole graph in "Concepts with their supersets", X249 in "Concept headers only". On a concept's page a row of three choice links stands under the title: "Main", "Property tree" and "Set tree" (X179).
  2. **The filter row:** a filter box that filters by name. A concept's pictures have no filter row.
  3. **The scroll box:** a named region that takes focus, with the host inside it. Its name says which picture it holds: "Picture of {name}" (L8). Its padding is `--space-4` at 1440 px and `--space-10` at 760 px. For the whole graph at reading size the box is 640 px high and no higher, and it scrolls. Every other picture shows whole. In "Concept headers only" a picture wider than the box scrolls sideways (its entry).
  4. **The foot**, which holds five things in this order:
     - the legend, a list with a sample of a solid line and of a dashed line (X182). The sample lines take `--text-muted`. In "Concept headers only" the legend holds a sample of each of its three lines with a head, then one more item (X250);
     - the sentence on moving, zooming and selecting (X181);
     - the text buttons "Zoom in", "Zoom out", "Fit all" and "Reading size" (X180);
     - on a graph's picture, the heading "Relationship types" (L9) and the relationship types as choice buttons in `mono` (X186, or X251 in "Concept headers only"); *(Proposed on 2026-12-31, not decided: under [ADR tapestry-explorer-finish/0014](../../engineering-team/decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md), the heading stands above the group of buttons.)*
     - the line that names the table with the same content (X188, or X263 in "Concept headers only").
- **Behavior:** Selecting a node or a line opens the preview panel on it (B14). Tab moves through the nodes in name order and then through the lines. Scroll zooms only after the picture has focus. Before that the page scrolls. Of "Fit all" and "Reading size", the one in use is plain text in `--text-body` and tells assistive technology that it is current. The other is a text button. On the canvas it is a link to the screen that draws the other state.

  *Proposed on 2027-01-01, not decided:* under [ADR tapestry-explorer-finish/0017](../../engineering-team/decisions/tapestry-explorer-finish/0017-the-picture-page.md), the Picture tab of a graph is one page with a left column, and its picture stands in no card:
  - the left column holds the trail, the title, the line that names the graph, the lead and the filter by name (X79);
  - the three pictures are three buttons (X248), one pressed at a time, on the line of the title of the content, at its right;
  - under the picture stand the legend, then "Zoom in", "Zoom out", "Fit all" and "Reading size" as secondary buttons, then the relationship types or the kinds of line, and then the sentences;
  - "Fit all" and "Reading size" are both buttons in every state, and the one in use tells assistive technology that it is current;
  - in a window of 860 px or less the page is one column, in the order lead, pictures, filter, picture, legend, zoom, choices. The preview is a sheet under what was pressed, and no lower than the edge of the picture's box. The page goes down to 320 px in every state it has.

  A picture on a concept's or a word's page keeps its card and its links. Its legend and its zoom take the order above.
- **Empty / loading / error:** While the Explorer reads, the head stays. The caption (X189) stands over three bars, each 312 by 16 px, in the place of the filter row, the scroll box and the foot. After a failure the failure panel stands in the card under the head (X45, or X262 in "Concept headers only"). With nothing to draw, the nothing-to-show block stands under the head with its link. A tapestry that lists no concept reads X190. A Property tree with only a primary property reads X120, with "Open Properties".

#### Node card

- **Source:** hand-built from tokens.
- **Screen:** [R3-DogPictureMain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogPictureMain) shows one node selected.
- **Visual:** A box of 312 by 72 px with the ground `--surface-card`, a 1 px `--border-hairline` edge and the radius `--radius-xl`. The name stands in `body-small` on one line or two, 35 characters to a line. The name is `--text-link`, because it is the control of the card. The card cuts a longer name to 69 characters and "…". Under the name stands the role in `caption` and `--text-muted`: "concept header", "superset", "JSON Schema", "property" or "set" (X183). The selected card adds a 2 px outline in `--text-link`, 2 px off the card, and its name turns semibold in `--text-body`. A card that the filter does not match draws its name in `--text-muted` and changes nothing else.
- **Behavior:** The name is the control of the card. It is a toggle button, and it tells assistive technology whether the node is selected. Selecting it opens the preview panel on the node.
- **Empty / loading / error:** None of its own. The picture card holds the states.

#### Lines

- **Source:** hand-built from tokens. On the design canvas its colors are four literals.
- **Screen:** [R3-BotTeamPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-BotTeamPicture) shows a dashed join selected.
- **Visual:** Rules that a builder must keep for every line:
  1. Each straight segment is its own piece. A bent line is a chain: each segment starts exactly where the one before it ended.
  2. The stroke is 2 px. A selected line is 3 px.
  3. A solid line carries a filled head on its last segment, and only there. The tip of the head stops 1 px short of the card it points at.
  4. A dashed line has dashes of 6 px with gaps of 6 px. It has no head, so it runs from edge to edge. A head is never dashed.
  5. A line takes `--text-muted`, and a selected line takes `--text-link`. On the design canvas the four values stand as literals: `#66707f` in Light and `#a1a1aa` in Dark, and `#7237ff` and `#a78bfa` for a selected line. These literals are a limit of the design canvas. See "Gaps in the design system".
  6. Each line has one accessible name, on its last segment. The name says what the line joins and by which relationship, in the words of the cards. A solid line takes the RT sentence of its type, with the names filled and no bold. No picture of the first version draws a solid line whose type has no RT sentence. A dashed line reads "{a} and {b} are joined through a property or a set." (L10). Every other segment hides from assistive technology. A tree is the one exception: its trunk hides, and each child's own segment carries the name, whichever end the head is on.
  7. Lines may cross at right angles. No segment lies on another, except where lines share the stub into one edge of a card. No segment touches a card except at its own two ends. No segment passes under a label, an own-concept button or a line target.
- **Behavior:** A line is a drawing. A reader cannot press it. Its line target makes it selectable. One dashed line stands for every property and every set that joins the same two concepts, and its preview lists each. The picture "Concept headers only" keeps rules 1 and 2, keeps rules 5 and 7 with the exceptions its entry names, and changes the others.
- **Empty / loading / error:** None.

#### Line label

- **Source:** hand-built from tokens.
- **Screen:** [R3-DogPictureMain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogPictureMain)
- **Visual:** The relationship type as stored, in the mono family at `--line-label-size` over `--line-label-leading` (13 over 16 px), in `--text-body`. A label is 8 px wide for each character. IS_THE_CONCEPT_FOR takes 144 px. IS_A_SUPERSET_OF and IS_A_PROPERTY_OF take 128 px. IS_THE_JSON_SCHEMA_FOR takes 176 px. Above a line that runs across, the label's top is 28 px above the line, and the label is centered on the gap. Beside a line that runs down, the label starts 12 px to the right of the line and is centered in its gap. A label stays 8 px clear of every line and every card.
- **Behavior:** A label is no control. A solid line carries one. A dashed join carries none.
- **Empty / loading / error:** None.

#### Own-concept button

- **Source:** hand-built from tokens.
- **Screen:** [R3-PhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsPicture)
- **Visual:** A text button in `caption`, 144 px wide, on two lines. It stands under the concept header, at the header's left edge and 98 px below the header's top, in the gap over the superset. That leaves 12 px to the line inside the pair. A header with no superset keeps the button in the same place. Its words are X184. Its accessible name is its words and then the concept of the header (L24), so two such buttons in one picture differ for assistive technology.
- **Behavior:** A property that takes its values from its own concept draws no line, and neither does a set inside another set of the same concept. The pair carries this button in their place. Selecting it lists each such property in the preview panel.
- **Empty / loading / error:** None.

#### Line target

- **Source:** hand-built from tokens.
- **Screen:** [R3-GrokBotPropertyTree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GrokBotPropertyTree) shows a relationship selected.
- **Visual:** A clear control, 44 px high, with the accessible name of its line and no words. On a line with a label of its own, the target lies over the label, with the label's left edge and width. On a line with no label, the target is 44 by 44 px. It is centered on the middle of the line's main segment, the one that runs farther than the others. Where it would touch a card, a label, another target or another line, it moves along that segment in steps of 48 px, first toward the segment's start and then toward its end. A segment starts at the end that the line reaches first. In a tree the target of a child's line lies on the segment that enters the child, and the shared trunk has none. The target comes last in the host. The picture "Concept headers only" places its targets by a rule of its own (its entry).
- **Behavior:** A reader selects a line through its target, and Tab reaches each target after the nodes. Selecting opens the preview panel on the line.
- **Empty / loading / error:** None.

#### Count on a card

- **Source:** hand-built from tokens. It belongs to the picture "Concept headers only".
- **Screen:** [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html), state 1 (two counts), state 4 (word's count selected) and state 5 (a card's own-line button selected).
- **Visual:** Under the role caption of a node card, one row for each count the card carries. A count is a text button in `body-small`, 36 px high, in `--text-link`: X252 for lines that leave the card's concept, X253 for lines that arrive at it. Under a count that names what it leaves out stands one line in `caption` and `--text-muted`: X254 or X256 when 5 or fewer concepts in view are left out, or X255 or X257 when none is. The names may run to two lines, so that line takes 32 px. A count with more than 5 concepts left out has no such line. Leaving counts come first, then arriving ones, each in the order SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR. A card whose concept provides values for itself carries the text button X184 under them, as in the picture of a graph, and a card whose concept has itself as an instance carries the text button X258. Each is in `caption`, 36 px high. The card grows by each row it holds, and the rest of the card is as the node card entry says.
- **Behavior:** A count is a toggle button. Its accessible name is the card's concept and then its words (L27). Selecting it gives the cards it stands for the selection tint, `--tone-brand-bg` with the edge `--tone-brand-border`, mutes every other card but its own, and opens the preview panel on the count (B14). The pressed count turns semibold in `--text-body`. X258 and X184 are toggle buttons too, with the accessible names L28 and L24. Selecting one opens the preview panel on the relationships behind it. When a reader unpresses a kind in the foot, that kind's counts, the lines of names under them and its own-line buttons hide, and the card keeps its size and its place.
- **Empty / loading / error:** None of its own. The picture card holds the states.

#### Picture of a graph

- **Source:** hand-built from tokens. It is a layout of the pieces above.
- **Screen:** [R3-GraphPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPicture) shows the whole graph at reading size. [R3-BotTeamPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-BotTeamPicture) shows a tapestry.
- **Visual:** The picture draws pairs. A pair is a concept header over its superset, 96 px apart, so a pair is 240 px high. A header with no superset stands alone. Pairs fill rows from the left in name order. The gutter between columns is 96 px and widens in steps of 16 px. The gutter between rows is 96 px and widens in steps of 40 px. The whole graph has five columns. Every other graph has as many columns as fit: three at 1440 px, two with the preview panel open, one at 760 px.
  - Inside each pair one solid arrow runs from the bottom edge of the header to the top edge of the superset, with the label IS_THE_CONCEPT_FOR beside it.
  - A join attaches to the middle of the left or right edge of a header.
  - A solid line between two supersets, IS_A_SUPERSET_OF, attaches to their bottom edges, on the thirds.
  - Lines run in lanes of the gutters. In a gutter between columns the lanes stand 16 px apart. In a gutter between rows they stand at 36 and 76 px from the top, and every 40 px more in a taller gutter.
  - Lines that end on the same side of one card share the middle of that edge and part at their lanes.
- **Behavior:** The picture draws a dashed line only where no solid line already joins the two pairs. It draws no superset whose concept header is outside the graph in view. A pair that the filter does not match keeps its place and turns muted. On the whole graph the picture draws the line inside every pair, and the lines between pairs for the selected pair only. Inside a tapestry it draws every line. As it opens, it draws no HAS_ELEMENT from a superset to a concept header directly in it. Pressing that type in the foot draws them, and no screen shows that state. On the owner's instance the whole graph holds 92 pairs and 6 headers with no superset. The tapestry physics holds three pairs and one dashed line, and the tapestry bot team holds six pairs and nine dashed lines.

  *Proposed on 2027-01-01, not decided:* under [ADR tapestry-explorer-finish/0018](../../engineering-team/decisions/tapestry-explorer-finish/0018-the-thread-in-a-picture.md), choosing a concept in one of the three pictures of a graph draws a thread from the top of the picture down to that concept, and its card takes a solid outline in the color of the thread. The thread runs along the lines of the picture, from the points they have, with rounder corners. It lies over the lines and under the cards. It is the one line of a picture that curves. In "Concepts with their supersets" the way is the chain of IS_A_SUPERSET_OF down to the concept's superset. In the other two it is the chain of SUBSUMES down to the concept. Where a concept on the way has more than one line arriving, or the chosen one has none, no thread shows and the lines light as they did. "Fit all", a chosen line and a hidden kind have no thread. The last line of the legend names it (X305).

  The owner confirmed four calls of this entry on 2026-12-11 (calls 48, 41, 50 and 12):
  - which lines the whole graph's picture draws as it opens;
  - that a tapestry's picture follows the graph;
  - that the picture leaves out a superset whose concept header is outside the graph in view;
  - how the picture treats HAS_ELEMENT.
- **Empty / loading / error:** None of its own. The picture card holds the states.

#### Tree

- **Source:** hand-built from tokens. It is a layout of the pieces above.
- **Screen:** [R3-CustomNipSetTree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNipSetTree) shows a Set tree. [R3-GrokBotPropertyTree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GrokBotPropertyTree) shows a Property tree.
- **Visual:** One node to a row, with a child indented under its parent. The rows stand 120 px from top to top, so 48 px apart. Each level starts 204 px further right than the one above it. The trunk of a parent is the line that runs down at 156 px from the parent's left edge, from the parent's bottom edge to the middle of its last child. A line of 48 px runs from the trunk into the left edge of each child. Each trunk has one label, 12 px to its right, in the first gap under the parent.
- **Behavior:** The Property tree joins the properties of a concept by IS_A_PROPERTY_OF, and the Set tree joins its sets by IS_A_SUPERSET_OF. The Property tree draws only the nodes that IS_A_PROPERTY_OF joins. The set of properties of a concept has no IS_A_PROPERTY_OF, so the tree leaves it out, and the Core nodes table lists it. The owner confirmed that on 2026-12-11 (call 93). Every direction is the one the graph holds, and the Explorer turns no arrow round. Where the relationship points from each child to the parent, the trunk carries the head and points up. One trunk serves several relationships. So the trunk hides from assistive technology, and each child's own segment carries the name of its relationship. A reader selects a relationship by the segment that enters the child, and a selected line colors that segment and leaves the trunk as it is. The tree draws a node with several parents once, under its first parent. The trunk of each other parent runs on to that node's row and sends its own segment into the node.
- **Empty / loading / error:** None of its own. A concept with only its primary property shows X120 with the link "Open Properties" in place of the Property tree.

#### Main picture of a concept

- **Source:** hand-built from tokens. It is a layout of the pieces above.
- **Screen:** [R3-DogPictureMain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogPictureMain)
- **Visual:** The JSON Schema node stands at the left, the concept header in the middle and the superset below the header. The JSON Schema node carries the role caption "JSON Schema · validation node". The gap between the two top cards holds a label, so it is the label's width plus 16 px: 192 px for IS_THE_JSON_SCHEMA_FOR. The host is 816 by 240 px. A concept with no JSON Schema node draws the header at the left and no first line. A header with no superset draws no second line, and the host is 72 px high.
- **Behavior:** The tab "Pictures" of a concept opens on "Main". Each direction is the one the graph holds.
- **Empty / loading / error:** None of its own. The picture card holds the states.

#### Fit all

- **Source:** hand-built from tokens. It is one plot.
- **Screen:** [R3-GraphPictureAll](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPictureAll)
- **Visual:** Every concept is a small mark with no name. The mark of a header is 56 by 16 px. The mark of its superset is 56 by 12 px and stands 8 px below. A header with no superset is one mark. Columns stand 80 px from left edge to left edge, and rows stand 60 px from top to top. The number of columns is the square root of twice the number of concepts, rounded up. For 98 concepts that gives 14 columns and 7 rows, and a plot of 1096 by 396 px. A mark has one of three looks:

  | The mark | Fill | Edge |
  |---|---|---|
  | The filter does not match it, or no filter is set | `--surface-card` | 1 px `--text-muted` |
  | The filter matches it | `--text-link` | none |
  | Selected | `--text-link` | 2 px `--text-body` |

  The colors are tokens, so the plot follows Dark with no literal. The three looks differ in lightness. The name of the selected concept stands in a band of 24 px under its mark. The plot draws no line, and its marks are no controls. It has one accessible name that says what it shows: "All {n} concepts of {name}, drawn small" (L11). The picture "Concept headers only" has a Fit all of its own, which draws its lines (its entry, PRD D72).
- **Behavior:** Fit all is the second state of the whole graph's picture "Concepts with their supersets". "Fit all" and "Reading size" switch between the two. The picture opens at reading size. The owner confirmed that call on 2026-12-11 (call 48).
- **Empty / loading / error:** None of its own. The picture card holds the states.

#### Concept headers only

- **Source:** hand-built from tokens. It is a layout of the node card, the line, the line target and the count on a card. It draws no line label.
- **Screen:** [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html): the whole graph at reading size in states 1 to 5, at Fit all in states 6 and 7, filtered in state 8, with a kind hidden in state 9, the tapestries bot team and physics in states 10 and 11, and a tapestry with no line at all in state 12, a sample. Each state has Light and Dark, and 1440 and 760 px.
- **Visual:**
  - **Cards.** One node card for each concept header in the graph in view, with its role "concept header" (X183). The picture draws no superset, set, property or element. A card is 72 px high, and more with each row of counts and buttons it holds (Count on a card). A card's top stands on its row's top.
  - **Three kinds of line.** Each line joins two cards and runs from the concept that does it to the other. The kind shows in the dash and the direction, never in color alone (PRD D70). SUBSUMES is solid. HAS_INSTANCE is dotted, dashes of 2 px with gaps of 4 px. PROVIDES_VALUES_FOR is dashed, dashes of 6 px with gaps of 6 px. Every line carries a filled head on its last segment, which points at the concept the line runs to and is never dashed. Its tip stops 1 px short of that card. Every line takes `--text-muted` at 2 px. Lines rules 1 and 2 hold as they stand. Rule 5 holds, and while a concept is selected the lines it does not light take `--border-hairline`. Rule 7 holds, except that a line target may lie over another line where the lanes leave no room (the line target, under Behavior).
  - **Where a line meets a card.** SUBSUMES and HAS_INSTANCE run down, from the bottom edge of the card above to the top edge of the card below. SUBSUMES leaves and enters at a third of the card's width from its left edge, and HAS_INSTANCE at two thirds. PROVIDES_VALUES_FOR runs sideways, from the middle of a side edge to the middle of the side edge of the other card that faces it. Where the two cards stand in one column, it runs from the right edge of one to the right edge of the other, through the gutter on their right. Lines of one kind that leave one card share one trunk until they part, and so do lines of one kind that arrive at one card. On a side edge that carries PROVIDES_VALUES_FOR lines running both ways, a line that runs right there meets the edge at a third of the card's height, and a line that runs left there at two thirds, so that no stub lies on another. So where two such lines join the same two cards, one each way, the line from the card on the left stands at the upper third at both ends and the other at the lower third (PRD D77).
  - **Groups.** Cards that the picture's lines join, directly or through other cards, form a group, and each group is laid out on its own. Here and in the families only the lines the picture draws count: a line that a count folds counts for neither. The group that holds a count stands first, then the others from the largest down, and two of a size in the name order of their first concept. Groups fill rows from the left, each row no wider than the widest group, with 48 px between two groups beyond the gutters at their edges.
  - **Families inside a group.** A card hangs under one parent: the first concept, in name order, that subsumes it by a line the picture draws, or else the first that has it as an instance by one. A family is a parent with every card that hangs under it, drawn as a tree: a card stands centered over its children, which stand in a row under it in name order. A family that provides values for another stands to its left, as does a family with a card that another family's card hangs under through any vertical line. Where those rules make a loop, as when two families provide values for each other, the picture drops the order that closes it and keeps the order of the rest, and every line that runs against the kept order runs right to left. Families with the same place stand one under another, the one holding a count first, then the larger. Every card stands below each concept that subsumes it or has it as an instance by a line the picture draws.
  - **Gutters and lanes.** Cards stand in columns and rows of cells. Lines run in the gutters between them, in lanes 16 px apart, and turn only at right angles. A gutter is 96 px wide or high, or 16 px for each lane it holds plus 16 px where that is more. The gutters at a group's edges are 48 px. In a gutter, a line's lanes fill from the side of the card it turns into. Where a line leaves a card's side and another arrives at the facing card's side at the same height, the leaving line takes the lane nearer its own card, so that the two never share a stub.
  - **The band.** Cards with no line of their own once the counts fold stand last, in a band under the groups, in name order, 48 px apart, five to a row, or one row of all of them when there are fewer (PRD D77). A hairline rule spans the picture 48 px under the groups when the picture draws any line. The band's heading X259 stands 16 px under the rule in `body-small` semibold, and the caption X260 under it in `caption` and `--text-muted` when a count folds any lines. The cards start 72 px under the rule.
  - **Size.** The host is as wide as its widest row of groups, and never narrower than the band: 48 px and then 360 px for each card in its widest row, which makes 1848 px with five. On the owner's instance on 2026-12-19 the whole graph was 5304 by 3856 px, and the box scrolls both ways. A tapestry's picture has no height limit, as the picture card says, and scrolls sideways only where it is wider than the box. On 2026-12-19 the tapestry bot team was 1224 by 456 px, and the tapestry physics 816 by 444 px.
- **Behavior:** B22 gives how the picture behaves.
  - **Selecting a concept** lights its lines: each turns `--text-link` at 3 px and lies over the rest, and every other line turns `--border-hairline`. Every card that no lit line joins draws its name in `--text-muted`. Selecting a line lights that line alone, and its two cards stay as they are. A count lights nothing and tints the cards it stands for (Count on a card).
  - **The line target** of each line is 44 by 44 px, as the line target entry says, with its center on a segment of its line. The lines take their places in the order Tab reaches them (B22). A target tries the line's segments from the longest down, and its first and last segments only after the others where the line has three or more, so a line of one segment carries its target on that segment. On each segment it starts at the middle and moves toward the segment's start and then toward its end, in steps of 48 px. Where no segment gives it a place in steps of 48 px, it tries them all again, in the same order, in steps of 4 px. The first place that touches no card, no other target and no other line wins; failing that, the first that touches no card and no other target. Lanes stand 16 px apart, so in a busy gutter a target lies over the lines beside its own. Where no place is left, an earlier target in its way moves to its next place that leaves room. Its accessible name is L26.
  - **Fit all** shows the same layout, scaled down to the width of the box and never above its own size. Every card is a mark of its own size and place, with the three looks of the Fit all entry, and every line shows, 1 px wide, with no head. A lit line is 2 px in `--text-link`. The name of the selected concept stands in a band of 24 px under its mark, in `caption` size. The plot is one image, its marks and lines are no controls, and its accessible name is L29 (PRD D72).
  - **With no line at all**, the band holds every card and its heading reads X261 in the place of X259, with no rule over it (PRD D74).
- **Empty / loading / error:** None of its own. The picture card holds the states, with X262 for a failure.

### The four reused parts

A builder makes each of these four parts once, and every page that needs one mounts it. They are the screens' share of the principles "Clean modular design" and "Minimal coupling". These rules hold for every part:

- A page mounts a part once and no more.
- A part takes a few named settings from the page that mounts it and reads nothing else from that page.
- A part holds no theme of its own. It takes the appearance from its page.
- A part holds no table and no picture.
- Each part loads on its own (B34).

#### Top bar

- **Source:** hand-built from tokens. It mounts the design system's Wordmark, and it holds the account menu.
- **Screen:** [R3-TopBar](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBar) is the part. [R3-TopBarAdmin](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBarAdmin) shows the role line of an admin.
- **Visual:** A bar 64 px high, counting its 1 px `--border-hairline` line at the bottom, on the ground `--surface-card`. It stays at the top of the window with the stacking order 40. Left to right:
  1. the Wordmark, 24 px high: the black form in Light and the white form in Dark;
  2. the page's name, "Explorer" (X1), in `body` at semibold weight;
  3. the instance's web address in `mono`. Every screen shows the sample host home.tapestry.example;
  4. the role line: "Your instance" (X2) for an instance's owner, "You are an admin here" (X3) for an admin;
  5. a spacer;
  6. the link "Glossary of terms" (X4);
  7. the account button: a plain disc of 44 px in `--surface-muted` with a 1 px `--text-muted` edge and the accessible name "Account menu" (X5). While the menu is open the disc has the selected outline.

  The bar holds no alert, no search box and no key. On the public canvas it holds no person's name, no picture of a person and no host but the sample host. Its settings are the reader's role (owner, admin or none), the menu (closed or open), the appearance (light or dark) and the layout (wide or narrow). The plain disc is the canvas's stand-in, because the canvas is public. In the product the account button is the product's own, as on its other pages. A button that shows initials must pass contrast in Dark, which the design system's Avatar with initials does not. The owner confirmed this reading on 2026-12-11 (call 89).
- **Behavior:** B1 gives the bar. The account button opens the account menu, and the link opens the terms panel. In the narrow layout the bar keeps the Wordmark, "Explorer", the role line and the account button, and the web address and the link move into the account menu (B23). On a refusal the bar shows no role line and keeps the account menu, so a signed-in reader can sign out (B2).
- **Empty / loading / error:** While the Explorer reads the reader's role, the role line is absent. The bar shows no failure. A failure shows in the page.

#### List panel

- **Source:** hand-built from tokens.
- **Screen:** [R3-ContextList](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ContextList) is the part. [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) shows it open on a page.
- **Visual:** A card 256 px wide at the left of the page body, with the accessible name "List of the {table} of {concept}" (L13). Top to bottom:
  1. the head: the name of the table in `body-small` at semibold weight (X191), and the text control "Close" with the accessible name "Close the list";
  2. the panel's own filter box, as wide as the panel, on the ground `--surface-muted`;
  3. the rows, 25 at a time. A row is a link 44 px high that shows its name on one line or two. A longer name ends in "…", and the row's accessible name holds the whole name. A relationship row shows three lines in one link: the node it runs from, the type in `mono`, and the node it runs to;
  4. the row of the page in view: plain text on the selection tint, with the caption "You are here" (X20) under it in `--text-body`;
  5. for a list of more than 25 rows, the pager "Previous 25" and "Next 25" (X192).

  The panel is a list and holds no table. It holds no description, no mark, no count and no second filter. At 760 px it floats over the page at the left, with the shadow `--shadow-lg` and the stacking order 10. In Dark the floating panel adds a 1 px `--text-muted` outline.

  Proposed on 2026-12-30 with [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md): on a page with a left column the panel is as wide as that column and takes its place, so the name and the tabs come back when it closes. In one column it is a sheet under the trail, as wide as the page's content.
- **Behavior:** B14 gives the panel. Proposed on 2026-12-30: only "Show list" opens it, and focus goes to "Close". Closing puts focus on "Show list". Until the owners decide, it opens when a reader opens a name from a table. It lists the rows of that table with the table's filter, sort and page. Choosing another row replaces the last step of the trail. "Close" closes the panel, and the list toggle of the context row opens it again. A reader with no route has no list panel.
- **Empty / loading / error:** While the Explorer reads, the head stays and the caption (X195) stands over five bars, each 208 by 16 px. After a failure the failure panel stands under the head with X43 and "Try again", and "Close" stays. When the panel's filter matches no row, one `body-small` sentence (X193) stands with the secondary button "Clear the filter", and the filter row stays. The sheet [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States) draws the three states side by side.

#### Preview panel

- **Source:** hand-built from tokens.
- **Screen:** [R3-Preview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Preview) is the part. [R3-ConceptsPreview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPreview) shows it open on a page.
- **Visual:** A card 320 px wide at the right of the page body. Top to bottom:
  1. the kind word in `caption`, the name in the class `h4`, and the text control "Close";
  2. the fields, a list of labels and values 12 px apart. A label is `caption` and a value is `body-small`. The panel cuts a description to six lines and "…". A value that is a count is text. A value that is a link carries an underline in running text, or it is a link 44 px high on a line of its own;
  3. for a word, its mark with the first reason;
  4. "Open", the link twin of the filled button. It is the one filled control of the page.

  A preview that lists several relationships gives each one a row with its sentence and a link 44 px high. The panel holds no table, no picture, no JSON viewer, no second filled control and no tabs. At 760 px it floats over the page at the right, as the list panel does at the left.

  Proposed on 2026-12-30: over folded rows (Table card, rule 17), and on the tables of a concept and of a word in one column, the preview is a sheet as wide as the page's content. It opens under the pressed row and covers the rows below it. The window scrolls only as far as it must to show the row and the sheet. Focus goes to "Close", and closing sends it back to the row's "Preview". What the panel holds is the same.

  Proposed on 2026-12-30: beside the page the panel stays in the window as the page scrolls. It stops 16 px under the bar and ends `--space-6` or more above the window's lower edge, and a longer one scrolls inside itself. Where a list of concepts has 700 px or less beside it, the column "Sits under" is not shown until the panel closes.

  Proposed on 2026-12-30: over the page, from 861 to 1023 px, the panel stays in the window in the same way and takes no width from the page. "Close" on a panel beside or over the page gives focus back to the control that opened it, or to the page's heading when that control is gone. Escape closes such a panel only while focus is inside it.

  Proposed on 2026-12-30: what the panel holds is one block, in the same order beside the page, over it and as a sheet:

  1. the kind, the name in a section's size (22 px, 20 px under 700 px) and "Close"; then the tabs, where a preview has them;
  2. for a concept whose place is known, one bar for each concept it sits under, the top one first, and a last bar for the concept itself. The thread over them is the one its row has in the list. For a word of one known concept, two bars and no thread. No other kind has bars;
  3. the reading of "Sits under" as a sentence, with the names in bold and no links;
  4. the other fields, as labels and values;
  5. the counts of a concept and of a set, as figures of 20 px (18 px under 700 px) at the right of their labels. A concept's counts have a line under each label (X304);
  6. "Open".

  In Kilim the block is inverted and its lower right corner is cut where it stands beside the page or over it. The bars lean, and the last has the ground's colour. In Linen the block is a sheet, the bars are lines with the thread beside them, and the last is bold. The ring of a focused tab stands inside the tab.
- **Behavior:** B14 gives the panel and what a preview holds for each kind of thing. The panel opens from "Preview" on a row, or when a reader selects a node or a line in a picture. "Open" leads to the page of the thing (X194). The preview of a dashed join has "Close" and no "Open", and each of its rows links to the page of one relationship. That link reads the property's name, as in "project". In "Concept headers only" the preview of a line, of a count and of an own-line button also has "Close" and no "Open". A line's rows each link to one relationship's page, and the link reads the type as stored, in `mono`, with the accessible name L30. The panel closes on any move to another page.
- **Empty / loading / error:** While the Explorer reads, "Close" stays and the caption (X195) stands over three bars: 160, 286 and 240 px wide, each 16 px high. After a failure the failure panel stands under "Close" with X43 and "Try again". The panel has no empty state.

#### Graph picker

- **Source:** hand-built from tokens.
- **Screen:** [R3-GraphPicker](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPicker) is the part. [R3-PickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOpen) shows it open on a page, and [R3-DarkPickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPickerOpen) shows it in Dark.
- **Visual:** A floating card 560 px wide, `--space-2` under the graph picker button, with the stacking order 30 and the accessible name "Choose a graph" (L14). It holds two panes, each on a basis of 240 px, with a 1 px `--border-hairline` line between them. Rows are 44 px high.
  - **The left pane**, under the title "Kinds of graph" (L12), lists the five kinds of graph (X60), each with its count. "Whole graph" comes first. The kind that the reader points at has the selection tint, and its count is `--text-body`. The graph in view carries the caption "In view" (X66) in `--text-body`.
  - **The right pane** opens with the name of the kind in `body-small` at semibold weight. That name is a plain heading with no hint, and the terms panel explains each kind (T31, T32, T52, T53). Under it the pane lists names only, each a link 44 px high. A pane with nothing to list holds its sentences in `body-small`.

  The picker holds no description, no table, no search box and no picture. At 760 px it takes the full width of the context row, and the panes wrap when the picker is under 480 px wide. In Dark it takes the 1 px `--text-muted` edge of a floating card. With seven tapestries it is 370 px high.
- **Behavior:** B3 gives the picker. Choosing a graph opens that graph's Concepts table and starts a new trail. Esc closes the picker. On the owner's instance the counts are 7 for Tapestry, 0 for Brain, 92 for One concept's own graph and 184 for Other. The product team inferred the counts 92 and 184. A reader cannot choose the last two kinds in the first version, so the right pane shows X62 and X63 and no names. Two calls stand here: that the picker lists no names for those kinds, which the owner confirmed on 2026-12-11 (call 6), and how it files a concept's three graphs under the two kinds, which is the owner's own choice (call 17).
- **Empty / loading / error:** While the Explorer reads, a bar of 24 by 12 px stands in place of each count. It is `--surface-muted`, and `--button-outline` in the kind that the reader points at, which has the selection tint (row 74). The right pane holds the caption over three bars. The caption reads "Reading the list of graphs…" (X195). After a failure the strip form of the failure panel stands in the right pane with X44 and "Try again". The left pane stays, and so does the graph in view. With nothing to list, the right pane holds its sentence: X61 for Brain, and X64 or X65 elsewhere.

### Pieces that only the canvas holds

Two pieces serve the design canvas alone. The product has neither.

#### Before-and-after strip

- **Source:** mounted Card, with hand-built content. The canvas alone holds it.
- **Screen:** [R3-TrailRules](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TrailRules)
- **Visual:** A mounted card with `--space-4` of padding. It holds the name of an action in the class `h4`, then the word "Before" (L2) with a trail, then the word "After" (L3) with a trail. The two words are `body-small` at semibold weight. The screen holds nine strips in one column, `--space-4` apart.
- **Behavior:** Each strip shows one trail rule of B13 as a still: the trail before an action and the trail after it. The names of the nine actions are X216 to X224. A strip is no page, and its trail leads nowhere.
- **Empty / loading / error:** None.

#### Sheet blocks

- **Source:** hand-built from tokens. The canvas alone holds them.
- **Screen:** [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States), [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) and [R3-Addresses](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Addresses)
- **Visual:** A sheet is a list of sections. It opens with a head: a title and one sentence. A section holds specimen rows. A specimen row names a thing and shows it. A specimen of a mark, a tag or a skeleton bar stands on a card. A Dark panel inside a Light sheet shows a specimen in both appearances side by side.
- **Behavior:** The sheets collect looks that no page shows together. R3-States draws the focus outline and the pointed-at wash once each, as stills, and no other screen draws them. R3-States also draws the reading state, the failed state and the empty state of a table, of a card and of a panel side by side. R3-Addresses lists the forms of an address with the sample host and the sample key.
- **Empty / loading / error:** None.

## Gaps in the design system

The Explorer uses the Brainstorm design system first. A builder mounts a piece of the design system where that piece meets the rules of this guide. Where a piece falls short, the builder makes the piece by hand from the design system's tokens. This section lists every such piece with its reason. The owner can then see what the Explorer adds beside the design system, and the people who keep the design system can see what to fix.

The contrast figures for tokens come from the tables under "Contrast". The figures for a piece's own fixed colors come from sums that the product team made when it reviewed the design system's pieces. The contrast script of this guide did not run those sums again.

### What the Explorer builds by hand, and why

| # | The Explorer needs | The design system offers | Why that does not serve | What the Explorer builds |
|---|---|---|---|---|
| 1 | Tabs that are links | Tabs | Its unselected labels measure 4.40:1 on a Light card, under 4.5:1. It draws buttons, and a tab here opens another page. | The entry Tabs |
| 2 | A search box and a filter box | Input | It is 36 px high, under the 44 px control height. Its ground is transparent. Its hairline edge measures 1.41:1, under 3:1. | The entry Input with its label |
| 3 | A menu button for "Seen from" | Select | It has the same height, ground and edge as Input. | The switch, in the entry Title block |
| 4 | A card round a table | Card | The design canvas lets no mounted piece wrap a table. | The table card, the field list, the compared card and the picture card, each with the Card's own values |
| 5 | A failure panel | Alert | The text of its forms `success`, `warning` and `destructive` measures about 2:1 on a Dark card. Its form `info` is cyan, a second accent. | The entry Failure panel |
| 6 | The three marks | Badge and Chip | Badge fails contrast in Dark in its forms `success` and `warning`. The neutral Chip measures 3.91:1 in Light. Neither has a solid form for Fails. | The entry The three marks |
| 7 | A square tag for a stored label | Chip | Chip is a pill, and the Explorer keeps the pill shape for the marks. | The entry Square tag |
| 8 | A block for nothing to show | EmptyState | Its title measures 2.6:1 to 2.9:1 in Dark. It draws a purple disc with a glow. | The entry Nothing to show |
| 9 | A hint | Tooltip | It measures 3.6:1 in Dark. A still screen cannot draw it open. | The entry Term button and hint |
| 10 | A visible label for an input | Label | It measures 2.6:1 to 2.9:1 in Dark. | A label element in the class `body-small` |
| 11 | A skeleton with its caption | Skeleton | The caption has to stand with the bars, and the bars have to hide from assistive technology. The piece offers neither. A bar measures 1.14:1 in Light and 1.36:1 in Dark on a card, so a bar is decoration. | The entry Skeleton with its caption |
| 12 | Floating panels and menus | Dialog. The design system has no menu and no popover. | Dialog fixes itself to the window and lays a black scrim over everything under it. | The hint, the terms panel, the search panel, the account menu and the graph picker |
| 13 | An account button with no person in it | Avatar, FacePile and NameList | Each shows a person's name or picture, and the canvas is public. Avatar with initials measures 2.8:1 in Dark. | A plain disc on the canvas, in the entry Top bar |
| 14 | A focus outline in the accent | A cyan focus ring | It measures 1.45:1 on a Light card, under 3:1. | A 2 px outline in `--text-link`. A still screen shows no focus, so the sheet R3-States draws the outline once. |
| 15 | Pictograms | No pictogram piece among its components. Its helper for pictograms needs an icon kit. | The design guardrail bans icon kits. | Words, and five shapes drawn by hand |
| 16 | A button that is a link | Button | It is a button element, and a button inside a link swallows the press. | The link twins, in the entry Button and its link twin |
| 17 | A quiet text button, 44 px high | Button in its forms `link` and `ghost` and its sizes `sm` and `icon` | `link`, `sm` and `icon` are under 44 px high. `ghost` takes the body color, against the one-accent rule. | The entry Text button and text link |
| 18 | A choice that is pressed or unpressed | Checkbox, Switch and Chip | Checkbox is a plain element with a role added. A choice here filters a table, and the three pieces are made for a setting. | The entry Choice button |
| 19 | A data table | Nothing | The design system has no table piece. | The entry Table card: a plain table in the design system's tokens |
| 20 | Tokens for the control height, line widths, the sizes of panels, inputs, rows and marks, and the stacking order | Nothing | No token of the design system names 44 px, a line width or a stacking order. | The Explorer's own tokens, under "Design tokens" |
| 21 | A line color for pictures on the design canvas | Tokens only | On the canvas the head of a line takes its color from an attribute, and an attribute cannot read a token. | On the canvas, four hex values equal to `--text-muted` and `--text-link`. In the product a line takes the two tokens. |
| 22 | Quiet text on the page ground | `--text-muted` | It measures 4.50:1 on the Light page ground, which leaves no margin. | `--text-body` everywhere but on a card |
| 23 | Role aliases that follow Dark on one part of a page | `--surface-page` and six more | They follow Dark only when the root element of the page carries it. | Each Dark screen of the canvas declares the seven aliases again |
| 24 | One meaning for a spacing name | `--space-4` and others | The first stylesheet and the design system's notes give 4 px. The second stylesheet gives 16 px, and its value holds on a page. | The first block under "Design tokens", with the note "One name, two values" |
| 25 | An edge that a reader can see on a failure panel | `--tone-red-border` | Over the panel's fill it measures 1.45:1 in Light and 1.48:1 in Dark against a card, so the edge is decoration. | The panel keeps the token. Its title and its role carry the state. |
| 26 | No motion | Button and Card | Each carries the design system's own 180 ms change on hover. | The Explorer mounts both as they are. No hand-built piece moves. |

Four of these reasons are limits of the design canvas: row 4, the second reason of row 9, row 21 and row 23. Engineering decides, when it builds, whether the product can mount the design system's piece in those places. For row 21, engineering decides how a line and its head take `--text-muted` and `--text-link`. Where the product sets Dark on the root element of a page, the seven aliases follow, and a builder declares nothing again.

Every other reason is a rule of this guide or a fault of the design system: a contrast limit, the 44 px control height, the one accent, the ban on icon kits, no motion, a missing token, a name with two values, or what the piece is for.

### Pieces mounted from the design system

| Piece | Where the Explorer uses it |
|---|---|
| Button in its form `primary` | The one filled control of a page: "Sign in" on the refusal of a reader who is signed out. |
| Button in its form `secondary` | "Try again"; "View" and "Hide" on a stored place card; "Clear the filter". |
| Card | The cards of a concept's overview, the card "Validation nodes", the stored place cards and the list of the results page. On the canvas it also holds the strips of R3-TrailRules and the sections of a sheet. |
| Wordmark, in its black form and its white form | The top bar. |
| The type classes `h2`, `h4`, `body`, `body-small`, `caption` and `mono` | Every text. |
| The tokens | Every color, space, radius and shadow. |
| The Card's own values | The hand-built card round a table, and every floating card. |

"Open" in the preview panel has the look of the filled Button. It is a link, so a builder makes it by hand as a twin of the Button.

### The clash over icon kits, for the owner

Three rules meet here, and they disagree.

1. The brief says to use the Brainstorm design system.
2. The design system's notes say that its interface pictograms come from an icon kit.
3. The product team's design guardrail bans icon kits.

The guardrail binds the design step, so the screens use no icon kit. Words name every action, and a builder draws five shapes by hand: the disclosure triangle, the graph mark and the shapes of the three marks. The product's own account menu shows pictograms, and the Explorer's drawing of that menu shows words in their place.

The owner decided this on 2026-12-11: the guardrail stands, and words stand where pictograms would stand (call 10, PRD D57).

A second point goes to the owner with the first. The brief says to use the design system's real components where it has them, and the design system's own notes ask the same of a builder. The Explorer builds by hand several pieces that the design system provides: rows 1 to 13 and 16 to 18 of the table above. Each row gives the figure or the rule that the piece fails. The focus outline in the accent, row 14, belongs to the same point.

The owner had three choices:

- accept the hand-built pieces and the outline, as gaps to fix in the design system later;
- have a builder mount the design system's pieces as they are, and accept their faults;
- have the design system fixed first, so that the Explorer can mount its pieces.

The owner chose the first on 2026-12-11: the hand-built pieces and the outline stand, as gaps to fix in the design system later (calls 69, 70 and 78, PRD D57).

## The layout of the Explorer, and how a reader moves

Every screen of the Explorer shares one frame, and a reader moves by opening names. This section gives the frame and the behaviors that move a reader.

### The frame

**B1 · Frame.**

The top bar is one shared part. Every page mounts it. Left to right it holds:

1. the Brainstorm wordmark;
2. the page's name, "Explorer" (X1);
3. the instance's web address as plain text. Every screen shows the sample home.tapestry.example;
4. the role line: "Your instance" (X2) for an instance's owner, "You are an admin here" (X3) for an admin. While the Explorer reads the reader's role, the line is absent;
5. the link "Glossary of terms" (X4), which opens the terms panel, in a later phase (PRD D58);
6. the account button, a plain disc on the canvas, with the accessible name "Account menu" (X5). It opens the account menu.

No alert sits in the top bar. A failure shows in the page.

The terms panel lists every term of the Explorer in a fixed order, each with its sentence and, where the term has one, an example from this graph. Its first line is X7: "The Explorer only reads. It changes nothing in the graph. You change your graph on the product's other pages, or an agent does." A term whose example the graph does not hold reads "None in this graph yet." (T-none) in the example's place. The panel floats over the right side of the page, and "Close" closes it.

A term with a hint is a button that shows the term with a dotted underline. Pressing it or pointing at it opens the hint, and Esc closes it. The hint holds the term's sentence, then "Example: " (X19) and the example where the term has one. Hints stand on these labels: every column heading that is a term; "Seen from"; "Validation nodes"; the tier name in a tier line; the three marks in the Elements filter; "Word types, from this word's own JSON"; "tapestryKey"; the names of the three places in Advanced; "Author on record"; "In by". The name of a kind at the head of the graph picker's right pane is a plain heading with no hint (B3).

The account menu is the product's own menu. Its entries keep the product's spelling. Top to bottom:

1. the identity header. On the canvas it shows the role, "Owner" or "Admin", and nothing else: no name, no picture, no key;
2. "Searching as", with two choices: "House" and "My WoT". Under it, on the Explorer only, stands the caption X6: "The Explorer shows everything this graph holds, whichever you choose.";
   On the Explorer only, the group "Firmware safety" follows: its switch, the line under it, and for an admin the line that only the owner can change it (CH320 to CH322; design addition, 2026-12-20);
3. seven personal links: "My Profile", "My Assistant's Profile", "My Treasure Map", "My Assistants", "My Trusted Agents", "Dictionaries", "Dictionary";
4. the destination links: "Brainstorm Landing Page", "Tapestry Dashboard", "Explorer", "Legacy Dashboard", "Reading Views (experimental)". "Explorer" is the one new entry. It sits after "Tapestry Dashboard", and only an instance's owner or an admin sees it;
5. two account links: "Account Setup", "Assistant Management";
6. "Appearance", with three choices: "System", "Light", "Dark". "System" follows the device and has no look of its own;
7. "Your pins", "Settings", "Sign out".

On the canvas, words stand where the menu's own pictograms are. In the product the identity header and the account button are the product's own, as on its other pages. The canvas shows the role alone and a plain disc because it is public.

Proposed on 2026-12-30: the context row is the second row of the bar. Left to right it holds:

1. the tabs of the graph (X172);
2. the graph picker button. It reads "Whole graph" (X8), or "Tapestry: {tapestry}" (X9) inside a tapestry. Inside a tapestry the link "Whole graph" stands beside it and leads back to the whole graph;
3. the search box with its visible label: "Search the whole graph" (X10), or "Search the tapestry {tapestry}" (X11) inside a tapestry (B15). The box has no placeholder text.

The trail (B13) and the button "Copy link" (X13) stand at the top of the left column. On a page with no left column they stand in one line above the content, and the list toggle, "Show list" or "Hide list" (X16), stands after them. The toggle shows only when the route holds a table step (B14).

Under the context row stands the notice line of B28, when it applies. The list panel opens at the left of the page body and the preview panel at the right (B14). The page body follows.

Screens: R3-TopBar is the part. R3-TopBarMenu and R3-DarkTopBarMenu draw the account menu open. R3-TopBarAdmin draws the role line of an admin. R3-Terms draws the terms panel. R3-Hint draws a hint open.

**B2 · Refusal and the role check.**

- While the Explorer reads who the reader is, the page shows the top bar and "Checking who is signed in…" (X21). Nothing of the graph loads first. If that read fails, the page shows "The Explorer could not check who is signed in." (X212) with the button "Try again".
- A reader who is signed in and is neither the instance's owner nor an admin sees a refusal of three lines. The title is X22: "Only the owner or an admin can open the Explorer on {host}." The second line names the account. In the product it reads "You are signed in as {account name}." (X24). On the canvas it reads "You are signed in with a public key that starts {8 characters}." (X23), with a declared sample key, because the canvas is public. The third line, X25, says what to do: sign in as the instance's owner or an admin, or ask the instance's owner to add the reader as an admin. It ends with the fact that the same address opens the same page afterwards.
- A reader who is signed out sees the title X26, "Sign in as the owner or an admin to open the Explorer on {host}.", the line X27, "This address opens the same page after you sign in.", and the button "Sign in" (X28). It is the one filled button of the page.
- A refusal shows the top bar only: no picker, no trail, no search, and no name of the thing the address asked for. The top bar keeps the account menu, so a signed-in reader can sign out. It shows no role line.
- A reader who is signed out during a visit gets a panel in the page: "You are signed out. Sign in again and you will come back to this page." (X29), with the button "Sign in" (X28). The two stand alone in the main area, in the look of the refusal for a reader who is signed out: the top bar shows no role line, and the context row goes. After sign-in the same address opens. No screen draws this state.
- Sign-in itself is the product's existing one. No screen draws it.

Screens: R3-Refused, R3-RefusedSignedOut, R3-DarkRefused.

**B3 · Graph picker.**

The graph picker is a floating panel with two panes. The left pane lists five kinds, each with its count: "Whole graph", "Tapestry", "Brain", "One concept's own graph", "Other" (X60). "Whole graph" comes first. The graph in view carries "In view" (X66). The right pane shows the names of the kind the reader points at. It opens with that kind's name as a plain heading with no hint. The terms panel explains each kind (T30, T31, T32, T52, T53).

| Kind | Count on the owner's instance | Right pane |
|---|---|---|
| Whole graph | none | Choosing it opens the whole graph. |
| Tapestry | 7 | Seven names in name order, each a link: bot team, firmware, infinite harness, physics, tapestry protocol, test ontology, validation. A graph with no tapestry reads "This graph holds no tapestry yet." (X65). |
| Brain | 0 | "No brains yet." (X61) |
| One concept's own graph | 92 (inferred) | "You cannot choose these yet." (X62), then "A concept's page shows its own graphs under Core nodes and Pictures." (X63). No names. |
| Other | 184 (inferred) | X62 and X63. No names. With a count of 0 the pane reads "No other graphs in this instance." (X64). |

- Under its head the right pane lists names only. It draws no description.
- Choosing a graph opens that graph's Concepts table and starts a new trail (B13 f).
- Esc closes the panel.
- The counts 92 and 184 follow decision 8 of the discovery brief, as the domain document applies it. The concept graph of a concept is "One concept's own graph". Its property tree graph and its core nodes graph are "Other". No saved read gives either count, so both are inferred. The last section of this guide lists the filing as call 17, which is the owner's own choice.
- The picker loads on its own. B34 gives its three states.

Screens: R3-GraphPicker is the part. R3-PickerOpen, R3-PickerBrain, R3-PickerOther and R3-DarkPickerOpen draw it open.

**B15 · Search.**

- The search box has a visible label. No one-key shortcut moves focus to it. On the not-found page the link "Search the whole graph" (X51) puts the cursor in it, with nothing typed (P14, PRD D56). That is a press, not a key.
- Typing two or more characters shows up to eight results in a floating panel. With fewer characters the panel reads "Type two or more characters." (X56). The last line of the panel is the link "Open the results page" (X213).
- The arrow keys move the marked result. Enter with a result marked opens it. Enter with none marked opens the results page. Esc closes the panel.
- Search matches a whole word or the start of a word, in names, descriptions and field values. "geon" finds "Geon / 4-geon" and "geons". The screens draw a match at the start of a word only. No screen draws a match in the middle of a word.
- Results are words and concepts. A concept and its concept header are one result, the concept. Each node is one result and shows once. Search does not look in tag nodes, change entries, person nodes, placeholders or nodes outside every concept (B20, PRD D53). The Nodes table and a tapestryKey find those. A concept header with no superset is a row of the Concepts table, so search still finds it as a concept (B30).
- Search keeps to the graph in view. Inside a tapestry it returns nothing outside the tapestry.
- One limit of today's search stays. Where a word's JSON sits in the Tapestry LMDB and no longer in the graph, search finds that word by its name and description only. No screen draws this.
- Each result shows four things: the name as a link, its kind line, "Found in: {places}" (X54), and the passage with the found term semibold and underlined. A term found in several places lists each place: "Found in: Description, definition, aliases".
- Order: matches in a name come first, then matches in a description, then matches in a field.
- A pasted tapestryKey, or the text "tapestry:" followed by a key, gives one first result: "Open the node with this tapestryKey" (X55). A key that names nothing gives the not-found state (P14). A key that names a node outside the tapestry in view follows B28.
- A result opens with no route (B25).
- The results page (P12) holds the same rows, paged at 25. It has no "Preview" on its rows and no list toggle. Its address carries the typed words. Its trail reads graph › Search “{words}”.
- The search panel and the results page load on their own. While the Explorer searches they read "Searching {graph}…" (X57). When the search fails they read X42. When nothing matches they read X58, and inside a tapestry the link "Search the whole graph" (X59) follows. B34 gives the three states.

Screens: R3-SearchOpen, R3-SearchResults, R3-SearchKey, R3-SearchNothing, R3-PhysicsSearch.

**B14 · The two panels, and what a preview holds.**

The list panel, at the left:

- It opens when the reader opens a name from a table. It lists the rows of the last table step in the route.
- It stays while the reader moves along that table's rows. It keeps the table's filter, sort and page.
- Its head names the table in the form "{concept} · {table} · {choice}" (X191), as in "dog · Elements · Fails". The choice shows only when a filter choice is on. The panel shows 25 rows at a time with "Previous 25" and "Next 25" (X192), and it has its own filter box.
- A row shows the name on up to two lines. A relationship row shows the node it runs from, the type and the node it runs to on three lines.
- The row of the page in view carries "You are here" (X20). Choosing another row replaces the last step of the trail. It keeps the reader's tab when the new page has that tab.
- The toggle "Show list" or "Hide list" shows whenever the route holds a table step. It is absent in Advanced, on the results page and on the tables themselves.
- The panel has a close control beside its head. The toggle opens it again.
- A reader with no route has no list panel.
- A shared link opens with the panel closed, and the toggle shows.

The preview panel, at the right:

- It opens from "Preview" (X69) on a row, or when the reader selects a node or a line in a picture.
- It shows a short summary by kind, with the link "Open" and the button "Close" (X194). "Open" leads to the thing's page.
- It closes on any move to another page.

Both panels are closed on an address opened fresh, and neither is part of the address. With both open, the cells of a table wrap (Proposed on 2026-12-30). In a window between 760 and 1280 px wide, a panel opens over the page whenever the page would keep less than 640 px beside it. Proposed on 2026-12-30: over the folded rows of the concepts page the preview opens under the pressed row (Preview panel). Each panel loads on its own (B34).

| The thing in the preview | The preview holds |
|---|---|
| a concept | its bars, the reading of "Sits under", "Names", the description (six lines), the three counts (order proposed on 2026-12-30) |
| a concept header with no superset | "No superset in this graph" (X92) and the line X100 |
| a word | its kind line, its description, the mark for the concept of the table it came from with the first reason, "Directly in these sets" |
| a set | "Sits inside", the count of elements directly in it, the count of sets inside it |
| a property | "JSON type", "Required", "Takes its values from" |
| a relationship | "From", the type, "To", and the plain sentence for the type where one exists |
| a tag node | "Type", the first 300 characters of the value, "Belongs to" |
| a change entry | "When", "Operation", how many nodes it touched |
| a person node | the public key, cut to 8 characters |
| a placeholder | "Stands for" |
| a pair selected in a graph's picture | the same as a concept |
| a dashed line selected in a graph's picture | each relationship behind the line, one row each: its plain sentence and a link to its page. Inside a tapestry each row adds one line of X187 |
| the button "Takes values from itself" (X184), selected | each property, one row each, with its plain sentence. In "Concept headers only" the button's accessible name L24 is the title, and each property is a link |
| a concept selected in "Concept headers only" | the same as a concept, then the block "Its lines in this picture" (X265): a label for each kind of line the concept has, leaving and arriving, with the names of the concepts at the other end, each a link. Where a count folds that kind, X267 stands in the place of the names. With no line, X266 |
| a line selected in "Concept headers only" | the title X264, the line's plain sentence (RT14 to RT17), then "Behind this line" (X268): each relationship that makes the line, one row each, with its type as a link and its plain sentence (RT1 to RT4). For SUBSUMES that is each IS_A_SUPERSET_OF on the route, for HAS_INSTANCE the route and its HAS_ELEMENT, for PROVIDES_VALUES_FOR each ENUMERATES. Where several routes make one line, each shows |
| a count selected in "Concept headers only" | the count's accessible name L27 as the title, the line of names under it where the card shows one, then every concept the count stands for, in name order, one row each, as a link |
| the button "Has itself as an instance" (X258), selected | the button's accessible name L28 as the title, then each HAS_ELEMENT that makes the line, one row each: its type as a link, named by L30, and its plain sentence (RT4) |

No screen draws the description of the tapestry test ontology in a preview. The stored text is a test string.

Screens: R3-ContextList and R3-Preview are the two parts. R3-DecentralizedLists and R3-DecentralizedListsWritten draw the list panel open. R3-ConceptsPreview, R3-GraphPicture, R3-BotTeamPicture, R3-DogPictureMain and R3-GrokBotPropertyTree draw the preview panel open.

### What a name opens

**B25 · What a name opens.**

- A concept's name in the Concepts table, in the trail or in a picture opens the concept's overview.
- A name in any other table opens that node's own page.
- A concept header listed as an element opens as a word, seen from the concept whose table it was in. The page carries the link "Open the concept **{concept}**" (X158). Real case: the one element of the concept dog breed is the concept header irish setter.
- A set, a property, a JSON Schema node and a graph node open their word page, seen from the concept of their kind, with the block "Part of the concept **{concept}**" (X146, B17).
- A Nodes table row and a search result open with no route.
- In a Relationships table the type opens the relationship's page, and each end opens that node's page.

**B16 · Opening a node by its key.**

- The short address of a node holds its tapestryKey alone (B24). It opens the node's page with no route.
- Advanced shows the row "Address of this node" with the short address in mono and the button "Copy link". Under it stands the line X200: "Only the owner and the admins of this instance can open this link."
- A person hands that link to another person. An agent or a tool hands it to a person and opens no page itself.
- The form of the link, for the people who run agents and tools: the instance's web address, then the Explorer's path for a node, then the node's tapestryKey. In the proposed spelling of B24 that is home.tapestry.example/explorer/node/{tapestryKey}. An agent or a tool that holds a node's tapestryKey can write this link with no other read. No screen of the first version shows this form to an agent or a tool. The approved scope asks the first version to say where an agent or a tool can read it. The design leaves that place to the requirements document of the next phase, and the last section of this guide lists it as a call.

Screens: R3-SearchKey, R3-WordNoRoute, R3-AdvancedNeo4j, R3-NotFound.

### Addresses

**B24 · Addresses.**

Every screen has its own address. Two forms open the same page.

The short form is the node's tapestryKey alone. It opens with no route (B13 f, B11).

The full form is what the browser shows. It carries:

- the graph in view;
- the page: a concept or a node by its tapestryKey, a relationship by its type and the tapestryKeys of its two ends;
- the tab; under "Pictures", which picture; in Advanced, which tab;
- the concept a word is seen from;
- for a table: its filter text, its filter choice, its sort and its page;
- for the results page: the search words;
- the route.

The route is an ordered list of steps. A node step is its tapestryKey. A table step is one short word: concepts, nodes, elements, sets, properties, core, relationships, pictures. The address carries a route longer than twelve steps as its first two and its last ten.

The address does not carry: the two panels, an open hint, the terms panel, an opened row, the viewer of Advanced, or a picture's zoom, position and selection.

On opening an address:

- the Explorer drops a step whose node the graph no longer holds;
- when the graph no longer joins the word to the concept it was seen from, the page falls back to B11, and the Explorer rewrites the address;
- a page whose own node is gone shows the not-found state (P14);
- an address the Explorer cannot read opens the node it names with no route, or the not-found state;
- inside a tapestry, an address that names a node the tapestry does not hold follows B28.

The browser's Back returns to the address before, trail included. The switch and a change of tab each add a history entry and no trail step.

The sheet R3-Addresses shows each form as one line in mono with the state it opens. An address on the canvas has no scheme and starts at home.tapestry.example. The spelling below is a design proposal, and engineering sets the final spelling. What each form carries binds.

| Form | One line | It opens |
|---|---|---|
| short | home.tapestry.example/explorer/node/{tapestryKey} | the node's page, with no route |
| a table | home.tapestry.example/explorer/concepts?graph=whole&choice=outside&filter=phys&page=2 | the Concepts table of the whole graph, filtered, on page 2 |
| a concept's tab | home.tapestry.example/explorer/concept/{tapestryKey}?graph=whole&tab=elements&choice=fails&route=concepts,{tapestryKey} | a concept's Elements, with the choice “Fails” |
| a word with its route | home.tapestry.example/explorer/node/{tapestryKey}?graph=whole&from={tapestryKey}&route=concepts,{tapestryKey},elements,{tapestryKey} | a word, seen from a named concept, with the trail the reader took |
| a picture | home.tapestry.example/explorer/concept/{tapestryKey}?tab=pictures&picture=set-tree | a concept's Set tree |
| Advanced | home.tapestry.example/explorer/node/{tapestryKey}?advanced=stored | a word's Stored JSON |
| a relationship | home.tapestry.example/explorer/relationship/{TYPE}/{tapestryKey}/{tapestryKey} | a relationship's page |
| the results page in a tapestry | home.tapestry.example/explorer/search?graph={tapestryKey}&q=random+walk | results for “random walk” inside a tapestry |

A graph's Picture tab carries which of its two pictures is in view, as a concept's tab "Pictures" does. "Concept headers only" adds `picture=headers` to the tab's address, and an address with no picture opens "Concepts with their supersets". The sheet R3-Addresses draws no line for it.

### The trail

**B13 · The trail.**

The trail is the route the reader took. A step is the graph in view, a table or a node. Opening a name from a table adds two steps: the table and the node. The trail is a navigation landmark with the accessible name "Where you are" (X12), and a screen reader skips its separators.

- (a) A link to something already in the trail takes the reader back to that step and drops the later ones.
- (b) Opening anything else from the page adds a step.
- (c) Choosing a row of the list panel replaces the last step.
- (d) The switch changes no step.
- (e) A trail of more than six steps shows the first two and the last three, with the button "… {n} more" (X17) between them. Pressing the button shows the hidden steps in its place, and the trail stays whole until another page opens.
- (f) With no route the Explorer builds the trail from where the thing sits, by the table below. A search result, a Nodes table row, a pasted tapestryKey, a short address and a change of the graph in view each start a new trail this way.
- (g) A tab changes no step.
- (h) Advanced is no step. "Back to {name}" returns.
- (i) The same node reached a second way is a new step, unless rule (a) applies.

| The thing, opened with no route | Its trail |
|---|---|
| a concept | graph › Concepts › {concept} |
| an element | graph › Concepts › {the concept B11 picks} › Elements › {word} |
| a superset or a set | graph › Concepts › {the concept it is a set of} › Sets › {set} |
| a property | graph › Concepts › {the concept it is a property of} › Properties › {property} |
| a JSON Schema node, a primary property, a concept header as a word, or another core node | graph › Concepts › {its concept} › Core nodes › {node} |
| a relationship | the trail of the node it runs from, then › Relationships › {type} |
| a node outside every concept, a tag node, a change entry, a person node, a placeholder | graph › Nodes › {the thing} |
| the results page | graph › Search “{words}” |

- "graph" stands for "Whole graph" or the tapestry's name.
- For a part of a concept the trail runs through the concept it is a part of, and B25 picks the concept it is seen from. The two differ. Real case: reportsTo has the trail grok bot › Properties › reportsTo, and the page shows it seen from the concept property.
- The trail cuts a step's name longer than 32 characters in the middle. It keeps whole words: at most 14 characters from the start of the name, then " … ", then at most 16 characters from its end. "superset for the concept of physics manuscripts" reads "superset for … manuscripts", and "superset for the concept of physics documents" reads "superset for … documents". So two steps whose names share their first words stay apart. The owner confirmed the middle cut on 2026-12-11 (call 91).
- A cut step that is a link carries the whole name as its accessible name. The last step is the page in view: a plain span that tells assistive technology it is the current page and reads its cut form when its name is cut. The page's main heading holds its whole name.
- A concept header opened as a word reads its concept's name twice: "tag › Core nodes › tag" on R3-StoredTwoTags. The first step is the concept, and the last is its header node, as the table above gives for a concept header as a word. The owner confirmed this reading on 2026-12-11 (call 95).
- A step's name can arrive after the page. Until then the step shows its key cut to 8 characters.
- Where the address dropped steps (B24), the trail shows "… earlier steps not kept" (X18) in their place.

The screen R3-TrailRules draws the nine rules as before-and-after strips of the real context row. Each strip carries the name of its action only. The screen holds no rule text.

| Rule | The action on the strip | Trail before | Trail after |
|---|---|---|---|
| (a) | Choose “dog” in the trail | Whole graph › Concepts › dog › Elements › Rover | Whole graph › Concepts › dog |
| (b) | Open “Rover” from the Elements table | Whole graph › Concepts › dog | Whole graph › Concepts › dog › Elements › Rover |
| (c) | Choose another row in the list panel | Whole graph › Concepts › custom nip › Elements › Decentralized Lists | Whole graph › Concepts › custom nip › Elements › Decentralized Concepts |
| (d) | Change “Seen from” | Whole graph › Concepts › custom nip › Elements › Decentralized Lists | the same trail |
| (e) | Open one more node from a trail of six steps | Whole graph › Concepts › dog › Elements › Rover › JSON schema … concept of dogs | Whole graph › Concepts › “… 2 more” › Rover › JSON schema … concept of dogs › primary … concept of dogs |
| (f) | Open a node by its tapestryKey | Whole graph › Concepts › custom nip | Whole graph › Concepts › dog › Elements › Rover |
| (g) | Choose the tab “Elements” | Whole graph › Concepts › dog | the same trail |
| (h) | Open “Advanced” | Whole graph › Concepts › dog › Elements › Rover | the same trail |
| (i) | Open Rover's validation node | Whole graph › Concepts › dog › Elements › Rover | Whole graph › Concepts › dog › Elements › Rover › JSON schema … concept of dogs |

The strips cut each name over 32 characters by the rule above, so rows (e) and (i) give the cut forms. "JSON schema … concept of dogs" stands for "JSON schema for the concept of dogs", and "primary … concept of dogs" for "primary property for the concept of dogs".

### "Seen from"

**B11 · "Seen from": which concept, and the order of the switch.**

A word can be an element of several concepts. Each concept can have its own section in the word's JSON. "Seen from" says which concept's section, JSON Schema and mark the page shows. A word with several concepts carries the switch, a menu button labeled "Seen from: {concept}" (X124). A word with one concept carries a line in its place: "Seen from the concept **{concept}**. The graph joins this word to no other concept." (X125). The switch offers only the concepts the graph joins the word to.

- A word opened from a concept's table, list panel or picture opens seen from that concept, whatever more specific concept also reaches it.
- A word opened from a set's page opens seen from the concept that set belongs to.
- A word opened any other way has no route. It opens seen from the first concept of the order below. That covers a link in another word, the Nodes table, a search result and a tapestryKey.
- The order of the switch is most specific first. A concept that sits under another comes before it. A word with several chains lists the chains by the name of their most specific concept, and each chain runs most specific first.
- The switch never changes the trail. It changes the address.
- A step of the trail keeps the concept its word was seen from. Going back to that step shows the word seen from that concept.
- Inside a tapestry the switch lists every concept the graph joins the word to. A concept the tapestry does not hold comes last with the caption "outside {tapestry}" (X68). Choosing it follows B28.
- Real case: Decentralized Lists, opened from the Elements of the concept custom nip, opens seen from the concept custom nip. The switch offers nostrhub nip, custom nip and written content.

Screens: R3-DecentralizedLists draws the switch open. R3-DecentralizedListsWritten draws the page after the switch. R3-Rover draws the line X125. R3-Hint draws the hint on "Seen from".

### The edge of the graph in view

**B28 · The edge of the graph in view.**

- Inside a tapestry, a link to a node the tapestry does not hold stays a link. A link by key of this kind carries the caption "outside {tapestry}" (X241, B12).
- Opening it changes the graph in view to the whole graph. The picker button changes to "Whole graph". The trail gains the step. One line under the trail says so, X67: "{name} is not in {tapestry}. You are reading the whole graph now. Back to {tapestry}." The words "Back to {tapestry}" are a link.
- "Back to {tapestry}" returns to the page the reader left, inside the tapestry.
- The same line shows when an address or a pasted tapestryKey names a node that the tapestry does not hold and the whole graph does.
- Search keeps to the graph in view. With nothing found inside a tapestry, the link "Search the whole graph" (X59) offers the whole graph. The graph in view changes only when the reader chooses it.
- The picker changes the graph in view, opens that graph's Concepts table and starts a new trail.
- Real case: each physics glossary entry in the reads holds a link by key in its field project. No saved read holds the target of that link. The state "outside physics" on the screens is a declared sample.

Screens: R3-PhysicsOutside draws the line X67. R3-WordLinkValues and R3-PhysicsIdea draw the caption X241.

### Advanced

**B21 · Advanced.**

Advanced shows a node as the graph stores it. The quiet link "Advanced" is the only way in. It is the last link of the tab row on a word's page and on the page of a node that is not a word.

The head of Advanced holds the node's own kind line, the node's name, the line X196, "Advanced. This is the node as the graph stores it. This tab only reads.", and the link "Back to {name}" (X197). On "Node reduction", a word's third tab, X301 stands in place of X196. Advanced has no switch and adds no step to the trail. It has two tabs, "Neo4j properties" and "Stored JSON" (X198), and opens on "Neo4j properties". So the tapestryKey is one step from a word's page and the stored JSON two. "Stored JSON" shows for a word only. Advanced with one tab has no tab row.

Neo4j properties, top to bottom:

1. "tapestryKey" with the key in mono and the button "Copy key";
2. "Address of this node" with the short address and the button "Copy link" (B16);
3. "Labels", as stored;
4. "Author on record" with one of four values (X201): "this instance's assistant", "the instance's owner", "another author", "No author recorded". The public key follows, cut to 8 characters. The caption X202 explains that a node made by a graph operation carries this instance's assistant as its author, whoever made it. It stands under every value, "No author recorded" included;
5. "Tag nodes · {n}": one row for each tag node, with its type, the first 80 characters of its value and a link to its page. Where the row draws the value, the link's accessible name is its words and then the value as drawn (L25);
6. the table of every raw property as stored, with the headings "Property" and "Value" (X203). tapestryValue is one of its rows. A timestamp shows the stored number and the readable date beside it;
7. last, the row "Neo4j id" (L23) with Neo4j's own id, and under it the caption X204: "Neo4j's own id. It can change. Use the tapestryKey."

Stored JSON, top to bottom:

1. "tapestryKey" with the key;
2. the line RA1: "The Explorer checks each place on its own. The word's page shows one mark for the word.";
3. three cards in this order: json tag node, tapestryValue, Tapestry JSON. Each card holds:
   - its name in the owner's term;
   - where it is. The json tag node: "In Neo4j: a tag node of type json, joined to this node." (RA7). tapestryValue: "In Neo4j: this node's tapestryValue property, as stringified JSON." (RA8). The Tapestry JSON: "In the Tapestry LMDB, under this node's tapestryKey." (RA9);
   - what it holds, as text: "Holds · JSON", "Holds · text that is not JSON" or "Holds · nothing" (RA2). Under tapestryValue, when it equals the node's name: "Today it holds this node's name." (RA3);
   - one mark with its reasons against each validation node, when the place holds JSON. A place that holds text that is not JSON reads RA5 once in place of the marks. A place that holds nothing reads RA6 once;
   - for the Tapestry JSON, the build line: "Built {date}." (RA10), "Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now." (RA11) or "Never built." (RA12);
   - the button "View" (X207), when the place holds text. It opens a read-only viewer in the card: the stored text in mono, in a box that scrolls, with line numbers in a column of their own. "Hide" closes it. A place that holds nothing has no "View" button;
4. the card "Compared". For each pair of places that hold JSON it shows one line (RA13): "Compared · strictly equal", "Compared · different, 1 difference" or "Compared · different, {n} differences". A pair that differs lists each difference as a row: where, what one place holds, what the other holds (X209). It shows the first 20 differences, then the button "Show all {n}". With fewer than two places that hold JSON it shows "Compared · nothing to compare" and one sentence (RA14). The line RA15 stands under a pair that holds the Tapestry JSON and differs. Under the pair with the json tag node it reads "The Tapestry JSON holds what building adds, such as graphContext. The json tag node does not." Under the pair with tapestryValue it names tapestryValue in place of the json tag node.

Rules for Advanced:

- Advanced judges each place alone. It reads the JSON Schema strictly on what that place holds and looks in no other place. So the marks in Advanced can differ from the mark on the word's page, and RA1 says why.
- No sentence judges a difference. Nothing is red except a Fails mark and a failure panel.
- A word with two json tag nodes shows a card for each, named "json tag node 1 of 2" and "json tag node 2 of 2" (X206), and "Compared" lists the pair. The screen draws the real case, where the two are strictly equal.
- Three points stay open, and no screen writes them as open. The first: which json tag node the word's mark uses when two differ. The second: where another person wrote the word, the instance stores its own changes to that word apart from the word's JSON, and nobody has said whether the Explorer applies those changes before it checks the word. The third: which place the word's mark reads once tapestryValue holds JSON. The last section of this guide lists all three.
- "Copy key" and "Copy link" read "Copied" (X14) for two seconds after the reader presses one. When the browser refuses, the line X15 stands beside the button: "Could not copy. Select the text and copy it yourself."
- Advanced for a node that is not a word holds Neo4j properties only, and has no tab row.
- Each stored place loads on its own (B34).

Real states the screens draw. Only the json tag node holds JSON, tapestryValue holds the node's name, and no build has run: the JSON Schema node of the concept written content (R3-StoredToday). A build date and no Tapestry JSON: the JSON Schema node of the concept dog, built 16 Nov 2026, 07:23 UTC (R3-StoredBuiltGone). Two json tag nodes, strictly equal: this instance's own concept header tag (R3-StoredTwoTags). Every other state of Stored JSON is a sample.

Screens: R3-AdvancedNeo4j, R3-AdvancedTagNode, R3-StoredToday, R3-StoredBuiltGone, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid, R3-StoredTwoTags, R3-StoredView, R3-DarkStoredToday.

### Motion, keys and history

**B35 · Motion, keys and history.**

- No motion. State changes are instant.
- No one-key shortcut exists. Every action has a visible control.
- Esc closes a floating thing: a hint, the picker, the search panel, the account menu, the terms panel, the open menu of the switch.
- The order of focus follows the reading order. In a picture Tab moves through the nodes in name order, then through the lines. In "Concept headers only" a card's counts and own-line buttons follow its name, and the lines follow the cards in the order B22 gives.
- The browser's Back and Forward follow B24.

## Page types

The Explorer has fifteen page types. Every page has the same frame: the top bar, then the context row (B1). The notice line sits under the context row when it applies (B28). The list panel opens at the left and the preview panel at the right (B14). The page body follows.

Every page body opens with a kind line, a title and one sentence. The kind line names the term and says what the thing is or where it belongs. The sentence explains the term in plain words. The kind line does not change with the switch. Search results use the same kind lines. A refusal, the not-found page and a whole-page failure have no kind line.

| Page type | What it is | Screens that draw it |
|---|---|---|
| P1 | the whole graph, Concepts. The Explorer opens here | R3-Concepts, R3-ConceptsPage2, R3-ConceptsPreview, R3-ConceptsOutside, R3-TopBarMenu, R3-TopBarAdmin, R3-Terms, R3-PickerOpen, R3-PickerBrain, R3-PickerOther, R3-SearchOpen, R3-SearchKey, R3-SearchNothing, R3-LoadingConcepts, R3-FilterNothing, R3-NarrowConcepts, R3-DarkConcepts, R3-DarkPickerOpen, R3-DarkLoading, R3-DarkTopBarMenu |
| P2 | the whole graph, Nodes | R3-Nodes, R3-NodesLabels |
| P3 | the whole graph, Picture | R3-GraphPicture, R3-GraphPictureAll, R3-LoadingPicture |
| P4 | a tapestry as the graph in view | R3-Physics, R3-PhysicsNodes, R3-PhysicsPicture, R3-PhysicsSearch, R3-BotTeamPicture, R3-TapestryMissing, R3-DarkPhysicsPicture |
| P5 | a concept | R3-Dog, R3-DogElements, R3-DogSets, R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships, R3-DogPictureMain, R3-JsonSchemaConcept, R3-CustomNip, R3-CustomNipElements, R3-CustomNipSetTree, R3-GrokBotProperties, R3-GrokBotPropertyTree, R3-GraphElementsFailing, R3-ElementsChecking, R3-RelationshipElements, R3-EmptyConcept, R3-LongDescription, R3-FailurePart, R3-DarkDog, R3-DarkFailurePart, R3-DarkEmptyConcept |
| P6 | a concept header with no superset | R3-HeaderNoSuperset |
| P7 | a word | R3-Rover, R3-RoverRelationships, R3-DecentralizedLists, R3-DecentralizedListsWritten, R3-Hint, R3-NarrowRover, R3-RelationshipRecord, R3-WordLinksText, R3-WordLinkValues, R3-PhysicsIdea, R3-WordNoRoute, R3-WordNoSchema, R3-LoadingWord, R3-DarkRover |
| P8 | a set, a property, a JSON Schema node or a graph node, each opened as a word | R3-Superset, R3-Set, R3-PropertyReportsTo, R3-PropertyDog, R3-SchemaEnumerated, R3-SchemaWrittenContent, R3-Schema, R3-WordFails, R3-WordMixed, R3-PhysicsOutside, R3-DarkWordFails |
| P9 | a relationship | R3-Relationship, R3-RelationshipRecorded |
| P10 | a node that is not a word | R3-TagNode, R3-ChangeEntry, R3-PersonNode, R3-Placeholder. R3-WordNoConcept draws a node outside every concept as a word, the reading PRD D53 replaced |
| P11 | Advanced | R3-AdvancedNeo4j, R3-AdvancedTagNode, R3-StoredToday, R3-StoredBuiltGone, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid, R3-StoredTwoTags, R3-StoredView, R3-DarkStoredToday |
| P12 | the results page | R3-SearchResults |
| P13 | a refusal | R3-Refused, R3-RefusedSignedOut, R3-DarkRefused |
| P14 | not found | R3-NotFound |
| P15 | the Explorer cannot read the graph | R3-FailureGraph |

Eight screens draw no page type. R3-TrailRules draws the trail rules as strips. R3-TopBar, R3-ContextList, R3-Preview and R3-GraphPicker are the four parts built once. R3-Marks, R3-States and R3-Addresses are sheets.

### Rules shared by every table

**B4 · Tables, shared rules.**

- **The name is the link.** A click on the rest of a row does nothing. So a reader can select the row's text, and the row's controls do not collide.
- **Description.** A disclosure triangle at the start of a row shows the description under the name, inside the name cell. The cell shows three lines, then "Show all" (X70). A row with no description has no triangle. A table where no row has a description keeps no space for the triangle.
- **Preview.** Every row ends with "Preview" (X69). Rows of the results page have none, nor do those of the whole graph's "JSON Schemas and Property Trees".
- **Total.** Each table states its total. A count carries its noun: "98 concepts", "1 element". Thousands take a comma: "29,320". A table of one page reads its count with its noun on the total line, as in "11 elements", "3 concepts" or "8 nodes" (X94 and L20).
- **Paging.** A table of more than 25 rows shows 25 rows to a page, with "Previous" and "Next" (X71) and the total "{a} to {b} of {n}" (X72). A page is 25 rows so that one page fits two screens. A row is 48 px high, because each control in it needs a target 44 px high. A last page of one row reads "Row {n} of {n}" (X75). A table of more than 40 pages adds the labeled box "Go to page" (X76). A page number past the end opens the last page.
- **Filter box.** It shows when a table holds more than 10 rows. It filters the whole table by name, on every page. It is apart from search, and the label of each control says which: "Filter these concepts by name" (X79) against "Search the whole graph" (X10).
- **Filter and paging.** Typing in the filter, choosing a filter choice or sorting returns to page 1. The total then reads "{m} of {n} {things}" (X73), as in "12 of 98 concepts". Above 25 matches it reads "{a} to {b} of {m} that match, of {n}" (X74).
- **Sorting.** Proposed on 2026-12-30: a heading that sorts is one button with an arrow that points up for A to Z and for low to high, and down for the reverse (Table card, rule 8). On the marks column of an Elements table it also reads "Fails first" or "Passes first" (X243, B7). The triangle serves the disclosure only. Every table opens sorted by name, A to Z.
- **Numbers** are right-aligned. The heading row stays in view while the table scrolls.
- **Nothing to show.** With 0 rows the nothing-to-show block takes the table's place, and the total line is absent.
- **A wide table** scrolls sideways inside its card.

Each table carries one caption sentence under its title. The captions are the strings CP1 to CP9, and each table below quotes its own.

How the Explorer counts: a count is the number of rows of that concept's own table. Sets include the superset. Properties include the primary property. Every element reached through the concept's sets counts once.

### P1 · The whole graph, Concepts

The Explorer opens here.

Top to bottom:

1. Proposed on 2026-12-30: the line K1, "Whole graph · everything this instance holds", and the title "Concepts", with the sentence CP1 under it. The page has no switch;
2. the tabs "Concepts", "Nodes", "Picture", "Health Audit" (X172);
3. one card: the caption CP1, "A concept is a category of words. Its elements are the words that belong to it."; the filter choices; the filter box; the total line; the Concepts table; the pager.

Proposed on 2026-12-30: this page is drawn down to 320 px wide with no sideways scroll, for the whole graph and for a tapestry. In one column its rows fold into bars (Table card, rule 17), and the preview opens under the pressed row.

**B5 · Concepts table.**

- Columns (X86): "Name", "Sets", "Properties", "Elements", "Sits under".
- "Sits under" has five readings. "This is the concept **word**" (X88). "Under **{concept}**, then **{concept}**" for a chain that reaches the concept **word** (X89). "Under **{concept}**. Outside the concept **word**" for a chain that stops short of it (X90). "Under no other concept. Outside the concept **word**" (X91). "No superset in this graph" (X92). A chain of one step reads "Under **{concept}**", as in "Under **word**" or "Under **written content**. Outside the concept **word**". Each further step adds ", then **{concept}**", as in "Under **custom nip**, then **written content**. Outside the concept **word**" on the row of draft nip. Each concept's name in the cell is a link.
- The whole graph holds 98 rows: 92 concepts with a superset and 6 concept headers with none. The total reads "1 to 25 of 98".
- Filter choices (X87): "All {n}", "The concept **word** and what sits under it {n}", "Outside the concept **word** {n}", "No superset in this graph {n}". On the whole graph the counts are 98, 27, 65 and 6, and they add up. The counts 27 and 65 are inferred until one read for each concept settles them.
- A concept header with no superset in this graph is a row with 0, 0, 0 and "No superset in this graph". It carries nothing else. Its author shows in Advanced only.
- Two rows with the same name are two concept headers. Six names stand on two rows each: nostr event tagging, nostr relay, nostr user tag, tag, tag pinning, tagging with specific tag. Rows 26 to 50 hold the first three pairs. No screen draws a page that holds the other three.
- Inside a tapestry the table lists the concepts that the tapestry's own list names. The four filter choices stay, with that tapestry's counts.
- A name opens the concept's overview (B25).
- The three counts and "Sits under" can arrive after the names (B34).
- A graph with no concept has an empty Concepts table, as a new instance has before Tapestry's own concepts are installed. The table then reads L16: the title "No concepts yet." and the body "The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them." {graph} reads "this graph" or "the tapestry {tapestry}". No screen draws this state. On the whole graph, the owner and an admin read CH158 in place of the body ("Making a concept", in the section on changing the graph).

Screens: R3-Concepts, R3-ConceptsPage2, R3-ConceptsPreview, R3-ConceptsOutside, R3-FilterNothing, R3-LoadingConcepts, R3-NarrowConcepts, R3-DarkConcepts, R3-DarkLoading. Nine more screens draw this page under a thing that floats: the account menu, the terms panel, the graph picker or the search panel.

### P2 · The whole graph, Nodes

Top to bottom: the same head and tabs as P1. Then one card: the caption CP2, "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record."; the label buttons; the filter box; the total line; the Nodes table; the pager.

**B27 · Nodes table.**

- Columns (X168): "Name", "Kind", "Labels", "Concepts". "Kind" is one of six (X169): "word", "tag node", "change entry", "person node", "placeholder", "outside every concept". A header, a set or an item that no concept reaches reads "outside every concept" (B20, PRD D53). "Labels" shows the stored labels as square tags. "Concepts" shows, for a word, the first two concepts the graph joins it to, then "and {n} more" (X82).
- Each label is a button that shows the stored label, its plain meaning and its count (X170). With none pressed the table lists every node. Pressing several lists the nodes that carry any of them. The total then reads as in "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange" (X171).
- The table sorts by name. Nodes with no name of their own come last. It offers a sort on "Name" and on "Labels", and none by date. The list of what changed lately is a later phase.
- A node with no name shows a worked-out name with the caption "no name of its own" (X84). A json tag node reads "json tag node of {name}". Any other tag node reads "{type} tag node of {name}". A change entry reads "{operation} · {date}". A person node reads "person {8 characters}…". A placeholder reads "placeholder for {name}".
- A row opens with no route (B25).
- The whole graph holds 29,320 nodes. No saved read lists every node, so the product team assembled the first page on the screen from real names that hold no person's name.
- A graph with no node has an empty Nodes table, as a tapestry that lists none has. The table then reads L17: the title "No nodes yet." and the body "The nodes of {graph} will show here. You add nodes on the Dashboard, outside the Explorer, or an agent adds them." {graph} reads as in L16. No screen draws this state.
- A graph of more than 50,000 nodes lists the nodes of the labels pressed when together they hold no more than 50,000 (PRD D60). With no label pressed, the table's place reads X244. Pressed labels that hold more read X245. A label button whose count is above 50,000 cannot be pressed unless it is pressed, and X246 stands under the buttons. No screen draws these states.

| Stored label | Plain meaning | Count on the owner's instance |
|---|---|---|
| TapestryNode | every node | 29,320 |
| NostrEventTag | tag nodes | 19,241 |
| GraphChange | change entries | 6,190 |
| ListItem | items and elements | 2,933 |
| NostrUser | person nodes | 855 |
| NostrEvent | nodes made from a signed record | 618 |
| Property | property nodes | 470 |
| Set | sets | 181 |
| ListHeader | headers | 98 |
| Superset | supersets | 96 |
| ConceptHeader | this instance's concept headers | 92 |
| JSONSchema | JSON Schema nodes | 92 |

Screens: R3-Nodes, R3-NodesLabels.

### P3 · The whole graph, Picture

Top to bottom: the same head and tabs as P1. Then one card: the choice links "Concepts with their supersets" and "Concept headers only" (X248), the line of the picture in view, "Select a concept to see its lines to other concepts." (X185) or "Every line shows. Select a concept to pick out its lines." (X249), the filter box, the picture, and the picture's foot.

**B22 · Pictures.**

Rules for every picture:

- Every node is a card with its name and, under it, a caption for its role (X183): "concept header", "superset", "JSON Schema", "property", "set". No shape carries meaning alone.
- The foot sits under the picture. It holds the legend (X182): "Solid line: a relationship the graph holds. Dashed line: two concepts joined through a property or a set." Then the sentence X181: "Drag to move. Scroll or use the buttons to zoom. Select a node or a line to read about it. Tab moves between nodes." Then the text buttons (X180): "Zoom in", "Zoom out", "Fit all", "Reading size". A graph's picture adds its relationship type buttons next (see below).
- Selecting a node or a line opens the preview panel on it (B14).
- Tab moves through the nodes in name order, then through the lines. Scroll zooms only after the picture has focus. Before that the page scrolls.
- The last line of the foot names the table with the same content: "{table} holds the same content as a table." (X188), with the link "Open {table}".
- No motion.

The picture of a graph:

- It draws each concept header paired with its superset, the superset a fixed distance below.
- A solid line is a relationship the graph holds: IS_THE_CONCEPT_FOR inside each pair, and IS_A_SUPERSET_OF between two supersets that the picture draws.
- A dashed line is a join between two concepts: a property of one takes its values from the other, or a set of one sits inside a set of the other. The picture draws a dashed line only where no solid line already joins the two pairs. One dashed line stands for every property and set that joins the same two concepts, and its preview lists each.
- A property that takes its values from its own concept draws no line. Neither does a set inside another set of the same concept. The pair carries the text button "Takes values from itself · {n} properties" (X184) under the header, and selecting it lists each property in the preview. The button's accessible name is its words and then the header's concept (L24).
- A concept header with no superset stands alone. Its preview reads "No superset in this graph". On the owner's instance on 2026-12-08 the whole graph held 92 pairs and 6 lone headers.
- The picture draws no superset whose concept header is outside the graph in view.
- The picture of the whole graph has two states. At reading size the pairs stand in rows of five in name order, the names are readable, and the box scrolls. At "Fit all" every concept is a small mark with no name, and the pairs that match the filter and the selected pair take the accent. "Fit all" and "Reading size" switch between the two.
- The whole graph opens at reading size. It draws a line between two pairs for the selected pair only. It always draws the line inside each pair.
- Inside a tapestry the picture draws every line. It draws a join when the graph holds the relationship and both concepts are in the tapestry. The preview of a join says for each property whether the tapestry's own list names the relationship (X187).
- The filter box above the picture filters by name. A pair that does not match keeps its place and turns muted.
- The foot of a graph's picture lists three relationship types as choice buttons (X186): IS_THE_CONCEPT_FOR, IS_A_SUPERSET_OF, HAS_ELEMENT. The first two open pressed. HAS_ELEMENT opens unpressed. Pressing it draws HAS_ELEMENT from a superset to a concept header directly in it. No screen draws that pressed state.
- Real cases. The tapestry physics: three pairs; one dashed line, from physics manuscript to physics glossary entry; the button X184 on physics glossary entry and on physics manuscript; physics stub joined to nothing. The tapestry bot team: six pairs; nine dashed lines; the button X184 on grok bot, memory fact and ruling.

The picture "Concept headers only" (PRD D63 to D67, and the design round's answers D68 to D77):

- It is the second picture of a graph's tab "Picture", the whole graph's and a tapestry's alike. The choice links X248 switch between the two pictures, and each picture has its own address (B24). The tab opens on "Concepts with their supersets", the picture above, unchanged. The two pictures share the filter box, the zoom buttons, the foot's order and the preview panel.
- It draws one card for each concept header in the graph in view, from every author, and lines of three kinds between them: SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR. The Explorer works out every line from the graph when the picture opens, and reads no stored relationship of these three types (PRD D63).
  - A SUBSUMES from A to B: A's superset sits above B's through IS_A_SUPERSET_OF, and no other concept's superset lies between them on at least one route.
  - A HAS_INSTANCE from A to B: B's concept header is an element, through HAS_ELEMENT, of A's superset or of a set under it, and no other concept's superset lies between them on at least one route.
  - A PROVIDES_VALUES_FOR from A to B: A's superset ENUMERATES a property in B's property tree, or B's JSON Schema node. It has no rule of nearest.
  - Inside a tapestry, "another concept" means one of the tapestry's own concepts (PRD D66). A concept that the tapestry does not hold does not count as lying between two that it holds.
- Every line shows at once. The legend says what each kind means in words (X250), and a kind never rests on color alone (PRD D70).
- A concept that provides values for itself draws no line, and its card carries "Takes values from itself · {n} properties" (X184). A concept that has itself as an instance carries "Has itself as an instance" (X258). On the owner's instance on 2026-12-19 concept header has itself as an instance, and seven concepts provide values for themselves.
- **Hubs fold** (PRD D65 and D71). The lines of one kind that leave one concept fold into a count on its card when they reach more than a quarter of the concepts in view and at least 10. So do the lines of one kind that arrive at one concept. Both counts look at every line in view, and a line that either end folds is not drawn. A folded count reads X252 or X253. Under it the card names the concepts in view that the count leaves out, when there are 5 or fewer (PRD D73): for SUBSUMES leaving a concept, those not under it at any depth; for SUBSUMES arriving, those not over it at any depth; for the other kinds, those with no such line. On the owner's instance word's card reads "subsumes 61 concepts" and "Not under word: graperank, ruling, web of trust", and concept header's reads "has 91 concepts as instances" and "Every other concept here is an instance of concept header." No arriving count occurs there.
- The 28 concepts on the owner's instance that have no line of their own once the counts fold stand in the band at the foot, under X259 and X260.
- Selecting a concept lights its lines and fades the rest, mutes the cards no lit line joins, and opens the preview on the concept. Selecting a line opens the preview on the relationships behind it. Selecting a count tints the cards it stands for and opens its preview. B14 gives what each preview holds.
- The foot lists the three kinds as choice buttons (X251), all pressed as the picture opens. Unpressing one hides that kind's lines, its counts and its own-line buttons, and every card keeps its place.
- The filter box mutes the cards that do not match and keeps every card in its place, as in the other picture.
- "Fit all" keeps the lines (PRD D72). "Fit all" and "Reading size" switch between the two states, and the picture opens at reading size.
- Tab moves through the cards in name order: a card's name, then its counts, then its own-line buttons. Then it moves through the lines, ordered by the name of the concept each runs from, then by kind, SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then by the name of the concept it runs to.
- Its states are those of every picture (B34): X189 while it reads, X262 when it fails, X190 for a tapestry that lists no concept. With concepts and no line at all, every card stands under X261 (PRD D74).
- Reading: the reads start from the concept headers and never scan the whole graph. On a graph with millions of elements the HAS_INSTANCE read starts from the HAS_ELEMENT that arrives at each concept header. The whole picture answers within the 2 seconds of PRD D60 on a graph of staging's size, measured before review.
- Real cases on 2026-12-19. The whole graph: 92 cards, 27 SUBSUMES, 9 HAS_INSTANCE and 48 PROVIDES_VALUES_FOR drawn between two different concepts, 84 lines, two counts and 28 cards in the band. The tapestry bot team: six cards, nine PROVIDES_VALUES_FOR lines, and X184 on grok bot, memory fact and ruling. The tapestry physics: three cards, two PROVIDES_VALUES_FOR lines, one each way between physics glossary entry and physics manuscript, at the upper and lower thirds of their facing edges, X184 on both, and physics stub alone in the band.

The three pictures of a concept (X179):

- "Pictures" opens on "Main".
- **Main:** the concept header in the middle, the JSON Schema node to its left with the caption "JSON Schema · validation node", the superset below.
- **Property tree:** the JSON Schema node, the primary property under it, and every property under that, joined by IS_A_PROPERTY_OF. The tree draws only the nodes that IS_A_PROPERTY_OF joins, so it leaves out the concept's set of properties. The Core nodes table lists it. The Property tree of the concept grok bot draws eight nodes and seven lines. A concept with only its primary property shows the sentence X120 with the link "Open Properties".
- **Set tree:** the superset and every set under it, joined by IS_A_SUPERSET_OF. A set inside several sets has a line to each.
- Where one line splits to several children, the reader selects a relationship by the segment that enters the child. The shared segment is no control.

Screens: R3-GraphPicture, R3-GraphPictureAll and R3-LoadingPicture for the whole graph. R3-PhysicsPicture, R3-BotTeamPicture and R3-DarkPhysicsPicture for a tapestry. R3-DogPictureMain, R3-GrokBotPropertyTree and R3-CustomNipSetTree for the three pictures of a concept. [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html) for "Concept headers only", in fifteen states.

### P4 · A tapestry as the graph in view

Top to bottom:

1. Proposed on 2026-12-30: the line K2, "{name} · a tapestry, a group of concepts woven together", and the name of the tab as title;
2. the tapestry's description;
3. the tabs "Concepts", "Nodes", "Picture", "Health Audit" (X172);
4. the body of the tab, as P1 to P3, with the differences below.

**B32 · A tapestry's page.**

- The graph in view is the tapestry. The picker button reads "Tapestry: {tapestry}" (X9), with the link "Whole graph" beside it.
- Under the title the page shows the tapestry's description, six lines, then "Show all" (X70).
- A tapestry's page has no Relationships tab. The previews in its picture name its relationships.
- Concepts: the concepts that the tapestry's own list names. A concept header that is in the tapestry only as an element of another concept shows under that concept's Elements.
- Nodes: what the tapestry holds. A tapestry holds the nodes and relationships of its own list and of each concept's three graphs. It also holds each concept's class thread to any depth, and the nodes of any further graph that a concept's core nodes graph names. No concept on the owner's instance names such a graph today. No tag node is in a tapestry.
- The Nodes table has the columns of B27 and one more, "In by" (X173), with three values: "the tapestry's list", "a concept's graph", "a class thread". Its heading carries the hint X174. The caption is CP9: "What this tapestry holds, and what brings each node in." The label buttons list only the labels this tapestry holds. A tapestry's label button shows the stored label and its plain meaning, with no count: "{label} · {meaning}" (L22). The first version shows no count. The screens could not draw one, because no saved read gives the count for each label inside a tapestry. The owner can choose X170 with its count instead (call 92). On the screens the eight labels of the tapestry physics are inferred, and no button is pressed.
- Picture: B22.
- Real case: physics. Its Concepts table holds three rows, with sets, properties and elements: physics glossary entry 32, 16, 55; physics manuscript 5, 23, 14; physics stub 1, 6, 2. Reads give every count. The total line reads "3 concepts".

**B29 · A tapestry that lists a node the graph does not hold.**

The row stays, with no link. It reads "Not in this graph · {slug}" (X175), with the slug as the list stores it. The total reads "{n} listed, {m} in this graph" (X176). No real tapestry lists a node the graph lacks, so the screen that draws this state is a sample.

Screens: R3-Physics, R3-PhysicsNodes, R3-PhysicsPicture, R3-PhysicsSearch, R3-BotTeamPicture, R3-TapestryMissing, R3-DarkPhysicsPicture.

### P5 · A concept

> **Proposed on 2026-12-30, not decided: a concept in two columns.** Under [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md), the name, the kind line and the tabs would stand in the left column (see Left column), and the content beside them. On the Overview the names, the description, the counts and "Under which concepts" would be a column of 280 px at the right of "Tapestries that list this concept". It would stand under the rest where the content has less than 760 px. On "Sets" the button "New set" would stand beside the heading for the tree as for the table. The order below is the rule until the owners decide.

Top to bottom:

1. the kind line K3, "Concept · a category of words", and the concept's name as title, with no sentence under it;
2. the tabs (X177): "Overview", "Elements", "Sets", "Properties", "Core nodes", "Relationships", "Pictures";
3. the body of the tab.

**B6 · A concept's overview.**

Top to bottom:

1. the row "Names", as in "dog (singular) · dogs (plural)", and the row "Description" (X93). The description shows six lines, then "Show all";
2. the three counts as links to their tables (X94): "{n} sets", "{n} properties", "{n} elements";
3. the card "Under which concepts" (X95). For a concept under others it holds one line for each step of the chain, starting at this concept and going up (X96): "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}." The names of the two sets are links. For a concept outside the concept **word** the card ends with X97: "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this.";
4. the card "Tapestries that list this concept" (X98), each tapestry a link. With none it reads "No tapestry lists this concept.";
5. the quiet link "Open the concept header as a word" (X99). A reader reaches the concept header's Advanced from its word page.

X97 states the consequence and says that the Explorer cannot change it. It leaves the judgment to the reader. The fix is a later phase, and no control offers it.

**B7 · Elements table.**

- Caption CP3: "The words that belong to the concept **{concept}**, each with the result of its check."
- Columns (X102): "Name", "Directly in these sets", "Checked against the JSON Schema of **{concept}**". A set's Elements table checks against the JSON Schema of the set's concept, and its heading names that concept.
- "Directly in these sets" lists the first two sets that hold the element itself, the superset first, then "and {n} more". Each set is a link. Opening the row lists them all.
- The marks column holds the mark for this concept's JSON Schema. The mark in the list is the mark the word's own page gives for that concept. A Fails shows its first reason under the mark, then "and {n} more reasons" (X106) when there are more. A Could not be checked shows its reason and its line under the mark. A Passes shows no reason until the reader opens the row. Opening a row shows every reason.
- Filter choices (X103): "All {n}", "Passes {n}", "Fails {n}", "Could not be checked {n}". The list names the words that could not be checked too.
- The counts of the mark choices cover every element of the concept. So each count shows only when the Explorer has checked every element.
- The marks column sorts Fails first (PRD D56). The first press on its sort button orders the rows Fails, then Could not be checked, then Passes, and the heading then also reads "Fails first" (X243). The next press reverses the order, and the heading reads "Passes first". Within each mark the rows keep name order, A to Z. A row whose mark did not arrive ("No mark", X39) comes last either way. One press puts every word that needs a look at the top, and "Could not be checked" stays in the middle both ways.
- While the Explorer works the marks out, a cell with no mark yet reads "Checking…", and the filter reads "All {n}" and "Checked {m} of {n}" (X104). The reader cannot use the three mark choices or the sort on the marks column yet. Each carries the hint "You can use this when the Explorer has checked every element." (X105).
- If the marks fail, the rows stay and the cells read "No mark" (X39). A failure strip sits above the table with the title "The Explorer could not work out the marks." (X36), a second line (X37 or X38) and "Try again". The three mark choices show no count, and the reader cannot use them (X105). The sort on the marks column stays usable.
- A cell never reads "Could not be checked" for a mark that has not arrived.
- A concept with no elements shows "No elements yet." (X107) and the body X108, which says where elements come from: a person adds them on the Dashboard, outside the Explorer, or an agent adds them. Real case: the concept image.

**B31 · A concept's Sets table and Core nodes table.**

- Sets. Caption CP4: "Named groups of the elements of the concept **{concept}**. The superset holds them all." Columns (X121): "Name", "Sits inside", "Elements directly in it". "Sits inside" lists every parent set, the first two by name, then "and {n} more". The superset is a row too, with the caption "superset" under its name. A superset that sits inside no set reads "No set" (X148) under "Sits inside". A set's name opens its word page.
- Core nodes. Caption CP6: "The eight nodes that define the concept itself." Columns (X122): "Role", "Name", "Labels". Eight rows in this order: concept header, superset, JSON Schema, primary property, set of properties, property tree graph, concept graph, core nodes graph. Each name opens that node's word page. A concept with no JSON Schema shows "JSON Schema · Not set" (X123) in that row. That state is a sample. The total line reads "8 nodes".

**B9 · Properties table.**

- Caption CP5: "The fields an element of the concept **{concept}** can have, each as a property node."
- Columns (X116): "Field name", "JSON type", "Required", "Parent property", "Takes its values from".
- "JSON type" shows the plain word and the stored word (X117): "text (string)", "number (number)", "whole number (integer)", "yes or no (boolean)", "list (array)", "group (object)", "null (null)". "Required" reads "Yes" or "No". An empty "Takes its values from" reads "No concept".
- The table lists the property nodes that the graph joins to the concept under its primary property, to any depth, the primary property included.
- Fields that the JSON Schema names with no property node go in a note under the table (X119). The count leaves them out.
- "Takes its values from" names the concept, as a link.
- A concept with only its primary property shows X120 under the table: "The concept **{concept}** has one property node, its primary property. No property sits under it." Real case: dog, with the note "The JSON Schema of the concept **dog** also names 3 fields that have no property node: slug, breed, name."

**B8 · A concept's Relationships table.**

- Caption CP7: "The relationships that the graphs of the concept **{concept}** list, and those along its class thread."
- Columns (X112): "From", "Relationship type", "To", "Listed by". One row for each relationship. "Relationship type" is the link to the relationship's page. "From" and "To" are links to the two nodes.
- The table lists the relationships that the concept's graphs list and those along its class thread. "Listed by" says which (X113): "the concept graph", "the core nodes graph", "the property tree graph", "the class thread".
- A type filter stands above the table: one button for each type this concept holds, with its count. Several can be on at once. It opens with every type on except HAS_ELEMENT, and the line X114 stands beside it: "The Elements tab lists the HAS_ELEMENT relationships, one for each element in a set." The reader can add HAS_ELEMENT.
- The filter box matches a name at either end.
- Real case: dog shows 8 rows as it opens, with the total "8 relationships", and 9 with HAS_ELEMENT.

From Phase 2 the Sets tab opens on the sets workspace, "Tree", and the Sets table above is its view "Table", unchanged (Loom A12.16; see "A concept's sets workspace (A12.16)").

The Pictures tab follows B22.

**A concept's Health Audit** (2026-12-23; story `concept-health-audit` #1, words 5.23). The ninth tab, after "Graphical View". The owner settled its design on a mockup on 2026-12-22, for this tab alone. Of the whole graph's Health Audit, three sub-tabs are designed (below).

- One card, in the look of "Node reduction". The answer comes first with its mark, the card's largest text (HA12), then how many checks aren't built (HA13).
- Six rows follow (HA14): "Core nodes", "Orphans", "JSON Schema and property tree", then "Validation", "Uniqueness" and "Reduction", which read "Not built yet" (HA15), carry no mark and don't count in the answer.
- A row that doesn't pass says what is wrong and links to where it is mended. When no page can mend it, the link goes to where it shows, and the row says so (HA21). Long lists fold under "Show details".
- The tab has no button that changes the graph. "Check again" runs every check again. While the checks run, no answer and no mark shows. Nothing is kept.

**The whole graph's "Overview"** (2026-12-24 and 2026-12-25; stories `graph-health-overview` #1 and #3, words 5.26). The first sub-tab of the graph's own "Health Audit". The owner settled its design in conversation.

- A row for each of the audit's five checks, on the look of a concept's own "Health Audit" tab: the mark, the check's name, then what it found.
- Each row shows its sub-tab's own sentence and a link for each kind of problem, which opens the sub-tab on those rows alone. The Overview and the sub-tabs always count alike.
- Under the title, one line says how many checks don't pass, or that all do. "Reduction" never counts, as it has no mark. The line has no mark of its own, since the rows' marks stand under it. It says "Checking…" until every check has ended.
- "JSON Schemas and Property Trees" fails when any result of any JSON Schema fails, or a concept has more than one. A concept with no JSON Schema is no fault, and is not mentioned.
- Each row shows its result as soon as it is in. While a read is out, and when it fails, the rows that need it say so, with no mark and no count. "Validation" counts on as it checks each word, with no mark until it is done. When it stops partway it keeps its count, and "Try again" goes on from there. One read answers the four rows of Node Status, so "Try again" in any of them reads for all four.
- The planned database stats stand below the rows.

**The whole graph's "Node Status"** (2026-12-24; story `graph-health-overview` #2, words 5.27). A sub-tab of the graph's own "Health Audit". The owner settled its design on a mockup on 2026-12-24, and then widened what counts as an orphan.

- Four checks first, in the look of the Overview's rows: "Orphans", "Validation", "Uniqueness" and "Reduction". "Reduction" is a plain fact and never has a mark.
- An orphan is any node that no concept reaches, whatever its kind. Tags, change entries, people and score cards are counted by kind and have no row; the owner means to give score cards a concept later.
- One row for each word and each other orphan: its name over its concepts, then a pill or plain words for each check. Why a word doesn't validate stands under its pill, and its own page has the rest.
- Validation runs when the tab opens and counts as it goes, with no mark until it is done. The rest can be used meanwhile, and no row moves until the last word is in. The buttons "Don't validate" and "Can't be checked" wait for that, with no count, as the marks' buttons over a concept's elements do; an address that asks for one shows every row until then, and keeps its page.
- It opens with problems first: orphans, tapestryKey problems, words that don't validate, words that can't be checked, then the rest, each by name. A button for each kind of problem and the panel (Table card, rule 16) narrow it.
- A name opens that node's own page. A node whose tapestryKey is missing or is no UUID has no page, and its name is plain text.

**The whole graph's "Node Reduction"** (2026-12-26; story `graph-node-reduction` #1, words 5.28). A sub-tab of the graph's own "Health Audit". The owner settled its design on a mockup on 2026-12-26, and added the link to a word's "Graphical View".

- First how many words are reduced and how many more can be, the largest text, then the four states with their counts, under a bar split among them. The bar is drawn for the eye alone; the counts say the same.
- Then what is in the way: each reason, how many words it stops, and how many have no other reason, the one that stops the most first. A count shows those words in the table, with every other filter gone.
- One row for each word: its name over its concepts, its state, then its reasons or, with none, one sentence. A name opens the word's "Node reduction" in Advanced. A ready or a reduced word's row links to its "Graphical View" too, where "Create its Atoms…" stands. This page changes nothing.
- The words are checked when the tab opens, and it counts as it goes. No row moves until the last word is in, and until then a state or a reason is no filter, as on Node Status.
- It opens with words out of date, then ready, reduced, not ready and the parts of concepts, each by name.

**The whole graph's "JSON Schemas and Property Trees"** (2026-12-23; story `graph-health-audit` #1, words 5.25). A sub-tab of the graph's own "Health Audit". The owner settled its design on a mockup on 2026-12-23. A tapestry's sub-tabs are still to be designed.

- First how many JSON Schemas match (HA26), the largest text, then a button for each result with its count (HA27), then the concepts with no JSON Schema (HA28), which have no row.
- One row for each JSON Schema. A concept with two has two rows side by side, each marked "More than one" beside its name, and both count as problems.
- Results are pills in the look of the three marks, with their own words (HA30). "Match" gives its reason under the pill.
- It opens with problems first, then by name. A panel, closed at first, holds the filters, the sort, the order and the rows a page (Table card, rule 16).
- The concept's name opens that concept's own "Health Audit" tab, or its Overview when it has no superset.
- No count and no row shows until every row is read, so no count is ever of part of the graph.

**B33 · A concept with no JSON Schema, and a word that lacks a section.**

- No real concept lacks a JSON Schema. Every screen of this state is a sample.
- Its Core nodes table shows "JSON Schema · Not set". Its Elements table has no marks column and no mark filter, and shows X110: "The concept **{concept}** has no JSON Schema, so nothing checks its elements from here."
- Each of its elements opens at Tier 1 with the tier line TL4. The card "Validation nodes" lists the JSON Schemas of the other concepts the graph joins the word to, or reads "Nothing checks this word." (X133).
- A word can lack the section of a concept that reaches it. Seen from that concept, the fields card shows X129, and the mark follows the check as usual.

Screens: R3-Dog, R3-DogElements, R3-DogSets, R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships, R3-DogPictureMain, R3-JsonSchemaConcept, R3-CustomNip, R3-CustomNipElements, R3-CustomNipSetTree, R3-GrokBotProperties, R3-GrokBotPropertyTree, R3-GraphElementsFailing, R3-ElementsChecking, R3-RelationshipElements, R3-EmptyConcept, R3-LongDescription, R3-FailurePart, R3-DarkDog, R3-DarkFailurePart, R3-DarkEmptyConcept. R3-WordNoSchema draws a word of the sample concept of B33.

### P6 · A concept header with no superset

**B30 · A concept header with no superset.**

It opens the concept page with the kind line K4, "Concept · a concept header with no superset in this graph", and the header's name as title. Two lines stand under the title. X100: "This concept header has no superset in this graph, so it has no sets, properties or elements here." X101: "This graph holds 1 of its 8 core nodes." The tabs are "Overview" and "Relationships" (X178). The overview shows the rows "Names" and "Description", the three counts as 0, 0, 0, and the quiet link "Open the concept header as a node" (X242). No concept reaches the header, so it is not a word (PRD D53), and the link opens it as a node outside every concept (B20). Its author shows in Advanced only, reached from that page. In a picture it stands alone. Real case: the concept header tag by another author.

Screen: R3-HeaderNoSuperset.

### P7 · A word

> **Proposed on 2026-12-30, not decided: a word in two columns.** Under [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md), the head and the tabs would stand in the left column, with the name over the kind line. On the Overview the tier line, the fields and the concepts the word belongs to would be a column of 280 px at the right of "Validation nodes". The column would widen while a form in it is open. It would stand under the rest where the content has less than 760 px. A word's Advanced would have the same left column with its own three tabs.

**B10 · A word's page.**

Head, top to bottom:

1. the kind line, the title and the sentence. The kind line is K5, "Word · an element of **{concept}**", for a word of one concept; K6, "Word · an element of {n} concepts", for a word of several. A word is an element of at least one concept (PRD D53), so K7 is retired;
2. when the word fails the concept it is seen from: the Fails mark, its first reason and the reason's line, under the title and above everything else;
3. the switch "Seen from: {concept}" (X124), a labeled menu button, or the line X125 for a word with one concept. "Seen from" carries a hint (B11);
4. the tabs "Overview", "Relationships" and "Graphical View", and the quiet link "Advanced" as the last link of the same row (X126).

Overview, top to bottom:

1. for a part of a concept, the block of B17;
2. the tier line, a row of its own (see "The three tiers of a word's page");
3. the fields card.
   - Tier 2: the fields that the JSON Schema names in the section of the concept the word is seen from. Each row is the field name and its value (B12).
   - Tier 1: "Name" and "Description", always both. A missing one reads "Not set" (X83). A concept header shows "Names". The link "Everything else this word holds is in Advanced." (X128) follows.
   - The description shown is the one in the section of the concept the word is seen from. Where that section has none, the page shows the word's own.
   - A word that lacks the section of the concept it is seen from shows X129 in the card: "This word's JSON holds no section named {concept key}, so no field of the concept **{concept}** shows here.";
4. the card "Validation nodes" with its caption "What the Explorer checks this word against." (X130). One row for each JSON Schema of the concepts the graph joins the word to: the JSON Schema node's name as a link, the concept, the mark, every reason and its line. The row of the concept the word is seen from carries the tag "seen from here" (X131). Rows follow the order of B11;
5. the card "Concepts {name} is an element of" (X134). One row for each concept the graph joins the word to (X135): "An element of the concept **{concept}**. Directly in: {sets}.", with every set of that concept that holds the word itself, each a link. A concept's row names only its own sets. Where no read gives a concept's sets, its row reads "An element of the concept **{concept}**." (L19), with no "Directly in". Then the label "Word types, from this word's own JSON" (X136) with the word types as stored. Then the note X137 when the word types name more than the graph does, as on Rover: "Its word types also name word and goldenRetriever. The graph joins this word to none of them."

While the mark for the concept seen from has not arrived, the tier line reads TL6 and the fields card shows name and description over skeleton rows. If the check does not run, the page stays on name and description, and the tier line reads TL7. The card "Validation nodes" then holds the failure "The Explorer could not work out the marks." (X36) with "Try again".

**A word's Graphical View** (2026-12-23; story `node-reduction-verdict` #3, words 5.24). The third tab. The owner placed it on 2026-12-23: on a word seen from one concept, so that the picture is never of two atomizations at once.

- The frame is the concept's own "Graphical View": the header, its superset, its JSON Schema node and its property tree stand where they do there. Below the superset stand only the sets on the way to the word, and then the word.
- The Atoms run left from the word, each straight below its property, so the two trees match row for row. A value is a node of its own at their left, and two Atoms with one value share it.
- An Atom is a teal pill and a value a small cream circle. An Atom's line to its property is dotted. A proposed Atom, its value and its lines are dashed. A property with no Atom keeps a dotted, empty pill with the reason under its name (AT7).
- One line of text over the picture says how many of the word's Atoms are drawn and who has the rest, that they are proposed, or that they no longer match (AT1 to AT6, AT9). It links to "Node reduction" when that tab says more.
- Pressing an Atom or a value opens the preview panel with its field and its whole value.
- For a word that can be reduced and has no Atoms, the owner and an admin get "Create its Atoms…" under the line over the picture (2026-12-25; story `node-reduction-verdict` #5). It is the button and the card of "Node reduction" (CH360 to CH367). The card adds that it makes the Atoms for all of the word's concepts, not only the one drawn (AT14). When the word is read again under an open card, as after "Restore firmware's version…", the card closes. Once they are made the picture is drawn again in place, its dashed Atoms solid. Nothing else on the tab changes the graph.
- A node that is no word doesn't have the tab.

**B12 · Field values and links by key.**

A link by key is the text "tapestry:" followed by a tapestryKey, inside a word's JSON.

| The value | What the page shows |
|---|---|
| a link by key, as a value | the target's name, as a link |
| a link by key, in text | the link's own words, as a link. The target's name shows in a hint on pointing or focus. The accessible name is the link's words and then the target's name (AN9). Where the two are equal, capitals aside, the accessible name is the words alone |
| a readable value, such as "dutch", that names an element of the source concept, in a field whose property names a format for its values | the element's name, as a link |
| any other plain text, in a field whose property takes its values from a concept | the text, with the caption "Plain text. It links to no element of the concept **{concept}**." (X142) |
| a link that names a node outside the source concept | the target's name, as a link, with the caption "This node is not an element of the concept **{concept}**." (X143) |
| a link by key whose target sits outside the tapestry in view | the link as the rows above give it, with the caption "outside {tapestry}" (X241). Opening it follows B28 |
| a link whose target the graph does not hold | the link's words, or the key cut to 8 characters for a value, as plain text, with the caption "Names a node this graph does not hold." (X144) |
| a link whose target's name has not arrived | "{8 characters}… reading the name…" (X145). It never shows the caption X144 |
| a link whose name the Explorer could not read | the link stays a link and reads "name not read" (X41) |

- These captions sit with the field, apart from the marks. A caption changes no mark.
- No screen draws X143. On R3-WordLinkValues the field glossaryTerms takes its values from physics glossary entry. Its link names Observer, an element of that concept, so it opens Observer with no caption. The Explorer keeps X143 for a link whose target sits outside the source concept (call 94).
- X142 applies only where an ENUMERATES relationship runs from a superset to the field's property. It does not apply where ENUMERATES runs from a superset to a JSON Schema node.
- X144 shows only when the graph answered and holds no such node.

**B26 · A word's Relationships tab.**

- Caption CP8: "The relationships that start or end at this word."
- Two tables, "From this word" and "To this word". Columns (X138): "Relationship type", "The other node", "Its kind". Each shows 25 rows to a page.
- The tab leaves HAS_TAG rows out. One line stands under the tables (X139): "This word has {n} tag nodes. Advanced lists them."
- The tab leaves AUTHORS rows out too, because who wrote a node shows in Advanced only. Where the graph holds one, "Advanced also shows its author on record." (X140) follows.
- The tab lists every other type. A type filter works as in B8.
- With no row in either table the tab shows X141: "Apart from its tag nodes, no relationship starts or ends at this word."
- With rows in one table only, the card of the other table holds one sentence (L21): "No relationship starts at this word." under "From this word", or "No relationship ends at this word." under "To this word".
- A table of one page shows its total with its noun from L20, as in "1 relationship".
- Real case: Rover has one HAS_ELEMENT row under "To this word", with the total "1 relationship", and four tag nodes. Its "From this word" holds L21.

**B19 · Retired.**

B19 opened a header, a set or an item that no concept reaches as a word with no validation node. On 2026-12-10 the owner decided that such a node is not a word (PRD D53, open question 10). It opens as a node outside every concept (B20). K7, TL5 and X132 are retired with B19. R3-WordNoConcept still draws the old reading.

Screens: R3-Rover, R3-RoverRelationships, R3-DecentralizedLists, R3-DecentralizedListsWritten, R3-Hint, R3-NarrowRover, R3-RelationshipRecord, R3-WordLinksText, R3-WordLinkValues, R3-PhysicsIdea, R3-WordNoRoute, R3-WordNoSchema, R3-LoadingWord, R3-DarkRover.

### The three tiers of a word's page

A word's page shows its fields at one of three tiers. The names are the brief's.

| Tier | What the fields card shows |
|---|---|
| Tier 1, generic | "Name" and "Description", and a link to Advanced for everything else |
| Tier 2, schema-driven | the fields that the JSON Schema names in the section of the concept the word is seen from |
| Tier 3, custom | a page made for one concept. No Tier 3 view exists in the first version, and no screen draws a Tier 3 page |

The mark for the concept the word is seen from decides the tier. A word that passes shows Tier 2. A word that fails, or that the Explorer could not check, shows Tier 1 and points to Advanced for the rest. So the switch can change the tier: one word can pass seen from one concept and fail seen from another.

The tier line is a quiet row of its own over the fields card. It names the tier and the reason, and the tier name carries a hint.

| Id | When | The tier line |
|---|---|---|
| TL1 | the word passes the JSON Schema of the concept it is seen from | "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names" |
| TL2 | the word fails it | "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**" |
| TL3 | the mark is Could not be checked | "Tier 1, generic · name and description, because the Explorer could not check this word" |
| TL4 | the concept has no JSON Schema (a sample, B33) | "Tier 1, generic · name and description, because the concept **{concept}** has no JSON Schema" |
| TL5 | retired: a node that no concept reaches is not a word (PRD D53) | none |
| TL6 | the mark has not arrived | "Working out which view to show…" |
| TL7 | the check did not run | "Tier 1, generic · the check did not run" |
| TL8 | a Tier 3 view exists and shows | "Tier 3, custom · a page made for the concept **{concept}**", with the button "Show Tier 2" |
| TL9 | a Tier 3 view exists and the reader chose Tier 2 | TL1, with the button "Show Tier 3" |

- In TL2 "this word" may name the role where the word is a part of a concept, as in "because this concept header fails the JSON Schema of the concept **word**".
- A relationship's page has no tier line (B18).
- The sheet R3-Marks draws TL1, TL2 and TL8 once, as specimens.
- The first version builds TL1 to TL7. TL8 and TL9, with the buttons "Show Tier 2" and "Show Tier 3", wait until a Tier 3 view exists, and no page of the first version shows them.

How the Explorer works a mark out. Each validation node of a word gets one of three marks, each with its reason: Passes, Fails, Could not be checked.

1. The Explorer reads the JSON Schema strictly. Something the JSON Schema requires and the word lacks is a fail.
2. Where a JSON Schema requires graphContext, the Explorer looks for it in the Tapestry JSON. With no Tapestry JSON the word fails that JSON Schema. The reason has two wordings, chosen by the node's build date (RS4, RS5).
3. The Explorer judges everything else on the word's JSON in the graph. Today the json tag node holds it. Which place the Explorer reads once tapestryValue holds JSON is open (B21).
4. Could not be checked covers three cases: the word holds no JSON document, the Explorer cannot read its JSON, or the Explorer cannot use the JSON Schema. This rule comes before rule 2.
5. Every fail carries a reason. A reason is a sentence that the Explorer builds by rule from what the check returns. The words file gives each one (RS1 to RS11) and the line under it (RL1 to RL6).
6. In Advanced each stored place gets its own marks. The Explorer judges what that place holds by rule 1 and looks in no other place. Rule 4 still applies there. Each place is marked against the word's own validation nodes, and no place has a JSON Schema of its own (PRD D55).
7. The Explorer never shows Could not be checked for a mark that has not arrived.
8. The Explorer works a mark out when the reader opens the page and keeps none.

These marks are stricter than the product's own tools, by the owner's decision (PRD D54). The tools judge a word's own JSON with graphContext set aside: the check on a write answers "waiting" for a word with no Tapestry JSON, and the list of the words that do not fit a concept leaves it out. The Explorer marks that word "Fails" by rule 2, and in Advanced a json tag node that lacks graphContext gets "Fails" by rule 6. Neither changes to agree.

One line under a mark needs a note. Where the check is against the JSON Schema of the concept **word** and the reason is about the word types, the line RL2 reads: "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it." It names the cause and the remedy, in words the owner chose on 2026-12-11 (call 20, PRD D57). It shows only where the Explorer can tell that the instance's JSON Schema of the concept **word** is older than firmware's, and engineering decides how it tells. Where the Explorer cannot tell, the reason carries RL6, as other reasons do. Eleven screens still draw the old line, "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing.", and the words file binds.

### P8 · A set, a property, a JSON Schema node or a graph node

P8 is the word page of P7 with one block above the tier line. The kind lines are K8 to K18. Each names the concept the node is a part of, as in "Word · superset of **{concept}** · the set that holds every element of the concept" (K9) or "Word · JSON Schema of **{concept}** · the rules its elements must meet" (K11). The switch on these pages names the concept the word is seen from, and the two differ (B25).

**B17 · A set, a property, a JSON Schema node and a graph node.**

Each is a word. Each opens the word page of B10, seen from the concept of its kind, with one block above the tier line. The block has the title "Part of the concept **{concept}**" (X146) and names the concept the node is a part of. So each of these pages has the switch, the card "Validation nodes", the Relationships tab and Advanced.

| Node | The block holds |
|---|---|
| a set or a superset | "Sits inside": every parent set, each a link, or "No set" (X148). "Sets inside it": the first twelve in name order, each a link, then "and {n} more". A table of the elements directly in it, as B7 with no mark filter, checked against the JSON Schema of the set's concept. Under the table "{n} more elements sit in the sets inside it." (X149) when sets inside it hold more. A set with no element directly in it shows "No element is directly in this set yet." (X109). |
| a property | The labels "Field name", "JSON type", "Required", "Title", "Description", "Parent property", "Takes its values from" (X150) with their values. "Parent property" is a link. Where an ENUMERATES relationship runs from a superset to the property, "Takes its values from" holds: the concept as a link; the sentence RT1, as in "reportsTo is set to take its values from the concept **grok bot**."; the link "Open its elements" (X151); the first twelve elements of that concept in name order as links, then "and {n} more"; and the ENUMERATES relationship as a link. With no ENUMERATES relationship it holds X152: "No ENUMERATES relationship ends at this property, so it takes any value of its type." |
| a JSON Schema node | A card with "JSON Schema of" and the concept as a link; the summary RT13, as in "In the section dog, it requires 2 fields: slug and name. It names 1 more: breed."; and "Words it checks · {n}" as a link to the concept's Elements (X153). Where an ENUMERATES relationship runs from a superset to this JSON Schema node, the card adds the sentence RT2 and two lists side by side with both counts (X155): "Fixed list in this JSON Schema · {n} values" and "Elements of the concept **{B}** · {m}". No sentence says that one list takes its values from the other. Under that card stands a table card, "Fields it names", with the columns "Field name", "JSON type", "Required", "Has a property node" (X154). "Has a property node" reads "Yes" with a link, or "No". The table's total reads its count with its noun from L20, as in "3 fields". The tier line and the fields card of B10 follow: the fields of the node's own section, such as jsonSchema. On the screens those values come from the node's saved read, and the screens leave out the field $schema, a web address. |
| a concept graph, a core nodes graph or a property tree graph | The role sentence (RT10, RT11 or RT9), then "It lists {n} nodes and {m} relationships." (X156). Real case: the core nodes graph of dog lists 8 and 7. |
| a tapestry, opened as a word | No block title. The link "Read this tapestry as the graph in view" (X157). |
| a concept header, opened as a word | No block title. The link "Open the concept **{concept}**" (X158). |

- Real cases of the two lists. The JSON Schema of the concept **dog** holds a fixed list of 2 values beside 1 element of the concept **dog breed**. The JSON Schema of the concept **relationship** holds 14 beside 19 elements of the concept **relationship type**.
- "Sits inside" lists every parent set. A set can sit inside several.

Screens: R3-Superset, R3-Set, R3-PropertyReportsTo, R3-PropertyDog, R3-SchemaEnumerated, R3-SchemaWrittenContent, R3-Schema, R3-WordFails, R3-WordMixed, R3-PhysicsOutside, R3-DarkWordFails.

### P9 · A relationship

**B18 · A relationship's page.**

- Kind line K20: "Relationship · a typed link from one node to another". Title: the relationship type as stored, in mono capitals. Under it stands a plain sentence where a rule gives one. The rules are the strings RT1 to RT12, as in "{node} is directly in {set}." for HAS_ELEMENT (RT4). A type with no rule shows no sentence.
- The card "Relationship" has three rows: "Relationship type", "From", "To" (X159). Each end is a link to that node's page. *(Proposed on 2027-01-01, not decided: under ADR tapestry-explorer-finish/0016 the page uses two columns with `TypeName` wrapping in both the heading and the Type cell, and draws its rows and optional properties card as facts.)*
- The card "Values of its own" (X160) shows the relationship's own values as a field list, when it has any.
- The row "The word that records it" (X161) holds a link to the record when a word records the relationship. With no record the row is absent. The Explorer finds the record by matching three values the record holds: the type, the node it runs from and the node it runs to.
- A relationship's page has no tier line, no switch and no Advanced link.
- The record's own word page has the kind line K19, "Word · record of a relationship". It is Tier 1 with Could not be checked and the reason RS9 when it holds no JSON. Real case: all 22 records.
- A relationship has no tapestryKey. Its address holds its type and the tapestryKeys of its two ends (B24).

Screens: R3-Relationship, R3-RelationshipRecorded. R3-RelationshipRecord draws the record's word page.

### P10 · A node that is not a word

**B20 · Nodes that are not words.**

Five kinds of node are not words: a tag node, a change entry, a person node, a placeholder and a node outside every concept. The page holds the kind line, a title, one block sentence, the tabs "Overview" and "Relationships", and the link "Advanced". The title is the worked-out name (B27), or the node's own name where it has one. A change entry has no Relationships tab and so no tab row.

| Node | Kind line | Block sentence | Overview: a table of what it holds |
|---|---|---|---|
| tag node | K21: "Node · a tag node, which is not a word" | "This node is not a word. It is one tag of {name}: a type and a value. Nothing checks it." A json tag node adds: "Its value is the JSON of {name}, kept as text." | "Type"; "Value", the first 300 characters as text, then "Show all"; "Belongs to", a link (X162) |
| change entry | K22: "Node · a change entry, which is not a word" | "This node is not a word. It records one change made through a graph operation. Nothing checks it." | "When"; "Who", one of "the instance's owner", "an admin", "a caller on this machine" (X164); "Operation"; "Nodes it touched", links by key; "What changed", a table (X163) |
| person node | K23: "Node · a person node, which is not a word" | "This node is not a word. It stands for one public key. Nothing checks it." | "Public key" (X166), cut to 8 characters; the line "The Explorer does not show people's names yet." |
| placeholder | K24: "Node · a placeholder, which is not a word" | "This node is not a word. It stands for a node this graph does not hold. Nothing checks it." | the labels "Stands for" and "Why it is here" (X167). "Stands for" holds the address with its key cut to 8 characters. "Why it is here" holds the sentence "This instance's concept header {name} points at a concept header that this graph does not hold." |
| node outside every concept | K27: "Node · a node outside every concept, which is not a word" | "This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it." | "Names" and "Description" (X93, X127), with "Not set" (X83) for a missing value |

- A node that a change entry names and the graph no longer holds shows its key cut, as plain text, with "no longer in this graph" (X165).
- No relationship joins a change entry to anything, so it has no Relationships tab.
- A tag node's Relationships tab shows the HAS_TAG relationship to the node it belongs to.
- A person node's Relationships tab lists its FOLLOWS relationships.
- A placeholder's Relationships tab lists the REFERENCES relationships that point at it.
- A node outside every concept is a header, a set or an item that no concept reaches (PRD D53). Its title is its own name. Its Relationships tab lists the relationships that start or end at it, and leaves its tag nodes to Advanced, as a word's tab does (B26). Its JSON sits in its json tag node, which Advanced's "Neo4j properties" lists. On 2026-12-08 the owner's instance held twelve: six concept headers by other authors, four supersets and two other items. The six headers each also open their own concept page (B30). No screen draws this page. R3-WordNoConcept draws one of these nodes under the reading that D53 replaced.
- A reader reaches a placeholder in three ways. The first is the REFERENCES row on the Relationships tab of the instance's own concept header that points at it. The second is its row in the Nodes table. The third is its tapestryKey. No label finds placeholders alone.
- No block sentence says that the node holds no JSON document. The json tag node of Rover holds Rover's JSON as text. The owner's term "json tag node" always carries the word "node".
- Advanced for a node that is not a word holds Neo4j properties only, and has no tab row (B21). *(Proposed on 2027-01-01, not decided: under ADR tapestry-explorer-finish/0016 non-word nodes and their Advanced use two columns from 320 px up, keeping a change entry's solo "Advanced" link outside any tab row and wrapping the change table in a named scroll region.)*

Screens: R3-TagNode, R3-ChangeEntry, R3-PersonNode, R3-Placeholder.

### P11 · Advanced

Top to bottom: the node's own kind line (K26), the node's name, the line X196, the link "Back to {name}" (X197), the tabs "Neo4j properties" and "Stored JSON" (X198), and the body of the tab. B21 gives both tabs in full. *(Proposed on 2027-01-01, not decided: under ADR tapestry-explorer-finish/0016 `Stored JSON` passes `heading={false}` to `NoNode` and makes `JsonViewer` keyboard-focusable with `tabIndex={0}`, and `Node reduction` scopes its styling to `.explorer-node-reduction-tab`.)*

Screens: R3-AdvancedNeo4j, R3-AdvancedTagNode, R3-StoredToday, R3-StoredBuiltGone, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid, R3-StoredTwoTags, R3-StoredView, R3-DarkStoredToday.

### P12 · The results page

Top to bottom: the kind line K25, "Search · {graph}", where {graph} reads "the whole graph" or "the tapestry {tapestry}"; the title "Results for “{words}”" (X52); the total "{n} results in {graph}" (X53); the rows; the pager. Each row holds the name as a link, its kind line, "Found in: {places}" (X54) and the passage. The page has no list toggle, no tabs and no "Preview" on its rows. B15 gives the rules of search. *(Proposed on 2027-01-01, not decided: under ADR tapestry-explorer-finish/0015 the rows sit directly on the ground as bars without threads, with the name and kind on the first line and places and passage below.)*

Screen: R3-SearchResults.

### P13 · A refusal

The top bar alone, then three lines: the title, the line that names the account, and what to do. B2 gives the words for a reader who is signed in and for a reader who is signed out.

Screens: R3-Refused, R3-RefusedSignedOut, R3-DarkRefused.

### P14 · Not found

The frame, then one card with three lines. The title X49: "No node in this graph has this tapestryKey." The second line X50: "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only." The third line X51: "Check the key, or search by name.", with the two links "Search the whole graph" and "Go to Concepts". The trail reads "Whole graph".

"Search the whole graph" puts the cursor in the search box of the context row, which carries the same words (X10), with nothing typed (PRD D56). The page, its address and its trail stay. The key names nothing, so the reader searches by a name they type, and search works from there as everywhere else (B15). "Go to Concepts" opens the Concepts table of the whole graph.

Screen: R3-NotFound.

### P15 · The Explorer cannot read the graph

The frame, then a failure panel in place of the title and the content. The title X30: "The Explorer could not read the graph." What happened, X31: "Neo4j did not answer." What to do, X32: "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard." Two buttons (X33): "Try again" and "Show details". "Show details" opens the technical message. When the read ran out of time the panel reads X34: "The graph took too long to answer. Try again."

Screen: R3-FailureGraph.

## Screen inventory

Round 3 of the canvas holds 111 screens in 15 rows. The page of round 3 is https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#page-round3.

101 screens are pages at 1440, and 12 of those are Dark. 2 screens are pages at 760. 1 screen is the trail screen, which holds strips. 4 are the parts built once, and 3 are sheets.

Each screen carries its canvas name. The purpose line says what the screen shows and in which state. It names a sample or an inferred value where that value is the subject of the screen. The section "Real data and samples" names the other kinds, with the screens that draw them. The wireframe link opens the screen on the canvas. The table holds every screen once.

### Row A · Frame · account menu, refusal, terms (6 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-TopBarMenu | The account menu open over the Concepts table, for an instance's owner. "House" and "Light" are pressed, and "Explorer" is the entry in view. | [R3-TopBarMenu](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBarMenu) |
| R3-TopBarAdmin | The top bar for an admin on another person's instance. The role line reads "You are an admin here". | [R3-TopBarAdmin](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBarAdmin) |
| R3-Refused | The refusal for a reader who is signed in and is neither the instance's owner nor an admin. It names the account by a cut sample key. | [R3-Refused](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Refused) |
| R3-RefusedSignedOut | The refusal for a reader who is signed out, with the button "Sign in". | [R3-RefusedSignedOut](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RefusedSignedOut) |
| R3-Terms | The terms panel "Glossary of terms" open over the Concepts table, with every term and its example. | [R3-Terms](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Terms) |
| R3-Hint | Rover's page with the hint on "Seen from" open. | [R3-Hint](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Hint) |

### Row B1 · Browse · the whole graph (8 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-Concepts | The page the Explorer opens on: the Concepts table of the whole graph, rows 1 to 25 of 98, with "All 98" pressed. Five journeys start here. | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) |
| R3-ConceptsPage2 | Rows 26 to 50 of the Concepts table, where three names stand on two rows each. | [R3-ConceptsPage2](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPage2) |
| R3-ConceptsPreview | The Concepts table with the preview panel open on the concept dog. | [R3-ConceptsPreview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPreview) |
| R3-ConceptsOutside | The Concepts table with the filter choice "Outside the concept word 65" pressed. The count 65 is inferred. | [R3-ConceptsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsOutside) |
| R3-Nodes | The Nodes table of the whole graph, 29,320 nodes, with no label pressed. The product team assembled the first page from real names. | [R3-Nodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Nodes) |
| R3-NodesLabels | The Nodes table with the labels NostrEventTag and GraphChange pressed: rows with no name of their own. The total 25,431 is a sum of two counts, and the change entry rows are samples. | [R3-NodesLabels](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NodesLabels) |
| R3-GraphPicture | The picture of the whole graph at reading size, with the pair of the concept dog selected and its preview open. | [R3-GraphPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPicture) |
| R3-GraphPictureAll | The picture of the whole graph at "Fit all", where the filter "phys" marks 10 concepts. | [R3-GraphPictureAll](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPictureAll) |

### Row B2 · Graph picker and search (7 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-PickerOpen | The graph picker open on the kind "Tapestry", with seven tapestries in the right pane. | [R3-PickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOpen) |
| R3-PickerBrain | The graph picker open on the kind "Brain", which reads "No brains yet." | [R3-PickerBrain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerBrain) |
| R3-PickerOther | The graph picker open on the kind "One concept's own graph", which a reader cannot choose yet. The counts 92 and 184 are inferred. | [R3-PickerOther](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOther) |
| R3-SearchOpen | The search panel open while the reader types "phys" in the whole graph: eight results, assembled from real names. | [R3-SearchOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchOpen) |
| R3-SearchResults | The results page for "phys": 25 rows, one for each node, each with its kind line and the place that holds the term. The first page holds the tapestry physics, 10 concepts, 8 sets and 6 other words. The total of 54 is a sample. | [R3-SearchResults](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchResults) |
| R3-SearchKey | The search panel after the reader pastes a tapestryKey: one result, "Open the node with this tapestryKey". The key is the declared sample. | [R3-SearchKey](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchKey) |
| R3-SearchNothing | The search panel when nothing in the whole graph matches "zebra". | [R3-SearchNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchNothing) |

### Row C · One tapestry · physics, and bot team (7 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-Physics | The tapestry physics as the graph in view: its description and a Concepts table of three concepts. | [R3-Physics](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Physics) |
| R3-PhysicsNodes | The Nodes table of the tapestry physics, with the column "In by". The eight label buttons show a label and its meaning with no count, and none is pressed. Their labels and the total 172 are inferred. | [R3-PhysicsNodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsNodes) |
| R3-PhysicsPicture | The picture of the tapestry physics: three pairs, one dashed line, and two concepts that take values from themselves. | [R3-PhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsPicture) |
| R3-PhysicsSearch | The search panel inside the tapestry physics for "random walk", with one result, MERW. | [R3-PhysicsSearch](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsSearch) |
| R3-PhysicsOutside | The page after a link left the tapestry physics. The graph in view is now the whole graph, and one line under the trail says so and leads back. The trail cuts its two long set names in the middle: "superset for … manuscripts" and "superset for … documents". The page stands before its mark arrives. | [R3-PhysicsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsOutside) |
| R3-BotTeamPicture | The picture of the tapestry bot team: six pairs and nine dashed lines, with one dashed line selected and its preview open. | [R3-BotTeamPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-BotTeamPicture) |
| R3-TapestryMissing | A tapestry's Nodes table with one listed node that the graph does not hold: "8 listed, 7 in this graph". The state is a sample. | [R3-TapestryMissing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TapestryMissing) |

### Row D1 · One concept · dog (7 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-Dog | The overview of the concept dog: names, description, three counts, the card "Under which concepts", and the card of tapestries in its empty form. | [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) |
| R3-DogElements | The Elements table of the concept dog: one row, Rover, with the mark Passes. | [R3-DogElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogElements) |
| R3-DogSets | The Sets table of the concept dog: one row, its superset, which sits inside no set. | [R3-DogSets](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogSets) |
| R3-DogProperties | The Properties table of the concept dog: the primary property alone, with the note on three fields that have no property node. | [R3-DogProperties](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogProperties) |
| R3-DogCoreNodes | The Core nodes table of the concept dog: eight rows in the fixed order, with the total "8 nodes". | [R3-DogCoreNodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogCoreNodes) |
| R3-DogRelationships | The Relationships table of the concept dog as it opens: eight rows, with HAS_ELEMENT left off and the total "8 relationships". | [R3-DogRelationships](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogRelationships) |
| R3-DogPictureMain | The Main picture of the concept dog, with the JSON Schema node selected and its preview open. | [R3-DogPictureMain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogPictureMain) |

### Row D2 · Other concepts (6 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-JsonSchemaConcept | The overview of the concept json schema: 92 elements, a chain under validation tool then word, and two tapestries that list it. | [R3-JsonSchemaConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-JsonSchemaConcept) |
| R3-CustomNip | The overview of the concept custom nip: 3 sets, 5 properties and 11 elements, under written content and outside the concept word. | [R3-CustomNip](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNip) |
| R3-CustomNipElements | The Elements table of the concept custom nip: eleven rows, and every mark reads Passes. | [R3-CustomNipElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNipElements) |
| R3-CustomNipSetTree | The Set tree picture of the concept custom nip, with nothing selected. | [R3-CustomNipSetTree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNipSetTree) |
| R3-GrokBotProperties | The Properties table of the concept grok bot: seven rows, each with its closed triangle, its JSON type, whether it is required, and where its values come from. | [R3-GrokBotProperties](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GrokBotProperties) |
| R3-GrokBotPropertyTree | The Property tree picture of the concept grok bot: eight nodes and seven IS_A_PROPERTY_OF lines, with one relationship selected and its preview open. The picture leaves out the set of properties, because no IS_A_PROPERTY_OF joins it. | [R3-GrokBotPropertyTree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GrokBotPropertyTree) |

### Row D3 · Marks in a list, and the states a concept can be in (6 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-GraphElementsFailing | The Elements table of the concept graph with "Fails 279" pressed, on its last page, each row with the sets it sits in directly. The filter counts are inferred. | [R3-GraphElementsFailing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphElementsFailing) |
| R3-ElementsChecking | The Elements table of the concept physics glossary entry while the marks arrive: "Checked 12 of 55", and cells that read "Checking…". | [R3-ElementsChecking](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ElementsChecking) |
| R3-RelationshipElements | The Elements table of the concept relationship: 22 records, each with the sets it sits in directly, and every mark reads "Could not be checked". | [R3-RelationshipElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RelationshipElements) |
| R3-HeaderNoSuperset | The page of a concept header with no superset in this graph: two lines that say so, counts of 0 and two tabs. | [R3-HeaderNoSuperset](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-HeaderNoSuperset) |
| R3-EmptyConcept | The Elements tab of the concept image, which has no elements yet: the nothing-to-show block. | [R3-EmptyConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-EmptyConcept) |
| R3-LongDescription | The overview of the concept class thread, whose long description shows six lines, then "Show all". | [R3-LongDescription](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LongDescription) |

### Row E · A set, a property, a relationship (8 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-Superset | The superset of the concept dog as a word, with the block "Part of the concept dog" and its one element. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-Superset](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Superset) |
| R3-Set | The set "established physics glossary entries" as a word, opened with no route: 29 elements, first page of 25 rows, each with its sets and its mark, and every mark reads Passes. One row is a declared sample. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-Set](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Set) |
| R3-PropertyReportsTo | The property reportsTo of the concept grok bot, which takes its values from the concept grok bot. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-PropertyReportsTo](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PropertyReportsTo) |
| R3-PropertyDog | The primary property of the concept dog, where no ENUMERATES relationship ends. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-PropertyDog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PropertyDog) |
| R3-SchemaEnumerated | The JSON Schema node of the concept relationship, opened with no route: a fixed list of 14 values, beside the count 19 for the elements of the concept relationship type. The screen lists no names for the 19. "Fields it names" reads "4 fields", and the fields card shows the section jsonSchema. Every "No" under "Has a property node" is a declared sample. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-SchemaEnumerated](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SchemaEnumerated) |
| R3-Relationship | A relationship's page: HAS_ELEMENT from the superset of the concept dog to Rover. The trail holds seven steps and shows "… 2 more". | [R3-Relationship](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Relationship) |
| R3-RelationshipRecorded | A relationship's page with the row "The word that records it", opened with no route. The trail shows "… 2 more". | [R3-RelationshipRecorded](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RelationshipRecorded) |
| R3-RelationshipRecord | The record of a relationship as a word: Tier 1, and every mark reads "Could not be checked". | [R3-RelationshipRecord](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RelationshipRecord) |

### Row F1 · One word · the two journeys (7 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-Rover | The word Rover seen from the concept dog: Tier 2, three fields, and one mark, Passes. | [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover) |
| R3-RoverRelationships | The Relationships tab of Rover: "From this word" holds one sentence, "No relationship starts at this word.", and "To this word" holds one HAS_ELEMENT row with the total "1 relationship". The line on its four tag nodes follows. | [R3-RoverRelationships](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RoverRelationships) |
| R3-DecentralizedLists | The word Decentralized Lists seen from the concept custom nip, with the list panel open and the "Seen from" menu open. | [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) |
| R3-DecentralizedListsWritten | The same word after the switch, seen from the concept written content. The trail has not changed. | [R3-DecentralizedListsWritten](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedListsWritten) |
| R3-SchemaWrittenContent | The JSON Schema node of the concept written content as a word: it passes one JSON Schema and fails two. It checks 38 words, "Fields it names" reads "3 fields", and the fields card shows its section jsonSchema with no $schema. Every "No" under "Has a property node" is a declared sample. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-SchemaWrittenContent](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SchemaWrittenContent) |
| R3-Schema | The JSON Schema node of the concept dog as a word: Tier 1, with the mark Fails under the title. The fixed list of 2 values stands beside the 1 element of the concept dog breed, and "Fields it names" reads "3 fields". Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-Schema](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Schema) |
| R3-NarrowRover | Rover's page in a narrow window of 760: the context row wraps and the field list stacks. | [R3-NarrowRover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowRover) |

### Row F2 · One word · fails, links, no route, no concept (8 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-WordFails | A word that fails: the concept header physics glossary entry seen from the concept word, Tier 1, with the mark Fails under the title. "Concepts {name} is an element of" holds two rows, concept header and word. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-WordFails](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordFails) |
| R3-WordMixed | A word with mixed marks: the tapestry named tapestry protocol passes one JSON Schema and fails two. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-WordMixed](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordMixed) |
| R3-WordLinksText | Links by key inside a text, on a physics stub inside the tapestry physics. The two links in the description name their words and then their target for assistive technology (AN9). The three links in the motivation carry their words alone: one because its words equal its target's name, capitals aside, and two because no read holds their targets. One link in the summary, "outcome counting", names a node the graph does not hold: a declared sample. The mark and the tier are samples. | [R3-WordLinksText](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordLinksText) |
| R3-WordLinkValues | Links by key as field values, on a physics manuscript inside the tapestry physics, seen from physics manuscript with the switch closed. The glossaryTerms link names Observer and opens it, from a read. The manuscript's title is a declared sample. The link of the first related manuscript opens its target, whose title is a declared sample. The states of the other two related manuscripts and of the author link are samples. | [R3-WordLinkValues](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordLinkValues) |
| R3-PhysicsIdea | The word MERW opened from a search result inside the tapestry physics, with no route and no list toggle. | [R3-PhysicsIdea](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsIdea) |
| R3-WordNoRoute | Rover opened by its tapestryKey: no list toggle, and a trail built from where Rover sits. | [R3-WordNoRoute](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordNoRoute) |
| R3-WordNoConcept | A word that is an element of no concept: Tier 1, no switch, and nothing checks it. It is the concept header tag, so its fields show the row "Names". Out of date: since 2026-12-10 such a node is not a word, and opens as B20 says (PRD D53). | [R3-WordNoConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordNoConcept) |
| R3-WordNoSchema | A word whose concept has no JSON Schema, at Tier 1. Every value is a sample, because no real concept lacks a JSON Schema. | [R3-WordNoSchema](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordNoSchema) |

### Row G · Nodes that are not words (4 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-TagNode | A tag node's page: the json tag node of Rover, with its type, its value and the word it belongs to. | [R3-TagNode](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TagNode) |
| R3-ChangeEntry | A change entry's page: when, who, the operation, the nodes it touched and what changed. The values are samples in the real shape. | [R3-ChangeEntry](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ChangeEntry) |
| R3-PersonNode | A person node's page: a public key cut to 8 characters and no name. The key is a sample. | [R3-PersonNode](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PersonNode) |
| R3-Placeholder | A placeholder's page: what it stands for and why it is here. | [R3-Placeholder](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Placeholder) |

### Row H · Advanced (9 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-AdvancedNeo4j | Advanced on its first tab, "Neo4j properties", for the JSON Schema node of the concept written content: seven tag nodes, the raw properties, and last the row "Neo4j id" with its caption. The tapestryKey is the declared sample, whole in its row and cut in the raw table. | [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j) |
| R3-AdvancedTagNode | Advanced for a tag node: Neo4j properties only, with no tab row. "Author on record" reads "No author recorded", an inferred value, with the caption X202 under it. | [R3-AdvancedTagNode](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedTagNode) |
| R3-StoredToday | "Stored JSON" for the JSON Schema node of the concept written content: only the json tag node holds JSON, tapestryValue holds the node's name, and no build has run. | [R3-StoredToday](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredToday) |
| R3-StoredBuiltGone | "Stored JSON" for the JSON Schema node of the concept dog: a build date, and no Tapestry JSON in the Tapestry LMDB now. | [R3-StoredBuiltGone](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredBuiltGone) |
| R3-StoredBuilt | "Stored JSON" where the json tag node and the Tapestry JSON differ: the Tapestry JSON holds graphContext. A sample state. | [R3-StoredBuilt](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredBuilt) |
| R3-StoredThree | "Stored JSON" where all three places hold JSON. The card "Compared" shows both forms of RA15. A sample state. | [R3-StoredThree](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredThree) |
| R3-StoredInvalid | "Stored JSON" where tapestryValue holds text that is not JSON. A sample state. | [R3-StoredInvalid](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredInvalid) |
| R3-StoredTwoTags | "Stored JSON" for a word with two json tag nodes that are strictly equal: four cards. A real case. | [R3-StoredTwoTags](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredTwoTags) |
| R3-StoredView | "Stored JSON" with the viewer open on the json tag node of Rover. | [R3-StoredView](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredView) |

### Row I · Loading, failure, nothing to show, a narrow window (9 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-LoadingConcepts | The Concepts table on its first read: a caption over skeleton rows. | [R3-LoadingConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingConcepts) |
| R3-LoadingWord | A word's whole page while the Explorer reads it: the frame stays, and the caption, the page's main heading inside a section with the role status, stands over a skeleton. | [R3-LoadingWord](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingWord) |
| R3-LoadingPicture | The picture of the whole graph while the Explorer draws it: a caption over skeleton bars. | [R3-LoadingPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-LoadingPicture) |
| R3-FailureGraph | The whole-page failure: the Explorer could not read the graph, with "Try again" and "Show details". | [R3-FailureGraph](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailureGraph) |
| R3-FailurePart | The failure of one part: the marks of an Elements table failed, the rows stay, and each mark cell reads "No mark". | [R3-FailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailurePart) |
| R3-NotFound | The not-found page: no node in this graph has the tapestryKey the reader gave. The key is the declared sample. | [R3-NotFound](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NotFound) |
| R3-FilterNothing | The Concepts table when the filter "zebra" matches no concept, with "Clear the filter". | [R3-FilterNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FilterNothing) |
| R3-TrailRules | The nine rules of the trail as before-and-after strips of the context row. | [R3-TrailRules](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TrailRules) |
| R3-NarrowConcepts | The Concepts table in a narrow window of 760: the context row wraps, and the table scrolls sideways inside its card. | [R3-NarrowConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowConcepts) |

### Row J · Dark (12 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-DarkConcepts | The Dark twin of R3-Concepts: the Concepts table of the whole graph. | [R3-DarkConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkConcepts) |
| R3-DarkDog | The Dark twin of R3-Dog: the overview of the concept dog. | [R3-DarkDog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkDog) |
| R3-DarkRover | The Dark twin of R3-Rover: the word Rover at Tier 2 with the mark Passes. | [R3-DarkRover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkRover) |
| R3-DarkWordFails | The Dark twin of R3-WordFails: a word that fails, with the mark Fails under the title. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-DarkWordFails](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkWordFails) |
| R3-DarkStoredToday | The Dark twin of R3-StoredToday: the three cards of "Stored JSON" and the card "Compared". | [R3-DarkStoredToday](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkStoredToday) |
| R3-DarkPhysicsPicture | The Dark twin of R3-PhysicsPicture: the picture of the tapestry physics, with its lines in the Dark line color. | [R3-DarkPhysicsPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPhysicsPicture) |
| R3-DarkPickerOpen | The Dark twin of R3-PickerOpen: the graph picker open on seven tapestries. | [R3-DarkPickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkPickerOpen) |
| R3-DarkLoading | The Dark twin of R3-LoadingConcepts: the Concepts table on its first read. | [R3-DarkLoading](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkLoading) |
| R3-DarkFailurePart | The Dark twin of R3-FailurePart: the marks of an Elements table failed. | [R3-DarkFailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkFailurePart) |
| R3-DarkEmptyConcept | The Dark twin of R3-EmptyConcept: a concept with no elements yet. | [R3-DarkEmptyConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkEmptyConcept) |
| R3-DarkRefused | The Dark twin of R3-Refused: the refusal for a signed-in reader. | [R3-DarkRefused](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkRefused) |
| R3-DarkTopBarMenu | The Dark twin of R3-TopBarMenu: the account menu open, with "Dark" pressed. | [R3-DarkTopBarMenu](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DarkTopBarMenu) |

### Row K · Parts built once and reused, and the sheets (7 screens)

| Screen | Purpose | Wireframe |
|---|---|---|
| R3-TopBar | A part built once: the top bar, in its default look for an instance's owner. | [R3-TopBar](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBar) |
| R3-ContextList | A part built once: the list panel, holding the eleven elements of the concept custom nip. | [R3-ContextList](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ContextList) |
| R3-Preview | A part built once: the preview panel, holding the preview of the concept dog. | [R3-Preview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Preview) |
| R3-GraphPicker | A part built once: the graph picker, with the kind "Tapestry" pointed at. | [R3-GraphPicker](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPicker) |
| R3-Marks | A sheet: the three marks, each with a reason, then the square label tag and three tier lines. The Tier 3 line is a specimen. Out of date since 2026-12-11: it draws the old words of RL2, and the words file binds (PRD D57). | [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) |
| R3-States | A sheet: a control at rest, pointed at and focused, then a table, a card and a panel while reading, after a failed read and with nothing to show. | [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States) |
| R3-Addresses | A sheet: each form of address as one line with the state it opens. The host and the key are samples. | [R3-Addresses](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Addresses) |

### Beside the canvas · the picture "Concept headers only" (1 page, 15 states)

One clickable page beside this guide, [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html), holds the screens of the second picture (PRD D68). A strip at its top picks a state, Light or Dark, and 1440 or 760 px. The strip is no part of the Explorer. Each state shows the whole page: the frame, the tabs and the picture card.

| State | Purpose |
|---|---|
| 1 The whole graph | The whole graph at reading size: the two counts on word and concept header, the groups, and the band of 28 cards. |
| 2 dog breed selected | dog breed's lines lit, the cards it is not joined to muted, and its preview open. |
| 3 A line selected | The PROVIDES_VALUES_FOR from dog breed to dog selected, with its preview: X264, RT17 and its one ENUMERATES. |
| 4 word's count selected | The 61 cards that word's count stands for, tinted, and the count's preview. |
| 5 Takes values from itself | grok bot's button X184 selected, with the property behind it. |
| 6 Fit all | The whole graph at Fit all, every line kept. |
| 7 Fit all, physics document selected | Fit all with physics document's lines lit and its name under its mark. |
| 8 Filter "phys" | The cards that do not match "phys" muted, every card in its place. |
| 9 Values lines hidden | PROVIDES_VALUES_FOR unpressed in the foot: its lines and own-line buttons hidden. |
| 10 Tapestry: bot team | The tapestry bot team: six cards, nine lines. |
| 11 Tapestry: physics | The tapestry physics: three cards, two lines. |
| 12 No line at all (sample) | A sample tapestry of three concepts that no line joins, under X261. |
| 13 Drawing | The picture while it reads. |
| 14 Could not draw | The picture's failure, X262. |
| 15 The other picture | "Concepts with their supersets" chosen. The page draws no screen of it and points to R3-GraphPicture. |

## Journeys

Six journeys run through the screens. On the canvas a control that leads to the next screen of a journey is a link, so a reviewer can walk each journey by pressing the control the reader would press. A play link opens the canvas on the journey's first screen.

A step below names the screen the reader is on, the control the reader presses and the screen that opens. Five journeys start on R3-Concepts, the page the Explorer opens on.

A screen holds more links than its journey steps. A link with no screen behind it stays on its own screen. A Dark screen leads to Light screens, because only twelve screens have a Dark twin.

The approved journeys of the product team follow three people: "The Builder Checking the Graph", "The Owner Who Is Not a Developer" and "The Owner Organizing Their Graph". Each journey below names the steps of those approved journeys that it serves.

### Journey 1 · The brief's journey, on custom nip and Decentralized Lists

It serves "The Owner Organizing Their Graph", step 3, "Seeing how it hangs together", and step 4, "Judging what an agent made". It also serves "The Builder Checking the Graph", step 3, "Tracking down what is broken", as far as the stored JSON.

This is the journey the owner's brief asked for. It runs from the list of concepts to one word. It passes through a change of the concept the word is seen from, and it ends at the word's validation node and its stored JSON.

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) | the name “custom nip” in the Concepts table | [R3-CustomNip](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNip) |
| 2 | [R3-CustomNip](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNip) | the tab “Elements” | [R3-CustomNipElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNipElements) |
| 3 | [R3-CustomNipElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-CustomNipElements) | the name “Decentralized Lists” in the Elements table | [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) |
| 4 | [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) | “written content” in the open “Seen from” menu | [R3-DecentralizedListsWritten](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedListsWritten) |
| 5 | [R3-DecentralizedListsWritten](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedListsWritten) | the JSON Schema node in the row of written content, in the card “Validation nodes” | [R3-SchemaWrittenContent](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SchemaWrittenContent) |
| 6 | [R3-SchemaWrittenContent](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SchemaWrittenContent) | the quiet link “Advanced” | [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j) |
| 7 | [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j) | the tab “Stored JSON” | [R3-StoredToday](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredToday) |

Why it runs on custom nip and Decentralized Lists. The brief names the word Spot under the concept dog. On the owner's instance the concept dog holds one element, Rover, and the graph joins Rover to one concept. So Rover's page has no switch. The brief's journey has the switch in its middle. The screens therefore draw the brief's one journey as two. Journey 1 runs on a real word that three concepts reach: Decentralized Lists, opened through the concept custom nip, with the switch to the concept written content. Journey 2 runs on the concept dog and opens Rover. The owner kept this call on 2026-12-11 (call 72).

The counts along the journey agree. The row custom nip on R3-Concepts counts 11 elements, and R3-CustomNipElements holds 11 rows.

### Journey 2 · Dog, a word with one concept

It serves "The Owner Who Is Not a Developer", step 2, "Getting a feel for how it is organized", and "The Builder Checking the Graph", step 3, "Tracking down what is broken".

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) | the name “dog” in the Concepts table | [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) |
| 2 | [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) | the tab “Elements” | [R3-DogElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogElements) |
| 3 | [R3-DogElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogElements) | the name “Rover” in the Elements table | [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover) |
| 4 | [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover) | the name “JSON schema for the concept of dogs” in the card “Validation nodes” | [R3-Schema](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Schema) |
| 5 | [R3-Schema](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Schema) | the quiet link “Advanced” | [R3-StoredBuiltGone](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredBuiltGone) |

Step 5 passes over one tab. In the product, Advanced opens on “Neo4j properties” (B21), and the reader then presses “Stored JSON”. No screen draws “Neo4j properties” for this node, so the link on the canvas leads straight to the Stored JSON screen.

### Journey 3 · One tapestry, and a search inside it

It serves "The Owner Organizing Their Graph", step 2, "Finding something half remembered", and step 5, "Looking at one subject". It also serves "The Owner Who Is Not a Developer", step 5, "Coming back".

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) | the graph picker button “Whole graph” | [R3-PickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOpen) |
| 2 | [R3-PickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOpen) | the name “physics” in the right pane of the picker | [R3-Physics](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Physics) |
| 3 | [R3-Physics](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Physics) | the words of the search label “Search the tapestry physics” | [R3-PhysicsSearch](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsSearch) |
| 4 | [R3-PhysicsSearch](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsSearch) | the result name “MERW” | [R3-PhysicsIdea](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsIdea) |

Step 3 stands for typing. In the product the reader types “random walk” in the search box. A still screen cannot take typed text, so on the canvas the words of the search label carry the link.

### Journey 4 · Concepts outside the concept word

It serves "The Owner Organizing Their Graph", step 3, "Seeing how it hangs together", and "The Builder Checking the Graph", step 1, "First opening, on a fresh instance".

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) | the filter choice “Outside the concept word 65” | [R3-ConceptsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsOutside) |
| 2 | [R3-ConceptsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsOutside) | the name “dog” in the filtered table | [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) |

On R3-Dog the card "Under which concepts" carries the sentence X97, which states what follows for a concept outside the concept **word**.

### Journey 5 · What is broken

It serves "The Builder Checking the Graph", step 3, "Tracking down what is broken", and "The Owner Who Is Not a Developer", step 3, "Meeting a failing mark".

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-Concepts

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) | the name “graph” | [R3-GraphElementsFailing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphElementsFailing) |
| 2 | [R3-GraphElementsFailing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphElementsFailing) | the name “tapestry protocol” in the Elements table | [R3-WordMixed](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordMixed) |

Step 1 stands for three presses. In the product the reader presses the name “graph”, then the tab “Elements”, then the filter choice “Fails”. No screen draws the two pages between, so one link on the canvas stands for the three presses. R3-GraphElementsFailing draws the last page under “Fails”, because a sort by name puts the row “tapestry protocol” there.

### Journey 6 · By key

It serves "The Builder Checking the Graph", step 2, "Checking what they just built".

Play: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#play-R3-SearchKey

| Step | On the screen | The reader presses | It opens |
|---|---|---|---|
| 1 | [R3-SearchKey](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchKey) | “Open the node with this tapestryKey” in the search panel | [R3-WordNoRoute](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordNoRoute) |

The key in the search box is the declared sample tapestryKey. On these two screens it stands for Rover.

### Steps of the approved journeys that no journey here walks

- "The Builder Checking the Graph", step 5, "Working in the owner's graph". The owner sends a link, and the same place opens with the owner's route (B24). The role line "You are an admin here" and the web address in the top bar say whose instance the builder is reading (B1).
- "The Builder Checking the Graph", step 6, "The check that ends every build", and "The Owner Organizing Their Graph", step 7, "The first place they look". Each opens the Explorer on R3-Concepts and goes on as journeys 1 to 5 do. A link the reader kept opens the same place with its route (B24).
- "The Owner Organizing Their Graph", step 1, and "The Owner Who Is Not a Developer", step 1, each a first opening. The entry "Explorer" in the account menu opens R3-Concepts (B1).

Three steps change the graph, and the Explorer only reads, so a later phase serves them: "The Builder Checking the Graph", step 4, "Fixing a word's stored JSON"; "The Owner Who Is Not a Developer", step 4, "Changing the shape"; and "The Owner Organizing Their Graph", step 6, "Placing or moving an idea".

## Loading, failure and nothing to show

The rule: every part that loads on its own has three states, each with words of its own. They are the state while the Explorer reads, the state when the read failed, and the state with nothing to show. The rule applies the product team's design guardrail on empty, loading and failure states.

**B34 · Parts that load on their own.**

Each part below reads the graph on its own. Four rules hold for every row.

- A mark that has not arrived never reads "Could not be checked". Until it arrives it is plain text, "Checking…".
- A failure of one part sits inside that part and leaves the rest of the page readable.
- Every failure says what happened and offers "Try again".
- While a part reads, a caption says what the Explorer is reading, and the bars stand under it. One bar may stand alone where it holds the place of one late value in a part that already shows. Where the reading state is one value or one line, words stand in the value's place and no bar shows: X21, X104, TL6, X145, a trail step's cut key and X210. The owner confirmed that last rule on 2026-12-11 (call 84).

Dark draws the same states with the same words.

| Part | While reading | When it failed | Nothing to show |
|---|---|---|---|
| who the reader is | "Checking who is signed in…" (X21) | "The Explorer could not check who is signed in." (X212) with "Try again" | the refusal (B2) |
| a reader signed out during a visit | not possible | "You are signed out. Sign in again and you will come back to this page." (X29), with "Sign in" (X28), alone in the main area | not possible |
| the whole page | a skeleton of the page under "Reading {name}…" (X85). The caption is the page's main heading, inside a section with the role status. The top bar and the context row stay | the failure panel of P15 (X30 to X33), or X34 when the read ran out of time | the not-found page of P14 (X49 to X51) |
| a table, first read | skeleton rows under a caption, as in "Reading the concepts of this graph…" (X85) | "The Explorer could not read {name}." (X43) in the table's card, with "Try again" | the table's own block: "No elements yet." (X107, X108), "No element is directly in this set yet." (X109), "No relationship of the chosen types." (X115), or X141 on a word's Relationships tab. An empty Concepts table reads L16, and an empty Nodes table reads L17 (B5, B27) |
| a table that already shows rows: next page, sort, filter | the rows stay. The total line reads "Reading rows {a} to {b}…" (X77). "Previous" and "Next" do not respond | the rows stay. A strip reads "The Explorer could not read the next rows. The rows below are the last ones it read." (X35), with "Try again" | "No {thing} here has “{text}” in its name." (X80), or X81 on a Relationships table, with "Clear the filter" |
| the counts and "Sits under" of the Concepts table, and the counts of filter choices | a skeleton bar in each cell and each count | "Not counted" or "Not read" in the cell (X40). A strip reads X43 with "the counts" | the figure 0 as text |
| the marks of the Elements table | "Checking…" in each cell. The caption "Checking {n} words…" (X111). The filter as B7 gives it | "The Explorer could not work out the marks." (X36) with "The rows are complete. Only the marks are missing." (X37), or X38 when some marks arrived. "No mark" in the cells (X39). "Try again" | X110, for a concept with no JSON Schema |
| a word's tier line and fields | the tier line TL6. Name and description over skeleton rows | the tier line TL7. X36 in the card "Validation nodes", with "Try again" | X133: nothing checks this word |
| the picker's lists | a skeleton bar in place of each count, and the caption "Reading the list of graphs…" over three bars in the right pane | "The Explorer could not read the list of graphs. The graph in view stays as it was." (X44), with "Try again" | "No brains yet." (X61), "No other graphs in this instance." (X64), "This graph holds no tapestry yet." (X65) |
| the search panel and the results page | "Searching {graph}…" (X57) over three skeleton rows. Earlier results stay until new ones arrive | "The Explorer could not run the search. The graph did not answer." (X42), with "Try again". The typed words stay | "Nothing in {graph} matches “{term}”. Search looks in names, descriptions and field values." (X58). Inside a tapestry the link "Search the whole graph" (X59) follows |
| the list panel | skeleton rows under "Reading the rows of {table}…" (X195) | X43 with "Try again". The close control stays | "No row matches “{text}”." (X193), with "Clear the filter" |
| the preview panel | a skeleton of the summary under "Reading {name}…" (X195). "Close" stays | X43 with "Try again" and "Close" | not possible |
| a picture | a skeleton under "Drawing the picture of {name}…" (X189) | "The Explorer could not draw this picture. {table} holds the same content." (X45), with the link "Open {table}". In "Concept headers only": X262, with the link "Open Concepts" | X120 with "Open Properties", for a property tree with one node. "Nothing to draw. This tapestry lists no concept." (X190). In "Concept headers only", concepts with no line at all stand under X261 |
| the cards of a concept's overview | skeleton lines under the card's title | X43 in the card, with "Try again" | the sentence X97 in "Under which concepts". "No tapestry lists this concept." (X98) |
| a word's Relationships tables | as a table | as a table | "Apart from its tag nodes, no relationship starts or ends at this word." (X141). With rows in one table only, the other table's card reads "No relationship starts at this word." or "No relationship ends at this word." (L21) |
| a set's elements, and a property's values | as a table | as a table | X109 for a set. X152 for a property |
| a relationship's record | one skeleton line | "Not read" (X40) in the cell. A strip reads X43 over the card, with "Try again" | the row is absent |
| the name of a link's target | "{8 characters}… reading the name…" (X145) | "name not read" (X41). The link stays a link. A strip reads X43 over the card, with "Try again" | "Names a node this graph does not hold." (X144) |
| the names of trail steps | the key cut to 8 characters | the key stays | not possible |
| one stored place in Advanced | "Reading the {place}…" (L15) over three bars. The name stays | "Holds · not read" (X211), then X46 for the Tapestry JSON or X47 for a place in Neo4j, and "Try again". The other places still show | "Holds · nothing", with no "View" button |
| the card "Compared" | "Comparing…" or "Waiting for {place}" (X210) | "The Explorer did not compare the places, because it could not read one of them." (X48) | "Compared · nothing to compare", then "Only one place holds JSON." or "No place holds JSON." (RA14) |
| a tapestry's listed nodes | as a table | as a table | a row "Not in this graph · {slug}" (X175) for each node the graph does not hold |
| "Copy key" and "Copy link" | "Copied" (X14) for two seconds | "Could not copy. Select the text and copy it yourself." (X15) | not possible |
| the terms panel | none: its words are fixed | none | "None in this graph yet." in place of an example |

### Which screens draw each state

The canvas does not draw every state of every part. Where the table below reads "no screen", the words of B34 and the looks on the sheet R3-States bind the builder.

| Part | Reading | Failed | Nothing to show |
|---|---|---|---|
| who the reader is | no screen | no screen | R3-Refused, R3-RefusedSignedOut, R3-DarkRefused |
| a reader signed out during a visit | not possible | no screen | not possible |
| the whole page | R3-LoadingWord | R3-FailureGraph | R3-NotFound |
| a table, first read | R3-LoadingConcepts, R3-DarkLoading, R3-States | no screen | R3-EmptyConcept, R3-DarkEmptyConcept |
| the Concepts table or the Nodes table with no row | as a table | as a table | no screen. L16 and L17 give the words |
| a table that already shows rows | no screen | no screen | R3-FilterNothing, R3-States |
| the counts and "Sits under" of the Concepts table | no screen | no screen | no screen |
| the marks of the Elements table | R3-ElementsChecking | R3-FailurePart, R3-DarkFailurePart, R3-States | no screen |
| a word's tier line and fields | R3-PhysicsOutside | no screen | R3-WordNoSchema |
| the picker's lists | no screen | no screen | R3-PickerBrain |
| the search panel and the results page | no screen | no screen | R3-SearchNothing |
| the list panel | R3-States | R3-States | R3-States |
| the preview panel | no screen | no screen | not possible |
| a picture | R3-LoadingPicture. For "Concept headers only", state 13 of its page | no screen. For "Concept headers only", state 14 of its page | no screen. For "Concept headers only", state 12 of its page draws X261 on a sample tapestry |
| the cards of a concept's overview | R3-States | R3-States | R3-Dog, R3-CustomNip, R3-LongDescription, R3-DarkDog, R3-States |
| a word's Relationships tables | no screen | no screen | R3-RoverRelationships, for one empty table. No screen draws X141 |
| a set's elements, and a property's values | no screen | no screen | R3-PropertyDog |
| a relationship's record | no screen | no screen | R3-Relationship |
| the name of a link's target | no screen | no screen | R3-WordLinksText, R3-WordLinkValues |
| the names of trail steps | no screen | no screen | not possible |
| one stored place in Advanced | no screen | no screen | R3-StoredToday, R3-StoredBuiltGone, R3-StoredInvalid, R3-StoredTwoTags |
| the card "Compared" | no screen | no screen | R3-StoredToday, R3-StoredBuiltGone, R3-StoredInvalid, R3-StoredView, R3-DarkStoredToday |
| a tapestry's listed nodes | no screen | no screen | R3-TapestryMissing |
| "Copy key" and "Copy link" | no screen | no screen | not possible |
| the terms panel | none | none | R3-Terms |

Three parts hold looks that no page mounts. The list panel part holds a reading, a failed and an empty look. The preview panel part holds a reading and a failed look. The graph picker part holds a reading and a failed look, the pane for "Other", and the picker inside a tapestry. The sheet R3-States draws the three looks of the list panel. The canvas screen of each part defines these looks, and no page shows them.

## Responsive behavior

> **Proposed on 2026-12-30, not decided: pages let out of the 760 px floor, starting with Set up.** Under [ADR tapestry-explorer-finish/0008](../../engineering-team/decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md), the 760 px floor would become a rule an Explorer page can opt out of once it has a phone layout. Set up would be the first page let out, drawing down to 320 px wide in Kilim and Linen with no sideways scroll, two columns stacking under 1300 px, step faces stacking under 860 px, and phone sizes under 700 px. Under [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md), the concepts page would be the second, for the whole graph and for a tapestry. Under [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md), the page of a concept, of a word and of a word's Advanced would follow. Every other Explorer page would keep the 760 px floor until its own change. Until the owners decide it, the rules below bind.

The Explorer is a desktop tool. The design is desktop first at a window 1440 px wide, and the page must hold in a narrow window of 760 px. The narrow window hides nothing: every control and every value of the wide page stays reachable.

The three usual widths, desktop, tablet and mobile, map onto two layouts.

- **Desktop**, a window 1024 px wide or wider, takes the wide layout. The screens draw it at 1440.
- **Tablet**, a window from 760 to 1023 px wide, takes the narrow layout. The screens draw it at 760.
- **Mobile**, a window under 760 px wide, has no layout of its own. The page keeps the narrow layout at 760 px wide, and the browser scrolls sideways. Proposed on 2026-12-30: Set up, the concepts page, a concept and a word are drawn at the width of the window, down to 320 px. *(Proposed on 2027-01-01, not decided: Nodes, Health Audit, Findings, and search results are also drawn down to 320 px under ADR tapestry-explorer-finish/0015.)*

The change comes at 1024 px. The owner confirmed this width on 2026-12-11 (call 87), and named a layout for phones for a later phase (PRD D57). A window of that width leaves content 976 px wide, which holds a panel of 320 px beside a work column of 640 px. Under 1024 px the top bar, the context row, the tabs, the switch, the field lists and Advanced take the narrow forms of B23. The two panels follow B14 at every width.

### At 1440

- Proposed on 2026-12-30: a page is as wide as the window, with 32 px of padding at each side. So content is 1376 px wide in a 1440 window.
- Tables and pictures use the full content width. Reading text and field lists use 768 px.
- The list panel and the preview panel stand beside the work column. With both open, the cells of a table wrap (B14, Proposed on 2026-12-30).
- The canvas draws its page screens at 1440, and two more at 760. The parts and the sheets have widths of their own.

### In a narrow window

**B23 · The narrow window (760).**

These rules hold in every window under 1024 px wide. The screens draw them at 760.

- The top bar keeps the wordmark, "Explorer", the role line and the account button. The web address and "Glossary of terms" move into the account menu.
- The context row wraps to two lines (Proposed on 2026-12-30: where its parts don't fit in one, with the tabs on the first). The trail shows its first step and its last two, with the button "… {n} more" (X17) between them when steps hide.
- Tabs wrap to a second line. Proposed on 2026-12-30: on the concepts page, in a window of 860 px or less, the tabs are one row that scrolls sideways, with the current tab in view. The picker and the search stand under it, on one line where both fit.
- The switch, or the line that stands in its place, takes its own line under the title.
- The picker and the search panel take the full width.
- A panel opens over the page whenever the page would keep less than 640 px beside it (B14). At 760 px that is always so: both panels open over the page, cover the page under them, and the work column keeps its full width.
- Tables scroll sideways inside their cards. (Proposed on 2026-12-30: their cells wrap, and the rows of the concepts page fold into bars. On a concept and a word a table in less than 640 px keeps its cells and scrolls.) A table that must show every column keeps a width of at least 664 px, which fits inside its card at 760. A wider table scrolls in its box.
- Field lists stack the label over the value.
- Advanced stacks its cards.
- Pictures keep their controls.
- The narrow window hides nothing.

Two more rules hold at 760:

- Content is 712 px wide.
- Every control stays 44 px high.

### The two narrow screens

| Screen | What it draws at 760 |
|---|---|
| [R3-NarrowConcepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowConcepts) | The Concepts table of the whole graph. The top bar is in its narrow layout. The context row wraps to two lines. The three tabs stay on one line. The table scrolls sideways inside its card. |
| [R3-NarrowRover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NarrowRover) | Rover's page. The context row wraps, and the trail shows its first step and its last two. The line "Seen from" has its own row under the title. The field list stacks each label over its value. |

No screen draws five rules of B23 at 760. They are a concept's seven tabs on two lines, the picker and the search panel at full width, a panel open over the page, Advanced with its cards stacked, and a picture. The words of B23 bind the builder there.

### What the first version does not design

- Phone layouts. Phones are out of scope, and no screen is narrower than 760. A window under 760 px keeps the narrow layout and scrolls sideways. *(Proposed exceptions on 2026-12-30, not decided: Set up would draw down to 320 px without sideways scroll under [ADR tapestry-explorer-finish/0008](../../engineering-team/decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md), the concepts page under [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md), and a concept and a word under [ADR tapestry-explorer-finish/0010](../../engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md).)*
- A screen at 1024 px. No screen draws the width where the layout changes.

## Accessibility baseline

This baseline binds every screen of the canvas and the build of the Explorer. It holds in Light and in Dark.

### Contrast

- Text under 24 px meets a contrast ratio of 4.5:1, in Light and in Dark.
- Four things meet 3:1: the edge of an input, the shape in a mark, an outline for focus or selection, and a line in a picture.
- Decoration has no limit: hairlines, card edges, tints and skeleton bars. Nothing depends on decoration alone. The edge of a failure panel is decoration, and the panel's title and words carry the state. A skeleton bar is decoration, and its caption carries the state.
- Muted text sits on a card and on no other ground. On the page ground, on the muted ground, on the selection tint and on a failure panel, small text takes the body color, or the link color for a link.
- A link does not sit on the muted ground.
- Colors that a reader must tell apart differ in lightness. The three marks differ in fill before hue: Passes is a tint pill, Fails is a solid pill, Could not be checked is a hollow pill. Each mark also has its own shape and its word, so no mark depends on color.
- Nothing is red except a Fails mark and a failure panel, and both carry words.

A script measured each pair against the tokens of the Brainstorm design system on 8 Dec 2026. Every pair that carries a limit passed it by more than 0.1 in Light and in Dark.

| Pair | Limit | Light | Dark |
|---|---|---|---|
| body text on a card | 4.5 | 19.19 | 15.45 |
| body text on the page ground | 4.5 | 17.29 | 17.29 |
| muted text on a card | 4.5 | 5.00 | 6.69 |
| link text on a card | 4.5 | 5.67 | 6.30 |
| link text on the page ground | 4.5 | 5.11 | 7.05 |
| the word of Passes on its tint, on a card | 4.5 | 5.21 | 9.67 |
| the word of Fails on its fill | 4.5 | 6.47 | 9.04 |
| the word of Could not be checked, on a card | 4.5 | 19.19 | 15.45 |
| the title of a failure panel | 4.5 | 5.91 | 8.27 |
| the edge of an input on a card ground | 3 | 5.00 | 6.69 |
| the edge of an input on the muted ground | 3 | 4.40 | 4.92 |
| the focus outline on a card | 3 | 5.67 | 6.30 |
| a line in a picture, on a card | 3 | 5.01 | 6.69 |
| a selected line in a picture, on a card | 3 | 5.67 | 6.30 |

### Labels and names

- Every input has a visible label above or beside it. No input has placeholder text.
- A name with no visible words is for a control that shows no words: the account button, and the target over a line in a picture.
- A control whose visible word repeats on a page has an accessible name with its object. The table below gives each (AN1 to AN11). No string holds the ids AN12 or AN13. L24 and L25 name the button X184 and a link to a tag node.
- Where a button shows words and has an accessible name, the name holds the visible words.
- A page has one main heading, the page title, and one main region. On a page with no title block, the block that takes its place carries the main heading.
- The trail is a navigation landmark named "Where you are" (X12). A screen reader skips its separators. The markup marks its last step as the current page. A cut step that is a link carries the whole name as its accessible name. The last step is plain text, and the page's main heading holds its whole name.
- While the Explorer reads a whole page, the caption is the page's main heading, and it stands inside a section with the role status. So assistive technology announces it. The heading itself carries no role.
- Tabs are a navigation landmark of links. The markup marks the tab in view as the current page. Two navigation landmarks on a page never share a name.
- The markup hides a decorative graphic from assistive technology. Any other graphic is an image with a name.
- A link by key inside a text has its own words and then its target's name as its accessible name (AN9). Where the words equal the target's name, capitals aside, the name is the words alone.

| Id | Control | Accessible name |
|---|---|---|
| AN1 | "Preview" on a row | "Preview {name}" |
| AN2 | the disclosure triangle of a row | "Show the description of {name}" or "Hide the description of {name}" |
| AN3 | a heading that sorts | "Sort by {column}". On the sorted column: "Sort by {column}, {state}", as in "Sort by Name, A to Z" |
| AN4 | "Open" in the preview panel | "Open {name}" |
| AN5 | "Close" in the preview panel | "Close the preview" |
| AN6 | the close control of the list panel | "Close the list" |
| AN7 | "Copy key", "Copy link" | the visible words |
| AN8 | "View" and "Hide" on a stored place | "View the {place} of {name}" or "Hide the {place} of {name}" |
| AN9 | a link in text that is a link by key | "{words}: {name}", the link's own words and then the target's name. Where the two are equal, capitals aside, the words alone |
| AN10 | "Show details" in a failure | "Show details of this failure" |
| AN11 | the account button | "Account menu" (X5) |

The words file adds the strings L1 to L30. Sixteen of them are accessible names. The others are titles, labels, captions, counts and empty states.

| Id | What it names |
|---|---|
| L1 | the title of the fields card |
| L2, L3 | the words "Before" and "After" on the trail screen |
| L4 | the tabs |
| L5 | "Close" in the terms panel |
| L6 | the search panel |
| L7 | the box of a stored text |
| L8 | the scroll box of a picture |
| L9 | the heading over the relationship types in a picture's foot |
| L10 | a dashed line |
| L11 | the Fit all plot |
| L12 | the left pane of the graph picker |
| L13 | the list panel |
| L14 | the graph picker |
| L15 | the caption over a stored place card while it reads |
| L16, L17 | the title and body of an empty Concepts table and of an empty Nodes table |
| L18 | the canvas's caption under a stored text cut at 40 lines |
| L19 | the row of a concept whose sets no read gives |
| L20 | the counts of a table of one page |
| L21 | an empty table on a word's Relationships tab |
| L22 | a label button with no count |
| L23 | the label of Neo4j's own id |
| L24 | the button X184 in a picture |
| L25 | a link to a tag node in Advanced |
| L26 | the line target of a line in the picture "Concept headers only" |
| L27 | a count on a card in that picture |
| L28 | the button X258 on a card in that picture |
| L29 | that picture's plot at "Fit all" |
| L30 | the link of one relationship in the preview of a line of that picture |

A solid line takes the RT sentence of its type, with the names filled and no bold. In the picture "Concept headers only" every line takes L26.

### Real controls

- A control is a real button, a real link or a real input. No plain box plays a control.
- A control that opens another page is a link. A control that changes the page in place is a button.
- No link sits inside a link or a button, and no button sits inside a link.
- In a table the name is the link, and a click on the rest of the row does nothing (B4).
- A term with a hint is a button. Proposed on 2026-12-30: a column heading that sorts is one button (B4).
- A box that scrolls on its own takes keyboard focus and has a name, so a keyboard reader can scroll it. The build makes nothing else focusable by hand.

### Targets of 44 px

- Every control is 44 px high.
- Controls in a row of controls stand 8 px apart. In a table, targets of 44 px may touch.
- A link inside a sentence is exempt.
- A table row is 48 px high, so the controls in it keep their height.

### Names for the lines in a picture

- Every node is a card with its name and a caption for its role. No shape carries meaning alone. The legend says in words what a solid line and a dashed line mean. In the picture "Concept headers only" it says what each of its three dashes means (X250).
- Each line has one accessible name.
- A drawn line takes no focus. So each line a reader can select carries one clear control over it: a button or a link, 44 px high, with the line's name and no visible words (V25). The control sits over the line's own label where the line has one, and at the middle of the line's longest segment where it has none. In "Concept headers only" the entry of that picture places it.
- In a tree, one trunk serves several relationships. The markup hides the trunk from assistive technology, and the trunk has no control. Each child's own segment carries the name and the control.
- Under each picture one line names the table with the same content, with a link to it (X188). A reader who cannot use the picture has the table. In "Concept headers only" that line is X263, and the table is Concepts.
- In "Concept headers only" each line, of every kind, takes the name L26: what the line says and its plain sentence. A count is a toggle button named L27, and its card's name says whose count it is.

### Focus

- The focus outline is 2 px solid in the link color, 2 px off the control (V18). It passes 3:1 on every ground in Light and in Dark.
- The design system's own focus ring is cyan. It fails 3:1 on every Light ground: 1.45:1 on a card and 1.38:1 on the page ground. This guide lists it as a gap in the design system. On the canvas the system's ring still shows on focus. The sheet R3-States draws the Explorer's outline once, as a still.
- The order of focus follows the reading order. In a picture Tab moves through the nodes in name order, then through the lines. In "Concept headers only" a card's counts and own-line buttons follow its name (B22).
- A cut link in the trail shows its cut form at all times, and its accessible name holds the whole name. The page's main heading holds the whole name of the last step. The hint on a link by key shows on pointing and on focus.
- Scroll zooms a picture only after the picture has focus. Before that the page scrolls.

### No motion

- State changes are instant. Nothing the Explorer builds holds a transition or an animation.
- Skeleton bars stand still.
- The design system's own button and card keep their 180 ms change when a reader points at them.

### Keyboard

- Every action has a visible control. No one-key shortcut exists.
- Tab reaches every control, the nodes and lines of a picture included.
- Esc closes a floating thing: a hint, the graph picker, the search panel, the account menu, the terms panel, the open menu of the switch. One floating thing is open at a time.
- In the search panel the arrow keys move the marked result. Enter opens it, or opens the results page when none is marked (B15).
- A hint opens on a press and on pointing, so a keyboard reader reaches it.
- The browser's Back and Forward follow the addresses (B24).

### What nobody has tested yet

The canvas is a set of stills. Nobody has tested the Explorer with a screen reader or by keyboard, because no build exists. The design defines a script check on the canvas for six of these rules. They are a name or a hidden mark on every graphic, a visible label on every input, real controls, no made-up control, targets 44 px high, and one main heading and one main region for each page.

## What the canvas cannot show

The canvas is a set of stills. A still shows one state of one page. Nobody should take a still for the whole behavior. Where a still and the words of this guide differ, the words of the B items bind.

### What a still leaves out

| Thing | What the canvas does | Where the guide specifies it |
|---|---|---|
| the focus look of a control | The sheet R3-States draws the outline once, as a resting style. On every other screen the design system's own ring shows on focus. | "Accessibility baseline", under Focus |
| the look of a control a reader points at | R3-States draws it once, as a still. | the sheet R3-States |
| movement | Skeleton bars stand still on the canvas. The design asks for no motion, so they stand still in the product too. | B35 |
| a heading row that stays in view while a table scrolls | No screen draws it. | B4 |
| a line of a picture as a control | A drawn line takes no focus. Each line has a clear control over it. | "Accessibility baseline", under names for the lines in a picture |
| a hint open over a table | No screen draws it. R3-Hint draws a hint open outside a table. | B1 |
| the whole graph at reading size, below its first rows | The scroll box cuts the picture. A still shows the top left of a box that scrolls. | B22 |
| "Copied" for two seconds | A still cannot show time. No screen draws the state. | B21 |
| a key that does something | A still takes no key. The guide gives Esc, Tab, Enter and the arrow keys in words. | B35, B15 |
| zoom and drag in a picture | The screen draws the buttons. The picture stands at one size. | B22 |
| typed text | A still takes no typing. In journey 3 the words of the search label carry the link that stands for typing “random walk”. In the product the label is plain text. | "Journeys", journey 3 |
| several presses, one after another | In journey 5 one link stands for three presses, and a reviewer jumps over two pages. | "Journeys", journey 5 |
| sorting, filtering and paging in place | A control that changes the page in place works on the canvas only where a second screen draws the changed page. "Next" leads on from the Concepts table only. | B4 |

### Links on the canvas

- A control that leads to a screen of the canvas is a link to that screen. A control with no screen behind it stays on its own screen. A reviewer meets these first: "Advanced" on R3-Rover, because no screen draws Rover's "Neo4j properties"; the close control and the other rows of the list panel; the tabs of the tapestry bot team; "Back to physics" on R3-PhysicsOutside.
- No link leads into 46 of the page screens. The section "Screen inventory" links every screen.
- A Dark screen leads to Light screens wherever the next screen has no Dark twin.
- On the three refusal screens the top bar still draws the account button and the link "Glossary of terms", and both lead to screens that show the graph. B2 binds: a refusal shows nothing of the graph. On R3-TopBarAdmin the account button leads to the account menu of an instance's owner. No screen draws the menu of an admin.

### States and looks with no screen

- The section "Loading, failure and nothing to show" lists each state that no screen draws.
- No screen draws sign-in. It is the product's existing one.
- No screen draws a Tier 3 page. None exists in the first version.
- No screen draws HAS_ELEMENT pressed in a picture's foot, the page of the Concepts table that holds the last three duplicate names, or a word whose two json tag nodes differ.
- No state of the page [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html) draws a count of lines arriving at a concept (X253, X256, X257): no concept on the owner's instance had one on 2026-12-19. It looks as a count of lines that leave does.
- No screen draws the caption X143 on a link that names a node outside the source concept. B12 gives it in words.
- No screen draws L18 or L19. The product never shows L18, because it shows every line of a stored text. The canvas would show L18 only under a stored text too long to draw whole, and no screen holds one. L19 is the row of a concept whose sets no read gives, and every concept row on the screens has a set. In the product a row shows L19 when the Explorer's reads give no set of that concept that holds the word (B10).

## Real data and samples

### Where the values come from

The screens draw real names, descriptions and counts from the owner's instance wherever a saved read holds them. The product team kept every value that a screen draws in one data pack, which stays outside this guide. Each value carries one of four statuses.

| Status | Meaning | Values |
|---|---|---|
| real | as the graph stores it. A key cut to 8 characters stays real | 5,250 |
| changed | real, and changed for privacy, as the next part says | 103 |
| declared sample | no saved read gives it. The pack declares it, one by one | 262 |
| inferred | worked out from values that saved reads do give | 387 |

The pack holds 41 nodes, 29 tables and 7 pictures. The product team invents no count without declaring it.

After the review of the screens, the product team made 44 more reads of the owner's instance, so that no drawn cell or card stays empty for want of a value. Each was a public read: it only read, it used the same two public routes as the earlier reads, and it needed no sign-in. The product team kept each answer as a saved read. Where none of the reads gives a value, the value is inferred or a declared sample, with its reason. Where a read gives a value that the pack had declared, the read wins, and the value turns real.

Some things were out of reach of the saved reads. Each value that depends on one of them is a sample or is inferred. The main ones:

- any search result, because search refuses a reader with no sign-in;
- any change entry, and the tapestryKey of any person node, because both need sign-in;
- the true first page of the Nodes table, because no saved read lists every node;
- the count for each label inside a tapestry;
- the Tapestry LMDB. No saved read shows it.

The page of "Concept headers only" ([ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html)) draws from one more saved read, made on 2026-12-19 through the same public route: the concept headers, the three kinds of line worked out by the rules of B22, and every SUBSUMES at any depth. Its values are real but three. The tapestry "reading list" of state 12 is a declared sample, built from three real concepts to draw a graph with no line. The concepts of the tapestry bot team come from R3-BotTeamPicture, because a tapestry's own list sits in the Tapestry LMDB, which no public read reaches. The tapestry physics lists its three concepts as round 3 drew them.

### How the privacy pass changed the values

The canvas is public. Anyone with its link reads every screen. So one rule is absolute: no screen holds a person's name, a real host name, a full real key or a file path. A privacy pass ran over every value before a screen drew it.

| Kind of value | What the pass does |
|---|---|
| a key | It cuts every tapestryKey, public key and address part to 8 characters and "…". |
| the public key of the instance's assistant | The screens never show it, whole or cut. A sample public key stands in its place. |
| a full tapestryKey | One declared sample tapestryKey stands where a screen must show a key whole. Four screens show it whole: R3-AdvancedNeo4j, R3-NotFound, R3-SearchKey and the first line of R3-Addresses. |
| the web address | Every screen shows the sample home.tapestry.example. The pass leaves out a web address inside a stored value. |
| the reader | The account menu reads "Owner" or "Admin". The account button is a plain disc. In the product the account button and the identity header are the product's own. The refusal names the reader by a cut sample key, where the product shows the account's name. |
| the owner's name | Inside stored text, "[the owner]" stands for the owner's first name. The same mark, in its possessive form, stands for a gendered pronoun for the owner. |
| a surname inside a term | A plain term stands in its place: "probability rule", "leading eigenvector", "path integral", "the relative state formulation", "a journal". |
| a name the pass cannot clean | The pack leaves the row out of the list. The count stays real. |
| the title of a manuscript or of a letter | No screen draws a real one. A title holds no person's name and still leads a reader to its author. The assembled lists leave such rows out. R3-WordLinkValues draws declared sample titles. |
| the owner's private notes | The names of memory facts stay off every list. |
| commit hashes, file names, file paths | The pass leaves each one out. |

A script scanned every value of the pack for names, hosts and keys, and for the shape of a web address, a full key and a file path. It found none.

Notable cases:

- The one declared sample tapestryKey stands for different nodes on different screens. It stands for Rover, cut to 8 characters, on R3-Terms, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid and R3-StoredView. It stands for the JSON Schema node of the concept written content on R3-AdvancedNeo4j, whole and cut, and on R3-StoredToday and R3-DarkStoredToday, cut. R3-SearchKey shows it whole, and its result opens Rover on R3-WordNoRoute. R3-Addresses shows it whole and cut in its sample addresses. On R3-NotFound it stands for no node. No screen shows a real key for Rover or for that JSON Schema node.
- R3-Set draws the set "established physics glossary entries". The set has 29 elements. The pack holds 24 real names, because the pass leaves out five. One declared sample row, "Sample entry", fills the first page of 25. Each row shows its sets and its mark. The 24 real rows carry real marks, and each passes.
- MERW, the word that journey 3 opens, holds surnames inside two terms. The pass changes two of its fields and leaves out one.
- R3-WordLinkValues draws a physics manuscript. Its title and the name of one link's target are declared sample titles. The pass changes several of its fields and leaves out five. The glossaryTerms link names Observer and opens it, both real from a read.
- Two names from the owner's physics stay as real values: "MERW" and "The RHF probability interpretation". Neither holds a person's name. The last section of this guide asks the owner to confirm this.
- The descriptions of three tapestries hold the owner's first name, so each shows "[the owner]".
- A concept's description that names a company or a product shows as stored. The privacy rule covers persons, hosts, keys and paths.
- No screen draws the description of the tapestry test ontology. The stored text is a test string.

### Which kinds of value are samples or inferred

The table below names each kind of value that is a sample or is inferred, with the screens that draw it. The product team keeps the full list, value by value, outside this guide.

| Kind of value | Status | Notable cases |
|---|---|---|
| the web address, the reader, the reader's key | declared sample | every screen; the refusal screens |
| the counts 27 and 65 in the filter of the Concepts table | inferred | One saved read for each concept would settle them. Saved reads confirm 21 of the concepts under the concept **word**. |
| the counts 92 and 184 in the graph picker | inferred | one concept graph for each of 92 concepts, and the two other graphs of each |
| a few readings of "Sits under" | inferred | five rows on R3-ConceptsPage2, and the row graperank |
| the names of the 92 supersets in the picture of the whole graph | inferred | built from each concept's real plural name. A saved read holds the superset of the concept dog |
| the first page of the Nodes table | assembled from real names | R3-Nodes. On R3-NodesLabels the 11 change entry rows are samples, and the total 25,431 is the sum of two label counts |
| what a tapestry holds | inferred | the total 172 and the eight label buttons on R3-PhysicsNodes, and the value of "In by" on each row. The labels and concepts of each row are real. The pack assembled the first page from real names, and six names of core nodes on it follow the name pattern. R3-TapestryMissing draws the same eight label buttons |
| a tapestry that lists a node the graph does not hold | declared sample | "8 listed, 7 in this graph" on R3-TapestryMissing. No real tapestry lists a node the graph lacks |
| every search result, its order and its total | assembled from real names | R3-SearchOpen, R3-SearchResults. The typed words "phys", "random walk", "geon" and "zebra" are sample input |
| marks | real where the product team checked the word, inferred elsewhere | The product team checked all 11 elements of the concept custom nip and 12 of the 55 physics glossary entries. After the review it checked every real element on R3-Set, 24 words, and each passes. It checked 64 of the 283 elements of the concept graph and one of the 22 records of a relationship. On R3-GraphElementsFailing the filter counts are inferred. The screen draws the last page under "Fails", rows 276 to 279. The mark of the first of its four rows is inferred, and the product team checked the other three. On R3-RelationshipElements the marks of 21 rows are inferred |
| the concept that owns a property, in the picture of the tapestry bot team | inferred for six of the twelve properties | R3-BotTeamPicture. The pack reads the owning concept off the end of the property's address for three properties of the concept ruling and three of the concept workstream. Saved reads prove the other six. The name of the superset of workstream is inferred too |
| the tier line of a word | inferred from the marks | R3-Rover, R3-NarrowRover, R3-RelationshipRecord, R3-WordFails, R3-WordMixed, R3-WordNoRoute, and two tier lines on the sheet R3-Marks |
| the names in the note under a word's word types | inferred | "word and goldenRetriever" on R3-Rover and R3-NarrowRover. They are Rover's word types, less the concepts whose class thread reaches Rover |
| the order of the switch "Seen from" | inferred | nostrhub nip, custom nip, written content on R3-DecentralizedLists and R3-DecentralizedListsWritten, worked out from the set tree |
| "No" under "Has a property node" | declared sample | every cell of that column on R3-SchemaEnumerated and R3-SchemaWrittenContent. No saved read says whether a property node stands for a field |
| the state while marks arrive | declared sample | "Checked 12 of 55" on R3-ElementsChecking. The count 55 is real. The pack assembled the page from the 49 names that saved reads hold directly under the superset |
| links by key | sample states where no read holds the target | On R3-WordLinksText and R3-WordLinkValues the mark and the tier are samples. The name of the JSON Schema node on each mark row is real. On R3-WordLinksText the targets of two links in the motivation are unread, so each link shows its own words, and the dead link "outcome counting" in the summary is a declared sample. On R3-WordLinkValues the first related manuscript opens its target, whose title is a declared sample. The states of the other two related manuscripts are samples. The state "outside physics" on the author link and on R3-PhysicsIdea is a sample, because no saved read holds the target of the link. Reads give the rest: the target "The canonical-measure principle" and Observer behind glossaryTerms are real |
| a concept with no JSON Schema | declared sample | everything on R3-WordNoSchema. Every real concept has a JSON Schema |
| what the Tapestry JSON holds | inferred | No saved read shows the Tapestry LMDB. The line for the Tapestry JSON is inferred on every real Stored JSON screen. The card "Compared" is inferred on R3-StoredToday and R3-StoredBuiltGone. On R3-StoredTwoTags the comparison of the two json tag nodes is real |
| the states of Stored JSON | three real, three samples | Real: R3-StoredToday, R3-StoredBuiltGone, R3-StoredTwoTags. Samples: R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid |
| a change entry | declared sample, in the real shape | every value on R3-ChangeEntry |
| a person node | declared sample | the public key on R3-PersonNode, and the example of the term person node on R3-Terms |
| the author on record of a tag node | inferred | "No author recorded" on R3-AdvancedTagNode. The node has no public key property, and no read says whether an AUTHORS relationship reaches it |
| every failure, every reading state and every refusal | states | drawn with sample content where a read is missing |
| "House" in the account menu | declared sample | It stands for the name of the house point of view |
| the Tier 3 line | a specimen | on the sheet R3-Marks. No Tier 3 view exists |
| the spelling of an address | a design proposal | B24. Engineering sets the final spelling |

The examples of two reason sentences are inferred too: RS7 in both forms, and the values in RS6. The first form of RS7 comes from the findings on one word against the JSON Schema of the concept **validation tool**. Its second form comes from the findings on the tapestry named tapestry protocol against the JSON Schema of the concept **graph**. The values in RS6 come from the saved reads of two words and of the JSON Schema of the concept **word**.

## The product team's calls

The design makes 96 calls. The product team made each call while it designed the Explorer, and asked the owner about none of them first. Call 17 turned out to be the owner's own choice, and the owner confirmed call 55 on 2026-12-11 (PRD D55). Later that day the owner reviewed round 3 of the canvas with this guide and answered the other 94 (PRD D57). The owner kept 92 of them as drawn, kept call 87 with an addition, and changed call 20. Every row keeps its number so that the numbers hold. Where a screen draws one of these calls, it draws the call in the middle column below. The right column gives what the owner could have chosen in its place.

The product team held 22 questions for the owner on these calls. The owner answered the one on call 55 on 2026-12-11 (PRD D55), and 20 more at the review of round 3 later that day (PRD D57). One question, on the pieces built by hand, fills three rows: 69, 70 and 78. The question on call 56 stays open: its three points come back to the owner with engineering when story 18 of the stories queue is planned. Each row that held a question starts with what the owner did.

The owner has settled one point, and it stands here so that the record is whole: the canvas is public. Asked where round 3 goes, the owner chose the existing public canvas. So anyone with the link reads every screen, and the privacy rule of this guide holds with no exception.

### Names, tables and first choices

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 1 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 16). The label reads "Seen from" where the brief says "Embedded in". The brief uses "embedded" and "switch the embedding". The owner later spoke of "seeing spot from the irish setter perspective", and a newcomer does not know "embedded". No screen draws two labels. | "Embedded in", the brief's words. "Seen as" is a third option. |
| 2 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 17). The Concepts table gains the column "Sits under" and a filter with four choices. The cell reads "Under …" or "Outside the concept **word**". The owner's own words, "subset of", stand in the hint. | "Subset of" in the table. |
| 3 | The Elements table gains a column of marks and a filter by mark. The heading reads "Checked against the JSON Schema of **{concept}**". The filter names the words that could not be checked too. | Leave the marks out of the table and show them on each word's page only. A reader would then open each word to find the ones that fail. |
| 4 | The Nodes table keeps one filter. Each stored label is a button. With none pressed the table lists every node. Pressing several lists the nodes that carry any of them. Nodes with no name of their own come last. | Add a second filter, by kind of node. Or put the nodes with no name of their own first. |
| 5 | A concept's Relationships table opens without its HAS_ELEMENT rows, the rows that say which element is in which set. A type filter adds them, and a line says where they are. The owner turned down a like offer once: for the Nodes table the owner chose "Every node". | Open with every type on, and the HAS_ELEMENT rows last. |
| 6 | The graph picker lists no names for the kinds a reader cannot choose. It shows the count and one line. The option the owner chose says the kinds "are listed". | List the names as plain text. |
| 7 | The trail follows the nine rules (a) to (i) of B13. With no route the Explorer builds the trail from where the thing sits. A search result, a Nodes table row, a pasted tapestryKey, a short address and a change of the graph in view each start a new trail. | Change any rule of B13. For example, keep the reader's earlier trail when a search result opens. |
| 8 | A word that fails, or that the Explorer could not check, shows Tier 1: its name and description, with a link to Advanced for the rest. This follows the brief. It also sends a reader who does not read JSON to stored JSON. | Show the fields the word does hold at Tier 2, with the faults marked on them. |
| 9 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 18). Round 3 has no image screens. The brief asks for images by name. The concept **image** has no elements on the owner's instance, and the approved scope defers a node that stands for a file. One screen shows the real, empty concept. | One image screen, as a declared sample. |
| 10 | Links take the accent color, and words stand where pictograms stood. Three rules clash. The brief says to use the design system. The design system's notes say its pictograms come from an icon kit. The product team's guardrail bars icon kits. The owner kept the guardrail on 2026-12-11. | Allow the design system's icon kit in the Explorer. |
| 11 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 19). A word that several concepts reach, opened with no route, opens seen from the most specific concept. A word with several chains lists them by the name of their most specific concept. This sets aside the brief's sentence that a word opened from the Nodes table opens seen from the concept **word**. | The concept **word** where the graph joins the word to it, as the brief's sentence says. |
| 12 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 20). As it opens, the picture of a graph draws no HAS_ELEMENT line from a superset to a concept header directly in it. Pressing the type in the picture's foot draws those lines. No screen draws the pressed state. | Draw them from the start. Or never draw them. |

### What a word is, and what a table counts

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 13 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 21). How the Explorer tells a word. The owner's answer: a node is a word if and only if its data is expected to be JSON. The product team's reading: every element of a concept is a word today, because every concept's validation node is a JSON Schema. An element of a concept whose elements are files is not a word, and the instance holds none. A tag node, a change entry, a person node and a placeholder are not words. The terms panel states this reading as the Explorer's own. The owner settled one case on 2026-12-10: a header, a set or an item that no concept reaches is not a word (PRD D53). | Another rule for what a word is. |
| 14 | The Concepts table counts 98 rows. 92 are concepts with a superset. 6 are concept headers with no superset in this graph, each with counts of 0. The filter has a fourth choice for those 6. The counts 27 and 65 of two other choices are inferred. | Mark the six rows another way, or leave the fourth choice out. |
| 15 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 22). A concept's Properties table lists its property nodes. Fields that the JSON Schema names with no property node go in a note, and the count leaves them out. | List and count every field the JSON Schema names. |
| 16 | Inside a tapestry the Concepts table lists the concepts that the tapestry's own list names. A concept header that is in the tapestry only as an element of another concept shows under that concept's Elements. | List every concept header the tapestry holds, whatever brings it in. |
| 17 | The graph picker files the concept graph of each concept under "One concept's own graph", and its two other graphs under "Other". That gives 92 and 184. The domain document files them so, under decision 8 of the discovery brief. The option the owner chose for that decision names this filing, so the filing is the owner's choice. The row keeps its number so that the numbers hold. A reader can choose neither kind in the first version. | File all three graphs of a concept under "One concept's own graph". That gives 276 and 0. |

### The marks and their words

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 18 | The marks read "Passes", "Fails" and "Could not be checked". The brief says "marked pass or fail". The owner chose three marks. The forms "Passes" and "Fails" are the design's. | Other words for the three marks, such as "Pass" and "Fail". |
| 19 | Every reason under a mark is a sentence that the Explorer builds by rule. A finding with no rule shows "The JSON Schema reports a finding that the Explorer has no sentence for." and the product's own words under "Show details". | Show the product's own technical words for every finding. |
| 20 | Changed by the owner on 2026-12-11 (PRD D57, open question 23). The lines under a mark. Under the reason that graphContext is missing, the owner kept "The Explorer only reads. An instance's owner builds words from the Dashboard." Under the word types reason, seen from the concept **word**, the line names the cause and the remedy: "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it." It shows only where the Explorer can tell that the instance's JSON Schema of the concept **word** is older than firmware's. Where it cannot tell, the reason carries RL6, as other reasons do. Eleven screens still draw the old line, "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." | No line names a cause or a remedy, as the screens drew it. |
| 21 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 24). The Explorer works a mark out when the reader opens the page. It keeps none. | Keep marks, and show when the Explorer worked each out. |
| 22 | Only the three marks are pills. A Fails mark is solid. What a stored place holds is plain text: "Holds · JSON", "Holds · text that is not JSON", "Holds · nothing". | Show what a stored place holds as a pill too. |
| 23 | A caption on a field value stands apart from the marks. A value that is no link, or a link to a node outside the source concept, gets a caption and changes no mark. | Count such a value as a fault of the word. |
| 24 | A relationship's page has no tier line. The brief gives a relationship tiers. Its own values show as a field list. | Give a relationship's page the three tiers, as the brief says. |

### The frame and the tables

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 25 | The top bar gains four things: the page's name, the instance's web address, a role line and the link "Glossary of terms". The brief asks for the wordmark at the left and the account menu at the right. | Keep the top bar to the wordmark and the account menu, and move the four things into the page. |
| 26 | The account menu gains one entry, "Explorer". It sits after "Tapestry Dashboard", and only an instance's owner or an admin sees it. On the canvas words stand where the menu's pictograms are, and "House" stands for the name of the house point of view. | Another place in the menu, or another way into the Explorer. |
| 27 | "Searching as" changes nothing in the Explorer. Every list shows everything the graph holds, from everyone's point of view. That is the product team's reading of decision 3 of the discovery brief. | Let the choice under "Searching as" change what the Explorer lists. |
| 28 | A row of a table is not clickable. Its name is the link. The brief says each row opens. | Make the whole row open the page, as the brief says. |
| 29 | A table's filter box is apart from search. It filters that table by name. The label of each control says which it is. | One box that does both. |
| 30 | A page of a table is 25 rows, and a row is 48 px high. The brief calls the Explorer a dense tool. The reason: a control needs a target 44 px high, and one page fits two screens. | More rows to a page, or lower rows with smaller targets. |
| 31 | A page opens with a kind line, a title and one sentence. The sibling pages of the product open with a kicker, a bold title and a lede. | The head of the sibling pages. |
| 32 | The Explorer uses terms that the style guide of the Second Brain product bars on that product's pages, such as "element" and "schema". That ban stays with that product. | Bar those terms here too, and find plain words for the brief's terms. |
| 33 | A term with a hint is a button, and a column heading holds two buttons. One opens the hint. The other sorts. | One button in a heading, which sorts. The terms panel alone would explain the terms. *(Proposed on 2026-12-30, not decided: one button that sorts, under [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md).)* |
| 34 | Dates are in UTC. | The reader's local time. |
| 35 | No motion, and no one-key shortcut. State changes are instant. The "/" key does nothing. | Allow motion on a change of state, or a key that moves focus to search. |

### What a name opens, and the trail

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 36 | A set, a property, a JSON Schema node and a graph node open as words. Each shows the word page with one block above the tier line. | A page of its own kind for each. |
| 37 | A concept header listed as an element opens as a word. A concept's name in the Concepts table, the trail or a picture opens the concept's overview. | Open the concept's overview from every place. |
| 38 | The switch changes no step of the trail. The owner's answer on the trail speaks of a jump from one route to another, and says the owner has not thought those options through. Going back to a step shows the word seen from the concept that step had. | Let the switch rewrite the trail so that it runs through the chosen concept. |
| 39 | A concept header with no superset has a page with two tabs. It is a row of the Concepts table with counts of 0. | Give it no concept page, and open it as a word only. |

### A tapestry

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 40 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 25). Inside a tapestry, a link to a node outside it stays a link. Opening it widens the graph in view to the whole graph. One line under the trail says so, with "Back to {tapestry}". A link by key whose target sits outside the tapestry carries the caption "outside {tapestry}". | Stay inside the tapestry, and show the node with a notice and a link to the whole graph. Or draw the link as plain text. |
| 41 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 26). Inside a tapestry the picture follows the graph. The preview of a line says for each property whether the tapestry's own list names it. | Follow the tapestry's own list only. |
| 42 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 27). A tapestry's page has no Relationships tab. The previews in its picture name its relationships. | A tab that lists the tapestry's relationships as a table. |
| 43 | A tapestry's Nodes table gains the column "In by". It says what brings each node in: the tapestry's list, a concept's graph or a class thread. | Leave the column out. |
| 44 | A node that a tapestry lists and the graph does not hold stays a row. It reads "Not in this graph" with the slug as listed. | Leave such a row out, and say how many are missing. |

### Relationships

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 45 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 28). A word's Relationships tab leaves out two kinds of row: HAS_TAG, which joins the word to its tag nodes, and AUTHORS, which joins it to its author. A line counts the tag nodes and points to Advanced. | List them as a last group that opens closed. |
| 46 | A concept's Relationships table gains the column "Listed by". It names the graph of the concept that lists the row, or the class thread. | Leave the column out. |
| 47 | Each shape of ENUMERATES shows as the graph holds it. ENUMERATES is the relationship that says where values come from. In its second shape it runs to a JSON Schema node. There the page shows the JSON Schema's fixed list beside the elements of the other concept, with both counts. No sentence says that one takes its values from the other. | Say in a sentence that the JSON Schema takes its values from the other concept. |

### Pictures

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 48 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 29). The picture of the whole graph has two states. It opens at reading size: pairs in rows of five, in name order, with names. "Fit all" and "Reading size" are text buttons. On the whole graph a line between two pairs shows for the selected pair only. Inside a tapestry every line shows. | Open on "Fit all", a map of every concept with no names. Or draw every line at once. |
| 49 | A concept that takes values from itself draws no line. The pair carries a text button. One dashed line stands for every property and set that joins the same two concepts. | Draw a line for each property, and a loop for a concept that takes values from itself. |
| 50 | The picture draws no superset whose concept header is outside the graph in view. | Draw it, marked as outside. |

The picture "Concept headers only" makes three calls of this table's kind, all after the owner's answers. Its design round put each open point to the owner on 2026-12-19, and PRD D68 to D77 record the answers. The two reviews of the write-up then found the page's line targets off their lines and stubs lying on each other, and the product team set three rules that the owner was not asked about (the entry "Concept headers only"): how a line target finds its place where the lanes leave no room; which lane a line takes where a leaving line and an arriving line meet at one height; and that the upper and lower thirds of D77 hold on any side edge that carries values lines running both ways, not only between two cards that provide values for each other. Each keeps a rule the owner approved working, and none changes a look the owner chose. Shown the three, the owner let them stand on 2026-12-19, choosing "They stand (Recommended)" over "Ask me each". Two things the page drew before the owner was asked, X184 on a card whose concept takes values from itself and X258 in the place of a line to itself, the owner confirmed in that review (D77).

### Search and addresses

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 51 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 30). Search matches a whole word or the start of a word. It returns words and concepts. It does not look in tag nodes, change entries, person nodes or placeholders. | Match letters in the middle of a word too. |
| 52 | The address carries what B24 lists. A route longer than twelve steps keeps its first two and its last ten. The two panels are not in the address. The spelling in B24 is a proposal for engineering. | A shorter address with no route. A shared link would then open with a trail built from where the thing sits. |
| 53 | A relationship has no tapestryKey. Its address holds its type and the tapestryKeys of its two ends. | Give a relationship no page of its own, and show it in a preview only. |
| 54 | An agent or a tool opens no page. It hands a person a link. This guide writes the form of the link for the people who run agents and tools (B16). No screen shows an agent or a tool where to read that form, and the requirements document of the next phase names the place. | Let an agent or a tool open the Explorer itself. The approved scope leaves that out of the first version. Or design a place in the Explorer that states the form. |

### Advanced

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 55 | Confirmed by the owner on 2026-12-11 (PRD D55, open question 31), save its last sentence, which was not part of the question. The owner gave two answers about two stored places. The first: Advanced says whether each place holds JSON, whether each passes the JSON Schema, and whether the two differ. The second: two places are equivalent only when they are strictly equal. The screens apply both answers to three places and to every pair of places. Advanced judges each place alone. A place that holds nothing reads "Could not be checked" there. | Judge the places together, or set one place aside. |
| 56 | Kept by the owner on 2026-12-11, with its three points left open until story 18 is planned (PRD D57, open question 32). Advanced shows a second json tag node where a word has two. The screens draw the real case, where the two are strictly equal. Three points stay open, and no screen writes them as open. First: which json tag node the word's mark uses when the two differ. Second: where another person wrote the word, the instance stores its own changes to that word apart from the word's JSON. Nobody has said whether the Explorer applies those changes before it checks the word. No screen draws a word that has such changes. Third: which place the word's mark reads once tapestryValue holds JSON. | Name the json tag node the mark uses, or rule that two that differ fail. Say whether the Explorer applies those changes. Name the place the mark reads once tapestryValue holds JSON. |
| 57 | The tapestryKey and tapestryValue show among the Neo4j properties. The owner's brief leaves these two properties out of the list of raw properties. The tapestryKey also shows at the head of Stored JSON. | Leave the two out of the table of raw properties, as the brief says. |
| 58 | Advanced opens on "Neo4j properties". So the tapestryKey is one step from a word's page and the stored JSON two. The approved journey "The Builder Checking the Graph" lists the two steps as a friction. | Open Advanced on "Stored JSON". |
| 59 | Stored JSON keeps three cards, one for each place. | One table with a column for each place. |
| 60 | The author shows as "Author on record". A node that a graph operation makes carries the instance's assistant as its author, whoever made it. | Another label. Or leave the author out where it is the instance's assistant. |
| 61 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 33). A person node shows no name. It shows a public key cut to 8 characters. | Show a name that the graph holds for that public key. |
| 62 | The Nodes table offers no sort by date. A list of what changed lately is a later phase. | Add a sort by date to the first version. |

### Words

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 63 | On the overview of a concept outside the concept **word**, the sentence X97 states the consequence and says that the Explorer cannot change it. It leaves the judgment to the reader. The owner's test is that a reader spots this as a problem. | Word it as a warning, or name the fix. |
| 64 | A node that is not a word has a kind line of the form "Node · a tag node, which is not a word". | A kind line that names the kind alone, such as "Node · a tag node". |
| 65 | The product team set the words of every string that the brief does not give, the strings L1 to L15 included. Calls 85 and 92 hold the strings L16 to L25. Each string follows the language rules: active voice, no "part" for a field or a section, no "copy" as a noun. | Other wording for any string. The words file lists each one. |
| 66 | Two lines under "Could not be checked" are the design's own. The first line, "This is not a fault in the word. The Explorer had nothing it could check.", is true only for a word with no JSON document. So two more lines serve the two other cases: a word whose JSON the Explorer cannot read, and a JSON Schema the Explorer cannot use. | Other words for the two lines, or one line for all three cases. |

### Privacy on the public canvas

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 67 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 34). Real text changes on a screen where the privacy pass requires it. The brief says the data must be real. No screen shows any person's name. Lists show real rows chosen from those that hold none. A declared sample replaces a value that needs a surname. A declared sample also stands for the title of a manuscript or a letter, because a title leads a reader to its author. The web address is a sample, and the pass cuts every key. "[the owner]" marks a replaced first name inside stored text. Two names from the owner's physics stay real, because neither holds a person's name: "MERW" and "The RHF probability interpretation". One declared sample tapestryKey stands for different nodes on different screens. | Allow a surname inside a term in print. More physics rows could then be real. Or ask for a sample in place of the two physics names that stay real. |
| 68 | The refusal on a screen names the reader by a cut sample key. The product shows the account's name. | A sample account name on the canvas, in place of the key. |

### The design system

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 69 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 35). The screens build some pieces by hand where the Brainstorm design system has a piece. They are tabs, input, select, alert, badge and chip, empty state, tooltip, label, skeleton, avatar, dialog, the card round a table, a button that is a link, a quiet text button and a pressed choice. This guide gives the fault of each as a gap in the design system. The screens mount the button, the card and the wordmark as they are. The account button is a plain disc with no person in it, because the canvas is public. The brief says "Use its real components where it has them". | Mount the design system's pieces as they are and accept their faults. Or fix the design system first. |
| 70 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 35). Focus is a purple outline. The design system's ring is cyan and fails contrast on a light ground. | Keep the design system's ring and accept the fault. Or fix the design system first. |
| 71 | The page ground is flat. The product's own pages have a wash. The canvas does not allow a wash. | The wash of the product's own pages, in the build. |

### Journeys and the build

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 72 | The screens draw the brief's one journey as two. Rover has one concept, so the journey with the switch in its middle runs on Decentralized Lists, through the concept custom nip. The brief names the word Spot. On the owner's instance the concept dog holds one element, Rover, so the journey on the concept dog opens Rover. | One journey on another real word. Or add the brief's example to the instance, so that one journey can run on the brief's own names. |
| 73 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 36). The product team built round 3 in two steps. It built a first set of eight screens and the four shared parts, and the product team reviewed that set. Then it built the rest, and everything went onto the canvas together. | In a later round, see the first set on the canvas before the product team builds the rest. |

### Smaller calls on real text

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 74 | No screen draws the description of the tapestry test ontology. The stored text is a test string. | Draw it as stored. |
| 75 | A concept's description that names a company or a product shows as stored. The privacy rule covers persons, hosts, keys and paths. | Remove the names of companies and products too. |

### Further calls

| No. | What the screens assume | What the owner could choose instead |
|---|---|---|
| 76 | The three sheets and the trail screen carry words of their own. Each sheet has a title, one sentence and the names of its specimens. The trail screen names nine actions. The last line of the search panel is the link "Open the results page". | Other words for any of them. The words file lists each one. |
| 77 | No round 3 screen sets the Explorer's width beside the narrow column of the sibling pages. The brief asks to see how the two fit. A screen of an earlier round of the canvas drew it. Round 3 keeps that layout: a page is no wider than 1280 px in a 1440 window. | A round 3 screen that shows the two side by side. |
| 78 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 35). The design system has no token for 44 px, a line width, the sizes of panels and inputs, or a stacking order. The Explorer adds its own tokens for them, and this guide lists each as a gap in the design system. The canvas needs a fixed value for the color of a picture's line and for positions inside a picture. The product team's guardrail bars a hardcoded color or size in a component. | Add the tokens to the design system first. |
| 79 | Search keeps one limit of today's search. Where a word's JSON sits in the Tapestry LMDB and no longer in the graph, search finds the word by its name and description only. The scope document keeps the limit as the product team's call. No screen draws it. | Make search read the Tapestry LMDB too, in the first version. |
| 80 | Every reason of a fail carries a line. Under a missing field, a missing section, the word types reason and a finding with no sentence, the line reads "The Explorer only reads. It changes no word." It tells a reader that the Explorer asks nothing of the reader. | No line under those reasons. Or a line that says where a person changes a word. |
| 81 | Two reason sentences have a second form. Where the JSON Schema asks for one value and the word holds a list, the reason reads "{path} must be the one value {value}. It holds a list: {items}." Where a word passes the JSON Schema of the concept that the value names, the word types reason reads "The JSON Schema of the concept **{concept}** asks for “{constant}” among this word's word types. They hold {what they hold}." Real case: tapestry protocol passes the JSON Schema of the concept **tapestry** and fails the JSON Schema of the concept **graph**. | One form for each reason. |
| 82 | Confirmed by the owner on 2026-12-11 (PRD D57, open question 37). Where two saved reads of the instance disagree on a count, the screens take the number of rows of that concept's own table. Where no saved read gives the rows, the screen shows a declared sample. | Take the product's list of concepts as the source. |
| 83 | Some places with nothing to show hold one sentence and no control: "No brains yet." (X61), X64, X65, X98 and X109, among others. A control stands only where one leads somewhere useful. | A second sentence for each that says what will show there and where a person adds it, and a control in each. The design guardrail asks for this. |
| 84 | Where a reading state is one value or one line, words stand in its place and no bar shows: X21, X104, TL6, X145, a trail step's cut key and X210. | A skeleton bar in each of those places. The design guardrail asks for a skeleton at least. |
| 85 | An empty Concepts table reads the title "No concepts yet." (L16), and an empty Nodes table reads "No nodes yet." (L17). Each body says what will show there and where a person adds it, in the form of X107 and X108. No screen draws either state. | Other words for either, or a screen that draws each. |
| 86 | A reader who is signed out during a visit sees X29 and the filled button "Sign in" alone in the main area, in the look of a refusal. The context row goes, and the top bar shows no role line. No screen draws it. | A panel over the page that keeps the page in view under it. |
| 87 | Confirmed by the owner on 2026-12-11, with a layout for phones named for a later phase (PRD D57, open question 58). The narrow layout starts under 1024 px. A window under 760 px keeps the narrow layout at 760 px wide and scrolls sideways. *(Proposed on 2026-12-30, not decided: [ADR tapestry-explorer-finish/0008](../../engineering-team/decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md) would let pages opt out of the 760 px floor one by one, starting with Set up. [ADR tapestry-explorer-finish/0009](../../engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md) would add the concepts page.)* | Another width for the change, between 761 and 1439 px. A layout for phones in a later phase. |
| 88 | The box "Go to page" takes a whole number, and Enter opens that page. A number past the end opens the last page, and any other entry opens no page. Pressing "… {n} more" in the trail shows the hidden steps in its place until another page opens. No screen draws either at work. | A floating list of the hidden steps. A sentence under the box for an entry that is not a page number. |
| 89 | The account button and the identity header of the account menu are the product's own, as on its other pages. On the canvas they show a plain disc and the bare role, because the canvas is public. | The plain disc and the bare role in the product too. |
| 90 | A value in a cell that the Explorer could not read, such as a relationship's record or the name of a link's target, keeps its words in the cell, and the strip X43 with "Try again" stands over the card. | The words in the cell alone, with no strip. |
| 91 | The trail cuts a step's name longer than 32 characters in the middle and keeps whole words: at most 14 characters before " … " and 16 after, as in "superset for … manuscripts". So two steps whose names share their first words stay apart. A cut link carries the whole name as its accessible name. The step in view shows its cut form, and the page's main heading holds its whole name. | Cut at the end of the name. Or cut in the middle only where two steps of one trail would read alike. |
| 92 | The product team set the words of the strings L18 to L25. They name the canvas's caption under a cut stored text, the row of a concept whose sets no read gives and the counts of a table of one page. They also name an empty table on a word's Relationships tab, a tapestry's label button with no count and the label "Neo4j id". L24 and L25 are the accessible names of the button X184 and of a link to a tag node. Call 85 holds L16 and L17. | Other words for any of them. The words file lists each one. A tapestry's label button could show X170 with its count. |
| 93 | A Property tree draws only the nodes that IS_A_PROPERTY_OF joins. The set of properties of a concept has no IS_A_PROPERTY_OF, so the tree leaves it out, and the Core nodes table lists it. The Property tree of the concept grok bot draws eight nodes and seven lines. | Draw the set of properties in the tree too, with a line of another type. |
| 94 | No screen draws the caption X143, on a link that names a node outside the source concept. The screens hold no such link. This guide keeps X143 in words (B12). | A screen that draws X143 on a declared sample link. Or no such caption. |
| 95 | A concept header opened as a word reads its concept's name twice in the trail, as in "tag › Core nodes › tag" on R3-StoredTwoTags. The trail follows rule (f) of B13: the first step is the concept, and the last is its header node. | Another last step for the header node, such as its role. Or a trail that names the concept once. |
| 96 | The caption X202 stands under "Author on record" whatever the value, "No author recorded" included. | The caption only where an author is on record. |

## Changing the graph: the pieces every change shares

**Status:** draft for review, 2026-12-14. Loom task A12.1, the design round of the roadmap block A12 ("Tapestry Explorer: change the graph", from proposal P-214). The tasks A12.5 to A12.14 build the screens that change the graph, and each builds from this section.

This section adds to the guide. It changes nothing above it except principle 1 and the five strings named under "Strings that change". Every rule above still binds a screen that changes the graph: one accent, no icon kit, 44 px targets, the 2 px focus outline, Light and Dark, no motion, tokens only.

**Where the screens are.** Ten screens stand on their own canvas, "Tapestry Explorer: changing the graph, the shared pieces": https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd. The folder [tapestry-explorer-wireframes-phase2](./tapestry-explorer-wireframes-phase2/) beside this guide holds a copy of each screen's file. The screens use the Explorer's own token files, `explorer-tokens.css` and `explorer-own-tokens.css`, as the built Explorer does. An eleventh screen, [DescriptionOptional](./tapestry-explorer-wireframes-phase2/DescriptionOptional.dc.html), came with the design addition of 2026-12-15 ("A required description, made optional"). It stands in the folder and is not yet on the canvas. Three more, [Relationships](./tapestry-explorer-wireframes-phase2/Relationships.dc.html), [Sets](./tapestry-explorer-wireframes-phase2/Sets.dc.html) and [MoveElement](./tapestry-explorer-wireframes-phase2/MoveElement.dc.html), came with the design addition of the same day for relationships, sets and moving an element, and stand there too. A fifteenth, [NewConcept](./tapestry-explorer-wireframes-phase2/NewConcept.dc.html), came with the design addition of the same day ("Making a concept"), and is likewise in the folder only. One more, [EditWord](./tapestry-explorer-wireframes-phase2/EditWord.dc.html), came with the design addition for editing a word and adding a field from a word ("Editing a word, and a new field from a word"). [PlaceInConcept](./tapestry-explorer-wireframes-phase2/PlaceInConcept.dc.html) came with the design addition for placing a word in a concept and taking it out (Loom A12.7), and stands there too.

**Where the words are.** The new strings stand in the words file under the family CH (section 4.9 there). This section cites them by id.

**What the operations decide.** Every change goes through one of the graph's operations (`src/operations/catalog/graph/`). The operation checks it and answers. The Explorer adds no rule of its own: it shows what the operation will do, sends the change, and shows the answer. Where this section says what an operation does, it reads the operation's own description on staging at 2b2b1d3cd.

### The new principle 1

Principle 1 reads, from Phase 2:

> **The Explorer reads first.** A page opens on what the graph holds, and a change control never stands in the way of reading it. A control that changes the graph sits in the card or table it changes, and only a reader the operations let write sees one: the instance's owner and its admins. Every change goes through the graph's operations, which check it, and the Explorer shows their answer in their own terms.

The first version's rule, "The Explorer only reads", holds for the first version's screens and for any reader the operations do not let write.

**Who sees a change control.** The operations' web route lets the owner and the admins write (`owner-and-admins`). So the owner and an admin see the change controls, and nobody else sees one. A reader who may not write sees no disabled control either. An admin's change to a concept the owner protects is held by the operations (`src/operations/protected.js`). The Explorer shows the controls all the same, and a held change comes back as a refusal (CH47). Decision 3 at the end of this section asks whether to hide those controls from an admin.

### Where a change control sits

A change control is a text control (the look above: 44 px, `body-small`, `--text-link`, no ground, no edge). It sits at the right end of the head of the card or table it changes. The card's title stays at the left, so the head reads "what this is" first and "what you can do to it" second. A page-wide change, such as a delete, sits at the right end of the title row.

| What changes | Page | Where the control sits | Its words | Operation | Task |
|---|---|---|---|---|---|
| A new element | P5, a concept | head of the Elements table card | CH1 | `create-element` | A12.5 |
| A new concept | P1, Concepts | head of the Concepts table card | CH2 | `create-concept` | A12.6 |
| A word's fields | P7, a word | head of the Fields card | CH3 | `update-node` | A12.8 |
| A new field | P7, in the edit form | the foot of the form | CH4 | `add-property` | A12.8 |
| Concepts {name} is an element of | P7, a word | head of that card, and one control beside each concept | CH5, CH6 | `add-to-concept`, `remove-from-concept` | A12.7 |
| A concept's properties | P5, Properties tab | head of the Properties card, two controls at the end of each row but the primary property's, and one in the cell "Takes its values from" | CH7, CH195, CH161, CH200, CH201 | `add-property`, `update-property`, `remove-property`, `enumerate`, `unenumerate` | A12.9 |
| Relationships | P7, a word's Relationships tab | head of the table card, and two controls at the end of each row | CH8, CH95, CH9 | `add-relationship`, `remove-relationship`, `batch` | A12.10 |
| Sets | P5, Sets tab | head of the Sets card, and two controls at the end of each row but the superset's | CH10, CH110, CH111 | `create-set`, `link-set`, `unlink-set`, `delete-set` | A12.11 |
| Moving an element | P7, a word | beside the set in "Concepts {name} is an element of" | CH11 | `move-element` | A12.12 |
| Renaming or deleting a concept | P5, a concept | right end of the title row | CH12, CH13 | `update-concept`, `delete-concept` | A12.13 |
| Deleting a node | P7, a word | right end of the title row | CH14 | `delete-node` | A12.14 |

Screen: [Main](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-Main), Rover's page with its controls.

- **Reason.** Reading stays first (principle 1). A control beside what it changes needs no words to say what it acts on, and the reader finds it where they are already looking.
- **A delete names its node and ends with "…"**: "Delete Rover…". The dots say that a question comes before anything happens.
- **A control whose change the operation would refuse every time does not show.** A word's page for another author's word shows no "Delete" (`delete-node` deletes only the instance's own elements), and the name of another author's word is plain text in the edit form (only its author renames it, CH22).

### The edit form

A form opens in place, inside the card whose control opened it. There is no modal and no other page.

- **A new thing** opens its form at the top of the card, above the table, in a box with a 1 px hairline and `--radius-lg`. The table stays under it, so the reader sees what is already there.
- **An edit** turns the card's own rows into inputs. Each row keeps its field name at the left in mono, as the card shows it when reading.
- **Labels.** Each input has a visible label above it or, in an edit, the field name at the left. No placeholder. A required field says so in words after its label (CH16), never with an asterisk. The words come from the concept's JSON Schema: a field the schema requires is required.
- **Inputs.** 44 px high, a 1 px `--text-muted` edge, `--radius-md`, the card ground. A long text field, such as a description, is a text area of two or three lines.
- **What a field holds decides its input.**

| The field holds | Its input |
|---|---|
| text | a text input; a text area for a description |
| a number | a text input that takes a number, decimals among them ("3.5"; owner's decision, 2026-12-15, stories 17 and 20) |
| a date | a text input, with the form it takes in the line under it (CH28) |
| yes or no | two radio buttons, "Yes" and "No" |
| one of a concept's elements (an enumerated field) | a secondary button that opens a chooser (below) |
| a link by key | a secondary button that opens a chooser over the whole graph in view |

- **The slug** has no input. The operation makes it from the name. The form says what it will be (CH17).
- **A required description.** Vinney ruled on 2026-12-14 that an element needs no description of its own. A concept's JSON Schema may still require one: the starter schema of `create-concept` did until task A12.4 changed it, and a concept made before keeps it. Where it does, the line CH18 stands under the description, with the text control CH19. Pressing it takes `description` out of the concept's required fields at once, with no question first. This is the one change in the form that is not to the element. The subsection "A required description, made optional" below designs it whole (design addition, 2026-12-15). It retires the question CH20 of this round's sketch (decision 10).
- **Another author's word.** `update-node` stores a change to another author's node in this graph only, in the instance's own sections for that node (the node property `tapestryOwnSections`). When the graph reads the node, those sections are laid over the JSON the author published (`overlaySections`: a section of the instance's replaces the author's section of the same name, and adds the ones the author lacks), and the author's JSON itself does not change. The form says so under its title, in the reader's words: "Your changes extend the JSON that {public key} published" (CH21). Its name is plain text with CH22.
- **A new field.** "Add a field to {concept}" (CH4) adds a row with a field name input and a choice of what it holds (CH23, CH24). The line under it (CH25) says the field becomes a property of the concept, so every element can hold it. This is `add-property`, and the change follows the owner's rule that an ontology grows with use.
- **Buttons.** The filled button comes first and says what it does with the node's name (CH26). "Cancel" (CH27) is a text control after it. While a form is open its filled button is the page's one filled button.
- **Nothing about signing or sending.** `create-element` signs nothing and sends nothing, but the form does not say so: signing and sharing belong to the sharing screens of a later phase. CH29 is retired.

Screens: [NewElement](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-NewElement) (press "Make Rover" to see the saving state), [EditFields](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-EditFields), [NarrowNewElement](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-NarrowNewElement).

#### The chooser

An enumerated field or a link by key opens a chooser: a floating card under its button, 400 px wide or the width of the cell if that is less.

- At its top, a filter box with the visible label CH30.
- Then one row for each choice, 44 px high: the choice's name, and its tapestryKey cut to 8 characters in mono at the right. Two choices with one name differ by their keys.
- The current choice has the muted ground and the body color, in semibold. The other choices take the accent.
- Under the rows, the caption CH31 says where the choices come from. How the word's JSON stores the choice (a link by key: "tapestry:" and the key) stays out of the form.
- Esc closes it and returns focus to its button. Choosing closes it too.
- **A field that holds a list** of a concept's elements shows the elements chosen over its button, numbered, in the order they are held. The button then reads CH500, and each choice goes at the end. Each element has "Remove" (CH502), and "Move up" (CH501) but for the first. One element may stand twice, unless the JSON Schema refuses it. Design addition of 2026-12-22 (ADR fibercode-v2/0008), for the owner's review.
- **A concept its weft retired** says so under its name (CH504) and beside its name in the table of concepts (CH505). It keeps its elements, and its Elements tab has no "New element". Design addition of 2026-12-23 (ADR fibercode-v2/0013), for the owner's review.

### Saving, and saved

- **Saving.** The filled button reads CH32 ("Saving Rover…", "Making Rover…"), and every control of the form is disabled. No spinner and no motion (principle 10).
- **Saved.** The form closes, the card shows what the graph now holds, and a toast stands at the foot of the window: "**Saved.** Your change to {name} was saved." (CH33), with the links "See the change" (CH34) and "Close" (CH64). "See the change" opens the change entry that the operation recorded (P10).
- **A new element saved** adds its row to the table, and the toast reads CH35 with "Open {name}" (CH36). The reader stays on the table, so making several elements in a row takes no trip back.
- **Nothing to save.** When the operation answers that nothing changed (`unchanged`, `already-exists`), the toast says so (CH37). It is not a failure.

#### The toast

- **Source:** hand-built from tokens. The Brainstorm design system has no toast. The product already has one, on its map page (`.bsd-tm-toast` in `ui/src/styles.css`): a dark box centered at the foot of the window. The Explorer's toast follows it, with three changes for this guide's principles: a rectangle with `--radius-lg` (only a mark is a pill, principle 5), no motion (principle 10), and controls in it.
- **Visual:** fixed, centered, `--space-6` above the foot of the window, at most 560 px wide. The ground is the body color, `hsl(var(--foreground))`, and the text is the page ground, so the toast stands apart from every card on both appearances. A 16 px hand-drawn tick leads, in the text color. "Saved." is semibold, then the sentence in `body-small`. The two controls are 44 px text controls in the accent of the opposite appearance: the Dark link `#a78bfa` on the Light toast, and the Light accent `#7237ff` on the Dark toast, so each passes 4.5:1 on its ground. `--shadow-lg`.
- **Behavior:** it has the role `status`, inside a live region, so assistive technology reads it once. It stays until the reader presses "Close", makes another change, or leaves the page. It does not time out, because it holds a link a reader may need time to reach. One toast at a time: a new change replaces it.
- **Screen:** [Saved](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-Saved).

### The name is taken

The commonest mistake an agent made with the brain tool was making a node that already existed under the same name. So the form of a new element and of a new concept looks the name up while the reader types.

- **When.** After the reader leaves the Name input, or stops typing for a moment, the Explorer looks for nodes of the graph with the same name, case aside (`lookup-name`, a read added for this box: `lookup-nodes` looks nodes up by tapestryKey, not by name).
- **What shows.** A box under the Name input, linked to it by `aria-describedby`. Its first line counts the matches (CH38). One row for each, on a two-column grid: at the left, the name in semibold over one line with the kind, who made it and the tapestryKey cut to 8 characters; at the right, one text control, right-aligned and centered on the row, so every row's control lines up at the same edge whatever the text's length. Rows have `--space-2` above and below and a 1 px rule between them. The new row has no key:
  - "Open this {name}" (CH39) for a node already in this concept;
  - "Add this {name} to {concept}" (CH40) for a node in another concept. That is `add-to-concept`, and the form closes when it is done, with the toast CH72.
- **Making a new one is the third choice, with the same weight.** The last row of the box is "A new {name}" (CH41), laid out like the rows above it, with the text control "Make a new {name}". Until the reader chooses it, the rest of the form (the slug line, the other fields and the filled button) stays hidden, and only "Cancel" shows under the box. Choosing it shows the rest of the form, as the next step, and its control turns to the body color and reads "Making a new {name}"; pressing it again hides the rest. A name in use never blocks a new node: anyone may publish anything (invariant 2), and two authors' Rovers are two nodes. (Vinney's review, 2026-12-14: as a plain line under the list, the way to a new node did not read as leading to the fields below.)
- **One case the operation decides.** When one of the instance's own elements of this concept already has the name, `create-element` makes nothing and answers with that element (`already-exists`). So the box says so (CH42), that element's row offers "Open this {name}" (CH39), and the box has no third choice: a new element of this concept with this name cannot be made.

Screen: [NameTaken](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-NameTaken). Press "Make a new Rover" on it to see the next step.

### Fields that need a change

When the JSON a change would leave does not fit the concept's JSON Schema, the operation refuses it and names every problem (`invalid-fields`, `value-not-allowed`).

- A failure panel stands at the top of the form: the title CH43, the sentence CH44 with the count.
- Each problem stands under its own input, starting with "Needs a change:" in semibold (CH45). It says what the JSON Schema of the concept requires, in the JSON Schema's own terms. The input takes a 2 px body-color edge, `aria-invalid`, and `aria-describedby` naming its problem line.
- Nothing here is red but the panel (principle 5). The words and the heavier edge carry the problem, so a reader who cannot see color still finds it.
- **Save anyway.** `update-node` takes `tolerate`: the owner's principle that a node may be saved with problems and fixed a step at a time. So the panel of an edit offers the secondary button "Save anyway" (CH46). The word then shows its Fails mark until the problems are fixed. `create-element` takes no `tolerate`, so the form of a new element offers no "Save anyway".
- Focus moves to the first input with a problem.

Screen: [FieldProblems](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-FieldProblems).

#### How the Explorer words a problem

The Explorer builds each "Needs a change" line by rule, from what the JSON Schema check reports for the problem: the JSON Schema keyword that failed (`required`, `type`, `enum`, `format` and so on), the field's path, and the keyword's own values. It writes no sentence by hand for one concept. The marks already work this way: the reason sentences RS2 and RS6 are built from the same three things.

| Keyword that failed | The line (CH45) | Where the hint comes from |
|---|---|---|
| `required` | "the JSON Schema of the concept **{concept}** requires {field}." | the keyword alone |
| `type` | "… requires {a number · text · yes or no · a list} here." | the keyword's type, in the words of CH24 |
| `enum`, `const` | "… requires one of: {values}." For an enumerated field: "{value} is not one of the elements of {concept}. Choose an element of {concept}." | the keyword's values, or the concept the field takes its elements from |
| `format` | "… requires {a date · a date and time · an email address · a web address} here, in the form {example}." | a fixed table in the Explorer, one example for each format that the JSON Schema standard defines: `date` 2021-04-02, `date-time` 2021-04-02T09:30:00Z, `email` name@example.com, `uri` https://example.com |
| `pattern`, `minLength`, `maximum` and the other limits | "… requires {what the limit says, in words} here." | the keyword's value |
| any keyword | after the line, the field's own `examples` or `description` from the JSON Schema, when its author wrote one: "For example: {first example}." | the JSON Schema itself, so a concept's author can give any field a hint |
| a keyword the Explorer has no rule for | "The JSON Schema reports a problem with {field} that the Explorer has no sentence for." with "Show the technical details" (CH53) | the problem's keyword and path |

So a hint never needs inferring: it comes from a table the JSON Schema standard fixes, or from words the concept's author put in the JSON Schema.

**What the operations must give.** Today a refusal `invalid-fields` lists each problem as a field path and an English message only (`_schemas.js`, `problemsOf`). `check-node` already reports the keyword and its values for each finding (`_check.js`). Task A12.5 needs `create-element` and `update-node` to report the same with each problem. Until they do, the Explorer shows the operation's message under the field.

### A refusal

Any other refusal sits in the look of the failure panel, inside the card that was changing. The rest of the page stays as it was.

- **The title says what did not happen, in the reader's words:** "Rover is still an element of dog", "dog is not deleted". Where the Explorer has no words for a refusal, the title is "Not saved" (CH43).
- **The first sentence says why, the second what to do.** The Explorer translates each refusal code that the tasks A12.5 to A12.14 meet. The words file lists them under CH47 to CH52, one for each code, and a task that meets another code adds its words there.
- **The way on is a control.** When the operation names a way on, such as "add it to another concept first", the panel carries it as a text control: "Add Rover to a concept".
- **No command-line words.** The operations word their messages for agents and the command line: they name rules by design number ("design D9"), the reserved concept **word**, and commands such as `graph add-to-concept`. None of that reaches a page. A refusal the Explorer has words for shows only its title, its sentence and its controls, each control the Explorer's own ("Add Rover to a concept", "Delete Rover…"). A refusal with no words of the Explorer's shows CH54 and "Show the technical details" (CH53), which opens only the refusal's code in mono, for the reader to pass to an admin. The operation's message stays in the change entry and the server log (Vinney's review, 2026-12-14).
- **"Try again"** (X33) stands only where trying again could work: the Explorer could not reach the graph, the graph answered with an error of its own, or another change came first. A refusal by a rule offers no "Try again": the same change would be refused the same way.

Screen: [Refused](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-Refused). The message on it is `remove-from-concept`'s own, refused by the rule `node-has-a-concept`.

### Confirm before a destructive change

A change asks first when it deletes a node, a set or a concept, or when it would take more with it than the one thing the reader pressed. Removing one relationship, or taking a word out of one concept, asks nothing: the operation records each in a change entry, and the reader sees at once what changed.

- **Where.** A card in place: under the title row for a page-wide delete, under the row for a row's delete. Its control takes the body color and semibold while the card is open, so the reader sees what opened it.
- **What it says.** The title CH55 asks the question with the node's name. The sentence CH56 leads a list of everything that goes with it, one row each: each relationship as "Rover `LIVES_ON` the farm", each tag. The list comes from the operation's dry run (`dryRun: true`), so it lists exactly what the operation will take. `delete-node` gains its dry run in task A12.2. Past 10 rows, the list ends "and {n} more" (CH57).
- **What stays.** One fixed sentence, "Nothing else is deleted." (CH58). The list above it is the whole of what goes, so the page never builds a sentence about the rest of the graph. `delete-node` records the node as it was in its change entry, so a mistaken delete can be undone from there; the confirmation does not say so until the Explorer has a way to undo.
- **The buttons.** The filled button reads "Delete Rover" (CH59); the list above it says what else goes. It is the page's one filled button. "Keep Rover" (CH60) is a text control after it. Esc keeps.
- **No red.** Principle 5 keeps red for a Fails mark and a failure panel. The confirm card is a card, and its exact words and counts do the work.
- **When the dry run finds something in the way** (`blocked`), the card becomes a failure panel that lists each thing in the way with its way on, and it has no delete button.
- Focus moves to the card's title when it opens and returns to the control that opened it when it closes.

Screens: [ConfirmDelete](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-ConfirmDelete), [DarkConfirm](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-DarkConfirm).

### A required description, made optional

**Status:** design addition for review, 2026-12-15. Story 6 of the change epic, "Make a required description optional" (`engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.md`, Loom A12.5, part 3 of 3). It completes the sketch under "The edit form" above and changes one call of that sketch: the offer no longer asks first (decision 10). The words are CH18, CH19 and CH65 to CH71 in the words file, section 4.9.

**The need.** Vinney ruled on 2026-12-14 that a concept has its own description and each element need not have one. A concept made from now on requires only a name and a slug (A12.4). A concept made before keeps a JSON Schema that requires a description of each element, so its new-element form refuses a blank description (`invalid-fields`). The form offers to change that rule for that concept, where the reader meets it.

**What the offer changes.** The concept, never the element. The Explorer calls `update-property` on the concept's description property with `required: false`. The operation rebuilds the concept's JSON Schema from its properties in the same write, signs nothing, and records a change entry. Every later element of the concept may then leave its description empty. An element already made loses nothing: a JSON Schema that requires less turns no element that fitted into one that does not.

#### Where the offer stands

- **Before a refusal.** In the line under the Description input, the line that input names by `aria-describedby`: CH18 ("The JSON Schema of the concept **dog** requires that each element have a description."), then the text control CH19 ("Make the description optional for dog") on the same line. When the line is full, the control wraps under the sentence, at its left edge. Reason: the reader decides whether to write a description while looking at that input. The offer stands where the decision is made, and the sentence before it says why the field is required, so the control needs no more words.
- **After a refusal.** When the reader made the element with the description blank and `create-element` answered `invalid-fields`, the problem line CH45 ("**Needs a change:** the JSON Schema of the concept **dog** requires `description`.") takes CH18's place, and CH19 follows it on the same line. CH18 goes: the problem line already says what the JSON Schema requires, and one fact said twice under one input is noise. The failure panel at the top of the form reads as story 4 sets it: "Not saved" (CH43) and CH44 with the count.
- **No offer for a concept that does not require a description.** No line shows.
- **No offer where `update-property` would refuse every time.** The guide's rule holds: a control whose change the operation would refuse every time does not show ("Where a change control sits"). `update-property` changes only this instance's own concepts, firmware's aside. So two cases show CH18 (or CH45, after a refusal) with a sentence in CH19's place and no control:
  - a concept this instance did not make (`not-own-concept`; the operation counts a concept made with the owner's own key here too): CH70, naming who made the concept in the words of its kind line;
  - a concept that comes with the firmware (`firmware-concept`): CH71.

  The reader then knows that the description must be written, and why the Explorer offers no way round it. Decision 12 puts the owner's-key case to the owner.
- **Only in the form of a new element.** Editing a word's fields (CH3) offers nothing: the story's scope is the new-element form, and an edit already has "Save anyway" (CH46).

#### The control

A text control, the look of every change control: 44 px high, `body-small`, `--text-link`, no ground, no edge. Its words name the field and the concept, so it needs no accessible name of its own.

- **Reason for a text control.** It changes the graph but makes nothing in the form, so it must not compete with the form's one filled button, "Make Rover" (CH26). A secondary button would weigh it like the chooser buttons beside it, which set an element's value. A text control inside the sentence that explains it reads as a way round the rule, which is what it is.

#### It asks nothing first

Pressing CH19 sends the change at once. The A12.1 sketch asked first, in place (CH20). This addition retires CH20 and moves its sentence into the toast (CH66). Reasons:

1. This guide asks first only before a change that deletes, or that takes more than the one thing the reader pressed ("Confirm before a destructive change"). This change deletes nothing. It takes one field name out of a required list, and every element that fitted still fits.
2. The control already says the whole change, with the field and the concept by name. A question would say it again.
3. The operation records the change in a change entry, and the toast links to it ("See the change").
4. The sentence the question held, that each element of **dog** may now leave its description empty, still reaches the reader: in the toast, after the change, when it is true.

What the reader cannot yet do in the Explorer is make the description required again. That is out of the story's scope, and the Properties card of task A12.9 changes a property's required flag. Decision 10 puts this call to the owner.

#### While the change goes

- The control reads CH65 ("Making the description optional for dog…") in `--text-muted` and ignores presses. It carries `aria-disabled="true"`, not the `disabled` attribute, so focus stays on it: some browsers drop focus from a control that becomes disabled.
- The form's filled button and "Cancel" are disabled until the answer, because an element made now would be checked against a JSON Schema that is changing.
- The inputs stay open to typing. The change touches the concept, and nothing the reader typed.
- No spinner and no motion (principle 20).

#### Made optional

On `updated`, the form reads the concept again and redraws its fields from the new JSON Schema, at once:

- The Description label loses "· required" (CH16).
- The line under the Description input goes: CH18 and the control before a refusal, the problem line and the control after one.
- After a refusal, the panel counts again. The problem `required` on `description` is gone by definition, so the count drops by one, and CH44 takes its form for one field when one is left. When none is left, the panel goes. The other problem lines stay as the operation reported them until the next "Make".
- Everything typed stays: the name, a description already begun, every other field. The form re-reads the concept's JSON Schema, never the reader's values.
- Focus moves to the Description input: the control that held focus is gone, and that input is what changed. A screen reader then reads its label without "required".
- The toast ("The toast", above) reads CH66, "**Saved.** The JSON Schema of the concept **dog** no longer requires a description. Each element of **dog** may leave its description empty.", with "See the change" (CH34), which opens the change entry that `update-property` recorded, and "Close" (CH64) with the accessible name CH67. When the reader then makes the element, CH35 replaces it, one toast at a time. The change entry stays in the change log.
- On `unchanged` (another reader made the description optional while the form was open), the form re-reads the concept all the same, and the toast reads CH68 with "Close" alone. It is not a failure.

#### Refused

A refusal of the offer leaves the description required and the form as it was. The failure panel at the top of the form, the place story 4 gives every failure of the form, says why.

- **Its title is CH69**, "The JSON Schema of the concept **dog** still requires a description". It says what did not happen, in the reader's words ("A refusal", above). "Not saved" (CH43) would mislead here: the element was not being made.
- **Its sentence follows the code.** `protected-concept`, an admin's change to a concept the owner protects, reads CH47. The Explorer could not reach the graph: CH52 with "Try again" (X33), which sends the offer again. Any other code: CH54 with "Show the technical details" (CH53).
- **After a refusal by a rule**, such as `protected-concept`, the control goes, and CH18 stands alone under the input, because the same press would be refused the same way. After CH52 the control stays, because trying again could work.
- **One panel to a form.** When a panel of fields that need a change already shows, the refusal's panel replaces it. The problem lines under the inputs stay, so the reader loses nothing they need.
- **Focus** moves to the Description input, as on success. The panel has the role `alert`, so assistive technology reads it once.

#### Keyboard, focus, narrow width, Light and Dark

- CH19 stands in the tab order right after the Description input. Enter and Space press it. Its focus shows the 2 px accent outline, 2 px off the control (principle 18).
- The line that holds CH18 or CH45 and the control is the input's description (`aria-describedby`), so a screen reader says why the field is required when the reader reaches the input.
- The toast keeps the role `status` inside a live region.
- **Under 1024 px** the sentence takes the full width of the card and the control falls under it, at its left edge, still 44 px high. At 760 px nothing scrolls sideways, and the toast wraps its sentence over its two controls, as on [Saved](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-Saved).
- **Light and Dark** draw the same states with the same words. No new color and no new token: the control takes `--text-link` of each appearance, its saving words `--text-muted`, the panel the failure tokens of each appearance, and the toast the body color as its ground with the accent of the opposite appearance on its links, as every toast does. Nothing is red but the failure panel (principle 5).

#### What the Explorer needs to know

For Architecture, not for the page:

- Whether the concept's JSON Schema requires `description`: the form reads that JSON Schema already.
- The tapestryKey of the concept's description property, which `update-property` takes. Story 6 leaves the Architect one question: a concept whose JSON Schema requires `description` but that has no description property. Where the Explorer cannot name the property, the offer does not show, and CH18 stands alone.
- Who made the concept, and whether it comes with the firmware, to choose between CH19, CH70 and CH71. The concept's page shows who made it already.

Screen: [DescriptionOptional](./tapestry-explorer-wireframes-phase2/DescriptionOptional.dc.html). The strip at its top switches between six states and between Light and Dark: the offer; making optional; made optional, with its toast; after a blank description; refused, because the owner protects **dog**; and a concept another author made. Pressing the offer in the first or the fourth state shows the second. The strip is not part of the page.

### A concept's properties, and where a property's values come from

**Status:** design addition for review, 2026-12-15. Story 18 of the change epic, "A concept's properties: add, change and remove one", and story 16, "A property's values from a concept" (`engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md` and `16-a-propertys-values-from-a-concept.md`, Loom A12.9, parts 1 and 2). It reuses this section's pieces as they stand: the change control, the form in place, saving, the toast, the refusal, the field that needs a change and the confirm card. Its forms take the shared form's looks as story 15 sets them: a one-line input at most 480 px wide, 16 px between rows, a 16 px semibold title, and the lines under an input in `body-small`, 4 px under it. The words are CH161 to CH195 (story 18) and CH200 to CH218 (story 16) in the words file, section 4.9. Decisions 25 to 32 at the end of this section list its calls.

**The need.** An ontology grows with use: a concept gains its properties as its elements need them. Today the reader reads a concept's properties on its Properties tab (B9) and leaves the Explorer to change one. The operations decide everything below: `add-property`, `update-property` and `remove-property` change a property and rebuild the concept's JSON Schema in the same write; `enumerate` and `unenumerate` link a property to the concept its values come from and take the link out. Each records a change entry, signs nothing, changes only this instance's own concepts, firmware's aside, and reports how the concept's elements fare after the write without letting that report stop it.

#### Who sees what on the Properties card

- **A writer on this instance's own concept** (the owner or an admin; principle 1): "Add a property" (CH7) at the right end of the card's head, after the caption CP5, laid out as the Elements card's head. Each row ends with "Change {property}" (CH195), then "Delete {property}…" (CH161), each with an accessible name that names the property and the concept in full. Story 16 adds "Choose a concept" (CH200) or "Stop taking values from {source}" (CH201) in the column "Takes its values from" (below). A build of story 18 alone draws the table without those two.
- **Rows with no control.** The primary property's row, which no operation changes, carries the caption "primary property" (CH165) under its name, as the superset's row carries "superset" on the Sets tab. A row whose property node another author made has no control, and the line CH164 under the caption names it. A marked field, whose values the graph copies onto its elements' nodes, has "Change {property}" and no "Delete {property}…": `remove-property` refuses it every time.
- **A concept the operations will not change.** No control anywhere on the card, and one line under the caption says why: CH162 for a concept that comes with the firmware, CH163 for one this instance did not make, in the form of CH71 and CH70.
- **Any other reader** sees the Phase 1 table, with no control, not even a disabled one, and no caption under the primary property.

**Where the controls stand (decision 25).** A writer's table has a sixth column with no heading, after "Takes its values from", 20% of the table; the other five take 20, 16, 10, 16 and 18%. Its two text controls stand right-aligned and wrap onto a second line when the names are long. Under 1024 px the sixth column goes, the five take Phase 1's 24, 18, 12, 23 and 23% again, and the two controls stand under the field name, in the name cell, at its left edge: the five columns then keep at least 664 px, which fits the card at 760 px, so "Parent property" stays in view and a property under a group still reads as under that group.

#### Add a property

"Add a property" opens a form at the top of the card, under the head and above the table, in the box of "The edit form" (16 px in from the card's sides and foot, 16 px padding, 16 px between rows, a 1 px hairline, `--radius-lg`). The control is gone while the form is open. Title: CH166, "New property of dog". Focus goes to Name. Top to bottom:

1. **Name** (X127) with "· required" (CH16), a one-line input. Under it, the line CH167: the name becomes the key of the field in each element's JSON, and no change renames a property.
2. **What the property holds** (CH168): seven radio buttons in X117's words, "text (string)" to "null (null)", the stored word in mono, wrapping onto as many lines as the width needs. "text (string)" is chosen when the form opens (decision 28).
3. **What each item of the list holds** (CH169): the same seven, shown only while "list (array)" is chosen, "text (string)" chosen at first. It goes to the operation as the list's `items`.
4. **Required by the JSON Schema of dog** (CH170): "Yes" and "No" (X118), "No" chosen.
5. **Description** (X127): a text area of three lines, not required.
6. **Where the property goes** (CH171): "At the top level of **dog**", chosen, then one "Under {group}" for each group (object) property of the concept. Shown only when the concept has a group property; otherwise the top level is the only place, and the form does not ask.
7. The filled button CH172, "Add coat to dog", then "Cancel" (CH27). Until a name is typed it reads "Add a property to dog", disabled, as CH141 does.

The form does not ask where the values come from (story 18, owner's decision 5): the reader adds the property, then chooses on its row.

- **Saving.** The button reads CH173, "Adding coat to dog…", and every control of the form is disabled. No motion.
- **Added** (`added`). The form closes, the table reads the graph again with the new row, focus returns to "Add a property", and the toast reads CH174 with "See the change" (CH34) and "Close" (CH64).
- **Already there** (`already-exists`): CH175 with "Close" alone.
- **Cancel** closes the form at once, asking nothing, with focus back on "Add a property".

#### Change a property

"Change {property}" opens a card in place under its row, in the look of a row's move or confirm card (decision 26): a row of its own whose one cell spans the table, the one exception to rule 1 of "Table card", as on the Sets and Relationships tabs. The control takes the body color and semibold while the card is open. Title CH176, "Changing the property breed"; under it CH177, which says the name does not change. Then, each as the graph now holds it: "What the property holds" (CH168) and, for a list, CH169; "Required by the JSON Schema of **dog**" (CH170); "Description" (X127). The filled button "Save breed" (CH26), "Saving breed…" (CH32) while it goes, then "Cancel". Focus goes to the first radio button that is chosen.

- **Saving asks nothing first** and sends only what the reader changed (owner's decision 3). A change of type or required flag deletes nothing, the change entry records it, the same card undoes it, and the toast counts what it did.
- **When what it holds cannot change**, the seven radio buttons give way to the current type as plain text, with the line under it that says why, by the rule that a control the operation would refuse every time does not show: CH178 for a group (object) property with properties under it; CH179 for a marked field; CH219 for a property that takes its values from a concept (story 16, owner decision 3 on ADR 0016), which must go on holding text or a list of text. Required and Description stay open. When another change chose a source while the card was open, the save is refused (`enumerated-field`) and CH190's panel reads CH310.
- **Changed** (`updated`): the card closes, the table reads the graph again, focus returns to "Change {property}", and the toast reads CH180. **Unchanged**: CH181 with "Close" alone.

#### Delete a property

"Delete {property}…" (decision 27) opens the confirm card of "Confirm before a destructive change" under the row, built from `remove-property`'s dry run (story 18 adds it):

- CH55, "Delete owner?". When properties are under it: CH56, "Deleting owner also deletes:", then one row each in the form of CH182, "the property phone, under owner", and CH57 past 10.
- CH183: how many of the concept's elements hold a value at that place, and that each keeps it, or that none does. The elements' JSON stays as it is; the line says so because "delete" alone could read as taking the values.
- CH58, "Nothing else is deleted.", then "Delete owner" (CH59), "Deleting owner…" (CH184) while it goes, and "Keep owner" (CH60). Esc keeps.
- **Removed** (`removed`): the card closes, the table reads the graph again, focus moves to the card's head, and the toast reads CH185. **Already gone** (`already-gone`): CH186 with "Close" alone.
- **A dry run that refuses** (another author's property node under it, a marked field under it) makes the card a failure panel titled "{name} is not deleted" (CH50's title) with the sentence by code, and no delete button.

#### What a change did to the elements

After an add, a change or a delete, when the operation reports elements that fitted before and no longer fit the concept's JSON Schema (`elements.stoppedFitting`), the toast's sentence is followed by CH187, "3 elements of **dog** no longer fit the JSON Schema of **dog**.", and the toast gains CH188, "Show the elements of dog that fail", before "See the change". It opens the Elements tab with the choice "Fails" pressed (decision 29). When the concept has more elements than the operation judges (`beyond`), CH187 takes its "At least" form. With none, the toast says nothing about the elements. A concept whose JSON Schema named fields with no property node (X119) loses that note after its first change, because the operation gives each field a node first.

#### Where a property's values come from (story 16)

Both controls stand in the column "Takes its values from", under its value, on the rows that take a change control (decision 30):

- **Choose a concept** (CH200), under "No concept" (X118), on a row whose property holds text (string) or a list of text. A row whose property holds anything else shows no such control and no line.
- **Stop taking values from {source}** (CH201), under the source's link, on a row whose property takes its values from a concept.

**The chooser** (decision 31). "Choose a concept" opens a card in place under its row, as "Change {property}" does, titled CH202, "Where the values of coat come from". It holds the chooser of "The chooser" as a card's content, not floating: the filter box (CH30), one 44 px row for each concept the operation takes, its name, then its tapestryKey cut to 8 characters in mono at the right, at most 8 rows in view with the rest scrolling inside the list, and the caption CH203 under the rows. The list leaves out **word**, the concept keyed `graphContext`, and each concept with no superset or with more than one; the caption names the first and the last. Esc closes the card and returns focus to "Choose a concept". The control takes the body color and semibold while the card is open.

- **Choosing sends at once**, asking nothing (story 16, owner's decision 2). The card closes; the control reads CH204, "Taking values from coat color…", in `--text-muted` with `aria-disabled="true"`, so focus stays on it.
- **Chosen** (`enumerated`): the table reads the graph again, "Takes its values from" names the concept as a link, focus moves to the row's new "Stop taking values from {source}", and the toast reads CH206 with "See the change" and "Close". When elements hold a value the link does not allow, CH208 follows the sentence, and CH209, "Open the elements of dog", opens the Elements tab. No element changes. **Already chosen** (`already-enumerated`): CH207, "Close" alone.
- **Stop** sends at once too. While it goes it reads CH205 in `--text-muted`. **Stopped** (`unenumerated`): the cell reads "No concept" with "Choose a concept" under it, which takes focus, and the toast reads CH210. **Already stopped** (`not-enumerated`): CH211.
- **Another concept** is a stop, then a choose: two presses, each a write the reader sees answered.

#### Refused

Everything typed stays. One panel at a time; the next send clears it.

- **Where.** A refusal of the add form stands at the top of the form, titled CH189; of the change card, at the top of the card, titled CH190; of the delete, in the confirm card's place, titled with CH50's title. A refusal of a choose or a stop stands at the top of the Properties card, under its head and above the table, titled CH212 or CH213, and focus returns to the row's control.
- **Fields that need a change**, under their input as in "Fields that need a change", each with the 2 px body-color edge, `aria-invalid`, `aria-describedby` and focus, and no panel: `bad-name` reads CH193 and `name-in-use` CH194 under Name; `bad-description` reads CH109 under Description.
- **Sentences by code.** `has-properties` CH191; `marked-field` CH192; `not-own-node` CH51, naming the property node; `refuses-references` CH214; `enumerated-elsewhere` CH215; `not-enumerable` CH216; `reserved-source` CH217; `no-superset` CH218. `protected-concept` reads CH47. When the Explorer could not reach the graph, CH52 with "Try again" (X33). Each of these takes the title of its place, as story 6's CH69 does, since the title says what did not happen and the sentence why. Any other code reads "Not saved" (CH43) as its title, then CH54 and "Show the technical details" (CH53), which opens the code alone; in the confirm card's place the title stays CH50's.
- After a refusal by a rule that would refuse the same press again (`marked-field`, `not-own-node`, `reserved-source`, `no-superset`, `not-enumerable`, and `enumerated-elsewhere`, by owner decision 5 on ADR 0016, so the row shows the other source as drawing state 17 does), the table reads the graph again and the control of that row follows what the graph now holds.

#### Keyboard, focus, narrow width, Light and Dark

- **Order.** The tab order follows what the reader sees. Wide: the field name's link, "Choose a concept" or "Stop taking values from {source}", then "Change {property}" and "Delete {property}…". Under 1024 px: the field name's link, "Change {property}", "Delete {property}…", then the control in "Takes its values from".
- **Focus.** A form's or card's first control when it opens; back to the control that opened it when it closes; to the card's head when its row is gone. Each focus shows the 2 px accent outline, 2 px off the control.
- **Under 1024 px** the add form's and the change card's rows stack, each input the card's width; the radio buttons wrap; the row's controls stand under the field name; the cards under a row take the table's width less 16 px each side. At 760 px nothing scrolls sideways: the table's five columns fit the card, and the toast wraps its sentence over its controls.
- **Light and Dark** draw the same states with the same words, with no new color and no new token. Nothing is red but the failure panel.

#### What the Explorer needs to know

For Architecture, not for the page:

- For each row: whether this instance's own key made its property node, whether its field is marked, how many properties are under it, and whether its type holds text or a list of text.
- Who made the concept and whether it comes with the firmware, to choose between the controls, CH162 and CH163.
- `remove-property`'s dry run: the properties it would take, each with its parent, and the count of elements that hold a value at that place (story 18, criterion 5).
- The concepts `enumerate` takes as a source, to list in the chooser (story 16 asks which of `reserved-source` and `no-superset` can be known before a send).
- What `update-property` does to a property with a source when its type becomes one that cannot hold a reference. The change card draws no line for it until the Architect answers.

Screen: [Properties](./tapestry-explorer-wireframes-phase2/Properties.dc.html), in the folder and not yet on the canvas. The strip at its top switches between seventeen states and between Light, Dark and 760 px: the writer's table; firmware's concept; another author's concept; a new property (press "Add coat to dog" for the saving state); added; changing breed; changing owner, its type locked; changed, with the count; delete owner?; deleted; nothing changed; refused: the name in use; refused: the owner protects dog; choosing a concept for coat; chosen, with the count; stopped; refused: chosen elsewhere. The strip is not part of the page. The properties of dog, the concepts coat color and dog breed, the counts, the authors and the keys are samples.

### Relationships, sets and moving an element

**Status:** design addition, 2026-12-15, for the Loom tasks A12.10 (relationships), A12.11 (sets) and A12.12 (moving an element), with what deleting a node (A12.14) still needed beyond "Confirm before a destructive change". The owner asked for it to be built on its recommendations without waiting for review, as with decisions 1 to 12. David and Vinney may still comment, and a change they ask for becomes a follow-up. Decisions 13 to 20 below list its calls.

The pieces above do most of the work: the control at the right end of a card's head or a row, the form in place, the chooser, the toast, the failure panel and the refusal in the reader's words. This addition says what each of the three tasks shows with them, and adds one piece they need: a chooser over the whole graph. The strings are CH74 to CH143 in the words file. Screens: [Relationships](./tapestry-explorer-wireframes-phase2/Relationships.dc.html), [Sets](./tapestry-explorer-wireframes-phase2/Sets.dc.html) and [MoveElement](./tapestry-explorer-wireframes-phase2/MoveElement.dc.html), in the folder and not yet on the canvas. Each has a strip at its top that switches between its states and between Light and Dark.

#### The chooser over the whole graph

The chooser of "The chooser" above lists one concept's elements. Adding a relationship and moving one of its ends need a node from anywhere in the graph, so this chooser looks the reader's words up instead of listing.

- **The same card.** A floating card under its button, 400 px wide or the width of the cell if that is less, with the filter box at its top (CH30) and 44 px rows.
- **It lists nothing until the reader types.** After a short pause in the typing, it looks the words up with `search-explorer`, the read the Explorer's search box already uses, and shows its first 10 results. Each row has the node's name, one line with its kind and the concept it is an element of, and its tapestryKey cut to 8 characters in mono at the right. Past 10 results the last line reads CH76, so the reader types more instead of scrolling.
- **Its caption** is CH75 while the box is empty, and CH77 when nothing matches.
- **What it cannot find.** `search-explorer` finds concepts and words, and leaves out tag nodes, person nodes, placeholders and nodes outside every concept. The caption says so (CH75), and those nodes stay reachable from the command line.
- Esc closes it and returns focus to its button. Choosing closes it too, and the button then reads the chosen node's name.

#### Relationships (A12.10)

The controls stand on a word's Relationships tab (P7), whose table lists the relationships that start or end at the word, with the columns "Relationship type", "The other node" and "Its kind". A concept's Relationships tab (P5) lists the relationships of the concept's own graphs and class thread, which firmware and the concept operations make, so it shows no change control.

**Which rows take a control.** `add-relationship` and `remove-relationship` take only a type the graph declares, as an element of the concept **relationship type**, and never a type reserved for another operation or the nostr import: every type firmware declares (the rule `relationship-type-allowed`). A row of a reserved type shows no control, by the rule that a control the operation would refuse every time does not show. When the table holds such a row, the line CH74 stands under the card's caption, so a reader who finds no control on a row knows why.

**Add a relationship** (CH8, at the right end of the card's head) opens a form at the top of the card, titled CH78, with three parts in this order:

1. **Which way it runs.** Two radio buttons under the label CH79: CH80 and CH81. CH80 is chosen when the form opens.
2. **Its type.** A secondary button CH82 opens the chooser of "The chooser" above, over the elements of the concept **relationship type** whose types the operations take. Each row shows the element's name, and its type in mono at the right, as the table writes it. Its caption is CH83. When the graph declares no such type, the button does not show: the line CH84 stands in its place, with the text control "New element" (CH1), which opens the concept **relationship type** on its Elements tab with the form of a new element open.
3. **The other node.** A secondary button CH85 opens the chooser over the whole graph.

Once all three are chosen, the line CH86 says the relationship the form will add, with its type in mono. The filled button reads CH87; until all three are chosen it reads CH141, disabled, and the line is not there. "Cancel" (CH27) follows it.

- **Added.** The form closes, the table reads the graph again, and the toast reads CH88 with "See the change" (CH34) and "Close" (CH64).
- **Already there** (`already-there`): the toast reads CH89. It is not a failure.
- **Refused.** The failure panel at the top of the form, titled "Not saved" (CH43). For `unknown-node`, the node the reader chose has left the graph since the chooser read it: CH90, and the reader chooses again. For `protected-concept`, CH47. When the Explorer could not reach the graph, CH52 with "Try again". For any other code, `undeclared-type` and `reserved-type` among them when another reader changed the types while the form was open, CH54 with "Show the technical details".
- A relationship carries no reason and no properties here: `add-relationship` takes only its two ends and its type.

**Remove** (CH9) stands at the end of each row that takes a control. It asks nothing first ("Confirm before a destructive change": the operation records the removal in a change entry, and the reader sees at once what changed).

- **While it goes,** the control reads CH91 in `--text-muted` with `aria-disabled="true"`, so focus stays on it, and the row's other control ignores presses.
- **Removed.** The table reads the graph again and the toast reads CH92. Focus moves to the card's head, since the row is gone.
- **Already gone** (`already-gone`): the toast reads CH93, and the table reads the graph again.
- **Refused.** A failure panel stands at the top of the card, above the table, titled CH94, with the sentence by code as above.

**Move** (CH95) stands before "Remove" at the end of the same rows. It moves the row's other end, the node in "The other node", and keeps the word whose page this is at its end: a relationship moved off this word would leave this page, so the way to move the word's own end is from the other node's page.

- Pressing it opens a card in place under the row, the place a row's confirm card takes. Its title is CH96, and the control takes the body color and semibold while the card is open.
- In the card, a secondary button CH97 opens the chooser over the whole graph. Once a node is chosen, the line CH98 says the relationship it becomes. The filled button reads CH99, then "Cancel" (CH27). Esc closes the chooser; with no chooser open, Esc does nothing, as in a form.
- **One write.** The Explorer sends one `batch` of two steps: `remove-relationship` of the row, then `add-relationship` of the moved one. The batch runs both or neither, so no reader sees the relationship at both nodes, or at neither (task A12.3 added the removal step).
- **Moved.** The card closes, the table reads the graph again, and the toast reads CH100.
- **Refused.** The card becomes a failure panel titled CH101, with the sentence by code as above, and the relationship stays where it was.
- **Properties are not carried.** The moved relationship is a new one, and `add-relationship` gives it no properties. A relationship made by `add-relationship` has none to lose. When the row's relationship holds properties, the card says so under its title (CH102), naming them, before the reader moves it.

Screen: [Relationships](./tapestry-explorer-wireframes-phase2/Relationships.dc.html).

#### Sets (A12.11)

The controls stand on a concept's Sets tab (P5), whose table lists every set the concept's class thread reaches, its superset first, with the columns "Name", "Sits inside" and "Elements directly in it".

**New set** (CH10, at the right end of the card's head) opens a form at the top of the card, titled CH103:

- Name, required (CH16), and the line "Its slug will be {slug}, made from the name." (CH17).
- Description, a text area, not required.
- "Put it directly in" (CH104): a secondary button that opens the chooser over the concept's superset and its sets, the rows of the table, with the caption CH143. The superset is chosen when the form opens, and its row in the chooser carries the caption "superset" (X183).
- The filled button CH105, then "Cancel".
- **Made.** The form closes, the table reads the graph again, and the toast reads CH106 with "Open {name}" (CH36), "See the change" and "Close".
- **Already made** (`already-exists`, this instance's own set of that name directly in the chosen parent): the toast reads CH107 with "Open {name}" opening that set.
- **A name that does not work** (`bad-name`) stands under the Name input as a field that needs a change, CH108, with the input's `aria-invalid` and `aria-describedby`, and focus moves to it. A description with a control character (`bad-description`) does the same with CH109. Any other refusal takes the panel at the top of the form, as for a new element.

**A row's controls.** Each row but the superset's ends with two text controls: CH110, then CH111. The superset's row has none: a concept's superset is placed and deleted with its concept (task A12.13).

**Change where {name} sits** (CH110) opens a card in place under the row, titled CH112. It lists each set the row's set sits directly in, one row each, with the control CH113 at its right end. Under the list, the secondary button CH114 opens the chooser over the concept's superset and sets, leaving out the set itself and the sets it already sits in, with the caption CH143. When the set sits in no set, the list reads "No set" (X148). Choosing one sends the change at once: the button names where it goes, and nothing else changes.

- Each change goes as soon as it is pressed and asks nothing first. Neither deletes anything, and each is recorded in a change entry. Putting a set in another set is `link-set`. Taking it out is `unlink-set`.
- **Put in.** The card reads the graph again and stays open, and the toast reads CH115.
- **Taken out.** The card reads the graph again and stays open, and the toast reads CH116. When the set now sits in no set and holds nothing (`unlink-set` answers `reached: false`), the toast reads CH117 with the control "Delete {name}…" (CH111), which opens the delete confirmation on its row.
- **Refused.** The card becomes a failure panel titled CH118. For `not-empty`, the set's last set may not go while it holds something: CH119, with the control CH114 as the way on. For a link firmware made (`firmware-link`) or one another author's letter claims (`peer-link`), CH120 or CH121, and the row of that link shows no control from then on, since the same press would be refused the same way. Otherwise the sentence by code as above.
- **Only this concept's sets.** The chooser lists the concept's own superset and sets. Putting a set in another concept's set brings every element below it into that concept, and each must then fit that concept's JSON Schema. That change belongs with the work on a node in more than one concept, and this design leaves it out.

**Delete {name}…** (CH111) stands on rows of this instance's own sets, and not on firmware's sets or another author's (`delete-set` refuses each every time). It opens the confirm card of "Confirm before a destructive change" under the row, from `delete-set`'s dry run:

- **Would delete:** CH55 as its title, CH56 over the list of what goes (each link to a set it sits in, and its tags, CH142), CH58, then the filled button "Delete {name}" (CH59) and "Keep {name}" (CH60).
- **Blocked:** the card becomes a failure panel titled CH50, one row for each reason with its count and its way on, and no delete button. The reasons and their words: elements, sets or concepts in it (`not-empty`, CH122); a field whose values are its elements, or that names it (`in-use`, CH123); another author's letter that points at it (`claimed`, CH124); and a relationship of another type between it and another node (`still-linked`, CH125). The Explorer does not send `withLinks`: a set's other relationships are removed one at a time, from its own Relationships tab.
- **Deleted.** The card closes, the table reads the graph again, and the toast reads CH126 with "See the change" and "Close". Focus moves to the card's head, since the row is gone.

Screen: [Sets](./tapestry-explorer-wireframes-phase2/Sets.dc.html).

#### Moving an element (A12.12)

The control stands on a word's page (P7), in the card "Concepts {name} is an element of", whose line for each concept says "An element of the concept **{concept}**. Directly in: {sets}." (X135).

- **One control for each set the word is directly in,** after the set's name in that line: "Move {name} to another set" (CH11), whose accessible name names the set it leaves (CH127). A word directly in the concept's superset alone has one control, after the superset.
- **It opens a card in place,** under that concept's line, titled CH128. Its secondary button CH129 opens the chooser over the concept's superset and its sets, leaving out the set the word leaves, with the caption CH143. The superset's row carries the caption "superset" (X183), so moving a word back up to the superset is one choice among the rest.
- Once a set is chosen, the line CH130 says the move, the filled button reads CH131, then "Cancel" (CH27).
- **One write.** `move-element` takes the word out of the one set and puts it in the other in one write, so no reader sees it in both, or in neither. The word stays an element of the same concepts, with the same fields.
- **Moved.** The card closes, the card "Concepts {name} is an element of" reads the graph again, and the toast reads CH132 with "See the change" and "Close".
- **Already moved** (`already-moved`): the toast reads CH133.
- **Refused.** The card becomes a failure panel titled CH134. For a membership firmware made (`firmware-membership`), CH135. For one another author's letter claims (`author-claim`), CH136. Otherwise the sentence by code as above. After either of the two, the control of that set no longer shows, since the same press would be refused the same way.
- **Across concepts.** `move-element` moves a word between the sets of one concept. A word that should be an element of another concept is added to it (task A12.7) and taken out of the first.

Screen: [MoveElement](./tapestry-explorer-wireframes-phase2/MoveElement.dc.html).

#### Deleting a node (A12.14)

"Confirm before a destructive change" above designs the confirm card, from `delete-node`'s dry run (task A12.2). This part adds what comes before and after it.

- **Who sees "Delete {name}…"** (CH14). It stands at the right end of the title row of the instance's own words only: not on another author's word, a person node, a placeholder, or one of firmware's own elements, and not on a concept header, a set, a property or a JSON Schema, each of which another operation deletes (`delete-node` refuses each every time).
- **Blocked** (`holds-elements`): other nodes are elements of a concept through this word, as through a set. The failure panel CH50 has one row, CH137, with the first of them by name, and no delete button.
- **Deleted.** The word's page is gone, so the Explorer opens the page of the first concept the word was an element of, as the dry run named it, on its Elements tab, and the toast reads CH138 with "See the change" (CH34) and "Close" (CH64). When the word's letter stays where it was sent (`letterRemains`), CH139 follows in the toast's sentence. Focus moves to the Elements card's head.
- **Already gone** (`already-gone`): another reader deleted it first. The Explorer opens the same concept page, and the toast reads CH140 with "Close" alone.
- **Any other refusal** takes the failure panel in the confirm card's place, titled "{name} is not deleted" (CH50's title), with the sentence by code as in "A refusal".

#### Keyboard, focus, narrow width, Light and Dark

Everything in "Keyboard, focus and names" and "A narrow window" holds here. In particular:

- A form's or card's first control takes focus when it opens, and focus returns to the control that opened it when it closes. When the row that opened it is gone, focus moves to the card's head.
- A row's controls stand in the tab order after the row's link, "Move" before "Remove", and "Change where {name} sits" before "Delete {name}…".
- Each control's accessible name names what it acts on in full (CH9, CH95, CH127), since a screen reader reaching "Remove" alone cannot see its row.
- Under 1024 px a row's controls fall under the row's text, at its left edge, still 44 px high. At 760 px nothing scrolls sideways.
- Light and Dark draw the same states with the same words. No new color and no new token.

### Editing a word, and a new field from a word

**Status:** design addition for review, 2026-12-15. Story 20 of the change epic, "Edit a word: its name, description and fields, and a value from another concept", and story 17, "Add a field from a word" (`engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md` and `17-add-a-field-from-a-word.md`, Loom A12.8, parts 1 and 2). "The edit form", "The chooser", "Saving, and saved", "Fields that need a change" and "A refusal" above design most of both, drawn in EditFields, FieldProblems and Saved. This addition draws and words only what those leave open. The strings are CH250 to CH258 (story 20) and CH265 to CH277 (story 17) in the words file, CH24 changes, and CH44 gains its form for one field in an edit. Decisions 38 to 43 below list its calls, and decision 49 the follow-up for story 20 of the same day (CH258, and CH44's form for one field: owner decisions 2 and 3 of ADR tapestry-explorer-change/0020).

Screen: [EditWord](./tapestry-explorer-wireframes-phase2/EditWord.dc.html). Its strip switches between ten states, Light and Dark, and 1440 px and 760 px. States 1 to 5 and 10 are story 20's, 6 to 9 story 17's. State 10 came with the follow-up and stands after state 5 on the strip. Every state of story 20 with the form open shows "Add a field to dog" (CH4) at the form's foot, as it stands once story 17 ships; until then the foot has no such control. The strip is not part of the page.

#### The edit's looks

The edit follows EditFields, and story 15's looks for the shared form (its ADR, Decision 12) do not reach it: the Fields card's own table, each input the full width of its cell, and the card's own title, "Editing {name}'s fields" (CH15), as an `h2` in the look `h4`, in the place of the title "Fields". The failure panel stands inside the card, `--space-4` from its edges, as FieldProblems draws it. Reason: an edit turns the card's rows into inputs in place, so each value stays on the row the reader was reading, under the same field name. The 480 px limit and the `--space-4` gap belong to a form in a box above a table. In a card no wider than `--container-prose` (48rem), a cell is about 500 px wide, so an input already stops near 480 px. Decision 38.

#### Story 20: what the edit adds

- **Another author's word, or one of firmware's own elements, whose section only their letter or firmware's file holds.** The head of the Fields card has no control. Under the head, above the table, one sentence says why, in `body-small`, `--space-4` from the card's sides and `--space-3` above the table: CH250 for another author's word, CH251 for one of firmware's own elements. It stands where "Edit {name}'s fields" would have drawn the reader's eye, so a reader who looks for the control finds the reason. State 4.
- **One of firmware's own elements, seen from a concept whose section this instance keeps beside it.** The form opens as for another author's word (CH21, CH22), with firmware's words: CH252 under the title, the name plain text with CH253 under it.
- **A name the graph cannot use** (`bad-name`, an emptied Name among them): the problem line CH254 under the Name input, the input with `aria-invalid` and `aria-describedby`, and focus moves to it. No failure panel and no "Save anyway": the panel counts fields that do not fit the JSON Schema, and `tolerate` saves no name the graph cannot use. The form of a new set does the same (CH108). State 3.
- **An enumerated field's button.** The caption under the field name, "one of the elements of {concept}", is CH255. The button's accessible name joins the field name, the caption and the value, by `aria-labelledby` (in EditWord, `ew-breed ew-breed-c ew-breed-v`), so a screen reader says "breed, one of the elements of breed, golden retriever".
- **Clearing an optional enumerated field.** The chooser offers no "none", so the text control "Clear {field}" (CH256) stands after the button, on the same line, when the field holds a value and the JSON Schema does not require the field. Pressing it empties the field in the form, with nothing sent: the button reads "Choose an element of {concept}" (CH257), the control goes, and focus moves to the button. The save then takes the field out of the word's section, as an emptied input does, and the card reads "Not set" (X83). A field with no value opens with its button reading CH257. State 2. Decision 39.
- **One field that does not fit.** The failure panel reads "Not saved" (CH43), then CH44's edit form for one field, which stands in CH44's row of the words file: "1 field does not fit the JSON Schema of the concept **dog**. Under that field is what the JSON Schema requires. Change the field and save again, or save Rover now anyway and fix the field later." Then "Save anyway" (CH46), as FieldProblems draws it for two fields. The panel counts fields, as the new-element form does, so two problems on one field read the form for one.
- **Saved, and the Explorer could not build the word.** The graph holds the change, but the Tapestry JSON that the Fields card and the mark read still holds what it held before. The save's answer says so (`cacheOutOfDate`): the build after the save failed, or it left alone a Tapestry JSON that may hold what the graph does not. The toast reads CH33 as after any save, since the change is saved. The page reads the word again, as after every save. Then one line, CH258, stands in the Fields card between its head ("Fields" and "Edit {name}'s fields") and its table, in `body-small` and the body color, `--space-4` from the card's sides and `--space-3` above the table: the place and the look of CH250. State 10. Decision 49.
  - **Its two forms.** After a save that changed the word, CH258's first form says that the change is saved in the graph, that the card and the mark read the Tapestry JSON from before the change until the word is built again, and that "Edit {name}'s fields" opens with the saved values. That last part holds because the form reads the graph and never the Tapestry JSON. After a save that changed nothing (CH37), the second form leaves out "Your change is saved", which would be false, and says that the Tapestry JSON can differ from the graph.
  - **Why a line, and why no tone.** With no line, a reader who just read "Saved" sees the old values in the card, concludes the save failed, and saves again or gives up. The line stands where the eye lands, over the rows that look wrong, and focus returns to "Edit {name}'s fields" just above it. It takes no red, because the save succeeded and red belongs to the failure panel. It takes no brand tint, which marks a selected row in the Explorer. It is the same kind of sentence as CH250, an account of why the card reads as it does, so it takes CH250's place and look, and the card keeps one pattern for that.
  - **Screen readers.** While CH258 shows, "Edit {name}'s fields" names the line by `aria-describedby`, so the control that takes focus after the save reads the line too. The toast's `status` region already says "Saved", and a second live region would talk over it.
  - **When it goes.** It stays while the reader stays on the word's page, after the toast's "Close" too. It goes when the page reads the word again from the start: the reader leaves the page and comes back, reloads it, or changes "Seen from". "Edit {name}'s fields" puts the form in the card's place, and after the next save the line follows that save's answer: gone when the Explorer built the word, CH258 again when it could not. On a fresh read the page cannot tell that the Tapestry JSON is out of step without reading the graph's JSON beside it, which PRD D61 rules out for the card. After a reload, Advanced's "Compared" card still shows the json tag node and the Tapestry JSON differing.
  - **After a new element, or "Add {name} to a concept".** The owner's widening of ADR tapestry-explorer-change/0020 builds the word after `create-element` and `add-to-concept` too. Their toasts (CH35, CH72) stay true when that build fails, and this follow-up gives them no line. A new word whose build failed has no Tapestry JSON, and its Fails mark already says why with RS4. See "What this round does not design" for the rest.
- **"Seen from" changed with the form open** acts as "Cancel": the form closes, its changes go, asking nothing (decision 4), and the card shows the fields of the concept now seen from. The switch keeps focus. Decision 40.

#### Story 17: the new field

- **The row.** "Add a field to {concept}" (CH4) adds two rows above the form's foot, and focus moves to the "New field" input:
  1. "New field" (CH23) at the left. At the right, the field name input in mono, then "Holds" (CH24) with four choices: "text", "a number", "a date", "yes or no". Under them, CH25 with the name as typed.
  2. The value, laid out as every field row of the edit: at the left, the field name as typed, in mono, as the label of the input; before a name is typed, the label reads "Value for {name}" (CH265). At the right, the input "Holds" gives, from the table in "The edit form": a date with CH28 under it, a number that takes decimals, "Yes" and "No", or text. Reason: the second row reads as the row the card will show after the save, so the reader sees the field as it will stand. Decision 41.
- **One new field at a time.** While the rows are open, CH4 does not show. Rows whose name and value are both empty are left out of the save, so emptying them takes the new field back out. A value with no name is refused with CH273, before any write.
- **The sentence in CH4's place.** `add-property` changes only this instance's own concepts, firmware's aside, so on another author's concept or a firmware concept CH4 does not show. One line in `body-small` stands under the foot's buttons, at its left edge: CH275 for a concept this instance did not make (the owner's own key counts as another author here, as decision 12 says for CH70), CH276 for a firmware concept. A line of its own, not the control's right-end place, so it wraps as a sentence and does not read as a control. State 5.
- **Saving.** One press, one saving state: "Saving {name}…" (CH32) through both writes, every control disabled.
- **Saved.** The form closes, the card shows the new field's row with its value, and the toast reads CH266 with "See the change" (CH34), which opens the word's change entry from `update-node`, and "Close" (CH64). When no field of the word changed and the new field has no value, `update-node` is not sent: the toast reads CH267, "See the change" opens the entry from `add-property`, and "Close" takes the accessible name CH277. When the property was already there (`already-exists`) and nothing else changed, CH37. State 7. Decision 42.
- **The field refused.** Nothing is saved. The failure panel reads "Not saved" (CH43) and CH274. Under the "New field" input stands the line for its problem: a name the form already shows (CH270, found before any write), `bad-name` (CH271), `name-in-use` (CH272), no name (CH273). The input takes `aria-invalid` and `aria-describedby`, and focus moves to it. `protected-concept`, CH52 and any other refusal take the panel as "A refusal" says. State 8.
- **The field added, the word's fields refused.** The field stays a property of the concept. The form redraws from the concept's new JSON Schema, as story 6's form does: the new rows become one ordinary field row, its value kept, and CH4 shows again. So a second "Save {name}" sends only `update-node`. The panel's title is CH268, its first sentence CH269, then the refusal's own sentence: CH44 with "Save anyway" and the problem lines for `invalid-fields`, or the sentence by code as story 20 gives it. Everything typed stays. State 9. Decision 43.

#### Keyboard, narrow width, Light and Dark

- "Clear {field}" stands in the tab order right after its button. The new rows' inputs follow the last field row, in reading order.
- **Under 1024 px** each row stacks, its field name above its input at the card's full width, and the new field's name input and "Holds" stack too. At 760 px nothing scrolls sideways. The rule is the Explorer's narrow rule, `max-width: 1023px`; EditWord's 760 px switch draws the same rule on a class.
- **Light and Dark** draw the same states with the same words. No new color and no new token.

### Making a concept

**Status:** design addition, approved by the owner 2026-12-15. Story 15 of the change epic, "Make a concept" (`engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md`, Loom A12.6). It reuses this section's pieces as they stand: the change control, the edit form, the name box, saving, the toast and the refusal. The words are CH144 to CH158 in the words file, section 4.9. Decisions 22 to 24 at the end of this section were approved with it.

**The need.** The brain tool's agents made one to three concepts before any element. Story 4 makes an element in the Explorer; this addition makes the concept first and lands the reader where its first element is made. `create-concept` takes a name (required), a plural and a description, and makes the slug from the name.

#### The control

- "New concept" (CH2), a text control at the right end of the head of the Concepts table card on P1, with the caption CP1 at the left. The head is laid out as the Elements card's: the caption with 16 px padding all round, the control 8 px in from the card's right edge, both centred on one line. Reason: "Where a change control sits".
- Only the owner and an admin see it, and only on the whole graph. Inside a tapestry nobody sees it, because a concept made there would not be in the tapestry's list and would vanish from the page it was made on (story 15, question 4).
- While the form is open the control is gone, as CH1 is. Cancel closes the form at once, asking nothing, and focus returns to "New concept".

#### The form

It opens at the top of the card, under the head and above the filter choices. Reason: the form changes the card, and the filters only narrow the table under it. Its box is the one of "The edit form": 16 px in from the card's sides and foot, 16 px padding, 16 px between items, a 1 px hairline, `--radius-lg`. Its title is CH15, "New concept". Focus goes to Name.

Top to bottom:

1. "Name" (X127) with "· required" (CH16): a 44 px input, at most 480 px wide. Under it, the slug line CH17.
2. The name box, when the name is taken (below).
3. "Plural" (CH144): the same input, not required. Under it CH145: "Left empty, the plural will be **cats**."
4. "Description" (X127): a text area of three lines, at most the prose width. Under it CH146: "Left empty, the description will be “Cat is a concept.”"
5. "Make cat" (CH26), the page's one filled button, then "Cancel" (CH27).

- **No slug input and no "Add a field".** The operation makes the slug, and a new concept has only its primary property.
- **The lines under an input** (CH17, CH145, CH146, and a problem line) take the look of CH18's line in "A required description, made optional": `body-small`, the body color, 4 px under the input, flush with its left edge, at most the prose width. The input names its lines through `aria-describedby`.
- **Why the two "Left empty" lines.** `create-concept` fills both inputs when they are left out, and the plural names the concept's superset and its sets. A wrong default ("dogss" from a typed "dogs", or "persons") would then be built into the concept, so the reader sees the value before it is made and can type the right one. Each line follows the Name as it is typed. It stays while the input holds text, since it is still true, so nothing appears or goes while the reader types. CH146 is more than story 15 lists (decision 24).
- **A Plural or Description left blank is sent as left out.** `create-concept` refuses a plural that is empty once trimmed, and the line says what leaving it empty does.

#### The name is taken

The box of "The name is taken" (story 5), in the same look: at most 640 px wide, 12 px by 16 px padding, a 1 px edge, `--radius-lg`, rows on a two-column grid with 8 px above and below and a 1 px rule between them. On the form of a new concept:

- **What it lists.** The concepts of the graph whose singular or plural name is the typed name, case aside. A word that is an element of a concept but is not itself a concept is not listed, because making a concept of that name makes no second concept (story 15, question 2).
- **First line:** CH147, "This graph already has a concept named dogs, in the singular or the plural. Open that concept, or make a new concept dogs."
- **Each row:** the concept's name in semibold, over CH148: "Concept · dogs (plural) · made by 9a410c3d… · 0a1b2c3d…". Reason for the plural: it shows why "dogs" matched the concept **dog**. The control is "Open the concept dog" (CH149), which opens that concept's page.
- **The third choice:** "A new concept dogs" over "Concept · under **word** · made by you", with "Make a new concept dogs" (CH150). Until it is chosen, the slug line, Plural, Description and the filled button stay hidden, and only "Cancel" shows under the box. Chosen, it turns to the body color in semibold and reads "Making a new concept dogs", and the rest shows. Pressing it again hides the rest.
- **Already made here.** When one of this instance's own concepts was made with the name, the first line is CH151, "You already made the concept **dog**. Making the concept **dog** again changes nothing.", the row offers CH149, and the box has no third choice. A concept that comes with the firmware, such as **set**, takes CH151's second form, and its row reads "made by the firmware". Reason: `create-concept` would make nothing, so the box offers nothing to make.
- **Concept words in the controls** (decision 22). By the strict terms, "this dog" and "a new dog" name an element of the concept **dog**. The rows of this box are concepts, so their controls say "the concept dog" and "a new concept dog".

#### Saving, and made

- **Saving.** The filled button reads CH32, "Making cat…", and every control of the form is disabled. No motion.
- **On `created`** the new concept's page (P5) opens on its Elements tab, not its Overview. Its empty table reads CH63, "New element" (CH1) stands at the head of its card, and focus is on "New element". The head of the page shows the names and description just given. Reason: Loom A12.6 asks for "its page, ready for New element", and the next step is one key away.
- **The toast** reads CH35, "**Saved.** cat was made.", with "See the change" (CH34) and "Close" (CH64), and no "Open cat" (CH36), because the reader is already on cat's page.
- The Concepts table lists the new concept when the reader goes back to it, because the page reads the graph again when it opens.

#### Already made, found only at the end

When `create-concept` answers `already-exists` and the box did not show it (the concept was made while the form was open, or the box's read failed), nothing is made. That concept's Elements tab opens with focus on "New element", and the toast reads CH152 with "Close" alone, its accessible name CH153. It has no "See the change", because no change entry was recorded. When the plural or the description given differs from what the concept holds, CH152's second sentence says that it was not saved: "The description you gave was not saved: the concept **dog** keeps its own." Reason: the page shows what the concept holds, and the toast says why it differs from what was typed.

#### Refused

Everything typed stays. The next "Make" clears the earlier problem lines and panel. One panel stands at a time.

- **`bad-name`.** CH154 stands under the input the refusal names, Name or Plural, before that input's own line. The input takes the 2 px body-color edge and `aria-invalid`, its `aria-describedby` names the problem line first, and focus moves to it. No failure panel: the operation stops at its first problem, so there is one, and the input that takes focus reads it. Nothing on the form is red.
- **`bad-description`.** CH155 under the Description text area, in the same way.
- **`key-in-use`.** The failure panel at the top of the form (role `alert`): the title "The concept dog house was not made" and CH156, which names the concept that has the concept key. Focus moves to the Name input, since another name is the way on. The panel has no control.
- **`not-installed`.** The same panel with CH157. No "Try again": the same press is refused until the firmware is installed.
- **Others**, as the shared pieces have them: `protected-concept` reads CH47; when the Explorer could not reach the graph, CH52 with "Try again" (X33); any other refusal, CH43 and CH54, with CH53 opening the code alone.

#### An empty Concepts table, for a writer

L16's title, "No concepts yet.", stays. For the owner and an admin on the whole graph, CH158 takes the body's place: "The concepts of this graph will show here. A new concept needs the concepts that come with the firmware, so install the firmware first, outside the Explorer. Then press “New concept” to make a concept of your own." "New concept" still shows in the head. Reason: the whole graph lists every concept header, the firmware's own included (**word**, **concept header**, **set**), so a whole graph with no concept is one whose firmware is not installed. There, `create-concept` refuses every new concept (`not-installed`), and the story's form of CH63, "Press “New concept” to make the first one.", would send the reader into that refusal. Decision 23.

#### Keyboard, focus, narrow width, Light and Dark

- **Order:** Name, then the box's controls row by row, then Plural, Description, the filled button and "Cancel". Enter in Name or Plural presses the filled button when it shows. Enter in Description starts a new line. Esc does not close the form.
- **Focus:** Name when the form opens; "New concept" on Cancel; "New element" on the page that opens after `created` or `already-exists`; after a refusal, as "Refused" says. Each focus shows the 2 px accent outline, 2 px off the control.
- **Under 1024 px** each input takes the card's width, the box's rows stack with each control under its text at the left, and the buttons wrap. The head keeps "New concept" at its right end, and the caption wraps beside it. At 760 px nothing scrolls sideways: the Concepts table scrolls inside its card, as it does today, and the toast wraps its sentence over its controls.
- **Light and Dark** draw the same states in the same words, with no new color and no new token, as "A required description, made optional" sets out. Nothing is red but the failure panel.

#### What the Explorer needs to know

For Architecture, not for the page:

- The slug, the default plural and the name in the default description, exactly as `create-concept` makes them (story 15 asks this).
- The concepts with a singular or plural name, case aside, each with its plural, its author and whether it comes with the firmware; and which concept `create-concept` would answer `already-exists` with for a name.
- For `bad-name`, the input and the reason; for `key-in-use`, the name of the concept that has the key, and the key. Today the reason and the name stand only in the operation's message. Where the Explorer cannot tell, CH154 and CH156 have a form that needs neither.

Screen: [NewConcept](./tapestry-explorer-wireframes-phase2/NewConcept.dc.html). The strip at its top switches between eleven states and between Light, Dark and 760 px. In the second state, "Make cat" shows the saving state; in the third and fourth, "Make a new concept …" shows the rest of the form. The strip is not part of the page. The concepts kennel and pet, the counts in the Concepts table, the authors and the keys are samples; set is one of the firmware's concepts.

### Placing a word in a concept, and taking it out (A12.7)

**Status:** design addition for review, 2026-12-15. Story 19 of the change epic, "Place a word in a concept, and take it out" (`engineering-team/stories/tapestry-explorer-change/19-place-a-node.md`, Loom A12.7), with the owner's answers to its questions 1 to 4. The words are CH220 to CH244 in the words file, section 4.9. Decisions 33 to 37 below list the calls. Screen: [PlaceInConcept](./tapestry-explorer-wireframes-phase2/PlaceInConcept.dc.html), in the folder; its strip switches between twelve states, Light and Dark, and 1440, 900 and 760 px.

Both controls stand in the card "Concepts {name} is an element of" (X134), as "Where a change control sits" places them: "Add {name} to a concept" (CH5) at the right end of the head, and "Remove {name} from {concept}" (CH6) at the right end of each concept's line (X135 or L19), after the set's "Move {name} to another set" (CH11) of "Moving an element". The add's form takes story 15's looks for every form: inputs and buttons at most 480 px wide, 16 px between items, a 16 px semibold title.

#### Which lines carry "Remove"

- A line whose take-out `remove-from-concept` refuses every time has no CH6: the concept **word**, a concept whose elements another operation makes, and, after a first refusal by a rule (below), the line that refusal named.
- **The last concept.** When one concept is the only one the word is an element of (**word** aside), its line has no CH6. Under the line's text stands CH241, which says so before anything is sent, followed by "Add {name} to a concept" (CH5), which opens the add card, and "Delete {name}…" (CH14), which opens the delete confirmation of "Deleting a node". CH14 shows only where it stands on the title row too; until A12.14 is built, CH5 stands alone (story 19, question 3). Look: `body-small` in the body color, 4 px under the line's text, at most the prose width; the controls on the next row, the first flush with the sentence's left edge. No ground, no edge, no red (decision 35).
- When the word is added to a second concept, the sentence goes and both lines carry CH6. Main, MoveElement and Refused, which draw Rover in **dog** alone, now draw CH241 with CH5 and CH14 in that line, as PlaceInConcept does, in place of CH6. Refused keeps its failure panel under the lines as the fallback for when the graph answers `last-concept` anyway: another reader took Rover out of its other concept meanwhile, and the card has read the graph again. The canvas copies of Main and Refused still show CH6.

#### The add card

"Add {name} to a concept" opens a card in place at the top of the card, under its head and above the lines (decision 33): the box of "Moving an element" (1 px hairline, `--radius-lg`, 16 px padding, 16 px in from the lines' right edge), with 16 px between items. The control that opened it takes the body color and semibold, `aria-expanded="true"`; pressing it again closes the card, as Cancel does. Top to bottom:

1. The title CH220, 16 px semibold. Focus goes to the first control under it.
2. For another author's word, CH221 (story 19, question 4).
3. "The concept" (CH222), a visible label over a secondary button that reads CH223 until a concept is chosen, then the concept's name. It opens the chooser of "The chooser", listing the graph's concepts by name, each with its tapestryKey cut to 8 characters (decision 34). It leaves out every concept the word is an element of, **word**, and the concepts whose elements another operation makes. Caption CH224. Past 8 rows the list scrolls inside the chooser, at 352 px high. While it reads: the caption "Reading the concepts of this graph…" (X85) over still bars. A failed read: "The Explorer could not read the concepts of this graph." (X43) with "Try again" (X33). With nothing to list: CH225 stands in the button's place, and only "Cancel" shows. A filter that matches nothing: CH226.
4. Once a concept is chosen, "{name} goes directly in" (CH227) over a secondary button that reads the concept's superset, chosen at once, and opens the chooser of a concept's superset and sets (caption CH143; the superset's row carries "superset", X183).
5. Once a concept is chosen, the line CH228 says the add.
6. The filled button: CH229, disabled and in its second form until a concept is chosen; then "Cancel" (CH27).

- **Adding.** The filled button reads CH230, and every control of the card is disabled, the head's CH5 too, until the answer.
- **Added** (`added`). The card closes, the card reads the graph again with the new concept's line in its place, the kind line follows (K5 or K6), and the toast reads CH72 with "See the change" (CH34) and "Close" (CH64); no "Open {name}". Focus returns to the control that opened the card, or to the card's title when that control is gone (decision 37).
- **Already an element** (`already-element`). The card closes, the card reads the graph again, and the toast reads CH235 with "Close" alone, its accessible name CH240.
- **Fields that need a change** (`invalid-fields`, `value-not-allowed`). The panel "Not saved" (CH43) with CH73 under the card's title. Under the set button, the caption CH231 over the chosen concept's fields, each problem under its input by "Fields that need a change" (CH45, a 2 px body-color edge, `aria-invalid`, `aria-describedby`); focus on the first. The concept and the set stay chosen. No "Add anyway".
- **Name in use** (`name-in-use`). The panel's title CH232, its sentence CH233, and the text control CH234, which opens the other element. The concept and the set stay chosen, so the reader may choose another.
- **Others.** `protected-concept`: CH47. The Explorer could not reach the graph: CH52 with "Try again". Any other code: CH43 and CH54, with CH53.

#### Taking out

"Remove {name} from {concept}" asks nothing first ("Confirm before a destructive change"; story 19, question 2).

- **Removing.** The control reads CH236 in `--text-muted` with `aria-disabled="true"`, so focus stays on it; the card's other controls take `aria-disabled="true"` until the answer.
- **Removed** (`removed`). The card reads the graph again, the line is gone, the kind line follows, and focus moves to the card's title. The toast reads CH237, then CH238 when the word held a field value for that concept besides name and slug, naming the fields in mono, with "See the change" (CH34) and "Close" (CH64) (decision 36). When one concept is left, its line now shows CH241.
- **Already removed** (`already-removed`). The card reads the graph again, and the toast reads CH239 with "Close" alone (CH240).
- **Refused.** A failure panel under the lines, where Refused draws it, titled with CH48's title ("{name} is still an element of {concept}"):
  - `firmware-membership`: CH242; `author-claim`: CH243. No control, and that line shows no CH6 from then on, since the same press would be refused the same way.
  - `other-concept`: CH244, with "Remove {name} from {other}" (CH6) as its way on.
  - `last-concept` (another reader took the word out of its other concept meanwhile): CH48 as Refused draws it, and the card reads the graph again.
  - `protected-concept`, an unreached graph and any other code: as in the add, under the title CH43.

#### Keyboard, focus, narrow width, Light and Dark

"Relationships, sets and moving an element" holds here. A line's controls stand in the tab order after its links: "Move" before "Remove", and CH241's two controls after the line's text. CH6's words name the word and the concept, so it needs no other accessible name. Under 1024 px (the Explorer's one narrow rule, `max-width: 1023px`) a line's control falls under its text, flush at its left edge, still 44 px high, and the add card's buttons and choosers take the card's width up to 480 px. At 760 px nothing scrolls sideways, and the toast wraps its sentence over its controls. Light and Dark draw the same states with the same words and no new color or token; nothing is red but a failure panel.

### Keyboard, focus and names

- A form's first input takes focus when the form opens. On Cancel or a save, focus returns to the control that opened the form.
- Enter in a one-line input presses the form's filled button. Enter in a text area starts a new line.
- Esc closes an open chooser. With no chooser open, Esc in a confirm card keeps the node. Esc does not close a form, so a reader cannot lose typed text by one key.
- Cancel throws the form's changes away at once and asks nothing. Decision 4 asks whether it should ask when the form holds changes.
- The failure panel has the role `alert`. The toast has the role `status`.
- Each problem line is named by `aria-describedby` on its input.

### A narrow window

Under 1024 px the edit form's rows stack: the field name above its input, each input the full width of the card. Buttons wrap. The chooser takes the width of its cell. At 760 px nothing scrolls sideways. Screen: [NarrowNewElement](https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd#artboard-NarrowNewElement).

### Renaming and deleting a concept (A12.13)

**Status:** design addition for review, 2026-12-15. Story 11 of the change epic, "Rename a concept, and delete one" (`engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md`, Loom A12.13), approved by the owner with its questions 1 to 7 as recommended. It reuses the pieces above as they stand: the change control, the edit form, saving, the toast, the refusal, and the confirm card, blocked panel and landing of "Deleting a node (A12.14)". It reuses the concept name box, the Plural label, the concept problem lines and the toast's Close name of "Making a concept" (story 15, Loom A12.6): CH144, CH148, CH149, CH153 and CH154. The new words are CH280 to CH303 in the words file, section 4.9; CH304 to CH309 stay set aside. Decisions 44 to 48 below list its calls. The owner's decisions on ADR tapestry-explorer-change/0011 (2026-12-15) narrow the rename for a concept whose JSON holds no concept key to its Plural ("A concept whose JSON holds no concept key", below) and give CH293, CH295 and CH296 their forms for a count of one.

Screen: [RenameDeleteConcept](./tapestry-explorer-wireframes-phase2/RenameDeleteConcept.dc.html), in the folder and not yet on the canvas. The strip at its top switches between eleven states and between Light, Dark and 760 px; pressing "Rename cat to barn cat" in the third state shows the saving state. The strip is not part of the page. The concepts cat, pet and kennel, the elements Tom and Felix, the nodes the farm and the barn, the property colour, the counts, the tag count and the keys are samples; set and word are the firmware's concepts.

#### The title row

- **Who sees the controls.** On P5, the owner and an admin see "Rename {concept}" (CH12), then "Delete {concept}…" (CH13), at the right end of the title row, on this instance's own concepts. On a concept made with the owner's own key only "Delete {concept}…" shows, because `update-concept` refuses it every time (story 11, question 3). On a concept that comes with the firmware, another author's, or one the server finds by its name, neither shows and the title row reads as today, with no sentence about why (question 6). A reader the operations do not let write sees neither, not even disabled.
- **Look.** The two text controls sit together, 8 px apart, at the right end of the row, centred on the title's line. While the form or the card they open is up, the control that opened it takes the body color and semibold and `aria-expanded="true"`, as "Delete {name}…" does on a word.
- **Reason for the order.** The delete, which asks first and takes the most, stands at the very end of the row, where a word's "Delete {name}…" already stands, so a reader finds a page's delete in one place on every page. The rename, which loses nothing, comes before it, as "Change where {name} sits" comes before "Delete {name}…" on a set's row.

#### The rename form

- **Where.** In place under the title block and above the tabs, the place a page-wide delete's confirm card takes, in the same card: the card ground, a 1 px edge, `--radius-2xl`, 24 px padding, no wider than `--container-prose`, with 16 px between its items. Reason: the rename changes the title row, so its form stands under what it changes, and the two cards a title-row control can open look alike (decision 44). The rename form and the confirm card never stand together: opening one closes the other.
- **Top to bottom.** The title CH280, "Rename the concept cat", in `h4`. Then "Name" (X127) with "· required" (CH16), a 44 px input at most 480 px wide, filled with the singular name. Then "Plural" (CH144) with "· required" (CH16), the same input, filled with the plural. Under Plural, the line CH281. Then the filled button CH282 and "Cancel" (CH27).
- **Plural is required here.** `update-concept` refuses an empty plural (`bad-name`), and a concept always has one, so the label says so before the reader meets a refusal. The "Left empty" line of a new concept (CH145) does not stand here: nothing is left to a default.
- **The line under Plural** (CH281), in the look of story 15's lines: `body-small`, the body color, 4 px under the input, flush with its left edge, with the slug and the concept key in mono. This form stands only for a concept whose JSON holds its concept key, so the key never moves. CH281's first form says that the slug and the concept key both stay, so every element and the JSON Schema go on working. Its second form, for a concept that stores no slug, says the concept key stays and the slug follows the name. The line does not change as the reader types. Plural names the line through `aria-describedby`. CH281's three forms for a concept whose JSON holds no concept key are retired: that concept takes the form below.
- **The filled button** names the change (CH282): "Rename cat to barn cat" when the Name differs, "Change the plural of {concept} to {plural}" when only the Plural differs. While neither differs it reads "Rename cat", disabled (decision 45). Enter in either input presses it. Saving, it reads CH32, "Saving cat…", and every control of the form is disabled. No motion.
- **Focus.** Name takes focus when the form opens. Cancel closes the form at once, asking nothing, and focus returns to "Rename {concept}".

#### A concept whose JSON holds no concept key

Such a concept takes its concept key from its singular name, and its elements keep their fields under that key. A new singular name would move the key and leave every element's fields filed under the old one, where nothing reads them (story 11, question 4; ADR tapestry-explorer-change/0011). By the owner's decision of 2026-12-15, the Explorer offers such a concept its Plural alone. A later change to `update-concept` that keeps the old key on a rename brings the whole form back for every concept.

- **The control and the title stay** "Rename {concept}" (CH12) and "Rename the concept {concept}" (CH280). Reason: a plural is one of the concept's two names, so changing it is a rename, and the reader learns at once why only the plural can change. A second control name for the same card would give one page two names for one control.
- **Top to bottom.** The title CH280. Then the line CH303, `body-small`, the body color, flush with the card's left edge, with the concept key in mono: "Only the plural of the concept **cat** can change here. Its JSON holds no concept key, so the concept key cat comes from its name. Its elements keep their fields under cat. A new name would give **cat** a new concept key, and those fields would stop showing. Each element's JSON would still hold them." Then "Plural" (CH144) with "· required" (CH16) and its input, filled with the plural. No Name input, no name box and no CH281. Then the filled button and "Cancel" (CH27).
- **Reason the line stands over Plural.** It says what the form holds, so the reader meets it before the one input, and a line under Plural would read as being about the plural typed. It keeps the 16 px gap between the form's items. Plural names it through `aria-describedby`, so a screen reader hears it with the input.
- **The filled button** reads "Rename {concept}" (CH282's third form), disabled, until the Plural differs, then "Change the plural of {concept} to {plural}" (CH282's second form). Saving, CH32.
- **Focus** goes to Plural when the form opens. Cancel and the answers behave as in the full form: `updated` gives CH284's second form, `unchanged` CH286, and an empty plural CH287 under Plural.
- **Look:** no new class and no new token. The line is story 15's line look; the card is the rename form's card.

#### Another concept has the name

The concept name box of story 15 stands under the Name input, in the same look, after the reader leaves the input or stops typing for a moment, and Name names it through `aria-describedby`. It lists every other concept whose singular or plural is the typed name, case aside; the concept being renamed is never a row.

- **First line:** CH283, "Another concept of this graph is named pet, in the singular or the plural. You may still rename cat to pet: the two concepts differ by their concept keys."
- **Each row:** the concept's name in semibold over CH148, with "Open the concept {name}" (CH149).
- **No third choice, and nothing hidden.** The rest of the form stays open under the box and the filled button stays as it was. The box warns and blocks nothing, since `update-concept` allows the name (question 5, decision 46).

#### Renamed, and nothing changed

- **On `updated`** the form closes and the reader stays on the same page at the same address. Every place the page names the concept reads the graph again: the title, the trail, the Overview's "Names" row (X93), the Core nodes tab, where a core node named from the old names now has one from the new and a node named by hand keeps its name. The Elements tab lists the same elements with the same marks.
- **The toast** reads CH284, "**Saved.** The concept **cat** is now the concept **barn cat**, plural barn cats.", or its form for a plural alone, with "See the change" (CH34) and "Close" (CH64), whose accessible name is CH153. When the answer says the concept's letter now differs (`letterOutOfDate`), CH285 follows CH284's sentence.
- **Focus** returns to "Rename {concept}", which now reads the new name.
- **On `unchanged`** the form closes, and the toast reads CH286 with "Close" alone and no tick.

#### A rename refused

Everything typed stays. One panel stands at a time, and the next press clears the earlier panel and problem lines. Nothing on the form is red but a panel.

- **`bad-name`:** CH154 under the input the refusal names, Name or Plural, in story 15's way: the 2 px body-color edge, `aria-invalid`, the problem line first in `aria-describedby`, and focus on that input. For a plural empty once trimmed, CH287.
- **`name-keyed`** (a new singular name the server keeps for one of its own concepts): CH288 under Name, in the same way.
- **`key-in-use`** (only for a concept whose JSON holds no concept key, so since the owner's decision only when that JSON lost its concept key after the page read it; CH281 above it still reads as the page read the concept, and the panel says what the server found): the failure panel at the top of the form, role `alert`, titled with CH289's title, "The concept cat keeps its name", then the sentence that names the concept holding the key, or the sentence for when the Explorer cannot name it. Focus moves to Name, since another name is the way on.
- **`unknown-concept`:** the panel reads CH290, with the text control CH291, which opens the Concepts page of the graph in view. Focus moves to CH291. The inputs and the filled button are disabled, since the concept is gone.
- **Others** as the shared pieces have them: `protected-concept` CH47 under "Not saved" (CH43); the Explorer could not reach the graph, CH52 with "Try again" (X33); any other, CH43 and CH54 with CH53 opening the code alone.

#### The confirm card of a concept

"Delete {concept}…" opens the confirm card of Loom A12.14 in place under the title block, from `delete-concept`'s dry run, with its title CH55 taking focus, CH56 over the list, CH58, the filled button "Delete {concept}" (CH59) and "Keep {concept}" (CH60). While the dry run reads, the card shows its title over still bars, as on a word. Esc or "Keep" closes it and focus returns to the control. No red. What a concept adds is the node row:

- **A node row** (CH292) is one 44 px row of the list, in `body-small`: the node's role, a colon, then its name as the Core nodes tab shows it: "Superset: superset for the concept of cats", "JSON Schema: JSON schema for the concept of cats", "Property: colour". The roles are the Core nodes tab's, with a capital as the row's first word. No name is a link: each goes with the concept.
- **Order** (decision 47): the core nodes in the Core nodes tab's order (superset, JSON Schema, primary property, set of properties, property tree graph, concept graph, core nodes graph); then each relationship that ends at a node that stays, written as on a word ("superset for the concept of words `IS_A_SUPERSET_OF` superset for the concept of cats"); then each property node; then the tags row (CH142). Past 10 rows the list ends "and {n} more" (CH57).
- **A core node the concept lacks** has no row, and one it has two of has two rows, as the dry run lists them (`missing`, `doubled`).

#### Blocked

When the dry run answers `blocked`, the failure panel of A12.14 takes the card's place: title "{concept} is not deleted" with CH50's sentence, role `alert`, focus on its title, and no delete button. One row for each reason the dry run gives, in its order, each 44 px or taller with the red edge as its rule, on a two-column grid: the sentence at the left, a control at the right where the Explorer has a place for the work (decision 48). Each name in a row is a link to that node's page.

| The reason | Its row | Its control |
|---|---|---|
| elements in the concept (`not-empty`) | CH293, first form | "Open the Elements tab of {concept}" (CH294) |
| sets in the concept (`not-empty`) | CH293, second form | "Open the Sets tab of {concept}" (CH294) |
| other concepts under the concept (`not-empty`) | CH293, third form | none |
| fields, lists, a shared definition, or elements too many to read (`in-use`) | CH295, by kind | none |
| another author's letter (`claimed`) | CH124 | none |
| other relationships (`still-linked`) | CH296 | none |

A reason with a count of one takes its row's form for one, which names the one node after a colon: CH293's fourth to sixth forms, CH295's sixth to tenth, CH296's second. The count of other concepts under the concept reads in L20's words, "1 concept" or "{n} concepts".

The Explorer never sends `withLinks` (decision 19).

#### Deleted, already gone, and other refusals

- **Deleting.** "Delete {concept}" disables every control of the card until the answer.
- **On `deleted`** the Explorer opens the Concepts page of the graph in view (P1), where the concept no longer stands, and the toast reads CH297 with "See the change" (CH34) and "Close" (CH64), whose accessible name is CH153. When the answer names letters that stay (`letters`), CH298 follows. Focus moves to the head of the Concepts table card. Reason: story 11, question 7, as decision 21 lands a deleted word on the nearest page that still lists it.
- **`already-gone`**, from the dry run or the delete: the same Concepts page, and the toast reads CH299 with "Close" alone and no tick.
- **Other refusals** take a failure panel in the card's place, titled "{concept} is not deleted" (CH50's title): `protected-concept` CH47; the Explorer could not reach the graph, CH52 with "Try again" (X33); `shared-part` CH300; `no-superset` CH301; `too-many-relationships` CH302; any other, CH54 with CH53. None offers "Try again" but CH52, since the same delete would be refused the same way.

#### Keyboard, focus, narrow width, Light and Dark

- **Tab order:** "Rename {concept}", then "Delete {concept}…", then the tabs. In the form: Name, the box's controls, Plural, the filled button, "Cancel". In the form that offers the Plural alone: Plural, the filled button, "Cancel". Each focus shows the 2 px accent outline, 2 px off the control. Esc does not close the form; in the confirm card it keeps the concept.
- **Names.** Each control's words name the concept, so they are its accessible name.
- **Under 1024 px** the title row stacks: the title, then the two controls on one line under it at its left edge, the first control's text in line with the title (an 8 px negative inline start, as on a word). The form's inputs take the card's width; the box's rows and the blocked panel's rows put their control under their text, at the left. At 760 px nothing scrolls sideways: the Concepts table scrolls inside its card, as it does today, and the toast wraps its sentence over its controls.
- **Light and Dark** draw the same states in the same words, with no new color and no new token. Nothing is red but a failure panel.

#### What the Explorer needs to know

For Architecture, not for the page: whether the concept is this instance's own, made with the owner's key, firmware's, another author's, or kept for its name; its slug, its concept key and whether its JSON holds the key; for `key-in-use`, the concept that holds the key; for a blocked dry run, each reason's kind, count and first named nodes. Story 11's "For the Architect" questions stand.

### Firmware safety, and firmware's own items (A12.15)

**Status:** design addition, approved by the owner 2026-12-20 with decisions 50 to 58 as recommended. Story 3 of the epic `firmware-safety-switch`, "The switch and firmware's controls in the Explorer" (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, Loom A12.15.c), approved by the owner with its questions 1 to 3 as recommended. It also words story 4, "The load-bearing confirm and "Restore firmware's version" in the Explorer" (Loom A12.15.d), as the Loom spec asks. Story 4's story and ADR come later, and they may ask for a change through a later addition. The switch's approved design is `docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`, and its decision 7 holds throughout: no banner, and no line anywhere but the switch says that safety is off. The new words are CH320 to CH353 in the words file, section 4.9, with CH354 to CH359 set aside for story 4. Decisions 50 to 58 below list this addition's calls.

**Story 4's addition** (2026-12-21, approved by the owner the same day with decisions 72 to 76 as recommended). Story 4's story (`engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`, approved 2026-12-21) and its ADR (`engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md`, accepted 2026-12-21) asked for three things:
- a card for one save that changes more than one of a relationship type's slug, alias and category;
- a way back for a membership firmware made, which the ADR settled (its § 5c): a moved membership is moved back, and a taken-out one comes back with the node's restore;
- the restore's lines for what else it brings back.

This addition words them with CH354 to CH358, and CH359 stays set aside. Decisions 72 to 76 below list its calls. It changes none of the words of decisions 50 to 58.

It reuses the pieces above as they stand: who sees a change control, the change controls in their places, the edit form, saving, the toast, the refusal, and the confirm card, with its blocked panel. It reuses the account menu as the product draws it.

Screen: [FirmwareSafety](./tapestry-explorer-wireframes-phase2/FirmwareSafety.dc.html), in the folder and not yet on the canvas. The strip at its top switches between fifteen states, and between Light, Dark and 760 px. States 13 to 15 are story 4's addition. The strip is not part of the page. The concept relationship type and the concepts set and word come with the firmware. The element "is a superset of", the sets "core relationship types" and "class relationship types", and the change to the description of "is a superset of" are samples.

#### The switch in the account menu

- **Where.** On the Explorer only (story 3, question 2), in a group of its own directly under "Searching as" and its caption X6, with the menu's 1 px `--border-hairline` line between groups (decision 50). The other pages keep the menu as it is. Reason: the menu is 1,076 px high with every entry, and the switch then shows without scrolling. It also stands beside the Explorer's other addition to the menu, the caption X6.
- **Top to bottom.** The group's head, "Firmware safety" (CH320), in `body-small` at semibold weight, as "Searching as" and "Appearance" are. Then the switch. Then CH321 in `body-small`, its form for safety on or off. For an admin, CH322 follows it.
- **The switch** is one control in the look of the "Searching as" pair: one 44 px row with two halves, "On" and "Off" (CH320), and the half in force in the pressed look of that pair (decision 51). It is one control. Pressing anywhere on it asks to change it. To assistive technology it is a switch: its accessible name is "Firmware safety" (CH320), and it reads checked while safety is on. Its state is in words, never in color alone.
- **Who sees what.**
  - The owner sees the switch.
  - An admin sees it disabled, in the look of a control a reader cannot use now: `--text-muted`, the 44 px box kept, `aria-disabled="true"`. CH322 then stands under CH321.
  - Only the owner and an admin open the Explorer, so no other reader meets the group.
- **While the Explorer reads it.** The head stands over one skeleton bar of 120 by 16 px in the switch's place, as "Skeleton with its caption" draws a bar. The Explorer reads the switch when it opens, so the bar shows only when the menu opens before that read is back.
- **When the Explorer cannot read it.** The strip form of the failure panel stands in the switch's place: CH329's title and sentence, and "Try again" (X33). CH321 does not show. Until a read succeeds, the Explorer treats safety as on, so no firmware item gains a control (story 3, AC-4).

#### Turning safety off, and on

- **Off asks once.** Pressing the switch while safety is on opens the confirm in place, in the menu, directly under the switch (decision 52). The switch still reads "On". The confirm is the confirm card's look at the menu's width: the card ground, a 1 px edge, `--radius-lg` and 16 px padding, with 12 px between its items. Top to bottom:
  1. the title CH323, in `body` at semibold weight;
  2. CH324, in `body-small`;
  3. the filled button CH325, "Turn safety off", and after it the text control CH326, "Keep safety on".

  CH321 stays, under the confirm. Focus moves to the title. Esc or "Keep safety on" closes the confirm, sends nothing, and puts focus back on the switch. A second Esc closes the menu. No red (decision 5).
- **Sending off.** "Turn safety off" reads "Turning safety off…" (CH325's second string). It, "Keep safety on" and the switch are disabled until the answer. No motion.
- **Off.** The confirm closes. The switch reads "Off", CH321 takes its form for safety off, and focus goes back to the switch. The menu stays open. No toast (decision 53): the switch is the one place that says safety is off.
- **On asks nothing.** Pressing the switch while safety is off sends the change at once. The switch reads "Turning safety on…" (CH327), disabled, then "On", with CH321's form for safety on. Focus stays on the switch. No toast.
- **Not changed.** After a refusal the switch keeps reading what the graph holds. CH328 stands under the switch in the strip form of the failure panel, role `alert`. Focus stays on the switch, and the panel's role announces it.
  - When no clear answer came: nobody knows whether safety is on, so the panel stands in the switch's place, under the title CH508, with CH328's first sentence and "Reload" (CH507). No switch and no CH321 shows until the switch is read again, and firmware's own items stay locked. Focus goes to the panel's title.
  - When the graph could not read its settings: the second, with "Try again".
  - Any other refusal: the third, with no "Try again".

  "Try again" sends the same change again, with no second confirm. The panel stands in the confirm's place when the confirm was open, and CH321 stays under it. The next press of the switch clears it.

#### What the page does when the switch changes

- **At once.** When the owner changes the switch in the menu, the page behind it follows without a reload (story 3, AC-5). Firmware's items take the controls of the table below, or lose them, in place. The tab, the scroll and any open form stay where they were.
- **A form open on one of firmware's items** stays open when safety comes on (decision 54). What the reader typed stays. Its save meets the lock: the failure panel carries the lock sentence for its code (see "A lock that refuses"). Reason: closing the form would throw away what the reader typed without asking.
- **A page opened later** reads the switch as it opens.

#### With safety off

Firmware's own items take the controls the same item would show if this instance had made it, for the owner and for an admin (story 3, AC-6). Each control, form, card, toast and refusal is the one this section already designs for the instance's own item, and each refusal other than a firmware lock still applies, as for the instance's own. The table lists where the controls change:

| Where | With safety on (as today, with the lock line) | With safety off |
|---|---|---|
| A concept's title row (P5) | no control and no sentence (A12.13, question 6) | "Rename {concept}" (CH12) and "Delete {concept}…" (CH13) |
| A concept's Properties card | CH335 under the caption CP5, and no control | the writer's controls of "A concept's properties" |
| The offer to make a description optional | CH332 in the control's place | the offer |
| A word's edit form, seen from a concept that comes with the firmware | no "Add a field to {concept}" | "Add a field to {concept}" (CH4) |
| One of firmware's own elements: its title row | no "Delete {name}…" | "Delete {name}…" (CH14) |
| One of firmware's own elements: its Fields card and its edit | CH337 where only firmware's file holds the section; in an edit, CH252 under the title and CH338 under the name | the form of the instance's own element: the name and every section can change, with no CH252, CH337 or CH338 (decision 55) |
| A membership firmware made, in the card "Concepts {name} is an element of" | the take-out refused with CH336 | the take-out |
| A membership firmware made: "Move {name} to another set" | the move refused with CH334 | the move |
| A set link firmware made, in the card of where a set sits | the take-out refused with CH333 | the take-out |
| One of firmware's own sets: its row on a concept's Sets tab | no "Delete {name}…" | "Delete {name}…" (CH111) |

- **A section the instance keeps beside one of firmware's elements** still changes beside it with safety off, as the operations change it. The form looks the same for both kinds of section, as it does for the instance's own element.
- **A delete of one of firmware's own items** (an element, a set or a concept) adds one line to its confirm card, CH341, after the list and before CH58 ("Nothing else is deleted."), in `body-small`, in the place CH183 takes on a property's card. No red. The toast after the delete is the one the instance's own item gets (story 3, AC-7).
- **A load-bearing write, until story 4.** The operations refuse a write that firmware's code depends on (`load-bearing`). One example is deleting the concept relationship type. The Explorer shows that refusal as a refusal with no words of its own: CH54, and "Show the technical details" (CH53), which opens the code `load-bearing`. It stands under the change's own title: "{name} is not deleted" for a delete, whose dry run already refuses, or "Not saved" (CH43) for an edit. Nothing changes (decision 7). Story 4 replaces it with the load-bearing confirm, below.

#### With safety on: the lock line

Seven sentences say today that only reinstalling firmware, or a change to the firmware, changes one of firmware's items. Each takes a new sentence in the same place, for the same reader (decision 56). The sentence still names what the firmware gives, and it ends by saying the item changes only while firmware safety is off.

| Today | From story 3 | Where it stands |
|---|---|---|
| CH71 | CH332 | in the place of the offer to make a description optional |
| CH120 | CH333 | the sentence of the panel when a set link's take-out is refused for `firmware-link` |
| CH135 | CH334 | the sentence of the panel when a move is refused for `firmware-membership` |
| CH162 | CH335 | under the Properties card's caption CP5 |
| CH242 | CH336 | the sentence of the take-out's panel for `firmware-membership` |
| CH251 | CH337 | over the Fields card's table, for a section only firmware's file holds |
| CH253 | CH338 | under the name, in an edit of one of firmware's elements |

- **For the owner**, the text control "Open firmware safety" (CH330) follows the sentence, on its line where it fits and under it at its left edge where it does not. Pressing it opens the account menu, with the switch in view and focus on it. Turning safety off then asks as above. Reason: the owner learns, where the lock stands, how to open it, and the switch keeps its one place.
- **For an admin**, CH331 follows the sentence as plain text.
- **Places that say nothing today stay silent** (story 3, question 3): a firmware concept's title row, and the rows of firmware's own sets and elements where no delete control shows.
- **An item changed while safety was off** reads as the graph holds it once safety is on, with the lock line where its place has one. With story 4, the owner also sees "Restore firmware's version…" (CH348), and under a moved membership's line "Move it back" (CH356).
- **CH252 stays** while safety is on. A section the instance keeps beside one of firmware's elements still changes with safety on, and CH252 says so.

#### A lock that refuses

The owner can turn safety on from another tab or device after this page read it as off. A write the page offered is then refused by a firmware lock (story 3, AC-12). The failure panel stands where that change's panel stands, under its own title. Its sentence is the lock sentence for the code:

- CH333 for `firmware-link`;
- CH334 for `firmware-membership` in a move;
- CH336 for `firmware-membership` in a take-out;
- CH339 for `firmware-node`, and its second form for `firmware-concept`.

CH340 follows the sentence, then CH330 for the owner or CH331 for an admin. No "Try again": the same change would be refused the same way. The page reads the switch again, and from then on shows safety on.

#### Story 4: the load-bearing confirm (Loom A12.15.d)

With safety off, the operations refuse a write that firmware's own code depends on (`load-bearing`), unless the write passes an acceptance. Story 4 puts a confirm in front of it, so the reader sees what would stop working before the write is sent (decision 57).

- **A delete.** The confirm card of the delete, in its usual place and look, takes a block under its title CH55: CH342, then CH343 by what the delete takes, in `body-small`, 12 px apart. The list of what goes follows, then CH341 and CH58. The filled button reads "Delete {name} anyway" (CH344), and "Keep {name}" (CH60) follows it. No red. The four cases are:
  - one of the concepts firmware's code looks up by name;
  - one of the relationship types its code uses;
  - the fields set;
  - the general-purpose relays set.
- **An edit.** One of firmware's relationship types may have its slug, alias or category changed in its edit form. When the save would make that change, a card stands at the top of the form, in the confirm card's look, in place of a failure panel. It holds CH345's title and its sentence for that field, then "Change the {field} anyway" (CH346) and "Keep editing" (CH347). "Keep editing" closes the card and keeps what was typed. Focus moves to the card's title.
- **An edit of more than one of them** (story 4's addition, decision 72). One save may change two or three of a relationship type's slug, alias and category. One card stands, in the same place and look.
  - **Its title** is CH354's first string, which names every field the save changes, in the order slug, alias, category ("the slug and alias", "the slug, alias and category").
  - **Its sentences** follow: CH345's sentence for each of those fields, in that order, each its own paragraph in `body-small`, 12 px apart, with the old and new values in mono.
  - **Its buttons:** the filled button reads CH354's second string, "Change the {fields} anyway", and "Keep editing" (CH347) follows it.
  - **The rest** is as for one field. The filled button saves everything the form holds, the fields that were not load-bearing with them. "Keep editing" keeps what was typed in every field.
- **Settled by ADR 0004** (its § 1a): the delete's dry run passes the acceptance, and its answer names which of the four cases the delete is. A dry run writes nothing, so passing the acceptance there commits the reader to nothing. Each press still sends one dry run.

#### Story 4: "Restore firmware's version" (Loom A12.15.d)

- **Who and where.** For the owner only, with safety on or off. It stands on one of firmware's own nodes that this graph changed, as the reinstall stop of story 1 counts a change. "Restore firmware's version…" (CH348) stands at the right end of the node's title row, before "Delete {name}…" (decision 58).
- **The confirm.** The control opens the confirm card in place under the title row. It holds the title CH349, which takes focus, CH350, the filled button "Restore {name}" (CH351) and "Keep this version" (CH352). Esc keeps. No red. The restore's card and the delete's card never stand together: opening one closes the other.
- **What else comes back** (story 4's addition). Under CH350, in `body-small`, 12 px apart, up to two more lines say what the same run also brings back:
  - **CH357**, when a membership firmware makes was taken out on this graph: it names the sets the node goes back into (decision 74).
  - **CH358**, when the run would also add firmware nodes that were deleted on this graph: it gives their count (decision 75). A restore is a firmware run, and any firmware run puts deleted items back, as decision 6 of the switch's design says the next install does.

  With neither, the card is as above.
- **Also shown for a taken-out membership** (decision 74). The control also stands when the node itself matches the firmware, but a membership firmware makes into it was taken out. The take-out's line is gone from "Concepts {name} is an element of", so the title row is the one place left to offer it. CH350 and CH357 then say what comes back.
- **While the page reads, and when it cannot** (decision 76). The page asks the graph whether the node was changed after its own read. Until the answer is back, CH348 does not show. The control shows when the answer is back, at the right end of the row before "Delete {name}…", so "Delete {name}…" does not move. When that read fails, nothing shows: no control, no skeleton and no panel. Story 1's reinstall stop still lists every change.
- **Restored.** "Restore {name}" reads "Restoring {name}…" and disables the card until the answer. Then the card closes, the page reads the node again, and the toast reads CH353 with "Close" (CH64) alone. The control is gone, since the node now matches the firmware, so focus goes to the page's title.
- **Refused.** A failure panel stands in the card's place, titled with CH43. It reads CH52 with "Try again" (X33) when the Explorer could not reach the graph, and CH54 with CH53 for any other refusal.
- **A membership firmware made** goes back the way it left (ADR 0004 § 5c): a moved one is moved back, as below, and a taken-out one comes back with the node's restore, as above.

#### Story 4: a membership's way back (Loom A12.15.d)

A move takes a word out of the set firmware puts it in and puts it in another set of the same concept. Firmware's link is then missing, and the word's new link is this graph's own. A restore would bring firmware's link back and leave this graph's own, so the word would sit in both sets. The way back is the move's inverse, through the move's own card (decision 73).

- **Who and where.** For the owner only, with safety on or off. The move takes out this graph's own link, which no lock holds. It stands in the card "Concepts {name} is an element of", under the line of the concept whose set firmware puts the word in (X135), when the word still sits directly in one of that concept's sets or its superset.
- **The line.** CH355 says where firmware puts the word, and that it was moved from there. It is in `body-small`, in the place and look of CH241: 4 px under the line's text, at most the prose width. When CH241 stands under the same line, CH355 comes first, since it is about the line's set. The text control "Move it back" (CH356) follows it, on its line where it fits and under it at its left edge where it does not, as "Open firmware safety" follows a lock sentence. Its accessible name names the word and the set.
- **The press** opens the move card of "Moving an element", under the same line, for the set the word sits in now: the title CH128 (naming that set), with firmware's set already chosen. CH129's button then reads that set's name, CH130 says the move, and the filled button reads CH131, then "Cancel" (CH27). The reader can still choose another set there. Focus moves as the move card's does.
- **Moved back.** As after any move: the card closes, the card "Concepts {name} is an element of" reads the graph again, and the toast reads CH132 with "See the change" and "Close". The page asks again whether the node was changed, so CH355 and CH356 go.
- **Refused.** As any move: the card becomes the failure panel titled CH134, with the sentence for its code.
- **More than one set to leave.** When the word sits directly in two or more of that concept's sets, or a set and the superset, CH355 still shows, but CH356 does not. Each of those sets' own "Move {name} to another set" (CH11) offers firmware's set in its chooser.
- **While the page reads, and when it cannot:** as for the restore (decision 76). Nothing shows until the answer is back, and nothing shows when it fails.

#### Keyboard, focus, narrow width, Light and Dark

- **The switch.** Space and Enter press it. In the menu's tab order it comes after the "Searching as" choices and before the personal links. With the confirm open, the order runs: the title (focused, not a tab stop), "Turn safety off", "Keep safety on", then on through the menu.
- **Esc** closes the confirm first, then the menu, as Esc closes one floating thing at a time.
- **Under 1024 px** the menu starts with the instance's web address and the link to the terms panel (B23). The group "Firmware safety" still follows "Searching as". The confirm takes the menu's width. On a page, "Open firmware safety" falls under its sentence at the left, as a row's control falls under its text.
- **Story 4's controls.** "Restore firmware's version…" comes before "Delete {name}…" in the tab order, as it stands before it on the row.
  - In the restore's card the order runs: the title (focused, not a tab stop), "Restore {name}", "Keep this version".
  - In the load-bearing edit card: the title (focused, not a tab stop), the filled button (CH346, or CH354's second string), "Keep editing", then the form.
  - "Move it back" comes after its line and before the next concept's line.
  - Esc in either card keeps, as it does in the confirm card.
- **Light and Dark** draw the same states in the same words, with no new color and no new token. Nothing is red but a failure panel.

#### What the Explorer needs to know

For Architecture, not for the page:
- whether safety is on, for the owner and an admin, and when that read fails;
- that the page follows a change of the switch without a reload;
- which of firmware's items each page shows;
- which code a firmware lock refused with.

For story 4, also:
- whether a node of firmware's has been changed on this graph;
- which of the four load-bearing cases a refusal is;
- the field, the old value and the new value of a load-bearing edit.

For story 4's addition, also (ADR 0004 says how):
- every field a load-bearing edit changes, not only the first;
- for each membership firmware makes into the node that is missing, whether the word still sits in that concept, where it sits now, and the name of firmware's set;
- how many firmware nodes the restore's run would add.

Story 3's "For the Architect" questions stand.

### A concept's sets workspace (A12.16)

**Status:** design addition for the owner's review, 2026-12-20. It is story c of the epic A12.16, "A concept's sets workspace" (Loom A12.16.c, spec `docs/loom/A12.16.md`). It draws and words every screen of the epic's stories d to g (Loom A12.16.d to A12.16.g). It follows the design the owner approved on 2026-12-19 (`docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`). Where this subsection says more than that design, decisions 59 to 71 below list the calls. The owner decided 59 and 60 before the drafting, on 2026-12-20. The new words are CH400 to CH453 in the words file, section 4.9. The epic keeps CH400 to CH499.

The **sets workspace** shows a concept's elements inside its sets: the sets as a tree on the left, and the elements of the selected sets as a list on the right. The owner and the admins also add an element to a set, take it out of one, and move it between sets, by chooser or by dragging. The workspace reuses these pieces as they stand: the choice button, the input with its label, the chooser, the skeleton with its caption, nothing to show, the failure panel and its strip, the refusal, the confirm card, the toast, the preview panel, and the form of a new set ("Sets (A12.11)"). It adds three pieces of its own: the set outline, the set tag, and the hint. The hint is the one that "Term button and hint" designs for a later phase, brought forward for two uses here.

Screen: [SetsWorkspace](./tapestry-explorer-wireframes-phase2/SetsWorkspace.dc.html), in the folder and not yet on the canvas. The strip at its top switches between thirteen states, and between Light, Dark and 760 px. The strip is not part of the page. Its concept dog, dog's sets and elements, and the concepts service dog and sheepdog are samples. The concepts relationship type and word are real, and their sets and elements are samples, as on FirmwareSafety.

**What each story builds.**

| Story | Loom | What it builds from this subsection |
|---|---|---|
| d | A12.16.d | the view switch, the tree, the selection, the list and its rows, with no change control |
| e | A12.16.e | the change controls, the choosers, the take-out's confirm, saving, the toasts, the refusals, and the locks with their hint and line |
| f | A12.16.f | drag and drop |
| g | A12.16.g | the firmware lock: the line's first sentence and its link, and the lock's hint and panel (the words CH440, CH441, CH450's first form and CH451's first sentence). If A12.15.c lands before story e is built, story e may build them, and a person then drops story g, as the epic's spec says |

#### The view switch

The Sets tab (B31) gets a switch at the left of its head: the label "Show the sets as" and two choices, "Tree" and "Table" (CH400). The choices take the look of the choice button. Each view has its own address, so each choice is a link, and the current one is pressed and tells assistive technology that it is current (the rule for the pictures' choices). The tab opens on Tree. Table is the Sets table of B31 and "Sets (A12.11)", with no change.

The view and the selection go in the address: the view, then the selected sets by tapestryKey in the order the reader selected them, or the no-set row. Story d's ADR sets the spelling, by "Addresses".

#### The layout

At 1440 px the tab's body holds two cards side by side, `--space-4` apart: the tree card, 360 px wide, then the list card, which takes the rest (856 px). Each card fills the window's height under the tabs, at least 480 px. Each scrolls inside its own scroll box, so the tree stays in view while the list scrolls, and a dragged row can reach any set. With the preview panel open at the page body's right, the list card narrows to 520 px.

When the concept refuses every add (`addRefused` in `list-elements`), one line stands under the switch, across both cards, in `body-small` (CH452). On **word** and **graphContext** (`reserved-key`), the workspace then shows no change control at all.

#### The tree card (story d)

Top to bottom:

1. **The head:** the title "Sets" in the look `h4`, and its caption (CH401). The caption's second sentence, on dragging, shows only to a reader who sees change controls on this concept.
2. **The filter box:** "Filter these sets by name" (X79). It shows when the outline, with every set open, holds more than 10 rows. It keeps each match's parents in view, so a match never stands without its place.
3. **The set outline**, in the card's scroll box.
4. **The foot**, for a reader who sees change controls: "New set" (CH10).

#### The set outline

- **Source:** hand-built from tokens. It is a nested list, not a picture: "Tree" (Pictures) draws trunks and lines, and this piece draws rows.
- **A row** is at least 44 px high, with `--space-1` above and below its text. From the left: the indent, 24 px for each level below the superset; the disclosure triangle, a button of 44 px, for a set with sets below it, or an empty space of 44 px; the set's button, which holds its name in `body-small` and any caption under it in `caption`; the count, right-aligned in tabular figures; the selection control, "∩", at the right end. A long name wraps inside its button. Rows have no line between them.
- **The set's button** is a toggle: pressed when its set is in the selection. Its accessible name is the set's name and its count's words (CH405). Pointing at it, or moving focus to it, opens its count's hint.
- **A selected row** takes the selection tint, with a 1 px `--tone-brand-border` line above and below it, and its name is semibold. With several sets selected, each of them is tinted. No row draws a bar on its left edge.
- **The selection control "∩"** (CH407) is a button of 44 by 44 px in the look of the choice button: unpressed, a 1 px `--text-link` edge and `--text-link` text; pressed, the muted ground, a 1 px `--text-muted` edge and semibold `--text-body`. It is a toggle with the accessible name "Also select {set}". The superset's row and the no-set row have none, so its column stays empty there.
- **The disclosure triangle** is the hand-drawn shape of the table, with its one meaning. It points right while the row's sets are hidden and down while they show (CH408). The tree opens with the superset's own sets showing and every deeper row closed. Story d keeps what is open as the reader moves around the page, for each place in the tree.

**The rows, top to bottom:**

1. **The superset's row:** the superset's name, with the caption "superset" (X183) under it, and the count of the concept's elements, each once. Selecting it lists every element: the superset is "no set filter". It sits at the indent of level 0.
2. **The no-set row** (CH402), at level 0 under the superset's row: a filter, not a set. It counts the elements whose only set is the superset, the elements of no set below it. Story d tells them by `list-elements` with `sets`: an element counts here when every set that holds it directly is the superset.
3. **The sets,** under the superset's row at level 1 and below, nested as the graph nests them (each set's `inside` in `list-sets`), A to Z by name in each place. Grouping comes from the graph's own sets of sets, never from names.

**The cases:**

- **A set with more than one parent** stands under each, with the caption CH403 naming its other parents. Selecting it selects it wherever it stands, and each of its rows takes the tint.
- **A set already on its own path** stands once more, with the caption CH404, no disclosure triangle and no sets under it. It is a loop in the graph, drawn once, and the tree does not open it again.
- **Another concept's superset** that this concept's class thread reaches (as word's reaches every concept's) stands as a set row named as that superset. Its caption reads CH406, and under it stands the link "Open {other}", 44 px high, which opens that concept's sets workspace. It opens to its own sets. Those rows can be selected and combined, for reading. They take no drop and offer nothing to change. The list's tags for them have no take-out control. Story d tells those rows apart with `list-set-links`, as the Sets tab does (`setPlaces`).
- **No set below the superset:** under the two first rows stands CH409, in `body-small`, then "New set" (CH10) for a reader who sees change controls.

**Its states:**

- **Reading.** The head and the filter box stay. The caption "Reading the sets of the concept **{concept}**…" (X85) stands over five skeleton rows of 44 px.
- **Counts that wait.** A count includes the sets below, so it waits for every page of the elements. Until then each count is a skeleton bar of 24 by 12 px, and in a selected row, on the selection tint, the bar is `--button-outline` (row 74). When a page of the elements could not be read, each count reads "Not counted" (X40).
- **Failed.** The failure panel stands under the head with "The Explorer could not read the sets of the concept **{concept}**." (X43) and "Try again" (X33).
- **Not knowing which sets are this concept's.** For a reader who sees change controls, when `list-set-links` could not be read, the strip CH410 with "Try again" stands over the outline. Until a read works, the workspace offers no change on this tab, since it cannot tell this concept's sets from another concept's.

#### Selecting sets (story d)

- **Clicking a set's button** selects that set alone. **{key}-clicking it** ("⌘" on a Mac, "Ctrl" elsewhere), or pressing its "∩", adds it to the selection or takes it out. The caption CH401 says so.
- **The superset's row and the no-set row** always select alone. A {key}-click on either acts as a click.
- **What the list shows.** An element matches when every selected set holds it, directly or through a set below it.
- **Taking the last set out** of the selection, by "∩" or {key}-click, selects the superset again.
- **The bar of selected sets.** With two sets or more selected, a bar stands under the list's title: the label "Selected", then each selected set as a set tag whose × takes it out of the selection, then "Clear", which selects the superset again (CH414). The tags keep the order of selection.

#### The list card (story d)

Top to bottom:

1. **The head:** the title, which names the selection (CH412), in the look `h4`, then one line in `body-small`: the count of the result and a sentence that says what it lists (CH413). The title of several sets joins their names with " ∩ ". A long title wraps.
2. **The bar of selected sets,** with two sets or more selected.
3. **The lock line** (CH451), when the result holds a set tag with no take-out control. See "Locked memberships".
4. **The filter box:** "Filter these elements by name" (X79). It shows when the result holds more than 10 rows, and filters the rows by name.
5. **The rows,** in the card's scroll box, A to Z by name. Past 200 rows the scroll box draws only the rows in view (story d uses `react-virtuoso`), and the reader sees no difference. A row has no line on its left, and a 1 px `--border-hairline` line above it.

**An element's row**, at least 48 px high, with the cell padding of a table (`--space-3` and `--space-4`, or `--space-0-5` and `--space-2` beside a control). From the left:

- the element's name, a link that opens its word page seen from this concept;
- a set tag for each set that holds it directly, the superset aside, A to Z, in a row that wraps, `--space-2` apart;
- for a reader who sees change controls: "Add to a set…" (CH420), then "Move out of {set}…" (CH421), each where it shows;
- "Preview" (X69), at the end, as in every table: it opens the preview panel, with the element's description.

An element of no set but the superset has no tag.

#### The set tag

- **Source:** hand-built from tokens. It takes the box of the square tag, but it holds controls, so it is a piece of its own.
- **Visual:** a box 28 px high with a 1 px `--border-hairline` edge, the radius `--radius-sm` and no fill. It holds the set's name in `body-small`, regular, then, where it shows, the take-out control "×" (CH418) after a 1 px `--border-hairline` line. The name and the × are `--text-link`, since both are controls. Each control's target is 44 px high, 8 px above and 8 px below the box, so the box never touches its row's other targets. A set's name is a word, not a stored label, so it is not set in mono.
- **The name** is a button that selects that set alone, with the accessible name "Select {set}" (CH419).
- **The ×** takes the element out of that set. Its accessible name is "Take {name} out of {set}" (CH418). It shows for a reader who sees change controls, on a set of this concept, when `list-elements` gives the membership no take-out lock (`removeRefused` null).
- **A tag whose membership is locked** (no ×, or no move while its set is selected) and a tag of another concept's set open their hint on pointing at the name or moving focus to it (see "Locked memberships"). A tag in the bar of selected sets takes the same box, and its × takes the set out of the selection.

#### Changes by chooser (story e)

Who sees them: a reader who sees change controls (the owner and the admins), on this concept's own sets, and not on word or graphContext.

- **"Add to a set…"** (CH420) shows while one of this concept's sets does not hold the element directly. It opens the chooser of "The chooser" under it, listing those sets (the superset aside, and no set of another concept), with the caption CH423. Choosing one sends `add-to-concept` with that set at once (decision 64).
- **"Move out of {set}…"** (CH421) shows while one set is selected and holds the element directly. The superset's row and the no-set row count as the superset, so an element of no set but the superset can be moved into a set: there the control reads "Move into a set…", since the superset's name is long. It shows only when `list-elements` gives the membership no move lock (`moveRefused` null). Its accessible name is CH127. It opens the chooser, which first reads `list-element-moves` for the element (CH424, "Checking where {name} can move…"), then lists the superset and the sets the move can go to, leaving out the set it leaves, with the caption CH424. The superset's row carries the caption "superset" (X183). Choosing one sends `move-element` at once.
- **Either chooser** filters with "Filter the choices" (CH30) and reads CH425 when nothing matches. Esc closes it and returns focus to its button.
- **"New set"** (CH10), at the tree's foot, opens the form of a new set ("Sets (A12.11)": CH103 to CH109) in place of the control, at the tree card's foot. "Put it directly in" (CH104) starts at the selected set when one of this concept's sets is selected alone, and at the superset otherwise. Once the set is made, the tree reads the graph again, the new set is selected, and the toast reads CH106.

**Saving.** While a change goes, a line in `body-small` stands under the row (CH422), and the row's controls take `aria-disabled="true"`, so focus stays where it was. No spinner and no motion. When the answer comes, the workspace reads `list-sets` and `list-elements` again, and keeps what is on screen until the new read is in. Then the toast shows, as "The toast" designs it:

- added: CH431, or CH432 after an {alt}-drop that could not move;
- moved: CH132;
- taken out: CH434, then CH238 when values went with a concept it left;
- each with "See the change" (CH34) and "Close" (CH64);
- nothing changed: CH433 (`already-element`), CH133 (`already-moved`) or CH435 (`already-removed`), with "Close" alone (accessible name CH240).

Focus then returns to the control that started the change. When that control is gone, as the × of a set the element left, it moves to the row's name. When the row is gone from the result, it moves to the list's title.

#### Taking an element out of a set (story e)

`remove-from-concept` with a set takes the element out of that set and out of every set below it that holds it, and out of each concept it then no longer reaches. So every take-out asks the operation first, with its dry run (story a).

1. **The ×** sends the dry run. The line CH422 ("Taking {name} out of {set}…") stands under the row.
2. **When the answer holds the one link alone,** and the element leaves no concept, the take-out goes at once, with no card.
3. **Otherwise the confirm card** of "Confirm before a destructive change" opens under the row, at the list's width less `--space-4` at each side. Its title CH426. The sentence CH427 over a list with one row for each other set it leaves and one for each concept it leaves (from the dry run's links and the concepts it leaves). Past 10 rows: "and {n} more" (CH57). CH428 when values go with a concept. "Nothing else changes." (CH429). The filled button "Take {name} out of {set}", the page's one filled button, then "Keep {name} in {set}" (CH430). Esc keeps. Focus moves to the card's title when it opens, and returns to the × when it closes.
4. **The filled button** sends the take-out, and reads its second form while it goes.

No red on the card (decision 5).

#### Refused (story e)

A refusal opens the failure panel under the row, at the confirm card's width, with the role `alert`. The rest of the list stays. Its title says what did not happen: CH436 for a take-out or an add, CH134 for a move. Its sentence is by code:

| Change | Code | Sentence | Way on |
|---|---|---|---|
| take out | `last-concept` | CH437 | "Open {name}" (CH36) |
| take out | `other-concept` | CH438 | "Open {other}" (CH406) |
| take out, move | `author-claim` | CH439 | none |
| take out | `firmware-membership` | CH440, then CH340 when the tag showed a × | CH330 for the owner, CH331 for an admin |
| move | `firmware-membership` | CH441, then CH340 when the row showed the move | CH330 or CH331 |
| move | `not-in-from` | CH442, and the list reads the graph again | none |
| move | `same-set` | CH443 | none |
| move | `leaves-concept` | CH444 | "Add {name} to {to}" (CH446) |
| move | `joins-concept` | CH445 | CH446 |
| move | `properties-set` | CH447 | none |
| add | `invalid-fields`, `value-not-allowed` | CH448 | "Open {name}" (CH36) |
| add | `no-schema` | CH449 | none |
| any | `protected-concept` | CH47 | none |
| any | the Explorer could not reach the graph | CH52 | "Try again" (X33) |
| any | any other code | CH54, with CH53 | none |

No panel shows the operation's own message, and no call sends `tolerate` or a `ruling`. After a refusal for `firmware-membership` or `author-claim`, the tag shows no × and the row no move for that set, since the same press would be refused the same way. "Try again" stands only where trying again could work. Focus moves to the panel's title.

#### Locked memberships (stories e and g)

`list-elements` with `sets` gives each membership what always stops a take-out from its set (`removeRefused`) and a move out of it (`moveRefused`) (story b). A control the operation would refuse every time does not show, so:

- a membership with a take-out lock has no × on its tag;
- a membership with a move lock has no "Move out of {set}…" while its set is selected, and its row is not moved by an {alt}-drop out of it.

**The hint** says why (decision 60). It is the hint of "Term button and hint": a floating card 320 px wide, `--space-4` of padding, the stacking order 60, the card ground with a 1 px `--border-hairline` edge and `--shadow-lg`, `body-small` text. It opens under the tag when the reader points at the tag's name or moves focus to it, and holds one sentence for the take-out, then one for the move when its reason differs (CH450). It holds no control. It stays open while the pointer is over the tag or the hint, and Esc closes it. Its sentence is also the tag's accessible description (`aria-describedby`), so a screen reader reads it without opening anything. The count's hint (CH405) is the same piece.

**The lock line** (CH451) stands over the list, under its title's line, in `body-small`. Its first sentence shows while the result holds a tag that firmware's lock leaves with no ×, and counts those tags. "Open firmware safety" (CH330) follows it for the owner, and CH331 for an admin, as after the lock sentences of "Firmware safety, and firmware's own items (A12.15)". The line's second sentence shows while the result holds any tag with no ×. With no such tag the line is absent. On relationship type, whose memberships are mostly firmware's, the line stands once, where a line under each row would stand on nearly every row.

**With firmware safety off,** `list-elements` gives firmware's memberships no firmware lock (story b), so they show their controls like any other, and the line's first sentence is absent. The workspace never reads the switch: it follows the read. A take-out or a move refused for `firmware-membership` on a membership the read showed open means safety came on after the read, so its panel adds CH340.

#### Drag and drop (story f)

- **What drags.** An element's row, by any part that is not a control. The pointer shows that the row can be grabbed. The browser's own drag image is the only motion.
- **The drag line.** When a drag starts, a line stands at the top of the tree card, over the filter box, in `body-small` on the muted ground: CH453, which says what a drop will do. It changes when the reader presses or lets go of {alt}, so the key that cannot be seen is said. It is a polite live region, and changes only when the drop's meaning does.
- **A drop on a set row adds** the element to that set (`add-to-concept`). Its other sets stay.
- **A drop with {alt} held moves** it out of the selected set into that set (`move-element`). This needs one set selected that holds the element directly, the superset's and the no-set rows counting as the superset. Without one, the drop adds, the line says so in its third form, and the toast reads CH432.
- **The superset's row** takes a drop only with {alt} held: it moves the element up to the superset, out of the selected set. Without {alt}, a drop there does nothing, and the line reads its fourth form.
- **Rows that take no drop:** the no-set row, a filter; another concept's sets; during an {alt}-drag, the selected set itself and the sets `list-element-moves` says would refuse the move. Those rows take `--text-muted` for their name and count, but the selected set keeps its tint and its text (muted text fails 4.5:1 on the tint), and the line names it (CH453's last form). The read starts with the drag; while it goes, the line reads CH424's first form, and nothing is muted yet. When it fails, the line reads CH453's fifth form, and a refused move shows its panel.
- **The drop target.** The row under the pointer that takes the drop shows a 2 px dashed `--text-link` edge inside its box. The edge is dashed, so it does not read as focus or as selection.
- **After the drop,** the change saves and shows its toast or panel as a chooser's change does. Every drag has its chooser way, so dragging is never the only way, and nothing that only the keyboard reaches is lost.

#### Keyboard, focus, narrow width, Light and Dark

- **The tab order.** The switch; in the tree card, the filter box, then each row's disclosure triangle, set button, "Open {other}" where it shows and "∩", then "New set"; in the list card, the bar's tags and "Clear", the line's "Open firmware safety", the filter box, then each row's name, its tags (name, then ×), "Add to a set…", "Move out of {set}…" and "Preview". No row is a tab stop of its own: the name is the link, and the row is no control.
- **Keys.** Enter or Space presses a button: a set's button selects it alone, and "∩" toggles it. No one-key shortcut and no arrow-key roving (decision 62). {key}-click and {alt}-drag are for a pointer, and each has its control.
- **Under 1024 px** the two cards stand one above the other, each the page's width: the tree card first, its outline at most 352 px high (eight rows) and scrolling inside, then the list card, which grows with the page. "Hide the sets" (CH411), at the right end of the tree card's head, folds the tree card to its head, and "Show the sets" opens it again. A row's controls fall under its tags, at its left edge, still 44 px high. The confirm card, the panel and the choosers take the list's width up to 480 px. The drag works while both cards show. At 760 px nothing scrolls sideways.
- **Light and Dark** draw the same states with the same words. No new color and no new token. Nothing is red but a failure panel.

#### What the Explorer needs to know

For Architecture, not for the page:

- each set of the concept, where it sits (`list-sets`), and which concept it is a set of (`list-set-links`), all pages, with `pov: 'everyone'`;
- each element with the sets that hold it directly and each membership's two locks, and the concept's add lock (`list-elements` with `sets`), all pages, with `pov: 'everyone'`;
- for a take-out, what it would take out (`remove-from-concept`'s dry run);
- for a move or an {alt}-drag, where the element can move (`list-element-moves`).

#### Not in this addition

The epic's own list holds, and three more things:

- taking an element out of its concept from here: the superset has no tag, and "Remove {name} from {concept}" (CH6) on the word's page does it;
- the form of a new set itself, which stays as "Sets (A12.11)" draws it;
- word's and graphContext's workspaces with any change control.

### Strings that change

Five strings of the first version say that the Explorer only reads. From Phase 2, for a reader who sees change controls, each takes a new form in the words file. One more, X134, changes for every reader: a card title names the node instead of saying "it".

| Id | First version | Phase 2 |
|---|---|---|
| X7 | the terms panel's line that the Explorer only reads | CH61 |
| X97 | "… The Explorer cannot change this." | CH62 |
| X108 | elements are added on the Dashboard, outside the Explorer | CH63 |
| X196 | Advanced only reads | unchanged in Phase 2. X301 stands in its place on "Node reduction" (ADR node-reduction-verdict/0002). |
| L16 | concepts are added on the Dashboard, outside the Explorer | CH158, on the whole graph (design addition, 2026-12-15, decision 23) |
| X134 | "Which concepts it belongs to" | "Concepts {name} is an element of", for every reader, from now on. The built card (`ui/src/pages/explorer/WordConcepts.jsx`) has read so since story 4 of the change epic; task A12.7 adds its controls and changes no words of it. |

### What this round does not design

- Editing a word's raw JSON. P-214 left it out.
- Renaming a set. No operation renames one yet.
- Undo. The change entry keeps what a change took, and a later task may offer to put it back.
- Seeing who else changed a node while the form was open. The operations do not report it, and a refusal (CH54) covers it until they do.
- Making a description required again, and the offer of CH19 in an edit of a word's fields. Story 6 leaves both out. A concept's Properties card (task A12.9) changes a property's required flag.
- A line after `create-element` or `add-to-concept` when the Explorer could not build the word (the owner's widening of ADR tapestry-explorer-change/0020). A word added to a concept whose build then failed reads X129 when seen from that concept, though the graph gives the word that section. A later addition can word it with an id from CH259 to CH264, which story 20's range keeps free.
- The concepts close to a new one that `create-concept` lists after a make (`similar`: another author's same slug, a plural and singular swapped, a shared word). Story 15 leaves them to a later task.
- Making a concept inside a tapestry, or under a concept other than **word**; changing a concept's plural or description after it is made (task A12.13 renames and deletes a concept).

### Decisions for review

**Decided by the owner, 2026-12-15:** decisions 1 to 9 as recommended, and 10 to 12 as recommended (approved earlier the same day). Decisions 22 to 24 (story 15, making a concept) as recommended, approved later the same day. The design round (Loom A12.1) asked David to review them; the owner, who holds A12.1, approved them himself so the editing work is not blocked. David may still comment, and a change he asks for becomes a follow-up.

1. **Principle 1's new words.** Recommended: take them as written above. They keep reading first and show change controls only to the readers the operations already let write.
2. **"Save anyway" on an edit.** Recommended: offer it. `tolerate` is the owner's principle, and the Fails mark already tells a reader that a word does not fit.
3. **Change controls on a protected concept, for an admin.** Recommended: show them, and let the operation's refusal (CH47) explain. Hiding them needs the Explorer to read the protected state on every page, and the refusal already says what happened.
4. **Cancel with changes in the form.** Recommended: Cancel throws them away without asking. A form holds one card's fields, so little is lost, and a question on every Cancel slows the commonest way out.
5. **No red on a confirm.** Recommended: keep red for a failure only, and let the list of what goes and the button "Delete {name}" carry the weight.
6. **The toast stays until it is closed.** Recommended: no time-out. It holds "See the change", and a reader on a keyboard or a screen reader may need time to reach it.
7. **A refusal with no words of the Explorer's shows only its code.** Recommended: CH54 with the code under "Show the technical details", never the operation's message, which is written for agents and the command line.
8. **No word of undo on the delete confirmation.** Recommended: say nothing until the Explorer can undo a delete from its change entry.
9. **What a field problem reports.** Recommended: task A12.5 makes `create-element` and `update-node` report each problem's JSON Schema keyword and values, as `check-node` already does, so the Explorer can word it by rule ("How the Explorer words a problem").
10. **The offer to make a description optional asks nothing first** (design addition, 2026-12-15). Recommended: no question, so CH20 retires and its sentence moves into the toast (CH66). The change deletes nothing and turns no element into one that does not fit, the control names the field and the concept, and the change entry records it. This reverses the A12.1 sketch, which asked in place. The alternative is that question, CH20, back in place: one more press for a change that cannot yet be undone in the Explorer, only from the Properties card of task A12.9 or from the command line.
11. **CH18 in the technical terms** (design addition, 2026-12-15). Recommended: "The JSON Schema of the concept **dog** requires that each element have a description." in place of "The concept **dog** requires…", by Vinney's rule of 2026-12-14 that a requirement is stated as the JSON Schema's. It also matches the problem line CH45 that replaces it after a refusal. The drawings NewElement and NameTaken in the folder take the new words; the canvas copies still show the old ones.
12. **No offer on a concept this instance did not make, with a sentence that says why** (design addition, 2026-12-15). Recommended: CH70 or CH71 in the control's place, by the rule that a control the operation would refuse every time does not show. One case may surprise the owner: `update-property` treats a concept made with the owner's own key as another author's, so the owner reads "The instance's owner made the concept **dog**, so the Explorer cannot change what the JSON Schema of the concept **dog** requires." The words are true to the operation. Whether the operation should change concepts made with the owner's own key is a question for the owner, outside this design.

**The design addition of 2026-12-15 for relationships, sets and moving an element** (Loom A12.10 to A12.12). The owner asked for it to be built on these recommendations without waiting, as with 1 to 12. David and Vinney may still comment; a change they ask for becomes a follow-up.

13. **A chooser over the whole graph that looks up, not lists.** Recommended: it lists nothing until the reader types, then shows the first 10 of `search-explorer`'s results, the read the Explorer's search box uses. A graph holds too many nodes to list, and a name is how a reader thinks of a node. The cost: tag nodes, person nodes, placeholders and nodes outside every concept cannot be chosen here.
14. **"Move" moves the other end.** Recommended: the row's other node moves, and the word whose page this is stays at its end. A relationship moved off the word would vanish from the page the reader is on. The word's own end moves from the other node's page.
15. **Remove and Move ask nothing first.** Recommended: neither deletes a node, each is one relationship, the change entry records it, and the table shows the result at once, as "Confirm before a destructive change" already says for removing one relationship.
16. **Rows of a reserved type show no control, with one line saying why** (CH74). Recommended: the operations refuse every such row, so a control on it would only lead to a refusal; the line keeps the bare rows from looking like a fault.
17. **Putting a set in another set, or taking it out, goes at once.** Recommended: neither deletes anything, each is one link recorded in a change entry, and the card shows where the set now sits. Taking a set out of its last set is refused while it holds something, so nothing is lost.
18. **Sets move only within their concept.** Recommended: the chooser lists the concept's own superset and sets. Putting a set in another concept's set makes every element below it an element of that concept, each needing to fit its JSON Schema; that belongs with the work on a node in more than one concept, not here.
19. **Deleting a set never takes its other relationships with it.** Recommended: the Explorer sends no `withLinks`, and the blocked card names them (CH125), to be removed from the set's Relationships tab. A delete that takes relationships the reader has not seen breaks principle 1's "the Explorer shows what the operation will do".
20. **One "Move {name} to another set" for each set the word is directly in.** Recommended: `move-element` names the set it leaves, so the control stands beside it. Moving a word to another concept stays with "Concepts {name} is an element of" (task A12.7): add it to the new concept, then take it out of the old.
21. **After a delete, the concept's page.** Recommended: the Explorer opens the Elements tab of the first concept the word was an element of, where the reader sees the word gone, and the toast links the change entry. The alternative, the whole graph's Concepts table, loses the reader's place.

**The design addition of 2026-12-15 for making a concept** (story 15 of the change epic, Loom A12.6). Approved by the owner the same day, with the design addition.

22. **Concept words in the box of a new concept** (design addition, 2026-12-15). Recommended: "Open the concept {name}" (CH149), "A new concept {name}" and "Make a new concept {name}" (CH150) in place of CH39 and CH41, which story 15's criteria name. By the strict terms "this dog" and "a new dog" name an element of the concept **dog**, and these rows are concepts. The alternative is CH39 and CH41 as the story has them, with only CH150's line new.
23. **An empty Concepts table points to the firmware first** (design addition, 2026-12-15). Recommended: CH158 in place of L16's body for the owner and an admin, and CH157 to word `not-installed`. A whole graph with no concept has no firmware installed, and there `create-concept` refuses every new concept. The alternative is the story's form, "The concepts of this graph will show here. Press “New concept” to make the first one.", which leads to that refusal every time.
24. **A "Left empty" line under Description too** (design addition, 2026-12-15). Recommended: CH146, for the same reason as the Plural's line, so the reader sees what is stored, and both inputs that are not required read alike. The alternative is the Plural's line only, as story 15 lists.

**The design addition of 2026-12-15 for a concept's properties and where a property's values come from** (stories 18 and 16, Loom A12.9). For review: the owner approves these before Architecture (story 18, owner's decision 7; story 16, owner's decision 5).

25. **A row's controls in a sixth column, under the field name when narrow.** Recommended: "Change {property}" and "Delete {property}…" at the end of each row, as on the Sets and Relationships tabs, and under the field name below 1024 px, so the five columns keep 664 px and "Parent property" stays in view at 760 px. The primary property's row says "primary property" instead of showing nothing, so its bare row does not look like a fault.
26. **A row opens for change as a card under the row, not as inputs in its cells.** Recommended: the card of a row's move or confirm, holding the three things that change. The cells are 10 to 18% of the table, too narrow for seven radio buttons and a text area, the description has no cell of its own, and the table stays readable above and below. The alternative, inputs in the cells, reads closer to the story's "opens for editing in place" but breaks at 760 px.
27. **"Delete {property}…", not "Remove {property}…".** Recommended: the control says what the confirm card it opens asks ("Delete owner?", "Delete owner", CH55 and CH59), as "Delete {name}…" does on the Sets tab, and `remove-property` takes the property node out of the graph. The card's line CH183 says the elements keep their values, which "delete" alone could hide. The alternative is "Remove {property}…" with a card that still reads "Delete".
28. **What a property holds as seven radio buttons, "text (string)" chosen at first.** Recommended: all seven stay in view in X117's words, as the table reads them, so the reader compares them without opening a list; text is the commonest field. Where the property goes shows only when the concept has a group property, so the commonest form asks four things, not five.
29. **The count of elements that no longer fit leads to the Elements tab with "Fails" pressed.** Recommended: the reader lands on the elements to fix, among those that already failed. The count stands only when it is above 0, so a change that hurts nothing says nothing about the elements.
30. **Choose and stop stand in the column "Takes its values from", under its value.** Recommended: each control acts on that cell, so the reader finds it under the words it changes, and the sixth column keeps to the property itself. Stop names its concept, so a reader on a screen reader knows what stops.
31. **The concept chooser opens as a card under the row, not floating.** Recommended: the table card clips what floats out of it, the column sits at the table's right edge, and at 760 px its cell is 163 px wide. A card in place takes the table's width, as the move card does, and lists at most 8 concepts in view with the rest scrolling, the filter box above them.
32. **The chooser lists only the concepts `enumerate` takes, and its caption says which are left out.** Recommended: a concept the operation refuses every time does not show, by the rule for controls; the caption names **word** and the concepts with no superset or more than one, so a reader who looks for one knows why it is missing. The concept keyed `graphContext` is left out unnamed, since no page shows it by that key. Which of these the Explorer can know before a send is the Architect's question.

**Decided by the owner, 2026-12-15:** decisions 25 to 32 as recommended.

**The design addition of 2026-12-15 for placing a word in a concept and taking it out** (Loom A12.7, story 19 of the change epic). It builds on the owner's answers to the story's questions 1 to 4. For review.

33. **The add card stands at the top of the card, and its control stays, pressed.** Recommended: under the card's head and above the lines, as every new thing's form opens above what is there, so the lines under it show which concepts the word is already an element of. The opening control takes the body color and semibold, as "Move {name} to another set" does in the same card, because two controls open this card (the head's and the last-concept line's) and the reader sees which one did. The alternative, hiding the control as "New element" hides, would leave the head bare while the card is open.
34. **The concept chooser lists the concepts, it does not look them up.** Recommended: the list of "The chooser", with its filter, leaving out the concepts the word is an element of and those the operation refuses every time, so every row works. A graph holds tens of concepts that take words, not thousands of nodes, and a reader adding a word may not remember a concept's exact name. Past 8 rows the list scrolls inside the chooser. The alternative is the chooser over the whole graph (decision 13), which shows nothing until the reader types.
35. **The last concept is said in a plain line, not a panel.** Recommended: CH241 under the line's text, in the look of CH18's line, with no ground, edge or red. Nothing has failed: the line states a rule before any press, and red belongs to a failure (principle 5). The failure panel of Refused stays for the case the graph answers `last-concept` anyway.
36. **The take-out's toast names the field values that went.** Recommended, as the owner decided for question 2: no question first, and CH238 after CH237 names the fields, in mono, whose values went with the membership, saying the change entry keeps them. A word whose section held only its name and slug gets CH237 alone.
37. **Focus after an add goes back where it came from.** Recommended: to the control that opened the card, by the shared rule; when that control is gone (the last-concept line's "Add {name} to a concept", gone because the concept is no longer the last), to the card's title. After a take-out, to the card's title, since the line is gone.

**Decided by the owner, 2026-12-15:** decisions 33 to 37 as recommended.

**The design addition of 2026-12-15 for editing a word and adding a field from a word** (stories 17 and 20, Loom A12.8). The numbers 22 to 37 are kept for design additions on other branches.

38. **The edit keeps EditFields' looks, and story 15's shared-form looks do not reach it.** Recommended: the card's own table, inputs the width of their cell, the card's `h2` title in the look `h4`, the panel inside the card with its `--space-4` margin. An edit changes rows in place, and moving them into a boxed form would lose the row the reader was on. Story 15's Decision 12 fixes the form in a box above a table (a new element, a new concept), where a 480 px cap and a 16 px gap serve reading. Whichever story lands second keeps both drawings true. The alternative, one look for every form, would turn the edit into a box with a gap between fields and no table rules.
39. **"Clear {field}" for an optional enumerated field only.** Recommended: the text control CH256 after the button. The chooser lists a concept's elements, and a "none" row in it would read as an element. A required field shows no "Clear", since emptying it could only lead to a problem line; the reader changes it by choosing another element.
40. **Changing "Seen from" with the form open acts as "Cancel".** Recommended: the form edits one concept's section, so a form kept open across a switch would edit a section the reader is no longer looking at. Cancel already asks nothing (decision 4).
41. **The new field's value as a row of its own, labelled by the field name as typed.** Recommended: the row reads as the card will after the save. The alternative, the value inside the "New field" row, gives one row three inputs.
42. **"See the change" opens the word's change entry.** Recommended: story 17 binds one "See the change", and the word's entry holds the reader's values, the new one among them. `add-property`'s entry stays in the change log. The alternative is a second link, "See the change to {concept}", with a new id, in a toast that then holds three controls.
43. **After the field is added and the word's save refused, the form redraws with the field as an ordinary row.** Recommended: the field is a property now, so the form says so, and the next "Save {name}" sends only `update-node`. The alternative, keeping the "New field" rows, would make the second save send `add-property` again and look as if the field was still to be added.

**Decided by the owner, 2026-12-15:** decisions 38 to 43 as recommended.

**The design addition of 2026-12-15 for renaming and deleting a concept** (Loom A12.13, story 11 of the change epic), for the owner's review. Decisions 22 to 43 are set aside for the other design additions in work at the same time.

44. **The rename form stands under the title row, in the confirm card's card.** Recommended: the rename changes the title, so the form opens under it, and the two cards a title-row control opens look alike and never stand together. The alternative, an edit in the Overview's "Names" row, splits one change from the control that starts it.
45. **The filled button is disabled until a name differs, and names the change.** Recommended: "Rename cat" disabled while Name and Plural hold the concept's own names, then "Rename cat to barn cat" or "Change the plural of cat to {plural}" (CH282), as CH141 waits for a new relationship's three parts. A press that changes nothing would only bring the "Nothing changed" toast (CH286), which stays for a change another reader made first.
46. **Plural is required in the rename form, and the name box warns without hiding the form.** Recommended: the label carries "· required" (CH16) because `update-concept` refuses an empty plural; the name box lists the concepts that hold the name with "Open the concept {name}" and no third choice, since a rename is not a new node and the operation allows the name (story 11, question 5).
47. **A concept's confirm card lists its core nodes first, then what reaches outside it, then its properties and tags.** Recommended: the seven core nodes are always there and show the concept's shape; the relationships to nodes that stay come next, so the 10-row limit (CH57) hides properties, which the Properties tab lists, before anything that touches the rest of the graph. The cost: past two properties besides its primary property, a concept with one such relationship shows its tags row only as part of "and {n} more".
48. **A blocked row carries a control only where the Explorer does the work.** Recommended: elements and sets link to the concept's Elements and Sets tabs (CH294), where a word or a set is taken out or deleted; the other reasons are changed outside this page, so their rows say the way on in words and link each node they name. A control that opened a page with no way to clear the block would read as a promise the Explorer cannot keep.

**Decided by the owner, 2026-12-15:** decisions 44 to 48 as recommended. On ADR tapestry-explorer-change/0011, also 2026-12-15: a concept whose JSON holds no concept key is offered its Plural alone, with CH303 saying why; the forms for a count of one join CH293, CH295 and CH296; no tick on the toasts CH286 and CH299.

**The follow-up of 2026-12-15 for story 20.** Owner decisions 2 and 3 of ADR tapestry-explorer-change/0020 asked for these words. The numbers 44 to 48 are taken by the design addition for renaming and deleting a concept. For the owner's review.

49. **CH258 in CH250's place and look, in two forms, until the page reads the word again.** Recommended: one plain line over the card's table. It says that the change is saved in the graph, that the card and the mark read the Tapestry JSON from before the change until the word is built again, and that "Edit {name}'s fields" opens with the saved values. A second form serves a save that changed nothing. The line promises no time and no step that would build the word, because when the build kept a Tapestry JSON that may hold what the graph does not, saving again keeps it again. The alternative the ADR names, filling the card from the graph in this case, puts two sources on one card and gives the reader nothing that says which row came from which.

**The design addition of 2026-12-20 for firmware safety** (Loom A12.15.c, with story 4's words for Loom A12.15.d).

**Decided by the owner, 2026-12-20:** decisions 50 to 58 as recommended ("Approve as drafted").

The addition was put to the owner before Architecture. The owner already decided story 3's questions: one story; the switch on the Explorer's menu only; the lock line only where the Explorer explains a firmware lock today.

50. **The switch stands in a group of its own, directly under "Searching as".** Recommended: on the Explorer only, after the caption X6. The menu is 1,076 px high, and there the switch shows without scrolling, beside the Explorer's other addition to the menu. The alternative is a place beside "Appearance", the menu's other setting with choices. That is nearer the bottom, under 13 links.
51. **One switch control, in the look of the "Searching as" pair.** Recommended: one 44 px control with the halves "On" and "Off", the half in force pressed, which assistive technology reads as a switch named "Firmware safety". It reuses a look the menu already has, and its state is in words. The alternatives:
    - the design system's Switch, which this guide has not measured for its 44 px target or its contrast;
    - two choice buttons, which would read as two controls for one setting.
52. **The confirm opens in place in the menu, under the switch.** Recommended: a small card in the confirm card's look, at the menu's width. The design system's Dialog lays a scrim over the page (gap 12), and the guide's rule is "no modal". A confirm on the page itself would sit away from the control that asked for it.
53. **No toast and no other sign after the switch changes.** Recommended: the switch's state and CH321 say it, and the page's controls follow. Decision 7 of the switch's design asks for no notice that safety is off. A toast saying safety is off would be that notice.
54. **A form open on one of firmware's items stays open when safety comes on.** Recommended: what the reader typed stays, and the save meets the lock, which says why in its panel. Closing the form, as Cancel does, would throw away the reader's typing without a word.
55. **With safety off, one of firmware's elements takes the edit form of the instance's own element, with no line.** Recommended: no CH252, CH337 or CH338, and no new line. CH252's "the firmware's own JSON does not change" would be untrue for a section only firmware's file holds, and the confirm on turning safety off has already said what is open. The alternative is a line saying the change edits the JSON firmware gives the element, in this graph only.
56. **The seven lock sentences take new ids, and each keeps its own first clause.** Recommended: CH332 to CH338 each say what the firmware gives, as today. Each ends by saying that the item changes only while firmware safety is off. The owner gets "Open firmware safety" after it, and an admin gets CH331. New ids keep the words file and the built Explorer in step until story 3 is built: the tests compare the two. The old seven then retire. The alternative is one shared lock sentence everywhere, which would drop the reason each place gives.
57. **Story 4: the load-bearing confirm is the confirm card, with a block on what stops working and "anyway" on its button.** Recommended: no red, by decision 5. The words say what stops working, and the button says the reader goes ahead anyway. The alternative is the failure panel's red look with an "anyway" control, which would read as a failure when nothing has failed yet.
58. **Story 4: "Restore firmware's version…" stands in the title row, for the owner only, and asks first.** Recommended: beside the page's delete, where a page-wide change already stands, with a confirm, since the restore replaces the changes. It covers nodes only. Story 4's ADR chooses a way back for a membership, and a later addition words it. The alternative is a place in Advanced, which most readers never open.

**The design addition of 2026-12-20 for a concept's sets workspace** (Loom A12.16.c, for the stories A12.16.d to A12.16.g). The owner decided 59 and 60 before the drafting, on 2026-12-20. Decisions 61 to 71 are for the owner's review.

59. **No menu on an element's row: its changes stand as plain controls** (decided by the owner, 2026-12-20). The approved design gave each row a menu with "Add to a set…", "Move out of {set} to…" and "Take out of {set}". The first and the last repeat the row's own "Add to a set…" and each tag's ×. So the row shows "Add to a set…" and, when one set is selected and holds the element directly, "Move out of {set}…". Every change is one visible press, and the Explorer gets no menu piece. The alternative was the menu, as the design and story e had it.
60. **A lock says why in a hint, and one line over the list carries the owner's link** (decided by the owner, 2026-12-20). A link cannot sit in a hint, and on relationship type a line under each row would stand on nearly every row. The hint holds the one sentence (CH450), on pointing and on focus, and is the tag's accessible description. The line CH451 counts firmware's locked tags and gives the owner "Open firmware safety". The alternative was a lock line under each row, as on the word page.
61. **The view switch is two links in the choice button's look, Tree first.** Recommended: each view has an address, so each choice is a link, as the pictures' choices are. Tree is the tab's default, by the approved design. Table keeps every change control of the Sets table. The alternative is an eighth tab, which the approved design weighed and left out.
62. **The set outline is a nested list of buttons in the tab order, with no arrow-key roving.** Recommended: the approved design puts rows and tags in the tab order, and the guide has no one-key shortcut. The cost is a long tab path on a concept with many sets, such as word's 269. The filter box shortens it, and the outline opens with only the superset's own sets showing. The alternative is the tree pattern of assistive technology, with arrow keys moving between rows, which a later addition can bring in for every tree of the Explorer at once.
63. **A row shows its count with the sets below. Its count of elements directly in the set is in its hint and its accessible name.** Recommended: as the approved design says ("12 here, 30 with the sets below"). The count the reader selects by is the one that matches the list. The alternative is both counts on every row, "12 · 30", which reads as a code.
64. **Choosing a set in either chooser sends the change at once.** Recommended: as "Put {name} in another set" does on the Sets table (CH114, decision 17). An add and a move delete nothing, each is recorded in a change entry, and the list and the toast show the result at once. A workspace for rearranging should take one press for each change. The alternative is the word page's move card, with a filled button after the choice, which is one more press for each change.
65. **The tag's × and the row's ∩ are characters, each with an accessible name that says what it does.** Recommended: principle 7 has words name actions, and keeps five hand-drawn shapes. The approved design names × and ∩, and a word in their place ("Take out", "Also select") would stand on every tag and every set row, which crowds a row with seven tags. Each is a character of the body font in a 44 px target, and each has an accessible name in words (CH418, CH407). Neither is a new shape. The alternative is the words, at the cost of width.
66. **The superset's row and the no-set row select alone, and count as the superset for a move.** Recommended: selecting the superset means "no set filter", and the no-set row is a filter, not a set, so neither combines with others, and neither has "∩". An element of no set but the superset can be moved into a set from either, which is the commonest way to file it.
67. **Counts wait for every page of the elements.** Recommended: a count includes the sets below, so a count from part of the pages would be wrong, and the guide has a count equal its rows (principle 2). Until every page is read, the counts are skeleton bars. When a page fails, the counts read "Not counted", and the strip CH417 stands over the rows read so far.
68. **Another concept's sets can be selected, and change nowhere but their own concept.** Recommended: reading what several sets share is the workspace's use, wherever the sets come from. Changing what such a set holds belongs to its concept, by the rules of "Sets (A12.11)" and "Moving an element (A12.12)", so those rows carry "Open {other}" and take no drop, and their tags have no ×.
69. **The drag line says what a drop will do, and the drop target has a dashed edge.** Recommended: {alt} cannot be seen, so the line says whether a drop adds or moves, and says when a move cannot be made. A dashed edge marks the target without reading as focus (a solid outline) or selection (the tint).
70. **A set tag is a 28 px box with 44 px targets, its name in body text, its controls in the accent.** Recommended: it holds two controls, so it takes the accent and the 44 px rule, and it keeps the square tag's box so the row stays light. A set's name is a word, not a stored label, so it is not set in mono. The alternative is a choice button per set, 44 px high and outlined, which turns a row of seven sets into a wall of buttons.
71. **"New set" opens its form at the tree card's foot, inside the selected set.** Recommended: the reader makes a set where they are looking, and the form's chooser starts at the selected set when one of this concept's sets is selected alone. The new set is selected once it is made, so its list shows at once. The form is the one of "Sets (A12.11)", unchanged.

**The design addition of 2026-12-21 for story 4 of the firmware safety switch** (Loom A12.15.d), after ADR firmware-safety-switch/0004. **Decided by the owner, 2026-12-21:** decisions 72 to 76 as recommended ("Approve as drafted"). Decision 74 widens story 4's AC-7 by one case, which the test plan takes.

72. **One card names every load-bearing field of a save, with one button.** Recommended: CH354 names the fields in the order slug, alias, category, CH345's sentence for each follows, and "Change the {fields} anyway" saves them all at once. The save is one write, so one confirm answers it. The alternative is a card for each field, one after another. That is up to three presses for one save, and a "Keep editing" after the first would leave the reader unsure what was saved.
73. **"Move it back" opens the move's own card with firmware's set chosen.** Recommended: the line CH355 says where firmware puts the word, and "Move it back" (CH356) opens the card of "Moving an element". CH130 says the move before it is sent, and the toast is a move's toast (CH132), with "See the change". A move back is a move, and it reads like one. The alternative is a move sent from the line at once, with its own toast. That is one press fewer, but a second look for the same write, with no line before it.
74. **A taken-out membership comes back with the node's restore, and the restore's card names the sets.** Recommended: CH357 under CH350. The restore also shows when only such a membership is missing and the node itself matches the firmware: the take-out's line has gone from the card "Concepts {name} is an element of", so the title row is the one place left. This widens story 4's AC-7 by that one case. The alternative is a control of its own for the membership. The word's page has no line for a concept the word is no longer in, so it would need a new place on the page.
75. **The restore's card counts the deleted items its run puts back, and does not list them.** Recommended: CH358 gives the count, and says the next firmware install would put them back too (decision 6 of the switch's design). They are other nodes than the one on the page, so naming them all could make a long card for what any install does. The alternative is to list them, as the delete's card lists what goes. That needs the read to name them, and a long list would push the card's buttons down.
76. **Story 4's controls do not show while the page reads whether the node was changed, nor when that read fails.** Recommended: no skeleton and no failure panel for "Restore firmware's version…" or "Move it back". The read is the page's own question, not the reader's, and story 1's reinstall stop still lists every change. The control appears at the row's right end, before "Delete {name}…", so nothing on the row moves. The alternative is a skeleton bar in the title row, and a failure strip when the read fails. That would show a failure for something the reader never asked for.
