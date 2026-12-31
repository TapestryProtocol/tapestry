# Test Plan: Story 12, The older pages a brain keeps

Story: `engineering-team/stories/brain-home/12-the-older-pages-a-brain-keeps.md`
ADR: `engineering-team/decisions/brain-home/0008-a-brain-keeps-the-older-pages-it-links-to.md`
Date: 2026-12-31
Status: Waiting for the owners' approval

## Coverage map

BO tests are in `test/brain-older-pages.test.js`, OP tests in `test/older-pages.test.js`, TI tests in `test/brain-tab-icon.test.js`. The last column names one fault put into a copy of the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1 | BO1: the list; BO3: the four pages for the owner and an admin; BO7: the pieces; TI4, TI10: the tab and the line | the step above the static folders left out: BO3, BO4, BO5, BO6, BO7, TI10 |
| AC2 | BO5: every other page file, at each of its addresses and spellings, for five kinds of caller; TI10 | the other files served to the owner: BO5, BO6, TI10. The path read one way only: BO3, BO4, BO5, BO7, TI10 |
| AC3 | BO2: who gets the pages; BO4: one answer for a visitor, a guest and a local caller, a name that is no file included, and its cache header; BO6: a session that can't be read, above the static folders and at a page's own address, and a private brain; OP6 | everyone gets them: BO2, BO4, BO6, OP6, TI10. The redirect given to everyone: BO3, BO4, BO6, TI10. The cache header left off `Not found`: BO4, BO5, BO6, OP3 |
| AC4 | BO3 | the query left off: BO3. A shared cache allowed to keep the redirect: BO3. The address without a folder left as it was: BO3, BO4, BO5 |
| AC5 | BO7: every menu, and the footer; BO8: every link in the four pages | the owner's whole menu: BO7. The usual footer: BO7. The style rule empty: BO8. The mark left off a link: BO8 |
| AC6 | BO9: the three menus, by install and by caller | the entry for everyone: BO9. A menu that doesn't pass on the firmware: BO9 |
| AC7 | BO10: the task page; BO11: the two admin pages; BO12: the dashboard and the analysis page. A name with angle brackets, an ampersand and quotes goes through the pages' own scripts | one value on each page left out: BO10, BO11, BO12. Another name for Run Task: BO10. Another name for Remove: BO11. A picture's address or an administrator's key left as it is: BO11 |
| AC8 | OP1, OP2, OP3, OP5: every page for every caller off a brain, and the plain answer without the cache header; TI11: the static folders; BO8, BO9 | the cache header sent off a brain too: OP3 |

## Verification

The tests were written first and run on the code this story started from:

```
brain-older-pages: 0 passed, 12 failed
```

BO10 to BO12 were then changed to read elements as well as markup, when the task page came to build its elements, and run on the starting code again. All twelve still failed.

## Checked against the starting build

Both builds of the real `src/app.js` with the same built `dist/` and no graph database, asked over plain HTTP.

- The 87 `.html` files of `public/` at 15,434 addresses and spellings, for a visitor, a guest, an admin, the owner and a local caller, on a brain and on another install, each public and private. Status, headers and body were compared.
- Off a brain the only answers that differ are those whose body is one of the five page files of AC7.
- On a brain, for each of a visitor, a guest and a local caller, the 7,367 addresses that led to a page file have one answer, byte for byte.
- Chromium, on both builds and at two widths, with stand-in data: the four pages and the analysis page off a brain show the same text and the same picture. On a brain no request that a kept page made was answered `404`.

## Not covered

- The path a brain looks up being the disk's own and not the address's: with the address's put in, no test failed, because a name that isn't on the list isn't served.
- A running brain with its graph database, and any browser but Chromium.
- A disk that tells upper and lower case apart. The comparison ran on one that doesn't.
- An install behind its web server.

## How to run

```
node test/brain-older-pages.test.js
node test/older-pages.test.js
node test/brain-tab-icon.test.js
```
