# ADR 0006: The edge sends an assistant's requests to the connector

**Status:** Proposed. Merging this record does not accept it.
**Date:** 2027-01-01
**Story:** none yet. It gets one when it is built.
**Builds on:** ADR `brains-launcher/0005` (the connector beside each brain) and ADR `mcp-server/0003` (the connector's own
addresses).

## Context

The edge is one Caddy with one file, `deploy/edge/Caddyfile`. The file is the same for every brain, and it sends a brain's name to
that brain's web server. With a connector beside the brain, some addresses under that name have to go to the connector instead.

The brain and its connector then share one origin in the browser's eyes, so the edge has to keep each one's cookies and pages
apart. No concepts, event kinds or firmware are touched.

## Options considered

### Option A: The brain's own name and a path *(chosen)*

- For: no new certificate. A passkey belongs to one exact host name (ADR `security-auth-exposure/0016`), and the approval is given
  on that name.
- Against: brain and connector share an origin, so the edge needs the rules in Decision 3.

### Option B: A second name for each brain

- For: the browser keeps the two apart.
- Against: one more certificate for each brain, and a second name for a person to trust.

### Option C: One shared name for every brain

- For: one address to run.
- Against: it needs the shared connector that ADR `brains-launcher/0005` refuses.

## Decision

**Option A.**

1. **The address a person copies is `https://<name>.<domain>/for-assistants`.** The path is one setting of the connector. It leaves
   room for a one-time piece at the end, `/for-assistants/<piece>`, so an address copied now goes on working when that comes.

2. **What goes to the connector.** These, and nothing else:

   | Path | What it is |
   |---|---|
   | `/for-assistants` and everything under it | where the assistant reads |
   | `/oauth/authorize`, `/oauth/token`, `/oauth/revoke`, and the connector's own return address from the approval page | the assistant's sign-in |
   | `/.well-known/oauth-protected-resource`, alone or followed by the address's own path | where an assistant learns how to sign in |
   | `/.well-known/oauth-authorization-server` | the same |

   Any other path under `/oauth/` answers 404. `/oauth/register`, `/oauth/pair` and everything under it, and `/oauth/owner` and
   everything under it are among those, because a hosted brain registers no assistant by itself and pairs no browser. Every other
   path goes to the brain, `/.well-known/nostr.json` included.

3. **The route and its rules are one block.** No spelling of a path can get the route without the rules:
   - The brain's sign-in cookie is taken off every request, in both of its names, `connect.sid` and `__Host-connect.sid`.
   - Only the connector's own cookies may be set, and each has a `__Host-` name.
   - Every answer has a rule against being framed and a rule against scripts, whatever the connector sent.
   - Caddy sets the caller's address, and drops any address the caller sent.

4. **On a brain whose connector is off, every path in Decision 2 answers 404.** The file is the same for every brain and doesn't
   know who has a connector, so the edge answers 404 whenever it finds none to reach. From outside, a connector that has stopped
   and one that is off look alike.

5. **The edge answers the connector on its two web ports only.** Its admin port stays closed to every other container.

6. **Odd spellings are tested.** Each one either reaches the connector with all the rules, or reaches the brain as an ordinary
   request:
   - capitals in any part of the path;
   - doubled slashes;
   - `%2F` and other escapes, for a slash and for a letter;
   - `.` and `..` in the path, plain and escaped;
   - a slash at the end;
   - a longer word that begins the same, such as `/for-assistants-x`.

## Consequences

- One file serves every brain, so a fault in this block reaches all of them. It gets an independent check before it merges.
- Paths under `/for-assistants` and `/oauth/` no longer reach a hosted brain. The brain's app can't use them for pages of its own.
- Anyone can learn that a brain has its connector on. They learn nothing of the owner, the notes, or which assistants are let in.
- **Firmware reinstall required?** No.

## Implementation notes

- **`deploy/edge/Caddyfile`:** one block, in the site for the brains, before the line that sends everything else to the brain. The
  edge's compose file doesn't change.
- **`clients/mcp/src/http.js` and `src/oauth/metadata.js`:** the path becomes a setting. In the hosted way of ADR `mcp-server/0003`
  Amendment 3, the sign-in's description leaves out the registering address.
- **The outside check on a running brain** covers each path signed out, with a cookie planted, with a false caller address, in each
  odd spelling, and with the connector on and off. All the brain's own pages still answer.

## Out of scope

- The one-time piece at the end of the address. ADR `security-auth-exposure/0020` says when it is needed.
- Limits on how much one caller may ask. The connector keeps those (ADR `mcp-server/0003` Amendment 3).
