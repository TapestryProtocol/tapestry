# Story 2: One bar and Linen on a brain

Status: Built, waiting for the owners' approval. The story, the tests and the ADR were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-29

## Background

A brain has two top bars. Home, Connect, Advanced and Settings share one that names the brain and has no logo. The Explorer has another, with the Brainstorm wordmark and the words "Your instance", and no way to Settings or Advanced.

The Explorer and the sign-in page wear Linen, skin 2 of the Tapestry design system (story `tapestry-explorer-finish` 6). The other four pages of a brain still have the earlier look, so a person who signs in sees one look, then another on Home, then the first again in the Explorer.

## User-facing description

As the owner or an admin of a brain, I want the same bar and the same look on each of its pages, so that I can tell I am still in my brain and can get from any page to the others.

## Acceptance criteria

- AC1 (One bar): On a brain, Home, Connect, Advanced, Settings and every page of the Explorer have the same bar. From left to right it holds the Tapestry logo, the brain's address, `Home`, `Settings`, `Advanced` where that is turned on, and the account button. The page in view is marked. On the Explorer no link is.
- AC2 (The logo): The logo links to `/` and is named `Home` for a screen reader. It is the same drawing the launch page shows, at that page's heights: 36 px, and 32 px in a window of 860 px or less. In Dark it is the version for dark grounds.
- AC3 (The Explorer's own parts): On a brain the Explorer's bar shows an admin `You are an admin here` before the account button. Its account menu keeps the "Firmware safety" group, the "Searching as" note, opening on the safety signal, and closing when another floating part opens. The Brainstorm wordmark and "Your instance" are gone.
- AC4 (Off a brain): On an install that is not a brain, the Explorer's bar has the markup, the words and the picture it had.
- AC5 (Before the answer): Until the install says whether it is a brain, the answer this browser kept from last time decides which bar the Explorer shows and whether the other four pages wear Linen. With no kept answer the earlier bar and look stand until the install answers.
- AC6 (One line): The bar is one line, 64 px high, from 320 px up. The address gives way first: it is cut with an ellipsis and its whole text is its title. Under 700 px the small mark stands for the logo, 32 px high. The Explorer keeps its own least width of 760 px.
- AC7 (Linen on the brain's own pages): On a brain, Home in each of its states, Connect, Advanced, Settings with Advanced off and on, and their account menu are in Linen, in Light and in Dark. Apart from the bar their parts, order and words are the ones they had.
- AC8 (Only there): `/` on an install that is not a brain, and every other page of the app, draws as before. Without `data-skin` the brain's pages draw as before too, apart from the bar's new logo.
- AC9 (Readable, and visible focus): Text reaches 4.5:1 on its ground, the edge of a control 3:1 against what it holds, and every control shows where the keyboard is.

## Concepts touched

None. The story changes how pages look; it reads and writes nothing in the graph.

## Out of scope

- The Explorer's layout and the words inside it.
- The ground `ui/index.html` paints before the app loads.
- The older pages an account menu leads to, such as the Dictionary and the dashboards.
- A bar that stays in place while Home, Connect, Advanced or Settings scrolls. The Explorer's does, as before.
- The repo's top-level `brand/` still holds the earlier logo. Bringing it up to date is a separate decision for the owners.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`
- Test plan: `engineering-team/stories/brain-home/2-one-bar-and-linen-on-a-brain.test-plan.md`

## Deviations

- At 320 px with Advanced turned on, the logo, three links and the account button fill the line, and the address has no room at all.
- Story 1's AC16 gives section headings 22 px and the figure weight 600. In Linen a section heading is 20 px, and the figure keeps 20 px at weight 530.
- The app learns whether an install is a brain only for its owner or an admin. A visitor who is signed out, or signed in as someone else, sees the Explorer's earlier bar over the message that tells them to sign in or that they have no access, Brainstorm wordmark included.
