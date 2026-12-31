# Story 14: One line on Connect

Status: Built, waiting for the owners' approval. The story, the decision record and the test plan were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-31

## Background

Connect told a person to ask someone for a small kit, and listed the two things the kit would ask for: the brain's address and the assistant's key. The kit is now public, and one of its scripts does the work on the person's computer.

## User-facing description

As the owner of a brain, I want Connect to give me one line to paste into Terminal, so that I can connect an assistant without asking anyone for a kit.

## Acceptance criteria

- AC1 (The line): Step 1 shows one line in a box with Copy under it. The line is made of the script's address, which is one constant with a fixed commit in it, and the address the brain is open at. Copy takes the whole line. When it can't, the page says to select the line.
- AC2 (The steps): Step 2 asks for the key the line shows, with the field and the button of story 5 under it. Between them one paragraph says that what the assistant reads goes to the company that runs it. An admin who has no field reads it too. Step 3 sends the person back to Terminal. A sentence after it says what to do when the line stopped. The list of admins comes after the steps.
- AC3 (An admin who is not the owner): In place of the field they read that only the brain's owner can add a key, and to give them the key. They see the line and every other step. The sentence for a line that stopped tells them to paste it again once the owner has added the key.
- AC4 (An address a shell could misread): A host with anything but the letters a to z, digits, dots, hyphens and a port gets no line. The page says so, and shows no step and nothing about what the line does. The owner still has the field and the list.
- AC5 (What the line does): Two blocks of plain text under small headings say what the line does on the computer and what the computer needs.
- AC6 (Set up): One sentence before the steps sends a person who has not finished Set up to that page. It always stands there, and the page reads nothing to decide it.
- AC7 (Nothing is fetched): The page asks nothing of the script's address. No route and no open address is added.
- AC8 (Fit): At 320, 390, 700, 820 and 1440 px, in both looks, light and dark, the page never scrolls sideways, and Copy can be reached with a host of 60 characters. Tab goes from Copy to the field.

## Amendment 1 (2026-12-31): what is left after the key is added

The key box said "Added." and nothing more. The set-up is not finished at that point: the line in Terminal waits for Enter, or it has stopped by then. A person who stopped at "Added." had an assistant that was not set up. Step 3 says to go back, but it stands under the box, and the person is looking at the box.

- AC9 (After the key is added): Where "Added." stood, Connect now says: `Added. Set-up is not finished yet. Go back to Terminal. If the line is waiting there, press Enter. If it has stopped, paste the line again. Set-up is finished when Terminal shows "What to do now" and three steps.` It is announced once. It stays while the list is read again, and goes when the owner types in the field, adds another key or removes an admin, as "Added." did.
- AC10 (Easy to see): The words stand between two rules, as the notice on Set up does. They fit at 320 px in both looks, light and dark.
- AC11 (Elsewhere): Settings still says "Added." So does Connect at an address that gets no line (AC4), because there no line is waiting.

The label, the button and step 3 keep their words.

## Concepts touched

None. The story reads and writes nothing in the graph.

## Out of scope

- The script itself, and what it does on the computer.
- A brain that is open at an `http` address. The line always says `https`.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0009-one-line-on-connect.md`
- Test plan: `engineering-team/stories/brain-home/14-one-line-on-connect.test-plan.md`

## Deviations

- The sentence for a refused address was written with the code.
