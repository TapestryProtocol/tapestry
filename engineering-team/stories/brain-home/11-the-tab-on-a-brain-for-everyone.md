# Story 11: The tab on a brain, for everyone

Status: Built, waiting for the owners' approval. The story, the decision record and the test plan were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-31

## Background

Story 10 put the Tapestry mark in the browser's tab on a brain, for the owner and the admins alone. Anyone else still got Brainstorm's icon and the title "Brainstorm Search". So did the owner, on the sign-in page, before the session began. The owners have since decided that nothing in a brain's tab says Brainstorm, whoever is looking.

## User-facing description

As the owner of a brain, I want its tab to show the Tapestry mark and a title that doesn't say Brainstorm on every page and for every visitor, so that the brain looks like one thing before and after I sign in.

## Acceptance criteria

- AC1 (Every page, every caller): On a brain, every page the server sends names the Tapestry mark as its icon, for a visitor who is not signed in, a person who is neither the owner nor an admin, an admin and the owner. That covers the app at all its addresses, the older pages a brain keeps (story 12), the API's documentation and Task Queues. `/favicon.ico` leads to the mark.
- AC2 (Titles): On a brain no title says Brainstorm. Where the page file's title joins the word to something else with " - ", at its start or its end, the word goes and the rest stays: "Task Explorer - Brainstorm" is "Task Explorer". Any other title that says it becomes the heading of the brain's Home. Every other title stays.
- AC3 (Nothing else in the page): The line that tells the app it is on a brain still goes to the owner and the admins alone. The look, the fonts and the words in the page are as they were for every caller.
- AC4 (Off a brain): An install that is not a brain answers as before, byte for byte, for every caller and address, with one exception: the file of AC7 is open on a private one too, because the list of open addresses is the same for every install.
- AC5 (In the browser): Nothing in the app puts Brainstorm's icon or title back on a brain, after a sign-out without a page load included.
- AC6 (Caches): After a sign-in, a sign-out or the update to this version, the browser gets the page that goes with it and not a kept copy of the other.
- AC7 (A private brain): Its sign-in page can show the mark. One file is opened to everyone for that, and nothing else.
- AC8 (Nothing of whose brain it is): Two brains with other names, owners and looks send a visitor the same sign-in page, byte for byte.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- The word Brainstorm and its logo inside a page.
- The Neo4j Browser at `/browser/`, which the web server in front of the app hands to Neo4j.
- Better titles for the older pages. Those named only "Brainstorm" now share one title, as they did.
- A version of the mark for dark tab strips.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0007-the-tab-is-tapestrys-for-everyone.md`
- Test plan: `engineering-team/stories/brain-home/11-the-tab-on-a-brain-for-everyone.test-plan.md`
