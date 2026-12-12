# ADR 0008: A failure answer is a fixed sentence, on every route

**Status:** Accepted (owner, Architecture gate, 2026-12-10)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md`
**Builds on:** ADR 0007 (a failed `cypher-shell` call reports a fixed message) and ADR 0005 (one route table). Nothing
in ADRs 0001 to 0007 is superseded. Stories 9 to 11's rule (a log names a setting and never holds its value) applies
to the log lines this ADR adds.

## Context

**What the story asks.** Story 13 left "other error text" out of scope: what a handler answers for a failure that
does not come from `cypher-shell`. An audit on 2026-12-10 read every route under `src/api/` for the text its answers
take from an error, what that text can hold, and who can reach the route. This ADR sets the rule that follows.

**Orientation.** The story touches no concepts, event kinds or firmware, so orientation was from the code.

**What the audit found.** The route walk lists 461 routes: 212 public, 32 signed-in, 210 for the owner's side and 7
owner-only. A search of `src/api/`, `src/middleware/auth.js` and `src/operations/` for response calls whose arguments
name a caught error or a child's output found about 360 sites in about 170 files:

| Reached by | Sites | Files |
|---|---|---|
| a public route | about 170 | about 95 |
| a signed-in route (and no public one) | about 25 | 15 |
| owner's-side routes only | about 150 | about 60 |
| no handler in the file (older copies and helpers) | 16 | 13 |

The search reads one statement at a time, so it misses text that reaches an answer through a variable or a returned
object. The audit found about twenty more of those by reading.

What the text holds falls into two classes.

- **Class A: text from a child process, a stack trace, or a whole error object.** Node's error for a failed `exec` is
  `Command failed: <the whole command line>` followed by the child's stderr, and the object carries `cmd`,
  `spawnargs`, `stdout` and `stderr`. About 40 public sites and about 24 signed-in sites answer this. Many of the
  command lines are `strfry scan '<filter>'` with request input in the filter. Some signed-in sites put the stderr of
  `strfry import` into a 200 answer. One public handler answers `error.stack`.
- **Class B: other text.** Neo4j driver messages (host and port, the configured URI, server messages that quote the
  query), file paths, and library messages, some of which quote their input.

No public or signed-in route answers a secret in error text unconditionally. Two narrow cases can put a stored value
in an answer. Both are recorded privately: one is closed by story 14, and the other is queued in stories 20 and 21.

**Host state answered by design.** Two public reads answer host state that no visitor needs. They are named in the
private inventory and in this ADR's Decision 7, which is filled in by the commit that follows the production deploy
(story 8's ground rule 1).

**Who is on the owner's side.** The owner, admins and direct-local callers. Admins are trusted and are still a
different party from the owner: ADR 0005 keeps two things owner-only. The conf holds secrets an admin has no route
to today through error text, as long as stderr stays out of answers.

**What exists already.** `src/lib/cypher-shell.js` builds a fixed error from a closed list of reasons and drops
stderr. Eleven handler files answer a fixed sentence for it. Two of them still answer `error.message` for any other
error. The image sets
`NODE_ENV=production`, so an error that reaches Express's own handler answers a status line.

## Options considered

### 1. Which routes the rule covers

**A. Public and signed-in routes only.** The smallest change, about 195 sites.

- Against: a route's access is one line in the route table, and a route opened later would carry its raw text with
  it. Admins would keep reading script stderr, which is the one path found from the conf to an answer. The test would
  have to know each site's access to judge it, and a file can serve routes of several levels (22 files do).

**B. Every route, one rule (chosen).** A site is judged by what it answers. Access decides only the order of the
work.

- For: the rule stays true when the table changes. The test needs no access data to pass or fail a site.
- Against: about 150 more sites, and the owner's side loses raw text it reads today. Decision 5 says what replaces it.

### 2. What a failure answer may hold

**A. The handler's fixed sentence, and a reason from a closed list (chosen).** The sentence is a constant in the
handler's file and names what failed: `Could not read the tags.` The reason is one of a short list that holds no
instance data: `timed out`, `exit 1`, `Neo4j unreachable`.

**B. The raw text, scrubbed of known secrets.** ADR 0007 rejected this for command lines, and the reasons hold here:
a scrubber has to know every secret and every field of every error. Customer keys live in files the scrubber would
have to read.

**C. Raw text for the owner's side, fixed text for everyone else.** One site would have two answers, and the test
would need the caller's level. Script stderr would still reach admins.

**D. A fixed sentence and nothing else.** The page could no longer tell "timed out" from "not installed". The closed
list costs nothing in exposure, so A keeps it.

### 3. Where the rule is applied

**A. In each handler, through one helper (chosen).** The handler keeps its status code and body shape and writes its
sentence. The helper writes the log line.

**B. A filter on outgoing answers** that replaces the error fields of a failed answer. Many failures answer 200 or
400, the fields are named `error`, `message`, `details`, `output`, `stack` or sit inside a nested result, and a
validation message is text the caller needs. The filter can't tell these apart without the handler's help.

**C. Handlers pass the error to one Express error handler.** Every failure would get one body shape, so about 360
sites and the pages that read them would change together.

### 4. What the log holds

**A. The raw error.** The log would then hold command lines, child stderr and messages that quote input. Stories 9
to 11 and ADR 0007 keep those out of logs.

**B. A reduced record (chosen):** the label, the reason, the error's name and code, and the stack's frames (function,
file and line) with the message line cut. Frames hold no values.

### 5. The test

**A. A static scan only.** It is total and fast, and it reads syntax, so it misses text that travels through a
variable or a helper. Story 13's scan lists the same kind of limit.

**B. A runtime check only.** It follows the real code from route to answer, and it sees only the paths its requests
reach.

**C. Both (chosen),** with the scan held to a list of today's sites that may only shrink.

## Decision

1. **The rule.** In an answer, nothing comes from an error or from a failed operation's output. That covers an
   error's `message`, `stack`, `cmd`, `spawnargs`, `stdout` and `stderr`, the error object itself, its string form,
   a remote service's error body, and a child's stderr at any time. It holds for every route, whatever its access,
   and for failures answered with any status code, 200 included.
2. **What a failure answer holds.** The status code and body shape the handler has today. The text is the handler's
   fixed sentence. It may add a reason from the helper's closed list. A sentence may name the caller's own input when
   the handler validated it ("`limit` must be a number"); it never quotes text a library or a program produced.
3. **One helper, `src/lib/answer-failure.js`.**
   - `reasonOf(err)` returns a reason from the closed list below.
   - `logFailure(label, err)` writes one line to stderr and returns the reason. The line holds the label, the reason,
     the error's name and code, and up to eight stack frames. For a system error it adds `syscall` and `path`. It
     never holds `message`, `cmd`, `spawnargs`, `stdout` or `stderr`.
   - `answerFailure(res, err, { label, status, body })` calls `logFailure`, then answers `body` with `status` (500
     when not given). `body` is the handler's own object, or a function of the reason that returns it. The helper
     adds nothing to it.
   - The label follows ADR 0007: a fixed string at the call site, lower-case letters, digits, spaces and hyphens,
     never built from request input.

   | Reason | When |
   |---|---|
   | the reason a `CypherShellError` already has | the error is one |
   | `not installed`, `timed out`, `output too large`, `exit <n>`, `killed by <signal>` | a child process failed, read from `code`, `status`, `signal` and `killed` as ADR 0007 does |
   | `sign-in refused`, `Neo4j unreachable`, `database error` | a Neo4j driver error, read from its `code` |
   | `file missing`, `not permitted` | `ENOENT`, `EACCES` or `EPERM` from a file call |
   | `unreachable` | a network error code (`ECONNREFUSED`, `ENOTFOUND`, `ETIMEDOUT`, `ECONNRESET`) |
   | `unexpected` | anything else |

4. **Code that handles a secret reports its own fixed error.** A helper that decodes a stored key, parses a key file
   or reads the conf catches the library's error and throws one with a fixed message that names the setting. The
   story lists the sources. This keeps a quoted secret out of the error before any handler or log sees it.
5. **The owner's side.** The same rule. Two things replace the raw text:
   - the reason in the answer and the reduced record in the log, which the owner reads on the host;
   - **output answered on purpose.** A route that exists to show a program's output may answer the child's stdout
     through `answerOutput(res, stdout, body)` in the same helper. Only routes the table gives to the owner's side
     may call it, and the test checks that with the route walk. It never answers stderr, and on failure the route
     answers its fixed sentence and the reason. stdout is the text the script already writes to its own log, and the
     work queued by stories 10 and 11 covers what scripts print.
6. **Public and signed-in routes answer no child output,** on success or on failure. A route that serves both a
   signed-in person and the owner's side answers output only to the owner's side.
7. **The two reads that answer host state.** *(Filled in by the commit that follows the production deploy; the
   private inventory holds the text until then.)*
8. **The test.**
   - **A scan in the normal gate.** It reads `.js`, `.mjs` and `.cjs` files under `src/api/`, `src/middleware/` and
     `src/operations/`, and `src/firmware/install.js`. It flags a response call (`res.json`, `res.send`, `res.write`,
     `res.end`, with or without `res.status`, and the body given to `answerFailure`) whose arguments name an error
     binding (a `catch` parameter, a `.catch` parameter, the first parameter of an error-first callback), `stderr`,
     or `stdout` outside `answerOutput`.
   - **A list that may only shrink.** `test/fixtures/failure-answers/known.json` holds each file's count of flagged
     sites. The scan fails when a file's count differs from its entry, in either direction, and when a file with
     flagged sites has no entry. A fix lowers the entry in the same commit. No entry is allowed for `.stack` in an
     answer or for an error object answered whole: those are at zero when story 14 merges.
   - **A runtime walk.** A child process registers the real routes as story 8's walker does, with `child_process`
     replaced by a stand-in whose every call fails with marker text in `message`, `cmd`, `spawnargs`, `stdout`,
     `stderr` and `stack`. It sends a request to every public and signed-in route and fails when an answer holds a
     marker, `Command failed`, or a stack frame. This is how the test knows which code a route reaches: it runs it.
     The walk records which routes reached the stand-in, and every route story 14 fixes must be among them.
   - Story 14 holds the runtime walk at full compliance for child-process text on public and signed-in routes. The
     follow-up stories 20 and 21 add a failing Neo4j driver, failing file reads and failing network calls to the
     stand-ins as they empty the list.
9. **The move from `cypher-shell` to the Bolt driver (ADR 0007's option 1B).** Story 14 merges first and edits no
   `cypher-shell` call. When a call moves to the driver, its failure becomes a driver error, whose message holds the
   host, the port and query text. The handler passes it to `answerFailure`, and `reasonOf` gives a driver error the
   same words the `cypher-shell` helper used (`sign-in refused`, `Neo4j unreachable`), so answers and log lines keep
   their wording. The scan fails the move if it answers `error.message`. The eleven handler files hold four flagged
   sites between them, in two files; story 14 fixes the one that answers a command
   line, and the driver story takes the other three with the calls it rewrites.

## Consequences

- An answer names what failed and holds nothing a program or library printed, on every route, once the list is empty.
  Until then the list says where raw text remains, by file.
- **Diagnosis moves to the log, and the log loses messages.** A `TypeError`'s message is gone from the line the helper
  writes; its frames give the file and line. A Neo4j syntax error reports `database error` and the driver's code.
  For more, the operator reproduces the call by hand. This is the cost ADR 0007 accepted for stderr, extended to
  every error, for the same reason: messages quote input, and input holds request values and sometimes a secret.
- **Pages that print the raw text will print the sentence.** A page that matches on the old text would break. The
  story has each changed handler's pages searched for such a match.
- The owner's side stops seeing script stderr in the control panel. A script that fails shows its sentence, the exit
  code, and its stdout where the route answers output on purpose.
- A handler converted to the helper drops its own `console.error(..., error)` for that failure, since printing an
  exec error whole writes `cmd` and `stderr` to the log. Log lines at sites not yet converted are unchanged.
- The list names files that still answer raw text, in a public repo. Decision 8 and the story's split put everything
  whose naming would help an attacker into story 14, so what the list names after it merges is Class B text and the
  owner's-side sites. The owner confirms this at the gate.
- One site sits on a protected path: `src/firmware/install.js:1528`, an owner's-side action that answers
  `err.message`. It stays on the list with that reason until the firmware's own process changes it.
- The scan's limits are written in the story, as story 13's are: text that reaches an answer through a variable, a
  returned object or a local send function is not flagged. The runtime walk is the check for those.

## Implementation notes

- **Sentences** are constants at the top of the handler's file, as `QUERY_FAILED` and `CHECK_FAILED` are today.
- **Handlers that return a result object** (the Assistant publish steps) call `logFailure` and put their sentence in
  the object. `localFailureMessage` in `src/api/assistant/profilePublish.js` takes a reason from the closed list.
- **Error-first callbacks.** `exec(cmd, (error, stdout, stderr) => …)` sites pass `error` to the helper and never
  read `stderr`.
- **Streams.** A handler that has sent headers ends the stream with its sentence as the last event.
- **What the helper must not do.** Read `message` for anything except choosing a reason by a fixed pattern; attach
  the error to the answer; log the error object.
- **The runtime walk** runs in a child process with the walker's stubs and temp directories. A route whose handler
  can't reach the stand-in through a plain request gets a handler-level case with a mock request, as story 13's
  AC-4 cases are built.

## Out of scope

- Other reads that answer host state by design (logs, service state, configuration views). They are in the private
  inventory and queued for the owner's decision on which stay public.
- What scripts print to their own logs, and the shell scripts that source the conf (queued by stories 10, 11 and 13).
- What an owner's-side action may run. The audit noted one such route; it is queued separately.
- Unhandled promise rejections. The audit noted two requests that reject outside any handler; queued.

## Amendment 2026-12-11: the helper is gone

Story 28 (`engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md`) deleted the
`cypher-shell` helper and its `CypherShellError` (ADR 0007, amendment of the same date). The first row of the reason
table no longer applies: `answer-failure.js` reads the reason an error already has only from a `FixedFailure`, and an
error named `CypherShellError` is read like any other, so its reason is `unexpected` unless its code says otherwise.
The rows ADR 0010 Decision 7 added for driver errors are unchanged.
