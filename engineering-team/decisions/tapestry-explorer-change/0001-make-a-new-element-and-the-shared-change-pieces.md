# ADR 0001: Make a new element, and the pieces every change shares

**Status:** Accepted
**Date:** 2026-12-14
**Story:** `engineering-team/stories/tapestry-explorer-change/1-make-a-new-element.md`

## Context

The Explorer has only read until now. Story 1 makes the first change from its pages: a new element of a concept, through the operation `create-element`. It also builds the pieces the later change tasks reuse (Loom A12.6 to A12.14): the change control, the form in place, its chooser, sending a change, the toast, the panel for fields that need a change, and the refusal panel. Those pieces must not be tied to elements.

**What the story asks, in short.**
1. A "New element" control (CH1) for the owner and the admins only.
2. A form in place (CH15 to CH31), with one input per field.
3. A made state and a toast (CH32 to CH37, CH64).
4. A panel for fields that need a change, one line per problem, worded by rule (CH43 to CH45, CH53).
5. A server change, so `create-element` and `update-node` report each problem's JSON Schema keyword and values (design decision 9).
6. The other refusals (CH47, CH52, CH54).
7. The guide's looks, in Light and Dark and at 760 px.

**What is there today** (staging 2b2b1d3cd, this branch on 13b6a2d7f):

- **Who reaches the Explorer.** `ExplorerPage.jsx` runs the role check (`/api/auth/user-classification`, through `src/lib/explorerGate.js`). It renders the pages only when the gate is `owner` or `admin`. Every operation's route checks the caller again (`src/operations/http.js`, `callerOf` and `gate`). `create-element` is `owner-and-admins`. So today every reader who sees a concept's page may make an element. The gate's state still names the role, and a later change through an `owner-only` operation needs it.
- **How pages read.** They read through `ui/src/pages/explorer/readAll.js`: GET `/api/tapestry/graph/<op>`, with `onReadStatus` sending a 401 or a 403 to the gate. No Explorer page writes yet. A write is a POST with a JSON body and the session cookie. `http.js` refuses any other content type (415). There is no CSRF token to send.
- **The Elements tab.** `ui/src/pages/explorer/ElementsTable.jsx` reads `list-elements` through `useReadAll`, which offers `retry()`. Its card head is the `<p className="explorer-table-head">` line (CP3 or X110). An empty concept shows X107 and X108.
- **What `create-element` answers** (`src/operations/catalog/graph/create-element.js`):
  - On success: `{ outcome: 'created' | 'already-exists', element: { tapestryKey, name, slug, … }, concepts, differs, change }`. `change.id` is the change entry's tapestryKey, and it is null on `already-exists`.
  - It makes the slug from the name: `_elements.js`'s `cleanName` trims the name and folds runs of white space, then `src/lib/dtag.js`'s `slug` makes the slug.
  - It leaves a field out when no value is given. It takes no `tolerate`.
