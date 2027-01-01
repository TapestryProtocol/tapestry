---
name: tapestry-operations
description: "Use when you, an admin agent, need to read or change a Tapestry instance's concept graph: call the operations the instance declares with the `tapestry` CLI, signed in with your own nostr key. Covers installing it, your key, being made an admin, the cold start, finding and calling operations, which operations find, read, make, change, remove and check, and reading answers, refusals and exit codes."
metadata: {"openclaw": {"requires": {"bins": ["tapestry"]}}}
---

# Tapestry operations

A Tapestry instance keeps its owner's concept graph in Neo4j. The **graph operations** are how you, an agent the owner has made an admin, read and change that graph. Each one checks the graph's rules as it writes, except an import (the operation `import nostr`), which records other authors' letters as they wrote them and leaves whether a claim counts to each point of view. One operation publishes to nostr: `export nostr` signs, as the instance's assistant, letters built from what the graph says now, for a node, a graph or everything of the instance's own, sends them to the instance's own relay and any relays you name, and records on each node what was sent; call it with `dryRun` first to see what it would send. No other operation signs a nostr event. To offer a concept as a shared concept, one other authors may affiliate with, declare it with `graph declare-shared`, then send it with `export nostr`. You reach them with the `tapestry` command, which signs in with your own nostr key and calls the instance's routes under `/api/tapestry/`. There is no raw Cypher here, and you don't need any.

The CLI defines no operations itself. It asks the instance which operations exist, so `tapestry` shows exactly what this instance offers you, today. Never assume an operation exists because you saw it somewhere else: list them.

## Install the CLI, once per machine

From a checkout of the tapestry repo (`git clone https://github.com/TapestryProtocol/tapestry.git`):

```
cd clients/cli
npm ci --omit=dev
npm link
```

Before `npm link`, run `which -a tapestry`. If another program named `tapestry` is already on your PATH, such as an older Tapestry CLI, ask your person whether to remove it. Then check you have the right one:

```
tapestry --version
```

It must say "the external CLI for a Tapestry instance's operations (/api/tapestry/)". Inside an instance's container, `tapestry` is a different command, the internal one, which needs no sign-in.

## Your key

You sign in with your own nostr key. How you keep it is up to your setup. If `TAPESTRY_PROFILE` is set, or a run has `--profile <name>`, that profile is the only source of your key, and none of the ways below applies: see Profiles. Otherwise the CLI takes your key in any of these ways, the first that is set:

| Way | When |
|---|---|
| `--key-file <path>` before the command, or `TAPESTRY_KEY_FILE=<path>` | a file holding your nsec, readable only by you (`chmod 600`); the CLI refuses a file others can read |
| `TAPESTRY_SECRET_KEY=<nsec or hex>` | your key arrives in your environment, from a secret store |
| `TAPESTRY_SIGNER=<command>` with `TAPESTRY_PUBKEY=<npub>` | a signer of your own signs for you, so the CLI never sees your key. It gets the unsigned sign-in event as one line of JSON on stdin, and must print the signed event on stdout: for example `nak event --sec bunker://…`, a NIP-46 remote signer |
| `tapestry key new` | you have no key yet: it makes one in `TAPESTRY_HOME/key`, readable only by you, and prints its npub and hex, never the secret. `tapestry key new --file <path>` puts it somewhere else. With a profile picked, it makes `TAPESTRY_HOME/keys/<name>` and the profile instead |

`tapestry key show` says which key the CLI will use and its npub, never the secret.

The CLI keeps your sign-ins, and any key it made, in `TAPESTRY_HOME`, by default `~/.config/tapestry`. If several agents share one machine user, each can have its own `TAPESTRY_HOME`, or each can have a profile in one home.

### Profiles

A profile is a name for one key in the home's `config.json`. Your person may have set one up for you. If `TAPESTRY_PROFILE` is set in your environment, that profile is your key, and `tapestry key show` names it.

- `tapestry key new --profile <name>` makes a key in `TAPESTRY_HOME/keys/<name>` and adds the profile to `config.json`. It never replaces a profile or a key.
- `tapestry key list` lists the home's profiles, each with its npub, and says why a profile can't be used.
- A profile's name is 1 to 32 characters, lower-case letters, digits, `_` and `-`, starting with a letter or a digit.
- A run picks a profile with `--profile <name>` before the command, or with `TAPESTRY_PROFILE=<name>`. For Claude Code, your person sets the variable in the project's `.claude/settings.json`, under `env`. A launcher script exports it. A person in a shell types the flag.
- A profile and an explicit key source are refused together: with a profile picked, `--key-file`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY` and `TAPESTRY_SIGNER` must be unset. If you meet that refusal, ask your person which key is yours. Don't clear the profile yourself to use another key.
- A name that `config.json` doesn't hold exits 2 and lists the names it does hold. The CLI never falls back to another key.

A profile says which key you used. A profile doesn't keep your key or your sign-ins from another process running as the same OS user, so never use a profile that isn't yours. Only separate OS users keep callers apart.

## Get made an admin

Give your npub, from `tapestry key new` or `tapestry key show`, to the instance's owner, and ask them to make it an admin. The owner does that on the instance's administrators page, `/pages/manage/manage-administrators.html`. Only the owner can; you can't do it yourself.

## Choose the instance

Run `tapestry use <url>` once to set a default instance, like `https://tapestry.example.com`. Or give `--instance <url>` before the command, or set `TAPESTRY_INSTANCE`: the flag wins over the variable, and the variable over the default. The URL is an origin, with no path, and must be https, except for this machine (localhost, 127.0.0.1, [::1]).

An instance on your own machine is at `http://localhost:<port>`. To the CLI, `http://localhost` and `http://127.0.0.1` are two origins, each with its own sign-ins. An instance in a container, reached from the host, knows you by your sign-in.

