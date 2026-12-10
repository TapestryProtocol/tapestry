# Story 1: Open the Explorer and see every concept

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#1), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 1. The queue order is the pickup order.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.1 (the page frame: entry, top bar, role check, refusal, sign-in and return), §5.5 (the first, plain form of the Concepts table), §7.4 (who may open the Explorer), and §5.19 for what "Try again" repeats
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P1 (the head and one card with the caption CP1 and the table; the tabs, the filter choices, the filter box, the total line and the pager come with later stories), P13, B1 (the top bar and the account menu; the link "What the terms mean", the terms panel, the hints and the context row come with later stories), B2, B24 (the page's own address; the graph in view, the tab, the route, a table's filter, sort and page, the short form and the rules on opening an address come with later stories), B34 and the first four columns of B5. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it). Screens R3-TopBar, R3-TopBarMenu, R3-DarkTopBarMenu, R3-TopBarAdmin, R3-Refused, R3-RefusedSignedOut, R3-DarkRefused, R3-Concepts, R3-DarkConcepts, R3-LoadingConcepts and R3-DarkLoading. Where no screen draws a state of a part this story adds, such as the failed role check, the failed first read of the table and counts that arrive late or fail, the words of B34 and the looks on the sheet R3-States bind. On R3-Refused and R3-DarkRefused the refusal names the reader by a sample key (X23), and the product shows X24 in its place (B2).

## Background

A person who runs a Tapestry instance keeps a personal knowledge graph in its Neo4j database. Today they have two kinds of screen for it, and neither does the whole job. The database's own browser shows every node, and it knows nothing of concepts, words or sets. The product's own pages know those things, and each shows one part of the graph. The Tapestries pages read a tapestry from its signed nostr record, so a tapestry with no signed record cannot be opened there (PRD §1).

The Explorer is a new page that reads the whole graph in Neo4j, in the terms of the concept graph. It also reads the Tapestry LMDB beside the graph, where `tapestry-explorer-read` #4 (queue story 4) looks for a word's Tapestry JSON (PRD §7.1, D33). The first version only reads: it changes nothing in the graph, publishes nothing and reads no relay (D3). This story is the first of 28. It proves the path end to end, from sign-in through the role check to a read of the graph. It adds the page frame, the refusal and the first, plain form of the Concepts table, the page the Explorer opens on.

The paths it serves (PRD §4): The Builder Checking the Graph, steps 1, 2 and 5; The Owner Organizing Their Graph, step 1; The Owner Who Is Not a Developer, step 1.

## User-facing description

As an instance's owner or one of its admins, I want to open the Explorer from the account menu and see every concept my graph holds with counts I can check, so that I can see what the graph holds without writing a query. As anyone else, I get a plain refusal that tells me what to do.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. "An admin" means an admin of the instance. "The owner's instance" is the PRD's term for the owner's own instance.

