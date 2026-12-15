# ADR 0005: The name is taken

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.md`

## Context

Story 4 built the form of a new element and the pieces every change shares (ADR 0004). This story looks up the typed name while the reader types. It then offers three choices with the same weight: open a node already in this concept, add a node from another concept, or make a new one.

**What the story asks, in short.**
1. Look the name up when the reader leaves Name or stops typing. Match exactly, case aside.
2. A box under Name: CH38 and one row per match. A row in this concept offers CH39 "Open this {name}". A row in another concept offers CH40 "Add this {name} to {concept}".
3. A last row, CH41 "A new {name}". Until the reader chooses it, the slug line, the fields and the filled button stay hidden.
4. "Add this…" sends `add-to-concept`. On success the form closes, the table reads again and a toast shows. A refusal follows story 4's rules.
5. CH42 when the instance's own element of this concept already has the name. That case has no third choice.
6. The looks of the NameTaken screen, Light and Dark, at 760 px.

**The owner's decision (story, Open questions; revised at this ADR's gate, 2026-12-15).** Matches are read from everyone's point of view (`pov=everyone`), as every Explorer page reads, so the box and the Elements table agree. The story first said the owner's point of view, on the wrong premise that the page reads from it. The owner added: the Explorer works on one local Neo4j graph for now, with sharing by manual import and export, so point of view is not a concern of this story. The CH42 case shows whatever the point of view.

**What is there today** (this branch, 2e5380e59; not behind `github/staging`. The `origin` remote could not be fetched.)

- **The read the guide names, `lookup-nodes`, finds nodes by key, not by name.** `src/operations/catalog/graph/lookup-nodes.js` takes 1 to 100 tapestryKeys and answers `exists`, `name`, `workedOutName` and `kind` for each.
- **`list-nodes`** (`list-nodes.js`):
  - its `filter` keeps rows whose shown name *contains* the text, case aside, so "sto" matched 103 rows on brain-fresh, tag nodes among them;
  - it sorts by name, so exact matches are not first;
  - when the stored count of `TapestryNode` is above 50,000 it answers `listed: false` with no rows.
  
  Each row does carry `kind`, `author`, `own` and `concepts`.
- **`search` and `search-explorer`** use the full-text index `graph_search_text` (`src/lib/graph-search-index.js`; on `name`, `tapestryValue` and `value`):
  - they match whole words or word starts, in fields too;
  - they read at most 5,000 hits ranked by score, so an exact name is not certain to be in the top hits for a common word;
  - they refuse `search-not-ready` while the index fills.
- **`resolve`** (`resolve.js` over `src/operations/resolve.js`) already matches the exact name, case aside: `NAMED = toLower(coalesce(n.tapestryValue, n.name)) = toLower($name)`, over every `TapestryNode`, with no bound. But:
  - it also matches plurals, slugs and d-tags;
  - it reads typed text that looks like a key or an address as one;
  - it answers neither the Explorer's kinds nor each node's concepts.
- **How `create-element` decides `already-exists`** (`create-element.js` step 5): `X.findRepeat(read, { concept, name, ta, address })` (`_elements.js` `repeatsOf`). It finds an element anywhere in the concept's class thread that meets two tests:
  - its author is **the assistant alone**;
  - its lowercased `name` is the cleaned name lowercased, **or** it sits at the address the name gives, `39999:<ta>:<childDTag(name, concept.uuid)>`, with or without a nonce.
  
  Points of view play no part in it.
- **`add-to-concept`** answers:
  - `added` or `already-element` with `change`;
  - since ADR 0004, `problems` on `invalid-fields` and `value-not-allowed`;
  - `name-in-use` for one of the instance's own nodes when another own element of the concept (assistant **or** owner) has its name.
- **The Explorer reads `pov=everyone` on every page.** That is design decision 27 in the guide: "Every list shows everything the graph holds, from everyone's point of view", and X6. So "the point of view the page already reads from" is everyone's. The owner chose it at the gate.
- **Story 4's pieces:**
  - `NewElementForm.jsx` holds Name, CH17, the fields and `useChange(CREATE)`;
  - `ChangeForm.jsx` always renders the filled button and sends on Enter;
  - `useChange(path)` runs one POST at a time and gives `answerOf`'s reading;
  - `readAnswer` takes no abort signal.
- **The house's pause before a read.** `src/lib/explorerNodes.js` sets `FILTER_PAUSE = 300` ms. `NodesTable.jsx` waits with `setTimeout`/`clearTimeout` and drops an old answer with a `live` flag cleared in the effect's cleanup.
- **Measured on brain-fresh** (5,587 nodes; round trip through `docker exec … curl`, which adds about 0.1 s):

| Read | Time |
|---|---|
| `resolve` (the same name scan this ADR uses) | 0.13 to 0.38 s |
| `list-nodes?filter=` | 0.36 s |
| `search-explorer` | 0.38 s |

  The local `tapestry` graph holds no `TapestryNode`, so nothing larger could be measured.

**Concepts touched** (handles take the instance's assistant key, resolved at runtime, never written in code; the three-call orientation was run on brain-fresh):
- `39998:<SBA>:concept-header`, the concept the element is made in or added to;
- `39998:<SBA>:superset`, where an added node goes;
- `39998:<SBA>:word`, the rows' kind.

No concept's definition changes.

## Options considered

### Option A: a new read, `graph lookup-name`, plus a box component and a hook over story 4's pieces

- **The read.** One read gives everything the box needs:
  - the nodes whose shown name is the name, case aside, judged by the point of view;
  - for each: its Explorer kind, author, `own`, key and concepts, and whether it is in the concept given;
  - `repeat`, the element `create-element` would answer `already-exists` with, found by the same function `create-element` calls.
- **For it.**
  - One round trip per lookup.
  - Exact match, with no bound on the nodes scanned.
  - CH42 matches `create-element` by construction.
  - The new-concept form (A12.6) can call it without `concept`.
- **Against it.** A new operation means a catalog row, a CLI skill line and a test file. Its scan is linear in the graph's nodes, as `resolve`'s is.

### Option B: give `lookup-nodes` a second mode, `name`, beside `nodes`

- **For it.** The guide names `lookup-nodes`.
- **Against it.**
  - `nodes` stops being required and becomes one of two inputs.
  - The answer means two things: one entry per key asked with `exists`, or a list of matches.
  - The change entry page's read changes contract for a feature it doesn't use.
  - The read would hold two operations.

### Option C: compose today's reads in the page (`resolve`, then `lookup-nodes`, then `list-node-concepts` for each)

- **For it.** No server change.
- **Against it.**
  - Three or more round trips per pause.
  - `resolve`'s plural, slug and d-tag matches would have to be filtered out on the page.
  - A name shaped like a key or an address is never looked up by name.
  - CH42 can't be detected exactly. The page can't tell the assistant from the owner in `own`, and can't see a repeat that sits at the name's address under another name.

### Option D: `list-nodes` with `filter`, keeping the exact matches on the page

- **Against it.**
  - Substring matching returns pages of near misses, sorted so exact matches aren't first.
  - On a graph above 50,000 nodes it lists nothing, and the box would silently never show. That is the large-graph failure the story asks about.

### Option E: `search` or `search-explorer`, keeping the exact matches on the page

- **Against it.**
  - Word matching ranked by score, capped at 5,000 hits, so the exact name is not certain to come back.
  - It matches field text as well.
  - It refuses while the index fills.
  - It needs a second read for kinds and concepts.

## Decision

We chose **Option A**. It is the only option that answers an exact match, case aside, at any graph size, in one read, with CH42 decided by `create-element`'s own function. Options D and E fail on large graphs or on exactness. Option C can't get CH42 right. Option B overloads a read with a clear contract. What we trade away is the guide's name for the read (see Consequences) and a linear scan, which we accept until it is measured slow.

### Decision 1: the read `graph lookup-name`

- **File.** `src/operations/catalog/graph/lookup-name.js`: `group: 'graph'`, `kind: 'read'`, `access: 'owner-and-admins'`.
- **Inputs:**
  - `name`, required: a string of at most 1,000 characters;
  - `concept`, optional: a tapestryKey (`N.keyInput`);
  - `pov`: `R.POV_INPUT`, the owner's by default;
  - `limit` and `cursor`: C1's, tapestryKey ascending.
  
  It stays inside C1, so it adds no fifth exception to `reads.js`.
- **The name.** `X.cleanName(name)` cleans it as `create-element` does and refuses `bad-name` with the same words.
- **What matches.** One fixed statement, every value a parameter:
  - every `TapestryNode` with a key (`tapestryKey` is text other than `''` and `'{}'`);
  - not `GraphChange`, not `NostrEventTag`, not `NostrUser`. A person node's name is not its name in the Explorer (`list-nodes`, Decision 2);
  - whose `toLower(coalesce(n.tapestryValue, n.name))` equals the cleaned name lowercased. This is `resolve`'s `NAMED`, exported from `src/operations/resolve.js` and reused, so "a node whose name it is" has one definition;
  - judged by `R.trust('n')`.
  
  Two statements, as `resolve` runs them: the count of nodes kept (`total`), then the page (`limit + 1`, `R.pageOf`).
- **Each match**, `R.nodeOf(row, pov.own)` plus:
  - `kind`: `placeholder` by R1's `PLACEHOLDER` test, else `word` when some concept's class thread reaches it, else `outside`. These are `lookup-nodes`' rules;
  - `concepts`: `_walk.js`'s `conceptsOf` over the page, as `[{ tapestryKey, name }]`;
  - `inConcept`: whether `concept`'s key is among them. It is null when no `concept` is given.
- **`wordKey`.** The concept word's header key, read as `list-nodes` reads it (`firmwareUuid('word')`), so the page can leave the concept word out of a row's line.
- **`repeat`.** When `concept` is given:
  - the concept is read with `F.conceptOf`; an unknown one is refused `unknown-concept`, `F.UNKNOWN_CONCEPT`;
  - `ta = K.assistant()`; with no assistant, `repeat` is null;
  - otherwise `repeat` is `X.findRepeat(read, { concept, name, ta, address: X.plainAddress(name, concept.uuid, ta) })`, given the same extra facts as a match;
  - it is computed outside the point of view, so it shows "whatever the point of view" (owner's decision);
  - `create-element` step 5 is changed to call the same new `X.plainAddress`, which gives `` `39999:${ta}:${dtag.childDTag(name, uuid)}` ``. That is a refactor with no change in behaviour. One function now builds the address for both callers.
- **The answer.** `{ pov, name, concept, wordKey, total, matches, repeat, cursor }`.
- **Refusals.** `bad-name`, `unknown-concept`, `unknown-pov`, `invalid-cursor`.
- **No bound.** The scan reads every `TapestryNode`, as `resolve` already does for every name a command line passes. `list-nodes`' 50,000 bound exists because its page statement does joins and sorting on every row before the filter. This read filters first. If a large graph proves it slow, the way on is a phrase query on `graph_search_text` that picks the nodes to test before the exact test. That is measured first (invariant 3), not built now.
- **The whole graph, not the tapestry in view.** A Rover outside the tapestry is still a node that `create-element` and `add-to-concept` act beside. No `tapestry` input.

### Decision 2: when the Explorer looks, and dropping stale lookups

- **The pause.** `explorerChange.LOOKUP_PAUSE = 300` ms, the Nodes filter's pause (`FILTER_PAUSE`), so the Explorer has one feel for "stops typing".
- **The hook.** `useNameLookup(conceptKey, name, onReadStatus)` in `ui/src/pages/explorer/useNameLookup.js`:
  - it keys on `explorerChange.nameKey(name)`: the name trimmed, white space folded as `cleanName` folds it, then lowercased. It is null when empty;
  - an effect with `setTimeout(LOOKUP_PAUSE)` and `clearTimeout` reads `lookup-name` with `{ name, concept, pov: 'everyone' }` and `limit: 50`;
  - `lookNow()` clears the timer and reads at once. Name's `onBlur` calls it, and so does the submit guard (Decision 5). It returns a promise of the answer;
  - an older lookup is dropped in two ways. The effect's cleanup clears its `live` flag, as `NodesTable` does. And the box shows an answer only when its echoed `name`, put through `nameKey`, equals the current key. No abort is sent: `readAnswer` takes no signal, and adding one changes every reader for a read that ends in a tenth of a second;
  - when the key changes, the box is withdrawn at once, since its rows describe another name. The form is then as story 4 has it until the next answer;
  - a 401 or a 403 goes to `onReadStatus`, as every read's does. Any other failure shows no box, and the form stays as story 4 has it. The lookup is an aid: `create-element` still decides its own repeat.

### Decision 3: the box's model, pure in `src/lib/explorerChange.js`

- **`nameBox(answer, { conceptKey, conceptName, typed })`.** Returns null when there is nothing to show; the form is then story 4's. Otherwise it returns `{ taken, first, rows, more, newRow }`:
  - **`taken`** is true when `answer.repeat` is non-null;
  - **`first`**: CH42's parts when taken. Otherwise CH38's form for one match or for several, with `{words}` filled "words" when every row's kind is `word` and "nodes" otherwise. The one-match form's `{word}` is filled "word" or "node" the same way. `{n}` is `total`, plus one when the repeat is not among the nodes the point of view kept;
  - **`rows`**: the repeat first when there is one, then the rest with no key repeated. Those in this concept come before those in another; each group runs by name by code point, then by key. A row is `{ key, name, line, control: 'open' | 'add', controlText }`. `open` (CH39) is for `inConcept` and the repeat. `add` (CH40, with this concept's name) is for the rest;
  - **`more`**: `total` less the rows the page holds. When above 0, the box shows X82 "and {n} more" after the rows;
  - **`newRow`** is null when taken. Otherwise it holds CH41's three parts.
- **`matchLine(match, { conceptKey, conceptName, wordKey })`** builds a row's second line in parts, as the NameTaken drawing writes it ("Word · an element of dog · made by 9a410c3d… · 0a1b2c3d…"):
  - **the kind:**
    - in this concept, K5 with this concept's name, since the row is seen from it;
    - otherwise K5 or K6 over its concepts other than the concept word, as `explorerSearch.resultKindParts` chooses;
    - a placeholder takes K24 and an outside node K27;
  - **who made it:** "made by you" when `own`, else the author's first 8 characters and "…", cut as `explorerNonWord.cutPubkey` cuts it;
  - **the key:** its first 8 characters and "…".
- **The new words.**
  - CH38 to CH42 go into `explorerWords.js` as quoted from the words file. CH38 becomes `[many, one]` and CH41 becomes `[title, line, control, chosen]`.
  - The row line's frame, `'{kind} · made by {who} · {key}'`, has no id in the words file. It goes in as `CH39line`, quoted from the drawing, as `CH45rules` and `X119one` went in.

### Decision 4: the box on the page

- **`NameTaken.jsx`** (new, general, for A12.6 to reuse) renders `nameBox`'s model. It knows nothing about elements: the caller passes the model, `onOpen(row)` as a link builder, `onAdd(row)`, `chosen`, `onToggleNew` and `busy`.
- **Layout.**
  - A two-column grid. The name in semibold over the line in `body-small`, and one text control at the right, right-aligned and centered on the row.
  - Rows have `--space-2` above and below, with a 1 px `--border` rule between them.
  - The `.explorer-name-taken*` block goes in `explorer.css`, tokens only.
  - Under 760 px each row stacks, with the control under its text, and nothing scrolls sideways.
  - Controls are `explorer-text-control` at 44 px with the Explorer's 2 px focus outline. No motion, nothing red.
- **Being heard.**
  - The box's first line sits in a wrapper with `role="status"` that stays in the page when empty, as the toast's does. A screen reader hears it when it appears, and focus stays in Name.
  - Name's `aria-describedby` names the box's id, joined with the problem lines' id when both stand.
  - Each row's control has `aria-describedby` naming its row's line. Two "Open this Rover" controls are then told apart by "made by you" against "made by 9a410c3d…".
- **"Make a new {name}".** A toggle with `aria-expanded` and `aria-controls` naming the fields region. Once chosen it reads "Making a new {name}" in the body color.
- **Open.** "Open this {name}" is a link, `useTrailLinks().link({ node: key, from: conceptKey }, { name })`, as the toast's "Open {name}" is. Following it leaves the page, which closes the form.

### Decision 5: the form with the box (`NewElementForm.jsx`)

- **`chosenFor`.** It holds the `nameKey` the reader chose "Make a new" for.
- **What shows.** The slug line (CH17), the fields and the filled button show when there is no box, or when the box's name key equals `chosenFor` and the box is not `taken`.
  - The fields region is a wrapper `div` with the `hidden` attribute, not unmounted, so values and refs persist and `aria-controls` resolves.
  - A different name with a box hides them again; the values stay.
- **`ChangeForm.jsx` gains `submitShown`** (default true, so story 4 is unchanged). When false, the filled button is not rendered and the form's submit does nothing. That covers Enter in Name too: only "Cancel" remains under the box. The form passes `submitShown` false whenever the fields are hidden.
- **The submit guard.** "Make {name}" is pressed, or Enter is pressed, while no answer for the current key has come and the reader has not chosen "new" for it:
  - the form calls `lookNow()` first;
  - when the answer has matches, the box shows and nothing is sent;
  - when it has none, or the lookup failed, `create-element` is sent as story 4 sends it.
  
  So a fast typer never makes a duplicate without seeing the box. The cost is one extra read on that path.
- **CH42.** No new row, `submitShown` false, and the repeat's row offers Open. Nothing can send `create-element` for that name.

### Decision 6: "Add this {name} to {concept}" through `useChange`

- **The send.** `NewElementForm` holds a second `useChange('/api/tapestry/graph/add-to-concept')` beside `useChange(CREATE)`.
  - Pressing a row's control sends `{ node: row.key, concept: concept.key }`, with `fields: fieldsOf(entries, values)` only when that row's add was refused for its fields (below).
  - While either hook is sending, every control of the form and the box is `disabled`.
  - `answerOf` reads the answer unchanged. Starting the send clears the toast, as `useChange` already does.
- **`added` or `already-element`.**
  - The toast shows, with "Open {name}" (CH36), linking to the node seen from this concept, and "See the change" (CH34) when `change.id` is set.
  - `onClose({ made: true })` closes the form; `ElementsTable` already reruns `read.retry()` and returns focus to CH1.
  - The toast's sentence is CH72 for `added` ("**Saved.** {name} is now an element of **{concept}**.", approved by the owner at the gate) and CH37 for `already-element`.
- **`fields` (`invalid-fields`, `value-not-allowed`).**
  - The form sets `addFor = row.key`, which shows the fields region for that add.
  - `problemTargets` places each problem under its input, as story 4 does, except that a problem at `<section>.name` or `.slug` goes in the panel. Those belong to the node being added, not to the Name input.
  - The panel shows CH43 and CH73, CH44's form for an add ("… Change the {n} fields and add {name} to **{concept}** again.", and its one-field form), approved by the owner at the gate. Focus goes to the first input with a problem.
  - Pressing the row's control again sends the add with the fields.
  - No "Save anyway": `tolerate` is out of scope.
- **The other answers**, by story 4's rules in `ChangeFailure`:
  - `held` gives CH47;
  - `unreached` gives CH52 with "Try again", which sends the same add again;
  - any other refusal gives CH54 with CH53. That includes `name-in-use`, `made-elsewhere` and `tag-node`.
- **A gap left on purpose.** `add-to-concept` refuses `name-in-use` when an own node is added beside an own element with its name. The owner's own nodes count there, where `create-element` counts only the assistant's. The box can still offer that add, and the refusal then reads CH54. Predicting refusals on the page would copy the operation's rule. The case needs two own nodes with one name in two concepts.

### Decision 7: the words test

- `test/tapestry-explorer-lib.test.js` already holds `WORDS` to the words file. It gains CH38 to CH42.
- The rows quoted from the drawing (`CH39line`), and any row the owner approves under decisions 2 and 3, are checked as `CH45rules` is.

## Consequences

- **What this enables.**
  - A12.6, the new-concept form, reuses `lookup-name` (without `concept`, or with its own repeat rule later), `useNameLookup`, `nameBox` and `NameTaken.jsx`.
  - Agents and the command line get `tapestry graph lookup-name --name Rover --concept <key>`. That is the duplicate check the brain tool lacked.
- **The guide named `lookup-nodes`.** The read is `lookup-name`. The owner approved correcting the guide's "The name is taken" ("When") at this gate, in the same commit as story 6's design addition.
- **The box and the table agree.** Both read everyone's point of view, so every Rover the Elements table shows can show in the box.
- **Cost.** One linear scan of `TapestryNode` per pause, and one more on a guarded submit. It was measured at about 0.13 s on 5,587 nodes. It is not measured on a large graph, because none could be read here.
- **The refactor.** `create-element` step 5 now builds its address through `X.plainAddress`. Its answers don't change.
- **New debt.**
  - The `name-in-use` gap (Decision 6).
  - Rows past the first 50 are only counted.
  - A failed lookup shows no box.
- **Firmware reinstall required?** No. No concept's definition changes.

## Implementation notes

**Server**
- `src/operations/resolve.js`: export `NAMED`, and the `VISIBLE` and `KEYED` fragments, unchanged.
- `src/operations/catalog/graph/_elements.js`: add and export `plainAddress(name, conceptUuid, ta)`.
- `src/operations/catalog/graph/create-element.js`: step 5 uses `X.plainAddress`.
- `src/operations/catalog/graph/lookup-name.js`: new, as Decision 1. Its header follows the house form (story, ADR, "A read: it opens no write transaction and writes nothing"). It reuses:
  - `R.resolvePov`, `R.trust`, `R.trustParams`, `R.nodeColumns`, `R.nodeOf`, `R.pageOf`, `R.encodeCursor` and `R.decodeCursor`;
  - `_walk.js`'s `conceptsOf`;
  - `r1`'s `PLACEHOLDER`;
  - `_nonWord.js`'s `povSummary`;
  - `F.conceptOf`, `K.assistant` and `X.findRepeat`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: a §1 row for `lookup-name`, and the name in "At a glance" with its counts raised.
- `clients/cli/skill/SKILL.md`: `graph lookup-name` in the Read list, and one sentence on using it before `create-element`.
- No route work: the loader registers the file, and `routeTable` serves `GET /api/tapestry/graph/lookup-name`.

**Shared rules** (`src/lib/explorerChange.js`, still pure CommonJS with no requires): `LOOKUP_PAUSE`, `nameKey`, `nameBox` and `matchLine`. `nameBox` and `matchLine` take `WORDS` as an argument, as `explorerSearch.resultKindParts` does, and cut a key or a pubkey to 8 characters and "…" themselves, as `explorerNonWord.cutPubkey` does. So the module gains no require. `src/lib/explorerWords.js` gains CH38 to CH42 and `CH39line`.

**Page parts** (`ui/src/pages/explorer/`):
- `useNameLookup.js` (new);
- `NameTaken.jsx` (new);
- `NewElementForm.jsx`: the box under Name, `chosenFor`, `addFor`, the second `useChange`, the submit guard, and the joined `aria-describedby`;
- `ChangeForm.jsx`: `submitShown`;
- `explorer.css`: `.explorer-name-taken*`.

**Tests** belong to Phase 3. The Tester will want:
- a graph-operation suite for `lookup-name`. It should cover: exact match case aside and not substring; person, tag and change nodes left out; the point of view judged; `inConcept`; `repeat` agreeing with `create-element`'s `already-exists` (the name case and the address case); `bad-name` and `unknown-concept`; C1's cursor;
- `test/operations/graph/loops-sweep.test.js`'s table adding `graph lookup-name` under `_walk.js` and `_elements.js`, since it walks both helpers' variable-length paths;
- the catalog-counts guard, which will fail until the catalog row exists;
- lib tests for `nameKey`, `nameBox` and `matchLine`;
- the words check;
- a page check of the box's states: none, matches, chosen, taken, add done, add refused for fields, and a stale answer dropped.

**Branch.** Only `staging`, through this branch. No other long-lived branch serves the Explorer.

## Out of scope

- The box on the new-concept form (A12.6), and a repeat rule for concepts.
- Looking up within the tapestry in view.
- The full-text index as a first pass before the exact test (only if measured slow).
- Adding into a set, "Save anyway" on an add, and merging two nodes with one name.
- Predicting `add-to-concept`'s `name-in-use` on the page.
