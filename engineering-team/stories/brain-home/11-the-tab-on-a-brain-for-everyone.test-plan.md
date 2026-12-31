# Test Plan: Story 11, The tab on a brain, for everyone

Story: `engineering-team/stories/brain-home/11-the-tab-on-a-brain-for-everyone.md`
ADR: `engineering-team/decisions/brain-home/0007-the-tab-is-tapestrys-for-everyone.md`
Date: 2026-12-31
Status: Waiting for the owners' approval

## Coverage map

TI tests are in `test/brain-tab-icon.test.js`, FV tests in `test/brain-first-visit.test.js`. The last column names one fault put into a copy of the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1 | TI2: the app's page for five kinds of caller; TI4: the older pages behind `/legacy/`; TI8: Task Queues; TI10: the real app on a public brain, every page file at each of its addresses and in odd spellings, the API's documentation, `/favicon.ico` | visitors sent the file as it is: TI2, TI4, TI9, TI10, TI13, FV2. The step above the static folders left out: TI10. The other older pages left alone: TI4, TI10. `/favicon.ico` not answered: TI10. The documentation's own icon kept: TI10 |
| AC2 | TI1: the words are in one file; TI3: which titles change and to what, the two joined forms included, and that a `<title>` in a drawing in the body doesn't | the title left alone: TI2, TI3, TI4, TI10, TI13. Every title replaced: TI3, TI4. A joined title replaced whole: TI3, TI4. The whole page searched: TI3 |
| AC3 | TI2, TI3, TI4, FV2, FV4: the line, and the rest of the page | the line sent to everyone: TI2, TI4, TI9, TI10, TI13, FV2, FV4. The line sent on every older page: TI4 |
| AC4 | TI2, TI11, FV3: compared with the plain file server, for the owner, someone else signed in and nobody | the app's page changed off a brain: TI2, TI9, FV3. The static pages changed off a brain: TI11 |
| AC5 | TI6, TI7: no file of the app writes an icon or a Brainstorm title | the app puts the old icon back once it has its answer: TI6, TI7 |
| AC6 | TI9: three pages, three tags, and a kept copy of one is never confirmed for another | a shared cache allowed to keep the page: TI2, TI4, TI10, FV1 |
| AC7 | TI12, TI14, and the open lists in `test/read-access-gate.test.js` and `test/read-access-sweep.test.js` | the mark not opened: TI12, the gate, the sweep. All of `/brand/` opened: TI12, TI14, the gate, the sweep. `/favicon.ico` opened as well: TI12, TI14, the sweep. The step mounted above the read gate: TI14, the sweep |
| AC8 | TI13: two brains with other names, owners and looks | the owner's public key put in the page: TI2, TI13, FV1, FV2 |

## Verification

The tests were written first and run on the code this story started from:

```
brain-tab-icon: 5 passed, 9 failed
brain-first-visit: 11 passed, 1 failed
read access, the gate: 23 passed, 1 failed
```

TI1, TI5, TI8, TI11 and TI14 passed there. They hold what has to stay as it was.

The rule for joined titles came after the rest. Its cases were added first, and failed on the code as it then was:

```
brain-tab-icon: 12 passed, 2 failed
```

## Checked in a browser

Chromium against the real `src/app.js` with a built `dist/` and no graph database, on the starting build and on this one. The requests were read at the server.

- Twenty-one addresses, on a private and a public brain and on a private and a public install that is not one, as the owner, an admin, someone else signed in, and nobody: 336 loads on each build. On a brain no title said Brainstorm and every page named the mark. `/favicon.ico` and `/api/ready` have no page. This was before the rule for joined titles, which was then read in Chromium on five older pages, three of them with joined titles, and on Home.
- On a public brain, signed out, signed in and signed out again without a page load: the mark and "Your brain" at each step.
- Off a brain, 1,820 answers on a public install and as many on a private one were compared between the two builds, with status, headers and body. None differed on the public one. On the private one two did, the mark's file for someone else signed in and for nobody, which AC7 opens.

## Not covered

- A running brain with its graph database, a phone, and any browser but Chromium.
- The tab strip itself. What was read is the icon the page names, its title and the addresses the browser asks for.
- Task Queues with real queues.
- `vite`'s dev server.

## How to run

```
node test/brain-tab-icon.test.js
node test/brain-first-visit.test.js
node test/read-access-gate.test.js
node test/read-access-sweep.test.js
```
