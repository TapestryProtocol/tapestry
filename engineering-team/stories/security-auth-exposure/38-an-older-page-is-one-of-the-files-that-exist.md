# Story 38: An older page is one of the files that exist

**Status:** In progress
**Created:** 2026-12-31
**Type:** Bug
**Epic:** `security-auth-exposure`

## Background

The older pages are files in `public/`. `src/app.js` serves each one at `/legacy/` and its file's name, and sends the same
name without `/legacy/` there. This story says which names that route knows and what it answers for any other.

## User-facing description

As someone who opens an older page, I want each page at its own name, and a plain answer when there is no such page.

## Acceptance criteria

- [ ] **AC-1 A page's name is one of the files that exist.** The names are those of the `.html` files directly in
      `public/pages/customers/`, `public/pages/manage/`, `public/pages/` and `public/`, listed when the server starts.
      Only regular files count, and none whose name starts with a dot. A folder that isn't there has no pages. A name in
      more than one folder is the first folder's page, in that order.
- [ ] **AC-2 Every page keeps its addresses.** Each of those pages is served at `/legacy/<name>`, and `/<name>` leads
      there with its query, for every caller who may read the install. On a brain that holds for the pages it keeps, for its
      owner and its admins (story brain-home #12). Where the web app is built,
      `/index.html` is the app's own page.
- [ ] **AC-3 A page that is not there gets a plain answer.** For any other name that the server can decode, both addresses
      answer `404` with the fixed text `Not found`, as plain text, the same for every caller who may read the install. A
      name that it cannot decode is refused before the route.
- [ ] **AC-4 A page that can't be served gets a plain answer.** When a page's file can't be read, the answer is `500` with a
      fixed sentence, as plain text.
- [ ] **AC-5 The route writes no name from a request to the log.** It writes a line only when a page can't be served, and the
      line doesn't name the page.

## Concepts touched

None in the concept graph.

## Out of scope

- The files that the static folders serve at `/`, `/control/` and `/legacy/`.
- Who may read an install (story 31).

## Open questions

None.

## Linked artifacts
- ADR: none of its own. The fixed sentences follow `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md`.
- Test plan: `engineering-team/stories/security-auth-exposure/38-an-older-page-is-one-of-the-files-that-exist.test-plan.md`
