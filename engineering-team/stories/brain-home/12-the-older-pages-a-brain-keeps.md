# Story 12: The older pages a brain keeps

Status: Built, waiting for the owners' approval. The story, the decision record and the test plan were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-31

## Background

A brain is one person's own place. The older Brainstorm tools in `public/` are for an install that serves many people, and they are not part of it. The app on a brain links to three of the older pages: the legacy dashboard, Manage Administrators and a task's history. Manage Administrators opens a fourth, one administrator's page. The owners have decided that a brain serves these four and no others, and that they are for the brain's owner and its admins.

## User-facing description

As the owner of a brain, I want it to serve only the older pages it links to, and to serve them to me and my admins, so that the brain holds nothing that isn't part of it.

## Acceptance criteria

- AC1 (What is kept): On a brain the owner and an admin can open the legacy dashboard, Manage Administrators, one administrator's page and a task's history. The pieces those pages load, the header, the footer and the menu, come too.
- AC2 (Everything else): On a brain every other `.html` file in `public/` answers `404` with the fixed text `Not found`, for every caller, at each of its addresses and however the address is spelled.
- AC3 (Who gets them): Anyone but the owner and the admins gets that same `404` for the kept pages and their pieces, at each of their addresses. The answer doesn't say which pages are kept. A private brain sends a visitor to its sign-in page first, as it does for every page.
- AC4 (One address each): A kept page is served at its address under `/legacy/`. For the owner and the admins its other addresses lead there, with the query.
- AC5 (Links): On a brain a kept page shows the owner and the admins no link to a page the brain doesn't keep. Its menu holds the entries of the owner's menu that lead to kept pages. That is Manage Admins.
- AC6 (The app's menus): On a brain the account menus offer Legacy Dashboard to the owner and the admins alone.
- AC7 (Names shown as they are): The kept pages and the analysis page show each name and value from their data as text, and put it in a link's address encoded. The task page's Run Task button takes the task's name from the page. For ordinary values each page looks and works as it did.
- AC8 (Off a brain): An install that is not a brain serves every older page at every address, to every caller, as before. The five page files of AC7 are the same files there.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- The words on the kept pages. The dashboard has no text of its own for an admin, and Manage Administrators and one administrator's page tell an admin that they are the owner's.
- The styles, scripts and pictures in `public/`, which a brain still serves.
- The other older pages, which a brain doesn't serve.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0008-a-brain-keeps-the-older-pages-it-links-to.md`
- Test plan: `engineering-team/stories/brain-home/12-the-older-pages-a-brain-keeps.test-plan.md`
