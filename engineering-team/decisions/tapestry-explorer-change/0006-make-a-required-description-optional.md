# ADR 0006: Make a required description optional

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.md`

## Context

Story 4 built the form of a new element and the pieces every change shares (ADR 0004). This story adds, under the Description input of that form, an offer to take `description` out of the concept's required fields. The offer calls `update-property` with `required: false` on the concept's description property. It changes the concept, never the element.

**What the story asks, in short.**
1. Under a required Description input: CH18, then the text control CH19, in the line the input names by `aria-describedby`. Nothing for a concept that does not require a description.
2. No control where `update-property` would refuse every time: CH70 (naming the author) for a concept this instance did not make, CH71 for a firmware concept.
3. Pressed, it asks nothing (design decision 10). The control reads CH65, keeps focus and is `aria-disabled`; "Make {name}" and "Cancel" are disabled; the inputs stay open. On `updated`: "· required" goes, the line goes, typed values stay, the problem panel recounts, focus goes to Description, the toast reads CH66 with "See the change" and "Close" (named CH67). On `unchanged`: CH68 with "Close" alone.
4. After `create-element` refused a blank description, CH45 takes CH18's place and CH19 follows it.
5. Refused: a panel titled CH69 with CH47, CH52 and "Try again", or CH54 and "Show the technical details". After a refusal by a rule the control goes. One panel at a time; the problem lines stay.
6. The looks, Light and Dark.

**What `update-property` does** (`src/operations/catalog/graph/update-property.js`, with `_properties.js`).
- **Access** `owner-and-admins`, the same as `create-element`. So every reader who sees the form may press the offer.
- **Input.** `property` is the tapestryKey of a property node. `conceptOfProperty` finds the concept whose tree holds it. A key in no tree, the primary property, or a property the catch-up takes out is refused `unknown-property`.
- **It refuses every time, before it looks at the input's values,** in `load` step 4:
  - `not-own-concept` when `header.author !== K.assistant()`. The owner's own key counts as another author here (design decision 12). A header with no author is refused too;
  - `firmware-concept` when `K.isFirmware(header.uuid)`. Checked after the author.
- **It refuses because of how the concept is stored**, which only a write can tell for sure: `unreadable-schema`, `not-wrapped`, `no-schema`, `no-primary-property`, `tangled-tree`, `not-own-node`, `schema-too-large`, `no-free-address`, `not-installed`.
- **Protected concepts** (`src/operations/protected.js`). The write path holds an admin's write that touches a protected concept, or the `protected` or `ruling` concepts, with `protected-concept` (403). The owner and a local caller are never held. Design decision 3 shows the control and lets CH47 explain.
- **Answers.** `outcome` `updated` or `unchanged`, and `change`, the change entry (null when nothing changed). It brings the concept's property tree in line with its schema first (`caughtUp`), and rebuilds the JSON schema node in the same write.
- **No dry run.** Only the delete operations, `adopt`, and import and export take one.

**What the page already reads.** `NewElementForm.jsx` reads `describe-concept` (`pov=everyone`) once, through `useReadOne`. Its answer holds:
- `firmware`: `K.isFirmware(h.uuid)`, the operation's own test;
- `author`: the header's raw pubkey. Also `own`, which is true for the assistant **and** the owner (`R.ownKeys()`), so it cannot tell CH70's case from the control's;
- `properties`: one entry per property node, each with `property` (its tapestryKey), `name`, `path` and `required`;
- `schema.document` and `concept.conceptHeader` (the header's tapestryKey).

`explorerChange.formFields` builds one input per top-level entry of `properties`. `required` comes from the JSON Schema's section.

**`describe-properties`** (`owner-and-admins`, a read the Advanced tab already uses) answers `author: { as, pubkey }`. `as` is `assistant`, `owner`, `another` or `none`, compared against `R.assistantKey()` and `R.ownerKey()`, both read at runtime. `R.assistantKey()` and `K.assistant()` both come from `getOwnerAssistantPubkey()`.

**Measured on brain-fresh** (read only, this branch's server; 57 concepts, every one made by the instance's assistant):

| Concepts whose JSON Schema requires `description` | With a description property node | Without one |
|---|---|---|
| not firmware: car, channel, condition, maine coon, philosopher, philosophy, project, stoic | all 8 | none |
| firmware: json data type, primary property, properties set, property tree graph | none | all 4 |

- `describe-properties` on philosopher's header answered `as: assistant` in 0.10 s, including `docker exec`.
- philosopher's `describe-concept` reports no problems.

**The two stories in flight.** ADR 0005 ("The name is taken", Accepted, not yet built) also changes `NewElementForm.jsx` and `ChangeForm.jsx`. It adds:
- a box under Name;
- `chosenFor` and `addFor`;
- a second `useChange` for `add-to-concept`;
- a submit guard;
- the fields region as a `hidden` wrapper;
- `ChangeForm`'s `submitShown`.

Either story may be built first.

**Concepts touched** (each handle takes the instance's assistant key, resolved at runtime, never written in code; oriented through the Concept Graph on brain-fresh):
- `39998:<SBA>:concept-header`, the concept whose description becomes optional;
- `39998:<SBA>:property`, its description property, whose required flag changes;
- `39998:<SBA>:json-schema`, the concept's JSON Schema, which the operation rebuilds.

No concept's definition changes.

## Options considered

The question that sets the design is how the page tells, before the press, which of CH19, CH70 and CH71 to show.

### Option A: the facts from two existing reads; the rules pure in `explorerChange.js`

- **The reads.**
  - `firmware` and the description property's tapestryKey come from `describe-concept`, which the form already reads.
  - Who made the concept comes from `describe-properties` on `concept.conceptHeader`. It is read only when the JSON Schema requires a description and the form shows a Description input.
- **The rule.** A pure `descriptionOffer` applies `update-property`'s two step-4 tests, in the operation's order, to those facts.
- **For it.**
  - No server change.
  - Each fact comes from the function the operation itself uses: `isFirmware`, and the runtime assistant key.
  - `as` also gives CH70 its words ("The instance's owner", or the cut key) for an admin, who cannot know the owner's key.
- **Against it.**
  - One more read, about 0.1 s, for these concepts only.
  - While it reads, the line shows CH18 alone, and the control joins it when the answer comes.

### Option B: `describe-concept` answers the author's `as` too

- **The change.** `describe-concept` gains `authorAs`, computed by `describe-properties`' `authorOf` moved to `reads.js`.
- **For it.** One read, no waiting state.
- **Against it.**
  - It changes the contract of a read that agents and the command line use: the catalog row, its suite and the skill text.
  - It does this for one field the page can already get from an existing read.
  - It would also give `describe-concept` two words for authorship, `own` (by point of view) and `authorAs`, which differ on the owner's key. That is the confusion decision 12 already has to explain.

### Option C: compare `author` with the assistant key from `ConfigContext`

- **How.** `useConfig().taPubkey`, backed by `/api/assistant/pubkey`.
- **Against it.**
  - An admin's page can't tell the owner's key from another author's, so CH70's "The instance's owner" can't be chosen.
  - It also pulls an app-wide context into the Explorer, which reads only its own routes.

### Option D: always show the control, and let the refusal speak

- **Against it.** It breaks the guide's rule ("a control the operation would refuse every time does not show") and the story's second criterion.

### Option E: ask `update-property` itself, as a dry run

- **Against it.** `update-property` takes no dry run. Adding one is a write-path change for a read's job. It would also catch `protected-concept`, where design decision 3 wants the control shown.

## Decision

We chose **Option A**.
- It reads the operation's own facts through reads that already exist, and changes no operation.
- It predicts only the two refusals the design names, which hold whatever the input.
- It gives CH70 the right words for the owner and for an admin.

What we trade away is one extra read, and a moment when CH18 stands without its control. Option B is the way on if that moment is ever judged a problem.

### Decision 1: what the page reads, and when

- **Which concepts.** Only those whose form shows a Description input marked required, that is `formFields`' entry with `field === 'description'` and `required`. No other concept reads anything more.
- **The author.** `GET /api/tapestry/graph/describe-properties?node=<data.concept.conceptHeader>`, once per form, through `readAnswer`.
  - A 401 or 403 goes to `onReadStatus`, as every read's does.
  - Any other failure, or an answer still out, leaves the author unknown.
- **The description property's key.** `data.properties.find(p => p.name === 'description' && p.path.length === 1).property`.
- **Firmware.** `data.firmware`.
- **No role check.** `update-property`'s access is `create-element`'s (`owner-and-admins`). Every reader who has the form passes `canChange` for both, so the form takes no `role`. If the two accesses ever differ, the form takes `role` from the outlet context, as `ElementsTable` does.

### Decision 2: the offer's model, pure, in `src/lib/explorerChange.js`

- **`descriptionOffer({ entries, properties, firmware, author, gone })`.** It returns null when there is no Description entry or it isn't required. Otherwise it returns `{ property, show }`. `show` is decided in this order, which is `update-property`'s:
  1. `gone` (a refusal by a rule has already come): `alone`;
  2. no author known, or `author.as === 'none'`: `alone`;
  3. `author.as` is `owner` or `another`: `not-own` (CH70);
  4. `firmware`: `firmware` (CH71);
  5. no description property key: `alone`;
  6. otherwise `offer` (CH19), with `property` set.
- **`alone`** means CH18 stands alone (or CH45, after a refusal), with no control and no sentence after it.
- **`authorWords(author, WORDS)`**, CH70's `{author}`:
  - for `owner`, X201's second value with its first letter made a capital ("The instance's owner"), since it opens the sentence;
  - for `another`, the pubkey's first 8 characters and "…", cut as `explorerNonWord.cutPubkey` cuts it.
  
  It takes `WORDS` as an argument, as ADR 0005's `nameBox` does, so the module still requires nothing.
- **What is not predicted.** The refusals that only a write can tell (`unreadable-schema`, `not-wrapped`, `tangled-tree`, `not-own-node` and the rest) are not predicted from `describe-concept`'s `problems`. They come back after the press as CH54 with their code. Predicting them would copy the operation's rules into the page (ADR 0005, Decision 6, the same call).
- **One small mismatch.** `describe-properties` compares keys in lower case, and `update-property` compares them exactly. A header whose pubkey is stored in capitals would show the control and then be refused (CH54). Event pubkeys are lower-case hex, so this is noted, not handled.

### Decision 3: a JSON Schema that requires `description` with no description property node (the story's open question)

- **The case exists.** On brain-fresh, four firmware concepts have it.
- **What the form does.** It builds its inputs from the property nodes (ADR 0004, Decision 3), so such a concept shows **no Description input at all**. A blank description is then refused, and its problem line stands in the panel, as story 4 places any problem with no input.
- **No offer.** There is no input for CH18 to stand under, and no tapestryKey for `update-property` to take. `descriptionOffer` returns null, because there is no entry. The Explorer does not work round this:
  - it does not call `set-schema`;
  - it does not use another property write to catch the tree up first.
  
  Either would be a second way to change the schema, outside the story.
- **CH71 on brain-fresh.** For the same reason, CH71 shows only for a firmware concept that does have a description property node. brain-fresh has none, so CH71 needs a fixture for its test.
- **Left as it is.** A field the JSON Schema requires with no property node has no input in the form. Such a concept's tree is behind its JSON Schema, which is a problem with that concept, not with this story. The owner ruled, 2026-12-15: it has no bearing on this build, and nothing is built or recorded for it here.

### Decision 4: sending the offer

- **The hook.** A new hook, `ui/src/pages/explorer/useDescriptionOffer.js`, holds everything the offer does, so `NewElementForm` only wires it. This keeps this story's lines apart from ADR 0005's. It has:
  - its own `useChange('/api/tapestry/graph/update-property')`;
  - the author read (Decision 1);
  - `going`, `gone` and `failure`;
  - the re-read (Decision 5).
- **The press.** It sends `{ property, required: false }`, nothing else, and asks nothing first. `useChange` clears any toast as the send starts.
- **While it goes** (`going`), which lasts from the press until the form is redrawn (Decision 5) or the failure panel shows:
  - the control reads CH65 in `--text-muted`, carries `aria-disabled="true"` (never `disabled`, so focus stays on it), and ignores presses;
  - `ChangeForm` gets `locked`: the filled button and "Cancel" are `disabled`, and the button keeps its label (it is not making anything);
  - ADR 0005's "Add this {name} to {concept}" controls are disabled too, for the same reason as the filled button: `add-to-concept` checks the fields against a JSON Schema that is changing;
  - the inputs stay open to typing;
  - there is no spinner.
- **While an element is sent** (`create-element`, or ADR 0005's `add-to-concept`), the offer control is `disabled`, with the form's other controls (ADR 0004, Decision 6).
- **Answers** are read by `answerOf`, unchanged:
  - `done`: Decision 5;
  - `gate`: `onReadStatus`;
  - `held`, `refused` and `unreached`: Decision 6.

### Decision 5: made optional (`updated` or `unchanged`)

- **The re-read.** The hook reads `describe-concept` again through `readAnswer`, with the form's query, and holds the answer as `fresh`. The form uses `fresh || describe.value`, so nothing falls back to the skeleton and no input is unmounted.
  - If the re-read fails (not 401 or 403), `fresh` is the old answer with `description` taken out of the section's `required`: the pure `notRequired(data, sectionKey, 'description')`. The page then agrees with what the operation answered.
  - `unchanged` re-reads all the same, as the guide asks.
- **The field order stays put.** `formFields` puts required fields first, so without this the Description input would jump below the other required fields as it stops being required.
  - The pure `keepOrder(previousEntries, entries)` orders the new entries by the order the form opened with. A field not seen before goes last.
  - The guide does not speak to this. Approved by the owner, 2026-12-15.
- **The problems recount.** The pure `withoutRequired(problems, sectionKey, 'description')` drops every problem with `keyword === 'required'`, `params.missingProperty === 'description'` and `field` equal to the section key, a dot, and `description`.
  - The form applies it to the answer it holds, whether that came from `create-element` or from ADR 0005's add.
  - When no problem is left, the answer is cleared and the panel goes. Otherwise CH44 (or ADR 0005's CH73) counts again from the same `problemTargets`.
  - The other lines stay as reported.
- **Focus.** It moves to the Description input after the redraw. The hook raises a `settled` counter, and an effect in `NewElementForm` keyed on it focuses `refs.current.description`.
  - Story 4's effect that focuses the first problem must no longer key on `answer`. It keys on a `sent` counter that only a Make (and ADR 0005's Add) raises. Otherwise filtering the answer here would pull focus to another input.
- **The toast** shows once the form is redrawn.
  - `updated`: CH66 with `{concept}`, "See the change" linking to `change.id` as story 4's toast does, and "Close" with the accessible name CH67.
  - `unchanged`: CH68, with `change: null`, so "Close" stands alone.
  - When the reader then makes the element, `useChange` clears the toast and CH35 replaces it.

### Decision 6: refused

- **The panel.** `ChangeFailure`, with its new `title` prop set to CH69 (bold marks as `boldWords` reads them):
  - `held` gives CH47;
  - `unreached` gives CH52 with "Try again", which sends the offer again;
  - `refused` gives CH54 with "Show the technical details", which opens the code alone.
- **One panel to a form.** The hook holds `failure`. `NewElementForm` shows the offer's panel when `failure` is set, and otherwise the panel of its own `answer`. The problem lines under the inputs keep coming from `answer`, so they stay. Pressing "Make" (or ADR 0005's Add) clears `failure`.
- **After `held` or `refused`, `gone` is set**, so `descriptionOffer` answers `alone` for the rest of the form's life. After `unreached` the control stays.
- **Focus** moves to the Description input, as on success. The panel's role is `alert`.

### Decision 7: the shared pieces, each extended by one prop with a default, so story 4's screens don't change

- **`FieldInput.jsx`** gains `note` and `tail`:
  - with problem lines, `ProblemLines` renders them and puts `tail` at the end of its last line;
  - with none, `note` renders as one `<p className="body-small explorer-field-note">` with `tail` after it, under the same `linesId`;
  - `aria-describedby` names `linesId` whenever lines or a note stand, and `aria-invalid` stays with the lines alone;
  - `NewElementForm` passes `note` (CH18) and `tail` (the control, or CH70 or CH71 as a sentence) to the Description entry only.
- **`ChangeFailure.jsx`.** `ProblemLines` gains `tail`, and `ChangeFailure` gains `title` (default CH43).
- **`ChangeForm.jsx`** gains `locked` (default false). It disables the filled button and "Cancel" without `busyLabel`. It sits beside ADR 0005's `submitShown`, and neither reads the other.
- **`Toast.jsx`** fills its template with `{ name, ...values }` and takes `closeLabel`, which defaults to CH64's long form with `{name}`. ADR 0005's CH72 needs `{concept}` in a toast too, so whichever story is built first adds `values`, and the other uses it.

### Decision 8: the words

- **What goes into `src/lib/explorerWords.js`.** CH18, CH19 and CH65 to CH71, as the words file holds them. CH20 is retired and does not go in.
- **CH67 wins over the drawing.** The words file's CH67 is "Close the notice about the JSON Schema of {concept}". The drawing's `aria-label` reads "Close the notice that the description became optional for dog". The words file is the one the story binds.

### Decision 9: looks

These go in `explorer.css`, tokens only.
- **`.explorer-field-note`**: `body-small`, in the body color, not red.
- **The control** is `explorer-text-control`: 44 px, `--text-link`, and the 2 px accent focus outline 2 px off. In its going state, `[aria-disabled="true"]` takes `--text-muted` and `cursor: default`.
- **The line.** Inside the line, the control is inline and wraps under the sentence at its left edge. Under 1024 px it takes a line of its own. At 760 px nothing scrolls sideways.
- **No motion, and no new color.**

### Decision 10: how this fits with ADR 0005

Both stories change `NewElementForm.jsx`, `ChangeForm.jsx`, `ChangeFailure.jsx` and `Toast.jsx`. They touch different props and different state.

- **The parts that belong to this story.**
  - The offer lives in its own hook and its own pure functions.
  - In `NewElementForm` it adds:
    - one hook call;
    - `note` and `tail` on the Description entry;
    - `fresh || describe.value`;
    - `keepOrder`;
    - the `settled` focus effect;
    - `withoutRequired` on success;
    - the panel choice.
- **The shared points, settled here so the second story to be built does not fight the first:**
  1. **Busy.** `elementSending = creating || adding` (ADR 0005) disables every input and control, the offer included. `offer.going` sets `locked` and disables the box's Add controls, and leaves the inputs open.
  2. **One panel.** The latest of an offer refusal or a Make/Add answer shows. A Make or an Add clears `failure`, and an offer refusal covers the answer's panel without clearing `answer`.
  3. **Recount.** `withoutRequired` applies to `answer` whichever operation filled it. CH44 and CH73 both count from `problemTargets`.
  4. **Focus.** Story 4's first-problem effect keys on `sent`, which both Make and ADR 0005's Add raise. The offer focuses through `settled`.
  5. **The fields region.** ADR 0005 hides it while the name box waits for a choice. The Description line is inside it, so no offer shows until the fields do.
  6. **`ChangeForm`.** `submitShown` (ADR 0005) and `locked` (this ADR) are independent props.
  7. **`Toast`.** `values` and `closeLabel` serve both CH66/CH67 and ADR 0005's CH72.
- **Order of building.** Whichever is built second rebases onto the first and keeps both sets of props. Neither ADR changes the other's decisions.

## Consequences

- **What this enables.**
  - An owner or admin makes elements of an older concept without inventing a description for each.
  - The note-and-tail line under an input, `ChangeForm`'s `locked`, `ChangeFailure`'s `title` and the toast's `values` serve later change screens (A12.9's Properties card, the edit form).
- **What it costs.** One more read (`describe-properties`, about 0.1 s) on forms whose concept requires a description. While it is out, CH18 stands without the control.
- **What it does not handle.**
  - **Edge cases left unhandled.**
    - A concept with no author recorded gets CH18 alone, because CH70 has no author to name. Approved by the owner, 2026-12-15.
    - Keys stored in capitals are not handled (Decision 2).
    - The stored-shape refusals are not predicted.
  - **The no-property case** (Decision 3) gets no offer.
- **Firmware reinstall required?** No. No concept's definition changes, and `update-property` does not change.

## Implementation notes

**Server.** None. `update-property`, `describe-concept` and `describe-properties` are used as they are.

**Shared rules** (`src/lib/explorerChange.js`, still pure CommonJS with no requires). It gains:
- `descriptionOffer`;
- `authorWords` (with `WORDS` as an argument);
- `notRequired(data, sectionKey, field)`, which returns a copy and never mutates;
- `withoutRequired(problems, sectionKey, field)`;
- `keepOrder(previous, entries)`.

The header comment lists each, as the module's header does today.

**Words** (`src/lib/explorerWords.js`). CH18, CH19 and CH65 to CH71.

**Page parts** (`ui/src/pages/explorer/`):
- `useDescriptionOffer.js` (new): `useDescriptionOffer({ concept, data, entries, sectionKey, onReadStatus })` returns `{ model, going, gone, failure, fresh, settled, outcome, press, tryAgain, clearFailure }`. `outcome` holds `updated` or `unchanged` for the toast. The toast is shown from the hook through `useToast` once `fresh` is set, with links built by `useTrailLinks().link`.
- `NewElementForm.jsx`:
  - the hook call;
  - `fresh || describe.value`;
  - `keepOrder` over `formFields` (the first entries held in a ref);
  - `note` and `tail` for the Description entry, from `descriptionOffer` and the words;
  - `locked={offer.going}`;
  - the offer control's `disabled` while `sending`;
  - the panel choice;
  - `withoutRequired` when `settled` rises after `done`;
  - the `settled` focus effect;
  - the first-problem effect re-keyed on a `sent` counter.
- `FieldInput.jsx`: `note`, `tail`.
- `ChangeFailure.jsx`: `ProblemLines`' `tail`, `ChangeFailure`'s `title`.
- `ChangeForm.jsx`: `locked`.
- `Toast.jsx`: `values`, `closeLabel`.
- `explorer.css`: `.explorer-field-note`, the control's `aria-disabled` state, and the under-1024 px rule.

**The control's markup.**
```jsx
<button type="button" className="explorer-text-control body-small"
  aria-disabled={going ? 'true' : undefined} disabled={sending}
  onClick={() => { if (!going) press(); }}>
  {going ? fill(WORDS.CH65, { concept }) : fill(WORDS.CH19, { concept })}