- **How fields are refused.** Step 8 of `create-element` runs `_schemas.js`'s `checkElements` (the rule `element-fits-schema`), then `checkRule(…, 'enumerated-value-allowed')`. Both end in `throwFindings`, which throws `refusal(code, message, { rule, input })`.
  - The finding's problems (`problemOf`: `{ path, message }`) never reach the answer. Only the joined message does.
  - `problemOf` already records each problem's ajv keyword and field in the private `ABOUT` WeakMap, but only `inputOf` reads it.
  - `Refusal` (`src/operations/refusal.js`) copies only the extra fields it names: `rule`, `input`, `candidates`, `more`, `concepts`, `step`.
  - `update-node` makes the same two calls with `every: true` (`update-node.js:400–401`).
  - `check-node` reports a finding as `{ keyword, path, schemaPath, params, words, holds? }` (`_check.js`'s `findingOf`).
- **A concept's fields and JSON Schema.** `describe-concept` gives both in one answer:
  - `schema.document`;
  - `properties[]`, each `{ property, name, path, type, required, description, enumerates: { superset, concept } | null }`.
- **The command line.** `src/operations/cli.js` prints the route's JSON body. A new key in a refusal adds a line, and changes none of the lines already there.

**Concepts touched** (handles take the instance's assistant key, resolved at runtime, never written in code):
- `39998:<SBA>:concept-header`, the concept made in;
- `39998:<SBA>:superset`, where the element goes;
- `39998:<SBA>:json-schema`, which fields are required and what each holds;
- `39998:<SBA>:property`, the form's fields;
- `39998:<SBA>:word`, which the element is.

No concept's definition changes. The local stack was not probed for this ADR, so the handles above are re-verified at Test Design.

## Options considered

### Option A: pure rules in one shared module, thin React parts around them, and problems carried on the refusal

- **The shared module.** A new pure CommonJS module, `src/lib/explorerChange.js`, aliased `@tapestry/explorerChange`. It holds every rule that can be tested without a browser:
  - who sees a change control;
  - each field's input, from a concept's properties and JSON Schema;
  - the slug the name gives;
  - turning the inputs' text into the `fields` object;
  - what an operation's answer means;
  - each problem's "Needs a change" line, by the guide's rule.
- **The React parts.** New parts under `ui/src/pages/explorer/` render those rules. `ChangeForm`, `FieldInput`, `Chooser`, `ChangeFailure` and `useChange` know nothing about elements. Only `NewElementForm` does.
- **The toast.** A provider at the Explorer page keeps one toast for the whole visit.
- **On the server.** `throwFindings` attaches every problem to the refusal as `problems`. Each problem carries its keyword and values next to the path and message it already had. `Refusal` lets `problems` through.

This option follows the read side's split: `explorer*.js` rules tested in Node, with JSX on top (ADR tapestry-explorer-read/0001 Decision 8, and every story since). The later tasks reuse every piece except `NewElementForm`. Its cost is more files than Option B.

### Option B: one form component written for elements, the rules inside it

- **What it is.** One `NewElementForm.jsx` with the fields, the answer and the wording all inside it. The server change is the same.
- **For it.** Fewer files, and the quickest to write.
- **Against it.**
  - The rules can only be tested through a browser.
  - The concept, property, relationship and set forms (A12.6, A12.9, A12.10, A12.11) would each copy or untangle it, which the story forbids.
  - It breaks the read side's split.

### Option C: the problems' keywords on a second read, `check-node`, after a refusal

- **What it is.** Leave the operations alone. After an `invalid-fields`, the Explorer works out the would-be JSON and judges it again for the keywords.
- **For it.** No server change.
- **Against it.**
  - Two reads, and the second judges JSON the page built itself, which may not be the JSON the operation built (the word block, the other concepts' sections).
  - `check-node` judges a node, and a new element has no node yet.
  - It goes against design decision 9 and the story's acceptance criterion 6.

## Decision

We chose **Option A**. It is the only option that keeps the shared pieces general and each rule testable in Node, as the read side's stories are. Carrying the problems on the refusal is the one change that gives the page the operation's own findings.

### Decision 1: who sees a change control

- `explorerChange.canChange(access, role)` returns true:
  - for `owner-and-admins` when `role` is `owner` or `admin`;
  - for `owner-only` when `role` is `owner`.
  
  Anything else is false, and no control renders: no disabled one either.
- `ExplorerPage.jsx` adds `role: gate.state` to its outlet context (it is `owner` or `admin` whenever the pages render).
- `ConceptPage.jsx` passes `role` on in its own outlet context.
- An admin sees the control on a protected concept too (design decision 3). The operation holds that change and answers `protected-concept`, and the page shows CH47 (Decision 8).

### Decision 2: where the control sits, and the empty concept

- **The card head.** The Elements card's head becomes a flex row: the CP3 or X110 line at the left, and the text control "New element" (CH1) at the right end. The control uses `explorer-text-control body-small`, the look `ExplorerPage.jsx`'s list toggle already uses, at 44 px. While the form is open, the control is hidden. Focus goes back to it on Cancel and after a save.
- **The empty concept.** The form opens above the table, or above the empty state when the concept has no elements. On a concept with no elements, the line under X107 changes from X108 ("elements are added on the Dashboard") to CH63, which points at "New element". This is the guide's "Strings that change" row for X108, and it is on this very card. The story's acceptance criteria don't name it; the owner approved it at the design gate (2026-12-14).

### Decision 3: what the form shows for a concept's fields

- **The read.** The form reads `describe-concept` once when it opens (`concept`, `pov=everyone`), through `useReadOne`. While the read is out, the form shows its title and a skeleton. If the read fails, the form shows the failure panel with "Try again" (X43, the read side's wording). A 401 or a 403 goes to the gate, as every read does.
- **`explorerChange.formFields(properties, schemaDocument, sectionKey)`** gives one entry per input: `{ field, label, input, required, description, examples, enumerates }`. The rules:
  1. **Which fields.** Only top-level fields (`path.length === 1`) get an input. `name` and `slug` don't: the Name input and the operation fill them. A field whose type is `object` or `array` and which isn't enumerated gets no input in this story. If such a field is required and left empty, the operation refuses it, and its problem line stands in the panel (Decision 7).
  2. **Which input.** The type decides it, per the guide's table:
     - `string` gives a text input, or a text area when the field is `description`;
     - `string` with format `date` gives a text input with CH28 under it;
     - `number` or `integer` gives a text input with `inputMode="decimal"` or `"numeric"`;
     - `boolean` gives Yes and No radio buttons;
     - a property with `enumerates.concept` gives a chooser (Decision 4).
     
     Any other type, or none, gets a text input.
  3. **Required.** A field is required when the JSON Schema's section for the concept lists it in `required`.
  4. **No usable JSON Schema.** When `schema.document` is null or can't be read, the form shows the properties alone, with none marked required (the story's open question, answered as the guide reads it).
  5. **Hints.** `description` and the first of `examples` come from the field's own JSON Schema entry, for the problem lines (Decision 7).
- **Field order.** Required fields come first, then the rest, each group in the properties' path order.

### Decision 4: the chooser

- **What it is.** `Chooser.jsx` is a floating card under its secondary button, 400 px wide or narrower. It opens through `src/lib/explorerFloating.js`'s single-open coordinator, as the Explorer's other floating cards do.
- **What it lists.** It reads `list-elements` for `enumerates.concept` (`pov=everyone`, every page), with a filter box (CH30), one row per element showing its name and an 8-character key, and the caption CH31.
- **Using it.**
  - Esc closes it and returns focus to its button. Choosing a row closes it too.
  - The value sent is `tapestry:<tapestryKey>`, the form the operation's guard reads. The reader never sees it (guide, "The chooser").
- **What stays out.**
  - An enumerated field whose source is a set (`enumerates.concept` null) gets a text input.
  - Firmware's own form of an enumerated field, a link into the JSON Schema node (`_enumerations.js`'s `schemaFieldsOf`), also gets a text input.
  - In both cases the operation's `value-not-allowed` still words the problem.
  - The link-by-key chooser over the whole graph is out of the story.

### Decision 5: the name, the slug and the fields sent

- **`explorerChange.slugOf(name)`.** It folds white space as `cleanName` does, then applies the same steps as `src/lib/dtag.js`'s `slug`. CH17 shows its result, in mono, while the reader types. The Tester holds the two to each other with one test that requires both.
- **`explorerChange.fieldsOf(entries, values)`** builds `fields`:
  - an empty input is left out;
  - a number input's text becomes a number when it is a finite number in full, and is otherwise sent as text, so the operation's `type` problem words it;
  - Yes and No become `true` and `false`, and no answer is left out;
  - a chooser sends its value.
  
  Nothing is made up for a field left empty.
- **The filled button.** It reads "Make {name}" (CH26) with the name as typed. Until there is a name, it reads with the name empty. Pressing it with no name puts the `required` line under Name by the same rule (Decision 7), without a call.

### Decision 6: sending a change, and what its answer means

- **`useChange(path)`.** It posts `JSON.stringify(inputs)` with `Content-Type: application/json` and gives `{ state, send, answer }`. While a call is out, `state` is `sending`. One call runs at a time.
- **`explorerChange.answerOf(status, body, networkError)`** sorts the answer into one of these:

| What came back | What it means | What the page shows |
|---|---|---|
| status 200 and `success` | `{ kind: 'done', data }` | the made state or the toast |
| 401 or 403 with code `sign-in-required` or `not-allowed` | `{ kind: 'gate', status }` | the page passes it to `onReadStatus`. The form is lost, as a read's 401 loses the page |
| `invalid-fields` or `value-not-allowed` | `{ kind: 'fields', code, problems }` | the fields panel (Decision 7) |
| `protected-concept` | `{ kind: 'held' }` | CH47 |
| no answer, a 5xx, or anything `explorerFailure.classifyFailure` calls `graph-unreachable` or `timeout` | `{ kind: 'unreached' }` | CH52 and X33 |
| any other refusal | `{ kind: 'refused', code }` | CH43, CH54 and CH53 with the code alone |

- **What no page shows.** The operation's `error` text is never put on a page.
- **"Try again".** It stands only for `unreached`. The fields, held and refused answers offer none.
- **While making.** The button reads "Making {name}…" (CH32), and every control of the form is `disabled`.
- **Made.** On `done`, the form closes, the Elements read runs again (`read.retry()`), focus goes back to CH1, and the toast shows (Decision 9).

### Decision 7: fields that need a change

- **Decision 9's server change: each problem carries its keyword** (`src/operations/catalog/graph/_schemas.js`, `src/operations/refusal.js`).
  - `problemOf` keeps `{ keyword, field, schemaPath, params }` in `ABOUT`.
  - `problemsOf(schema, json)` adds `holds` for `const`, `enum` and `contains`, read at the instance path as `_check.js` reads it.
  - `throwFindings` adds `problems` to the refusal. It is a list of every problem of every finding it names. Each is `{ concept, path, message, field, keyword, schemaPath, params, holds? }`, where `path` and `message` are exactly today's problem.
  - For a `value-not-allowed` finding, `throwFindings` adds one problem per finding: `{ concept, path: key, field: key, message, keyword: null, schemaPath: null, params: { values, reasons } }`. The refusal's `rule` says which rule it is.
  - `Refusal` copies `extra.problems` when it is a list.
  - `src/operations/openapi.js`'s `REFUSAL_SCHEMA` documents `problems`.
  - `X.PROBLEM` and every success answer stay as they are. The `error` text and the exit code don't change, so the command line reads what it read before, plus the one new key.
- **`explorerChange.problemLine(problem, { concept, entry, sectionKey })`** gives CH45's sentence as parts, following the guide's table:
  - `required`: "the JSON Schema of the concept **{concept}** requires {field}.";
  - `type`: in CH24's type words;
  - `enum` and `const`: the values;
  - `format`, with the fixed table date 2021-04-02, date-time 2021-04-02T09:30:00Z, email name@example.com, uri https://example.com;
  - `pattern`, `minLength`, `maxLength`, `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `minItems` and `maxItems`, each with its limit;
  - a `value-not-allowed` problem on a field with `enumerates.concept`: "{value} is not one of the elements of {source}. Choose an element of {source}.";
  - the field's own first `examples`, else its `description`, added as "For example: {first example}." when there is one;
  - any other keyword: the guide's fallback line, with CH53 opening the keyword and the path.
- **Where the strings live.** The sentences of the guide's table go into `explorerWords.js` as rows of their own (`CH45rules`), quoted from the guide, as X119one was. The words file has no rows for them.
- **Which input a problem belongs to.**
  - A problem's `field` is the section's key, a dot, then the field (`dog.breed`). A field at `<sectionKey>.name` or `.slug` belongs to the Name input.
  - A problem whose field has no input (an object field, the word block) is listed by its line inside the panel, under CH44.
- **The panel.**
  - `ChangeFailure.jsx` stands at the top of the form, with the role `alert`: CH43, then CH44 in its form for a new element, with {n} as the number of problems.
  - Each input with a problem takes `aria-invalid="true"`, the `explorer-input-invalid` class (a 2 px body-color edge) and `aria-describedby`, which names its line's id.
  - Focus goes to the first input with a problem, in form order.
  - No "Save anyway" on a new element.
- **The singular.** CH44 has no form for one field ("1 fields do not fit"). Like X119one, `explorerWords.js` adds `CH44one` with the singular, approved by the owner at the design gate (2026-12-14).

### Decision 8: the other refusals

`ChangeFailure.jsx` takes the answer from Decision 6.
- **`held`:** CH43, then CH47 with the concept's name.
- **`unreached`:** CH43, then CH52, with "Try again" (X33), which sends the same inputs again.
- **`refused`:** CH43, then CH54, with the disclosure CH53. When open, it shows only `code`, in mono.

No refusal shows the operation's message, a design number or a command name. The panel's role is `alert`.

### Decision 9: the toast

- **Its context.** `ToastContext.jsx` provides `{ show(toast), clear() }` around the Explorer's outlet, in `ExplorerPage.jsx`. It renders at most one `Toast.jsx`, after the frame's main region.
- **When it goes.** `clear()` runs when the location's path changes, which is leaving the page, and when `useChange.send` starts, which is the next change. The toast never times out.
- **What it says, for a made element:**
  - the made state: "**Saved.** {name} was made." (CH35), with "Open {name}" (CH36) linking to the element seen from the concept, "See the change" (CH34) linking to `change.id`'s node page, and "Close" (CH64), whose accessible name is CH64's long form;
  - `already-exists`: CH37, with "Open {name}" for the element the operation answered.
  
  Each link is built with `useTrailLinks().link`, as the table's rows are.
- **Its look.**
  - `role="status"`. The live region is the toast's own wrapper, which stays in the page when empty, so a screen reader announces the text when it arrives.
  - The ground `hsl(var(--foreground))` and the text the page ground.
  - `--radius-lg` and `--shadow-lg`.
  - At most 560 px wide, `--space-6` from the foot of the window, centered, fixed.
  - The links are `#a78bfa` on Light and `#7237ff` on Dark, as the guide sets them.
  - A hand-drawn 16 px tick (inline SVG), and no motion.
  
  The CSS goes into `explorer.css` under a `.explorer-toast` block, tokens only apart from the two link colors the guide names.

### Decision 10: the words

- **What goes in.** Every CH string story 1 shows goes into `src/lib/explorerWords.js`, quoted exactly from the words file: CH1, CH15 to CH17, CH26 to CH28, CH30 to CH32, CH34 to CH37, CH43 to CH45, CH47, CH52 to CH54, CH63 and CH64. The extra rows are CH44one and CH45rules (Decision 7).
- **The test.** `test/tapestry-explorer-lib.test.js` already holds `WORDS` to the words file. It gains the CH rows.

### Decision 11: looks and reach

- **Where the rules go.** The new CSS sits in `explorer.css` with the Explorer's tokens. It covers inputs that are 44 px, 1 px `--text-muted` edges, `--radius-md`, the form box with a hairline and `--radius-lg`, the invalid edge, the chooser and the toast.
- **Narrow windows.** Under 1024 px the rows stack. At 760 px the form fits the card width and nothing scrolls sideways.
- **Kept rules.** Focus outlines keep the Explorer's 2 px rule, and nothing moves. The failure panel is the only red, through the existing `FailurePanel` look.

## Consequences

- **What this enables.** The later change tasks reuse the shared pieces:
  - `canChange`, `ChangeForm`, `FieldInput`, `Chooser`, `useChange`, `answerOf`, `problemLine`, `ChangeFailure` and the toast;
  - A12.8, which edits a word's fields, reuses the field inputs and the problem lines, and adds "Save anyway";
  - A12.6, A12.9, A12.10 and A12.11 reuse the form, the answer and the toast.
- **Every client gets the problems.** An agent or the command line can now read which keyword failed, as `check-node` gives it.
- **What it constrains.** A refusal now carries `problems` on `invalid-fields` and `value-not-allowed` from every element write. That means `create-element`, `update-node`, and the other writes that call `checkElements` or `checkRule` (`add-to-concept`, `create-set`). A test that compares a whole refusal body has to allow the new key.
- **Debt this leaves.**
  - Object and array fields get no input yet.
  - A set-sourced or firmware-form enumerated field gets a text input.
  - A lost session on a write loses the form, as a read's does.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Server**
- `src/operations/refusal.js`: `Refusal` copies `extra.problems` when it is a list. Update the header's list of extra fields.
- `src/operations/catalog/graph/_schemas.js`:
  - `problemOf` stores `{ keyword, field, schemaPath, params }` in `ABOUT`;
  - `problemsOf` sets `holds` in `ABOUT` for `const`, `enum` and `contains`, reading the value at `err.instancePath` from `json`;
  - a new `problemDetail(problem, concept)` returns `{ concept, path, message, field, keyword, schemaPath, params, holds? }`;
  - `throwFindings` passes `problems` into `refusal(…)`, built per finding: an `element-fits-schema` finding through `problemDetail`, and a `value-not-allowed` finding as Decision 7 says.
- `src/operations/openapi.js`: `REFUSAL_SCHEMA` gains `problems`.

**Shared rules**
- `src/lib/explorerChange.js` holds the pure CommonJS module with no requires: `canChange`, `formFields`, `slugOf`, `fieldsOf`, `answerOf`, `problemLine`, `problemTargets` (each problem to its input, or to the panel), and the `FORMAT_EXAMPLES` table. Its header follows the house form (ADR references, "Pure CJS, zero requires").
- `ui/vite.config.js` adds the alias `@tapestry/explorerChange`, beside the others.
- `src/lib/explorerWords.js` adds the CH rows, CH44one and CH45rules (Decision 10).

**Page parts**, all new under `ui/src/pages/explorer/` unless marked:
- `useChange.js`;
- `ChangeForm.jsx`: the box, the title, the inputs, the buttons, Enter and Cancel, focus in and back. It knows nothing about elements;
- `FieldInput.jsx`;
- `Chooser.jsx`;
- `ChangeFailure.jsx`;
- `ToastContext.jsx` and `Toast.jsx`;
- `NewElementForm.jsx`: the Name input, CH17, `describe-concept`, `create-element`, and the toast's words for a made element;
- `ElementsTable.jsx`, changed: the head row with CH1, the form above the body, CH63 in place of X108, and `read.retry()` after a made element;
- `ExplorerPage.jsx`, changed: `role` in the outlet context, and the toast provider;
- `ConceptPage.jsx`, changed: `role` passed on;
- `explorer.css`, changed: the `.explorer-change-*`, `.explorer-input*`, `.explorer-chooser*` and `.explorer-toast*` blocks.

**Tests** belong to Phase 3. The Tester will want:
- a lib suite for `explorerChange.js`, run through `test/test.js`;
- the words-file check widened to the CH rows;
- a check of the `create-element` and `update-node` refusals' `problems`, following the existing graph-operation tests' setup;
- a page check of the form and the toast, following `tapestry-explorer-*.test.js`'s pattern for pages.

**Branch.** Only `staging`, through this branch, which sits on the design branch (PR #465). No other long-lived branch serves the Explorer.

## Out of scope

- The box when a name is taken (story 2), and the offer to make a required description optional (story 3).
- Making an element in a set (`create-element`'s `set` input).
- Editing a word, "Save anyway", and every other change control (A12.6 to A12.14).
- The link-by-key chooser over the whole graph. Inputs for object and array fields.
- Signing or publishing the element.
- X7 and X97, the other two "only reads" strings. They sit on the terms panel and on Advanced, not on this card.
