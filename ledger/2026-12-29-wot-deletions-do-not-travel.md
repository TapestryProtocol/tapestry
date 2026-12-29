# Deleting a follow list, report or mute list on `wot.grapevine.network` never reaches the instances that copied it: the WoT preset carries no kind 5

**Id:** 2026-12-29-wot-deletions-do-not-travel
**Type:** bug
**Opened:** 2026-12-29 (an author's NIP-09 request to `wss://wot.grapevine.network`)
**Status:** OPEN
**Done:** —

**What was seen.** An author's two kind 1984 reports were deleted from `wss://wot.grapevine.network`, and tapestry.brainstorm.world and tags.brainstorm.world went on serving both. Neither had the kind 5. They dropped the reports only once it was sent to each of them by hand (2026-12-29).

**Why.** The `WoT` preset in `setup/router-presets.json` syncs kinds 3, 1984 and 10000 with that relay, both ways, and no kind 5. No other preset carries kind 5 either, and nor does the filter in `src/manage/negentropySync/syncWoT.sh`. The streams actually saved on each instance were not read.

Until 2026-12-28 the relay itself refused kind 5, so there was nothing to carry. It accepts and stores them now, and lists NIP-09.

This is OPEN.md row `2026-09-27-revokes-do-not-travel` for a different set of kinds. That row's `tagDeletions` stream (`{"kinds":[5],"#k":["39999"]}`) covers taggings only, so a kind 5 for a report doesn't match it.

**Fix shape.** Not designed. The likely one is a second narrow stream or preset with `wss://wot.grapevine.network`: `{"kinds":[5],"#k":["3","1984","10000"]}`. Its limits:
- **Only requests with a `k` tag match.** NIP-09 says SHOULD, so some have none. The one seen here had `k` 1984.
- **strfry ignores `a` tags for kinds 0, 3 and 10000–19999.** A request naming a follow or mute list only by `a` is stored but deletes nothing.
- **Older lists can come back.** An `e` tag blocks one event, so an older follow or mute list can still be synced in after the newest is deleted. Seen on a scratch strfry 1.1.4 with a follow list.
- **Requests sent before the stream exists need a catch-up**, such as the scheduled negentropy preset that row describes.

Fixing this clears the relays only. The graph is OPEN.md row `2026-12-29-deleted-reports-stay-in-graph`.

**Pointer:** `setup/router-presets.json` (`WoT`); `src/manage/negentropySync/syncWoT.sh:31`; OPEN.md row `2026-09-27-revokes-do-not-travel`