## Start here, every time

1. `tapestry whoami` says who your key is on this instance: `owner`, `admin` or `neither`. If it says `neither` (exit 1), stop, and ask the owner to make your npub an admin. If it says `local`, you reached the instance's own port on its own machine, which it trusts without a sign-in and so can't tell who you are: a write you make there names no pubkey, and the CLI says so on stderr. Use its public address instead, or ask your person to run the instance with `TAPESTRY_LOCAL_TRUST=off`, so your changes are known to be yours.
2. `tapestry lifecycle status` gives the instance's state: its last backup, its firmware, the migrations applied and its cache. Read it before you change anything. When its firmware part says `installed: 'all'`, the firmware is installed, by either install. Its note's first sentence says whether anything is left to do: it names both versions when the installed one isn't the one the instance carries.
3. `tapestry`, or `tapestry help`, lists every operation you may call here, by group, with a one-line summary of each.

`tapestry login` signs in afresh. You rarely need it: the CLI signs in by itself when it must, and keeps the sign-in for about 30 days. `tapestry logout` ends the sign-in on the instance and forgets it.

## Find and call an operation

- `tapestry <group>` lists one group's operations.
- `tapestry <group> <operation> --help` shows what it takes (each input, its type, whether it's required, its default), what it returns, its refusals, who may call it, and its route. Read it before your first call to any operation.
- `tapestry <group> <operation> --name value` calls it. Give inputs by their names: `--name=value` works too, a flag with no value is true, and a repeated flag makes a list (`--tag a --tag b`).
- `tapestry <group> <operation> --name-file <path>` gives the input `name` the text of a file as its value, and `--name-file -` the text on standard input. It works for any input the operation declares. Use it for a value too long for one argument, which holds 131,072 bytes on Linux: for `graph batch`, write its `steps` to a file and give `--steps-file steps.json`, or pipe them in with `--steps-file -`.

A file is read as UTF-8, and other bytes are a usage error. A byte order mark at the start and one line ending at the end are dropped, and the rest is sent as written. One value holds at most 16,777,216 bytes. Give each input one way: `--steps` with `--steps-file` is refused, and only one file form may read standard input. A file in the CLI's home, or any key file the CLI is given, isn't sent, even on standard input. A value you type is always sent as typed, so text you were given, put in a typed value, can't make the CLI read a file.

For an operation whose body is a whole file (its `--help` shows a `Body: file` line), pass `--file-body <path>` before the command, or `--file-body -` to stream standard input; files in the CLI's home or any key file are never sent. For an operation that answers with a file (its `--help` shows a `File answer` line), pass `--output <path>` before the command (add `--overwrite` to replace an existing file) to save atomically via a temporary file, or pipe stdout; writing a file to a terminal is refused (exit 2). During a file transfer, `TAPESTRY_TIMEOUT` measures silence between chunks rather than total transfer duration.

No one operation says whether the graph is sound. Start with the checks in the rules group: each one's help says what it covers, what it leaves out, and which other check covers that.

The instance checks every input, so you can't skip a rule from here, and you needn't guess at types: a wrong input comes back as a refusal that names it.

## A concept the owner protects

The owner can protect concepts. A write of yours that would change one is refused `protected-concept` (exit 1), and its `concepts` lists the concepts it would have changed, by their headers' tapestryKeys. That covers the concept's header, its schema and properties, its sets and its elements, and every concept below it. Reads are never held. A relationship from a node of yours to a protected node is free; one out of a protected node is held.

When a write is refused `protected-concept`:

1. Stop. Don't look for another way to make the same change.
2. Tell the owner what you meant to change and why, name each concept in `concepts`, and ask for a ruling that names them.
3. The owner gives you a ruling's tapestryKey. Run the same command again with it: `tapestry <group> <operation> --ruling <key>`, with the inputs you gave before. In a batch, one `--ruling` stands for every step, or a step can give `ruling` in its own inputs.

A ruling opens only the concepts it names and the concepts below them, and it lasts until the owner withdraws it. A node in two protected concepts, neither below the other, needs a ruling that names both. If the refusal says the key is no ruling, or that the ruling doesn't name the concept, go back to the owner; don't try another ruling you know of. The owner's list of protected concepts and the rulings themselves are the owner's alone: a write to them is refused whatever you cite, since no ruling opens them. A write a ruling let through names it in its change entry, as `ruling`.

`import nostr` and `export nostr` are held item by item. An event your import would record into a protected concept, or a node of a protected concept your export would sign or send, answers outcome `protected`, with `concepts` and `reason`. With `node` null, nothing of that item was recorded, signed or sent. In a graph import, a `protected` letter with a `node` was already in the graph, recorded earlier in the call as another graph's node or there before it, and only the relationships reading it again would add were held. The rest of the call went on, so read every item's outcome, not only `success`. Treat the `protected` items as one refusal: Stop, tell the owner which items they are and name each concept in their `concepts`, ask for a ruling that names them, and send the same call again with `--ruling <key>`. What the first call already recorded or sent answers `unchanged` the second time. An `e`, `a` or `b` tag pointing into a protected node is free, so the import records it. An event's author counts as changed when the event is new: if the owner puts a person's node into a protected concept, your imports hold every new event by that person.

## An operation that is the owner's only

Some operations are the owner's alone: `lifecycle restore`, `lifecycle migrate`, `lifecycle seed-firmware`, `lifecycle firmware-edits`, `lifecycle seed-warp`, `lifecycle install-setup`, `lifecycle load-weft`, `lifecycle export-weft`, `lifecycle export-local`, `lifecycle export-tapestry`, `lifecycle upload-backup`, `lifecycle download-backup` and `import file`. An operation's `--help` says who may call it. `tapestry` leaves these out of an admin's list, and the CLI says one it can't find may be the owner's only (exit 2). Called anyway, one is refused 403 with `"error": "Only the owner can do this."` (exit 1), and nothing ran.

1. Stop. Don't look for another operation that does the same thing, and never ask for the owner's key.
2. Tell the owner what you meant to run, with its inputs, and why, and leave it to them to run it.

## A link to a node, for your person

When you make or change a node, hand your person a link to it, so they can see what you did. A node's link is the instance's web address, then `/explorer/node/`, then the node's tapestryKey:

`https://tapestry.example.com/explorer/node/0a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d`

- The web address is the origin of the instance the command ran against: the one you gave with `--instance <url>` or `TAPESTRY_INSTANCE`, else your default from `tapestry use <url>`. When that is on this machine (localhost, 127.0.0.1 or [::1]), use the address your person opens in a browser instead.
- Write the link from a key you hold, with no read. A key names a node on one instance only.
- The link opens the node's page in the Explorer, which only the instance's owner and its admins can open.
- Give your person one link for each node you made or changed. Never open the page yourself: you read the graph through the operations.

## Answering

When your person asks something the graph may hold:

- Operations take nodes by tapestryKey, not by name: find the key first with `graph resolve` or `graph search`, and keep the keys each answer gives you.
- Read the search's answer before you open any node: each match gives its name, its concepts and a passage, at most 200 characters, of the field it matched in. `limit` takes up to 200 matches a page, and `concept` keeps the search to one concept's elements.
- Before you answer, follow the links of what you found with `graph walk`, so you don't miss what is connected to it. One call takes up to 100 keys as `from` and answers the nodes one step away, each with its name and the relationship that reached it. `depth` goes further; `types` and `direction` keep the answer small around a node with many links.
- Before saying that a link between two nodes isn't there, read a node's own links with `graph list-relationships`, its key as `node`, to the last page: a walk shows each node once, so it can miss a second link. If the answer's `leftOut` is above 0, some links were left out by point of view, so say so instead of saying there are none.
- When the question is how one node connects to others, read `graph list-relationships` first: a page holds up to 200 of the node's links, each with its type, its direction and the other node's name and key.
- Also run `graph search` with the found node's tapestryKey as `q`: another node can name it in a field, as `tapestry:<tapestryKey>`, with no link for a walk to follow. Matches that hold the whole key come first.
- When you need a node's fields, open it with `graph describe-node`, `view` as `lean`. It answers one node a call, so pick by name and passage the few nodes your answer rests on. Opening every node a search or a walk found is the slow way, and it gets slower as the graph grows.
- Prefer one call that answers many nodes to many calls that answer one each. For keys with no names, `graph lookup-nodes` takes up to 100 as `nodes` and gives each one's name and kind, but not its fields.
- Say something is not in the graph only after both `graph search` and `graph walk` found nothing.
- An operation that takes `cursor` answers one page a call: pass the `cursor` it answers to get the next page.
- A `cursor` that is not null means more pages exist: follow it before concluding something is not in the graph.

## Answers, refusals and exit codes

stdout holds the instance's JSON answer: `{ "success": true, "data": … }`, or a refusal, `{ "success": false, "error", "code", "input" }`, where `input` names the input at fault, if one is. When a write gets no clear answer after it was sent (a non-JSON page, an undeclared 502, 503 or 504, a time-out, or a lost connection), stdout prints the CLI's own `{ "success": false, "code": "outcome-unknown", "error": … }` JSON instead. Everything else goes to stderr.

| Exit | Meaning | What to do |
|---|---|---|
| 0 | answered | use `data` |
| 1 | refused | read `code`, `error` and `input`, then fix the call, or stop and say why |
| 2 | usage | the command line is wrong, or something isn't set up: read stderr |
| 3 | failed | the instance failed, couldn't be reached, timed out (`TAPESTRY_TIMEOUT`, in seconds, 300 by default) or answered something that isn't its JSON: read stderr. A read may be tried once more. A write that got no clear answer prints `outcome-unknown` on stdout and `outcome unknown` on stderr: the change may have been saved, so read back what it would have changed, for instance with `graph history`, before sending it again |

An operation that takes `cursor` answers one page a call, with `data.cursor` for the next page, null on the last. `tapestry --all-pages <group> <operation> …` follows it to the last page and answers `{ "success": true, "pages": <n>, "data": [ … ] }`, each page's `data` in order, so the last element holds any totals. A page that is refused or fails ends the call with that page's answer and its exit code. A page that gets no answer, because the instance couldn't be reached or timed out, ends it with exit 3 and nothing on stdout. Either way the pages before it are not printed, and stderr says which page it was. A cursor the instance repeats, or more pages than `--max-pages <n>` allows (1000 by default), fails the call, exit 3, with nothing on stdout: read stderr.

If you trim answers with a script, take the key names from here or from `--help`; don't guess them. `graph list-relationships` answers `{ "success": true, "data": { "node", "type", "direction", "pov", "kept", "leftOut", "tagsLeftOut", "relationships", "cursor" } }`, and each item of `relationships` is:

```
{ "type": "HAS_BREED", "direction": "out", "from": "<key>", "to": "<key>",
  "node": { "tapestryKey": "<key>", "name": "Beagle", "address": null, "author": null, "own": true },
  "properties": {} }
```

`data.node` is the node you asked about, and an item's `node` is the one at the other end. With `--all-pages`, `data` is a list of such objects, one a page. Other reads name their list differently: `matches` in `graph search`, `nodes` in `graph walk` and `graph lookup-nodes`, `elements` in `graph list-elements`.

## The operations, by job

Each operation does one of six jobs: find, read, make, change, remove or check. A few more share the graph or look after the instance. The sections below name the operations of each job and say when to use which. An operation's `--help` still has the last word on its inputs, its answer and its refusals, so read it before your first call. This instance may offer an operation that isn't named here, or lack one that is: `tapestry` lists what it has.

Two habits save the most calls:

- Operations take nodes by tapestryKey, not by name. When you have a name, find its key first (Find, below), and keep the keys each answer gives you.
- Run the checks once before you write anything, and keep their answers. A fresh install already breaks some of the rules. When you check again after your work, compare with the first answers and fix only what your writes added (Check, below).

| Job | Operations |
|---|---|
| Find | `graph resolve`, `graph search`, `graph search-explorer`, `graph list-concepts`, `graph list-nodes`, `graph list-words`, `graph list-labels`, `graph list-tapestries`, `graph list-graphs`, `graph history` |
| Read | `graph describe-atoms`, `graph describe-concept`, `graph describe-node`, `graph describe-non-word`, `graph describe-part`, `graph describe-properties`, `graph describe-relationship`, `graph describe-section`, `graph describe-stored-json`, `graph describe-tapestry`, `graph find-relationship-record`, `graph picture`, `graph concept-integration`, `graph list-elements`, `graph list-sets`, `graph list-properties`, `graph list-core-nodes`, `graph list-relationships`, `graph list-concept-relationships`, `graph list-node-relationships`, `graph walk`, `graph list-validation-nodes`, `graph list-node-concepts`, `graph list-element-moves`, `graph list-node-fields`, `graph list-node-links`, `graph lookup-nodes`, `graph lookup-name`, `graph list-relationship-types`, `graph list-set-links` |
| Make | `graph create-concept`, `graph promote-to-concept`, `graph create-element`, `graph create-atoms`, `graph create-set`, `graph link-set`, `graph add-to-concept`, `graph add-property`, `graph enumerate`, `graph mark-field`, `graph add-relationship`, `graph batch` |
| Change | `graph update-node`, `graph update-concept`, `graph update-property`, `graph set-schema`, `graph align-properties`, `graph move-element`, `graph map-fields` |
| Remove | `graph delete-node`, `graph delete-set`, `graph delete-concept`, `graph remove-from-concept`, `graph unlink-set`, `graph remove-relationship`, `graph remove-property`, `graph unenumerate`, `graph unmark-field` |
| Check | `graph list-misfits`, `graph check-node`, `graph check-reduction-readiness`, `graph check-reduction-states`, `graph check-concept`, `graph check-json-schemas`, `graph check-elements`, `graph check-nodes`, `graph check-validation`, `graph list-node-status`, `rules check`, `rules check-brain`, `rules check-wire`, `rules list-rules`, `rules repair` |
| Share and look after | `graph declare-shared`, `graph defer-sharing`, `graph wire-to-shared`, `graph adopt`, `import nostr`, `export nostr`, `export file`, `import file`, `lifecycle status`, `lifecycle backup`, `lifecycle list-backups`, `lifecycle download-backup`, `lifecycle upload-backup`, `lifecycle restore`, `lifecycle migrate`, `lifecycle seed-firmware`, `lifecycle firmware-edits`, `lifecycle seed-warp`, `lifecycle setup-status`, `lifecycle install-setup`, `lifecycle export-warp`, `lifecycle load-weft`, `lifecycle list-wefts`, `lifecycle export-weft`, `lifecycle export-local`, `lifecycle export-tapestry`, `lifecycle auto-adopt`, `lifecycle auto-adopt-results` |

### `brain`'s verbs and the operations they call

A table here will map each verb of `brain`, the harness's memory command, to the operations it calls. It waits on how those verbs are divided.

## Find

- You have a name, a slug, an address or a key: `graph resolve`. It answers every node the reference names, each with its name, address, author and kind, but not its concepts. A name can name more than one node: `graph lookup-name` gives every node of that name with its concepts in one call, so you can pick one.
- You have some words, not a name: `graph search`. It finds concepts and elements whose names and fields hold the words, best first; pass `--view=lean` for smaller hits without query echo. `graph search-explorer` adds word-start prefix matching, Name -> Description -> Field ranking, all matched `places`, and D53 non-concept exclusions for the Explorer.
- You want the concepts there are: `graph list-concepts`, every concept header with its names, its description and its tapestryKey; with `takes`, whether `graph add-to-concept` would take an element into each. Look here before you make a concept, to see whether one like it is already there.
- You want every node there is, of any kind: `graph list-nodes`, a page at a time, each with its kind, its labels, its concepts and, for a node with no name of its own, the name the Explorer works out for it. Narrow it by label and by name, or leave the words out with `--words=false`. `graph list-labels` counts the nodes that carry each label.
- You want every word there is, any concept's element: `graph list-words`, each word's tapestryKey, a page at a time by cursor.
- You want the tapestries: `graph list-tapestries`. For counts across every kind of graph and name-ordered tapestries, use `graph list-graphs`.
- You want what changed, who changed it or since when: `graph history`.

## Read

- A concept, whole: `graph describe-concept` gives its schema, its properties, its sets, its elements and its `superset`, the key that sets and links hang from. Read it before you make elements of a concept, so you know which fields its schema asks for.
- One node, whole: `graph describe-node` gives its fields, its tags, its relationships and its concepts, each with whether it fits; pass `--view=lean` for smaller answers with its JSON fields, relationship counts, concepts, warning codes and whether it is the instance's own, but not whether it fits.
- A word's Atoms: `graph describe-atoms` gives, for each concept of the word, each property with its Atom and value, or why it has none. For a word with none it gives the Atoms it would get, so read it before `graph create-atoms`.
- One tapestry, whole: `graph describe-tapestry` reads a tapestry's header, directly listed member `concepts`, held `nodes` with `inBy` provenance (`tapestry-list`, `concept-graph`, `class-thread`), `missing` listed entries, `labels`, and scoped `picture`.
- The whole graph's concept-level picture: `graph picture` gives every concept header paired with its superset, its own-concept enumerated properties, the solid class-thread relationships between pairs, and cross-concept joins through properties, schemas or nested sets, in one unpaged read.
- How the concepts hang together: `graph concept-integration` gives the concept headers in view, the whole graph's or one `tapestry`'s own, and the lines between them, worked out when read and never stored: SUBSUMES (by subset), HAS_INSTANCE (by element), both nearest-only, and PROVIDES_VALUES_FOR (by values). Inside a tapestry only its own concepts count as between. Each line carries its `routes`, the relationships that make it: at most 25, and fewer or none once the read's budget for that line is spent, with the rest counted in `routesLeftOut`, which may be a lower bound where class threads loop and is at least 1 when no route is listed.
- The members of a concept or a set: `graph list-elements`. Give it a set to list only that set's elements. With `--sets`, each element's sets come with `removeRefused` and `moveRefused`, what `graph remove-from-concept` and `graph move-element` always refuse for that set, and a concept's listing with `addRefused`, what `graph add-to-concept` refuses every add with: read them before trying a change.
- The nodes of one name: `graph lookup-name` gives every node whose name it is, case aside, with each one's concepts; give `concept` to learn whether each is in that concept and which element `graph create-element` would answer `already-exists` with (`repeat`).
- A concept's parts, one kind at a time: `graph list-sets`, `graph list-properties` and `graph list-core-nodes`. `graph list-set-links` says, for each of the concept's sets, what `graph delete-set` refuses it with and which of its links `graph unlink-set` refuses to take out as firmware's or a peer's.
- Before `graph move-element`: `graph list-element-moves` says, for each set of each concept that holds the node directly, whether the move takes it out, and every set it can go into.
- Relationships: `graph list-relationships` for one node's, in and out. `graph describe-relationship` for one typed relationship's ends, own values, concept roles, and `from` placement, and `graph find-relationship-record` to locate the word recording it. `graph list-node-relationships` for the Explorer's direction-paged word view excluding `HAS_TAG` and `AUTHORS`, with neighbor classification and tag/author counts. `graph list-concept-relationships` for the ones a concept's graphs list. `graph walk` follows chosen types out from a node, step by step. `graph list-relationship-types` lists the types `graph add-relationship` and `graph remove-relationship` take, each with the element that declares it, and the reserved types they refuse.
- A node's concepts and what checks it: `graph list-validation-nodes` gives its concepts, most specific first, each JSON Schema node of theirs, and `place`, where the node sits: its role (concept header, a core node's wiring type, superset, set, property or element) and that concept. `graph list-node-concepts` gives each concept's key and the sets that hold the node, the node's word types, and `takesMemberships`, whether `graph add-to-concept` and `graph remove-from-concept` take the node. `graph list-node-fields` gives the sections of its Tapestry JSON named word, conceptHeader or one of its concepts' keys, the fields each JSON Schema node of its concepts names in its concept's section, and enumerated field sources. `graph list-node-links` resolves every `tapestry:` link inside those sections. `graph describe-non-word` inspects tag nodes, change entries, person nodes, and placeholders, `graph describe-part` inspects concept part details (sets, properties, schemas, graph nodes), `graph describe-properties` shows one node as stored (labels, author on record, tag nodes, raw properties, element id), `graph describe-section` says whether `graph update-node` can change a node's section for one concept, and its name, and gives that section as the graph holds it, `graph describe-stored-json` inspects one node's `json` tag node(s), `tapestryValue`, and Tapestry LMDB entry independently, and `graph lookup-nodes` gives the names and kinds of up to 100 keys in one call.

