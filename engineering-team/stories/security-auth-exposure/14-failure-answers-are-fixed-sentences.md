# Story 14: A failure answer is a fixed sentence

**Status:** In progress (Review)
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** an audit of what the routes under `src/api/` answer when something fails, 2026-12-10

## Background

Story 13 made every failed `cypher-shell` call answer a fixed message, and left everything else out of scope. A
handler that fails for another reason still answers whatever the error says: a `strfry scan` error, a file error, a
library's message. This story is that audit and the rule that follows from it.

### The audit

**How it was done (2026-12-10, on `staging`).**
- A copy of story 8's route walker loaded the real `register(app)` and recorded every route with the file and line
  of each function in its stack: 461 routes.
- Each route was resolved with `resolveRouteAccess`: 212 public, 32 signed-in, 210 for the owner's side, 7
  owner-only.
- Readers then followed each handler into the code it calls. For every place where text from an error or a failed
  operation reaches an answer, they recorded what that text can hold.
- A search for response calls whose arguments name a caught error or a child's output gave the counts below. It
  reads one statement at a time, so the counts are a floor; the readers found about twenty more sites that pass the
  text through a variable or a returned object.

| Reached by | Sites | Files |
|---|---|---|
| a public route | about 170 | about 95 |
| a signed-in route, and no public one | about 25 | 15 |
| owner's-side routes only | about 150 | about 60 |
| no handler in the file (older copies, helpers) | 16 | 13 |

**What the text holds.** Two classes:

- **Class A: text from a child process, a stack trace, or a whole error object.**
  - Node's error for a failed `exec` reads `Command failed: <the whole command line>` followed by the child's stderr.
    The error object also carries `cmd`, `spawnargs`, `stdout` and `stderr`.
  - About 40 public sites and about 24 signed-in sites answer this. Many of the command lines are `strfry scan
    '<filter>'` with request input in the filter.
  - Some signed-in sites put the stderr of `strfry import` into a 200 answer.
  - One public handler answers a stack trace.
- **Class B: other text.** Neo4j driver messages (host and port, the configured address, server messages that quote
  the query), file paths, and library messages, some of which quote their input.

**Secrets.**
- No public or signed-in route answers a secret in error text unconditionally.
- Two narrow cases can put a stored value in an answer. Both are recorded privately: one is closed here, and the
  other is queued in stories 20 and 21.
- Separately, two reads answer host state by design. Story 18 decides their access; this story decides what
  they may answer (ADR 0008, Decision 7).

**Who can reach what.** Admins are on the owner's side, and they are a different party from the owner: ADR 0005
keeps two things owner-only. So "owner's side only" does not make raw text safe to answer.

**The inventory with route names, files and lines** is the Architecture's working material. It is committed only
together with the fixes it lists, or after they ship, as in story 8.

**Not found.** Under `NODE_ENV=production`, which the image sets, an error that reaches Express's own handler answers
a status line only.

### What this story is not about

It changes what failure answers hold, and what the two host-state reads answer. It changes no route's access (story
18 did that for the two reads), no query, and no successful answer except where named below. It touches no concept,
event kind, firmware or graph state.

## User-facing description

As the owner of a Brainstorm instance, I want every failed request to answer a sentence that names what failed, and
the details to go to the instance's log, so that nothing a program or a library printed reaches the person who sent
the request.

## The fix

ADR 0008 has the decisions; this is their outline.

- **The rule.** In an answer, nothing comes from an error or from a failed operation's output: no `message`, `stack`,
  `cmd`, `spawnargs`, `stdout` or `stderr`, no error object, no remote service's error body. It holds for every route
  and every status code, 200 included.
- **What a failure answer holds.** The handler's status code and body shape as today. The text is a sentence that is a
  constant in the handler's file, with an optional reason from a closed list (`timed out`, `exit 1`,
  `Neo4j unreachable`, and so on).
- **One helper, `src/lib/answer-failure.js`:**
  - `reasonOf(err)` picks the reason.
  - `logFailure(label, err)` writes a reduced log line: label, reason, the error's name and code, and stack frames
    without the message.
  - `answerFailure(res, err, { label, status, body })` does both and answers.
- **Code that handles a secret reports its own fixed error.** A helper that decodes a stored key catches the
  library's error and throws one that names the setting.
- **The test.** A static scan in the normal gate, held to a list of today's sites that may only shrink. Also a
  runtime walk of every public and signed-in route with every child process made to fail with marker text.

