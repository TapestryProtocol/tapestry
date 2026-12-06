# PRD Seed: The owner decides whether their instance shares outside

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/publish-switch/audit.md`
**Anchor:** acceptance frame in `book.md` (Loom G6.7, from proposal P-175; ngit issue `8c5a6972`)
**Confidence:** high for what the switch does; medium for how it behaves on a live instance (nothing ran against one
before the merge); low for the next phase's shape, which rests on product questions this book deliberately left open
**Date:** 2026-12-03

> This is a **reverse-engineered baseline** in the product-team PRD shape, built from what shipped. It is a *strawman for the product team*, not a ratified spec. Every section is tagged — `[FROM FRAME]` (grounded in the kickoff acceptance frame), `[INFERRED]` (read off the as-built system), or `[UNKNOWN — product input needed]`. The product team adopts this as the starting point for `/discover` on the next phase and validates each section. **Be honest about confidence:** a no-anchor reconstruction is a hypothesis, not ground truth — don't dress it up.

## 1. Product vision

`[FROM FRAME]` A Tapestry instance's owner chooses, from a page, whether what their instance makes stays on its own
relay or is also sent to outside relays, and "local-only" means the same thing everywhere an event can leave. In
David's words: "an owner-only switch … somewhere in settings, such as at /tapestry/settings/relays".

`[INFERRED]` The reason underneath is Tapestry's local-first stance (BIBLE §30): an instance is first a personal
knowledge graph, and sharing is its owner's decision, which can change. Before this book, that decision was server
configuration (an environment variable or a config file) that only someone with a shell could change, and it governed
only some of the ways an event leaves. The switch makes it the owner's, and makes it a promise: if the instance can't
tell what the owner chose, it keeps things local.

`[UNKNOWN — product input needed]` Whether the switch is the end state or a first step toward finer control (per
kind of content, per relay, per person signed in).

## 2. Personas

`[FROM FRAME]`
- **The owner** of an instance, who turns publishing to outside relays on or off and is the only one who can.
- **An admin** on the instance, who can see the setting but not change it.
- **Everyone else** (customers, signed-in guests, visitors), who can't change it by any route.

`[INFERRED]`
- **The operator** who deploys the instance (the launcher, or a server's configuration). Their setting is now only the
  starting point, until the owner first uses the switch.
- **People signed in on a shared instance**, whose publishes through this instance's app follow the owner's choice.
  The frame doesn't name them; the switch's copy does ("by its Assistants and by anyone signed in here").
- **A developer on a dev box**, who wants their dev key kept off public relays. The developer docs now point them to
  the switch first.

## 3. Scope (as-built)

`[FROM FRAME]` What shipped:
- **The switch** on Settings → Relays, above the tabs, with a confirmation that says what a change does: turning on
  isn't retroactive, and turning off can't recall what was already sent.
- **It takes effect at once**, with no restart, for the next publish anywhere, and the policy endpoint answers with the
  new value straight away.
- **It survives restarts and launcher restores**, because it lives in the instance's settings file on the data volume.
  The restore case is covered by where it is stored; no restore drill has been run yet.
- **Only the owner can change it**, by any route; an admin sees it, disabled.
- **Everything the app sends outside obeys it**: the server's own publishes (the Assistant's profile and others), the
  browser's publishes, the relay router's streams, the relay syncs and their saved presets, and the legacy kind-10040
  routes.
- **The Assistant profile page links the owner to the switch** and doesn't host it.

`[INFERRED]` Choices made along the way, each ratified by David or an ADR:
- **The owner wins over the operator.** Once the owner has used the switch, the server's setting changes nothing.
- **Uploads pause; nothing is refused or lost.** While local-only, a stream or sync that both downloads and uploads
  keeps downloading; one that only uploads doesn't run; and every saved stream and preset comes back as it was when
  publishing is turned on. The Relays page says which streams and presets are affected and why.
- **Fail closed.** If the browser can't read the setting, it keeps the event here and says so; if the settings file is
  unreadable, the instance keeps everything local and the page says why.
- **The page tells you where the value comes from**: the owner's choice, the server's starting setting, or an
  unreadable file.

**Not covered** (each tracked): a stale legacy page bundle, two orphaned scripts, two router config files no Docker
instance uses, and one deprecated script. None is reachable in normal use today except the legacy bundle, mostly in
local development.

## 4. Domain model

`[INFERRED]` No concept-graph entities changed. The model is instance configuration:
- **Publish policy** (one per instance): whether events may go to outside relays, and its **source**: `owner` (the
  switch), `configuration` (the operator's starting setting), `default` (nothing set: publish outside), or `unreadable`
  (a broken settings file: keep local).
- **Router stream** and **sync preset** (many per instance): each has a saved **direction** (down, up, both) that the
  policy never rewrites. The policy decides how it **runs**: as saved, download-only, or not at all.
- **A publish outcome** (per event, per relay): sent, failed, or **kept local**, with the reason (the owner's setting,
  or the setting couldn't be read).

`[UNKNOWN — product input needed]` Whether the policy should ever be per person, per kind of content, or per relay,
rather than one value per instance (§7).

## 5. Design rules (as-built)

`[INFERRED]` from the shipped pages and the ADRs' approved copy:
- **A change that sends things outside, or stops sending them, is confirmed first**, and the confirmation says what
  happens to the past as well as the future.
- **The page shows the server's state, never the one the owner hoped for**: a refused or failed save leaves the switch
  where the server says it is.
- **Someone who can see but can't change a setting sees it disabled, with a line saying who can.** (The open sign-up
  switch set this pattern.)
- **When something didn't happen because of the policy, the page says so at the place it would have happened**: the
  publish report's relay rows, a badge on each paused stream or preset, a note at the top of the router and sync
  sections, and the skip message when an upload-only sync is started.
- **Saved choices are never rewritten to express a temporary policy.**

`[UNKNOWN]` No written rule covers where an instance-wide setting like this one should be visible outside Settings (an
indicator by the avatar menu was proposed and deferred).

## 6. Carry-forward & open questions

Promoted from build audit §6:
- **An operator lock**, so whoever runs a shared deployment can keep it local-only regardless of its owner. Decided
  against for now.
- **A way back to "follow the server's starting setting"** once the owner has used the switch.
- **Show the state outside Settings, and ask during first-run setup** (ngit issues `8c5a6972` item 3, `d6398202`).
- **Republish, on request, what was made while local-only** after the owner turns publishing on.
- **Tell the owner on the page if the router didn't follow** a change of the switch (today only the server log does).
- **A real network guarantee** below the app (a container firewall or the relay's write policy), if "local-only" must
  hold even against code that doesn't ask.
- **Remove or gate the leftovers** that still send outside without asking (four ledger rows).
- **Which outside relays** are used when publishing is on: unchanged by this book.

## 7. What product must validate

- [ ] **Whose publishes the owner's switch governs.** On a shared instance it now governs everyone signed in there,
      including a customer's own signed list sent through the legacy route. Is that right, or should a signed-in
      person's own publishes follow their own choice? (Principle 2: publishing is permissionless; the switch is the
      instance's own egress policy, not a gate on whether an event may exist.)
- [ ] **Owner over operator.** Is "the owner's choice wins, the operator only sets the starting point" right for
      every kind of deployment, including hosted ones where the operator carries legal or reputational risk?
- [ ] **One switch, or finer control?** Per kind of content (tags, lists, profiles, scores), per relay, or per
      Assistant.
- [ ] **Download-only while local-only.** Is "uploads pause, downloads continue" what owners expect when they keep an
      instance private, or should a local-only instance also stop pulling from outside?
- [ ] **What happens to what was made while local-only** when publishing is turned on: stays local (today), offered
      for republishing, or republished automatically.
- [ ] **Visibility.** Should the state be visible outside Settings, and should first-run setup ask?
- [ ] **Fail closed costs.** A brief server hiccup now keeps an event local where it used to go out. Is the report
      line enough, or should the app offer to retry?
