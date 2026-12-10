# Story 14: A failure answer is a fixed sentence

**Status:** Draft (Architecture gate)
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
- Two conditions make one appear:
  - A shell script that sources the conf prints a conf line it can't run to stderr, and several owner's-side routes
    answer the script's stderr.
  - A key decoder quotes a malformed stored key whole in its error message, and one signed-in route answers that
    message.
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

**This story converts Class A on public and signed-in routes:** about 65 sites in about 38 files, the two key
decoders, and the two host-state reads. Class B on public and signed-in routes, and the owner's side, are two
follow-up stories; the shrink-only list tracks them by file until they reach zero.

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
  - The same holds for the key decoder the NIP-85 publish script uses.
- [ ] **AC-6 The two host-state reads answer only what Decision 7 allows and start nothing.**
  - The setup: a process running whose arguments hold a marker, and a snapshot written by the old code that holds a
    marker.
  - Neither read answers the marker to the owner or an admin, and no log line holds it.
  - Their child process starts without a shell.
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

- **Class B on public and signed-in routes:** driver text, paths and library messages, about 130 sites. A follow-up
  story; it adds a failing driver, failing file reads and failing network calls to the runtime walk as it empties the
  list.
- **The owner's side:** about 150 sites, the 53 operation routes' shared failure answer, and the routes that answer a
  program's output on purpose (moved to `answerOutput`, stdout only). A follow-up story. One site is on a protected
  path (`src/firmware/install.js`) and stays on the list with that reason.
- **Moving `cypher-shell` callers to the Bolt driver.** That work follows this story and uses `answerFailure` for the
  failures it rewrites (ADR 0008, Decision 9).
- **Other reads that answer host state by design**, and **what an owner's-side action may run.** Both are queued for
  the owner's decision.
- **What scripts print to their own logs, and the shell scripts' credentials.** Queued by stories 10, 11 and 13.
- **Unhandled promise rejections.** The audit saw two requests that reject outside any handler. Queued.

## Open questions (for the owner, Architecture gate)

1. **The log loses messages.** The reduced record costs diagnosis. The alternative is to log messages for errors that
   are not child-process errors, and accept that a library message can quote input.
2. **Two signed-in success answers change** (AC-8's exceptions).
3. **The shrink-only list names, in the public repo, the files that still answer raw text.** The scan lets anyone
   derive the same list.
4. **The split:** this story, then the two follow-ups.

## Phase path

Security fix, Standard strictness: Planning → Architecture (ADR 0008) → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md`