**This story converts Class A on public and signed-in routes:** 76 sites in 42 files (see Where the code differs),
the two key decoders, and the two host-state reads. Class B on public and signed-in routes, and the owner's side, are stories
20 and 21; the shrink-only list tracks them by file until they reach zero.

## Acceptance criteria

- [ ] **AC-1 One helper builds the log line and sends the answer.**
  - `src/lib/answer-failure.js` exports `reasonOf`, `logFailure` and `answerFailure`.
  - Each kind of error gets a reason from the closed list:
    - a child process: missing, non-zero exit with stderr, timeout, signal, output over the limit;
    - a `CypherShellError`;
    - a Neo4j driver error: unreachable, sign-in refused, other;
    - file missing; not permitted;
    - a network error;
    - anything else.
  - The line `logFailure` writes holds none of the error's `message`, `cmd`, `spawnargs`, `stdout` or `stderr`.
  - A label that is not a fixed lower-case string is refused.
- [ ] **AC-2 No public or signed-in answer holds child-process text.**
  - The run: every child process is made to fail, with marker text in its message, command, arguments, stdout,
    stderr and stack.
  - Every public and signed-in route answers without a marker, without `Command failed` and without a stack frame.
  - Every route this story changes is shown to have reached the failing child in that run.
- [ ] **AC-3 Each changed handler answers its fixed sentence.**
  - For each site in the story's list, the failure answer has the status code and body keys it has today.
  - Its text is the handler's constant, and any reason is from the closed list.
  - This holds for failures answered with status 200.
- [ ] **AC-4 No stack trace and no whole error object in any answer.**
  - The sign-in check answers a fixed sentence for a request body of any type.
  - No file under the scanned paths puts `.stack` or an error object into a response.
- [ ] **AC-5 A stored key that can't be decoded is never quoted.**
  - The setup: a marker key that fails its checksum, stored as the Assistant's key.
  - The profile publish answers a fixed sentence, and neither the answer nor any log line holds the marker.
  - The same holds for the four other Assistant publishes (identification tags, relay list, Duty Menu, self-Map), the
    owner-scores hand-over, and the key decoder the NIP-85 publish script uses.
  - The two other NIP-85 publish scripts decode a stored key through the same decoder.
- [ ] **AC-6 The two host-state reads answer only what Decision 7 allows, start no gatherer and start no shell.**
  - The setup: a process running whose arguments hold a marker, and a snapshot written by the old code that holds a
    marker.
  - Neither read answers the marker to the owner or an admin, and no log line holds it.
  - Each child process they start, the dashboard's with a snapshot present included, starts without a shell.
  - With the snapshot missing, the read answers its existing "not available" body and starts no child process.
- [ ] **AC-7 A converted site logs through the helper only.** In the AC-2 and AC-3 runs, nothing written to stdout or
      stderr holds a marker.
- [ ] **AC-8 Successful answers are unchanged.**
  - For each changed handler, with its dependencies answering sample output, the response equals the one the
    unchanged code gives.
  - Exceptions, named here:
    - the signed-in kind 10040 publish no longer answers script stdout;
    - the point-of-view sync answers output only to the owner's side.
- [ ] **AC-9 The pattern can't come back, and the rest can only shrink.**
  - The scan flags a response whose arguments name an error binding, `stderr`, or `stdout` outside `answerOutput`.
  - `test/fixtures/failure-answers/known.json` holds each file's count.
  - The scan fails when a count differs from its entry in either direction, or when a flagged file has no entry.
  - Shown two ways:
    - adding `error: err.message` to a clean handler fails, naming the file;
    - fixing a listed site without lowering its entry fails.
- [ ] **AC-10 Seen on a running instance.**
  - On a throwaway instance built from the changed code:
    - with strfry stopped, the changed public routes answer their sentences;
    - with a marker argument running, the two reads answer no marker.
  - Then the same on staging and on production after each deploy. The snapshot file on each host is checked to hold
    nothing Decision 7 forbids.
- [ ] **AC-11 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Out of scope

- **Class B on public and signed-in routes:** driver text, paths and library messages, about 130 sites. Story 20;
  it adds a failing driver, failing file reads and failing network calls to the runtime walk as it empties the list.
- **The owner's side:** about 150 sites, the 53 operation routes' shared failure answer, and the routes that answer a
  program's output on purpose (moved to `answerOutput`, stdout only). Story 21. One site is on a protected
  path (`src/firmware/install.js`) and stays on the list with that reason.