- [ ] **Entry.** Given an instance's owner or an admin is signed in, when they open the account menu, then the entry "Explorer" stands after "Tapestry Dashboard"; given any other signed-in reader, the menu shows no such entry (B1, D11). When the owner or admin presses "Explorer", then the Explorer opens on the Concepts table of the whole graph (P1). That page has its own address, and opening the address again opens the same page (B24).
- [ ] **Role check.** Given a reader opens an Explorer address, while the Explorer checks who is signed in, then the page shows the top bar and "Checking who is signed in…" (X21), with no role line, and nothing of the graph loads. When the check fails, then the page shows "The Explorer could not check who is signed in." (X212) with "Try again" (X33), and pressing "Try again" runs the check again.
- [ ] **Top bar and account menu.** Given the instance's owner has the Explorer open, then the top bar reads, left to right: the Brainstorm wordmark, "Explorer" (X1), the instance's web address as plain text, the role line "Your instance" (X2) and the account button named "Account menu" (X5). Given an admin, the role line reads "You are an admin here" (X3). In the account menu, "The Explorer shows everything this graph holds, whichever you choose." (X6) stands under "Searching as"; when the reader switches that choice, every row and count of the Concepts table stays as it was. When the reader chooses "Light" or "Dark" under "Appearance" in the same menu, the Explorer shows in that look, and "System" follows the device (B1).
- [ ] **Refusal, signed in.** Given a signed-in reader who is neither the instance's owner nor an admin, when they open an Explorer address, then they see a refusal (P13, D1): "Only the owner or an admin can open the Explorer on {host}." (X22), "You are signed in as {account name}." (X24) and "Sign in as the owner or an admin, or ask the instance's owner to add you as an admin. This address opens the same page afterwards." (X25). The page shows the top bar alone, with no role line, picker, trail or search, and no name of the thing the address asked for. The account menu still offers "Sign out".
- [ ] **Refusal, signed out.** Given a signed-out reader, when they open an Explorer address, then they see "Sign in as the owner or an admin to open the Explorer on {host}." (X26), "This address opens the same page after you sign in." (X27) and "Sign in" (X28), the one filled button of the page. The page shows the top bar alone, with no role line, picker, trail or search, and no name of the thing the address asked for. After sign-in as the instance's owner or an admin, the same address opens. Given a reader who is signed out during a visit, then they see "You are signed out. Sign in again and you will come back to this page." (X29) with "Sign in" alone in the main area, in the look of the refusal for a reader who is signed out: the top bar shows no role line. After sign-in the same address opens.
- [ ] **The Concepts table.** Given the owner or an admin opens the Explorer, then the page shows the kind line "Graph · everything this instance holds" (K1) and the title "Whole graph" with no sentence under it, then one card: the caption "A concept is a category of words. Its elements are the words that belong to it." (CP1), and a table with the headings "Name", "Sets", "Properties" and "Elements" (X86). Every concept with a superset in the whole graph is a row, in name order from A to Z, whoever wrote it and whether or not it has a signed record, and no row marks its author (D2). Each count follows D7: the Sets count holds every set under the superset, down the class thread to any depth, the superset included (D43); the Properties count holds every property node that the graph joins under the primary property, to any depth, the primary property included; and every element reached through the concept's sets, down the class thread to any depth, counts once (D43). Check figures: on the owner's instance on 2026-12-08 the table held 92 such rows, the row physics glossary entry read 32, 16 and 55, and the row dog read 1, 1 and 1.
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. The table's first read shows "Reading the concepts of this graph…" (X85) over still skeleton rows, and a failed first read shows "The Explorer could not read {name}." (X43) in the table's card with "Try again", where {name} names the table in running words with "the" (X43), as X85 names it: "the concepts of this graph". Counts that arrive after the names show a still skeleton bar in each cell, and a count of nothing shows the figure 0 as text (B34). Counts that fail read "Not counted" (X40), under a strip that reads X43 with "the counts" for {name} (B34) and "Try again". Pressing "Try again" repeats the failed read of that part alone (PRD §5.19): after a failed first read the table reads again, and after failed counts the counts read again while the names stay. Each failure shows in the page, and no alert sits in the top bar (B1). A whole graph with no concept shows "No concepts yet." and "The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them." (L16).

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`: concept header. Each row of the table is one concept, named by its header.
- `39998:<SBA>:superset`: superset. A concept is a row when it has one, and the Sets count includes it.
- `39998:<SBA>:set`: set. The Sets count, every set under the superset to any depth.
- `39998:<SBA>:property` and `39998:<SBA>:primary-property`: property and primary property. The Properties count, every property node under the primary property to any depth.
- `39998:<SBA>:class-thread`: class thread. The Sets and Elements counts follow it to any depth (D43).
- `39998:<SBA>:word`: word. The elements the Elements count reaches.

Element is the product's name for a word that belongs to a concept, and it has no concept of its own (PRD §7.5). The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). A node with no signed record shows like any other.
- Sign-in itself. It stays the product's existing one. The settings page keeps its name "Firmware Explorer" (D15). The account button and the identity header stay the product's own (design call 89).
- The rest of the frame, which later stories add:
  - the link "What the terms mean" (X4), the terms panel and the hints: `tapestry-explorer-finish` #2 (queue story 26);
  - the trail and "Copy link": `tapestry-explorer-connections` #1 (queue story 7);
  - search: `tapestry-explorer-search-tapestries` #1 (queue story 19);
  - the graph picker: `tapestry-explorer-search-tapestries` #2 (queue story 20);
  - the list toggle and "Preview": `tapestry-explorer-finish` #1 (queue story 25);
  - the tabs "Concepts", "Nodes" and "Picture" (X172): `tapestry-explorer-nodes` #1 and `tapestry-explorer-search-tapestries` #3 (queue stories 14 and 21).
- The rest of the Concepts table: "Sits under", the concept headers with no superset, the filter choices (X87), the description on request (X70), the total line, sorting, the filter box and paging come with `tapestry-explorer-read` #2. Until then the table lists its rows on one page. Each name opens its concept from `tapestry-explorer-read` #3.
- The page that cannot read the graph (P15, X30 to X34), the whole page's failed state in B34: `tapestry-explorer-finish` #3 (queue story 27). The not-found page (P14), the whole page's state with nothing to show: `tapestry-explorer-connections` #2 (queue story 8). In this story a failed first read of the Concepts table shows X43 in the table's card.
- An agent as a reader. An agent that holds an admin account is no reader of these pages (D18). Agents use the graph operations.
- Privacy of the graph. Keeping the Explorer to the owner and admins does not make the graph private (open question 45).
- Shared deployments. The first version is for a person's own instance (D13; open question 48).

## Open questions

**Engineering's, decided at Architecture:**

- **Open question 1, counts that follow D7.** On 2026-12-08 the product's own list of concepts counted one property for every concept, stopped five levels down and counted only some kinds of node as elements. Engineering decides how to give counts that follow D7 and a class thread to any depth (D43).

**The owner's, standing as drawn until answered.** The story follows each as drawn. A different answer changes the criterion named.

- **Open question 56, the owner's review of the canvas.** The owner has not reviewed rounds 2 and 3. At that review the owner can overturn any design call this story rests on: 10 (words where pictograms would stand), 15 (what the Properties count counts), 25 (the page's name, the web address and the role line in the top bar), 26 (the entry's place in the menu), 27 (everyone's point of view), 31 (the page head, with the kind line K1), 32 (labels keep the brief's terms, such as the heading "Elements" and "elements" in CP1, which the style guide of the Second Brain product bars on that product's pages), 35 (no motion: the skeleton rows and bars stand still), 68 (the refusal names the account, X24, where the canvas shows a sample key, X23), 84 (X21 stands as words, with no skeleton bar), 85 (the words of an empty Concepts table, L16, which no screen draws), 86 (the reader signed out during a visit, which no screen draws), 89 (the account button and the identity header stay the product's own) and 90 (a count that fails keeps "Not counted" in its cell, under the strip X43). Engineering keeps the drawings in the repository at the named version that follows that review (D12).
- **Open question 6, point of view.** Every list reads from everyone's point of view, the product team's reading of D2 (design call 27). From the instance owner's point of view, the 16 nodes by four other authors on the owner's instance on 2026-12-08 would drop out of the lists. The address carries no point of view. Criteria: top bar and account menu; the Concepts table.
- **Open question 8, the role line and the web address.** A must-ship line the owner has not confirmed (design call 25). Criterion: top bar and account menu.
- **Open question 9, labels a newcomer can follow.** As drawn, labels use the brief's terms exactly, the terms panel and the hints explain them, and the ban on some of these terms stays with the Second Brain product (design call 32). If the owner chooses option (b), every label that holds a term Second Brain bars changes, the heading "Elements" and the caption CP1 among them. Criterion: the Concepts table.
- **Open question 22, what the Properties count counts.** As drawn, it counts property nodes only (design call 15). Criterion: the Concepts table.
- **Open question 57, icon kits.** As drawn, words stand where pictograms would stand in the top bar and the account menu (design call 10). Criterion: top bar and account menu.

## Evidence

This section records the browser run that the ADR's Implementation notes ask for. It ran on 2026-12-09. A production build of the UI ran under `vite preview`, with every `/api` route answered by a fake server that holds 62 sample concepts, one of them with no name. The fake server serves names 40 to a page and counts 50 to a page, and one concept holds 202,000 elements. The run never reached an instance. In Dark and in Light, at full width and at 900 px:

- X21 while the check runs, then the table: the skeleton with X85, names in order, the nameless concept last with X84, then the counts, 202,000 written with its separator. Two names pages and two counts pages went out.
- A names read that fails: X43 with "Try again", and "Try again" reads the names again.
- A second counts page that fails: the strip with X43 and "the counts" over the table, the 12 rows of that page at X40, and the strip's "Try again" fills them.
- An empty graph: L16, and no counts read goes out.
- A guest: the signed-in refusal with X24 naming the reader, no role line, and a menu without the Explorer entry. "Sign out" from that menu: X26 with "Sign in", and no account control in the bar.
- A check that fails: X212, and its "Try again" opens the table.
- The account menu: the owner's badge, X6 under "Searching as", the Explorer entry as plain text, Esc closing it with focus back on "Account menu" and `aria-expanded` false. Below 1024 px the web address leaves the bar and heads the open menu.
- The black wordmark in Light and the white in Dark, and the page ground on X21.
- On the Tapestry Dashboard the owner's menu shows the Explorer entry, and its button carries no `aria-expanded` (Amendment 1, item 3).
- The browser console showed only the fake server's 404s for routes it does not serve, which the account menu and other shared parts of the page call.

A second run on 2026-12-09, after review round 1, rebuilt the UI from this branch and used the same fake server, which could now hold the counts read open. It recorded the four items the first run left out, and X29, each in Light and in Dark:

- The closed account button with no picture: a 44 px circle that holds the first letter of the reader's name and no image, named "Account menu", with `aria-expanded` false. The letter stands at 16.9:1 on the button's fill in Light and 11.35:1 in Dark. The 1 px edge stands at 5.01:1 on the white bar in Light and 6.66:1 on the bar in Dark.
- The bars in the count cells while the counts read is pending: 186 still bars, three in each of the 62 rows, each 32 by 12 px with no animation and `aria-hidden`. No count cell held a digit or X40, and no strip showed.
- The focus outline: Tab lands first on the account button, which draws a solid 2 px ring 2 px outside it. The ring is `rgb(114, 55, 255)` in Light, at 5.67:1 on the white bar, and `rgb(167, 139, 250)` in Dark, at 6.27:1 on the bar.
- The one filled button: "Sign in" (X28) under X26 is the only button in the main area, 44 px high, with white text at 5.67:1 on `rgb(114, 55, 255)`, at full opacity.
- X29: "Sign out" from the open table's account menu ends at X29 with "Sign in", on the same address, and no account control stays in the bar.

`vite dev` cannot serve the CommonJS modules in `src/lib` to the browser, an older limit that `appearance.js` hits too. A production build serves them.

The ADR's Measured section records the counts measurement that its Implementation notes ask for. A warm counts page of 50 rows answered within its 2 s bound.

**On staging and production (2026-12-10).**
- **Staging.** TapestryProtocol/tapestry#298 merged at 05:00:30 UTC as `17d586a51`. Deploy run 48476228364 succeeded in 1 min 53 s. The smoke test passed signed out, and `/explorer` showed the sign-in prompt.
- **Production.**
  - The promotion, TapestryProtocol/tapestry#314, was cut at `02d5821c8`, staging's head after story 2's staging record. Its bundle held 22 merged PRs: this story's #298, story 2's #309 and #310, and 19 more.
  - It merged at 19:25:47 UTC as `acac0c9bd`, with `--match-head-commit`, after a safe verdict on the first check (19:25:44). Deploy run 48628039814 succeeded in 1 min 44 s.
  - The smoke test was clean on all five tiers, signed out. Production served the bundle staging had served, and its API docs list `graph list-concepts`. The list answered 401 to a signed-out caller, and `/explorer/concepts` showed the sign-in prompt with no console error.
- **Not yet:** no one has opened the Explorer as the owner or an admin on staging or production.

## Deviations

- **The cursor's position is `[name, tapestryKey]`,** and Cypher lowercases the name with `toLower($afterName)`. The statement takes `$afterName` and `$afterKey` as parameters, both null on the first page, so the cursor never enters its text. Only the checked `limit` does, as C1 asks.
- **An empty name sorts and answers as no name** and comes last, as `R.nodeOf` answers an empty name as null.
- **`countParts` sends two reads, one per walk,** through a private count statement. `_conceptParts.js` exports only the ADR's three names. `propertiesWalk` names its parameter `rels`, since `R`, the ADR's name for it, already names the reads module in `list-concepts.js`.
- **The declaration's strings name no relationship type,** since LC19 bars one in code. The properties walk reads "through property membership".
- **`docs/STACK.md` counts the operations afresh:** 50 built and 68 planned. Its figures were stale before this story.
- **`onReadStatus` acts only while the state is owner or admin,** so the gate, like the page, drops a late graph answer (Decision 3).
- **`onSignInStart` acts only with no sign-in under way, and `onSignInEnd` only while one is pending,** so a second press or a stray end starts nothing.
- **`stood` keeps its value on a signed-out answer, a failed answer and a read's 401.** The ADR clears it only on a move to refused, so X29 stays X29 when a later check answers unauthenticated.
- **`classify` reads an empty classification or pubkey as missing,** so the answer counts as failed. `fill` treats a null value as missing and throws.
- **`onTrigger` ignores its reason.** "Try again" and "Sign out" each ask for one check the same way.
- **A counts read that fails partway,** a case the ADR's states table does not draw: a row that holds its counts shows them, a row without counts shows a bar while the read is pending and X40 after it, and the strip shows when some row reads X40. `explorerConcepts.js` holds these states.
- **The names "Try again" reads from the first page again,** and rows show once the last names page answers. P17 allows a restart or a resume.
- **An empty names answer sends no counts read.** The page shows L16.
- **The counts strip sits inside the table card,** between the caption and the table, as the guide's "Failed, with rows shown" and P18 place it. This build reads design call 90's "over the card" as over the table.
- **The page's own status region mounts only while the check runs and on X212.** During the names read, test P16 fails any empty element that assistive technology can reach in the main area. The card's caption region mounts empty and takes X85 one render later, so a screen reader announces it on every open.
- **A skeleton row holds one bar for the name, 160 px wide, and a pending count cell a 32 by 12 px bar,** each hidden from assistive technology. Design call 78 allows the literals.
- **The frame passes `AuthContext`'s own `login` to the menu.** The menu mounts only while the gate holds a pubkey, so its "Sign in with nostr" never shows.
- **The web address leaves the bar below 1024 px only while the menu is mounted.** With no menu, the address stays in the bar at every width.
- **`headNote`'s 1024 px cut is a `matchMedia` check in `BrainstormUserMenu`,** the cut `styles.css` uses. It runs only when a caller passes `headNote`, and it follows the window through the query's change event, so a resize while the menu is open moves the line at once.
- **With `buttonLabel`, the account button keeps `title={displayName}` as a tooltip,** and only then hides its letter from assistive technology, so other pages keep today's button name.
- **`AvatarMenuLink` takes `showIcon` and `current`.** The current entry is a `span` with `aria-current="page"` that keeps the `bs-usermenu-link` class.
- **A document `keydown` listener catches Esc while the menu is open,** as `AppearanceControl`'s popover does. It closes the menu on every Esc. It puts focus back on the account button only when focus sits inside the menu, on the page body or nowhere, so a reader who tabbed past the menu keeps their place. ADR Amendment 2 gives Decision 5's last paragraph the condition, and menu tests U3, U6 and U7 pin its three cases.
- **An entry with an audience the menu does not know shows to nobody,** and `destinationLinksFor`'s comment says so.
- **The menu's text takes the design system's font shorthand tokens,** since the product's menu markup takes no type class.
- **The open menu scrolls inside `max-height: calc(100vh - var(--top-bar-h))` and `max-width: calc(100vw - var(--space-6))`,** so "Sign out" stays in reach in a short or narrow window.
- **"Searching as" and "Appearance" align left,** so their heads line up with the X6 line under them.
- **The point-of-view choices keep their words on one line** (`white-space: nowrap`). In the browser run "My WoT" wrapped onto two lines.
- **`.explorer a` and `.explorer a:hover` set `--text-link` at the root,** so the product's global link rules cannot paint an Explorer link.
- **The focus rule adds `.explorer .bs-usermenu :focus-visible`** to outrank the product's `.bs-appearance-option:focus-visible`, which comes later in the bundle.
- **The disabled "My WoT" and a disabled entry take `--text-muted` at full opacity,** the guide's rule for a control the reader cannot use now.
- **The role badge is text in the caption's size and the body color,** as the guide's menu entry asks.
- **While a sign-in is pending, the filled "Sign in" (X28) draws at half opacity.** The mounted `Button` draws a disabled button at `opacity: 0.5` (`ds/Button.jsx:81`). The design guide lists "An opacity under 1 on a box that holds text" among the things the Explorer does not use (design guide line 668). The guide gives the filled Button no disabled look, and Decision 7 keeps `ds/` as the design system publishes it. The book's close carries the question to the product team.
- **A failed part shows its title and "Try again" alone,** as the B34 rows draw X212 and X43 (design guide lines 2428 and 2431). The design guide's rule V15 (line 441) and the style guide's failures rule (line 69) ask for two sentences more, one on what happened and one on what to do, and the words file holds none for either. The build follows B34 (`FailurePanel.jsx:15-18`). The book's close carries the question to the product team.
- **The token script lets a later `:root` value win in Dark over an earlier `.dark` value.** It skips every at-rule that holds no `:root` or `.dark` rule, so a type class inside an `@media` would not reach `explorer-tokens.css`. An at-rule that holds one stops the script with an error, unless it is an unprefixed `@keyframes` or `@font-face`, which the script skips whole. Today's stylesheets hold no such case.
- **`ds/SOURCE.md` and the ledger row name the published page by version alone,** under the public-repo rule.
- **`App.jsx` routes through `EXPLORER_PATH` from `avatarMenuLinks.js`,** as its other top-level routes take their paths, so the menu entry and the route share one value (Decision 6).
- **`/explorer` goes last in `DESIGN_SHELL_PATH_PREFIXES` and in `ui/index.html`'s list,** since appearance-setting P2 compares the two lists in order.
- **`list-concepts`' description names `concepts` in backticks.** Staging's test HM1 (`test/operations/help-matches-answers.test.js`) requires every operation's help to name each list of its answer by its key. That rule reached this branch with the merge of staging before the PR, after review round 2, and the gate's HM1 failed on it. The words were added; nothing else changed.

## Linked artifacts

- ADR: [engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md](../../decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md) (accepted 2026-12-09; Amendment 1 came at Implementation and Amendment 2 at review round 1, and the owner ratified both at the gate after review round 2, on 2026-12-09), with Amendment 6 to [ADR graph-operations-first-slice/0011](../../decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md)
- Test plan: [1-open-the-explorer-and-see-every-concept.test-plan.md](./1-open-the-explorer-and-see-every-concept.test-plan.md) (approved 2026-12-09)
- Review: `engineering-team/reviews/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md` (rounds 1 and 2)
