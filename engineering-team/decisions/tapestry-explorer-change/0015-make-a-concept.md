# ADR 0015: Make a concept

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md`

## Context

Stories 4 to 6 built the change pieces (ADRs 0004 to 0006). This story puts a "New concept" control on the whole graph's Concepts page. Its form sends `create-concept`, guards the name with story 5's box, and lands the reader on the new concept's Elements tab, ready for "New element".

**What binds.** The story's nine criteria. The design guide's subsection "Making a concept" (decisions 22 to 24, approved 2026-12-15). Words CH2, CH15, CH16, CH17, CH26, CH27, CH32 to CH35, CH47, CH52 to CH54, CH63, CH64, CH144 to CH158, X127 and L16. The drawing `product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html`, eleven states, Light, Dark and 760 px. Every look in this ADR points at that drawing's CSS rather than restating it (ledger `2026-12-15-restated-design-loses-details`).

**What `create-concept` does** (`src/operations/catalog/graph/create-concept.js`, `_concepts.js`, `src/lib/conceptNames.js`):

- **Inputs.** `name` (required), `plural`, `description`. `K.cleanInputs` cleans each name with `CN.cleanName` and checks it with `CN.nameProblem`. A bad one is refused `bad-name` with `{ input: 'name' | 'plural' }`. The reason stands only in the message.
- **Defaults.** A missing plural becomes `` `${name}s` `` inside `cleanInputs`. A missing description becomes `` `${names.oTitles.singular} is a concept.` `` inside `K.conceptNodes`. Each default lives in its own file, and neither is exported as a rule.
- **The slug is not the element's slug.** `slug = deriveAllNames(name, plural).oSlugs.singular`, which is `CN.toSlugName`: lowercase, white space to hyphens, nothing else dropped. "C++" gives `c++`. Story 4's `explorerChange.slugOf` is `dtag.slug`, which gives `c`. **The new-concept form must not reuse `slugOf`.**
- **Stored names are lowercased** (`oNames`). Typed "Cat" makes the concept **cat** with the plural **cats**.
- **The repeat** (`already-exists`). `K.standingAt(own, given.name, ta, slug)` over `K.ownConcepts` (headers whose author is the assistant, so firmware's own concepts count). It is the header at `39998:<ta>:headerDTag(name)`, plain or with a nonce `~1` to `~99`, whose made slug is the name's slug. The answer carries:
  - `concept` with `names`, `description` and `firmware`;
  - `differs`, which lists `name`, `plural` or `description` only for an input that was given;
  - `change: null`.
- **`key-in-use`.** `K.keyHolder(own, oKeys.singular)` finds the holder, then `throw refusal(code, held.message)`. The holder's name and key stand only in the message.
- **Other refusals:** `bad-description`, `not-installed`, `no-free-address`. The write path adds `protected-concept`, which carries `concepts` (header keys).
- **`created`.** The answer gives `concept.conceptHeader`, `names`, `slug`, `key`, `description`, `firmware`, and `change` (the entry's id).

**What is there to reuse.**
- `ChangeForm`: `submitShown`, `locked`, `busyLabel`.
- `ChangeFailure`: `title`, `fieldsWords`.
- `ProblemLines`, `TechnicalDetails`, `boldWords`.
- `useChange`, and `answerOf`. `answerOf` gives `refused` as `{ kind, code }` and drops every other field.
- `useNameLookup(conceptKey, name, onReadStatus)`.
- `NameTaken`, which draws any `{ taken, first, rows, more, newRow }` model.
- `nameBox` and `matchLine`, both element-shaped.
- The toast (`ToastContext`, `Toast`: `values`, `closeLabel`). It always draws the tick, and **it clears whenever the path changes**.
- `explorerWords.js`, and the `CH39line` frame.

`lookup-name` (`src/operations/catalog/graph/lookup-name.js`):
- It matches any keyed node by `RS.NAMED`, `toLower(coalesce(tapestryValue, name))`.
- A concept header's node name is its singular, so it never matches a plural.
- Its `repeat` is `create-element`'s.

**Where the control goes.**
- `ConceptsPage.jsx` renders `ConceptsTable` for the whole graph and `TapestryConceptsTable` inside a tapestry. So putting the control and CH158 in `ConceptsTable` alone gives "only on the whole graph" by construction.
- `ConceptsTable` takes no `role` today. `ExplorerPage` already puts `role` in the outlet context (ADR 0004 Decision 1).
- The head is a bare `<p className="explorer-table-head">`. The Elements card's `.explorer-change-head` row is the drawing's `.nc-head`, value for value.

**Measured on brain-fresh** (read only, `docker exec brain-fresh curl`, 57 concept headers):

| Read | Time |
|---|---|
| `list-concepts?pov=everyone&limit=200`, every header with its names through `K.headersByKey` | 0.06 to 0.14 s |
| `lookup-name?name=cat&pov=everyone` (node mode) | answers `cat` with `kind: word`, `own: true` |

**Concepts touched.** The handles take the instance's assistant key, resolved at runtime through `/api/assistant/pubkey` and never written in code. They were oriented on brain-fresh with `/summaries`, then `/neighbors` for `concept-header` and `word`.
- `39998:<SBA>:concept-header`: the new concept's header is an element of it, and the box lists elements of it.
- `39998:<SBA>:superset`.
- `39998:<SBA>:json-schema`.
- `39998:<SBA>:property`.
- `39998:<SBA>:word`: the new superset goes under word's.

No concept's definition changes.

## Options considered

### Option A: the operation's own name rules in the browser, a concept mode on `lookup-name`, and the holder on the refusal

- **The name rules.** `src/lib/conceptNames.js` becomes importable by the page. The defaults `create-concept` applies move into it as named functions that the operation itself calls. The form then computes the slug, the default plural and the default description through the operation's own code.
- **The box.** `lookup-name` gains `of=concepts`. The matches are concept headers by singular or plural, and the `repeat` is found by the function `create-concept` uses (extracted, like ADR 0005's `plainAddress`).
- **`key-in-use`.** The refusal carries `holder`, the facts `keyHolder` already has.
- **The page.** A thin `NewConceptForm` on `ChangeForm`, `NameTaken` and `useChange`.
- **For it.**
  - One rule for every value the form previews, with no copy to drift.
  - The box's "already made" is exact by construction.
  - CH156 names the holder from the operation's own finding.
- **Against it.** Four small server changes:
  - a file split so `conceptNames` loads in a browser;
  - two moved defaults;
  - one mode;
  - one refusal field.

### Option B: copy the rules into `explorerChange.js` with a pinning test, and a new read `lookup-concept-name`

- **What it is.** Story 4's way for `slugOf`: a copy plus a test that requires both.
- **For it.** `lookup-name` is untouched.
- **Against it.**
  - Three copies (slug, plural, title case) where one share is possible.
  - A new operation means a catalog row, a skill line, the counts guard and a suite.
  - It repeats the cleaning, the paging, the point of view and the repeat wiring `lookup-name` already has.
  - ADR 0005 rejected the same split for `lookup-nodes` because two reads would carry one job.

### Option C: match on the page against the rows the Concepts table already read

- **What it is.** `list-concepts` gives every header's `names`, `author`, `own` and `address`. Filter them on the page as the reader types.
- **For it.** No server change, and no wait.
- **Against it.**
  - The made slug and the assistant key aren't in those rows, so CH151 (the repeat) can't be exact. `own` also counts the owner's key. This is the same failure as ADR 0005's Option C.
  - No `firmware` flag.
  - The box would depend on the table's read having finished and succeeded.
  - CH156 still couldn't name the holder.

### Option D (for `key-in-use` alone): the existing `concepts` extra, then a `lookup-nodes` read for the name

- **For it.** No new refusal field.
- **Against it.**
  - A second read on the refusal path, and a third state while it reads.
  - The holder's key would still be recomputed on the page.

## Decision

We chose **Option A**. It is the only option in which the slug, the default plural, the default description and "already made" all come from `create-concept`'s own functions, and CH156 names the holder from the operation's own finding. What we trade away is a handful of small server edits, each a refactor or an additive field, with every existing answer unchanged.

### Decision 1: one set of name rules, run by the operation and by the page

**Make `conceptNames.js` loadable in a browser.**
- Move `slug` out of `src/lib/dtag.js` into a new pure file, `src/lib/slug.js`, with zero requires.
- `dtag.js` requires it and re-exports `slug`, so its 17 callers don't change.
- `conceptNames.js` requires `./slug` in place of `./dtag`. `dtag.js` requires Node's `crypto` for `hash8`, which a browser bundle can't load.

**Move the defaults into `conceptNames.js`** as exported functions, called by the operation:
- `defaultPlural(name)` gives `` `${name}s` ``. `K.cleanInputs` calls it in place of its inline template.
- `defaultDescription(names)` gives `` `${names.oTitles.singular} is a concept.` ``. `K.conceptNodes` calls it in place of its inline template.

**Add a preview, and a reason code beside the words.**
- `previewOf(text)` takes the typed name. It cleans it with `cleanName`. When the result is empty, every value is `''` (the drawing's own script does this: `defaultPlural: typed ? typed + 's' : ''`). Otherwise `names = deriveAllNames(clean, defaultPlural(clean))`, and it gives:
  - `slug`: `names.oSlugs.singular`;
  - `plural`: `names.oNames.plural`;
  - `description`: `defaultDescription(names)`;
  - `key`: `names.oKeys.singular`.
- `nameReason(name)` returns the first failing check of `nameProblem`, in its order:
  - `empty`;
  - `control`;
  - `direction`;
  - `invisible`;
  - `too-long`;
  - `no-slug`;
  - or null.
  
  `textProblem` and `nameProblem` are rebuilt on the same internal check, so their words don't change (suite CN3 pins them).

**For the page.**
- `ui/vite.config.js` adds the alias `@tapestry/conceptNames`, and `commonjsOptions.include` adds `/src\/lib\/conceptNames\.js/` and `/src\/lib\/slug\.js/`.
- Relative requires between aliased files already work: `explorerTrail.js` requires `./explorerAddress`.
- `conceptNames.js` builds its `\p{RGI_Emoji}` expression inside a `try`, so an engine without the `v` flag falls back as it does in Node.

### Decision 2: `lookup-name` gains `of=concepts`

**Input.**
- `of`: `nodes` (the default) or `concepts`.
- With `of=concepts`, a `concept` input is refused `invalid-input` (`input: 'concept'`), because a new concept is made in no concept.

**The name.**
- It is cleaned with `CN.cleanName` and checked with `CN.nameProblem`, as `create-concept` checks it.
- A bad name is refused `bad-name` with the concept's wording. The code is the one `lookup-name` already declares.

**What matches.**
- Every keyed concept header: `(h:ConceptHeader OR h:ListHeader)` with a tapestryKey other than `''` and `'{}'`. This is `list-concepts`' definition, so the box and the table agree.
- Each header is judged by `R.trust('h')`, by its own author, as `list-concepts` judges it.
- It matches when its singular or its plural, read by `K.headerOf`'s rule (names tag, else the json's `oNames`, else the node's name), equals the cleaned name, case aside.
- The json may be an `lmdb:` ref, so the comparison is done in JS after the header rows are read. `total`, the tapestryKey order and C1's cursor are applied after the filter.
- The cursor's scope adds the mode, so a node-mode cursor is refused in concept mode, and the reverse.
- **Cost.** Headers are a subset of the nodes node mode already scans with no bound (ADR 0005 Decision 1). The same headers-with-names read took 0.06 to 0.14 s for 57 headers on brain-fresh.

**Each match.**
- The node facts node mode gives: `R.nodeOf`, `kind`, `concepts`, and `inConcept: null`.
- Plus `names: { singular, plural }`.
- Plus `firmware: K.isFirmware(address)`.

**`repeat`.**
- It is `K.repeatOf(await K.ownConcepts(read), name, K.assistant())` (Decision 3), outside the point of view.
- It has the same facts as a match, read by key when it isn't on the page.
- It is null with no assistant key.

**Node mode is unchanged.**
- The same statements, the same answer keys and the same scope.
- `MATCH_SCHEMA` gains `names` and `firmware` as optional properties that only concept mode fills, so a node-mode answer carries no new key.
- `test/operations/graph/lookup-name.test.js` must pass untouched. The command line prints the same lines for node mode.

### Decision 3: one repeat rule for a concept

- `K.repeatOf(own, name, ta)` gives `standingAt(own, name, ta, CN.toSlugName(name))`.
- `create-concept` step "existing" calls it in place of its own `standingAt(..., names.oSlugs.singular)`. It is the same slug, so this is a refactor with no change in behaviour.
- `lookup-name`'s concept mode calls the same function. CH151 then shows exactly when `create-concept` would answer `already-exists`.

### Decision 4: `key-in-use` carries its holder

- `create-concept` throws `refusal(K.KEY_IN_USE.code, held.message, { holder: { tapestryKey, name, key } })`:
  - `tapestryKey` is `held.concept.key`;
  - `name` is `held.concept.names.singular || held.concept.name`;
  - `key` is `held.concept.oKey`.
- `Refusal` copies `extra.holder` when it is a plain object with a string `tapestryKey`, keeping only those three fields. The header comment lists `holder`.
- `src/operations/openapi.js` `REFUSAL_SCHEMA` documents `holder`.
- The message and the status are unchanged.
- `update-concept`'s `key-in-use` is left alone. A12.13, which renames a concept, may pass the same extra.
- **`answerOf` passes on two named fields.** A `refused` answer gains `input` (a string) and `holder` (the object above) when the body has them. It never passes `error`. The existing kinds are unchanged.

### Decision 5: the control

- `ConceptsPage.jsx` reads `role` from the outlet context and passes it to `ConceptsTable`. `TapestryConceptsTable` gets nothing.
- `ConceptsTable` draws its head as the Elements card does:
  - a `div.explorer-change-head` holding the `explorer-table-head` caption (CP1);
  - and, when `canChange('owner-and-admins', role)` holds and the form is closed, `<button className="explorer-text-control body-small">` "New concept" (CH2).
  
  This is the drawing's `.nc-head` (`NewConcept.dc.html`, states 1 and 11).
- The head stands in every body state, the empty one too.
- The form opens under the head, above the status line and the body. The body is the filter choices or the empty state. Cancel and the form's close return focus to CH2, as `ElementsTable`'s `focusBack` does.

### Decision 6: the form, `NewConceptForm.jsx`

**Shape.**
- It sits on `ChangeForm`:
  - title CH15[2] "New concept";
  - `submitLabel` CH26[3] filled with the name as typed;
  - `busyLabel` CH32[1];
  - `submitShown` as Decision 7 sets it.
- `ChangeForm` gains an optional `className`, added to `explorer-change-form`. This form passes `explorer-concept-form` (searched: no rule in `explorer.css` names it).
- Focus goes to Name when it opens.

**The rows**, in the drawing's order (states 2 and 7):
1. Name: X127[0] with CH16. Under it, CH17 with `previewOf(name).slug` in mono. Then the box.
2. Plural: CH144. Under it, CH145 with `previewOf(name).plural` in bold.
3. Description: X127[1], a three-line text area. Under it, CH146 with `previewOf(name).description`'s `{Name}`. Fill CH146 from the preview's `description`, not by title-casing on the page.

**The lines.**
- Each line under an input (CH17, CH145, CH146, and a problem line) is a `<p className="body-small explorer-field-note">`. That is the guide's "look of CH18's line" and the drawing's `.nc-line`.
- `.explorer-field-note` is margin 0, prose width, body color. The Word page's padded variant is scoped to `.explorer-fields`, which this card is not.
- Story 4's slug line (`caption explorer-field-hint`, muted) is not this look.
- The lines follow the Name as it is typed. They stay whatever Plural and Description hold.

**Why not `FieldInput`.** These three rows are drawn in the form with the shared classes (`explorer-change-row`, `explorer-field-label`, `explorer-change-control`, `explorer-input`, `explorer-textarea`), not through `FieldInput`.
- `FieldInput`'s problem lines are CH45's ("Needs a change: {what the JSON Schema requires}").
- Its `note` gives way when a problem stands.
- The drawing's state 7 keeps both: the problem line, then the input's own line. CH154 and CH155 are whole sentences.

**What is sent** (`explorerChange.conceptInputs(values)`):
- `name` as cleaned;
- `plural` only when non-empty once trimmed;
- `description` only when non-empty once trimmed.

A blank Plural is sent as left out, because `create-concept` refuses an empty plural.

**An empty Name pressed.** CH154[0] stands under Name with no call, and focus goes to Name. This is story 4's `noName` path.

### Decision 7: the box

**The hook.**
- `useNameLookup` gains an optional fourth argument, `extra`, a query merged into its read. With no fourth argument, story 5 is unchanged.
- The form calls `useNameLookup(null, typed, onReadStatus, { of: 'concepts' })`.

**The model: `explorerChange.conceptBox(answer, { typed }, WORDS)`.** It returns null when there are no matches and no repeat. Otherwise it returns `nameBox`'s shape, so `NameTaken` draws it unchanged:
- **`taken`** when `repeat` is set.
- **`first`:**
  - CH151[1] when the repeat is firmware's, else CH151[0], with `{concept}` the repeat's own singular;
  - otherwise CH147 in the form for one match or for several. `{n}` is `total`, plus one when the repeat is not among the matches, as `nameBox` counts it.
- **`rows`:**
  - the repeat first, then the rest by name by code point, then by key;
  - every row is `control: 'open'`, `controlText` CH149 with that concept's own singular;
  - `line` is `conceptLine(match, WORDS)`.
- **`more`**, as `nameBox` counts it.
- **`newRow`** is CH150's four parts, or null when taken.

**`conceptLine(match, WORDS)`** fills the `CH39line` frame:
- `{kind}` is CH148's "Concept · {plural} (plural)" with that concept's own plural. A concept that holds no plural reads "Concept" alone (owner decision 4).
- `{who}`:
  - "the firmware" when `firmware`;
  - else "you" when `own`;
  - else the author cut to 8, mono.
- `{key}` is the tapestryKey cut to 8, mono.

**On the page.**
- `NameTaken`'s `onOpen` is `link({ concept: row.key }, { name: row.name })`, which opens that concept's Overview.
- `onAdd` is never called.
- Story 5's `chosenFor`, `submitShown` and submit guard are reused as `NewElementForm` has them:
  - the slug line and the region holding Plural, Description and the filled button stay hidden until the new row is chosen. Only Cancel stands under the box (drawing states 3 to 6);
  - a press before the current name's answer looks first;
  - when taken, nothing can send.

### Decision 8: saving, landing and the toast

**While making.** `useChange('/api/tapestry/graph/create-concept')`. Every control is disabled and the button reads CH32 (drawing state 2).

**`created` and `already-exists`.**
- The form builds `to = link({ concept: data.concept.conceptHeader, tab: 'elements' }, { name })`.
- It calls `navigate(to.to, { state: { ...to.state, focus: 'new-element' } })`, then `toast.show({ ..., at: <to's pathname> })`.

**The toast across a navigation (`ToastContext.jsx`).**
- `show(t)` stores `t.at`, which defaults to the current pathname.
- The path effect clears the toast only when `pathname !== toast.at`. Every existing caller passes no `at`, so it keeps today's behaviour.
- Without this change the toast shown with the navigation would be cleared by the path change.

**Focus on "New element" (`ElementsTable.jsx`).**
- When `location.state.focus === 'new-element'` and the reader can write, it focuses its CH1 control once per `location.key`.
- The head renders while the table reads, so the control is there at once.

**The toast's words: `explorerChange.conceptToast(data, WORDS)`.**
- **`created`:**
  - CH35 with `{name}` the concept's stored singular (the drawing's "cat");
  - "See the change" from `link({ node: data.change.id })`;
  - "Close" with CH64's accessible name;
  - no "Open {name}".
- **`already-exists`:**
  - CH152[1] when `concept.firmware`, else CH152[0];
  - then, from `differs`, keeping `plural` and `description` only: CH152[2] with `{input}` for one, CH152[3] for both, nothing for none. A `name` entry adds nothing;
  - `{concept}` is the stored singular;
  - "Close" alone, its accessible name CH153;
  - no "See the change";
  - `tick: false`, as the drawing's state 10 draws no tick (owner decision 3). `Toast.jsx` gains `tick` (default true).
- The drawing's two toasts set the sentence's flex basis differently (`1 1 200px` against `1 1 320px`). The Implementer copies those from the drawing.

**The Concepts table.** It reads again when the reader comes back, because it remounts.

### Decision 9: refused

**Before each Make.** The earlier problem lines and panel are cleared. One panel stands at a time. Everything typed stays.

**Where each refusal goes: `explorerChange.conceptRefusalPlace(answer)`.**
- `bad-name` goes to `answer.input`, `name` or `plural`.
- `bad-description` goes to `description`.
- Anything else goes to the panel.

**`bad-name`.**
- The line is `explorerChange.badNameLine(input, reason, n, WORDS)`. `reason` is `CN.nameReason(CN.cleanName(sent[input]))` and `n` is that value's length. These are the operation's own check, run on the value it refused. The mapping:

| Reason | Line |
|---|---|
| `empty` | CH154[0], under Name only |
| `no-slug` | CH154[1] |
| `too-long` | CH154[2] with `{n}` |
| `control`, `direction` or `invisible` | CH154[3] |
| null, or no `input` | CH154[4] with CH53 opening the code |

- The line is `<div class="explorer-problems"><p class="explorer-problem body-small">` with an id, before the input's own line.
- The input takes `explorer-input-invalid` and `aria-invalid`. Its `aria-describedby` names the problem line first, then its own line, then the box when one stands (drawing state 7: `nc-plural-problem nc-plural-h`).
- Focus goes to it. No panel.
- When the refused input is Plural, that region is open, since Make was pressed from it.

**`bad-description`.** CH155, in the same way, under Description.

**`key-in-use`.**
- `ChangeFailure` with `title` CH156[0] (filled with the typed name) and a sentence:
  - CH156[1] with `{holder}` (`answer.holder.name`) and `{key}` (`answer.holder.key`, mono);
  - CH156[2] when no holder came, with `{key}` from `previewOf(name).key`.
- No control. Focus goes to Name.
- `ChangeFailure` gains `sentence` (default null). Given with a `refused` answer, it takes CH54's place and the CH53 disclosure is dropped.

**`not-installed`.** The same panel with CH156[0] and CH157. No control.

**`protected-concept`.** CH47, with `{concept}` the typed name (owner decision 2).

**Unreached.** CH52 with "Try again", which sends the same inputs.

**Any other refusal.** CH43, CH54 and CH53 with the code. `no-free-address` is one of these.

### Decision 10: an empty Concepts table, for a writer

When the names read answers no concept, the body is `NothingToShow`:
- title L16's;
- body CH158 when `canChange('owner-and-admins', role)`, else L16's body.

CH2 stays in the head (drawing state 11). `TapestryConceptsTable` keeps L16 for everyone.

### Decision 11: the words

`src/lib/explorerWords.js` gains these rows, quoted from the words file:
- CH2;
- CH144 to CH158, with CH147, CH150, CH151, CH152, CH154 and CH156 as arrays in the words file's order.

CH15, CH26 and CH32 already hold the concept forms. `test/tapestry-explorer-lib.test.js`'s words check takes the new rows (Phase 3).

### Decision 12: looks

**The drawing is the reference.** The Implementer builds to `NewConcept.dc.html`'s CSS:
- `.nc-head`, `.nc-form`, `.nc-group`, `.nc-line`, `.inp`, the text area's inline style, `.nc-box`, `.nc-row`, `.nc-panel`, `.nc-nothing`;
- its `@media (max-width: 1023px)` block, which is the Explorer's narrow rule;
- its two toast blocks.

It compares the result with each state in Light, Dark and at 760 px before handing over.

**Where the shared classes already match the drawing:**

| Shared class | Drawing |
|---|---|
| `.explorer-change-head` | `.nc-head` |
| `.explorer-change-form` (margin, padding, edge, radius) | `.nc-form` |
| `.explorer-change-row` | `.nc-group` |
| `.explorer-field-note` | `.nc-line` |
| `.explorer-name-taken*` | `.nc-box` and `.nc-row` |
| `.explorer-nothing` | `.nc-nothing` |

**Where the shared form differs from this drawing.** These are found facts, quoted from both files. The owner decided, 2026-12-15 (owner decision 1): fix them once, in the shared form's own rules (`.explorer-change-form`, `.explorer-change-fields`, `.explorer-change-title` and the failure panel inside a change form), so the new-element form and the new-concept form both follow their drawings, which agree on these values. Stories 4 to 6's tests that pin the old values are updated with it, and each such change is recorded in this story's test plan. The values:

| Piece | The shared form | `NewConcept.dc.html` |
|---|---|---|
| A one-line input | `.explorer-change-form .explorer-input { width: var(--input-wide-w) }`, which is 280px | `.inp { width: 100%; max-width: 480px }`, and `max-width: none` under 1024 px |
| The text area | `.explorer-change-form .explorer-textarea { width: 100% }` | `max-width: var(--container-prose)` |
| The gap between rows | `.explorer-change-fields { gap: var(--space-3) }` | the form's children and the region at `gap: var(--space-4)` |
| The title | `h4 explorer-change-title` | `<h3 class="body">` at weight 600 |
| The failure panel | `.explorer-table-card .explorer-failure` adds `margin: 0 var(--space-4) var(--space-4)` inside the card | `.nc-panel` has no margin |

## Consequences

**What this enables.**
- Agents and the command line get `tapestry graph lookup-name --name dogs --of concepts`: the duplicate-concept check the brain tool's agents lacked.
- They also get `holder` on `key-in-use`.
- The page shows the operation's defaults before they are built in. A12.13, renaming a concept, can reuse `previewOf`, `repeatOf` and `holder`.

**What stays unchanged.**
- `lookup-name` node mode.
- `create-concept`'s answers, messages and statuses. The refactors are `repeatOf`, `defaultPlural` and `defaultDescription`.
- `dtag.slug`'s callers.
- Every toast caller.
- `answerOf`'s kinds.

**What it constrains.**
- A test that compares a whole `key-in-use` refusal body must allow `holder`.
- A test that deep-compares a `refused` `answerOf` result whose body has `input` must allow `input`.
- `conceptNames.js` must stay free of Node built-ins, since the browser loads it. Its header says so.

**Debt.**
- CH47's `{concept}` is the typed name, even when the protected concept the refusal names is another.
- `update-concept`'s `key-in-use` doesn't carry `holder` yet.
- The box lists at most 50 rows and counts the rest, as story 5's does.
- The element form's own differences from its drawing (Decision 12's table) were removed by owner decision 1: the shared change-form rules now follow both drawings, including the prose-width Description box under 1024 px (review 1, fixed in dd18a66f9).