- **Moving `cypher-shell` callers to the Bolt driver.** That work follows this story and uses `answerFailure` for the
  failures it rewrites (ADR 0008, Decision 9).
- **Other reads that answer host state by design**, and **what an owner's-side action may run.** Both are queued for
  the owner's decision.
- **What scripts print to their own logs, and the shell scripts' credentials.** Queued by stories 10, 11 and 13.
- **Unhandled promise rejections.** The audit saw two requests that reject outside any handler. Queued.
- **Sites the scan can't see, handed to story 20.** Each answers error text through a variable, a returned object or a
  local send function, so `known.json` does not hold it:
  - `src/api/auth/signUpNewCustomer.js:112` answers error text.
  - `src/api/concept/sharedByMe.js:99` answers error text (as `relayError`, at `:162`).
  - `src/api/dlist-curation/index.js:302` answers error text.
  - `src/api/search/profiles/whitelistPrecompute.js:138` answers error text.
  - `src/api/taskExplorer/getTaskExplorerSingleTaskData.js:230-240` answers error text.
  - `src/api/strfry/negentropySync.js:249` answers error text.
  - `src/api/dlist-curation/update.js:198` answers the relay reader's error text for a place it could not read.
  - Two older copies that nothing requires: `src/api/search/profiles/index_works_but_slow.js:97` and
    `src/api/search/profiles/keyword/handler-works-but-slow.js:344`. This story leaves both as they are.
- **Two more local imports, handed to stories 20 and 21.** `src/api/normalize/helpers.js:54` and
  `src/api/normalize/index.js:119` each have their own `publishToStrfry`, whose error holds the child's message. The
  signed-in route that uses one answers through the helper, so its answer holds a reason; the error itself is the
  shape this story changed in the trusted-list copy.

## Where the code differs

- **More sites than the audit counted.** The runtime walk found 15 public and signed-in routes that answer
  child-process text and were not in the Architecture's list. Most do it when Node refuses a command or a program is
  missing. They are converted here, so the walk holds every public and signed-in route. The story converts 76 sites
  in 42 files. `known.json` goes from 363 sites in 170 files to 287 sites in 137 files.
- **Decision 6 is applied to failure answers.** Two routes answer a program's output when it succeeds: the router
  status's `process.detail` and the service logs' `logs`. These success answers are reads that answer host state by
  design, queued with the other host-state reads for the owner's decision. Their failure answers are converted. The
  walk leaves out `GET /api/debug` and `GET /api/status` for the same reason.
- **The relay statistics' parse message.** When the statistics script succeeds but prints something that is not JSON,
  the answer quotes the parser's message. That is Class B and goes to story 20.
- **A stream ends without the helper's sentence.** ADR 0008's note on streams says a handler that has sent headers
  ends the stream with its sentence as the last event. `answerFailure` on a response that has sent its headers ends
  it and sends nothing; a stream that needs a last event sends its own fixed one before it ends, as the profile
  search stream does. No error text reaches a stream either way. The note's wording is left for the decider.
- **The sign-in check drops its `stack` key** instead of keeping it with a fixed value. AC-3's key check allows this.
- **Decision 5 has a check.** The walk records each answer that goes through `answerOutput` and fails when the route
  is public or signed-in by `resolveRouteAccess`. No route calls `answerOutput` yet.
- **The sync's owner's-side answer keeps stderr.** strfry prints a sync's progress to stderr, so an owner's-side
  sync that succeeds still answers both streams, as it did. A signed-in point-of-view sync answers no output, and a
  sync that fails answers its reason to everyone. The site stays on `known.json` for story 21, which moves the
  owner's side to `answerOutput`.
- **A spawn that throws.** Node's `spawn` throws, instead of emitting `error`, when it refuses its arguments. In the
  profile searches that was an unhandled rejection whose message held the command line, written to the log.
  `src/lib/start-child.js` turns the throw into an `error` event. The other unhandled rejections stay queued.
- **AC-3's text check compares answers of one status.** Some routes already answer a missing program and a non-zero
  exit with different statuses (a search whose grep found nothing answers 200 with no matches). The code already tells
  those cases apart, and AC-3's status check holds each one to the status it had.
- **Story 13's allowance moved.** Its scan allowed two lines that name `cypher-shell` in the orphaned-processes query.
  Those names now live in `src/lib/process-label.js`, and the allowance moved with them.
