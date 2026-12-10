# Test Plan: Story 1 of tapestry-explorer-read: Open the Explorer and see every concept

**Story:** `engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md` (Amendment 6 to `engineering-team/decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md`)
**Date:** 2026-12-09

Every suite here is stack-free. The operation runs through `test/helpers/operationsHarness.js` over a hand-built graph, the pure modules run under node, and the UI renders through `test/helpers/jsxRender.js` with every request stubbed. No test reads a live graph, sends a request off the machine, or writes into the repository.

## Names this plan fixes

The ADR names the modules and their functions. It leaves the names below open, and a test cannot be written without them. The Implementer builds to these names.

**The gate, `src/lib/explorerGate.js`.** The gate is a plain object with these fields:

| Field | Values | What it holds (ADR Decision 3) |
|---|---|---|
| `state` | `'checking'`, `'failed'`, `'signed-out'`, `'refused'`, `'owner'`, `'admin'`, `'signed-out-during-visit'` | The state. `'checking'` is the state in which the page shows X21. |
| `pubkey` | a hex string or `null` | The held pubkey. |
| `classification` | a string or `null` | The held classification. |
| `stood` | `true` or `false` | Whether the reader last stood in the page as the owner or an admin. |
| `checkNumber` | a whole number | The number of the latest check started. It is 1 at the start, rises by 1 each time a check starts, and never falls. A check starts exactly when it rises. |
| `checkRunning` | `true` or `false` | Whether a check runs. While it is true, the running check is the one numbered `checkNumber`. |
| `checkWaiting` | `true` or `false` | Whether one more check waits. |
| `signIn` | `'none'`, `'pending'`, `'waiting'`, `'running'` | Where the page's sign-in stands: none, `login()` pending, its check waiting, its check running. |

- `onTrigger(gate, reason)` takes `reason` `'try-again'` (X212's "Try again") or `'sign-out'` (the frame's own sign-out, after `logout()` settles).
- `classify(status, body, parseFailed)` returns an answer the tests treat as opaque. They pass it to `onCheckDone` and read the gate that comes back.
- The page shows "Sign in" (X28) disabled while `signIn` is other than `'none'`.

**The words, `src/lib/explorerWords.js`.** It exports `{ WORDS, FILLS, fill }`:

- `WORDS` is keyed by the words file's ids. Each value keeps the words file's string exactly, braces included (`{host}`, `{account name}`, `{name}`, `{graph}`):
  - `K1`: `{ kind, title }`, the kind line and the title;
  - `CP1`, `X1`, `X2`, `X3`, `X5`, `X6`, `X21`, `X212`, `X22`, `X24`, `X25`, `X26`, `X27`, `X28`, `X29`, `X43`: strings;
  - `X33`: "Try again", the first string of X33; `X40`: "Not counted", the first string of X40; `X85`: the first string of X85;
  - `X86`: the first four headings, in order;
  - `L16`: `{ title, body }`.
- `FILLS` is `{ concepts, counts, graph }`: "the concepts of this graph" (X85's first string without "Reading " and the closing "…"), "the counts" (B34) and "this graph" (L16's first fill).
- `fill(template, values)` replaces each `{slot}` with `values[slot]`, and throws when a slot has no value. X24 fills as `fill(WORDS.X24, { 'account name': name })`.

**The table helpers, `src/lib/explorerConcepts.js`.** It exports at least:

- `countText(n)`, a count as the table shows it: `n.toLocaleString('en-US')`, so 0 is "0" and 29320 is "29,320".
- `mergeCounts(rows, answerRows)`, which returns a new array in the order and length of `rows`. A row whose tapestryKey an answer row holds gets that row's `counts`. Any other row comes back unchanged. Answer rows with no match are ignored, and neither input changes. Merging page after page therefore keeps every page's counts.

The tests reach the table's states (names reading, failed, empty, in; counts pending, failed, in) through the page, wherever the module keeps them.

**The token script, `scripts/explorer-tokens.js`.** It exports `buildExplorerTokens({ tokensCss, bundleCss })`, which returns the text of `explorer-tokens.css`. It writes the file only when run as a program (`require.main === module`). No test runs it as a program.

- It re-keys custom properties declared on `:root` to `.explorer`, and those on `.dark` to `:root[data-appearance="dark"] .explorer`. A selector list such as `:root, [data-theme="dark"]` re-keys through its `:root` member. A rule whose selectors hold neither `:root` nor `.dark`, such as `[data-theme="light"]`, `*` or `body`, gives no custom property. So no `[data-theme` reaches the output.
- Only custom properties re-key. A declaration on `:root` or `.dark` that is not a custom property, such as `bundle.css`'s `color-scheme`, is left out, because `explorer.css` sets `color-scheme` per look on `.explorer` (Decision 7, "The root").
- **These two bullets settle a gap in Decision 7**, which does not say what the script does with the `[data-theme]` blocks of the design system's `tokens.css` or with a declaration that is not a custom property.

**The page and its pieces.**

- `ui/src/pages/explorer/ExplorerPage.jsx` has a default export, a component with no props. It reads `useAuth()` from `context/AuthContext` and nothing from `context/PovContext`.
- The page sends the role check as `GET /api/auth/user-classification`, and the table's reads as `GET /api/tapestry/graph/list-concepts` with the query of ADR Decision 2.
- The page imports `Button`, `Card` and `Wordmark` from `./ds/`. The render suites stub those three by key (`pages/explorer/ds/Button` and the rest), so the tests do not depend on how the design system draws them. The stubs keep `onClick`, `disabled` and `children`, and record `variant`; a `Button` with no `variant` counts as `'primary'`, the design system's default.
- The frame's root element carries the class `explorer`. The top bar is everything outside the one `main` element.

**Harness changes in this commit.** `test/helpers/jsxRender.js` gains what React does and the harness did not, so a correct page cannot fail on the harness:

- a `useReducer` that takes React's third argument (an init function) and keeps one dispatch function across renders, and a `useId` that gives one stable id per hook;
- the cleanup of each effect when its component leaves the tree, as React's unmount runs it;
- `React.memo` and `React.forwardRef`, which before rendered nothing, and `useSyncExternalStore`;
- an `onCommit(tree)` option to `jsxEnv`, called after each tree is built and before that render's effects, so a suite can attach refs where React does.

Each is backward compatible: the four suites that used the harness before pass unchanged. The page suite checks them first (P0), so a red page test points at the product and never at the harness.

## Coverage map

Tests are named by an id and a short sentence. "Owner's page" means the gate holds the owner and the table has read. Fixture keys are built by `'1a'.repeat(32)` and the like; no test holds a live key.

### Entry

