# Test Plan: Story 31: A brain is private by default

**Story:** `engineering-team/stories/security-auth-exposure/31-a-brain-is-private-by-default.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | each source in turn decides, and the first that answers wins | `test/read-access-policy.test.js` | unit |
| AC-1 | nothing set is private | `test/read-access-policy.test.js` | unit |
| AC-1 | only the exact word public opens; an empty value is not set; an unreadable file is private | `test/read-access-policy.test.js` | unit |
| AC-1 | when the conf names the setting on two lines, the last one wins | `test/read-access-policy.test.js` | unit |
| AC-1 | a conf value opens only when it is exactly public once its quotes are off | `test/read-access-policy.test.js` | unit |
| AC-1 | a change holds from the next request | `test/read-access-policy.test.js` | unit |
| AC-2 | the owner saves each value, and it wins over the environment after a restart | `test/read-access-policy.test.js` | integration |
| AC-2 | an admin, a stranger and the general settings routes can't change it | `test/read-access-policy.test.js` | integration |
| AC-2 | a direct-local caller reads the mode and its source | `test/read-access-policy.test.js` | integration |
| AC-2 | a brain its owner closed stays closed when the settings file is lost or replaced | `test/read-access-policy.test.js` | integration |
| AC-2 | a settings file that says public does not open a brain its owner closed | `test/read-access-policy.test.js` | integration |
| AC-2 | it stays closed when the environment says public | `test/read-access-policy.test.js` | integration |
| AC-2 | the owner opens it again and it is open | `test/read-access-policy.test.js` | integration |
| AC-2 | a save of private that can't write the record saves nothing | `test/read-access-policy.test.js` | integration |
| AC-2 | a save of public that can't change the record saves nothing | `test/read-access-policy.test.js` | integration |
| AC-2 | the status says whether the choice was saved, and the mode says what is in force | `test/read-access-policy.test.js` | integration |
| AC-2 | a save of public that can't write the settings leaves the brain closed | `test/read-access-policy.test.js` | integration |
| AC-2 | a private that was not saved is a failure, also on a brain that is already private | `test/read-access-policy.test.js` | integration |
| AC-2 | a save of private takes the place of a decision that waits | `test/read-access-policy.test.js` | integration |
| AC-2 | a failed save is logged once, and the owner's answer holds no file path | `test/read-access-policy.test.js` | integration |
| AC-3 | the owner, an admin and the direct-local caller pass; a stranger who signed in does not | `test/read-access-policy.test.js` | unit |
| AC-4 | the open list equals its fixture, and each entry has a reason | `test/read-access-sweep.test.js` | integration |
| AC-5 | an API request gets 401 and the code, with no redirect | `test/read-access-gate.test.js` | integration |
| AC-5 | a browser asking for a page is sent to the sign-in page; any other request gets 401 | `test/read-access-gate.test.js` | integration |
| AC-5 | a path that does not exist gets the closed answer | `test/read-access-gate.test.js` | integration |
| AC-5 | an address longer than 2,000 characters once encoded is sent to the sign-in page without it | `test/read-access-gate.test.js` | integration |
| AC-6 | the check route answers 204 or 401 for each kind of caller, in both modes, with no reason given | `test/read-access-gate.test.js` | integration |
| AC-6 | the check route judges the session as every other route does | `test/read-access-gate.test.js` | integration |
| AC-7 | after signing in, the visitor reaches the page asked for | `test/sign-in-return.test.js` | unit |
| AC-7 | an address on another site, or one that is not a path, leads to the first page | `test/sign-in-return.test.js` | unit |
| AC-7 | a signed-in stranger reads that this account can't open the brain, and can use another | `test/sign-in-return.test.js` | unit |
| AC-8 | the notice shows to the owner alone, while the mark stands | `test/read-access-notice.test.js` | unit |
| AC-9 | with the mark set and the mode private, from any source, no notice shows | `test/read-access-notice.test.js` | unit |
| AC-8 | saving either value ends it; a failed save says that the brain is still open | `test/read-access-notice.test.js` | unit |
| AC-10 | first start: data and nothing set is public and marked; no data is private; a value set is recorded private | `test/read-access-policy.test.js` | integration |
| AC-11 | a later start changes nothing, also after data has been added | `test/read-access-policy.test.js` | integration |
| AC-11 | a private brain that loses its setting stays private | `test/read-access-policy.test.js` | integration |
| AC-11 | an install closed by its environment stays closed when that value is dropped later | `test/read-access-policy.test.js` | integration |
| AC-11 | a record that could not be closed is closed for this process, and written later | `test/read-access-policy.test.js` | integration |
| AC-11 | a start closes the record for any configured value that isn't exactly public | `test/read-access-policy.test.js` | integration |
| AC-1 | a record that can't be read closes the brain whatever the environment says | `test/read-access-policy.test.js` | integration |
| AC-1 | and the owner's saved public still opens it | `test/read-access-policy.test.js` | integration |
| AC-12 | a first start that can't tell writes nothing and logs one line; the brain is private, and a later start that can tell records it | `test/read-access-policy.test.js` | integration |
| AC-12 | a decision that could not be written still decides, and is written once the folder allows it | `test/read-access-policy.test.js` | integration |
| AC-12 | a decision that waits gives way to a record that has come to be | `test/read-access-policy.test.js` | integration |
| AC-13 | the health check answers its own answer to a stranger | `test/read-access-gate.test.js` | integration |
| AC-13 | S6 docker-compose passes BRAINSTORM_READ_ACCESS through to the container, and sets no value of its own | `test/site-trust-signals.test.js` | unit |
| AC-13 | the firmware install's own requests and a scheduled job pass | `test/read-access-gate.test.js` | integration |
| AC-13 | the command-line client signs in again after a closed answer | `test/read-access-gate.test.js` | integration |
| AC-13 | pulling a class thread asks the app on its own port, and a base that is set still wins | `test/read-access-gate.test.js` | unit |
| AC-13 | the MCP server's first read works with the owner's key | `test/mcp-server.test.js` | integration |
| AC-14 | a fixed set of public answers is unchanged | `test/read-access-gate.test.js` | integration |
| AC-15 | every door the app has, asked as each of five callers, in both modes | `test/read-access-sweep.test.js` | integration |
| AC-15 | a made-up route, folder and mount are found, and fail the sweep by name | `test/read-access-sweep.test.js` | integration |
| AC-15 | a door added under an open entry fails the sweep by name | `test/read-access-sweep.test.js` | integration |
| AC-15 | a second door with the name of an open one fails the sweep | `test/read-access-sweep.test.js` | integration |
| AC-13 | a request to open a WebSocket is judged like any other | `test/read-access-gate.test.js` | integration |

## Edge cases

- A path on the list of data files that exists and can't be looked at, with a value set and with none.
- Paths that differ in case, a trailing slash or percent-encoding.
- A HEAD request, and a page request with no `Accept` header.
- The sweep fails if it finds fewer doors than the app has, so an empty walk can't pass.
- The direct-local caller with local trust turned off is a stranger.

## Test infrastructure

- The app from story 29, with a settings file and a first-start record that the test supplies.
- The suites hold more tests than this table: cases of the same criteria, and guards. Each suite's file lists them.
- `test/fixtures/read-access/always-open.json`: the open list, as approved.

## How to run

```
node test/read-access-policy.test.js
node test/read-access-gate.test.js
node test/read-access-sweep.test.js
node test/sign-in-return.test.js
node test/read-access-notice.test.js
npm test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
