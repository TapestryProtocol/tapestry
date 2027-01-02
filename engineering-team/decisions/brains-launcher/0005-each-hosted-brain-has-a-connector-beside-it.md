# ADR 0005: Each hosted brain has a connector beside it

**Status:** Proposed. Merging this record does not accept it.
**Date:** 2027-01-01
**Story:** none yet. Each part gets its story when it is built.
**Builds on:** ADR `brains-launcher/0001` (one stack for each brain), ADR `brains-launcher/0003` (the registry holds a brain's
choices), ADR `mcp-server/0003` (the connector over the web) and ADR `mcp-server/0004` (the reader).
**Goes with:** ADR `brains-launcher/0006` (the edge's part) and ADR `security-auth-exposure/0020` (who is let in, and for how
long).

## Context

The connector is `clients/mcp`: a program that lets an assistant such as Claude read a brain over the web. Today a person runs
it on a machine of their own. The owner of a hosted brain has no such machine, so the host has to run it for them.

What the code gives this record to work with:

- The launcher starts a brain with one compose command for its whole file. When that command fails, the brain is marked failed
  and a roll stops there (`deploy/launcher/lib/brains.js`).
- The app trusts a request from inside its own container as the machine's own operator (ADR `security-auth-exposure/0001`).
- The connector speaks only to an `https` address, except on loopback (`clients/cli/src/instance.js`).
- `clients/` is left out of the brain's image, so a change to the connector doesn't rebuild it.

The first hosted version only reads. No concepts, event kinds or firmware are touched.

## Options considered

### Option A: Inside the brain's container

- For: no new container.
- Against: its calls would count as the operator's own. It would share memory with the database, and every change to the
  connector would restart the brain.

### Option B: A container in the brain's own compose file

- For: one file for each brain.
- Against: it would stand on the network of the brain's database, Redis and relay. An image that couldn't be fetched would fail
  the brain's own start, and the roll with it.

### Option C: A stack of its own for each brain *(chosen)*

- For: memory, disk, key and network of its own, and it can fail alone.
- Against: one more container and one more network for each brain.

### Option D: One shared connector at the edge

- For: the least memory.
- Against: one program would hold the keys to every brain.

## Decision

**Option C.**

1. **The stack.** It is called `connector-<name>` and has a template of its own. Its container runs an image of its own, as an
   ordinary user, with a read-only disk apart from one small volume. Its memory limit is at most 256 MB. Everything a brain runs
   is called `brain-<name>`, so the two can't clash, whatever a brain is called.

2. **The network.** The connector's network holds the connector and the edge's Caddy, and nothing else. It is marked internal,
   so nothing on it has a way out to the internet. The connector shares no network with the database, Redis or relay of any
   brain.
   - On that network Caddy answers to the brain's public name. The connector asks for the brain's ordinary `https` address, and
     the certificate is the real one. To the brain it is a caller from outside.
   - Through Caddy the connector can ask what anyone on the internet can ask, and nothing more without its key.
   - From the connector, nothing answers but Caddy on its two web ports. The server's own ports don't. If Docker's setting for
     an internal network can't keep them closed, a firewall rule on the server does. A maintainer puts that rule in. No
     connector is switched on before the test of this passes.

3. **After the brain, and apart from it.** The launcher starts a connector once its brain is ready. A connector that can't be
   fetched, started or reached is reported. It never marks the brain failed and never stops a roll.

4. **Off unless the brain's record says on.** "Connector" joins the choices that the registry keeps for each brain, and off is
   the default. Off also means off inside the brain: with no connector key set, the brain has no connector's reader, no addresses
   for an approval and no new part on its Connect page. A test compares a brain with the connector off to one from before.

5. **One command acts on one brain.** It switches the connector on or off, or changes its key, and restarts that brain alone, on
   the image the server already holds. It is the same piece that will roll one named brain, with one set of refusals. It
   refuses:
   - a name the registry doesn't have;
   - a brain that isn't running, or is busy;
   - a server that holds a newer image than the brain runs, because the restart would then move the brain to a new build.