| Criterion | Test | Test file | Level |
|---|---|---|---|
| The entry "Explorer" stands after "Tapestry Dashboard" for the owner and admins | M1: `EXPLORER_PATH` is `/explorer/concepts`, and `destinationLinks` holds `{ key: 'explorer', icon: '🔭', label: 'Explorer', to: EXPLORER_PATH, audience: 'owner-or-admin' }` right after `tapestry-dashboard`; the module's code, comments stripped, holds no import statement, no `export … from`, no `import()` and no `require(` call (Decision 6: "The module keeps no imports") | `test/tapestry-explorer-menu.test.js` | unit, source |
| | M2: `destinationLinksFor('owner')` and `('admin')` give the five entries in order; `guest`, `customer`, `unauthenticated`, `null` and `undefined` give today's four | same | unit |
| | U5: the shared account menu, open for a guest, shows today's four destinations together and in order, and no "Explorer". Open for an owner and for an admin, it shows "Explorer" right after "Tapestry Dashboard", as an `<a>` whose `href` is `/explorer/concepts`, and the entry carries 🔭 as its siblings carry their glyphs | same | component |
| | H1: the Tapestry menu (`Header.jsx`) shows "🔭 Explorer" right after "📊 Tapestry Dashboard" for an owner and for an admin, and pressing it navigates to `/explorer/concepts`; a guest sees today's four destinations in order and no "Explorer" | same | component |
| | M4: `BrainstormUserMenu.jsx`, `Header.jsx` and `BrainstormSearch.jsx` each render `destinationLinksFor(...)` with the reader's classification, and no other file under `ui/src` reads `destinationLinks` | same | source |
| | M3: the module's header comment, the `/**` block that opens the file, states the audience exception to "every link is for every signed-in user". It keeps the words "every signed-in user", names `audience`, and says a marked entry is hidden from everyone else with one of these words: hide, hides, hidden, omit, omits, omitted, leave out, leaves out, left out, drop, drops, dropped, exclude, excludes or excluded | same | source |
| | W5: the `explorer` entry's label equals the third destination link in section 6.3 of the words file, which follows "Tapestry Dashboard" there | `test/tapestry-explorer-lib.test.js` | unit |
| Pressing "Explorer" opens the Concepts table; the address opens the same page again | S1: `App.jsx` routes `/explorer/concepts` (or `EXPLORER_PATH`) to `<ExplorerPage />` at top level, outside `/tapestry`, and `/explorer` sends there with `<Navigate>` | `test/tapestry-explorer-wiring.test.js` | source |
| | P12: the owner's page opens on the Concepts table at `/explorer/concepts` | `test/tapestry-explorer-page.test.js` | component |

### Role check

| Criterion | Test | Test file | Level |
|---|---|---|---|
| While the check runs: the top bar and X21, no role line, nothing of the graph | P1: with the role check held, the main area's one heading reads X21, inside a `role="status"` element. Every string in the main area, `aria-hidden` or not, joins to X21 alone. The main area holds no `aria-hidden` element and no bar shape. A bar shape is any element other than a table cell, `br`, `wbr`, `img` or `input` that holds no text and no element. The top bar shows both Wordmarks, each with `basePath` `/explorer-ds/`, X1 and the host. It shows no role line and no account control: no button and no `role="radiogroup"` element stands outside the main area. No list-concepts request goes out, and one role check went out. This holds with `AuthContext` loading and with `AuthContext` already holding the owner, since the menu follows the gate's pubkey (Decision 4) | page suite | component |
| | G1: `initialGate()` is `checking` with check 1 running, no pubkey, no classification, `stood` false, `signIn` `'none'` | `test/tapestry-explorer-gate.test.js` | unit |
| When the check fails: X212 with "Try again", which checks again | P2: a role check that answers 500, throws (network) or answers text that is not JSON shows X212 inside a `role="alert"` element in the main area. "Try again" is the main area's one button, inside that element or beside it. The bar holds no account control and no role line, with `AuthContext` loading or holding the owner. Pressing "Try again" sends one more check and shows X21 while it runs; an owner answer then opens the table. On an admin's page, a counts read's 403 whose role check answers 500 also shows X212 with no account control | page suite | component |
| | G2: each answer classifies as Decision 3 says: `owner` and `admin` with a pubkey enter; `guest` and `customer` with a pubkey are refused; `unauthenticated` is signed out; a null status, a 500, a body that is not JSON, `success` other than true, a missing classification and `owner` with no pubkey are each `failed`, which holds no pubkey and no classification | gate suite | unit |
| | G3: `onTrigger(failed, 'try-again')` starts one check (the number rises) and moves to `checking` | gate suite | unit |
| | P3: an ordinary visit makes one role check, whether `AuthContext` settles before or after it answers, and a later change of `AuthContext` starts none | page suite | component |

### Top bar and account menu

| Criterion | Test | Test file | Level |
|---|---|---|---|
| Wordmark, X1, the address as plain text, X2, the account button X5 | P4: on the owner's page the top bar reads in order: the black and the white Wordmark (each `basePath` `/explorer-ds/`), "Explorer", the host, "Your instance", then the button whose accessible name is "Account menu"; the host is no link; no alert and no setup alert sit outside the main area | page suite | component |
| X3 for an admin | P5: an admin's page shows "You are an admin here" and not X2 | page suite | component |
| X6 under "Searching as"; switching changes no row or count | P6: the open menu on the owner's page, in a window narrower than 1024 px, shows the host as its first line; X6 stands after "Searching as" and before the first personal link; "Explorer" is the current entry right after "Tapestry Dashboard": the one element with `aria-current="page"` is plain text, no `<a>` with or without `href`, no button, no role `link`, `button` or `menuitem`, and holds none; no string in the open menu holds a glyph, by the rule `/[\p{So}\p{Extended_Pictographic}]/u` the menu suite shares | page suite | component |
| | P7: pressing the house choice or "My WoT" sends no list-concepts request and leaves every row and count as it was; pages mounted with the point of view `nosfabrica` and with `user` send the same requests and show the same rows | page suite | component |
| | S4: no file under `ui/src/pages/explorer/` and no `src/lib/explorer*.js` names `PovContext` or `usePov` | wiring suite | source |
| Light, Dark and System in the same menu | P6 (cont.): the open menu holds the Appearance choices "System", "Light" and "Dark"; pressing "Light", "Dark" and "System" in turn sets `light`, `dark` and `system` | page suite | component |
| | P30: in every state the page renders exactly one root element, and that element carries the class `explorer`. At run time nothing sets a class, an attribute, a `dataset` entry or a `style` property on the document element. In source, no Explorer file sets a class or an attribute on it (S4) | page suite, wiring suite | component, source |
| | S3: `/explorer` joins the `design` family in `src/lib/appearance.js` and in `ui/index.html`; `preloadFamily` gives `design` for `/explorer`, `/explorer/` and `/explorer/concepts`, and null for `/explorerx` and `/tapestry/explorer`; the pre-render script paints the design ground on `/explorer/concepts` in both looks | wiring suite | unit |
| | C6 (re-aimed): `isDesignShellPath` matches `/explorer` and `/explorer/concepts`, and not `/explorerx` | `test/appearance-setting.test.js` | unit |
| The menu's six new props, each defaulting to today | U1: with only `user`, `login` and `logout`, the menu renders as today: both alerts, link glyphs, the Appearance glyphs, no current entry, no head note, no extra line under "Searching as", and an account button not named X5 | menu suite | component |
| | U4: in a window narrower than 1024 px, with the Explorer's props: `showAlerts` false renders no alert; `buttonLabel` gives the button the accessible name "Account menu" and hides its letter from assistive technology; `headNote` is the first line of the open menu; `searchingAsNote` shows X6 once, after "Searching as" and before the first personal link; `currentKey` `'explorer'` marks exactly one element `aria-current="page"`, which reads "Explorer" and is plain text by the same rule as P6, and no link, button or `menuitem` in the menu reads "Explorer"; every entry still shows and reads its label alone, "Your pins" and "Settings" among them; the Appearance choices still show as words; `showIcons` false leaves no glyph in the open menu, by the shared rule | menu suite | component |
| | A1: `AppearanceControl` with `showIcons` false in the `menu` and `card` forms draws no glyph and keeps the labels; with the default it draws them; the `compact` form keeps its glyphs | menu suite | component |
| `aria-expanded` and Esc on every page | U2: the account button carries `aria-expanded` false when closed and true when open | menu suite | component |
| | U3: Esc, pressed from the account button and from inside the open menu, closes the menu and puts focus back on the account button. The suite attaches refs in `onCommit`, before each render's effects, as React does | menu suite | component |
| | U6 (added at review round 1, ADR Amendment 2): with the menu open and focus on a button the test renders beside the menu, Esc closes the menu, the account button's `aria-expanded` reads false, focus stays on that button, and nothing calls `focus()` | menu suite | component |
| | U7 (added at review round 2, ADR Amendment 2): with the menu open and focus on the page body, where a press in WebKit leaves it, or on nothing, Esc closes the menu, the account button's `aria-expanded` reads false, and focus goes to the account button | menu suite | component |

