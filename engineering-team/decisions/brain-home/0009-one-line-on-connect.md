# ADR 0009: One line on Connect

Status: Proposed. The owners have not approved it.
Date: 2026-12-31
Story: `engineering-team/stories/brain-home/14-one-line-on-connect.md`

## Context

Connect gives a person one line that fetches a script and runs it on their own computer. Someone has to decide where that script is fetched from, and which version of it.

The line also holds the brain's address, which the page takes from the browser's `location.host`. The URL standard refuses some characters in a host, and lets others through that a shell acts on. Chromium opens `https://a$(id)b.example/`, and `location.host` then holds the `$(id)`.

## Options considered

### Option A: The brain serves the script

Pros: the script and the page are updated together. Cons: a private brain would have to open one more address to everyone, and each brain would hold a copy of a script that is kept elsewhere.

### Option B: The public kit on GitHub, at its newest version

Pros: a change to the script reaches everyone at once. Cons: the line a person read yesterday can run something else today, and no one who maintains this repo has seen the change.

### Option C: The public kit on GitHub, at a fixed commit

Pros: the line always runs the same script, and anyone can read it first at the address in the line. Cons: a change to the script needs a change here.

## Decision

We chose Option C.

### Decision 1: One constant

`CONNECT_SCRIPT` in `src/lib/brainHomeWords.js`, beside the page's words, is the script's address with the whole commit in it. `connectLine(host)` in the same file makes the line. Nothing else in the line varies. The page only shows it: it fetches nothing from that address, and the server serves nothing new.

### Decision 2: A host with any other character gets no line

`connectLine` takes the letters a to z, digits, dots and hyphens, with a port or without, and answers null for the rest. A browser gives a host in small letters, and one in another script in its `xn--` form, so every ordinary name passes. The rule names what is allowed, so a character nobody thought of is refused. An IPv6 address in brackets is refused as well, because a shell reads brackets as a pattern.

### Decision 3: The list of admins comes after the steps

`BrainAdmins` takes the last steps as its children and draws them between the field and the list. With the list in between, step 3 would stand under the heading "Admins of this brain", and far down the page on a brain with many admins.

## What this replaces

- In story 1 of `brain-home`: the kit's instructions and the address alone in AC13, with the sentence for a failed copy.
- In story 5 of `brain-home`: the order in AC1, where the list came right after the field, the sentence in AC3, and "Connecting an assistant without a kit" under what was out of scope.
- In ADR brain-home/0003, Decision 1: Connect now also passes the steps that follow the field.

## Consequences

- A change to the script means a change to the constant, and brains get it with their next update.
- If the kit's repository moves or that commit is no longer served, the line fails on every brain until the constant changes.
- The page says what the script does. When the constant changes, those sentences have to be checked against the new script.
- A brain that is open at an `http` address, as one on a developer's own machine is, gets a line that says `https` and doesn't reach it.
- The passkeys' card in Settings used Connect's sentence for a failed copy. It now has the earlier sentence as its own.
- Firmware reinstall required? No.

## Amendment 1 (2026-12-31): the key box says what is left

After a key is added, the set-up is not finished. The line in Terminal is waiting for Enter, or it has already stopped. The page now says so in the status line under the key box, because that is where the person is looking. It says what to do in each case. It also names the heading that Terminal shows at the end, "What to do now", so that the person can tell when the set-up is finished. Step 3 keeps its place and its words.

- The words are `connect.addedNext`, beside the page's other words. `BrainAdmins` shows them when it has the last steps to draw, which is on Connect with a line. Settings, and Connect at a refused address, keep `admins.added`.
- The element with `role="status"` is the one that was there. Only its words and its look change, so a screen reader hears them once.
- The look is the one Set up has for a notice: a rule above and a rule below. On Home the figure stands between the same rules. No colour, shape or icon is new.

The other way was to move step 3 above the box, or to repeat it there. The page would then tell a person to press Enter before the key is added.

What it costs: the last steps and the list move down when the words appear. The field above them, which has the focus, does not move. The words also name what the script prints at its end, so they have to be checked when the constant changes.
