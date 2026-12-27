# Story 31: A brain is private by default

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `security-auth-exposure`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** stories 29 and 30

## Background

A brain is one hosted Tapestry instance, owned by one nostr key. `deploy/RUNBOOK.md` tells its readers that what is in a
brain can be read by anyone with its URL, and to put nothing private in one yet. ADR `brains-launcher/0001` left making a
brain private as separate work.

This story does the part inside the app. The web server and the edge guard some doors of their own, and
this story adds the check route that those can ask.

**Words.** The *owner's side* is the owner, the admins, and the direct-local caller of ADRs 0001 and 0002. A *stranger* is
anyone else, signed in or not.

**Why it is one story.** It has more criteria than a story here usually has. The gate must not merge before the rule that
keeps an existing install open, and the owner needs the sign-in page and the notice on the day the gate arrives.

## User-facing description

As the owner of a brain, I want it to be readable only by me and the admins I add, unless I open it, so that I can put
private things in it.

As the owner of an install from before this change, I want the upgrade on its own to leave it open and to tell me so, so
that I can decide.

## Acceptance criteria

### The setting

- [x] **AC-1 Private unless set.** The read access is found in the order of ADR 0012 Decision 2, and the first source that
      answers wins. With nothing set, a brain is private. In any source only the exact word `public` opens it, an empty
      value counts as not set, and a settings file that can't be read means private. A change holds from the next request.
- [x] **AC-2 The owner sets it.** Given the owner is signed in, when they save `private` or `public`, then that choice wins
      over the environment and survives a restart. An admin, a stranger and the general settings routes can't change it. A
      direct-local caller can read the mode and where it came from, and can save a choice as the owner can. A brain its owner closed stays closed until the owner
      opens it, also when the settings file is lost or replaced and when the environment says `public`.

### Who passes, and what the others get

- [x] **AC-3 The owner's side passes; a stranger doesn't.** On a private brain the owner, an admin and the direct-local
      caller reach what they reach on a public one. Signing in with any other key is not enough.
- [x] **AC-4 A short list stays open.** A stranger on a private brain reaches the list in ADR 0012 Decision 5 and nothing
      else. Each entry has a written reason. An entry that is added, removed or left without a reason fails the test gate.
- [x] **AC-5 One closed answer.** On a private brain, a stranger's API request gets 401 with the code `sign-in-required`
      and never a redirect. A browser that asks for a page is sent to the sign-in page. Any other request gets 401. A path
      that doesn't exist answers as a closed one does.
- [x] **AC-6 The check route.** `GET /api/read-access/check` answers 204 to a caller who may read the brain and 401 to one
      who may not, and never says why. It judges the session as every other route does (ADR 0011). On a public brain it
      answers 204 to everyone.

### The owner's pages

- [x] **AC-7 The sign-in page.** Given a visitor was sent to the sign-in page, when they sign in as the owner or an admin,
      then they reach the page they asked for. That address is always a path on the same brain. A signed-in stranger is told
      that this account can't open the brain, and can use another.
- [x] **AC-8 The notice.** While an upgrade has left the brain public and its owner hasn't chosen, the owner sees on every
      page that anyone with the address can read it, with one action that closes it. Nobody else sees the notice. Saving
      either value ends it.
- [x] **AC-9 The notice is true.** For a brain left open, the notice shows only while the mode in force is `public`. When
      any source of the setting makes the brain private, the notice is gone, whether or not the mark still stands.

### The upgrade

- [x] **AC-10 The app closes no install by surprise.** At its first start with this setting, an instance that already
      holds data and has nothing set is recorded as public, with the date and the mark that AC-8 reads. One that holds
      no data is recorded as private. One that has a value set is recorded as private, and the value it has still
      decides.
- [x] **AC-11 The question is asked once.** Later starts don't ask it again, whatever has been added to the brain. The
      record changes in one direction only, from `public` to `private`: when the owner saves `private`, and at a start
      where a value says `private`. A private brain that loses its setting stays private, whether it was private from its
      first start or closed later.
- [x] **AC-12 When it can't tell, it waits.** Given a first start that can't tell whether the instance holds data, because
      looking at a path on the list of data files fails with an error other than "absent", then nothing is recorded, one
      line is logged, and the next start decides. Until then the brain is private, unless a value is set. A decision that
      was made and couldn't be written still holds for that process, and is written as soon as the folder allows.

### What must hold

- [x] **AC-13 The brain's own work goes on.** On a private brain these work as before: the health check at `GET /api/ready`,
      the firmware install, the scheduled jobs, the command-line client and the MCP server with the owner's key.
- [x] **AC-14 A public brain reads as before.** Its pages, folders and API answer a visitor as they did.
- [x] **AC-15 The sweep.** A test in the normal gate builds the real app, reads every route, folder and mount from the app
      itself, and asks each one as a stranger, a signed-in stranger, an admin, the owner and the direct-local caller. It
      fails, naming the path, when a stranger gets anything but the closed answer from a path that isn't on the list. It
      finds a made-up route that nothing else knows about.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- The web server's and the edge's own files, and the launcher's record of the setting.
- A list of invited readers, or any finer rule than who may read the whole brain.
- A screen for opening a private brain. The owner's route does it.
- What the relay accepts and answers on a public brain.
- Encrypting a brain's data.
- `deploy/RUNBOOK.md`'s opening warning, which stays until every door asks (ADR 0012 Decision 4).

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
- Test plan: `engineering-team/stories/security-auth-exposure/31-a-brain-is-private-by-default.test-plan.md`
- Review: `engineering-team/reviews/security-auth-exposure/31-a-brain-is-private-by-default.md`