**Firmware reinstall required?** No. No concept definition changes.

**The owner's decisions, 2026-12-15:** 1, fix the shared form once (above); 2, `protected-concept` names the typed concept; 3, no tick on the "Nothing changed" toast; 4, a concept with no plural reads "Concept" alone.

## Implementation notes

**Server**
- `src/lib/slug.js`, new: `slug(name)`, moved from `dtag.js` unchanged. The house header says it is pure, with zero requires.
- `src/lib/dtag.js`: `const { slug } = require('./slug')`. It still exports `slug`.
- `src/lib/conceptNames.js`:
  - require `./slug`;
  - add `defaultPlural`, `defaultDescription`, `previewOf` and `nameReason`, and export them;
  - rebuild `textProblem` and `nameProblem` on the shared check, with the same words;
  - update the header ("Pure: it requires only src/lib/slug.js; the Explorer loads it in the browser").
- `src/operations/catalog/graph/_concepts.js`:
  - `cleanInputs` uses `CN.defaultPlural`;
  - `conceptNodes` uses `CN.defaultDescription(names)`;
  - add and export `repeatOf(own, name, ta)`.
- `src/operations/catalog/graph/create-concept.js`:
  - `existing = K.repeatOf(own, given.name, ta)`;
  - the `key-in-use` throw passes `{ holder }`;
  - its `description` text gains one sentence on `holder`.
