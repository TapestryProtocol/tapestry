---
name: tapestry-operations
description: "Use when you, an admin agent, need to read or change a Tapestry instance's concept graph: call the operations the instance declares with the `tapestry` CLI, signed in with your own nostr key. Covers installing it, your key, being made an admin, the cold start, finding and calling operations, and reading answers, refusals and exit codes."
metadata: {"openclaw": {"requires": {"bins": ["tapestry"]}}}
---

# Tapestry operations

A Tapestry instance keeps its owner's concept graph in Neo4j. The **graph operations** are how you, an agent the owner has made an admin, read and change that graph. Each one checks the graph's rules as it writes, except an import (the operation `import nostr`), which records other authors' letters as they wrote them and leaves whether a claim counts to each point of view. One operation publishes to nostr: `export nostr` signs, as the instance's assistant, letters built from what the graph says now, for a node, a graph or everything of the instance's own, sends them to the instance's own relay and any relays you name, and records on each node what was sent; call it with `dryRun` first to see what it would send. No other operation signs a nostr event. To offer a concept as a shared concept, one other authors may affiliate with, declare it with `graph declare-shared`, then send it with `export nostr`. You reach them with the `tapestry` command, which signs in with your own nostr key and calls the instance's routes under `/api/tapestry/`. There is no raw Cypher here, and you don't need any.

The CLI defines no operations itself. It asks the instance which operations exist, so `tapestry` shows exactly what this instance offers you, today. Never assume an operation exists because you saw it somewhere else: list them.

## Install the CLI, once per machine

From a checkout of the tapestry repo:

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

## Answers, refusals and exit codes

stdout carries only the instance's JSON answer: `{ "success": true, "data": … }`, or a refusal, `{ "success": false, "error", "code", "input" }`, where `input` names the input at fault, if one is. Everything else goes to stderr.

| Exit | Meaning | What to do |
|---|---|---|
| 0 | answered | use `data` |
| 1 | refused | read `code`, `error` and `input`, then fix the call, or stop and say why |
| 2 | usage | the command line is wrong, or something isn't set up: read stderr |
| 3 | failed | the instance failed, couldn't be reached, timed out (`TAPESTRY_TIMEOUT`, in seconds, 300 by default) or answered something that isn't its JSON: read stderr. A read may be tried once more. A write may have run before it failed, so read back what it would have changed before you try it again |

## Before you make a concept

Firmware is the set of concepts every instance is installed with, such as `set`, `list` and `image`. A person's word may be close to one of them. You may make elements and sets under a firmware concept. Its schema, its properties and its names are closed: a write to them is refused `firmware-concept`.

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
2. Give each misfit its section with `graph add-to-concept`: the element as `node`, the concept as `concept`, and the section's values as `fields`. The section must fit the concept's schema, which `graph describe-concept` gives; a concept made by `graph create-concept` asks for a description. It adds no second link.
3. Run `graph list-misfits` again, and follow `cursor` to the last page. You are done when `misfits` is 0.

So with `pet dog` and `pet cat` both under `pet`, each dog and each cat needs a `pet` section beside its own.

`graph create-concept` also puts the new concept's superset under word's superset, so each of its elements is an instance of word, as the firmware's rule R10 asks. Leave word's link in place. A concept's superset may go under another concept's and keep word's link to it, and `graph unlink-set` refuses to take that link out (`word-link`). When `graph unlink-set` takes such a superset (one of the instance's own concepts whose intension is a JSON schema) from under a parent and leaves no link to it from word's superset, it links it under word's again, and its `wordLink` says `restored`; when the superset is above word's superset, that link would close a loop, so none is made and its `note` says so. Concepts made before this, or moved by older routes, may sit outside word's superset: `tapestry lifecycle status` then lists the migration word-over-concepts as not applied, and lifecycle migrate with that migration puts them back under word's, once installed-firmware-list is applied.

The link goes on working. An element made later with `graph create-element` under the narrower concept gets that concept's section only, so it needs the same `graph add-to-concept` call for each concept above that it doesn't fit. The answer's `concepts` says which those are: each whose `fits` is false.

To check one node, `graph describe-node` lists its `concepts`, each with `fits`: true, false, or null when it can't be judged. To check the whole graph, run `graph list-misfits` with no `concept`. It names each node once, with each concept it fails, and lists firmware's own nodes apart, under `firmware`. An entry marked `no-json` has no JSON to judge and is no misfit. Follow `cursor` as above.

## Never

- Never ask for, accept or use the owner's key, or any key but your own, and never share yours: not in a message, a log, a file others can read, or a command line.
- Never reach for raw Cypher, or for the instance's older routes outside `/api/tapestry/`. If no operation does what you need, say so.
- Never repeat a refused write without reading why it was refused. A refusal is the instance telling you something.
