# ADR 0020: The owner lets an assistant in with a passkey, and the brain keeps the list

**Status:** Proposed. Merging this record does not accept it.
**Date:** 2027-01-01
**Story:** none yet. Each part gets its story when it is built.
**Builds on:** ADR 0016 (passkeys, and uses its words), ADR 0011 (which requests have a session), ADR 0012 (who may read a private
brain), ADR `mcp-server/0004` (the reader) and ADR `brains-launcher/0005` (the connector beside a hosted brain).
**Amends:** ADR 0016 Decisions 6 and 7, and ADR 0012 Decision 3. Each has the change in its own text.
**Replaces, for hosted brains:** ADRs `mcp-server/0009` and `mcp-server/0010`.

## Context

The owner of a hosted brain wants an assistant such as Claude to read it. The connector of ADR `brains-launcher/0005` passes
the questions on. Somebody has to say which assistant may come in, and for how long. That is the owner. The brain is where the owner's
passkey works, so the brain is where the answer is given and kept.

These rules are for an assistant that comes through a hosted brain's connector. An assistant on the owner's own computer signs in
with a key of its own, as before. No concepts, event kinds or firmware are touched.

## Options considered

### Who takes the approval

- **A: the brain, with a passkey** *(chosen)*. The connector asks, and never sees a passkey.
- **B: the connector, with a signature of the owner's Nostr key and a paired browser.** It is how a self-run connector works (ADR
  `mcp-server/0006`). Refused for hosted brains: it takes a command on the host or a browser extension.

### How the connector learns of it

- **C: the connector asks the brain** *(chosen)*. It signs in with its own key, hands over the request, and collects the answer.
- **D: the browser brings the connector a signed answer.** Refused: it needs a second format of our own, and a secret that both
  sides hold.

### Where the list of assistants lives

- **E: in the code** *(chosen)*. A change to it is reviewed like any other.
- **F: in Settings.** Refused: who may be let in would then depend on a file that admins can change.

## Decision

**Options A, C and E, on a brain that has a connector key set and passkeys on.** Without both, none of the routes below exist.

Two words mean something else here than in ADR 0016. A "waiting request" is an assistant's request to be let in, and an "approval" is
the lasting record of the owner's yes. What ADR 0016 calls a waiting request, the passkey's question kept in the session, is "the
question to the passkey" here.

1. **The brain's own list of assistants.** It is in the code. For each assistant it has the name a person reads, the exact public
   name the assistant gives itself, and its exact return address. At first it holds Claude alone. A request that doesn't match an
   entry whole is refused. The pages show the name from this list, never one that the connector or the assistant sent.

2. **The window.** The owner, signed in, presses Connect Claude. That opens a window of 15 minutes, for one request. It is kept on
   the server and not in the page's session. It is used up when the owner's own signed-in browser opens a request on the approval
   page, and never by a request merely arriving. With no window open, the approval page says to start from the Connect page. An owner
   has one window at a time, and a new press replaces it.

3. **Waiting requests.** The connector hands the brain each request, and the brain gives it a random number. The connector
   sends the browser on with an ordinary redirect, in a full tab, to the brain's approval page with that number in the address. The
   number lets nobody in.
   - The brain takes a handed-over request only while a window is open. The connector answers the browser the same way whether the
     brain took it or not.
   - Waiting requests are kept on the server. A request waits 15 minutes at most.
   - Five can wait at once. When the five places are full, the newest request replaces the oldest that the owner hasn't opened. A
     request the owner has opened keeps its place until it is answered or runs out. If all five are opened, a new one isn't taken.
   - Windows and waiting requests are held in the server's memory. A restart drops them, and the owner starts again.
   - Handing over a request and collecting its answer are the only two things the connector may do without an approval's number,
     besides signing in and reading the list of operations.

4. **The approval is bound to one request.** The question to the passkey has a purpose of its own, `assistant`, and the server
   keeps the request's number with it. Every check of ADR 0016 Decision 5 applies. The request that Allow names and the number
   kept with the question have to be the same. The step that saves the approval looks again that the request is still waiting, so one
   request gives one approval at most. The same step counts the approvals that stand (Decision 8).
   - Only the owner can approve, and only with a passkey. The Nostr key can't stand in for it here.
   - Pressing No takes the request away, and the assistant is told no.
   - The approval page is never shown inside a frame.