- `src/operations/refusal.js`: copy `holder`, and update the header.
- `src/operations/openapi.js`: `REFUSAL_SCHEMA.holder`.
- `src/operations/catalog/graph/lookup-name.js`:
  - the `of` input;
  - the concept-mode branch in `run` (Decision 2);
  - `names` and `firmware` as optional properties of `MATCH_SCHEMA`;
  - its description and header name story 15 and this ADR.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: `lookup-name`'s row gains `of`. The counts don't change.
- `clients/cli/skill/SKILL.md`, "Before you make a concept": one sentence to run `graph lookup-name --name <word> --of concepts` first.

**Shared rules** (`src/lib/explorerChange.js`, still with zero requires):
- `conceptInputs`, `conceptBox`, `conceptLine`, `conceptToast`, `conceptRefusalPlace` and `badNameLine`;
- `answerOf` passes `input` and `holder` on `refused`;
- the header lists them under "Story tapestry-explorer-change #15".

**Page** (`ui/src/pages/explorer/`):
- `NewConceptForm.jsx`, new.
- `ConceptsTable.jsx`: `role`, the head row, the form, `focusBack`, CH158.
- `ConceptsPage.jsx`: pass `role`.
- `ChangeForm.jsx`: `className`.
- `ChangeFailure.jsx`: `sentence`.
- `useNameLookup.js`: `extra`.
- `ToastContext.jsx`: `at`.
- `Toast.jsx`: `tick`.
- `ElementsTable.jsx`: focus from `location.state`.
- `explorer.css`: no `.explorer-concept-form` block; the shared change-form rules serve both forms (Decision 12, as changed by owner decision 1 and review 1).
- `ui/vite.config.js`: the alias and the includes.

