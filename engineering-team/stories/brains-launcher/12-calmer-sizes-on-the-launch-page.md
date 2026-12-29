# Story 12: Calmer sizes on the launch page

**Status:** Draft, awaiting the owner's approval. The page and its tests were written before that approval.
**Created:** 2026-12-29
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 11.

## Background

Story 11 gave the launch page its new look. Its parts are far larger than people are used to. The three bars of the front
door take 57% of a window of 1440 by 900 pixels. Sign in is 72px tall, and seven brains take over 1,100px. This story makes
each part a normal size. The colours, the fonts, the leaning bars and the threads stay.

## User-facing description

As someone who launches and looks after brains, I want the parts of the page to be a normal size, so that I can see what I
came for without scrolling.

## Acceptance criteria

- [ ] **AC-1 Type has a ceiling.** The statement on the front door is at most 56px. The name of a page is 32px, and nothing
      but the statement is larger. A section is 22px, the name of one of your brains, a figure such as "2 days" and what you
      type as a name are 20px, and sentences and buttons are 16px. Sign in has an 18px label. In a window under 700px wide the
      page name is 28px, a section 20px and a name 18px. No text is under 14px.
- [ ] **AC-2 Controls are a normal height.** A button is 40px tall, Launch 44px and Sign in 48px. In a window of 860px or less
      no button is under 44px. The name field is 52px and the top bar 64px. A label that needs more than one line makes its
      button taller.
- [ ] **AC-3 A row is as tall as its words.** In a wide window, the row of a brain with its name, one line of text and its
      links is at most 104px.
- [ ] **AC-4 The first screen shows what the page is for.** At 1440 by 900 and at 1280 by 720, the front door shows the
      statement, the line under it, Sign in and the note on who can read a brain without scrolling, and the statement takes at
      most 40% of the height. Signed in with seven brains at 1440 by 900, at least five whole rows show.
- [ ] **AC-5 Nothing else changes.** Every word, state and action of story 11 is as it was. At 320, 390, 700, 820 and 1440
      pixels wide, in light and dark, no thread touches a word and nothing is wider than the window.

## Concepts touched

None. This is the launcher's page in `deploy/`.

## Out of scope

- The launcher's server code and API, and what the page does.
- The rules in `page.css` for parts that this page does not have.
- A second look for the page.

## Linked artifacts
- ADR: none. The page keeps its three files. `page.js` changes only in the numbers that draw the bars and threads.
- Test plan: `engineering-team/stories/brains-launcher/12-calmer-sizes-on-the-launch-page.test-plan.md`
- Review: not done
