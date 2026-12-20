# Implementation plan: Split-Pane Set Tree for Tapestry concepts

> **Kept as the base of [the sets workspace design](2026-12-19-concept-sets-workspace-design.md).** David supplied this plan on 2026-12-19. Where the two differ, the design wins: it moves the workspace into the Explorer and changes several parts of this plan.

**For:** Claude Code (Opus 5.5), working in the current Tapestry repo checkout.
**Requested by:** David Strayhorn. He picked Pattern 1, the "Split-Pane Tree", from the mockup page "Tapestry Concept Set-Tree Mockups".
**Scope:** a UI feature. It adds no server routes. Every write goes through the existing graph operations, which change only the graph.

> **Before you start:** the API facts below were checked on 2026-12-19 against the live OpenAPI spec that `david.tapestry.ninja` serves at `/docs/` (swagger-ui-init.js). The UI facts come from an **older snapshot** of the repo (commit 3319829, 2026-11-08). The live server has graph operations that snapshot doesn't include. **Read the current `ui/src/` and server routes first.** Treat every file path below as a hint, not a fact.

---

## 1. Goal

Build a split-pane workspace where a user can explore and manage one concept's sets and elements:

- **Left:** the set/subset tree, rooted at the concept's superset.
- **Right:** the elements of the selected set, or of the **intersection** of several selected sets.
- **Memberships:** each element shows **all** of its set memberships as chips, and the user can add, remove or move memberships by chip, picker or drag-and-drop.

The design problem it solves: sets form a hierarchy, but an element can belong to **0, 1 or many** sets at once. For example, a glossary entry can sit in `working`, `Physics` and two topic sets. The UI must show and edit that multi-membership without duplicating or hiding it.

Reference data, from the mockup's snapshot of `physics glossary entry`: 55 elements and 31 subsets. The subsets are 5 status, 3 project, 3 workflow and 20 topic sets, all directly under the superset, with no nesting yet. Every element was in 2 or 3 sets.

---

## 2. Data model (as the live API exposes it)

- **Concept header:** identified by its `tapestryKey`, a UUID. All graph operations take tapestryKeys.
- **Superset:** the root of the concept's class thread. `list-sets` marks it with `superset: true`.
- **Sets:** nodes the class thread reaches from the superset, to any depth.
  - `inside` lists **every** node that holds a set directly. It can have more than one entry, because a set may have several parents, and it can include holders from other concepts' threads.
  - So the structure is a **DAG, and loops are possible**: `link-set` allows a link that closes a loop and reports it in `loop`.
- **Elements:** linked to sets or the superset by `HAS_ELEMENT`. An element can be held directly by the superset, by any number of sets, or by both.
- **Membership in the API:** `list-elements?sets=true` returns, for each element, `sets`: the sets of the listed walk that hold it directly. **The superset is included** when it holds the element directly, and it comes first.

### Definitions used by the UI

- `supersetKey` = the `tapestryKey` of the row in `list-sets` where `superset === true`.
- **Subset memberships** of an element = `element.sets` without `supersetKey`, and without sets outside this concept's tree.
- **Unfiled** = an element with no subset memberships. It is in the concept only through the superset, or through nothing but the concept itself. **Don't use `sets.length === 0`**, because the superset is listed in `sets`.
- **A set's elements (the list)** = the elements that set holds, **including those in its subsets**. This matches `list-elements?set=X` without `direct`. Each selected set therefore stands for "that set ∪ its descendants".

---

## 3. Layout and UX spec (Pattern 1 as approved)

### 3.1 Overall layout

- Two columns: `grid-template-columns: minmax(290px, 340px) minmax(0, 1fr)`.
- On narrow screens (below about 800 px), stack the panes, with the tree collapsible above the list.
- Above the panes, add an optional toolbar with the concept name, the element, subset and membership counts, and the **Unfiled (n)** and **Conflicts (n)** toggles.
- Use the app's existing styles and tokens. In the snapshot these are CSS custom properties in `ui/src/styles.css` (`--bg`, `--bg-secondary`, …) plus the Brainstorm design shell. Don't import mockup-only theme objects.

