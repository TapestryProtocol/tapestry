# ADR 0003: A brain's admins on Connect and Settings

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-29
**Story:** `engineering-team/stories/brain-home/5-add-the-key-on-connect.md`

## Context

The server has three calls for admins: `GET /api/admin/list`, `POST /api/admin/add` and `POST /api/admin/remove`. All three answer only the owner. Until now one older page used them.

An admin can read the graph and add, change or delete what is in it. An admin can't change who the admins are, export or restore the brain, or decide who may read it.

## Decisions

### Decision 1: One component on two pages

`BrainAdmins` draws the field, the list and every message, and asks for itself whether the reader is the owner. Connect passes `onConnect`, which puts the field first, under step 2, and uses that step's label. Since ADR brain-home/0009 it also passes the steps that come after the field, and they stand before the list. Settings gets a card with the heading first. The rules that need no page are in `src/lib/brainAdmins.js`, and the words in `src/lib/brainHomeWords.js`.

### Decision 2: The page has its own words for each refusal

The server's messages use words a person setting up a brain has no reason to know. `refusalOf` turns a status and a message into the name of a reason, and the page has a sentence for each. Test BA1 runs the server's own handlers, so a message that changes there fails here.

### Decision 3: The owner is not on the list

A launched brain starts with its owner's key among the saved admins. A Remove beside it would take nothing away, since an owner needs no entry. The list leaves that key out, as `/api/about-this-instance` does.

For the same reason the server answers "already an administrator" when an owner adds their own key. The page compares the keys and says that it is their own.

### Decision 4: The list is read again after every change

A name comes only with the list, so a new row stands with its key until the read brings the name.

After a removal the read has a second use. When the saved list is empty, the server falls back to the admins named in its configuration, so a key it answers as removed can still be an admin. The page says "Removed." only when the key is gone from the new list. Otherwise the row says that the server still names it.

Only the newest read is drawn, so a slow answer can't bring back an older list.

### Decision 5: No pictures

The older page shows each admin's picture. The picture's address is chosen by whoever holds that key, and loading it tells their server who opened the page and when. The list has names and keys alone. The name stands in a `<bdi>`, so one written right to left can't reorder the words beside it.

### Decision 6: Remove asks in its row

The question takes the place of the row it is about and gets the focus. A dialog from `confirm()` can't wear the brain's look, and it can't show the key. Two questions can be open at once, since each belongs to its row.

A button that waits is marked `aria-disabled` and stays in the order of Tab. A `disabled` button loses the focus when it is the one that was pressed.

### Decision 7: A secret key is never sent

A secret key begins with `nsec1`. The page refuses any text that holds one, before a request is made. The server would refuse it too, but by then the key has travelled. Amendment 1 adds the bare hex form.

## Consequences

- Connect and Settings can't drift apart, since they share the component.
- A page that needs the admins later can mount it.
- Two people changing the list at the same time each see their own last read. A row that is already gone goes when it is pressed.

## Amendment 1 (2026-12-30): the page takes no bare hex key

**Status:** Proposed. The owners have not approved it.

### A bare hex key is refused before it is sent

This extends Decision 7. A secret key written in hex is 64 characters from 0 to 9 and a to f, and so is a public one. The page can't tell which of the two was pasted. The server can't either: it would save a secret key as an admin and write it to its log.

`refusedBeforeSending` now refuses a text that is 64 hex characters and nothing else, in any letter case, with or without spaces round it. The page sends nothing, keeps the text in the field, and asks for the key that starts with `npub`. Keys that start with `npub` or `nprofile`, and addresses, are sent as before.

The rule is only for what a person puts in the field. The server's answers hold keys in hex, and `rowsOf` and `hexOf` read them as before.

An owner who pastes their own key in hex now reads the new sentence. In its other forms they still read that the key is their own.

### The route still accepts hex

`POST /api/admin/add` takes a hex key as it did, and so does the older page that calls it. What the route should accept is a later piece of work.

### The question before a removal

It said that admin access "ends at once". That is true of new requests, but a connection the key already has open may last until it closes. The sentence now says both.