**Tests** belong to Phase 3. The Tester will want:
- `conceptNames`: `previewOf` agrees with what `create-concept` makes for a table of names (C++, Dog House, iPhone, Ångström unit, dogs). `nameReason` agrees with `nameProblem` on CN3's cases. `slug.js` agrees with `dtag.slug`.
- `lookup-name` concept mode:
  - plural and singular matches, case aside;
  - a word that is not a concept is not listed;
  - `firmware`;
  - `repeat` equals `create-concept`'s `already-exists`, including a renamed concept found by its made name;
  - `concept` refused with `of=concepts`;
  - node-mode answers unchanged;
  - the cursor scoped by mode.
- `create-concept`: `holder` on `key-in-use`. The `repeatOf` refactor gives the same answers.
- Lib tests: `conceptBox`, `conceptLine`, `conceptToast`, `badNameLine`, `conceptInputs`, `answerOf`'s `input` and `holder`.
- The words check.
- A page suite: the drawing's eleven states, focus, the toast surviving the navigation, CH158 against L16, and no control inside a tapestry.
- `loops-sweep` and catalog guards as they apply.

**Branch.** Only `staging`, through `A12.6-make-a-concept`. No other long-lived branch serves the Explorer.

## Out of scope

- Renaming or deleting a concept (A12.13). `update-concept`'s `holder`.
- `create-concept`'s `similar` near matches: shares-word, another author's slug, and plural swaps beyond the box's own match.
- Making a concept inside a tapestry, or under any concept but **word**.
- Predicting `key-in-use` in the box.