5. **The way back.** The browser returns to the connector, which finds the cookie it set when the request began in that browser.
   Without it, the connector gives nothing. With it, the connector collects the answer from the brain, once. An approval that isn't
   collected within five minutes of Allow ends.

6. **What an approval holds.** The assistant, a random name for the approval, the number and mark of the passkey that approved it,
   the owner's key, the brain's address, the public half of the connector's key, when it was made, whether it was collected, and
   when it was last used. The time of last use is saved at most once an hour. It holds nothing of what was asked or read.

7. **One check, at every read.** The connector names the approval in a header (ADR `mcp-server/0004` Amendment 1). One function
   judges it, and no door has a rule of its own. A read passes only when the caller signed in with the connector's key that the
   approval was made for, and all of these are true:

   | | What | It stands while |
   |---|---|---|
   | 1 | Ended | nothing has ended it |
   | 2 | Passkeys | they are on |
   | 3 | The owner | the brain has the owner it was made for |
   | 4 | The address | the brain has the address it was made at |
   | 5 | The connector's key | the brain's setting holds the key it was made for |
   | 6 | Collected | the connector has collected it, or Allow was under five minutes ago |
   | 7 | Age | it is under 90 days old |
   | 8 | Use | it was made or last used within 30 days |
   | 9 | The passkey | the passkey that approved it still counts, as ADR 0016 has it |

   - It is judged in this order, and the first thing that fails is the reason the list gives. The passkey comes last, because a
     passkey also stops counting when passkeys are off or the owner or the address has changed.
   - **There are three answers: it stands, it has ended, and can't tell.** When a file that the judgement needs can't be read, the
     judging stops there and the answer is "can't tell". The approval then doesn't stand for that question, and nothing is written
     down. The next question is judged afresh.
   - If the list itself can't be read, no approval stands.

8. **Ending.**
   - The owner ends an assistant's access on the Connect page. Being signed in as the owner is enough, and no passkey is asked for.
   - Removing a passkey also ends the access of every assistant it approved, however it is removed: in Settings with a passkey or with
     the Nostr key, or by the host's command. In Settings the question before the removal names the assistants whose approvals still
     stand. The host's command asks nothing, so its closing sentence says that their access ends too. It
     says so only when the brain has a connector's key set.
   - Destroying a brain ends every assistant's access, also when the brain is restored later. ADR `brains-launcher/0005` changes the
     connector's key for that.
   - Ending is one way. An approval that the check finds ended is written down as ended, with the cause that was read, so it stays ended
     if the cause is put right later. "Can't tell" is never written down.
   - Reading the list runs the check on each line first. So does every start of the server, also when passkeys or the connector's key
     are off. Nothing that is turned off and on again with a start brings an approval back.
   - It works from the next question. An answer already on its way may still arrive.
   - Letting the assistant in again takes a new request and a new approval.
   - **Ten approvals can stand at once.** The brain counts them when Connect Claude is pressed, and again in the step that saves an
     approval. When there are ten, it refuses and asks the owner to end one. It never ends one by itself to make room. One that it can't
     judge counts as standing.
   - An ended line stays in the list, with the day it ended and what ended it. The last 20 ended lines are kept. The name of an older
     one is unknown to the brain, and an unknown name doesn't stand.

9. **Five requests change something:** Connect Claude, opening a request on the approval page, Allow, No, and End access. The same rules
   hold for all five.
   - Each is `owner-only`, and a POST with a JSON body. The server refuses any other method and any other kind of body.
   - Each passes the rule of ADR 0011 for a request from another origin. Each also refuses a request that has neither
     `Sec-Fetch-Site` nor `Origin`, which ADR 0011 judges by its session.
   - Each is tested from the address of a second brain under the same domain.