### Refusal, signed in

| Criterion | Test | Test file | Level |
|---|---|---|---|
| X22, X24, X25; the top bar alone; no name of the thing asked for | P8: a `guest` answer shows X22 with the host as the main heading, X24 and X25; no role line; no "Whole graph", kind line, caption or heading of the table; no list-concepts request; the same for `customer` | page suite | component |
| X24 names the account | P8 (cont.): with `AuthContext`'s user under the same pubkey and profile name "Ann", X24 reads "You are signed in as Ann."; with `AuthContext` null it reads the pubkey's first eight characters and "…" | page suite | component |
| The account menu still offers "Sign out" | P8 (cont.): the account button stands in the bar, and its open menu holds "Sign out", no Owner or Admin badge and no "Explorer" entry | page suite | component |
| | P25: "Sign out" on the refusal ends at X26 with no account control and no role line, though `AuthContext` still holds the user, and they stay away when `AuthContext` sets the old user back | page suite | component |

### Refusal, signed out, and signed out during a visit

| Criterion | Test | Test file | Level |
|---|---|---|---|
| X26, X27, X28 the one filled button; the top bar alone | P9: an `unauthenticated` answer shows X26 with the host as the main heading, X27 and "Sign in". The bar shows no role line and no account control: no button and no `role="radiogroup"` element stands outside the main area, so "Sign in with nostr", the compact Appearance control and the account button are all absent. No list-concepts request goes out | page suite | component |
| | P31: in every state at most one design system Button is `primary`, and it is X28 where X28 shows; every other mounted Button, "Try again" included, is `secondary` (design guide, "One filled button to a page" and the failure panel's source) | page suite | component |
| After sign-in as the owner or an admin, the same address opens | P10: pressing "Sign in" calls `login()` once; "Sign in" is disabled until the sign-in's check answers, and a second press calls nothing; when `login()` resolves, one check goes out; an owner answer opens the table with no navigation | page suite | component |
| | P11: when `login()` throws, the page catches the error. No rejection leaves the press handler, no check goes out, "Sign in" is enabled again and the page stays as it was. Every page test fails on a press handler that rejects or on a rejection no one handles | page suite | component |
| | G8: a sign-in from `signed-out` with a new pubkey, and from `signed-out-during-visit` with the same pubkey: one check each, and `opensTable` is true once | gate suite | unit |
| | G9: `onSignInEnd` while a check runs makes the waiting check, with `signIn` `'waiting'`; the sign-in ends when that check answers | gate suite | unit |
| | G10: `onSignInEnd(g, false)` starts no check and sets `signIn` to `'none'` | gate suite | unit |
| Signed out during a visit: X29 with "Sign in" alone, no role line | P21: a names read that answers 401 on the owner's page shows X29 as the main heading and "Sign in" as the main area's one button; no role line, no account control, no table | page suite | component |
| | P24: "Sign out" on the owner's page with the logout request held: no role check goes out until it answers, then one; it answers `unauthenticated`, and the page shows X29 with no account control and no role line; they stay away, and no check goes out, when `AuthContext` sets the old user back as a new object (Decision 3) | page suite | component |
| | P35: "Sign in" from X26 whose check answers `admin` opens the table, with one names read, one counts read and the role line X3; an admin's "Sign out" ends at X29, as an owner's does, with no account control and no role line, even after `AuthContext` sets the old user back | page suite | component |
| | P26: on the owner's page a counts read is held; "Sign out" starts a held check; the counts read then answers 401, which gives X29; "Sign in" with a `login()` that resolves at once sends no check while the first runs, and exactly one after it answers; "Sign in" stays disabled until that one answers | page suite | component |
| | P32: from X29, "Sign in" and an owner answer with the same pubkey open the table again | page suite | component |
| | G5, G6, G7, G11 to G13: "Sign out" on an owner's page ends at X29 with no menu user; "Sign out" on a refusal ends at X26; "Sign out" whose check fails, then "Try again" answering `unauthenticated`, ends at X29; a 401 during the sign-out check gives X29 and its answer keeps X29; a 403 during the sign-out check gives `refused` and one waiting check | gate suite | unit |

### The Concepts table

| Criterion | Test | Test file | Level |
|---|---|---|---|
| K1, "Whole graph" with no sentence, one card with CP1 and the four headings | P12: the main area reads in order: K1's kind line, "Whole graph" (its one `h1`), CP1, then "Name", "Sets", "Properties" and "Elements" as column headers, then the rows in the answer's order. CP1 is the first string after "Whole graph". CP1 and the table stand in one card under the page head: the element nearest the main region that holds the table and holds neither the `h1` nor the kind line. The card is hand-built (Decision 7), so the test finds it by structure | page suite | component |
| Every concept with a superset is a row, whoever wrote it, signed record or not | LC3: the rows are exactly the seeded concepts: a `ListHeader`-only header is a row, a header with two json tag nodes is one row, a header with no `uuid` and no author is a row; a header with no superset, one whose class thread starts at a node that is no superset, one with no tapestryKey, one keyed `{}`, and a lone superset are no rows. Three headers carry no signed record, and each is a row with its name and its hand count from `everyone` and from the owner: dog, made here with no event; the header with no author, with no `NostrEvent` label; ladder, a placeholder (the `NostrEvent` label with no id and no `created_at`) | `test/operations/graph/list-concepts.test.js` | integration |
| | LC4: a row is a node as the read conventions answer one: exactly `tapestryKey`, `name` (`tapestryValue` before `name`), `address`, `author` and `own`, plus `counts` when asked | `test/operations/graph/list-concepts.test.js` | integration |
| | LC12: from `everyone` every row is kept, `leftOut` is 0 and `pov` is `{ name: 'everyone', observer: null, cutoff: null, scored: null }`; from the owner's point of view (the default, `owner` and the owner's hex give one answer) the rows by authors the owner does not score are left out; `kept` and `leftOut` cover the whole list on every page; an admin's or a stranger's hex is refused `unknown-pov`, and `house` is refused `invalid-input` | same | integration |
| | P13: every list-concepts request the page sends carries `pov=everyone`. The names read asks `limit=200` and no `counts`, or `counts=false`. The counts read asks `counts=true` and `limit=50`. Each read's first page carries no cursor, and each later page carries the cursor of the page before, until the cursor is null. No counts read goes out until the last names page answers. Over two names pages and two counts pages, all four rows show with their counts | page suite | component |
| | P12 (cont.): no visible string shows an author's key or its first eight characters. A row the owner wrote and a row another author wrote, with the same counts, render the same tree once their names and tapestryKeys are swapped out. So no prop of a row, or of anything in it, carries the author, the address or `own` | page suite | component |
| In name order from A to Z | LC5: the rows come by name without case, then the name as written compared by character code, then tapestryKey, with unnamed rows last, a header whose name is the empty string among them with a null name (added at review round 1), so APPLE, Apple and apple come in that order; `tapestryValue` outranks `name`; pages of 1 from everyone, pages of 2 from the owner and pages of 2 of the counts read, each joined, give the same order, each row once, and the last cursor is null | operations suite | integration |
| | LC6: exactly `limit` rows left gives `cursor` null | same | integration |
| | LC7: a cursor from the names read is refused by the counts read, and the reverse; one from `owner` is refused for `everyone`; garbage, a `list-elements` cursor and a forged one naming another read are refused `invalid-cursor` | same | integration |
| | LC8: `limit` 0 and 201 are refused `invalid-input` naming `limit`; 200 is answered | same | integration |
| | LC9: between two pages, a rename moves a row as Amendment 6 says (one already read can show again, one still to come can be missed); a concept added before the cursor is not answered, one added after it is; a removal moves no other row; every concept whose name did not change is answered exactly once | same | integration |
| Sets, properties and elements follow D7 and D43 to any depth | LC10: from `everyone` each seeded concept's counts equal the hand-counted table in `test/helpers/conceptListGraph.js`: a chain of seven sets; a set loop; a property chain 35 deep; a property under two parents; two primary properties; two supersets; an element in two sets of one concept; a nested concept's elements counted under the concept above it; nodes with no tapestryKey or keyed `{}` counted nowhere; a property hung on the JSON schema alone counted nowhere | same | integration |
| | LC11: from the owner's point of view `sets` and `properties` stay as from `everyone`, and `elements` and `leftOut` equal `graph list-elements`'s `kept` and `leftOut` for the same concept in the same run | same | integration |
| | LC13: without `counts`, `counted` is false and no row carries `counts`; with `counts=true`, `counted` is true and every row's `counts` holds exactly `sets`, `properties`, `elements` and `leftOut`, each a whole number | same | integration |
| | LC14: the Explorer's two calls (`?pov=everyone&limit=200` followed to the end, then `?counts=true&pov=everyone&limit=50` followed to the end) answer the same rows in the same order | same | integration |
| | P14: counts that arrive over two pages in an order other than the names' reach the rows with the same tapestryKey; 1234 shows "1,234" and 0 shows "0" | page suite | component |
| | P36 (added at review round 1): a concept with no name, last in the names answer, shows X84 alone in its name cell, and the counts answered for its tapestryKey, first in the counts answer, reach it | page suite | component |
| | C1, C2: `countText` and `mergeCounts` as named above | lib suite | unit |
| The figures on the owner's instance (92 rows; 32, 16, 55; 1, 1, 1) | Confirmed by hand at review on the owner's instance (ADR Consequences). No suite pins a figure from a live graph. | | manual |
| Only the owner and admins read | LC2: the owner and an admin get 200 and the same body; the local caller gets 200; a visitor gets 401 and a stranger 403, judged by status | operations suite | integration |

