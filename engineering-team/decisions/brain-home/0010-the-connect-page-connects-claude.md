# ADR 0010: The Connect page connects Claude

Status: Proposed. Merging this record does not accept it.
Date: 2027-01-01
Story: none yet. It gets one when it is built.

Builds on ADR security-auth-exposure/0020, which has the rules for letting an assistant in, and on ADRs brain-home/0003 and 0009, which made the page as it is.

## Context

Connect gives a person one line for Terminal, and it connects an assistant on their own computer. A hosted brain can also be read by Claude on the web. For that the person copies an address into Claude and says yes once, with a passkey. They see three things: the page that gives the address, the page that asks, and the list of who has access.

No concepts, event kinds or firmware are touched.

## Options considered

### Option A: A page of its own for Claude on the web

Pros: each page does one thing. Cons: a person who wants to connect Claude would have to choose between two pages before they know the difference.

### Option B: A first part on Connect

Pros: one place for every assistant, and the shorter way comes first. Cons: the page is longer.

## Decision

We chose Option B.

### Decision 1: The order of the page

The page keeps its heading, "Connect your assistant". Under it come:

1. the new part, "Connect Claude", with the list of who has access;
2. the line for Terminal and everything that belongs to it, under a heading of its own, "Connect an assistant on your computer". The sentence that opens the page today moves there, since it speaks of that way alone.

On a brain that can't be connected this way, the new part isn't there and the page is as it was, its opening sentence included.

### Decision 2: The words of the new part

| When | What it says |
|---|---|
| Always, under the heading | Let Claude read your brain, on the web and on your phone. |
| The owner, ready to start | Button: Connect Claude |
| The owner has no passkey | You need a passkey first. Add one in Settings. ("Settings" is the link, and there is no button.) |
| An admin | Only the brain's owner can connect Claude. |
| After the press | 1. Copy this address: (with Copy beside it) |
| | 2. In Claude on the web, open Settings, then Connectors, and add a custom one with this address. |
| | 3. Claude brings you back to your brain. Press Allow there. |
| | You have 15 minutes. After that, press Connect Claude again. |
| The address could not be copied | Could not copy. Select the address and copy it. |
| The press failed | Couldn't start. Try again. |
| Ten connections already stand | Your brain has ten connections, the most it allows. End one below, then press Connect Claude again. |

The names in step 2 are Claude's own. They are checked when the page is built, and again when Claude changes them.

### Decision 3: The page that asks

Claude opens it in a full tab. An owner who is signed out signs in first and comes back to it.

| When | What it says |
|---|---|
| Heading | Let Claude read your brain? |
| Under it | Claude can read all your notes, and may find ones you have removed. It can't add, change or delete anything. |
| | What Claude reads goes to Anthropic, the company that runs Claude. |
| | This lasts 90 days. It ends sooner if Claude doesn't read for 30 days, and you can end it on the Connect page at any time. |
| | The access goes to the Claude account you started from. Any device signed in to that account can read your brain. |
| | Press No if you didn't start this a moment ago. |
| Buttons | Allow / No |
| The brain has no such request, and nothing was started on the Connect page in the last 15 minutes | Open your brain's Connect page to start. |
| The request ran out, was answered already, or gave its place to a newer one | This request has run out. Open your brain's Connect page to start again. |
| The owner has no passkey | You need a passkey first. Add one in Settings, then start again on the Connect page. |
| An admin | Only the brain's owner can let Claude in. |
| The passkey was cancelled, or the access couldn't be saved | Nothing was changed. You can try again. |
| Ten connections already stand | Your brain has ten connections, the most it allows. End one on the Connect page, then start again. |

"Claude" comes from the brain's own list of assistants, never from the request. Allow asks for the passkey at once. After Allow or No the browser goes back to Claude.

### Decision 4: The list of who has access

It stands in the new part and only the owner sees it. Each line has the assistant's name, "Allowed" and the day, and "Last read" and the day, or "Hasn't read yet". While access stands the line also has "Ends" and the day, and a button, End access.

End access asks once, in its line, as removing an admin does (ADR 0003 Decision 6): "End Claude's access? To let it in again, you connect it again." The answers are End access and Keep. It takes no passkey.

A line stays after access ends, and says why. The list keeps the last 20 of these.

| What ended it | What the line says after "Ended" and the day |
|---|---|
| The owner | You ended it. |
| The connector never collected it after Allow | Claude didn't finish connecting. |
| 90 days | 90 days had passed. |
| 30 days without reading | Claude hadn't read for 30 days. |
| The passkey was removed | The passkey that allowed it was removed. |
| Passkeys were turned off | Passkeys were turned off. |
| The brain has another owner or address | This brain changed its owner or its address. |
| The connection was switched off or its key was changed, as a destroyed brain's is | The connection was reset by whoever looks after this brain. |

Under the list: "Removing your brain in Claude may not end its access. End it here."

When the list can't be read, or the brain can't tell whether a line still stands: "Couldn't read who has access. Try again." When access couldn't be ended: "Couldn't end it. Claude may still have access. Try again."

### Decision 5: The Passkeys card names who loses access

Under "Remove", beside what the card already says, the question adds one sentence when the passkey has let an assistant in and that access still stands: "It also ends the access of Claude, which this passkey allowed on" and the day. With more than one line, it names each.

The host's command asks no question before it removes a passkey. Its closing sentence names the assistants' access only on a brain with a connector's key set:

| The brain | What the command says |
|---|---|
| A connector's key is set | Passkey 2 is removed. The sign-ins it made and the access of any assistant it allowed have ended. |
| None is set | Passkey 2 is removed, and the sign-ins it made have ended. (The sentence it has now.) |

### Decision 6: Words a person never meets

Test `l` in `test/brain-home.test.js` already refuses these on a brain's pages: stem, pack, firmware, concept, node, instance, tapestry. The new part, the page that asks and the list are held to that list and to these as well: MCP, OAuth, token, scope, grant, client, server, endpoint, reader, pubkey, Nostr, key. "Passkey" is a word of its own and is allowed. The brain's address is a name and may hold any word. "Connectors" appears once, as the name of Claude's own menu.

Every sentence lives in `src/lib/brainHomeWords.js`, beside the page's other words.

## What this replaces

- In ADR brain-home/0009, nothing of its decisions. The line, its constant and the order of its steps stay. They now come second on a brain that Claude can reach, under a heading of their own.

## Consequences

- A person can connect Claude with no Terminal and nothing installed on their computer.
- They need a passkey. One who has none sets it up first.
- The page tells a person how to use menus that Claude can rename, so those words have to be checked now and then.
- The sentence that Claude can't add, change or delete is true only while the connector reads alone. It changes with any record that lets it do more.
- Firmware reinstall required? No.

## Implementation notes

- `ui/src/pages/brain-home/ConnectPage.jsx` draws the new part from a component of its own, and the page that asks is a page of its own in the same folder.
- `ui/src/components/BrainPasskeys.jsx` gets the added sentence.
- The new parts wear both looks, work from a phone to a desktop, and work with the keyboard alone. Each message that appears after a press is read out by a screen reader.

## Out of scope

- A second assistant. ADR security-auth-exposure/0020 Decision 11 says what has to come first.
- How an owner without a passkey or a Nostr signer gets a first passkey.