</button>
```

**Tests** belong to Phase 3. The Tester will want:
- **lib tests:**
  - `descriptionOffer`'s order, against each fact: not required; author pending, `none`, `owner` and `another`; firmware; no key; `gone`;
  - `authorWords`;
  - `notRequired` (it must not mutate);
  - `withoutRequired` (only the description's `required` problem goes);
  - `keepOrder`;
- **the words check** for CH18, CH19 and CH65 to CH71 against the words file;
- **page checks**, with `update-property` and both reads mocked:
  - the six drawn states;
  - CH70 for the owner and for another author;
  - CH71;
  - no line for a concept that does not require a description;
  - no Description input for a concept with no description property node;
  - the `going` locks, with the inputs still open;
  - the recount, and the panel going;
  - focus;
  - `unchanged`;
  - the refusal kinds, with the control going after `held` and `refused` and staying after `unreached`;
  - one panel;
- **a check that story 4's screens are unchanged** with the new props at their defaults;
- **fixtures.** brain-fresh has no firmware concept with a description property node, so CH71 and the owner's-key case need them.

**Branch.** Only `staging`, through this branch. No other long-lived branch serves the Explorer.

## Out of scope

- Making any other field optional, or the description required again (A12.9's Properties card).
- The offer in a word's edit form (it has "Save anyway").
- Inputs for fields the JSON Schema requires that have no property node (Decision 3's gap), and catching a concept's tree up from the Explorer.
- Predicting `update-property`'s stored-shape refusals on the page.
- Changing `update-property`'s rule for concepts made with the owner's own key (design decision 12, the owner's question outside this design).
