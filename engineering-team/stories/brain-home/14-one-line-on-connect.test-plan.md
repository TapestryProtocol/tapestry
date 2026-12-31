# Test Plan: Story 14, One line on Connect

Story: `engineering-team/stories/brain-home/14-one-line-on-connect.md`
ADR: `engineering-team/decisions/brain-home/0009-one-line-on-connect.md`
Date: 2026-12-31
Status: Waiting for the owners' approval

## Coverage map

The tests are in `test/brain-home.test.js`. The last column names faults put into the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1 | k: the line and what Copy takes; k2: the constant, another host and its port; r: a copy that fails | the script at a branch: k, k2, k3. Copy takes the address alone: k. A fixed address in the line: k2, k3. No `https`: k, k2, k3 |
| AC2 | k: every sentence in order for the owner | no field for the owner: k. The last steps after the list: k. The paragraph on where it goes left out, or put under the field: k |
| AC3 | k: all that an admin reads, and no field | no line for an admin: k. No sentence: k. The last steps left out: k. The owner's sentence for a line that stopped: k. The admin's sentence for the owner: k |
| AC4 | k3: hosts that pass, hosts that don't, and the page for each reader | any host gets a line: k3. The rule open at its start or its end: k3. No port allowed: k2, k3. The line drawn all the same: k3. The owner's list left out: k3 |
| AC5 | k: both blocks, word for word | |
| AC6 | k: the sentence, and where its link leads | the link leads elsewhere: k |
| AC7 | k2: each address the page asks | |

## Changed tests

- k and r expected the kit's sentences and the address alone.
- l holds the page to plain words. It now leaves out the line, the two folders, the command and Node 20, which are names, and checks the words round them.
- k2 also checks that the five words keys of the kit are gone.
- `test/passkey-pages.test.js` names the passkeys' own sentence for a failed copy.

## Verification

The tests were changed first and run on the code as it was. Five failed: k, k2, k3, l and r.

```
24 passed, 5 failed
```

## Checked in a browser

Chromium against a stand-in for the server, before and after, in Linen and Kilim, light and dark.

- The owner at 320, 390, 700, 820 and 1440 px, an admin at 390 and 1440 px, a copy that worked and one that failed, a host of 60 characters at 320 px, and a refused host. None scrolls sideways, and no other server was asked for anything.
- After Copy the clipboard held the line, the same characters as in the box.
- Tab goes to Set up, Copy, the field, Add the key and Remove, each with a ring.
- axe-core at 390 and 1440 px found no fault. It can't work out contrast over Linen's gradient. The colours used there are among those that `test/brain-bar-and-linen.test.js` measures.
- Home and Settings at 390 and 1440 px: at most 28 pixels of a picture differ.

## Not covered

- The line itself. It was not run, and the script was not fetched.
- A running brain, a phone, and any browser but Chromium.
- A screen reader. The order and the names were read from the browser's accessibility tree.

## How to run

```
node test/brain-home.test.js
node test/brain-admins.test.js
node test/passkey-pages.test.js
```

## Amendment 1 (2026-12-31): what is left after the key is added

The tests are in `test/brain-admins.test.js`. They were changed first and run on the code as it was. Three failed: BA4, BA14 and BA15.

```
12 passed, 3 failed
```

| Criterion | Test | With one fault put in |
|---|---|---|
| AC9 | BA4: the words after an add; BA14: the words, letter for letter, in one status line under the field, while the list is read again, after it, and after a read that failed; gone once the field is typed in | the old "Added.": BA4, BA14. One character changed: BA4, BA14. Cleared when the list is read again: BA4, BA14, BA15. Not cleared by typing: BA14. Said outside the status line: BA4, BA14, BA15 |
| AC10 | BA15: the notice's look on Connect alone, with the rules of the figure on Home in both looks | no such look: BA15. No rules in Kilim: BA15 |
| AC11 | BA14: Settings, and Connect at a refused address | the new words in Settings: BA14. The new words at a refused address: BA14 |

BA4 expected "Added." on Connect and BA5 looked for that word alone. `test/brain-pages-kilim.test.js` now also measures the contrast of the new words.

Checked in Chromium right after an add, against a stand-in for the server, before and after, in Linen and Kilim, light and dark:

- Connect at 320, 390, 700, 820 and 1440 px. None scrolls sideways. The words take six lines at 320 px, five at 390 and three from 700 up, and the field does not move. Three seconds later they still stood, and one key typed in the field cleared them.
- Settings at 390 and 1440 px: every picture is the same as before, pixel for pixel.
- axe-core on each of them found no fault. As before, it can't work out contrast over Linen's gradient.

Not covered: a running brain, any browser but Chromium, a screen reader, and what the script prints.