### Designed states

| Criterion | Test | Test file | Level |
|---|---|---|---|
| The first read: X85 over still skeleton rows | P16: while the names read is held, a `role="status"` element holds X85 and nothing else, and X85 stands under no `aria-hidden` element. Five skeleton rows stand hidden from assistive technology: each row, or every bar in it, carries `aria-hidden="true"`. No bar shape stands outside an `aria-hidden` element anywhere in the main area. A bar shape is any element other than a table cell, `br`, `wbr`, `img` or `input` that holds no text and no element. The main area reads only the page head, CP1, X85 and the column headings. No row shows, and no counts read goes out | page suite | component |
| A failed first read: X43 with "the concepts of this graph" and "Try again" | P17: a names read that answers 500 or throws shows "The Explorer could not read the concepts of this graph." in a `role="alert"` element with "Try again", both inside the table's card; no row of the table's body renders, and the column headings are free to stay; pressing it sends one names read and then the counts, and no role check. When page 2 of the names fails after page 1 answered with a cursor, "Try again" reads the failed page again, whether it starts over or resumes at the cursor; it sends no role check, the counts follow the last names page, and every row shows once | page suite | component |
| Counts after the names: a still bar per cell | P15: while the counts read is held, the names show and no count cell holds a digit or "Not counted"; every bar is hidden from assistive technology | page suite | component |
| A count of nothing shows 0 | P14 (cont.) | page suite | component |
| Counts that fail: "Not counted" under the strip X43 "the counts" with "Try again" | P18: a counts read that answers 500, or whose fetch rejects with a `TypeError`, fills every count cell with "Not counted" and shows "The Explorer could not read the counts." in a `role="alert"` strip with "Try again"; the strip stands before the table body's first row; the names stay; pressing it sends counts reads only (no names read, no role check), and the counts then show and the strip leaves | page suite | component |
| | P19: a row the counts answer misses reads "Not counted" in its count cells, under the strip; the other rows show their counts | page suite | component |
| | P37 (added at review round 1): the first counts page answers two rows and the later page is held: those two show their counts and the other rows hold a bar in each count cell, with no strip. The later page fails: the two keep their counts, the others read "Not counted", and the strip shows with "Try again". Pressing it sends counts reads only. The test holds the retry's first page and its later page. While no page of the retry has answered, the two keep their counts and the others hold a bar again, with no strip; then every row shows its counts and the strip leaves (the hold on the retry's first page came at review round 2) | page suite | component |
| Each failure in the page, no alert in the top bar | P28: in every state the tests reach, no `role="alert"` element and no alert stub stands outside the main area, and no "Show details" shows | page suite | component |
| A graph with no concept: L16 | P20: an empty names answer shows "No concepts yet." and "The concepts of this graph will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them.", and sends no counts read (the last check added at review round 1) | page suite | component |
| The page's structure in every state | P29: every state has exactly one main region and exactly one `h1`; the `h1` is "Whole graph" on the table, and the state's first line on X21, X212, X22, X26 and X29 | page suite | component |
| Light and Dark | Browser run by hand, listed under "Manual checks" | | manual |

