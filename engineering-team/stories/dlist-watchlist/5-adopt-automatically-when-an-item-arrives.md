# Story 5: Adopt automatically when an item of a watched DList arrives

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

Story 4, `graph adopt`, is on staging (TapestryProtocol/tapestry#287) and being promoted to `main` (#288). Given an item, or a watched DList, it checks the item and either adopts it or says why not. Nobody runs it unless a person or an agent asks. This story is the book's fourth bullet, **Automatic**: a new item of a watched DList that reaches the instance's relay is adopted with no person or LLM involved.

Five facts shape it:

- **Items already arrive by themselves.** On the owner's instance, the router stream `rabbitBreedWatch` (2026-12-05) keeps a live connection to wss://dcosl.brainstorm.world. It brings each new item z-tagged with the shared rabbit breed header onto the instance's relay within seconds. Nothing on the instance reacts to that today.
- **Some items can't be adopted yet, and will qualify later.** On 2026-12-09 the rank provider the owner's Treasure Map names gives Avi's Assistant rank 2 and has no assertion for Vinney's. The owner's recalculation, made after he followed both on 2026-12-06, hasn't been published. Until it is, their items are skipped (`rank-too-low`, `no-rank`). If an item were tried only once, when it arrives, it would stay skipped after the rank changes. The same goes for an item that arrives while the instance is down or the trigger is off.
- **What the owner sees matters as much as what is adopted.** Each adoption is already in graph history. A skip leaves no trace today. The owner wants one place to see what the trigger did and why, and a switch to turn it on and off (the owner, 2026-12-09).
- **Another design covers the same ground.** Loom proposal P-177 (Vinney, open) and Vinney's `external-sources` epic (branch `feat/external-sources`, not merged) plan a "follow a list" story: a Following page, trust set per followed list, and one scheduled run. The owner's Loom task G6.4 (alerts on a trusted author's new item) would share its watching. The owner chose on 2026-12-09 to build this story on his own Watchlist and on rank, as the book says, and to tell Vinney first. Per-list trust and a Following page stay with P-177.
- **Nothing here is global** (CLAUDE.md principles 1–3). The Watchlist, the rank and the switch belong to the instance's owner. Each instance's trigger acts only on its own relay and its own Watchlist.

## User-facing description

As the owner, I want a new item of a DList I watch to be adopted into my concept as soon as it reaches my instance, with no one doing it by hand, so that my graph keeps up with the lists I trust.

As the owner, I want an item that couldn't be adopted when it arrived, because its author's rank wasn't high enough yet or because my instance was down, to be adopted once it qualifies, without my having to remember it.

As the owner, or an admin agent working for me, I want to see what the trigger did with each item, and why it skipped any, and to turn it on and off, so that I can trust it and stop it when I need to.

## Acceptance criteria

- [ ] **AC1: A new item is adopted on arrival.** Given the trigger is on and the owner's Watchlist watches a header, when an item (kind 9999 or 39999) z-tagged with that header reaches the instance's relay, then within a minute it has gone through `graph adopt`, with story 4's outcome: adopted on one of the two paths, or skipped with its reason. No person or agent is involved. The outcome is the same as a manual `graph adopt --item` on that item: same element, external source, link and change entry.
- [ ] **AC2: Items are swept again on a schedule.** Given the trigger is on, every watched DList is swept with `graph adopt` on a schedule: once an hour by default, which the owner can change. So:
  - an item skipped for rank is adopted in the first sweep after its author's rank reaches the cutoff;
  - an item that reached the relay while the trigger was off, or while the instance was down, is adopted, or skipped with its reason, by the first sweep after the trigger is back on;
  - an item already adopted is left as it is (story 4's `already-adopted`), whether it was adopted by hand, on arrival or by an earlier sweep.

  A sweep that stops partway (story 4's `next`) carries on until the whole list has been covered.
- [ ] **AC3: The Watchlist is read as it is now.** A header added to the owner's Watchlist is watched from the next sweep at the latest, with no restart; a header removed from it is no longer acted on. An item two of the owner's entries watch is skipped `not-watched` `watched-twice`, as in story 4.
- [ ] **AC4: The owner sees what it did.** The owner or an admin, through the CLI, `/docs` or an agent, can read the trigger's recent results:
  - whether it is on, when it last acted on an arrival, when the last sweep ran and finished, and when the next is due;
  - each item it acted on, newest first, with its outcome, reason and detail as `graph adopt` gave them, and whether an arrival or a sweep acted on it;
  - an item skipped again for the same reason by a later sweep shows once, with the time it was last tried, so hourly sweeps don't bury the adoptions;
  - an error that stops the trigger (the relay can't be reached, the Watchlist isn't set up) shows with its words.

  The record keeps at least the last 30 days. It records what the trigger did. It doesn't store any judgement about an item that adopt doesn't read again on its next try.
- [ ] **AC5: The owner turns it on and off.**
  - Only the owner or an admin can turn the trigger on or off; anyone else is refused. Someone with a shell inside the instance can do it with no sign-in, as with the other operations.
  - On a new instance it starts off. Turning it off stops both arrivals and sweeps; turning it on starts both, and the first sweep runs at once.
  - The setting survives a restart and a redeploy.
  - On an instance with no Watchlist, or without the external source or `sourced from` set up, turning it on works, and its results say it isn't set up (story 4's `not-set-up`). Nothing is written.
- [ ] **AC6: It runs beside manual adopts, and is written down.**
  - A manual `graph adopt` run while the trigger acts on the same item never makes two elements or two external sources for it.
  - The switch and the results each have a `/docs` entry and a row in the operations catalog. Their words say what the trigger does, when it acts and that it uses the owner's Watchlist and rank.
  - Live on the owner's instance, once this is deployed there and his rank recalculation is published: with the trigger on, a new rabbit breed that Avi's or Vinney's Assistant publishes to the shared DList on dcosl is adopted with no one involved, and its result can be read as AC4 says. Until both have happened, the live check is a dry run, and a test item by an author ranked 5 or more.

## Concepts touched

The handles use the instance's assistant pubkey, written `<TA>`. It differs on every instance, so it is never written into code. These are data the owner made on his instance, not firmware, as in story 4.

- `39998:<TA>:watchlist-for-dlists`: Watchlist for DLists (read at each arrival and each sweep: which headers are watched, and the concept each one's items go into).
- `39998:<TA>:external-source`, the relationship type `sourced from` (`SOURCED_FROM`) and `source type`: written by `graph adopt`, as in story 4. Nothing new.
- The watched concept, rabbit breed (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`) on the owner's instance, and the shared header `39998:f23a1ed7…:rabbit-breed`.
- The owner's router stream `rabbitBreedWatch`, which brings the items onto the relay (read only: this story doesn't change router streams).
- The owner's Treasure Map (kind 10040) and Trusted Assertions (kind 30382), read by `graph adopt`.

## Out of scope

- **Trust per followed list, a list of trusted people, and a Following page** (P-177, Vinney's `external-sources` story 3). Trust stays the owner's rank, as the book says.
- **The adopt Pin and alerts** (G5.6, G6.4). No messages, DMs or alerts are sent.
- **Setting up router streams.** The owner makes those. This story acts on what reaches the relay, however it got there.
- **A newer version of an adopted item, deletions and retractions,** a cutoff other than 5, and names repeated across authors (story 4's Out of scope, unchanged).
- **A page in the control panel.** This story is the switch, the results, their CLI and their `/docs` entries.
- **Changes to `graph adopt`'s checks or outcomes.** The trigger calls it as it is.

## Open questions

None open. Answered by the owner on 2026-12-09:
1. Story 5 is built on the owner's Watchlist and rank. Vinney is told first, in P-177's thread. Per-list trust and a Following page stay his.
2. Adopt on arrival, plus a sweep on a schedule that retries skipped items and catches items missed while off.
3. A recent-results record and an on/off switch, off on a new instance. No messages.

The Product Owner filled in these details, for the owner to change or confirm at this gate:
- **AC1:** "within a minute".
- **AC2:** an hourly sweep by default, which the owner can change.
- **AC4:** at least 30 days of results, and one line for an item skipped again for the same reason.
- **AC5:** the first sweep runs as soon as the trigger is turned on.

## Deviations

- **`lifecycle auto-adopt-results` requires `reads.js` when it loads, not inside `run`.** Decision 10 says both operations require `store.js` and `reads.js` inside `run` (L4). The read's inputs and its refusal are `reads.js`'s shared `LIMIT_INPUT`, `CURSOR_INPUT` and `INVALID_CURSOR`, which every paged read takes from it when it loads. `reads.js` opens nothing at load (it requires only `refusal.js`), so L4 holds; `store.js` is required inside `run`, as the ADR says.
- **`_autoAdopt.js` holds what the two operations share:** the switch's answer fields and the one lazy `require` of `store.js`.
- **A `switch.json` whose `sweepMinutes` is outside 5 to 1440 isn't a switch.** `parseSwitch` answers null for it, so it reads as off and the results read says `switch-unreadable`. `lifecycle auto-adopt` can't write such a file, and a value of 0 would make the engine sweep without pause.
- **A new `sweepMinutes` moves the sweep already due.** Decision 4 times the next sweep from the previous one's start. When the engine's switch poll sees a new value, it re-times the sweep already scheduled after a covered sweep to that sweep's start plus the new minutes, rather than waiting for the old interval once more. A retry after a problem keeps its time.
- **A problem the ADR doesn't name is `adopt-failed`.** When something other than an answer ends a sweep (the Watchlist read throws because Neo4j is down, for example), the sweep ends uncovered with `adopt-failed` and the words "the sweep failed: …", and the next is due 5 minutes later. An arrival whose adopt call throws is recorded the same way. A failed Watchlist read at start leads to a sweep at once, which then records the problem.
- **A refused arrival is a problem, not a line.** An item call that `graph adopt` refuses or fails answers no item, so it adds to the record's `problems`, worded as adopt worded it, and adds no line. Only a 409 `not-set-up` or a 500 also raises the status's `problem`. Any other 4xx (a 400 `bad-item` or `invalid-input`, for example) goes into the record's `problems` only, as `crowded` does, and leaves the status's `problem` alone: the item is refused, but the trigger isn't stopped (corrected per ADR Amendment 2.3, review round 1 N1). A line is added only for an item adopt answered.
- **An adopt call in flight when the switch goes off isn't waited for.** The engine closes the subscription, writes the record and the status, and ends at once, as Decision 1 lists. A call still running when the process exits is committed or rolled back whole by Neo4j (Decision 1); its line can be missing from the record, and its change entry is in graph history either way.
- **Status writes for arrivals are coalesced.** Queuing or dropping a ref writes `status.json` on the next timer turn, so a burst of events, a flood included, writes it once rather than once per event. Every other change writes it at once.
- **The results answer's `dropped` is the status's.** Decision 10's answer has one `dropped`, among the status's fields: arrivals not queued since the program started. The record's own `dropped`, the lines the 20,000-line cap took, stays in `results.json` and isn't answered.
- **An empty Watchlist raises no problem.** Amendment 1.7 leaves the code open; the status says `watching: []` and the results read shows it so.
- **A second wrapper on the same folder waits 30 s and exits 75,** as tagging-edges' wrapper does (Amendment 1.6 leaves this to the Implementer). supervisord starts it again, and it never starts node while the first holds the lock.
- **OPERATIONS.md's section is § 12.10,** beside the tagging-edges real-time path's § 12.9.
- **A refused arrival's entry in the record's `problems` carries the code `adopt-failed`** (round 1, Amendment 2.3 leaves the code open). It is the code `problemOf` gives any refusal that isn't `not-set-up`; only the status's `problem` is left alone.
- **A header's part that makes no progress ends the whole sweep** (round 1, Amendment 2.5 leaves the other headers open). Like any problem that ends a header's part, it stops the sweep there; the retry, `min(RETRY_MINUTES, sweepMinutes)` later, starts again from the first header.
- **`auto-adopt-results`' description names `watching`, `problems` and `items` in backticks.** Staging's story 67 (test HM1 in `test/operations/help-matches-answers.test.js`) requires every operation's help to name each list of its answer by its key. That rule reached this branch with the merge of staging before the PR, after review round 3, and CI's HM1 failed on it. The words were added; nothing else changed.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md`
- Test plan: `engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.test-plan.md`
- Review: `engineering-team/reviews/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md`
