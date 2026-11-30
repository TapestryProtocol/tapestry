# A press in flight on the activate page can mark the next person's page done

**Id:** 2026-11-29-activate-press-crosses-sign-in
**Type:** bug
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c, review round 4, non-blocking 1)
**Status:** OPEN
**Done:** —

`SetupActivate` (ui/src/pages/setup/Placeholders.jsx) forgets `signed` and `pressing` when the session's pubkey changes. But a press still in flight calls `onSigned` when it resolves. So someone who signs in on the same page before the outside relays answer sees "Your Treasure Map names your Tapestry Assistant…". It writes nothing, and it is narrow: a sign-out and a sign-in inside one press. The reset on a pubkey change has no committed test (mutants R4-8 and R4-9 survive).

Fix shape: remember which pubkey pressed, and let `onSigned` count only for that pubkey; add a test with the stateful stand-ins (`livePage`).

**Pointer:** engineering-team/reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md, round 4