### The ADR's seams with no criterion of their own

| Seam | Test | Test file | Level |
|---|---|---|---|
| One check at a time | G4: during a check, a trigger, a 403 and `onSignInEnd(g, true)` each set one waiting check, never two, and a 401 and `onSignInStart` set none; none of them changes `checkNumber`; the waiting check starts whatever the running check answers (an entry, a refusal, signed out or a failure), and its start raises the number; an answer whose number is not the running check's changes nothing: an older number, a number above `checkNumber`, and any number while no check runs, the number of a check that already answered included | gate suite | unit |
| An admin's page, then a read's 403 | G14: `refused`, the pubkey held, no classification, `stood` false, one check; an answer naming another pubkey is held; an `unauthenticated` answer gives `signed-out` (X26) | gate suite | unit |
| | P22: a counts read that answers 403 on an admin's page shows the refusal and sends one role check; while it runs the open menu shows no badge and no "Explorer", and still holds "Sign out"; pressing it calls `logout()` once and sends no check until the running one answers, then exactly one more, which ends at X26; the first check's answer names the reader in X24 | page suite | component |
| The table's "Try again" never reaches the gate | P17 (cont.): pressing it sends no role check | page suite | component |
| An answer that arrives after the page left the owner's or admin's state is dropped | P33: a held names read that answers 200 after "Sign out" gave X29 changes nothing: X29 stays, no table or row renders, and no graph read or check goes out; a held names read that answers 403 after X29 starts no check; a held counts read that answers 200 with a cursor after a refusal changes nothing in the main area, and its cursor is not followed | page suite | component |
| An answer with the same role starts no graph read | P34: on the owner's page, "Sign out" whose `logout()` leaves the session in place gets a check that answers `owner` with the same pubkey; no names or counts read goes out again; the rows, counts and role line stay; and the account menu's three reads stay at one each, since the menu's user changes only when `AuthContext`'s user, the held pubkey or the classification does (Decision 4) | page suite | component |
| `opensTable` | G15: false for an answer with the same role; true from `signed-out-during-visit` or `refused` into `owner`, and from `admin` into `owner` or `owner` into `admin`, since the ADR's rule is "into `owner` or `admin` from another state"; false into `refused` | gate suite | unit |
| `menuUser` | G16: null with no pubkey; `AuthContext`'s user when its pubkey matches, else `{ pubkey, profile: null }`; the gate's classification either way; null classification after a 403 | gate suite | unit |
| The gate is pure | G17: no transition changes the gate it is given | gate suite | unit |
| The menu's three reads run once | P23: with `AuthContext` loading throughout, through the gate's pass, two names pages and two counts pages, `/api/user-prefs`, `/api/grapevine/preferences` and `/api/profiles` are each read once | page suite | component |
| An owner whose `AuthContext` read gave `guest` | P6 (cont.): the open menu shows the Owner badge and the "Explorer" entry | page suite | component |
| The words come from one module | W1 to W4, L1 | lib suite | unit |
| | S7: every Explorer file under `ui/src/pages/explorer/` outside `ds/` that shows words imports the words module (or a file that only passes its names on), the page or the frame among them, and none holds a string of `WORDS` or `FILLS` of 8 characters or more as a string literal, template text or JSX text | wiring suite | source |
| The design system files and the token script | T1 to T9 | `test/tapestry-explorer-tokens.test.js` | unit |
| Aliases, boundaries, the ledger row | S2, S4 to S7 | wiring suite | source |
| The operation's own shape and docs | LC1, LC15 to LC20 | operations suite | integration, source |
| The operation through an agent's CLI | LA1 | `test/operations/graph/list-concepts-agent-through-cli.test.js` | integration |

## The tests by file

### `test/operations/graph/list-concepts.test.js` (LC) and `test/helpers/conceptListGraph.js`

Found by `test/operations.test.js` (`expand: 'operations'`), so it needs no registry line. It follows `list-elements.test.js` and `describe-concept.test.js`: `S.makeSuite`, `S.runHarness` over a state file, every test anchored on the declaration existing or on the owner's 200, refusals judged by status for the central check and by `code` for the operation's own.

The seed is built by hand, as `elementsGraph.js` is, with ASCII names only. Its rows and their counts:

| Concept | Shape | Sets | Properties | Elements from `everyone` | From the owner: kept, left out |
|---|---|---|---|---|---|
| dog | sets walkers, puppies under walkers, a set by a peer the owner scores low, a set with no key, a set keyed `{}`; elements rover, bella (under the superset and walkers), pip, one by the low peer, one under the low peer's set, one with no key, one keyed `{}`; a JSON schema with the primary property under it; color and size under the primary property, unit under size, shared under color and size, one property by the low peer, one keyed `{}`, one with no key, one hung on the schema alone, and a node under the primary property that is no `Property` | 4 | 6 | 5 | 4, 1 |
| mammal | its superset holds dog's superset; element whale; no primary property | 5 | 0 | 6 | 5, 1 |
| ladder | seven sets in a chain; one element at the bottom; a primary property with a chain of 35 properties | 8 | 36 | 1 | 1, 0 |
| cabin | two primary properties; door under the first, window under the second, frame under both | 1 | 5 | 0 | 0, 0 |
| twin | two supersets; a in the first, b in the second, c in both | 2 | 0 | 3 | 3, 0 |
| cat | a `ListHeader`-only header; element tom | 1 | 0 | 1 | 1, 0 |
| loop | sets loop-1, loop-2 and loop-3 in a loop under the superset; one element under loop-2 | 4 | 0 | 1 | 1, 0 |
| empty; json twice (two json tag nodes) | a superset alone | 1 | 0 | 0 | 0, 0 |
| one concept each by the owner, a peer scored 0.2, the low peer (0.01), a peer with no score, the admin (0.01) and no author | a superset alone | 1 | 0 | 0 | 0, 0 |
| Apple, apple, APPLE; two named zebra with fixed keys; one named zzz with the `tapestryValue` Banana; three unnamed with fixed keys, one of them named the empty string (added at review round 1) | a superset alone | 1 | 0 | 0 | 0, 0 |

Every header with an author carries a signed record (the `NostrEvent` label, an id and `created_at`) but three: dog, made here with no event; the concept with no author, which records none; and ladder, a placeholder (the `NostrEvent` label with no id and no `created_at`). Each of the six concepts in the authors row has its superset by an author the owner's point of view judges the other way, so a read that judges a row by its superset's author fails. The owner's point of view keeps the owner's, the high peer's and the authorless concept, and leaves out the low peer's, the unscored peer's and the admin's, since an admin counts by score. Neither choice changes a count.

No rows: bare (no superset), not-a-superset (its class thread starts at a node labelled `Set` alone), no-key, brace-key, and a lone superset. A `bulk` option adds rows for paging.