## Make

When you build from a source, such as a long file:

- Before the first write, find what is already there by the names the source uses. One `graph search` takes several names in `q`, up to 300 characters, and answers the nodes that hold any of their words. A common name can match much of the graph, so give `concept` to keep the search to one concept's elements; no input narrows it by field, but each match names the `field` it matched in. `graph lookup-name` settles one name. Then run `graph walk` from the keys you found, up to 100 a call, to see what is connected to them. Don't read the whole graph to learn what it holds: that takes longer after every build.
- Have one writer at a time, and never run two writing commands at once: an instance can have little spare memory, and writes that overlap can stop its database.
- Put about 15 entries in each `graph batch`. A writing call costs seconds however many entries are in it, and more as the graph grows, so make fewer, fuller calls. About 15 is the size that has been tried; a larger batch may run a small instance out of memory.
- Write a fact and its source in one call. When the source is a field of the fact's own concept, give it in `graph create-element`'s `fields`. When it is a field of another concept the fact is also in, put two steps in one batch: a `create-element` step with a label in `as`, then an `update-node` step with `{ "ref": "<label>" }` as its `node`, that other concept as its `concept`, and the source in its `fields`. Such an entry is two steps and still counts as one of the 15.
- Look up every name before you use it, a name you have changed to avoid a clash included: `graph lookup-name` with `concept` answers, as `repeat`, the element that already has it there. A batch doesn't stop at a name that is taken. The `create-element` step answers `already-exists`, its label names the earlier element, and an `update-node` step after it changes that element.
- When a write answers `already-exists`, stop and read that element before you write to that name again. If a write has already changed it, `graph history` with its key as `node` lists each field changed, with the old value as `was` and the new one as `now`, so you can put it back.
- A write that times out, or answers `outcome-unknown`, may have been saved, or may still be running. Read back before you send it again: `graph history` lists the newest changes first, and `graph lookup-name` finds an entry by its name. A batch is saved whole or not at all, so one new entry of it is enough to look for.

