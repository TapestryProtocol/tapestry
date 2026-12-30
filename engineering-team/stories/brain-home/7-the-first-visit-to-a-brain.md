# Story 7: The first visit to a brain

Status: Built, waiting for the owners' approval. The story, the decision record and the test plan were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-30

## Background

Home, Connect, Advanced and Settings wear the brain's look once the app knows that the install is a brain. It learns that from `lifecycle setup-status` and keeps the answer in the browser. On a first visit nothing is kept, so until the answer comes `/` shows Brainstorm search, `/settings` shows its earlier look, and `/connect` and `/advanced` are blank. A new owner sees that first.

If the answer never comes, a page that waits for it waits for good.

## User-facing description

As the owner or an admin of a brain, I want the first page I see after signing in to be my brain's, in its look, so that a new brain doesn't look broken.

## Acceptance criteria

- AC1 (From sign-in to Home): In a browser that has never opened this brain, the first thing the app draws at `/` after a sign-in is the brain's bar and heading in the chosen look. Search is never drawn.
- AC2 (Straight to a page): The same holds for a first visit to `/settings`, `/connect` and `/advanced`. "Page not found" is never drawn there.
- AC3 (The look): With no kept answer the page wears the look `readLook` gives, Linen or Kilim, from the app's first drawing, and its fonts are asked for before the app loads.
- AC4 (An old answer): A browser that kept "no" for an install that has since become a brain starts in the brain's page too.
- AC5 (Nothing more is told): A visitor who is not signed in, or is signed in as neither the owner nor an admin, gets the same page and the same headers from a brain as from an install that is not one.
- AC6 (Off a brain): On an install that is not a brain every caller gets the page as it was built, with the headers it had. Pages, words and the first drawing are as before.
- AC7 (Late, failed or no answer): A late answer leaves the brain's loading line up until it comes. A failed one ends in Home's read error with its button, or in the page itself where that needs nothing from the answer. One that hasn't come after 10 seconds counts as failed.
- AC8 (One read): A first visit to Home reads setup once.
- AC9 (Words): No sentence on any page is added or changed.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- Which choice of look wins when the launch page and the brain disagree.
- A browser that blocks storage. It keeps no answer, so it starts as before.
- Signing in from the search page of a public brain. The page is already open, so search stays until setup answers, as before.
- Signing out on Settings, which leaves the earlier look, as before.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0004-a-brain-says-so-in-the-page-it-serves.md`
- Test plan: `engineering-team/stories/brain-home/7-the-first-visit-to-a-brain.test-plan.md`

## Deviations

- Off a brain, an owner whose setup answer never comes used to get a blank `/connect` and `/advanced` for good. After 10 seconds they now get "Page not found", as they do when the answer fails.
