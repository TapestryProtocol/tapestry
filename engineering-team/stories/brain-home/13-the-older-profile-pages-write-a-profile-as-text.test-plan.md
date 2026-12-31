# Test Plan: Story 13, The older profile pages write a profile as text

Story: `engineering-team/stories/brain-home/13-the-older-profile-pages-write-a-profile-as-text.md`
Date: 2026-12-31
Status: Waiting for the owners' approval

## Coverage map

The tests are in `test/brain-older-pages.test.js`, beside those of story 12, because they run a page's own script against the same stand-in elements. Each one runs all three pages. The last column names what was taken out of a copy of the finished pages, one at a time and in each of the three files. Each time, only the test in that row failed.

| Criterion | Test | Taken out |
|---|---|---|
| AC1 | BO13: a name with angle brackets, an ampersand and quotes, in each field and as a label; a field whose text begins with `<a`; the two links | the event's link as an element; the fields as text |
| AC2 | BO14: an about text with two web addresses and a line break, one that is an address, one with none, and a number | the about text built from text and links |
| AC3 | BO15: the reports table, the counts and their links | the row of totals; the rows of report types; the links of the counts |
| AC4 | BO16: the links to the review page, njump.me and the social sites, and the address asked for a key | the encoding in each of the four; only `profile.html` asks for a key |
| AC5 | BO17: six addresses, and a picture that doesn't load | the check of the address |
| AC6 | the comparison below | |

## Verification

The tests were written first and run on the code this story started from:

```
brain-older-pages: 12 passed, 5 failed
```

The twelve are story 12's.

## Checked against the starting pages

The real `src/app.js` off a brain, in headless Chromium at widths of 1440 and 390, with stand-in answers for the profile and its counts. The profile had a name, a NIP-05 address, an about text with two web addresses and a line break, a website, a Lightning address, a picture and two social names.

- On each page and at both widths the pictures before and after are the same in every pixel. The visible text and every link's address are the same too.
- Clicking the links in the about text, the website, the event's id, the njump.me link and the count of follows opened the same addresses before and after.

## Not covered

- A real profile from a relay, and a running install with its graph database.
- Any browser but Chromium.

## How to run

```
node test/brain-older-pages.test.js
```
