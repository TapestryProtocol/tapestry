# Test Plan: Story 11: The launch page in skin 1

**Story:** `engineering-team/stories/brains-launcher/11-the-launch-page-in-skin-1.md`
**ADR:** none
**Date:** 2026-12-28
**Status:** Draft, awaiting the owner's approval

## Coverage map

The tests of AC-1 to AC-7 are in `deploy/launcher/test/page.test.js` and the rest in `page-actions.test.js`, beside it. Both
run `page.js` against `page-stand-in.js`, a small stand-in for a browser page with a clock that the test moves. The launcher's answers are made up by the test.

| Criterion | Test name |
|---|---|
| AC-1 | #11 AC-1: the minutes of a launch move while the page reads the status every 3 seconds |
| AC-1 | #11 AC-1: a launch of 30 minutes or more still shows its time |
| AC-1 | #11 AC-1: a long time that may belong to an earlier attempt says what it counts from |
| AC-1 | #11 AC-1: Retry counts from the press, also after the page is loaded again |
| AC-2 | #11 AC-2: for a running brain, Destroy names the running brain and says that its data is kept for a time |
| AC-2 | #11 AC-2: for a failed brain, Destroy never calls it running and gives both things that can happen to its data |
| AC-3 | #11 AC-3: a brain that changes phase leaves the focus and the rows where they are |
| AC-3 | #11 AC-3: typing in Start fresh goes on while another brain changes |
| AC-3 | #11 AC-3: an open log stays the same element, where it was scrolled to |
| AC-3 | #11 AC-3: after a first launch the sections change places and the focus stays on the new row |
| AC-3 | #11 AC-3: when a destroyed brain is gone, its row goes without a signature and the focus goes to a heading |
| AC-3 | #11 AC-3: a brain seen stopped before the list is read again shows no made-up number of days |
| AC-4 | #11 AC-4: the extension, an unreachable launcher and a refusal each have their own words |
| AC-4 | #11 AC-4: a launch that cannot reach the launcher does not blame the extension or say nothing was launched |
| AC-4 | #11 AC-4: a launch that was taken is shown and followed, even when the list cannot be read after it |
| AC-4 | #11 AC-4: a failed read of the list signs nobody out, and the list can be asked for again |
| AC-4 | #11 AC-4: a failed sign-in says why, and who can read a brain stays on the front door |
| AC-4 | #11 AC-4: a key taken off the list is told so, and that nothing changed |
| AC-5 | #11 AC-5: an action that waits for a signature cannot be pressed again, and says what it waits for |
| AC-5 | #11 AC-5: Launch, Sign in and Read the list again wait the same way |
| AC-5 | #11 AC-5: a quick signature shows no waiting words |
| AC-6 | #11 AC-6: a question gives the focus back to the control that opened it, with a ring, and Escape closes it from any place in it |
| AC-6 | #11 AC-6: the wrong name in Start fresh is tied to its field, and typing clears it |
| AC-7 | #11 AC-7: the thread is drawn over the brains that are there and stops at the ones that are not |
| AC-7 | #11 AC-7: an address breaks before a dot or after a hyphen, and nowhere else first |
| AC-7 | #11 AC-7: no text on the page is set under 14px |
| AC-7 | #11 AC-7: the name field takes the whole of a long name, on more lines if it has to, and Enter still launches |
| AC-8 | #11 AC-8: Sign in signs one read of the list, and shows whose brain is whose |
| AC-8 | #11 AC-8: Launch sends the name and the publish box, then clears the form and shows the new brain |
| AC-8 | #11 AC-8: Destroy asks first, then sends the delete, and the row follows it until the brain is stopped |
| AC-8 | #11 AC-8: Restore sends the restore, and the row follows it until the brain runs |
| AC-8 | #11 AC-8: Start fresh sends nothing for a wrong name, and the start for the right one |
| AC-8 | #11 AC-8: Retry sends the name alone |
| AC-8 | #11 AC-8: Details and log reads that brain and shows its facts and log, and Hide details takes them away |
| AC-8 | #11 AC-8: a launch that is done says so and links to the brain, and a finished restore does not |
| AC-8 | #11 AC-8: a row has only the controls its brain can take, and another person's row has none |
| AC-8 | #11 AC-8: an open question goes when its brain is no longer in the state it was asked in |
| AC-8 | #11 AC-8: who can read a brain is said on its row, and the wait for a queued one |
| AC-8 | #11 AC-8: a name that breaks the rules, or is taken, is told so before anything is signed |
| AC-8 | #11 AC-8: a key that is not on the list gets its own screen, with the key, its focus and a button that copies it |
| AC-8 | #11 AC-8: every link that opens a new tab keeps this page out of its reach |
| AC-8 | #11 AC-8: the screen of a key that is not on the list can sign in again, once it is added or with another key |
| AC-8 | #11 AC-8: the name of your own failed brain is answered with Retry, and another taken name is not |
| AC-9 | #11 AC-9: a read of the list that nobody pressed for says what the signature is for while it waits |
| AC-9 | #11 AC-9: brains that settle one after another ask for one signature, and one that settles during a read gets another read |
| AC-9 | #11 AC-9: a signature that took over a minute is not sent, and each action says so and offers itself again by name |
| AC-9 | #11 AC-9: a late signature for a launch, for the list and for signing in each say what to press |
| AC-9 | #11 AC-9: when the launcher does not accept a signature, the clock is named only if that answer shows it to be wrong |
| AC-9 | #11 AC-9: after "Set it and try again" the next press works, at the front door and on a row, for both kinds of extension |
| AC-9 | #11 AC-9: how long signing took is not read from the clock, so setting the clock meanwhile is not "took longer" |
| AC-9 | #11 AC-9: each wait is about its own call |
| AC-9 | #11 AC-9: a read of the list that fails asks for no second signature by itself |
| AC-9 | #11 AC-9: an extension that never answers lets go after a minute, and each action says so and offers itself again |
| AC-9 | #11 AC-9: a read of the list, a launch and a sign-in that never get a signature lock nothing |
| AC-9 | #11 AC-9: a signature goes out up to 60 seconds after its date, and not later |
| AC-9 | #11 AC-9: every signature is dated by this device's clock when the page asks, whatever an answer said before |
| AC-9 | #11 AC-9: what is not a signed event counts as not signed, and nothing is sent |
| AC-9 | #11 AC-9: an event that is not what the page asked for is not sent |
| AC-9 | #11 AC-9: a signature whose time is not this device's time is not sent, and the clock is not blamed |
| AC-9 | #11 AC-9: an action costs its own signature, and one read of the list where only the list can tell the rest |
| AC-10 | #11 AC-10: "is busy" goes when the brain is idle |
| AC-10 | #11 AC-10: "is busy" for a brain that is idle by the time the list is read becomes what is true |
| AC-10 | #11 AC-10: "is busy" stays while the status cannot be read, and the next list says what is true |
| AC-10 | #11 AC-10: what a good read of the list settles goes with it, in a row and at the name |
| AC-10 | #11 AC-10: a read that went out before the failure does not settle it |
| AC-10 | #11 AC-10: a refusal about the state goes when the state does, and a full server's when any brain changes |
| AC-10 | #11 AC-10: a refusal of the state is still there after the read that follows it |
| AC-10 | #11 AC-10: leaving the name field keeps what the launcher said about it, and typing clears it |
| AC-10 | #11 AC-10: a refusal whose row goes is said outside the rows |
| AC-10 | #11 AC-10: a brain that is someone else's by now moves to the others, and the page says why nothing changed |
| AC-10 | #11 AC-10: a full server's refusal stays until there is one brain fewer |
| AC-10 | #11 AC-10: a full server's refusal also ends when the list was out of date as it came |
| AC-10 | #11 AC-10: "may have been launched" stays until a list read answers it, either way |
| AC-10 | #11 AC-10: a launch that was taken though its answer never came is found, and shown |
| AC-10 | #11 AC-10: an action that was taken though its answer never came is found before it is offered again |
| AC-10 | #11 AC-10: Retry of a brain that is no longer failed does not say that the name is taken |
| AC-10 | #11 AC-10: a list that was asked for before ends "may have been launched" only when it has the brain |
| AC-11 | #11 AC-11: a Destroy that fails on the launcher says so, and that the brain is still there |
| AC-11 | #11 AC-11: past the time to restore, the row says so and has no Restore, also when that time comes while the page is open |
| AC-11 | #11 AC-11: the Destroy question promises a restore only if there is room |
| AC-11 | #11 AC-11: open details say when they are from before a change, and can be read again |
| AC-11 | #11 AC-11: what the launcher takes closes the details that were open |
| AC-11 | #11 AC-11: a running brain that waits to be destroyed is drawn as there, and a queued launch as not there |
| AC-11 | #11 AC-11: details that cannot be read are not shown as empty ones |
| AC-11 | #11 AC-11: a Destroy that fails on another person's brain is not reported here |
| AC-11 | #11 AC-11: "Open to anyone" is said only of a brain that runs, and nothing is said of a change that is under way |
| AC-11 | #11 AC-11: a restored brain that is destroyed again shows its new time, not the old one |
| AC-11 | #11 AC-11: nothing is said of who can read another person's brain once its update is over, until the list tells |
| AC-11 | #11 AC-11: a brain that was started fresh is not called open to anyone while the list has not been read |
| AC-11 | #11 AC-11: Details of a brain that is gone takes its row away, and of one that changed brings the row up to date |
| AC-11 | #11 AC-11: the time left to restore is never more than there is |
| AC-12 | #11 AC-12: closing the toast gives the focus to the brain it was about |
| AC-12 | #11 AC-12: a launch that is taken leaves the focus and the text with someone who types the next name |
| AC-12 | #11 AC-12: while its brain waits for a signature, a question's own button says that it does nothing |
| AC-12 | #11 AC-12: a pasted name loses its spaces and line breaks, and never its last letter |
| AC-12 | #11 AC-12: the name field says it is one line |
| AC-13 | #11 AC-13: a status read that hangs, fails or is not JSON stops neither the others nor the next ones |
| AC-13 | #11 AC-13: a signed call that is never answered is given up, and says that the launcher may still have done it |
| AC-13 | #11 AC-13: a list that was asked for before an action does not undo what the action shows |
| AC-13 | #11 AC-13: a status that was asked for before an action does not undo what the action shows |
| AC-13 | #11 AC-13: a refusal asks for no second signature, unless only the list can tell what the brain is now |
| AC-13 | #11 AC-13: an answer whose body stops half way is not an empty answer |
| AC-13 | #11 AC-13: a list that cannot be drawn is said so, and the next read goes out |
| AC-14 | #11 AC-14: a signature by another key is never sent, and ends the session, for every signed call |
| AC-14 | #11 AC-14: a signature by another key that came late, or is not what was asked for, ends the session as well |
| AC-14 | #11 AC-14: an answer under another key than the one that signed ends the session, and the page says that it does not know |
| AC-14 | #11 AC-14: the notice names each action that was sent and never answered, whichever call ends the session |
| AC-14 | #11 AC-14: a prompt that was opened after the call that ends the session is dropped with it, and one opened after that is not |
| AC-14 | #11 AC-14: the call that ends the session is itself over, also while its body is still being hashed |
| AC-14 | #11 AC-14: a request that is still out when the session ends is given up, with its timer |
| AC-14 | #11 AC-14: the times on the page go on after a second sign-in |
| AC-14 | #11 AC-14: what the first key still had under way changes nothing after the session has ended, also after another sign-in |
| AC-14 | #11 AC-14: a signature that was still asked for when the session ended is never sent |
| AC-14 | #11 AC-14: Sign in after that signs in as the new key, and takes the notice away |
| AC-14 | #11 AC-14: the session that ended leaves no timer, and nothing for the first key when it signs in again |
| AC-14 | #11 AC-14: the front door goes by the key that signed, and asks for no other |
| AC-14 | #11 AC-14: the screen of a key that is not on the list shows and copies the key that signed |