- **Review round 1 found sites behind a read that succeeds.** The trusted-list refreshes and the list update answered
  a write's stderr when the read before it succeeded. The local strfry import and the list update's scan now reject
  with a fixed message and the exit code, and the refreshes answer `publish failed (<reason>)`. A walk run where the
  reads succeed and the writes fail now covers the publishing routes.
- **A relay's refusal answers its prefix word.** This applies Decision 1 to a relay's refusal. ADR
  curated-dlist-update/0006 §4 reports a reason for each place, and that reason is kept as the refusal's NIP-01
  prefix word, from a closed list (`duplicate`, `pow`, `blocked`, `rate-limited`, `invalid`, `restricted`, `mute`,
  `error`, `auth-required`): `relay refused (blocked)`. The relay's words after the colon are not answered. Round 1
  kept them; review round 2 took them out.
- **The list update's places name their time limits.** The handler's own limits on a connection and a send, and the
  library's, answer `timed out`. A bare string the library rejects a connection with answers `timed out`,
  `unreachable` or a refusal's word, never the string. A send that fulfills with a connection failure answers
  `connection failure`.
- **The two local strfry calls reject with fixed messages in every case.** A program that is missing or refused its
  arguments rejects with `strfry import could not start` or `strfry scan could not start` and the error's code, not
  Node's message. A pinned-tag refresh takes its tag lookup, its aggregation and its publish as optional arguments,
  as the note refresh does, so a test can make the publish fail.
- **Frames are bounded.** A frame is logged only when its path under the checkout is short and printable and its
  function slot is an identifier (with `new` or `async` before it and `[as name]` after it, at most 80 characters).
  A message cut short after its stack was read can't be told apart from frames; the bounds hold such a line to a
  name and a path.
- **The walk reads what a request does after it answers.** It waits a second after the last request and then takes
  each request's output and child processes, so a line logged after the answer is judged with it. It reads a chunked
  answer chunk by chunk, records whether the whole body arrived, and fails a stream that ended early. Each route on
  the may-time-out list must start no child process and must run out of time in some walk.
- **The closed list is one pattern.** `answer-failure.js` exports `REASON`; `reasonOf` answers `unexpected` for
  anything that does not match it, a `CypherShellError` included, and the tests use the same pattern.
- **The walk fails on a throw outside a handler and on a request that runs out of time.** A route that may run out of
  time is on a short list with its reason. Two reads of outside relays are
  on that list. The profile search stream only looked stuck: it sets its own `Connection: keep-alive`, so the walk now
  ends a chunked answer at its last chunk.
- **The scan has a ceiling.** Besides each file's count, the suite holds a total of 287 sites in 137 files. The list
  must equal it, so a fix lowers both in its own commit and nothing raises them. The fixes so far were at sites the
  scan can't see, so the total stays.
- **Labels from a lookup.** Four template labels became lookups of fixed strings. The scan suite checks every label
  given to the helpers, by any name a file calls them, against the pattern. It reads single- and double-quoted
  labels and lookups keyed by one identifier into a table of single-quoted strings.

## Changes a caller can see

A search of `public/` and `ui/` found no page that matches on the old sentences.

- The recently-active read answered nothing when its scan failed; it now answers 200 with `success: false`.
- The sync's failure text changes from `Process exited with code N` to `The sync failed (exit N).`, and a failed sync
  answers `output: ''` to the owner's side too. The owner loses strfry's stderr for a failed sync until story 21.
- In the PageRank and profile search failure answers, `error` is a string where it was an object.
- The kind 10040 publish answers `Publishing failed.` where it answered
  `Internal server error while publishing signed event`.
- A pinned-tag refresh whose publish fails reports `publish failed (<reason>)` in place of strfry's message.
- In the list update, a failed local write or read reports a reason from the closed list in place of the error's
  text.
- In the list update, a relay that refuses a send reports `relay refused (<word>)`, the NIP-01 prefix word alone,
  where it reported the relay's whole message.
- In the list update, a connection or a send that runs out of time reports `timed out`, a connection that fails
  `unreachable`, and a send that fulfills with a connection failure `connection failure`, in place of the library's
  text.

## Answered at the Architecture gate (owner, 2026-12-10)

1. **The log loses messages.** Accepted: the log keeps the label, the reason, the error's name and code and its stack
   frames, and never its message.
2. **Two signed-in success answers change** (AC-8's exceptions). Accepted.
3. **The shrink-only list names, in the public repo, the files that still answer raw text.** Accepted.
4. **The split.** Accepted: this story, then stories 20 and 21.

## Phase path

Security fix, Standard strictness: Planning → Architecture (ADR 0008) → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md`
