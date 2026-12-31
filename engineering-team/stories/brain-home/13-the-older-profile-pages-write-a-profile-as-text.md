# Story 13: The older profile pages write a profile as text

Status: Built, waiting for the owners' approval. The story and the test plan were written together with the code, and neither has passed a gate.
Epic: `brain-home`
Date: 2026-12-31

## Background

Three older pages show one person's profile: `profile.html`, `profile_deprecated.html` and `profile_backupBeforeObserverSelector.html`, all in `public/pages/`. Story 12 says how five other page files write the values they show. This story says the same of these three. The files are the same in every install. A brain doesn't serve them, and any other install does.

## User-facing description

As someone who opens a profile on one of the older pages, I want to see each name and value as its author wrote it, and links that lead to the addresses they show.

## Acceptance criteria

- AC1 (Fields): Each field of a profile is shown as text, its label included. The website is a link to its address, and the event's id is a link to the event on njump.me.
- AC2 (About): The about text is shown as text. Each `http://` or `https://` address in it, up to the next space or line end, is a link to that address and opens in a new tab.
- AC3 (Counts and reports): Each count, score and report type is shown as text. Each count that has a list links to that list.
- AC4 (Addresses): A value that becomes part of a link's address, or of the address the page asks for a key, is encoded.
- AC5 (Picture): A profile's picture is shown when its address is `http:` or `https:`, or a path of the install. Otherwise the page keeps its own picture.
- AC6 (Ordinary profiles): For an ordinary profile each page looks and works as it did.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- One script for the three pages. Each file is changed in place, in the same way.
- The header, the footer and the observer menu that the pages load.
- The other older pages.

## Linked artifacts

- Test plan: `engineering-team/stories/brain-home/13-the-older-profile-pages-write-a-profile-as-text.test-plan.md`
