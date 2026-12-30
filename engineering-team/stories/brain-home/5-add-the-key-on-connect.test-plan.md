# Test Plan: Story 5, Add the key on Connect

Story: `engineering-team/stories/brain-home/5-add-the-key-on-connect.md`
ADR: `engineering-team/decisions/brain-home/0003-admins-on-connect-and-settings.md`
Date: 2026-12-29
Status: Waiting for the owners' approval

## Coverage map

BA1 to BA10 were the first tests in `test/brain-admins.test.js`. They were written after the code. Run with the two pages as they were before, eight of them fail; BA1 and BA2 pass, since they test the new rules without a page. The last column is a second check: one fault put into the finished code, and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC7 | BA1: each answer of the server's own handlers gets the reason the page has words for | the refusal of an address read as a bad key: BA1, BA5 |
| AC5 | BA2: the list leaves out the owner and what is no key, and shows each key once | the owner kept: BA2, BA3, BA4, BA6, BA9 |
| AC1 to AC4 | BA3: who sees the field and the list on each page, and who asks the server | shown to an admin: BA3 |
| AC6 | BA4: one request, trimmed, in the body; then an empty field with the focus | a second press sends again: BA4. The field not emptied: BA4. The key in the address: BA4, BA5. A second press loses the focus: BA4 |
| AC7 | BA5: each refusal beside the field; an empty field and a secret key are not sent | the secret key sent: BA5 |
| AC8 | BA6: the question, Keep, Escape, and where the focus goes | no focus after a removal: BA6. Escape ignored: BA6 |
| AC8, AC9 | BA7: a failed removal, two at once, one already gone, one the server still names | the answer believed without a new read: BA7. Two requests for one removal: BA7 |
| AC4 | BA8: the list while it is read, when it can't be, and when answers come out of order | a late answer drawn: BA8. "None" said too early: BA8 |
| AC2 | BA9: the card's place in Settings with Advanced off and on, and the two labels | below Advanced tools: BA9. One label for both: BA9 |
| AC5 | BA10: no picture, the short key in the mono face, the name set apart | the name not set apart: BA10. The field another height than the button: BA10 |

### Added on 2026-12-30, with ADR amendment 1

BA11 and BA13 were written before the change and failed without it. BA12 holds what must stay as it was, so it passed before the change and was checked with faults alone.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC7 | BA11: a bare hex key is refused on both pages in lower, upper and mixed case and with spaces round it; nothing is sent | hex sent, only lower case refused, mixed case let through, or spaces let through: BA11 each time |
| AC6, AC7 | BA12: `npub`, `nprofile` and an address are sent as pasted; a key the server gives in hex is matched to its row | `npub` refused: BA4, BA5, BA8, BA12. `nprofile` refused, an address refused for a hex name, `hexOf` without hex, or an upper-case row not matched: BA12 each time |
| AC10 | BA13: the sentence in the question, on both pages | the earlier sentence: BA13 |

## Changed tests

- BA5 and BA8 pasted hex keys to reach the server's answers. They now paste the `npub` form.

- Test k in `test/brain-home.test.js` expected the link to the older page. It now expects the button and no link, and that an admin sees neither the field nor the list.

## Checked in a browser

Chromium against a stand-in for the server, which answers with the server's statuses and messages.

- 76 states of the two pages at 320, 390, 700, 820, 1100 and 1440 px in Light and Dark, 912 pictures. They include zero, one and twenty admins on arrival, a name of 200 characters, names in Arabic and Japanese, one with a text-direction character, and each refusal. None scrolls sideways, and no server but the brain's is asked for anything.
- axe-core on all 912. The only faults are the missing landmarks of the full Settings page, which it had before. axe can't work out contrast over the ground's gradient, so the controls were measured from the drawn pixels at rest, under the pointer, pressed and focused, in both looks. Words reach 4.5:1, and edges and focus rings 3:1.
- Other pages and visitors: 708 pictures from the starting build and 708 from this one. With the new card hidden, the owner's Settings with Advanced off and on is the same file in 64 of the 66 pictures compared that way, and the other two differ by three pixels in the logo. The other differences are at most 5 levels of colour, except in one picture of the Explorer's menu that was the same file when both builds drew it again.
- Keyboard alone, on both pages: the order of Tab, Enter in the field, Tab and Escape in the question, and the focus after each action. A double click on "Add the key" sends one request.

## Not covered

- A running brain, and any browser but Chromium.
- A screen reader. The names it would be given were read from the browser's accessibility tree.
- How a page looks. No test in this repo opens a browser, so a change that only looks wrong passes.

## How to run

```
node test/brain-admins.test.js
```