For each thing you make:

- A concept: `graph create-concept`. Read "Before you make a concept", below, first. Its answer gives the concept's header and its other core nodes, the superset among them: keep both keys. The concept comes with a property for each field of its JSON schema, `name`, `slug` and `description` (`properties` in the answer), so add only the fields it lacks.
- An element that should have elements of its own: `graph promote-to-concept` makes one of this instance's own elements a concept in place, so it keeps its key and its place in every concept it is in. Run it with `dryRun` first: no operation turns a concept back into an element. Don't make a second node of the same name with `graph create-concept`.
- An element: `graph create-element`, with the concept's header as `concept`. Give `set` as well to put it straight into one of the concept's sets. Its `fields` must fit the concept's schema, which `graph describe-concept` gives.
  Before you call `graph create-element`, look the name up with `graph lookup-name --name <name> --concept <the concept's header>`: it lists every node of that name, case aside, with its concepts, and its `repeat` is the element `create-element` would answer `already-exists` with. `graph resolve` finds a name too, with plurals, slugs and d-tags. `graph create-element`'s own check covers only the concept you name: when this instance's own element of that concept already has the name, it makes nothing and answers `already-exists`. A node of that name outside that concept's class thread, or another author's, doesn't stop it, and it makes a second, separate node. When the look-up answers a node that is the same thing, make no second one: put that node into the concept or set with `graph add-to-concept`, and read "A node in more than one concept", below. When it answers a node that only shares the name, such as a city and a person both named Paris, make the element, and tell your person there are now two nodes of that name. The create-element steps of `graph batch` check names the same way, so look each name up before you write the steps.
