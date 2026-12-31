# Test Plan: Story 38: An older page is one of the files that exist

**Story:** `engineering-team/stories/security-auth-exposure/38-an-older-page-is-one-of-the-files-that-exist.md`
**ADR:** none of its own
**Date:** 2026-12-31

## Coverage map

The OP tests are in `test/older-pages.test.js`. They ask the real app over HTTP, on a brain and on an install that isn't one.

| Criterion | Test | Level |
|---|---|---|
| AC-1 | OP7: the pages are the regular files listed at the start, except those whose name starts with a dot | integration |
| AC-1 | OP8: a folder that isn't there has no pages, and the app starts without it | integration |
| AC-1, AC-2 | OP1: every page comes under its own name, for every caller, on a brain and off one | integration |
| AC-2 | OP2: a page's name alone leads to the page, with its query, but for index.html where the app's own page has that address | integration |
| AC-3 | OP3: a name that is not a page gets the plain answer at both addresses, for every caller | integration |
| AC-3 | OP6: a private install answers a visitor the same for a page and for a name that is not one | integration |
| AC-4 | OP5: a page that can't be read gets a plain answer with none of the error in it, on a brain and off one | integration |
| AC-5 | OP4: the log holds no name from a request | integration |

`test/brain-tab-icon.test.js` (TI10 and TI11) holds the pages at their addresses in the static folders.

## Edge cases

- Five callers: a visitor, a local caller, the owner, an admin, and someone else who is signed in.
- A name with a space, an accent, punctuation or a line break, a very long name, and the names every JavaScript object has.
- A `HEAD` request, and one for a part of a page that the page doesn't have (OP9).
- A page whose file has gone since the start, one that is there and can't be opened, and one that stops partway (OP10).

## Not covered

- The order of the folders for a name that is in two of them. No name is today.
- An install behind its web server.

## How to run

```
node test/older-pages.test.js
```

OP2 depends on whether the web app is built. Run the suite with `dist/` and without it.
