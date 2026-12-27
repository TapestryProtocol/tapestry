# Book of Work: A hosted brain is private by default

**Slug:** private-by-default
**Status:** Open
**Opened:** 2026-12-26
**Closed:** —
**Gating:** Human-gated.

## Intent anchor

**Acceptance frame (no PRD).** A brain is one hosted Tapestry instance, owned by one nostr key. ADR `brains-launcher/0001`
left making a brain's contents private as separate work. This book is that work. Completion is *judged* against the bullets
below.

**Confirmation:** confirmed by the owner on 2026-12-26.

### Acceptance frame

- [ ] A new brain can be read only by its owner and the admins they add. A stranger who asks through any door is refused,
      and so is a stranger who has signed in, apart from what signing in needs and the few documents written down as open.
- [ ] The owner can open their brain to everyone and close it again, from inside it.
- [ ] No brain goes dark without its owner being told first.
- [ ] The owner, the admins and the brain's own jobs keep every page, route and job they have today on a private brain,
      checked against a written list.
- [ ] A route, page or folder added later is closed on a private brain until someone writes down why it should be open. The
      test gate says so.
- [ ] The book's records on sign-in, on other origins and on operational routes are built and reviewed.
- [ ] The launcher keeps each brain's choices through every rewrite of its files.
- [ ] The launcher's page and the runbook say that a new brain is private, once every door asks and a check from outside
      has passed on a running brain.

## Epics in this book
- `security-auth-exposure`: what happens inside the app. The epic stays Done, and this book carries the active-work
  signal, as earlier books did for that epic.
- `brains-launcher`: what happens around the app. The epic is reopened with its first story in this book.

## The order

A merge to `staging` reaches running brains at the next nightly update, so the order matters.

1. The app can be built apart from its start before anything else, since the tests of the rest need that.
2. The launcher records a read access for every existing brain before that brain's new image starts. The owners of
   existing brains are told before that change lands.
3. A door outside the app asks the policy only once the brains behind it can answer.
4. The page and the runbook change last.

Each record and story lands in the pull request that makes it true.

## Ground rules for this book

1. **Disclosure.** The repo is public. A story, record, test plan, review or commit message states the behaviour that is
   wanted. What an audit finds about a running brain goes in no public text before its fix is live
   (`SECURITY.md` says how to report such a thing).
2. **A change that can close a brain never merges before the rule that settles the existing ones.**

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/private-by-default/audit.md`
- Product feedback: `engineering-team/audits/private-by-default/prd-seed.md`
