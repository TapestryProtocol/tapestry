# Story 5: Add the key on Connect

Status: Built, waiting for the owners' approval. The story, the tests and the ADR were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-29

## Background

Step 2 of Connect asks the owner to add the key of their assistant as an admin. Its "Add the key" was a link to an older page, `/legacy/manage-administrators.html`, which has another look and other words, and loads each admin's picture from the server it is kept on.

Nothing on a brain's own pages showed who its admins are.

## User-facing description

As the owner of a brain, I want to add my assistant's key where Connect asks for it, and to see and remove my brain's admins there and in Settings, so that I know who can change what is in my brain.

## Acceptance criteria

- AC1 (On Connect): Under step 2 the owner has a field, the button "Add the key", and below them the heading "Admins of this brain", one sentence on what an admin can do, and the list. (Since story 14 the last steps stand between the button and that heading.)
- AC2 (On Settings): On a brain, the owner's Settings has the same parts in a card above Advanced tools, with Advanced off and on. The field's label makes sense without step 2.
- AC3 (Owner only): An admin who is not the owner sees neither field nor list on either page, and the page does not ask the server for the list. On Connect they still read "Only the brain's owner can add a key." (Story 14 adds what to do with the key.) Off a brain neither page changes.
- AC4 (On arrival): The list is read when the page opens, so an admin added earlier is there, whichever page added it. While it is read, and when it can't be, the page says so. "Look again" reads it again.
- AC5 (The rows): Each admin has a name, when the brain knows one, and a short form of the key. The owner's own key is left out. No picture is loaded.
- AC6 (Adding): The button or Enter sends the key once, without the spaces round it, in the body of the request. Then the field is empty and has the focus, and "Added." is announced. (Since amendment 1 of story 14, Connect also says there what is left to do.) The key is in no address.
- AC7 (Refusals): Each answer of the server, and no answer, has its own plain sentence beside the field, which keeps what was typed. An empty field, a secret key and a bare hex key are refused before anything is sent. (The hex key was added on 2026-12-30, ADR amendment 1.)
- AC10 (What a removal does, added 2026-12-30): The question before a removal says that the key stops being an admin, and that what it already has open may keep working until it closes.
- AC8 (Removing): Remove asks in its own row first. Escape or Keep closes the question and returns the focus to Remove. After a removal the focus is on the nearest row, or on the field when none is left, and "Removed." is announced once a new read of the list no longer has the key.
- AC9 (A removal that fails): The row stays and says why, and it can be tried again. That includes a key the server still names after it answered that the key was removed.

## Concepts touched

None. The story reads and writes the instance's settings through the calls the older page uses. It reads and writes nothing in the graph.

## Out of scope

- The server. Its three admin calls are used as they are.
- The older page. It is still under Advanced, as "Manage Admins".
- Connecting an assistant without a kit. Story 14 does this.
- Naming a key by hand. A name comes from the profile the brain already holds.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0003-admins-on-connect-and-settings.md`
- Test plan: `engineering-team/stories/brain-home/5-add-the-key-on-connect.test-plan.md`

## Deviations

- The server looks up each admin's profile in turn before it answers the list. With many admins and a slow relay the list, and the end of a removal, wait for that.
- A request that never answers leaves "Adding…" or "Removing…" standing until the page is loaded again.
