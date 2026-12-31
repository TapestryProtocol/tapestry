# ADR 0001: The Explorer's frame, and every concept with its counts through one graph operation

**Status:** Accepted (Decision 4's Wordmark and Decision 7's two Wordmarks and top bar look superseded in part by ADR 0009)
**Date:** 2026-12-09
**Story:** `engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md`

## Context

Story 1 opens a new page, the Explorer, for an instance's owner and its admins. It adds the page frame (address, role check, top bar, account menu entry, refusal) and the first form of the Concepts table: every concept with a superset, in name order, with three counts that follow D7 and D43 to any depth. Every later story of the book builds on this frame and on these counts. Success measure 3 of the PRD asks that each count equal the rows of that concept's own Sets, Properties and Elements tables, which later stories add.

### What the product has today

- **The product's list of concepts.** `GET /api/concept-graph/summaries` (`src/api/concept-graph/index.js:32-83`) walks `IS_A_SUPERSET_OF*0..5`, counts only elements labelled `NostrEvent` or `ListItem`, and counts the primary property alone as the concept's properties. It matches `:ConceptHeader` only, so a header the nostr import brought in (labelled `ListHeader` alone, ADR graph-operations-foundation/0005) is missing. It joins each json tag node without grouping, so on the local instance it answers 55 rows for 49 concepts. It is public. `test/summaries-element-count.test.js` pins its rule to a duplicate in `ui/src/utils/conceptCounts.js` (ADR graph-curation-ui/0003 and 0004), and AGENTS.md makes it the agents' first orientation call. This is the story's open question 1.
- **The graph operations.** One declaration file under `src/operations/catalog/<group>/` gives a route `GET /api/tapestry/<group>/<name>`, its route-table entry, its /docs entry and its CLI command (`src/operations/index.js`). The central check gates each route (`src/middleware/auth.js:399-405`, with the operation's route-table entry): a visitor gets 401 and a signed-in reader who is neither the owner nor an admin gets 403, each as `{ success: false, error }` with no `code`. The handler's own re-check in `src/operations/http.js:25-44`, which adds the codes `sign-in-required` and `not-allowed`, is a backstop that a browser never reaches. Fourteen reads are built, and none lists concepts. `graph describe-concept` (ADR graph-operations-first-slice/0065, on staging since 2026-12-09) describes one concept. `src/operations/catalog/graph/_walk.js` holds the class-thread walk and its element count (`countOf`, `countElements`), which `list-elements`, `list-misfits` and `describe-concept` share "so the reads can't drift and can't count the same concept two ways". That count takes each element once, leaves out a node with no tapestryKey or the placeholder `{}` (ADR graph-operations-first-slice/0011 Amendment 3), and reports how many the point of view keeps.
- **The read conventions.** `src/operations/reads.js` defines them (ADR graph-operations-first-slice/0011). C1 pages a list in an order that never changes for an item, tapestryKey ascending for nodes, with two exceptions so far, walk and search, each recorded by an amendment to ADR 0011 (Amendments 4 and 5). C2 judges every node by another author through `pov`, the owner's point of view by default.
- **The role.** `GET /api/auth/user-classification` (`src/api/auth/getUserClassification.js`) answers 200 with `classification: 'unauthenticated'` for a visitor, and `owner`, `admin`, `customer` or `guest` with the reader's `pubkey` for a signed-in reader. It decides the owner and the admins from the same two sources as the operations' gate (`BRAINSTORM_OWNER_PUBKEY` and `getAdminPubkeys()`). It answers 500 with `success: false` when it fails. `AuthContext` (`ui/src/context/AuthContext.jsx:46-93`) reads it at mount, but turns a failed read into a signed-out reader (`setUser(null)` at :85 and :89) or a guest (`classData.classification || 'guest'` at :71). It keeps `user` null and `loading` true until `/api/profiles` answers, which reads relays for up to about 11 s. So the product cannot show "The Explorer could not check who is signed in." (X212) from `AuthContext` as it stands. `login()` resolves after its own status check has set `user`, and throws on failure (:161-169).
- **The account menu.** Three menus render the shared `destinationLinks` (`ui/src/config/avatarMenuLinks.js:183-188`): `BrainstormUserMenu`, the menu inside `BrainstormSearch.jsx` and the Tapestry `Header.jsx`. The module's contract says every link is for every signed-in user (:21-24). `BrainstormUserMenu` draws the compact Appearance control and "Sign in with nostr" while `user` is null, loading included (:90-97), puts `SetupAlert` and `TopBarAlert` beside the account button (:230-231), and names the button by the reader's name (`title={displayName}`, :120). It closes only on a click outside it, and its button carries no `aria-expanded`. The menu has no look of its own: its rules read `--bsp-*` roles with dark fallbacks, which only the profile family declares in Light, and the design shell gives it a skin of its own (`.bsd-page .bs-usermenu-*`, `ui/src/styles.css:10106` onward). `BrainstormDesignShell` takes only `children` and `wide`, and has no place for a page name, a web address or a role line.
- **The design system.** The design guide builds the Explorer from the Brainstorm design system: its tokens and type classes, and its Button, Card and Wordmark mounted as they are. None of it is in this repository. Its source is the private repository `NosFabrica/brainstorm-brand`, whose rule for a product is to take its files with `scripts/sync-tokens.sh`, commit what the sync brings, and never define a color of its own. This machine's GitHub account cannot reach that repository today. The product team read the design system from its published page, version 1796703589-7a8c, which is built from that repository. Its `tokens.css` holds the tokens and the type classes (`.h2`, `.body`, `.caption` and others, which are class rules), and `components/bundle.css` holds the product-side tokens, among them the seven role aliases on `:root`. `Button.jsx` and `Card.jsx` style themselves with inline styles that read CSS variables, and import React alone. `Wordmark.jsx` renders an image whose address it builds at run time as `basePath + "assets/logo/wordmark-<variant>.svg"`, with `variant` black or white. The repository already serves Figtree and IBM Plex Mono from `ui/public/fonts` (`ui/src/styles.css:9737-9745`).
- **Appearance.** The look is `<html data-appearance="light|dark">` (ADR appearance-setting/0001, which rejected a `dark` class on the document). A pre-render script in `ui/index.html:20-31`, kept in step with `src/lib/appearance.js` by test/appearance-setting.test.js P2, paints a page family's ground before React mounts. The `design` family paints `#f2f3f0` in Light and `#0e1016` in Dark. `AppearanceContext` removes that hint after the first render, and from then on the design shell keeps its ground with `body:has(.bsd-page)` (`ui/src/styles.css:9758`, `:10023`). `ui/src/main.jsx` imports the app before `styles.css`, so the product's global rules come later in the bundle, among them `a` and `a:hover` (`ui/src/styles.css:35-36`).
- **Addresses.** A GET of any path outside `/api/` and the reserved paths answers the app's page, and the router shows NotFound for a path it has no route for. `/explorer` is free. A path whose segment starts with a dot, or whose last segment ends in a blocked extension, answers 404 before the app (`src/utils/siteTrust.js`).
- **The graph.** On the local instance, one aggregated read-only query that counts sets, properties and elements to any depth for all 49 concepts took 73 ms and 31 ms under PROFILE. That query had no trust test and is not the shape Decision 1 runs. No concept header there has a `tapestryValue`, and every one has a tapestryKey. The story's check figures (92 rows; physics glossary entry 32, 16 and 55; dog 1, 1 and 1) come from the owner's instance, which this machine does not reach.
- **The handles, resolved on the local instance.** `39998:<SBA>:concept-header` is a node labelled `ConceptHeader`, or `ListHeader` for one the nostr import brought in. `superset` is `Superset`. `set` is `Set`. The class thread is `IS_THE_CONCEPT_FOR` (firmware's `CLASS_THREAD_INITIATION`), `IS_A_SUPERSET_OF` (`CLASS_THREAD_PROPAGATION`) and `HAS_ELEMENT` (`CLASS_THREAD_TERMINATION`). `primary-property` is a `Property` node joined to its header by `IS_THE_PRIMARY_PROPERTY_FOR` (`CORE_NODE_PRIMARY_PROPERTY`), and `property` is `Property` joined by `IS_A_PROPERTY_OF` (`PROPERTY_MEMBERSHIP`). A `word` is an element the class thread reaches. Code takes each relationship type through `relAlias` and never through a literal key.

### Constraints

- D3: the Explorer reads and changes nothing. No write transaction, no publish, no relay read by the Explorer's own reads.
- D1 and PRD §7.4: only the owner and admins get in. The server refuses every Explorer read to anyone else. The page's role check chooses what the page shows and is never the guard.
- D2 and open question 6 as drawn: every list reads from everyone's point of view, whoever wrote the node. "Searching as" changes no row and no count.
- Never hardcode the assistant key. Code reaches the story's handles through firmware's relationship names and labels.
- JS without a build step. No new lint, typecheck or test tooling. The node runner has no JSX build of its own and renders `ui/src` components only through `test/helpers/jsxRender.js`, so logic a suite should reach without rendering goes in plain CommonJS under `src/lib/` behind a `@tapestry/*` alias.
- The local `tapestry` container is a live instance with no source mount. Nothing here is checked against it by a write.

## Options considered

The fork that shapes the rest is where the Explorer reads its concepts and counts.

### Option A: a new graph operation, `graph list-concepts`

One read operation lists every concept with a superset, in name order, and on request adds each concept's three counts. It counts elements with `_walk.js`'s `countElements` as it stands, and sets and properties through walks kept in a shared module beside it. The Explorer calls it twice: once for the names, once for the counts.

- Pros. The central check gives the 401 and 403 the refusal needs, and the server refuses everyone else by construction. The route, the route-table entry, the /docs entry and the CLI command come from one file, so nothing is added to `routeAccess.js` or `openapi.yaml` by hand. The element count is the one `list-elements` and `describe-concept` give. Agents read the same counts the page shows (D18: agents use the graph operations). The operations' harness already tests five kinds of caller through the real check.
- Cons. It adds a row to the operations catalog, which another team keeps; the catalog's `orient` row is close in purpose. A list in name order is a third exception to C1, which needs an amendment to ADR graph-operations-first-slice/0011. Two calls per page load.

### Option B: a new route under `/api/concept-graph/`

A route made for the page, such as `GET /api/concept-graph/explorer-concepts`, with an `owner` entry in the route table and an `openapi.yaml` entry.

- Pros. It stays out of the operations catalog. Its shape can follow the page as later stories change the table.
- Cons. Agents get no operation for it, so the counts the page shows have no twin an agent can check. It writes its own count, or becomes the first route outside the operations to call `_walk.js`, a caller that module's promise ("so the reads can't drift") was not written for. It needs a route-table entry, an `openapi.yaml` entry and its own caller tests by hand. A second family of concept routes beside `/summaries` invites a third.

### Option C: change `/summaries` to follow D7, and read the graph from the page

Widen `/summaries` to count to any depth, every element and every property, and have the page read it, or send Cypher from the page through `POST /api/neo4j/query`.

- Pros. No new read.
- Cons. `/summaries` is public, so it cannot refuse a reader or answer 401 when a session ends (X29). Its rule is pinned by two suites and two ADRs and is the agents' first call. `POST /api/neo4j/query` is public too, never answers 401, and runs any text naming the label `Set` in write mode for the owner and admins (OPEN.md row 286), against D3. ADR second-brain/0001 rejected raw Cypher from an owner page for the same reasons.

## Decision

We chose **Option A**. It is the only option where the server refuses every other reader and the element count is shared with the operations that list elements. Its costs are a catalog row and a third exception to C1, which this ADR records in Amendment 6 to ADR graph-operations-first-slice/0011.

### Decision 1: `graph list-concepts`

A new read, `src/operations/catalog/graph/list-concepts.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Rows.** Every node labelled `ConceptHeader` or `ListHeader` that has a tapestryKey other than `{}` and points through the class thread's initiation to a node labelled `Superset`. A header with two json tag nodes is one row. A header with no superset is no row (story 2 adds those). A header with no signed record is a row like any other.
- **Point of view.** The rows are judged by `pov` as C2 asks (`R.trust('h')`), and the answer says how many the point of view kept and left out across the whole list, as `list-elements` does for elements. From everyone's point of view, every row counts.
- **A row.** The node as the read conventions answer one (`R.NODE`: `tapestryKey`, `name`, `address`, `author`, `own`), and `counts` when asked. Its name is the one every read answers, `coalesce(tapestryValue, name)`.
- **Order.** By name from A to Z, compared without case, then by the name as written, then by tapestryKey. A row with no name comes last. The cursor is a keyset over that order, built with `R.encodeCursor` and `R.decodeCursor`, with the scope `R.scopeOf([counts, pov.name])`, so a cursor from the names read is refused by the counts read. This is C1's third exception. A rename between two pages can move a concept to a page already read, so it is missed, or to one still to come, so it shows twice. Adding or removing a concept moves no other row, and every concept whose name does not change is answered exactly once. Amendment 6 to ADR graph-operations-first-slice/0011 records it.
- **Inputs.** `counts` (boolean, default false); `pov` (`R.POV_INPUT`, default owner); `limit` and `cursor` (`R.LIMIT_INPUT`, at most 200; `R.CURSOR_INPUT`). No other input.
- **Counts.** With `counts`, each row carries `{ sets, properties, elements, leftOut }`:
  - `sets`: every distinct node the class thread's propagation reaches from the concept's superset, to any depth, the superset included.
  - `properties`: every distinct node labelled `Property` that reaches a primary property of the concept through `IS_A_PROPERTY_OF` to any depth, the primary property included. A primary property is a `Property` node joined to the header through the primary-property relationship, as `_properties.js` finds it. The walk runs toward the primary property, so it never passes the JSON schema above it. A field of the schema with no property node counts for nothing (open question 22 as drawn).
  - `elements` and `leftOut`: `_walk.js`'s `countElements(read, T, { fromConcept: true, direct: false }, params)`, unchanged, as `kept`, and `seen` minus `kept`. From everyone's point of view `leftOut` is 0.
  - A node with no tapestryKey or the placeholder `{}` counts in none of the three, as the element count already does, because a later table names each of its rows by tapestryKey.
  - A concept with two supersets or two primary properties is counted through each, each node once.
  - Sets and properties are structure, counted whoever wrote them, as `describe-concept`'s sets are (ADR graph-operations-first-slice/0065, DC1). The point of view decides `elements` and `leftOut`.
- **One source for the walks.** The walk to a concept's sets and the walk to its properties live in a new shared module, `src/operations/catalog/graph/_conceptParts.js`, as `_walk.js` keeps the walk to elements: `setsWalk(T)`, `propertiesWalk(R)` and `countParts(read, key)`. `list-concepts` builds its counts on them, and a later Sets or Properties table pages over the same walks.
- **Properties here and in `describe-concept`.** The two reads count properties differently, and the declaration's description says so. `counts.properties` includes the primary property, counts through each of two primary properties, counts a node under two parents or more than 32 levels down, and leaves out a node keyed `{}`. `describe-concept`'s `properties` lists the nodes below the primary property, is null with two primary properties, leaves out tangled nodes and nodes past 32 levels, and keeps a node keyed `{}`. D7 asks for every property node, so the count takes the first rule.
- **Result.** `{ pov, kept, leftOut, counted, concepts, cursor }`, where `pov` is `R.POV` and `counted` says whether `counts` was asked. Refusals: `R.UNKNOWN_POV` and `R.INVALID_CURSOR`.
- **Reads only.** Every statement runs through `graph.read`. Each walk uses `*0..` and aggregates distinct end nodes, and never returns a path, so a loop in the graph ends the walk.
- **Not orient.** The catalog's `orient` adds recent changes and a summary for a newcomer. This ADR does not build it. `orient` can take its concepts and sizes from this read later.

### Decision 2: the Explorer reads names first, then counts, from everyone's point of view

The Concepts table reads in two parts, as B34 names them.

1. **The names.** `GET /api/tapestry/graph/list-concepts?pov=everyone&limit=200`, followed by its cursor until it is null.
2. **The counts.** Once the names are in, `GET /api/tapestry/graph/list-concepts?counts=true&pov=everyone&limit=50`, followed the same way. Each answer's counts go to the rows with the same tapestryKey. A row the counts answer does not hold shows "Not counted" (X40) under the strip, as a failed count does.

Every Explorer read sends `pov=everyone`. No Explorer module reads `PovContext`, so "Searching as" changes no row and no count. The names read and the counts read are separate, so "Try again" after failed counts repeats the counts alone and the names stay (PRD §5.19). "Try again" after a failed names read repeats the names read, then the counts.

### Decision 3: the page's own role check

The Explorer decides what it shows from its own checks of the role, and from nothing else. It starts a check at five moments only: when the page opens, on X212's "Try again", after its own "Sign out", after its own "Sign in", and when an Explorer read answers 403. `AuthContext` never starts a check: it settles late, it gives null when its own read fails, and an old read can set an old user back after a sign-out. A sign-out in another tab, or a switch there to a reader who may not open the Explorer, shows at the page's next graph read as its 401 or 403. A switch there between two keys that may both open the Explorer, or a sign-in there while the page shows no table, shows only after a reload. The logic is a pure module, `src/lib/explorerGate.js`, so a node suite can drive every transition. The gate holds:

- a state: `checking`, `failed`, `signed-out`, `refused`, `owner`, `admin` or `signed-out-during-visit`;
- the pubkey and the classification of the last answered check, or none;
- whether the reader last stood in the page as the owner or an admin: set by an `owner` or `admin` answer, cleared whenever the state moves to `refused`, by a check's answer or by a read's 403;
- the number of the running check, or none, and whether one more waits. The number rises each time a check starts, the waiting check's start included;
- where the page's sign-in stands: none, `login()` pending, or its check waiting or running.

The rules:

- **The start.** The gate starts in `checking` with the first check already running, so no event at mount adds a second check.
- **The check.** One read of `GET /api/auth/user-classification`. `owner` and `admin` with a pubkey enter. Any other classification with a pubkey is `refused`. `unauthenticated` is `signed-out-during-visit` (X29) when the reader last stood in the page as the owner or an admin, and `signed-out` (X26 to X28) otherwise, so a refused reader who signs out gets the refusal's advice to sign in as the owner or an admin. A network failure, a status other than 200, an answer that is not JSON, `success` other than true, a missing classification, or a classification other than `unauthenticated` with no pubkey is `failed` (X212), and "Try again" checks again. The gate holds the answer's pubkey and classification; a failure and `unauthenticated` hold none.
- **What a check shows.** A check that starts while the state is `checking` or `failed` shows X21 alone in the main area, as words, and the top bar shows no role line. Any other check leaves the page as it is until it answers.
- **The table's reads.** No graph read starts before a check passes. The gate starts the names read exactly when the state moves into `owner` or `admin` from any other state. An answer with the same role changes nothing, so no graph read runs again. Apart from that, a names read starts only from the table's own "Try again" after a failed names read (X43, Decision 2), while the state is still `owner` or `admin`; it repeats the names read and then the counts, and starts no role check. The table's "Try again" after failed counts repeats the counts alone. Graph reads run only while the state is `owner` or `admin`; an answer that arrives after the page left those states is dropped.
- **One check at a time.** A check asked for while one runs, at any of the five moments, becomes the one waiting check, never more. The waiting check runs when the first one answers.
- **After the page opened.** An Explorer read that answers 401 moves the page to X29 and drops the held pubkey and classification. One that answers 403 moves it to `refused`, drops the classification, clears whether the reader stood in the page as the owner or an admin, keeps the pubkey so "Sign out" stays, and starts one check, or makes it the waiting check if one runs, so the refusal names whoever is signed in now. The gate reads the HTTP status alone and ignores any `code` in the body. A session that ends, or an admin removed mid-visit, shows at the next read.
- **"Sign out" from the account menu.** The frame gives the menu its own sign-out. It awaits `AuthContext`'s `logout()`, which settles once `POST /api/auth/logout` answers or fails and never throws, and only then checks. No check starts while that request is pending. That check answers `unauthenticated`, so an owner or admin moves to X29 and a refused reader to X26. The gate then holds no pubkey, so the account menu leaves the bar, even if `AuthContext` later sets the old user back.
- **"Sign in" from the page.** The page's own "Sign in" (X28) calls `login()`. It is disabled from the press until the sign-in's check answers, or until `login()` throws, so a second press starts no second sign-in. `login()` resolves only after `AuthContext`'s own status check, its profile read included. When it resolves, the gate starts the sign-in's one check, or makes it the waiting check if a check runs; the sign-in ends when that check answers. That check also covers a sign-in from X29 with the same pubkey. If it fails, the page shows X212. If `login()` throws, the gate starts no check, the product's shared sign-in error (`LoginErrorModal`, which `AuthContext` mounts on every page) reports it, and the page stays as it was.
- This leaves `AuthContext` as it is. A failed read cannot be told apart from a signed-out reader there today, and fixing that for every page is out of this story.

### Decision 4: the frame, at `/explorer/concepts`

- **Address.** A top-level client route `/explorer/concepts` in `ui/src/App.jsx`, outside the `/tapestry` layout, and `/explorer` sends the reader there. The address carries no point of view and no query in this story. Sign-in happens in place (NIP-07), so the address stays as it was and opens the same page afterwards.
- **The frame.** A new `ExplorerFrame` under `ui/src/pages/explorer/`, apart from `BrainstormDesignShell`, which has no place for the page's name, web address or role line. Its top bar reads, left to right: the Wordmark, "Explorer" (X1), the web address as the reader's browser sees it (`window.location.host`) in plain mono text, the role line "Your instance" (X2) or "You are an admin here" (X3), and the product's own account menu. The page has one main heading and one main region.
- **The narrow window.** Below 1024 px the web address leaves the bar and stands as the first line inside the account menu (B23; the 1024 px width is design call 87). When the bar holds no account menu, the web address stays in the bar at every width, so the narrow window hides nothing.
- **The refusal and the other frame states.** A refusal, the check, its failure and X29 show the top bar with no role line, and the main area holds that state alone. {host} is `window.location.host`. {account name} in X24 is the name the account menu shows: the profile's name when `AuthContext` has it, else the first eight characters of the pubkey and "…", as `BrainstormUserMenu` names the reader.
- **When the account menu stands in the bar.** The frame mounts the account menu only while the gate holds a pubkey, and passes it its `user`, `login` and `logout`:
  - `user` comes from one pure function, `menuUser(gate, authUser)`. It is `AuthContext`'s user when its pubkey equals the held one, else `{ pubkey, profile: null }` with the held pubkey. Either way its `classification` is the gate's held one, so the badge, the personal links and the Explorer entry (Decision 6) follow the gate's own answer. An owner whose `AuthContext` read gave `guest` still sees the Explorer entry, and a reader refused after a 403 sees no role and no entry. The owner sees the account button as soon as the check passes, and a refused reader can always sign out, even while `AuthContext` loads or after its own read failed.
  - The frame builds that `user` with `useMemo`, keyed on `AuthContext`'s user and the held pubkey and classification. `BrainstormUserMenu` reads three addresses again for each new `user` object (`ui/src/components/BrainstormUserMenu.jsx:36-64`), so the object changes only when one of those does.
  - `logout` is the frame's own sign-out (Decision 3).
- **No account control while the gate holds no pubkey.** During the first check, on X212, while the reader is signed out, and on X29, the bar holds no account control. This departs from B1, whose top bar keeps the account button on every page, and from B2, whose refusal keeps the account menu in the bar (the guide's Top bar entry repeats it), a look X29 takes on. R3-RefusedSignedOut draws the canvas's plain disc there. The product's own control at those moments is "Sign in with nostr" beside the compact Appearance control. During the check and on X212 nobody knows yet whether the reader is signed in, so it would ask a signed-in reader to sign in, and the Appearance control's three pictograms go against open question 57 as drawn. The main area's "Sign in" (X28) is the way in, and the reader's stored Appearance choice still applies. The owner can overturn this, and it is one place in `ExplorerFrame`.

### Decision 5: the product's own account menu, with six props that default to today

`BrainstormUserMenu` already takes `user`, `login` and `logout` as props, so the frame passes its own (Decision 4). The menu gains six more props. Each defaults to its behavior today, so its other pages do not change:

- `showAlerts` (default true): the Explorer passes false, so no alert sits in the top bar (B1).
- `buttonLabel`: the account button's accessible name. The Explorer passes "Account menu" (X5).
- `searchingAsNote`: a line under "Searching as". The Explorer passes X6.
- `currentKey`: the key of the menu entry for the page in view, drawn as plain text with `aria-current="page"`. The Explorer passes `'explorer'`.
- `headNote`: a line at the top of the open menu, shown below 1024 px only. The Explorer passes the web address.
- `showIcons` (default true): the Explorer passes false, and the menu then shows words alone: no link glyph, no glyph before "Your pins" or "Settings", and no glyph on the Appearance choices. For the last, `AppearanceControl` gains the same prop, default true, and the menu passes it on. The compact form of `AppearanceControl` keeps its glyphs.

On every page the account button also gets `aria-expanded`, and Esc closes the open menu and puts focus back on the button, as `AppearanceControl`'s popover already does (`ui/src/components/AppearanceControl.jsx:71-75`). Both are safe everywhere, so they take no prop.

### Decision 6: one menu entry for the owner and admins

- `avatarMenuLinks.js` gains `EXPLORER_PATH = '/explorer/concepts'` and an entry `{ key: 'explorer', icon: '🔭', label: 'Explorer', to: EXPLORER_PATH, audience: 'owner-or-admin' }` right after "Tapestry Dashboard". On the product's other pages it carries a glyph as its siblings do. On the Explorer `showIcons` hides it.
- It also gains a pure `destinationLinksFor(classification)`, which drops an entry marked `audience: 'owner-or-admin'` unless the classification is `owner` or `admin`. The module keeps no imports.
- All three menus render `destinationLinksFor(...)` with the reader's classification in place of `destinationLinks`.
- Hiding the entry changes the shared module's contract (`avatarMenuLinks.js:21-24`) that every link it holds is for every signed-in user. The contract now reads: every link is for every signed-in user, except an entry marked with an audience, which is hidden from everyone else. A link that leads only to a refusal tells a reader nothing, so the Explorer's entry is hidden. The disabled form stays the rule for "My Assistant's Profile", whose reader can act on it. The Tapestry menu's Settings is already shown by role, outside the module.

### Decision 7: the design system, taken unchanged and kept to the Explorer

- **The files.** `ui/src/pages/explorer/ds/` holds the design system's files the Explorer uses, as the design system publishes them: `tokens.css`, `bundle.css`, `Button.jsx`, `Card.jsx` and `Wordmark.jsx`, with a `SOURCE.md` naming where they came from and the version. The two wordmark images, `wordmark-black.svg` and `wordmark-white.svg`, go under `ui/public/explorer-ds/assets/logo/`, where `Wordmark` finds them with `basePath="/explorer-ds/"`; `SOURCE.md` names them too. Nothing in these files is edited by hand. They come from `NosFabrica/brainstorm-brand` through its `scripts/sync-tokens.sh` when the implementer can reach it. Until then they come from the design system's published page at version 1796703589-7a8c, the version the design guide used, and a ledger row asks for the sync.
- **No page imports `ds/tokens.css` or `ds/bundle.css`.** Their rules would reach every page.
- **The script.** `scripts/explorer-tokens.js` reads the two stylesheets in `ds/` in the order the design system loads them (`tokens.css`, then `bundle.css`, so a later value wins, as on a page that mounts the components; row 24 of the guide's table of gaps in the design system rests on that order) and writes `ui/src/pages/explorer/explorer-tokens.css`:
  - every custom property, re-keyed from `:root` to `.explorer`, and from the design system's `.dark` to `:root[data-appearance="dark"] .explorer`; the seven role aliases come with them and follow Dark there, so no file declares them again;
  - the six type classes the guide uses (`h2`, `h4`, `body`, `body-small`, `caption`, `mono`), unchanged, each scoped as `.explorer .h2` and so on;
  - the page ground, `body:has(.explorer)` and `:root[data-appearance="dark"] body:has(.explorer)`, painted with the value of `--surface-page` that the script resolves for each look, as the design shell paints its own (`ui/src/styles.css:9758`, `:10023`). This is the one rule the Explorer loads outside `.explorer`, and it reaches only a page that holds `.explorer`;
  - no `@font-face`: the product's own Figtree and IBM Plex Mono serve.
  Its output is committed, and a node suite checks that the script's output equals the committed file and that the seven role aliases stand on `.explorer`.
- **The Explorer's own tokens.** The tokens the design guide adds for sizes the design system does not name (its second block under "Design tokens") sit in `explorer-own-tokens.css` under `.explorer`.
- **Mounted pieces.** The page mounts `Button`, `Card` and `Wordmark` from `ds/` as they are. The top bar mounts two Wordmarks, `variant="black"` and `variant="white"`, and CSS shows one per look. If a piece needs a module or a file the repository lacks, the implementer stops and raises it, and builds no stand-in.
- **Hand-built pieces.** The table card, the skeleton with its caption, the failure panel, the block for nothing to show, the refusal, the top bar and the skin of the account menu are built in `explorer.css` from tokens alone, under `.explorer`. The few literal values design call 78 allows (a skeleton bar's width, a column's share of a table) are the only literals. No piece moves (design call 35).
- **The account menu's skin.** `explorer.css` styles the product's menu inside the Explorer through `.explorer .bs-usermenu-*` and `.explorer .bs-appearance*` rules, as the design shell's skin does on its pages, and follows the guide's entry for the account menu: a 320 px floating card on `--surface-card` with a 1 px `--text-muted` edge in Dark, `--border-hairline` lines between groups, links in `--text-link`, the current entry in the body color, 44 px entries, the account button as the guide's top bar draws it (a 44 px disc in `--surface-muted` with a 1 px `--text-muted` edge, filled by the reader's picture when there is one; otherwise the product's letter stands on the disc in `--text-body`, hidden from assistive technology like the picture, so the button's name stays X5), no transition, and the guide's stacking token for a menu. No other caller of the menu changes.
- **The root.** `.explorer` sets the page's defaults from tokens: `background: var(--surface-page)`, the body color, `font-family`, weight and tracking as the guide says they stand on the root, `min-height: 100vh`, and `color-scheme` per look. Focus shows as the guide's 2 px outline in `--text-link`, 2 px off the control, on `.explorer :focus-visible`.
- **Specificity.** `styles.css` comes after the Explorer's stylesheets in the bundle, so every Explorer rule has to outrank the product's globals by specificity. Each Explorer link rule sets its own `:hover` color, so the product's `a:hover` cannot paint an Explorer link.
- **Appearance.** The Explorer follows `<html data-appearance>` through CSS alone and puts no class on the document. `/explorer` joins the `design` family of the pre-render script, in `src/lib/appearance.js` (`DESIGN_SHELL_PATH_PREFIXES`) and the matching list in `ui/index.html`, so the ground is painted before React mounts. The design family's colors differ slightly from the Explorer's `--surface-page` (`#f2f3f0` against `#f3f3f1` in Light, `#0e1016` against `#0b0f19` in Dark) for the moment before the page mounts, and that is accepted.

### Decision 8: the words live in one module

`src/lib/explorerWords.js` holds every string this story shows, by its id in the words file: K1, CP1, X1 to X3, X5, X6, X21, X212, X22, X24 to X29, X33's "Try again", X40's "Not counted", X43, X85, X86, L16, and B34's "the counts". Small functions fill the placeholders. The pages take their words from it, and a node suite compares it with `product-team/guides/tapestry-explorer-design-words.md`, so a string cannot drift from the words file. The same suite checks that the label of the `explorer` entry in `avatarMenuLinks.js` equals "Explorer", its entry in B1 (the account menu's entries, section 6.3 of the words file), since that module keeps no imports.

## Consequences

- **Enables.** Every later story starts from a frame that refuses correctly, reads through the operations and follows Appearance. The walks to a concept's sets, properties and elements each live in one shared module, so the Sets, Properties and Elements tables of later stories page over the same walks the counts use, and success measure 3 holds through that one source. Agents get `graph list-concepts` with the counts the page shows.
- **Open question 1 is answered.** The Explorer's counts follow D7 and D43 through a new read. `/summaries` keeps its rule, its five-level bound and its doubled rows, its tests and its place in AGENTS.md.
- **A node with no tapestryKey is left out.** On an instance where the tapestry-keys migration has not run, a concept whose header has no tapestryKey is no row at all, and a set, property or element with none counts for nothing. This narrows the story's "every concept with a superset" to every keyed one, as every operation read already does, and is accepted at this gate. On an instance where the migration has run, every node has a key.
- **Three properties counts disagree on purpose.** `graph list-concepts`, `graph describe-concept` and `/summaries` each give a concept's properties by a different rule (Decision 1). The declaration says how, so an agent can reconcile them.
- **The cost of a counts page grows with its rows' class threads.** `limit` bounds the rows. The work grows with their class threads: a nested concept's elements are walked again under each concept above it, and each element pays the trust test's lookup even from everyone's point of view. ADR graph-operations-first-slice/0065 measured the element count at 369 ms warm for a concept of 202,000 elements. This ADR sets a bound: a counts page of 50 rows that holds a concept of 200,000 elements and the two concepts above it answers within 2 s warm on the measurement container. If it does not, the Implementer picks the fallback by what the measurement shows. When the walks to sets and properties cross the bound, they move into one statement over the page's rows. When the walk to elements crosses it, the counts limit goes down, to 10 rows at the lowest. If neither brings the page under the bound, the Implementer stops and brings the figures back to the owner.
- **The check figures are confirmed by hand.** 92 rows and the figures for physics glossary entry and dog come from the owner's instance. The gate cannot pin them, because a count must not be pinned as a literal from a live graph. The review confirms them on the owner's instance with the owner.
- **The shared menu module's contract changes** (Decision 6): an entry may carry an audience, and the Explorer's is the first.
- **`BrainstormUserMenu` gains six props and `AppearanceControl` one**, each defaulting to today. On every page the account button gets `aria-expanded`, and Esc closes the menu.
- **X29 takes the account menu out of the bar.** The Explorer's gate holds no pubkey on X29, so its bar shows no role line and no account control. `AuthContext` does not learn that a session ended, so the product's other pages still show the account until the reader signs in again or reloads. A shared handler for a session that ends is a later piece of work for every page.
- **A switch in another tab between two accounts that may both open the Explorer goes unseen until a reload.** No Explorer read answers who the reader is, so the gate cannot tell. Until then the role line and the account menu name the earlier reader, and the menu's "Sign out" ends the session the browser now holds.
- **A signer that never answers keeps "Sign in" off.** If the reader's signer leaves its prompt open forever, `login()` never settles, and the page's "Sign in" stays disabled until the reader closes the prompt or reloads.
- **The page still reads profiles through `/api/profiles`.** The product's own account menu reads the house point of view's profile there, and `AuthContext` reads the reader's. Both can reach relays, on every page. The Explorer's own reads touch no relay.
- **The design system's files arrive without the sync.** Until someone with access runs the brand repository's sync, they come from the published page and say so. The ledger row stays open until the sync replaces them.
- **Calls the owner may overturn.**
  - The bar with no account control while the gate holds no pubkey (Decision 4) departs from B1 and B2. It is one place in `ExplorerFrame`.
  - The 2 s bound on a counts page (above) is this ADR's own figure; the PRD sets no speed.
  - The 1024 px width at which the web address moves into the account menu is design call 87, which the owner has not confirmed (B23).
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

The branch took `origin/staging` in at Architecture, so `_walk.js`'s `countElements` and `graph describe-concept` are on it.

**Server**

- `src/operations/catalog/graph/list-concepts.js`: the declaration of Decision 1. Use `R.POV_INPUT`, `R.resolvePov`, `R.trust`, `R.trustParams`, `R.LIMIT_INPUT`, `R.CURSOR_INPUT`, `R.scopeOf`, `R.encodeCursor`, `R.decodeCursor`, `R.pageOf`, `R.nodeColumns('h')` and `R.nodeOf`. Elements through `countElements` and `types()` from `./_walk`, unchanged. The primary-property and membership relationship types through `rel()` from `./_concepts`.
- `src/operations/catalog/graph/_conceptParts.js`: `setsWalk(T)`, `propertiesWalk(R)` and `countParts(read, key)` (Decision 1). Its name starts with `_`, so the loader skips it.
- `engineering-team/decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md`: Amendment 6, appended at this gate and committed with this ADR.
- `src/operations/reads.js`, the C1 paragraph, and `docs/GRAPH_OPERATIONS_CATALOG.md`, the Paging bullet: name three exceptions, the third this read's name order. The catalog also gains the row in §1 Graph reads and its counts in "At a glance". Grep the BIBLE and the docs for the number of operations and graph reads, and update each.
- No change to `src/middleware/routeAccess.js` or `src/api/openapi.yaml`: both come from the declaration.
- No change to `/api/concept-graph/summaries`, `ui/src/utils/conceptCounts.js` or their suites.

**Shared logic, testable by node (plain CommonJS, no requires)**

- `src/lib/explorerGate.js`: Decision 3 and the menu's user. The gate is a plain value, and each transition is a pure function that returns the new gate. A check starts exactly when the gate's check number rises:
  - `initialGate()` gives the start: `checking`, the first check running;
  - `classify(status, body, parseFailed)` reads one answer; a network failure passes a null status;
  - `onCheckDone(gate, number, answer)` applies it, ends the sign-in whose check this was, and starts the waiting check; an answer whose number is not the running check's changes nothing;
  - `onTrigger(gate, reason)` takes X212's "Try again" and "Sign out"; the table's "Try again" never reaches the gate;
  - `onSignInStart(gate)` marks `login()` pending; `onSignInEnd(gate, ok)` with `ok` true starts the sign-in's check or makes it the waiting one, and with `ok` false ends the sign-in and starts none;
  - `onReadStatus(gate, status)` takes a 401 or 403, and starts the 403's check;
  - `opensTable(before, after)` is true exactly when the state moves into `owner` or `admin` from another state;
  - `menuUser(gate, authUser)` gives the account menu's user (Decision 4), or null when the gate holds no pubkey.
  The page holds the gate in a reducer and keys the effect that sends the check request on the gate's check number alone. Any other change of the gate during a check neither drops nor sends the request again. The effect's cleanup drops an answer that arrives after the number changed or the page unmounted.
- `src/lib/explorerConcepts.js`: the table's states (names reading, failed, empty, in; counts pending, failed, in), the merge of counts onto rows by tapestryKey, and a count's text (`toLocaleString('en-US')`, 0 as "0").
- `src/lib/explorerWords.js`: Decision 8.
- Each gets an alias named after its file (`@tapestry/explorerGate`, `@tapestry/explorerConcepts`, `@tapestry/explorerWords`) and a `build.commonjsOptions.include` entry in `ui/vite.config.js`, as `@tapestry/appearance` has. `test/helpers/jsxRender.js` then resolves them as they are.

**UI**

- `ui/src/App.jsx`: routes `/explorer/concepts` (the page) and `/explorer` (sends to it).
- `ui/src/pages/explorer/`: `ExplorerPage.jsx` (the gate and the states), `ExplorerFrame.jsx` (top bar, main region, when the menu stands), `ConceptsTable.jsx`, `Refusal.jsx`, `FailurePanel.jsx`, `Skeleton.jsx`, `NothingToShow.jsx`, `explorer.css`, `explorer-tokens.css` (written by the script), `explorer-own-tokens.css`, and `ds/` (Decision 7).
- `ui/public/explorer-ds/assets/logo/`: the two wordmark images.
- `ui/src/components/BrainstormUserMenu.jsx`, `ui/src/components/AvatarMenuLink.jsx` and `ui/src/components/AppearanceControl.jsx`: Decision 5. `AvatarMenuLink` draws a current entry as text with `aria-current="page"`, and drops its glyph when told to. `AppearanceControl`'s `showIcons` reaches its radio group, which then leaves out each choice's glyph.
- `ui/src/config/avatarMenuLinks.js`: Decision 6. `ui/src/pages/BrainstormSearch.jsx` and `ui/src/components/Header.jsx` render `destinationLinksFor(...)`.
- `src/lib/appearance.js` and `ui/index.html`: `/explorer` in the `design` family.
- `scripts/explorer-tokens.js`: Decision 7. It reads `ui/src/pages/explorer/ds/` and writes `ui/src/pages/explorer/explorer-tokens.css`, and nothing else.
- A ledger row under `ledger/`: sync the Explorer's design system files from the brand repository.

**States, as the page shows them**

| Part | Reading | Failed | Nothing to show |
|---|---|---|---|
| Role check | X21 as words, no bars, no role line | X212 with "Try again" | the refusal (B2): X22, X24 and X25 when signed in; X26 to X28 when signed out |
| Signed out during a visit | not possible | X29 with "Sign in" (X28) alone in the main area; the top bar shows no role line and no account control (Decision 4) | not possible |
| Concepts, names | X85 over five still skeleton rows | X43 with "the concepts of this graph", in the table's card, with "Try again" | L16 with "this graph" |
| Concepts, counts | one still 32 by 12 px bar in each count cell | "Not counted" (X40) in each cell, under a strip X43 with "the counts" and "Try again" | 0 as "0" |

No failure in this story carries "Show details". PRD §5.19 keeps that button to the page that cannot read the graph (P15), a later story. Reading captions are announced as a status. Failure panels are announced as an alert. Bars are hidden from assistive technology.

**Testing seams for Phase 3.**

- The operation runs in the operations harness with its five callers and a seeded graph (`test/helpers/`), including: a chain of sets deeper than five; a property tree three levels deep; a property node under two parents; two primary properties; an element in two sets of one concept; an element under a nested concept; nodes with no tapestryKey; a `ListHeader`-only header with a superset; a header with no superset; a header with two json tag nodes; elements and a header by an author the owner does not score; a rename between two pages. Caller tests check the visitor's 401 and the stranger's 403 by status.
- The gate's transitions run under node, among them:
  - an ordinary visit makes one check, whenever `AuthContext` settles;
  - a failed first check, then "Try again": X21, then the answer; one that answers `unauthenticated` gives X26;
  - "Sign out" on an owner's page: X29 after one check, and no account menu after it;
  - "Sign out" on a refusal: X26;
  - "Sign out" whose check fails, then "Try again" answering `unauthenticated`: X29;
  - a sign-in from X26 with a new pubkey, and from X29 with the same pubkey: one check each, and `opensTable` true once;
  - a sign-in whose end comes while a check runs: it ends when the waiting check answers;
  - `login()` throws: no check, the page unchanged, "Sign in" enabled again;
  - a trigger while a check runs: one waiting check, never two; the waiting check's start raises the check number, and a 401, a 403, a trigger or a sign-in step during a check leaves it as it is;
  - an answer with a stale check number: no change;
  - a 403 while the sign-out check runs: `refused`, then one waiting check;
  - a 401 while the sign-out check runs: X29, and the check's answer keeps X29;
  - an admin's page, then a read's 403: `refused`, the pubkey held, no classification, the flag cleared, and one check whose answer names the reader; if that check answers `unauthenticated`, X26;
  - a failed names read, then the table's "Try again" while the state is `owner`: one names read and no role check;
  - `opensTable` is false for an answer with the same role, and true from X29 or a refusal to `owner`.
- The UI pieces render under `test/helpers/jsxRender.js`, among them the frame:
  - with `AuthContext`'s user classified `guest` while the gate holds an owner, the menu shows the Owner badge and the Explorer entry, and after a read's 403 it shows neither;
  - with `AuthContext` loading or holding null and the gate holding an owner, through the gate's pass, the names and two counts pages, each of the menu's three reads runs once.
  - "Sign out" on an owner's page with the logout request held open: no role check goes out until it answers, then one check, X29, and no account menu;
  - X29 reached through a 401 during the sign-out check, then "Sign in" whose `login()` resolves while that check runs: a second role check goes out after the first answers, and "Sign in" is enabled again after it;
  - a 401 or a sign-in start while a check runs sends no extra role check.
  The token script's output and the words module are checked under node.
- A browser run with every `/api` route mocked covers, by hand, in Light and in Dark: each state of the table, the refusals, the open account menu, the closed account button with no picture, both wordmarks, and the page ground after mount on a short state such as X21.
- The counts are measured on a throwaway `neo4j:5.26` container at implementation, for one counts page of 50 rows that holds a concept of 200,000 elements and the two concepts above it. The walk to elements and the walks to sets and properties are timed apart, each cold and warm, so the bound in Consequences can pick the fallback. The figures go into a Measured section here.

## Amendment 1 (2026-12-09, at Implementation): what the build settled

The build found four places where the built page departs from this ADR's text. The owner ratifies them at the gate into Review.

*Note, 2026-12-09, at review round 2:* the gate into Review passed with no ratification of this amendment. The owner ratified Amendments 1 and 2 together at the gate after review round 2, on 2026-12-09.

1. **The table card is the design system's `Card`.** Decision 7 lists the table card among the hand-built pieces, and its Mounted pieces bullet says the page mounts `Card`. This story has no other card, and the test plan's S6 asks a page file to import `ds/Card`. So the table card's outer element is `Card` from `ds/`, as published, with the class `explorer-table-card`. The page passes it no `interactive`, so the card shows no hover. Its own values (the large radius, the hairline edge, the card ground and the small shadow) are the values the guide gives the table card. Everything inside the card stays hand-built in `explorer.css`: CP1, the status caption, the skeleton, the failure panel, the block for nothing to show, the strip and the table. Decision 7's list of hand-built pieces now opens with "the table card's contents".
2. **A concept with no name shows X84 in its name cell.** Decision 1 answers such a concept last, with a null name. The words file gives a node with no name a worked-out name (W7) and the caption X84, and W7 holds no worked-out name for a concept header. So the row header shows X84, "no name of its own", alone, in the caption's type. X84 joins Decision 8's list. A worked-out name for a concept header is a gap in the words file, and the book's close carries it back to the product team.
3. **`aria-expanded` and Esc reach the pages that mount `BrainstormUserMenu`.** Decision 5 and Consequences say "on every page". The product has two more account menus, the one inside `BrainstormSearch.jsx` and the Tapestry `Header.jsx` (Context). This story changes only which entries they show (Decision 6), and their buttons stay as they are. Decision 5's last paragraph and its line in Consequences now read "On every page that mounts `BrainstormUserMenu`". The same behavior for the other two menus is later work.
4. **The counts measurement ran on a Neo4j installed on the implementer's machine.** The Implementation notes name a throwaway `neo4j:5.26` container. Docker on that machine could not create one, so the owner chose the machine's own Neo4j 2026.01.4 Community. The Measured section below holds the figures. A warm page answers within the 2 s bound, so no fallback applies, and the counts limit stays at 50.

## Measured

The runs took place on 2026-12-09 on the implementer's machine, an Apple silicon desktop, under Neo4j 2026.01.4 Community with its own data folder and HTTP off. As in ADR graph-operations-first-slice/0065's container, bolt listened on 127.0.0.1 only, auth was off, the heap held 768 MB and the page cache 384 MB. It carried the setup's constraints and indexes (`setup/neo4jConstraintsAndIndexes.sh`) and the tapestry-keys migration's rule `tapestry_key` and index `tapestry_node_uuid`. The implementer removed the server and its data after the runs.

A script wrote the graph by Cypher, with the labels, relationship types and properties the three walks and the row statement read. The graph holds 92 concepts, each with a superset, 0 to 3 sets, 1 to 9 property nodes and a JSON schema. cat holds 202,000 elements, placed as ADR 0065 placed its 202,000: 150,000 under the superset, 2,000 more there by an author with no score, 30,000 in a set and 20,000 in a set under that one. Each element has a json tag node. mammal's superset holds cat's, and animal's holds mammal's, so their walks reach 202,500 and 202,800 elements. The other 89 hold 1 to 2,790 elements of their own. The runs used two sizes of the NostrUser index. First it held 855 entries, the count on the owner's instance on 2026-12-08. Then it held 250,000, the size of an instance that holds a web of trust. With 855 NostrUsers the graph held 529,117 nodes and 528,180 links; with 250,000, it held 778,262 nodes and the same links.

A second script ran `graph list-concepts`' own `run` with `counts`, `pov=everyone` and a limit of 50, and timed each statement the page sends through `graph.read`. A page sends 152 statements: the total, the page, and three walks for each of its 50 rows. The first page by name holds animal, cat and mammal. Every run answered cat 202,000, mammal 202,500 and animal 202,800 elements. Cold is the first run after a restart of the server, which empties its page cache, its query plans and its JIT; the machine's file cache stays. In a cold page, of the three walks that reach 200,000 elements, only animal's runs cold, since mammal's and cat's run on what it loaded. The other 47 rows' walks to elements run cold too.

| The page, in ms | 855 NostrUsers | 250,000 NostrUsers |
|---|---|---|
| Cold | 3,158 | 2,914 |
| Warm, three runs | 1,507 · 1,452 · 1,443 | 1,763 · 1,666 · 1,641 |
| Warm third run: walks to elements | 1,318 | 1,512 |
| of which animal · mammal · cat | 402 · 400 · 398 | 461 · 460 · 456 |
| of which the other 47 rows | 117 | 135 |
| Warm third run: walks to sets · to properties | 65 · 53 | 67 · 56 |
| Warm third run: the total and the page statements | 5 | 5 |

The cold page at 855 NostrUsers spent 2,200 ms on the walks to elements (animal 1,129, mammal 401, cat 417, the other 47 rows 254), 238 on the walks to sets, 179 on the walks to properties, 298 on the total and 238 on the page statement.

The walks timed apart, at 855 NostrUsers:

| Walks | Cold, ms | Warm, three runs, ms | Database hits |
|---|---|---|---|
| cat's walk to elements, alone | 2,029 | | 1,010,029 |
| The walks to elements of animal, mammal and cat | | 1,318 · 1,230 · 1,205 | animal's: 1,014,068 |
| The 100 walks to sets and to properties of the first page | 667 (sets 420, properties 241) | 118 · 93 · 82 | cat's: sets 22, properties 47 |

ADR 0065 counted 1,010,046 database hits for its count over the same 202,000 elements, from the owner's point of view, which kept 200,000. This run counted 1,010,029 from everyone's, so the two graphs walk alike.

**What the figures settle.** A warm page answers within 2 s at both sizes of the NostrUser index, so no fallback applies and the counts limit stays at 50. The walks to elements take nine tenths of a warm page. Each concept whose class thread reaches 200,000 elements costs about 400 ms at 855 NostrUsers and 460 ms at 250,000. At 250,000 NostrUsers the page has 237 to 359 ms to spare, so a page that holds one more such concept crosses the bound. A cold page crosses it at both sizes. The bound covers a warm page. The figures come from Neo4j 2026.01.4 on one desktop. The runs measured neither Neo4j 5.26, which production runs (5.26.10, installed in the `tapestry` image), nor a server's hardware.

## Amendment 2 (2026-12-09, at review round 1): the round's fixes

Review round 1 (`engineering-team/reviews/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md`) found that the account menu's Esc departs from Decision 5. The review named two fixes, and the Architect chose one. The owner ratified this amendment with Amendment 1 at the gate after review round 2, on 2026-12-09. A PASS from round 2 needed that ratification. Review round 1 asked the owner to ratify both amendments at the gate into round 2, and round 2 began with no ratification of either.

1. **Esc puts focus back on the account button only from inside the menu, from the page body or from nowhere.** Decision 5 says Esc closes the open menu and puts focus back on the button, as `AppearanceControl`'s popover does. With Amendment 1 item 3, Decision 5's last paragraph now reads: "On every page that mounts `BrainstormUserMenu` the account button also gets `aria-expanded`, and Esc closes the open menu. Esc puts focus back on the button when focus sits inside the menu, on the page body or nowhere, and leaves focus where it is otherwise. Both are safe everywhere, so they take no prop."

   The built menu closes on every Esc. No handler closes the menu when focus leaves it, so a keyboard reader who tabs past "Sign out" leaves the menu open; their Esc then keeps their place on the page. An Esc meant for another floating thing keeps that thing's focus. The page body counts with nowhere, since a press of the account button in WebKit opens the menu and leaves focus on the body. The other fix, focus back on every Esc, would pull a reader who tabbed past the menu back to the top bar. Menu tests pin the three cases: U3 from inside the menu, U6 from a button beside it, and U7 from the page body and from nowhere.

The round's other findings change no decision:
- Four tests pin behavior that Amendment 1 item 2 and the story's Deviations record: a concept with no name on the page (X84, Amendment 1 item 2), counts that fail on a later page, a name that is the empty string, and an empty graph that sends no counts read.
- The story's Deviations name two departures from the design guide that the review found unrecorded. While a sign-in is pending, the mounted `Button` draws the filled "Sign in" at half opacity, which Decision 7 leaves as the design system publishes it. A failed part shows its title and "Try again" alone, as the B34 rows draw it, where the guide's failure panel asks for two sentences more. Both go to the book's close for the product team.
- The story's Evidence records the browser run's four missing items in Light and in Dark: the closed account button with no picture, the bars in the count cells, the focus outline and the one filled button.

Review round 2 found two of round 1's tests weaker than they claimed, and one case that no test covered. The fixes change no decision. U6 now focuses a button the test renders beside the menu. A new test, U7, covers Esc from the page body and from nowhere. P37 holds the first page of the counts read that "Try again" sends, so its check that rows keep their counts runs before any page of that read answers.

## Out of scope

- The rest of the Concepts table (Sits under, headers with no superset, filters, the total line, sorting, the filter box, paging, the description): story 2 of this epic. Whether story 2 sorts by a count on the server or in the page is its own decision.
- Any change to `/summaries`, its duplicate in `ui/src/utils/conceptCounts.js`, or AGENTS.md's orientation calls.
- A failed-check state in `AuthContext`, a shared handler for a session that ends, and the menu's sign-in button while it loads, for the product's other pages.
- `graph orient`, and page statements for a Sets or Properties table.
- The page that cannot read the graph (P15) and the not-found page (P14): later stories.
- Privacy of the graph (open question 45) and shared deployments (open question 48).

## Amendment 3 (2026-12-31, story security-auth-exposure #37): a good sign-out loads the page again

Decision 3 has the frame check the role once `logout()` settles. Since story security-auth-exposure #37, `logout()` loads the
page again when the server has ended the session, and doesn't settle then. The loaded page opens with its first check, so an
owner, an admin and a refused reader all see X26, or on a private instance the server's sign-in page.

`logout()` settles only after a sign-out that isn't known to have worked. The frame's check then asks whether the reader is
still signed in: X29 or X26 when the session did end and only its answer was lost, and no change when it stands. A private
instance answers a visitor's check with 401 and not with `unauthenticated`, so the gate now reads a 401 as signed out too.

When that check fails, the page stays as it was, with its account menu, so the reader can press "Sign out" again. This
replaces X212 there. The gate needs no new field for it: a check that fails while the gate holds a classification changes
nothing. A read's 403 drops the classification, so the failure of the check it starts still shows X212. The exception is a
check that waited for another one: it starts on what that one has just answered, and its failure keeps that.