- The Atoms of a word that can be reduced: `graph create-atoms`, after `graph check-reduction-readiness` says it can. The word stays as it is. Its Atoms can't be taken out again yet, and a node with Atoms can't be deleted, so run it with `dryRun` first. Nothing else makes an Atom, or a relationship or a set for one.
- A set inside a concept: `graph create-set`, with the concept's superset, or another of its sets, as `parent`.
- A narrower concept under a broader one: `graph link-set`, with the narrower concept as `set` and the broader one as `parent`, each by its header's key or its superset's. Then follow "A node in more than one concept", below.
- A node into one more concept or set: `graph add-to-concept`.
- A property, or a property whose values are another concept's elements: `graph add-property`, then `graph enumerate`, whose `format` takes a readable field of that concept, such as `rabbitBreed.slug`, in place of tapestryKeys. `graph mark-field` copies a field's value onto each element's own node.
  One set lists a concept's properties: its Properties Set, a set under property's superset whose elements are the primary property and every property under it. The property writes keep it so, so read it with `graph list-elements` and leave it to them: `graph create-set`, `graph link-set`, `graph unlink-set` and `graph move-element` refuse it (`properties-set`).
- A relationship: `graph add-relationship`, with the two nodes' keys and a `type` the graph declares. Declare a type of your own before its first relationship: an element of firmware's relationship type concept, made with `graph create-element`, whose fields hold `alias` with the type's name, such as `{"alias": "HAS_BREED", "description": "a pet to its breed"}`. The name takes letters, digits and underscores and starts with a letter. `graph add-relationship` reads the type from `alias` alone, never from the element's name or slug. Find the relationship type concept's header with `graph resolve`. `graph list-relationship-types` lists the types already declared, each with the element that declares it, and the reserved ones the two operations refuse; read it before you declare one that may already be there.
- Many elements and relationships at once: `graph batch` runs a list of create-element, add-relationship, remove-relationship, update-node and update-concept steps in one transaction, all or nothing. To rename an element whose readable value others hold (`value-in-use`), give the rename, then an update-node step for each that holds it. To move one end of a relationship, give a remove-relationship step and an add-relationship step: both land, or neither does.
- Several concepts at once, each put under a broader one: `graph batch` takes create-concept and link-set steps too. Look each name up first, as "Before you make a concept" says, or send the steps with `dryRun` first and read each step's `outcome` and `similar`: nothing is written. A batch doesn't stop at a close name, nor at one that is taken unless the create-concept step's inputs have `ifExists` as `refuse`, which refuses the whole batch `concept-exists`. Leave `ifExists` out when you send again a batch that may have landed. Give each create-concept step a label in `as`. A link-set step after it takes `{ "ref": "<label>" }` as its `set` or `parent`, a create-element step takes it as its `concept`, and a broader concept already there goes in by its header's key. Then read each step's `similar`. The answer to a create-concept step is a short one; `graph describe-concept` gives the rest. Each concept is eleven nodes, so put about 25 in one batch, and fewer on a small instance.
- A concept that may never have elements with fields of their own: give `graph create-concept`, or its step in a batch, `light` true. It makes the header, the superset and the JSON schema node alone, and everything but a property works on it as on any concept. The first `graph add-property` or `graph set-schema` on it makes the rest, so nothing is lost by starting light. A `no-free-address` refusal there means another node holds an address the rest would take: its `node` says which, and its words say what to do.