- **LC1** The listing and /docs. The operation listing shows `graph list-concepts`: `kind` read, `GET`, `access` `owner-and-admins`, route `/api/tapestry/graph/list-concepts`, command `tapestry graph list-concepts`, inputs exactly `counts`, `cursor`, `limit` and `pov`, and refusals that include `unknown-pov`, `invalid-cursor`, `unknown-input`, `invalid-input`, `sign-in-required` and `not-allowed`. Its `limit`, `cursor` and `pov` schemas equal `R.LIMIT_INPUT`, `R.CURSOR_INPUT` and `R.POV_INPUT`, and its result's `pov` equals `R.POV`. /docs lists the route with its four parameters.
- **LC2** to **LC14** As in the coverage map. LC9 also removes the cursor's own row between the pages, so a cursor that counts rows or looks its row up again fails. LC11 checks that each point of view's counts read answers exactly the seed's expected rows.
- **LC15** Reads only: the graph's log holds reads alone, and the spy records no publish. The harness spy cannot see a relay read, so a source check stands in: `list-concepts.js` and `_conceptParts.js`, comments stripped, require no `nostr-tools` and no `ws` (by name, by any path that names them, or through a constant), no module whose path names a relay or strfry, and no module under `src/operations/catalog/import/`, at load or inside a function, and open no `WebSocket`.
- **LC16** A loop in the class thread ends the walk; the loop concept answers.
- **LC17** Every answer validates against the declared result schema.
- **LC18** The command `graph list-concepts --counts --pov everyone --limit 5` prints the route's body.
- **LC19** The shared walks. `src/operations/catalog/graph/_conceptParts.js` exports `setsWalk`, `propertiesWalk` and `countParts` as functions. `list-concepts.js` takes `countElements` from `./_walk` and the walks from `./_conceptParts`, by destructuring the require or reading a member of it. Neither file names a relationship type (`IS_THE_CONCEPT_FOR`, `IS_A_SUPERSET_OF`, `HAS_ELEMENT`, `IS_THE_PRIMARY_PROPERTY_FOR`, `IS_A_PROPERTY_OF`) outside its comments, a description string included. Neither holds a 64-character hex literal.
- **LC20** The docs. The C1 paragraph of `src/operations/reads.js` names list-concepts and Amendment 6, still names search and walk, and no longer says "two exceptions". The catalog's Paging bullet names list-concepts, search and walk, and no longer says "two exceptions" either. The catalog's §1 has a `list-concepts` row naming its inputs, `counted`, `kept`, `leftOut` and ADR `tapestry-explorer-read/0001`, and saying "Built: `GET /api/tapestry/graph/list-concepts`". "At a glance" says 68 operations and "Graph reads (12)", with list-concepts on that line. The declaration's description names `describe-concept`, since the two count properties differently.

**Existing suites re-aimed in this commit.** The catalog's count goes from 67 to 68 and its graph reads from 11 to 12, so these pins move with it, as story 57's tests commit did: `test/operations/graph/declare-shared.test.js`, `enumerate.test.js`, `mark-field.test.js`, `list-misfits.test.js` (also "Graph reads (12)") and `test/operations/rules/check-brain.test.js`. Each comment trail gains a line naming this story.

*Note, 2026-12-09, at the merge of staging before the PR:* staging's story test-suite-hermeticity #5 takes every count from the catalog's own rows. So LC20 now checks "At a glance" with `countedProblems(catalog, 'Graph reads', ['list-concepts'])` from `test/helpers/operationsCatalog.js`, and states no count. The five suites above take staging's form. The catalog's heading counts 74 operations, staging's 73 and list-concepts.

### `test/operations/graph/list-concepts-agent-through-cli.test.js` (LA)

- **LA1** An agent's run of the command against an external server, as `list-elements-agent-through-cli.test.js` runs its own: the command answers the rows and counts the route answers, and a refusal exits 1.

### `test/tapestry-explorer-gate.test.js` (G)

Pure module tests over `src/lib/explorerGate.js`. Each loads the module fresh and fails with a message naming the ADR when it is missing. Every transition goes through a helper that checks the gate given is unchanged (G17).

