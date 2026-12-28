# ADR 0015: The owner opens and closes a brain in Settings

**Status:** Proposed
**Date:** 2026-12-27
**Story:** `engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.md`
**Builds on:** ADR 0012 (a brain is private unless its owner opens it), whose Consequences list a screen for opening a
private brain as open. This record closes that point. ADR `publish-switch/0001` gives the control its model.
**Amends:** ADR 0012's Implementation notes on one route: `GET /api/read-access` now answers admins too.

## Context

ADR 0012 gave the owner one route, `PUT /api/read-access`, to open or close a brain. The only screen that used it was the
notice of an upgrade, which closes a brain and can't open one.

No concepts, event kinds or firmware are touched.

## Decision

1. **The control stands on Settings → Accounts, above "Open sign-up".** Both settings decide who else comes into the brain,
   and who may read comes before who may join. It is a component of its own, `ui/src/pages/settings/ReadAccessSwitch.jsx`,
   with its copy in one exported constant.

2. **It is two labelled choices.** With a checkbox, a reader would have to work out whether "on" means open or closed. The
   choice shown is the one in the server's last answer. When the state can't be read, on opening the page or after a save,
   neither choice is shown, both are disabled, and an open question closes. The control reads again when the tab
   is opened again, or after a save in the notice.
   While both are disabled, the choice in force keeps its full colour and the other is dimmed.

3. **It asks once before each change, in place.** The two answers have words of their own. The app's `ConfirmDialog` has
   fixed button words and takes no focus, so the question is part of the component, as it is for the publish switch. The
   answer that changes nothing has the focus when the question opens. Escape gives that answer while the focus is inside the
   question. Tab can leave the question, and Escape does nothing from outside it. When the question closes, the focus goes
   back to the choice in force, if one is shown.

4. **The words**, all approved with this story:

   | Where | Words |
   |---|---|
   | Label | Who can read this brain |
   | `private` | Only me and my admins |
   | `public` | Anyone with the address |
   | To the owner, while the source is neither the owner nor `unreadable` | This is how this brain started. Change it here and your choice wins. |
   | Before opening | Open this brain to anyone with its address? Anyone who has the address can read everything in it. |
   | Its answers | Open it / Keep it private |
   | Before closing | Make this brain private? Only you and your admins can read it after this. |
   | Its answers | Make it private / Keep it open |
   | To an admin | Only the owner can change this. |
   | While the source is `unreadable` | This brain's settings can't be read, so it is staying private. |
   | Before the reason a save failed | Couldn't change it: |
   | Before the reason a read failed | Couldn't read this brain's setting: |

   The starting line speaks to the person who can change the setting, so an admin doesn't see it. While the settings file
   can't be read the server refuses to open the brain, so the line would be untrue and doesn't show.

5. **`GET /api/read-access` answers the owner and admins.** Its class in the route table goes from owner-only to the class
   that `GET /api/firmware-safety` has. Settings shows this control to an admin, disabled, and has to know what to show.
   An admin can already read the saved choice in `GET /api/settings`. The route adds the mode in force, where it came
   from, and the mark and date of an upgrade.

6. **After a save the control reads the state again.** When the server refuses, the control shows the server's reason. When
   the answer to a save is lost, it goes by the state it reads next, since the save may have gone through. When that read
   fails too, the control says only that the state can't be read, and doesn't say that the save failed.

7. **The control and the notice of an upgrade follow each other on the page.** Each calls one function in
   `ui/src/utils/readAccessSaved.js` after a save, and each listens. On a save the notice ends, because either choice ends
   the mark. The control drops the line about an earlier save that failed and reads the state again. The two components
   share no parent but the root. A context there would have held a second copy of what the server knows.

## What stays as it was

- `PUT /api/read-access` answers the owner and direct-local callers, and refuses an admin.
- A guest, a signed-out caller and a request from another origin get nothing from either route, on a private brain and on
  a public one.
- The order in which the setting is found, the gate, the first-start record and the notice's own words.

## Consequences

- The owner can open and close a brain without the API.
- An admin sees whether the brain is open, and can't change it.
- A page that is open in another tab shows the old state until it is loaded again. The gate goes by the new one from the
  next request.
- While the settings file can't be read, the owner can still ask to open the brain. The server refuses and says why.
- This control reaches `staging` before the relay path and the database pages ask. Until they do, `docs/CONFIGURATION.md`
  keeps its warning, and `deploy/RUNBOOK.md` and the launcher's page keep saying that a brain is not yet private. Those
  pages are what "The words come last" in ADR 0012 Decision 4 is about, and `docs/CONFIGURATION.md` follows the same rule.
  The control's words describe a brain whose every door asks.
- **Firmware reinstall required?** No.

## Out of scope

- A list of invited readers.
- The relay path and the database pages, which ADR 0012 Decision 4 gives to other stories.