## Before you make a concept

Firmware is the set of concepts every instance is installed with, such as `set`, `list` and `image`. A person's word may be close to one of them. You may make elements and sets under a firmware concept. Its schema, its properties and its names are closed while firmware safety is on, as it is unless the instance's owner turns it off: a write to them is refused `firmware-concept`.

First run `graph lookup-name --name <word> --of concepts`: it lists the concepts whose singular or plural is the word, and its `repeat` is the concept `graph create-concept` would answer `already-exists` with.

Call `graph create-concept` with the person's word, in the singular, and read its answer before you write anything else:

- `outcome` is `already-exists` and `concept.firmware` is true. The name is firmware's own, and nothing was made.
- `similar` has an entry whose `firmware` is true. A firmware concept is close to the name, and `match` says how: `shares-word` means the two share a word, as `pet dog` and `dog` do.

In either case, read the firmware concept with `graph describe-concept`: its description, its `schema` and its `properties`. Then decide which of four cases holds.

| What the person means | What you do |
|---|---|
| The same concept, and its schema takes what they want to say | Use firmware's, and make no second concept. Put their things under it with `graph create-element` and `graph create-set`. A refusal `made-elsewhere` says what makes that kind of node |
| The same concept, and its schema lacks a field they need | Make their own concept under a narrower name, and put its superset under firmware's superset with `graph link-set`. Tell them the name is narrower because firmware's schema is closed |
| A kind of it | The same move: their own concept under a narrower name, its superset under firmware's |
| Another concept that shares the word | Make their own concept under a name that differs, and link nothing |