6. **The key.** The launcher makes a Nostr key for the connector as it is switched on. It is never the owner's key and never an
   admin's.
   - The secret half is in a file that only root on the server and that one connector can read. It is in no log and not in the
     registry.
   - The public half goes to the brain as a setting, which holds exactly one key.
   - Changing the key ends every approval the brain has given. That is the one plain way to end all of a brain's assistant
     access at once.

7. **Destroy and Restore.** Destroy always stops the brain, whatever happens to the key. It deletes the key and says whether that
   worked. While the old key is still there, Restore refuses and says so. After Restore the connector gets a new key, so no
   approval from before counts. Deleting a brain's data deletes its connector, volume and key too.

8. **Putting a copy back by hand.** Whenever any of a brain's volumes is put back from a copy, three things come before the brain
   starts:
   - its connector key is changed;
   - the owner's earlier sessions are ended;
   - `passkeys/` is deleted, when the data folder is part of what was put back. ADR `security-auth-exposure/0016` Decision 10 and
     `docs/CONFIGURATION.md` already say so. The owner then adds a first passkey again.

   The runbook gets this as one step. It holds for one volume and for a whole server alike.

9. **What a roll does.** All connectors follow one published build, as the brains do. A night that brings only a new connector
   restarts no brain and keeps every approval.

   | Event | The brain | Approvals |
   |---|---|---|
   | Connector switched on | restarts | none yet |
   | Connector switched off, or its key changed | restarts | all end |
   | A roll with a new brain image | restarts | kept |
   | A roll with only a new connector | keeps running | kept |
   | Destroy, then Restore | its data is kept for the grace period | all end |

10. **Memory.** `deploy/RUNBOOK.md` gives a rule for `maxBrainsTotal`: the box's memory, less about 1 GB for the edge and the
    system, divided by what one brain may use. That share now includes the connector's limit, for each brain that has one. The
    sum is worked out again before the first connector is switched on, and whenever a limit changes.

11. **The order.** A test brain comes first. After a security review come the others, one at a time.

## Consequences

- A hosted owner needs no machine of their own to connect an assistant.
- A fault in one connector touches one brain's readable notes. It doesn't reach another brain, or this one's database.
- A connector that is broken while an approval stands can read everything the reader may (ADR `mcp-server/0004`).
- Whoever has root on the server can read the connector's key, as they can read the brain itself (ADR `brains-launcher/0001`).
- Two versions of the connector can't run side by side on two brains.
- **Stopgaps:** the memory limit is a first guess, until it is measured on the test brain.
- **Firmware reinstall required?** No.

## Implementation notes

- **New `deploy/templates/connector.compose.yml`:** the container, its volume and its internal network.
- **`deploy/templates/brain.compose.yml`:** one line, for the public half of the key. The brain's network doesn't change.
- **`deploy/launcher/backends/compose.js`:** writes the second file, and joins Caddy to the second network with the brain's public
  name as its alias. `attachCaddy` does this for the first network, without an alias. Destroy and purge take it away again.
- **`deploy/launcher/lib/`:** the choice, the key, the command for one brain, and the steps in Destroy and Restore.
- **The key's file:** the container runs as an ordinary user, so the file belongs to that user's number, in a folder that only root
  can enter.
- **The image:** a build of its own from `clients/`, published like the others. A change under `clients/` doesn't rebuild the
  brain's image.
- **`deploy/launcher/test/isolation.sh`:** who is on each network. From the connector, its brain answers by the public name. The
  databases, Redis, the relays, the internet and the server's own ports don't.

## Out of scope

- Adding or changing notes through a hosted connector. The launcher refuses to switch it on. It needs a record of its own.
- A connector for brains that the launcher doesn't run.