## Checked in a browser

The stand-in has no layout, so the looks in AC-7 are measured in Chromium, in light and dark: the distance from a thread to
the nearest word, where an address breaks, the size of the text, the room around the longest name, the contrast of the ring
on Copy, and sideways scroll at 320, 390, 700, 820 and 1440 pixels. Focus, the caret and the scroll of a log are checked
there too, and so are the things AC-9 to AC-14 change on the page. These checks are not in the repo.

## Not checked

A real extension and a real launcher. Every signature and every answer is made up.

## How to run

```
cd deploy/launcher && npm test
```

## Verification

The tests of AC-1 to AC-7 were first run on the design system's copy of the page, where all but one failed. The other, on the
running brain's Destroy question, held words that were already right.

The tests of AC-8 to AC-14 were written before the page was changed for them. Then 31 of 47 failed. The other 16 cover what
the page already did, mostly the requests of AC-8. One more was added later, when breaking the page showed that nothing held
a failed read of the list to one signature.

A second review then changed what a signature by another key does, and found smaller faults. Its tests were written first as
well, and 24 tests failed before the page was changed.

After that the page was made to stop a signature by another key before it is sent. Eight tests failed before that change.

A third review found that the page went on blaming the clock after the person had set it. The page now keeps nothing about
the time from one press to the next. The tests for that, for a second press after the clock is set, and for the smaller
faults of that review were written with the change. On the page as it was
before that review, 32 of the 117 tests in the two files fail. The older tests of this story that held the old rules or words were changed too.

The page was also broken on purpose, one line at a time, in 211 ways. The tests noticed 210. The other left the first key's
list in memory after the session had ended, where nothing shows it or reads it.