If the first case holds and you have already made a concept for them, take it back with `graph delete-concept`, with `dryRun` first. After a link, every instance belongs to both concepts: the section "A node in more than one concept" says what that asks of you.

When the description doesn't settle whether the person means the same concept, ask them. Whichever case holds, tell the person the name you chose and why.

On firmware 1.0.0, `dog` and `dog-breed` are examples that ship with the firmware. Never make an element or a set under either, and never link to either. Treat them as the fourth case: a person's dogs go under a concept of their own, such as `pet dog`. `tapestry lifecycle status` gives the version of the firmware installed.

## A node in more than one concept

A node is an instance of every concept whose class thread reaches it. Its JSON keeps one section for each of those concepts, under the concept's key, and each section must fit its own concept's schema.

To put one concept under a broader one, link its superset under the broader concept's superset; `graph describe-concept` gives each as `superset`. `graph link-set` puts a set, or a concept's superset, under another parent, and checks no schema. A link may close a loop, putting a set under itself or under one of its own subsets, and each set on the loop then holds the others' elements. The answer's `loop` names the chain of sets, and `graph unlink-set` with the same set and parent takes the link out again. Its answer's `concepts` names each concept the link brought the elements into, and `note` says so in words. When it names any:

1. For each concept named, run `graph list-misfits` with it as `concept`. It lists the elements that don't fit, each with what is wrong. A concept whose schema is missing or can't be used is refused `no-schema`, and the refusal says why.
2. For a misfit that lacks the concept's section, give it that section with `graph add-to-concept`: the element as `node`, the concept as `concept`, and the section's values as `fields`. It adds no second link; a concept made by `graph create-concept` asks only for a name and a slug, which it fills from the node's name. For a misfit that already has the concept's section, fill in or fix its fields with `graph update-node`, with the same `node`, `concept` and `fields`. Either way, the section must fit the concept's schema, which `graph describe-concept` gives. To tell which applies: `graph add-to-concept` answers `already-element` when the section is already there, and has then changed nothing.
3. Run `graph list-misfits` again, and follow `cursor` to the last page, or put `--all-pages` before it to have every page in one answer. You are done when `misfits` is 0.

So with `pet dog` and `pet cat` both under `pet`, each dog and each cat needs a `pet` section beside its own: given with `graph add-to-concept` when it has none, or filled in with `graph update-node` when a `pet` section is already there.

`graph create-concept` also puts the new concept's superset under word's superset, so each of its elements is an instance of word, as the firmware's rule R10 asks. Leave word's link in place. A concept's superset may go under another concept's and keep word's link to it, and `graph unlink-set` refuses to take that link out (`word-link`). When `graph unlink-set` takes such a superset (one of the instance's own concepts whose intension is a JSON schema) from under a parent and leaves no link to it from word's superset, it links it under word's again, and its `wordLink` says `restored`; when the superset is above word's superset, that link would close a loop, so none is made and its `note` says so. Concepts made before this, or moved by older routes, may sit outside word's superset: `tapestry lifecycle status` then lists the migration word-over-concepts as not applied, and lifecycle migrate with that migration puts them back under word's, once installed-firmware-list is applied.

The link goes on working. An element made later with `graph create-element` under the narrower concept also gets a section for each concept above, with its name and slug alone. The answer's `concepts` says which of those it doesn't fit: each whose `fits` is false. For each of those, put the missing fields in with `graph update-node`, with the element as `node`, that concept as `concept` and the values as `fields`.

To check one node, `graph describe-node` lists its `concepts`, each with `fits`: true, false, or null when it can't be judged. To check the whole graph, run `graph list-misfits` with no `concept`. It names each node once, with each concept it fails, and lists firmware's own nodes apart, under `firmware`. An entry marked `no-json` has no JSON to judge and is no misfit. Follow `cursor` as above.

## Change

- An element's name, description or fields: `graph update-node`. A node in more than one concept needs `concept`, to say whose section the fields go in.
- A concept's names, slug or description: `graph update-concept`. A concept's core nodes, its superset and its graphs among them, are made and changed only through the concept: `graph update-node` and `graph add-to-concept` refuse them (`made-elsewhere`), and the refusal names the operation that does.
- A property: `graph update-property`. A property that takes its values from a concept keeps a type that can hold a reference: a change `graph enumerate` would refuse is refused `enumerated-field`, and `graph unenumerate` takes the link out first. `graph set-schema` makes a concept's properties match a whole JSON Schema at once. When `graph describe-concept` reports `definitions-behind`, `graph align-properties` brings the concept's property nodes in line and changes nothing else.
- An element from one set of its concept to another: `graph move-element`.
- A concept's elements, brought in line with its marked fields: `graph map-fields`.

## Remove

Each delete takes `dryRun`. Run it first: its answer lists what the delete would take with it and anything in its way.

