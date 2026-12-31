# Story 10: The tab icon on a brain

Status: Built, waiting for the owners' approval. The story, the decision record and the test plan were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-30

## Background

The app has one page, `ui/index.html`, and it names Brainstorm's icon. Nothing changes that icon later, so the browser's tab shows a cloud with a lightning bolt on every screen of a brain. The page a brain is launched from shows the Tapestry mark in its tab. The older pages that a brain links to name Brainstorm's icon too, or none.

## User-facing description

As the owner or an admin of a brain, I want the tab to show the Tapestry mark on every screen, so that I can find my brain among my tabs.

## Acceptance criteria

- AC1 (Every screen of the app): On a brain, for its owner and its admins, the tab's icon is the Tapestry mark at every address of the app.
- AC2 (The same picture): The icon is the drawing the launch page has in its tab.
- AC3 (From the start): On a first visit the browser asks for the Tapestry mark and never for the old icon as the tab's.
- AC4 (Nothing more is told): A visitor who is not signed in, or is signed in as neither the owner nor an admin, gets the same page, headers and icon from a brain as from an install that is not one.
- AC5 (Off a brain): On an install that is not a brain every caller has the icon and the title there were.
- AC6 (Signing in and out): Where a person signs in or out without a page load, the icon changes with the page.
- AC7 (Older pages): The pages outside the app that its own links lead to, the legacy dashboard, Manage Administrators, a task's details and Task Queues, have the Tapestry mark for whoever AC1 names. The other older pages are unchanged.
- AC8 (Titles): No title is changed.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- The titles of a brain's screens. Several say "Brainstorm Search".
- The older pages that no link in the app leads to, the Neo4j Browser, the API's documentation page, and `/favicon.ico`, which answers 404.
- The Brainstorm logo drawn inside a page, such as the search page's.
- A version of the mark for dark tab strips. The launch page has none.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0006-the-tab-icon-follows-the-mark.md`
- Test plan: `engineering-team/stories/brain-home/10-the-tab-icon-on-a-brain.test-plan.md`