- **G1** to **G3** As in the coverage map.
- **G4** One check at a time (the ADR's seam list, items 9 and 10).
- **G5** "Sign out" on an owner's page: one check; its `unauthenticated` answer gives `signed-out-during-visit`; `menuUser` is then null.
- **G6** "Sign out" on a refusal gives `signed-out`.
- **G7** "Sign out" whose check fails gives `failed`; "Try again" answering `unauthenticated` gives `signed-out-during-visit`, since `stood` survives a failure.
- **G8** to **G10** Sign-in, as in the coverage map.
- **G11** A 401 during the sign-out check gives `signed-out-during-visit` with no pubkey and no classification; the check's answer keeps it.
- **G12** A 403 during the sign-out check gives `refused` and one waiting check.
- **G13** A 401 or a 403 on a page where no check runs: a 401 starts no check; a 403 starts exactly one.
- **G14** to **G17** As in the coverage map. G15's cross moves are reached by a check that answers the other role under another pubkey. Its same-role answers are false under the same pubkey and under another admin's.
- **G18** `onReadStatus` with a status other than 401 or 403 returns the gate unchanged, and ignores any `code` in a body.
- **G19** A waiting check that starts after a failed answer moves the state to `checking`, since it starts while the state is `failed`.

### `test/tapestry-explorer-lib.test.js` (L, W, C)

- **L1** `src/lib/explorerGate.js`, `explorerConcepts.js` and `explorerWords.js` exist, use `module.exports`, and hold no `require` and no `import`.
- **W1** Each value of `WORDS` equals the words file's string, read from the right column of the id's row: K1's "Kind line" and "Title"; CP1's "Caption"; the "Exact text" of the X and L rows, with the first string for X33, X40 and X85, the first four for X86, and the two strings of L16.
- **W2** Every leaf anywhere in `WORDS` is a string. Each appears among the quoted strings of its id's row, in a column of shown words: Words, Kind line, Title, Sentence under the title, Caption, Exact text, Sentence, Line or Accessible name. A string in the Fill slots column does not count, and an id with no row in the words file fails. So an id a later story adds is checked too.
- **W3** `FILLS` equals what the words file gives: X85's first string without "Reading " and the closing "…"; B34's second string; L16's first fill; and "the counts" stands among X43's fills.
- **W4** `fill` gives the strings the page shows: X22 and X26 with the host, X24 with "Ann" under `account name`, X43 with `FILLS.concepts` and with `FILLS.counts`, L16's body with "this graph", and X1, which has no slot, unchanged. It throws on a slot with no value, X24 given `name` in place of `account name` included.
- **W5** As in the coverage map.
- **C1** `countText`: 0 is "0", 7 is "7", 1234 is "1,234", 29320 is "29,320", 1234567 is "1,234,567".
- **C2** `mergeCounts` as named above, including two pages merged in turn.

The suite reads every string from the words file and retypes none.

### `test/tapestry-explorer-tokens.test.js` (T)

- **T1** The design system's files stand in `ui/src/pages/explorer/ds/` (`tokens.css`, `bundle.css`, `Button.jsx`, `Card.jsx`, `Wordmark.jsx`, `SOURCE.md`), and the two images in `ui/public/explorer-ds/assets/logo/`. `SOURCE.md` names where the files came from, the version, and both images.
- **T2** `buildExplorerTokens` is exported, and its output for the two committed stylesheets equals the committed `explorer-tokens.css`.
- **T3** The seven role aliases (`--surface-page`, `--surface-card`, `--surface-muted`, `--text-body`, `--text-muted`, `--text-link`, `--border-hairline`) stand on `.explorer`. No other Explorer stylesheet declares them again.
- **T4** Every selector of the output is `.explorer`, `:root[data-appearance="dark"] .explorer`, one of the six type classes under `.explorer` (`.explorer .h2`, `.explorer .h4`, `.explorer .body`, `.explorer .body-small`, `.explorer .caption`, `.explorer .mono`), or one of the two page-ground rules (`body:has(.explorer)` and `:root[data-appearance="dark"] body:has(.explorer)`). Each of these ten selectors has a rule outside any at-rule. Only the `.explorer` and Dark rules are held to custom properties. It holds no `[data-theme`, no `@font-face` and no `.dark`.
- **T5** On small inputs written in the test: `:root` re-keys to `.explorer`, `.dark` to the Dark selector, and a selector list re-keys through its `:root` member; a later value of the same property wins; a `color-scheme` beside a custom property on `:root` or `.dark` is left out while the custom property comes out; `[data-theme="light"]`, `*` and `body` give no custom property; the six type classes keep their declarations and gain the `.explorer` scope, and other type classes are left out; the two ground rules paint the resolved `--surface-page` of each look, with no `var(` left.
- **T6** On the committed stylesheets, the value that wins on `.explorer` for `--text-body` is `hsl(var(--foreground))` and for `--space-4` is `1rem`, so `bundle.css` wins over `tokens.css`; both ground rules hold no `var(`.
- **T7** The committed `Wordmark`, rendered through the harness with `variant="black"` and `basePath="/explorer-ds/"`, draws an image at `/explorer-ds/assets/logo/wordmark-black.svg` with the text "Brainstorm".
- **T8** `explorer.css` and `explorer-own-tokens.css` scope every selector under `.explorer` or its Dark form. `explorer.css` holds no color literal (a hex value, or `rgb(`, `rgba(`, `hsl(` or `hsla(` with no `var(`), no `@keyframes`, no `animation`, and no `transition` other than `none`. It holds at least one rule for a link. A link rule's subject is an `a` element or the account menu's `.bs-usermenu-link`, in any link state. Each link rule under `.explorer` has a `:hover` rule that sets its `color`.
- **T9** No file under `ui/src` imports `ds/tokens.css` or `ds/bundle.css`. The Explorer's frame or page imports `explorer-tokens.css`, `explorer-own-tokens.css` and `explorer.css`.

### `test/tapestry-explorer-menu.test.js` (M, U, A, H)

The menu suites render `BrainstormUserMenu`, `AppearanceControl` and `Header` through the harness with a fake `document` and `window`, a stubbed `fetch` that refuses any address it does not know, and stubs for `react-router-dom`, the contexts, `SetupAlert` and `TopBarAlert`.

- **M1** to **M4**, **U1** to **U7**, **A1**, **H1** As in the coverage map. U6 came at review round 1, and U7 at review round 2.
- The glyph rule is one definition shared with the page suite: a string holds a glyph when it matches `/[\p{So}\p{Extended_Pictographic}]/u`, or holds one of the Appearance glyphs read from `AppearanceControl.jsx`. U1 still asks each of today's entries for a pictograph.
- The suite's fake document keeps one node per place in the tree, attaches refs in `onCommit` and runs a callback ref's cleanup on detach, as React 19 does.

### `test/tapestry-explorer-page.test.js` (P)

The page renders through the harness with the same fakes, the design system's three pieces stubbed, and an `AuthContext` the test can change mid-test with one stable object per value. The fetch stub answers by path, can hold an answer until the test releases it, and counts calls by path and query.

- **P0** The harness: `useReducer(reducer, arg, init)` starts from `init(arg)`, and its dispatch is the same function across renders; `useId` gives the same id across renders; a component that leaves the tree runs its effect's cleanup once; `memo` and `forwardRef` render their inner component, and `forwardRef`'s render gets the ref apart from the props; `useSyncExternalStore` renders again on a change the store reports; `onCommit` sees each tree before that render's effects.
- **P1** to **P37** As in the coverage map. P36 and P37 came at review round 1. No test takes the id P27: P26 covers the ADR's seam that a 401 or a sign-in start during a check sends no extra role check. P28, P29 and P31 run as checks inside each state's test, and once more on their own over a walk through every state.

### `test/tapestry-explorer-wiring.test.js` (S)

- **S1** The routes, as in the coverage map.
- **S2** `ui/vite.config.js` declares `@tapestry/explorerGate`, `@tapestry/explorerConcepts` and `@tapestry/explorerWords`, each resolving `../src/lib/<name>.js`, and `build.commonjsOptions.include` covers each.
- **S3** The design family, as in the coverage map.
- **S4** Boundaries, five tests, each named S4 and its boundary. Each scans every code file under `ui/src/pages/explorer/`, `ds/` included, and every `src/lib/explorer*.js`, and fails while the folder, `ExplorerPage.jsx` or one of the three modules is missing. No Explorer file names `PovContext` or `usePov`. None holds a 64-character hex literal. None names `SetupAlert` or `TopBarAlert` in its code, an import included. None sets a `method` other than GET, or uses `XMLHttpRequest`, `EventSource`, `WebSocket`, `sendBeacon` or `axios`. Every `/api/` address written in a string or a template is `/api/auth/user-classification` or `/api/tapestry/graph/list-concepts` in full, so an address built from a shared prefix fails. None sets a class, an attribute or a style on the document element, directly or through a variable that holds it, or hands the element to a function other than a read such as `getComputedStyle` (the source half of P30).
- **S5** A ledger row under `ledger/` with Status OPEN asks to sync `ui/src/pages/explorer/ds/` from the brand repository.
- **S6** The Explorer takes `Button`, `Card` and `Wordmark` from `./ds/` and builds no stand-in. Some Explorer file imports each of the three from `ds/`. No Explorer file outside `ds/` takes one of those names from another module, or declares a function, class or variable named `Button`, `Card` or `Wordmark`.
- **S7** The words come from one module, as in the coverage map. A file shows words when it holds JSX text with a letter, a literal `aria-label`, `aria-description`, `title`, `alt`, `placeholder` or `label` with a letter, or names `WORDS` or `FILLS`. Each such file outside `ds/` imports `@tapestry/explorerWords`, a path to `src/lib/explorerWords`, or a file that only passes their names on. `ExplorerPage.jsx` or `ExplorerFrame.jsx` is among the importers. The match of a retyped string is case-sensitive and stops at word edges, so a CSS class, a component name or a module path is no word. The suite reads `WORDS` and `FILLS` from the words file, with each slot as a wildcard, and retypes none.

## Edge cases

- [x] Empty input: a graph with no concept (P20); a page of exactly `limit` rows (LC6).
- [x] Concurrent calls: a check asked for while one runs (G4); a sign-in, a sign-out, a 401 and a 403 during a check (G9, G11, G12, P26); answers that arrive after the page left the owner's or admin's state are dropped (P33).
- [x] The graph read unavailable: a names read or a counts read that fails, by status or by network, on the first page or a later one (P17, P18, P37).
- [x] The role check unavailable: a 500, a network failure, a body that is not JSON (P2, G2).
- [x] A header with no signed record, and a placeholder header, are rows (LC3).
- [x] Concept handle not found: no story handle is read by key. A header with no superset and nodes with no tapestryKey are no rows (LC3).
- [x] Loops and depth: a set loop, seven sets deep, 35 properties deep (LC10, LC16).
- [x] Names: case ties, the same name twice, `tapestryValue` over `name`, no name, an empty name (LC5, P36).
- [ ] For a contrast or colour check in the browser: exempt elements, not containers (never an `a` or a `button`), and after a hover or click wait for transitions to finish before measuring. *(Ratified 2026-11-01, appearance-setting book close, reviews 4-R1/R2.)* Applies to the browser run below.

## Manual checks

These are left out of the gate on purpose, as the ADR says.

- **Browser run, every `/api` route mocked, in Light and in Dark.** Each state of the table (five still skeleton rows under X85, the bars in the count cells, the failure panel, the strip, the empty block), the refusals, the open account menu, the closed account button with no picture, both wordmarks, the page ground after mount on a short state such as X21, the focus outline, the one filled button. Below 1024 px the host leaves the bar and stands first in the open menu; with no menu it stays in the bar.
- **Measurement.** One counts page of 50 rows holding a concept of 200,000 elements and the two concepts above it, on a throwaway `neo4j:5.26` container, within 2 s warm. The figures go into the ADR's Measured section.
- **The check figures.** 92 rows; physics glossary entry 32, 16 and 55; dog 1, 1 and 1. Confirmed on the owner's instance with the owner at review.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures: `test/helpers/conceptListGraph.js` (new); `test/helpers/graphOpsSuite.js`, `operationsHarness.js` and `graphFake.js` with `pathCypherFake.js` (existing). If the Implementer needs arithmetic or `min`/`max` in a statement, the suite's `graphFake` can take `engine: 'cypher'`, a one-word change.
- Render harness: `test/helpers/jsxRender.js`, with the changes above.
- Registry: one line each in `test/registry.js` for the six top-level suites (gate, lib, tokens, menu, page, wiring). The two operations suites are found by `operations.test.js`.

## How to run

On CI, the gate runs every suite:

```
npm test
```

On a machine whose local instance holds data, run the new suites alone, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-1', suites: ['tapestry-explorer-gate.test.js','tapestry-explorer-lib.test.js','tapestry-explorer-tokens.test.js','tapestry-explorer-menu.test.js','tapestry-explorer-page.test.js','tapestry-explorer-wiring.test.js','operations/graph/list-concepts.test.js','operations/graph/list-concepts-agent-through-cli.test.js'].map((file) => ({ file })) })"
npm run gate:status -- --label explorer-1
```

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-09, on branch `feat/tapestry-explorer-first-version` on top of `811d08642`, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port. No output line came from a stub.

```
tapestry-explorer-gate     0 passed, 19 failed   src/lib/explorerGate.js does not exist yet
tapestry-explorer-lib      0 passed,  8 failed   explorerWords.js, explorerConcepts.js and explorerGate.js do not
                                                 exist yet; W5: destinationLinks holds no entry keyed "explorer"
tapestry-explorer-tokens   0 passed,  9 failed   ds/, explorer-tokens.css, explorer.css and scripts/explorer-tokens.js
                                                 do not exist yet
tapestry-explorer-menu     1 passed, 10 failed   PASS U1 (today's menu, the guard). FAIL M1 no EXPLORER_PATH;
                                                 M2 no destinationLinksFor; M3 no audience in the header comment;
                                                 M4 the menus still read destinationLinks; U2 aria-expanded undefined;
                                                 U3 Esc leaves the menu open; U4 alerts render with showAlerts false;
                                                 U5, H1 no Explorer entry for the owner; A1 glyphs with showIcons false
tapestry-explorer-page     1 passed, 34 failed   PASS P0 (the harness). FAIL P1 to P35: ExplorerPage.jsx does not exist
tapestry-explorer-wiring   0 passed, 11 failed   no route, no aliases, /explorer in no family, no Explorer folder,
                                                 no ledger row, no ds pieces
list-concepts              0 passed, 20 failed   LC1 to LC19: list-concepts.js does not exist yet;
                                                 LC20: reads.js's C1 does not name list-concepts
list-concepts-agent-...    0 passed,  1 failed   LA1: list-concepts.js does not exist yet
declare-shared 13/1, enumerate 30/1, mark-field 16/1, list-misfits 24/1, check-brain 65/1
                                                 each fails only its count pin: "At a glance" still says 67
appearance-setting         15 passed, 1 failed   C6: isDesignShellPath("/explorer") is false

Guards, unchanged by the harness's additions:
appearance-setting-home 19/0, -light 11/0, -working 14/0; owner-assistant-attention-catch-up 7/0,
-score-surfaces 41/0, -setup-ask-link 10/0, -which-screens 31/0; assistant-alert 15/0; setup-alert 6/0;
pov-state-unification 5/0; my-assistant-page 31/0; assistant-management-page 23/0; summaries-element-count 5/0;
stack-free-npm-test 6/0; gate-result-record 34/0; harness-lint 85/0
setup-alert-polish 13/4 in this worktree, which has no node_modules of its own (U5, U8, U9 and one more
require <worktree>/node_modules/ws); 17/0 with the main checkout's modules linked for that one run

Overall: 521 passed, 122 failed, 10 skipped across 31 suites
```

Every failing test names the missing file, entry or line in its message. None fails on the harness: P0 passes, and the four suites that used the harness before pass unchanged.

### Added at review rounds 1 and 2

Review round 1 found five behaviors the build has and no test pins, and review round 2 found that P37 and U6 checked less than they claimed and that no test covered Esc from the page body or from nowhere. Each new test passes on arrival, so the Tester checked each with a scratch edit that takes out what it guards. The Tester ran each edit on 2026-12-09 through the gate engine with `curl` and `docker` stubbed, against the suites the third column names, then undid it and compared the file byte for byte. Every edit failed its test.

```
Test  The scratch edit                                          Suites run       Failed
U6    Esc moves focus back to the button from anywhere          menu, page       U6
U7    Esc leaves focus on the page body or on nothing           menu, page       U7
P36   the name cell renders row.name alone, with no X84         page, lib        P36
P36   mergeCounts merges by each row's place in the answer      page, lib        C2, P13, P14, P19, P36, P37
P37   a row without counts reads X40 while the read is pending  page, lib        P15, P37
P37   a failed counts page clears the counts already merged     page, lib        P37
P37   "Try again" clears the counts already merged              page, lib        P37
P20   the names read starts the counts read for an empty graph  page, lib        P20
LC5   the page statement sorts an empty name as a name          list-concepts,   LA1, LC5, LC6, LC7, LC9, LC11,
                                                                agent-thru-cli   LC12, LC14, LC17
```