- An element: `graph delete-node`, with its relationships and tags. Its `dryRun` answers `would-delete` with each relationship that would go, its tags' included, and how many tags, or `blocked` with `reasons` when other nodes are elements through it.
- A set: `graph delete-set`, once nothing is in it.
- A concept: `graph delete-concept`, with its core nodes and properties, once nothing depends on it.
- A node out of one concept or set, the node kept: `graph remove-from-concept`. Its `dryRun` answers `would-remove` with each link that would go, the concepts the node would leave and those it would stay in, and changes nothing; every refusal is the same as without. Both answers name the sections that go, or would, by concept, with their field names (`sections`); the values stay in the change entry.
- A set out from under one of its parents: `graph unlink-set`.
- A relationship: `graph remove-relationship`.
- A property, or its link to another concept: `graph remove-property`, or `graph unenumerate` for the link alone. Its `dryRun` answers `would-remove` with the property and each under it that would go, and the elements that still hold a value there. `graph unmark-field` takes a mark back.

## Check

Run these before your first write and again after your last, and compare.

- Elements that don't fit their concepts' schemas: `graph list-misfits`, over one concept or, with no `concept`, over the whole graph. Follow `cursor` to the last page, or run it once with `--all-pages`. The counts on each page run on from the page before, and the last page holds the totals.
- The rulebook's rules: `rules check`, with `scope` set to `graph` for the whole graph, or to one node's key. Each violation comes with `fix`, what `rules repair` would do about it, or with `choice`, why nothing is planned. `rules list-rules` gives the rules.
- The firmware's rules over the whole graph: `rules check-brain`, with `scope` set to `graph`.
- The same rules, R1 to R11, as every write is judged by them: `rules check-wire`. It lists each broken end, and says whether a write that adds one is refused.
- One concept: `graph check-concept` says whether it is put together properly: a node in each of its eight roles, no core node, set or property node that is an element of no concept, and one JSON Schema with a property tree that matches it. It mends nothing, and the last sentence of this section holds for what it finds.
- Every concept's JSON Schemas: `graph check-json-schemas` says of each whether its property tree matches it, as `graph check-concept` does for one concept. Follow `cursor` to the last page.
- Every node: `graph list-node-status` gives, in one answer, the nodes no concept reaches, the tapestryKeys that are missing or shared, and the words that are reduced. `graph check-validation` says of up to 100 words at once whether each fits its concepts' JSON Schemas, as the Tapestry LMDB holds them. `graph check-reduction-states` says of up to 100 words at once whether each is reduced, can be, or can't be yet, and what is in the way.
- One node: `graph describe-node` says which of its concepts it fits. `graph check-node` checks it against each JSON Schema node of its concepts, with its Tapestry JSON whole and nothing set aside, so it can fail where `graph describe-node` says it fits. `graph check-reduction-readiness` says whether a word can be reduced, in `reducible`, and what stops it: its Tapestry JSON, its own data field by field, and each JSON Schema node of its concepts with the property tree joined to it, all read from Tapestry JSON rather than json tags. `graph check-elements` checks up to 100 nodes the same way at once, against one concept's JSON Schema nodes. `graph check-nodes` checks up to 100 nodes at once against every concept of each, a word at a time as `graph check-node` checks it.

To check your own entries, use searches and lists. Reading every record back costs a call a record.

- Doubles: `graph list-elements` gives a concept's elements, up to 200 a page, each with its name and key. Sort them by name and look at the names that repeat or nearly do. For one thing under two names, run `graph search` on its words with that `concept`. Open a pair with `graph describe-node` only when the names don't settle it.
- Entries with no source, when a link records it: run `graph walk` from the sources, up to 100 keys as `from`, with that link's type as `types`, to the last page. If its `complete` is false, walk from fewer sources at a time. Once it is true, an entry `graph list-elements` gives and the walk didn't reach has no such link. When a required field records it, `graph list-misfits` on the concept names each entry that lacks the field.

If a violation names only nodes you didn't write and the first check already showed it, report it and leave it. Some fixes are the owner's alone, `lifecycle migrate` among them: name the fix and stop. No operation of yours changes a concept's core node, so a misfit there goes in your report too.

## Share and look after the instance

- Offer a concept for other authors to affiliate with: `graph declare-shared`, then `export nostr`. `graph defer-sharing` marks a concept as kept to itself on purpose. `graph wire-to-shared` affiliates one of yours with another author's shared concept.
- Bring in other authors' work: `import nostr` records nostr events as nodes. `graph adopt` makes an item of a list the owner watches an element of the owner's concept.
- Publish: `export nostr`, with `dryRun` first.
- Move a tapestry between instances: `export file` downloads a tapestry and everything beneath it as one JSON file that names no instance; `import file`, the owner's alone, brings such a file into this instance under its own key, with `dryRun` first.
- The instance itself: `lifecycle status` before anything else. Backups: `lifecycle backup` and `lifecycle list-backups`. Automatic adopting: `lifecycle auto-adopt` and `lifecycle auto-adopt-results`; it adds nothing to a concept the owner protects, and the owner adopts such an item with `graph adopt`. `lifecycle download-backup`, `lifecycle upload-backup`, `lifecycle restore`, `lifecycle migrate` and `lifecycle seed-firmware` are the owner's alone, as is `lifecycle firmware-edits`, which lists what was changed in firmware's own nodes and memberships that the next firmware install would undo. An instance on firmware v2 is seeded once, empty, by its owner with `lifecycle seed-warp`, or step by step from hosted files with `lifecycle install-setup`, which `lifecycle setup-status` follows; `lifecycle export-warp` writes that firmware back as its files. `lifecycle list-wefts` lists the wefts loaded onto it; the owner loads another with `lifecycle load-weft` and writes one to a file with `lifecycle export-weft`, `lifecycle export-local`, or, for one tapestry made in the app, `lifecycle export-tapestry`. Only the warp's nodes are locked: a weft's can be edited and deleted.

## Never

- Never ask for, accept or use the owner's key, or any key but your own, and never share yours: not in a message, a log, a file others can read, or a command line.
- Never reach for raw Cypher, or for the instance's older routes outside `/api/tapestry/`. If no operation does what you need, say so.
- Never repeat a refused write without reading why it was refused. A refusal is the instance telling you something.