### 3.2 Left pane: Set Tree

Header row: the label "Set Tree" and a toggle that switches between **"Grouped by facet"** (the default) and **"Exact tree"** (the mockup's "Flat Neo4j").

Body, scrollable:

1. **Superset (all entries)**, with the total element count. Clicking it selects the whole concept, meaning no set filter.
2. **Superset only (unfiled)**, a virtual bucket with the unfiled count. Show it in the warning colour when the count is above 0. Clicking it turns on the unfiled filter.
3. **The sets:**
   - *Exact tree:* the real parent/child structure from `inside`, starting from the sets whose parent is the superset.
   - *Grouped by facet:* collapsible group headers such as **Status**, **Project**, **Workflow**, **Topics** and **Other**, each labelled "(UI group · n)". These are display-only groups, not graph nodes. Within each group, render the top-level sets of that facet with their real subsets nested below.

Each set row shows, left to right:

- a ▸/▾ expander when the set has children;
- a facet-coloured dot, which turns the danger colour when the set contains a conflicted element;
- the **short name**;
- a **∩** button (tooltip: "Toggle in intersection (or Cmd/Ctrl-click)");
- the element count, in monospace.

The tooltip on the name shows the **full name**.

**Short names:**
- The mockup showed short labels, e.g. `working` for "working physics glossary entries", and `counting and the Born rule` for "physics glossary entries about counting and the Born rule".
- Derive the short name by stripping "<plural> about " or " <plural>", using the concept's plural name from `list-concepts`/`describe-concept`.
- Fall back to the full name when stripping would leave nothing.

**Facets:** these are a UI heuristic, since the graph has no facet field.
- Status: the name matches `<status> <plural>`, where status is one of established, working, open, withdrawn, superseded, undefined, parked, negative, historical, …
- Workflow: the name contains "to re-check", "awaiting a second check" or "with a meaning question".
- Project and topic: the name contains "<plural> about …". Tell projects from topics with a small configurable list of project names, defaulting to Infinite Harness, Path 42 and Physics. Otherwise put the set in Topics.
- Anything else goes in Other.
- Put the rules in one pure function so they are easy to change. See the open questions.

**Footer:** "+ New subset".

- It has a name input and a parent picker that defaults to the selected set, or to the superset.
- Enter or "Add" calls `create-set`.
- Inline "+ New subset" on a set row's hover or context menu is optional and should open the same form with that parent preset.
- Show this only to editors.

**Set-name filter:** a small input at the top of the tree filters set rows by name. Keep the ancestors of matching sets visible.

### 3.3 Selection and intersection

- **Click** a set: select only that set.
- **Cmd/Ctrl-click** (the mockup also accepted Shift-click) or the row's **∩** button: toggle that set in or out of the selection. The ∩ button makes this discoverable and works on touch.
- **Right-pane title:**
  - no selection: "All elements in superset";
  - one set: the set's full name;
  - several sets: "Intersection: A ∩ B ∩ …";
  - unfiled: "Unfiled elements (superset only)";
  - conflicts: "Conflicts (2+ sets in an exclusive group)".
- Always show the result count next to the title.
- **Filter bar:** when two or more sets are selected, show each selected set as a removable chip (`×`), plus a **"Clear intersection"** button that goes back to the first selected set.
- **Semantics:** an element matches when, **for every** selected set S, the element is directly in S or in any descendant of S.
- Persist the selection in the URL query so views can be linked and reloaded, e.g. `?sets=<key>,<key>&filter=unfiled`.

### 3.4 Right pane: element workspace

- **Search box:** "Filter elements by term or definition...". It filters the current result by name and description, case-insensitively. For large concepts, see §6.
- **Tip line:** "Tip: Cmd/Ctrl-click or tap ∩ on left sets to intersect · Drag any row onto a set to add/move".
- **Drag mode pill:** "Drag mode: Add" / "Drag mode: Move". It toggles Move mode, and it also reflects Alt/Option being held.
- **Element rows** are draggable and show:
  - a ⋮⋮ drag handle, the **name** (linking to the element detail page), and a one- or two-line **short description**;
  - on the right, a **"+ Add to set…"** picker listing the sets the element is not in, grouped by facet;
  - below, **membership chips** for every subset membership. Each chip has a facet dot, a label that selects that set when clicked, and a `×` that removes the membership.
  - Status badges: "Unfiled (superset only)" in warning, and "Status conflict (n)" or "Conflict (n)" in danger.
- **Multi-select rows** (new beyond the mockup, for bulk work): checkboxes, plus Shift/Cmd-click. Dragging a selected row drags the whole selection.
- **Empty state:** "No elements match the current filter."
- **Row actions menu** (keyboard and button fallback for drag): "Add to set…", "Move from <active set> to…", and "Remove from <set>".

### 3.5 Drag-and-drop

- Dropping an element, or several selected elements, onto a set row in the tree:
  - **Add (the default):** add membership in the target. Existing memberships stay.
  - **Move:** add membership in the target **and** remove it from the currently active set. Move applies when Alt/Option is held or the Move pill is on, **and** exactly one set is selected, **and** the element is in that set. Otherwise fall back to Add, as the mockup did.
- Highlight the drop target with a dashed accent outline. Show a toast afterwards, e.g. "Added to X" or "Moved from A to B", with **Undo**.
- Dropping onto the superset root in Move mode unfiles the element from the active set, i.e. moves it up to the superset. In Add mode it does nothing.
- Use native HTML5 drag-and-drop, as the mockup did, or the repo's existing DnD approach if it has one. Every drag action must also be possible through the buttons and menus.

### 3.6 Management helpers

- **Unfiled filter:** shows elements with no subset membership. It is reachable from the virtual bucket and from the toolbar toggle "Unfiled (n)".
- **Conflict / overlap check:** shows elements that are in **2 or more sets of a mutually exclusive group**.
  - Default exclusive group: the **status** facet sets. The mockup flagged "working" + "established".
  - Make the groups configurable in one constant or module, e.g. `exclusiveGroups = [{ name: 'Status', match: facet === 'status' }]`, so workflow sets or others can be added later.
  - Toolbar toggle: "Conflicts (n)". Conflicted sets get a danger-coloured dot in the tree.

### 3.7 Permissions

- **Editors** are the owner and admins. Every graph read and write this feature needs is restricted to them on the server (§4.4).
- **Non-editors** (signed out, guests, customers) see a read-only notice instead of the workspace, unless the repo already has a public read path for sets. Don't call the graph endpoints for them, because they would only get 401/403.
- Editors get all controls. If a write is refused with `protected-concept`, which happens when an admin writes to a concept the owner protects, show the refusal text. Don't ask for or invent a `ruling`.

---

## 4. Verified live API mapping

Base path: `/api/tapestry/graph/`. All calls use the browser's session cookie. POST bodies are JSON (`Content-Type: application/json`). Success responses are `{ success: true, data: {...} }`. Refusals are `{ success: false, error, code, input?, problems?, ... }`, so **branch on `code`**, not on the text.

### 4.1 Reads

| Purpose | Call | Key response fields |
|---|---|---|
| Concept header → tapestryKey, names | `GET resolve?ref=<name or address>&kind=concept`, or `GET describe-concept?concept=<ref>` (accepts a name, slug or address) | `describe-concept` gives the superset and the sets directly under it (first 50) |
| **Set tree** | `GET list-sets?concept=<headerKey>&limit=200[&cursor=…]` | `data.sets[]` = `{ tapestryKey, name, address, author, own, superset, inside: [{tapestryKey, name}], elements }`. `elements` is the **direct** count. Also `total` and `cursor`. |
| **All elements with memberships** | `GET list-elements?concept=<headerKey>&sets=true&limit=200[&cursor=…]` | `data.elements[]` = `{ tapestryKey, name, address, author, own, sets: [{tapestryKey, name}] }`, plus `kept`, `leftOut` and `cursor` |
| Elements of one set, including its subsets | `GET list-elements?set=<setKey>&sets=true` | same shape. Add `direct=true` for only the direct elements. |
| Which moves are allowed (optional, for disabling invalid Move targets) | `GET list-element-moves?node=<key>` | per concept, per holding set: `refused` (`firmware-membership`, `author-claim`, …) and allowed `to[]` |
| A node's sets across concepts | `GET list-node-concepts?node=<key>` | `concepts[].sets` |
| Element descriptions | `GET describe-node?node=<key>`, or public `GET /api/concept-graph/node-json?uuid=<address>` (up to 50 addresses per call) | JSON with a description, e.g. the concept section's `definition`/`description`. Check the actual shape per concept. |
| Server-side text search (large concepts) | `GET search?q=…&concept=<headerKey>` | matches with a passage |
| Audit trail / undo support | `GET history?node=<key>` | change entries |

Paging: `limit` is 1–200 (50 by default). Follow `cursor` until it is `null`. A cursor only works with the same inputs and `pov`. `pov` defaults to `owner`. Pass the same `pov` to every read in one load so counts and memberships agree.

### 4.2 Writes (all graph-only: "Nothing is signed or sent anywhere")

| UI action | Call | Body | Notes |
|---|---|---|---|
| **Add** element to set (drop in Add mode, chip picker) | `POST add-to-concept` | `{ node, concept: <headerKey>, set: <setKey> }` | outcome `added` or `already-element`. It checks the concept schema and may refuse `invalid-fields`, `value-not-allowed` or `no-schema`. Don't send `tolerate` unless the user explicitly chooses it. |
| **Remove** element from set (chip `×`) | `POST remove-from-concept` | `{ node, concept: <headerKey>, set: <setKey> }` | outcome `removed` or `already-removed`. ⚠ See caveats. |
| **Move** from active set to target | `POST move-element` | `{ node, from: <activeSetKey>, to: <targetSetKey> }` | Atomic: "no reader sees it in both, or in neither". `to` may be the superset. outcome `moved` or `already-moved`. |
| **New subset** | `POST create-set` | `{ parent: <superset or set key>, name, description? }` | outcome `created` or `already-exists`. `parent` must be a superset or set key, **never the concept header key**. |
| Nest or re-parent an existing set (optional) | `POST link-set` / `POST unlink-set` | `{ set, parent }` | `link-set` may report `loop`. `unlink-set` refuses `not-empty` in some cases. |
| Delete an empty set (optional) | `POST delete-set` | `{ set, dryRun: true }` first | Only the instance's own sets. |

Every write takes an optional `ruling` (a UUID). Leave it out.

### 4.3 Caveats and gaps to handle in the UI

1. **`remove-from-concept` with `set` removes the links from that set *and from the sets below it*.** If the chip's set has subsets that also hold the element, confirm first: "This also removes it from <subsets>". Afterwards, read back.
2. **Removal can take the element out of the concept** when the concept reached it only through that set. It can also be refused with:
   - `last-concept`: the element would be left in no concept but word;
   - `other-concept`: another concept would be affected;
   - `author-claim` or `firmware-membership`: the membership belongs to another author or to firmware and can't be removed here.

   Show the refusal's `error` text, and offer no automatic workaround.
3. **`move-element` refuses** `not-in-from`, `same-set`, `different-concepts`, `leaves-concept`, `joins-concept`, `author-claim`, `firmware-membership`, `properties-set` and `not-a-set`. On refusal, roll back and show `error`. `list-element-moves` can pre-filter Move targets.
4. **`add-to-concept` runs schema checks** and may refuse an element whose JSON doesn't fit the concept. Surface the `problems`.
5. **No batch for membership writes.** `POST batch` accepts only `create-element`, `add-relationship` and `remove-relationship`. Bulk add, remove or move is therefore a sequence of calls. Run them with limited concurrency (e.g. 3), collect per-element results, then read back once. Report partial failures per element.
6. **Letters and caches go out of date.** Writes may answer `letterOutOfDate` or `cacheOutOfDate`. This is informational. **Never call `export/nostr` or any publish route** to "fix" it.
7. **Descriptions aren't in `list-elements`.** Load them separately and lazily (§6).

### 4.4 Auth

- Every `/api/tapestry/graph/*` route above says: "Who may call: the owner and admins, and direct-local callers; 401 when not signed in, 403 for anyone else." An anonymous `GET list-sets` returned 401 on 2026-12-19.
- In the UI, read `useAuth()` → `user.classification`. The snapshot treats `'owner'` and `'admin'` as editors (`user?.classification === 'owner' || user?.classification === 'admin'`). `GET /api/auth/user-classification` returns the classification.
- The server stays the authority. Treat a 401 or 403 on a write as "not allowed" and switch to read-only.

---

## 5. Component architecture

Adjust the paths to the current repo. Suggested layout: `ui/src/pages/concepts/sets/` or `ui/src/components/concept/setTree/`.

```
SetTreeWorkspace.jsx        page/tab container: loads data, owns selection state, URL sync, permission gate
  SetTreePane.jsx           left pane: header toggle, set filter, superset root, unfiled bucket, tree, new-subset form
    SetTreeNode.jsx         one row: expander, dot, short name, ∩ button, count, drop target
    NewSubsetForm.jsx
  ElementListPane.jsx       right pane: title, filter bar, search, drag-mode pill, rows (virtualized if large)
    ElementRow.jsx          handle, name, description, add picker, checkbox
    SetMembershipChips.jsx  chips with × and click-to-select, unfiled/conflict badges
    AddToSetPicker.jsx      grouped by facet, excludes current memberships
  SelectionFilterBar.jsx    selected-set chips + Clear intersection
hooks/useConceptSetTree.js  fetch + normalize + mutations + read-back
lib/setTreeModel.js         PURE: build tree, descendants, intersection, unfiled, conflicts, facets, short names
api/graphSets.js            thin fetch wrappers for the endpoints in §4, with error-code mapping
```

**`useConceptSetTree(conceptKey)` returns:**
- `sets`: `Map<key, { key, name, shortName, facet, parents: key[], children: key[], directCount }>`
- `supersetKey`
- `elements`: `Map<key, { key, name, address, subsetSets: Set<key>, inSupersetDirectly, description? }>`
- `status`: loading, error, or ready
- mutations: `addToSet(keys[], setKey)`, `removeFromSet(keys[], setKey)`, `move(keys[], fromKey, toKey)`, `createSubset(parentKey, name)`, each returning per-element results

**`lib/setTreeModel.js` (pure, unit-tested):**
- `buildTree(listSetsRows)`: builds the parent and child maps from `inside`, keeps only holders that are in this concept's set list or are its superset, and records sets with several parents.
- `descendants(key)`: depth-first with a **visited set**, so cycles end and DAG diamonds aren't counted twice.
- `rolledUpCount(key)`: the number of distinct elements in the set or its descendants.
- `matchesIntersection(element, selectedKeys)`, `isUnfiled(element)`, `conflicts(element, exclusiveGroups)`.
- `facetOf(set, conceptPlural)` and `shortName(set, conceptPlural)`.

**Tree rendering with a DAG or cycles:**
- Render a multi-parent set under **each** of its parents, with a small "also in <other parent>" hint.
- Keep expansion state per path.
- Never recurse into a set already on the current path. Mark it "↻ loop" instead.
- Put sets that no path from the superset reaches, which shouldn't happen, in an "Other" group.

**State:**
- Use React state or `useReducer` in the workspace: `selectedSetKeys[]`, `specialFilter` (`none`/`unfiled`/`conflicts`), `searchQuery`, `groupByFacet`, `collapsed`, `dragMoveMode`, `selectedElementKeys[]`.
- No global store is needed unless the repo already uses one.

**Mutations: optimistic UI with read-back:**
1. Apply the change locally.
2. Call the API.
3. On success, **read back** `list-elements?concept=…&sets=true` and `list-sets` for the affected concept, then replace local state. The server is the truth, because removals can cascade to subsets.
4. On refusal or network error, roll back and show a toast with the refusal's `error` and `code`.
5. Undo: offer the inverse call. Add ↔ remove. Move A→B ↔ move B→A. For a removal that cascaded to subsets, undo isn't exact, so re-add only what the read-back shows missing, or skip Undo in that case.

---

## 6. Performance

- **Load in bulk, not per node.** One paged `list-sets` (limit 200) plus one paged `list-elements?sets=true` (limit 200) gives the whole model. **No N+1** `list-elements?set=` calls per tree row, and no per-element `list-node-concepts`.
- **Counts:** `list-sets.elements` is the direct count. Compute rolled-up counts client-side from the memberships. The mockup showed rolled-up counts. Show the direct count in the tooltip, e.g. "12 here, 30 including subsets".
- **Descriptions:** fetch lazily for visible rows only, batched through `/api/concept-graph/node-json` (≤50 addresses per call) if elements have addresses. Otherwise use `describe-node` for visible rows with a small concurrency limit. Cache by key.
- **Large concepts (more than 500 elements):**
  - Virtualize rows with `react-virtuoso`, already a dependency in the snapshot.
  - Keep loading pages in the background with a progress indicator.
  - For text search, optionally call `GET search?q=&concept=` and intersect the results client-side.
- **Cache** the model per concept key in memory, and invalidate it after any mutation or manual refresh.

---

## 7. Placement in the app

- In the snapshot, concept pages live under `/tapestry/concepts/:uuid`, with tabs **Elements** (`elements`) and **Organization (Sets)** (`dag`, `ConceptDag.jsx`, which renders `OrganizationView.jsx`), plus `dag/:setUuid` (`SetDetail.jsx`) and `dag/new-set`.
- The snapshot UI reads sets through Cypher (`useCypher` → `POST /api/neo4j/query`) and identifies nodes by `uuid`. The live server adds the tapestryKey-based graph operations. Check which identifier the current routes use.
- **Recommended:** add the split-pane workspace as a view inside the existing Organization (Sets) tab, e.g. a "Tree" / "Graph" view switch, or as a new tab "Sets & Elements". Keep the existing views working. Confirm with David if unclear.
- If the route param isn't a tapestryKey, resolve it with `GET resolve?ref=<address>&kind=concept` or `describe-concept`.

---

## 8. Guardrails

- **Graph-only writes.** Call only `add-to-concept`, `remove-from-concept`, `move-element`, `create-set`, and optionally `link-set`, `unlink-set` or `delete-set`. Never call `/api/tapestry/export/nostr`, `declare-shared`, or any publish or relay route, and never trigger one automatically.
- **Don't use the legacy `/api/normalize/*` write routes** (`add-to-set`, `create-set`, `add-subset`) for new code. The graph operations are the current, guarded, change-logged path. Check whether the current repo marks the normalize routes as deprecated.
- **Develop and test against a local dev instance**, not `david.tapestry.ninja`.
- Never send `tolerate: true` or a `ruling` without an explicit user decision.
- Escape all names and descriptions when rendering. Don't build Cypher strings from user input.

---

## 9. Testing plan

Follow the repo's existing test conventions. In the snapshot, `npm test` runs `node test/test.js`. Pure ESM modules under `ui/src` are imported into Node tests, JSX is checked with source sentinels, and browser behaviour is covered by Playwright (`npm run test:playwright`).

**Unit tests (`lib/setTreeModel.js`):**
- Tree building with flat sets, nested sets, a multi-parent set, and a cycle. It must terminate, and a diamond must not duplicate counts.
- Descendants include the set itself.
- Intersection: one set, two sets, a parent set that includes descendants' elements, and an empty result.
- Unfiled: an element held only by the superset is unfiled. An element in the superset **and** a subset is not. An element only in subsets is not. Remember that the superset appears in `sets`.
- Conflicts: 0, 1 or 2+ status sets. Elements in several topic sets are not conflicts.
- Facet and short-name derivation on the 31 physics glossary set names.
- Drag semantics: Add versus Move, including the fallback to Add when there is no single active set.

**API wrapper tests:** refusal mapping by `code`, cursor paging, and partial failure in bulk operations (mock `fetch`).

**Playwright, against a local dev instance with a seeded concept:**
- Select a set, then Cmd-click a second set: the title shows "A ∩ B" and the list is the intersection. Remove a chip from the filter bar.
- Add with the picker, remove with chip `×`, and drag to add, then Alt-drag to move. After each, reload and confirm the change persisted.
- Create a subset under the selected set.
- Unfiled and Conflicts toggles.
- Signed out or non-admin: no edit controls, and a read-only notice.
- Keyboard: tree rows and chips are reachable by Tab, Enter/Space activates them, and the row menu offers Add, Move and Remove.

**Manual checklist:**
- [ ] The tree matches `graph list-sets` for `physics glossary entry` (31 subsets) and `tapestry glossary entry`.
- [ ] Counts agree with `list-elements` totals.
- [ ] Multi-membership chips show every set.
- [ ] A removal from a set with subsets asks for confirmation.
- [ ] Refusals (`author-claim`, `last-concept`, `protected-concept`) show readable messages and roll back.
- [ ] No network calls to publish or export routes. Check the devtools network log.
- [ ] Works in light and dark appearance, if the app supports both.

---

## 10. Open questions to verify in the live repo before coding

1. **Route and identifier:** the current path of the concept detail page, and whether `:uuid` is a tapestryKey, a uuid or an address.
2. **Existing UI:** whether a newer Organization (Sets) view already uses the graph operations, and where the new view should go (a view switch in that tab, or a new tab).
3. **Design:** current design tokens, CSS approach and shared components (buttons, inputs, dialogs, toasts). Reuse them.
4. **Removal scope:** confirm in the server code that `remove-from-concept` with `set` still removes links from the sets below it, and how it treats an element that is also directly in the superset.
5. **Move semantics with extra memberships:** confirm that `move-element` removes only the `from` link and keeps the element's other memberships. The docs say so.
6. **Descriptions:** which JSON field holds an element's short description for glossary concepts (e.g. `definition`), and whether `node-json` returns it for graph-only nodes that have no letter.
7. **Facets:** whether sets carry any facet or kind metadata. If not, keep the name heuristic and make it configurable.
8. **Permissions:** whether any read path lets non-admin viewers see sets. If not, keep the workspace editor-only.
9. **Bulk operations:** whether a newer batch route covers membership writes. As of 2026-12-19, `batch` covers only create-element and add/remove-relationship.

---

## 11. Acceptance criteria

- The split-pane tree shows the superset, the "Superset only (unfiled)" bucket and all sets, nested correctly, with live counts. The facet grouping toggle works.
- Click selects one set. Cmd/Ctrl-click or ∩ builds an intersection, shown with a removable filter bar.
- Each element row shows its name, description and all membership chips. `×` removes a membership and "+ Add to set…" adds one.
- Dragging onto a set adds by default. Alt/Option or the Move pill moves the element out of the active set. There is a keyboard and menu fallback.
- The Unfiled and Conflicts helpers work, and conflicts are marked in the tree and on rows.
- "+ New subset" creates a set under the chosen parent and selects it.
- Every write goes through the graph operations in §4, is read back, and rolls back with a clear message on refusal. Nothing is published to nostr.
- Non-editors can't reach edit controls, and the UI handles 401/403 cleanly.
- Unit and browser tests pass, and lint and build are clean.