10. **Files.** The list is kept in the data folder, in a folder of its own, in the form that ADR 0016 Decision 10 gives `passkeys/`.
    That covers the modes, the whole-file write, the flush before the caller is told, and the plain stop when the file can't be
    read. It has an audit file of its own, for each approval, end and refusal, with no words of a question or an answer.
    - No approval is saved unless its audit line is written first. An end always goes ahead, and a line that can't be written is
      logged as a warning.
    - **Approvals are never in a backup.** A test of its own holds that the instance's backup leaves the folder out. A restore never
      writes it.
    - Restoring a backup into a running brain leaves today's approvals alone. One that was ended stays ended.
    - A copy of a whole volume does hold them. The step in ADR `brains-launcher/0005` Decision 8 changes the connector's key first,
      so none of them counts.

11. **Before a second assistant is listed,** the address the owner copies has a one-time piece at its end,
    `/for-assistants/<piece>`. No second entry joins the list of Decision 1 before that is built.

## Consequences

- The owner needs a passkey before an assistant can be let in. One who has none is sent to set one up.
- The connector can be replaced without touching who has access, because the brain keeps the list.
- While a file can't be read, an assistant may be refused although nothing has ended. It can read again once the file can be.
- A restart between Connect Claude and Allow means starting again.
- If Claude changes its return address, the list changes with it, and no new connection works until then.
- Taking the brain out of Claude doesn't end access. The Connect page says so.
- The owner's key in the conf file can be changed without a start. If it is changed and put back with no read in between, an
  approval still stands, as a session does in ADR 0016 Decision 6.
- **Stopgaps:** the list is a file for one running brain. That is enough while a brain is one container.
- **Firmware reinstall required?** No.

## Implementation notes

- **New `src/lib/assistants/`:** the list of assistants in a file of its own, the store, the one check, and the audit file.
- **New `src/api/auth/assistants.js`:** the routes. The helpers in `src/api/auth/passkeys.js` that keep a waiting question and check
  its answer move to a file both use.
- **`src/lib/passkeys/store.js`:** `stands({ n, mark }, owner, address)` makes the right comparison, and answers no both for a passkey
  that is gone and for a file that can't be read. The check needs those two apart, so the store gets a call that throws `damaged`, as
  `live()` does.
- **The owner's key:** `ownerKey()` answers an empty text both for no owner and for a conf file that can't be read. One new read of the
  owner answers with the key, "none" or "can't tell", and a missing conf file is "can't tell". The check of Decision 7 and the start
  step below both use it.
- **`src/lib/passkeys/index.js`:** `atStart()` gives a new mark to each passkey that doesn't count. An approval names its passkey by number
  and mark, so a new mark ends it. When passkeys are on and the owner can't be told, the step gives no new mark (ADR 0016 Decision 6).
- **The kind of body:** the new routes have a check of their own, which takes `application/json` and refuses the rest before reading it.
  They don't use `passkeyBody()`.
- **`bin/passkey-link.js`:** the closing sentence of `--remove`, with its part on assistants only when a connector's key is set. Without
  one it is the sentence it was.
- **`src/middleware/routeAccess.js`, `src/lib/readAccess.js`:** an entry for each route, with a `when` that is false while the
  connector's key or passkeys are off. A caller then gets the answer of a path that doesn't exist.
- **Tests:** every passkey check on the new purpose. One request's approval refused on another. Two approvals at the same moment.
  Each way an approval ends, the reason the list then gives, and that none comes back, also after a start with passkeys or the connector's
  key off. The passkeys file and the conf file each made unreadable and then readable again, while the server
  runs and across a start of the server: no line ends. The closing sentence with a connector's key and without. Each of the five requests
  from a second brain's address, with neither header, as a GET and with a form's body. A sixth request arriving, with the oldest
  opened and with none opened. A request handed over with no window. An approval that is never collected. An eleventh approval, at
  Connect Claude and at the save. An audit file that can't be written, for an approval and for an end.

## Out of scope

- Adding or changing notes. The first hosted version only reads.
- Admins. Only the owner lets an assistant in, sees the list or ends access.
- A first passkey for an owner who has none and has no Nostr signer.
- The words on the pages. ADR `brain-home/0010` has them.
