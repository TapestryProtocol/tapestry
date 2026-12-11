# ADR 0007: One helper starts `cypher-shell`, with the password in the child's environment and no shell

**Status:** Accepted (owner, Architecture gate, 2026-12-10)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
**Builds on:** nothing in ADRs 0001 to 0006 is superseded. Story 9 to 11's rule (a log names a setting and never
holds its value) is the same rule applied here to command lines and to errors.

## Context

**What the story asks.** No secret on any command line; no shell; a failed `cypher-shell` gives the caller a fixed
message that names what failed and holds nothing of the command or its output; the log gets the same; a test keeps
the pattern from coming back. Successful answers do not change.

**Orientation.** The story touches no concepts, event kinds or firmware, so orientation was from the code.

**How the calls are made today.** 36 call sites in 19 files build `cypher-shell -u <user> -p <password> "<query>"`
as one string and run it with `exec` or `execSync` (the story's inventory lists them). A secret on a command line is
visible to the host's process list and to the error text of a failed command. One helper that hands the credentials
over another way removes both.

**What the call sites do with the output.** They read `cypher-shell`'s text:

- most take a count from a line of stdout with a regular expression or by position;
- `src/api/status/queries/neo4j.js` puts the raw text of `SHOW CONSTRAINTS` and `SHOW INDEXES` in its response;
- `src/api/status/queries/neo4j-constraints.js` pulls quoted names out of the text;
- `eventSync.js` parses `--format plain` output as CSV in `runCypher`, and `executeCypher` sends many statements on
  stdin in one run;
- eight scripts call `execSync` and use the result on the next line. One writes the output of `--file` to a file
  through a shell redirect, and one passes `--param`.

**What exists already.** `src/lib/neo4j-driver.js` is a shared Bolt driver with `runCypher`, `writeCypher` and
`streamCypher`. About seventy files under `src/` use the driver or the shared helper. `POST /api/neo4j/query` moved from `cypher-shell`
to it in July 2026.

**How `cypher-shell` takes credentials.** By `-u` and `-p`; by the environment variables `NEO4J_USERNAME`,
`NEO4J_PASSWORD` and `NEO4J_ADDRESS`; or by a prompt when it runs on a terminal. The image pins Neo4j 5.26.10.

**Who can read what.** The arguments of a running process are readable by every user on the host. The environment
of a running process is readable by the same user and by root, the same people who can already read
`/etc/brainstorm.conf`, the file that holds the password.

## Options considered

### 1. Where the queries run

**A. One helper around `cypher-shell` (chosen for this story).** `src/lib/cypher-shell.js` is the only code that
starts the program. Each call site swaps its command string for a call with the same query.

- For: the output text is the same, so no parsing and no response changes. Each site is a small edit that a reviewer
  can read against the old line. The eight synchronous scripts keep their shape. `executeCypher` keeps its
  signature, so `src/firmware/install.js` (a protected path) is not edited.
- Against: the instance still starts a JVM per query on these routes, and the text parsing stays as fragile as it
  is. The helper is one more thing to keep until the driver replaces it.

**B. Move every call to the Bolt driver now.** No child process, so no command line and no command error.

- For: removes the whole class, and is where the codebase is heading.
- Against, for this story: every one of the 36 sites gets new result handling. The two status responses that carry
  `cypher-shell`'s raw text would change shape or need that text rebuilt. The synchronous scripts would have to
  become asynchronous. `executeCypher` runs many statements as one stdin stream with `cypher-shell`'s transaction
  behaviour, and the firmware installer depends on it. A security fix that rewrites 19 files' data handling is hard
  to review and slow to ship.

**C. Driver for the route handlers, helper for the scripts.** Gives the route handlers the better tool.

- Against: two mechanisms and two test stand-ins in one security story, and the route handlers are where the raw
  text responses and `executeCypher` live, so most of B's cost comes with it.

### 2. How the password reaches `cypher-shell`

**A. The child's environment (chosen).** Readable only by the same user and root. Never part of Node's error text.
Needs no change to how `cypher-shell` is installed.

**B. Standard input.** `cypher-shell` prompts for a password only on a terminal, and stdin is already used for the
statements `executeCypher` sends. Not workable.

**C. A credentials file.** `cypher-shell` has no option to read one. A wrapper script that reads the conf and then
runs `cypher-shell -p` would put the password back on a command line.

**D. Keep `-p`, scrub the error text.** The process list still shows the password, and a scrubber has to be right
about every field of every error (`message`, `cmd`, `spawnargs`, `stack`) for ever. Rejected.

### 3. How the query reaches `cypher-shell`

With no shell, either works. The helper keeps each site's current channel: a single query stays an argument, and
multi-statement input stays on stdin. The query is not a secret, and with an argument list nothing in it is read as
shell syntax.

## Decision

1. **Option 1A.** `src/lib/cypher-shell.js` exports `runCypherShell(options)` (a promise of stdout),
   `runCypherShellSync(options)` (stdout) and `CypherShellError`. No other JavaScript under `src/`, `lib/` or
   `bin/` starts `cypher-shell`.
2. **Option 2A.** The helper passes `NEO4J_USERNAME`, `NEO4J_PASSWORD` and, when a call site gives an address,
   `NEO4J_ADDRESS`, in the child's `env`, on top of the parent's environment. It never passes `-u`, `-p` or `-a`.
   When a call site gives an address, the helper also removes `NEO4J_URI` from the child's environment, because
   `cypher-shell` 5 refuses to start when both `NEO4J_ADDRESS` and `NEO4J_URI` are set and the conf exports
   `NEO4J_URI`. When no address is given, the inherited `NEO4J_URI` or `NEO4J_ADDRESS` reaches `cypher-shell` as it is.
3. **No shell.** `execFile` and `execFileSync` with an argument list; `shell` is never set.
4. **A fixed error.** On any failure the helper builds a new `CypherShellError` with the message
   `cypher-shell failed (<label>): <reason>` and the properties `label`, `reason`, `exitCode` and `signal`. It
   does not wrap or attach Node's error. The reason comes from a closed list:

   | Reason | When |
   |---|---|
   | `not installed` | the program can't be found (`ENOENT`) |
   | `timed out` | the call's timeout killed it |
   | `output too large` | stdout passed the buffer limit |
   | `sign-in refused` | non-zero exit, and stderr matches the authentication pattern |
   | `Neo4j unreachable` | non-zero exit, and stderr matches the connection pattern |
   | `exit <n>` | any other non-zero exit |
   | `killed by <signal>` | any other signal |

   stderr is read only to pick between those reasons with two fixed patterns, and is then dropped.
5. **Responses.** A handler answers its own fixed sentence for a `CypherShellError`, never the error's fields.

## Consequences

- The password is on no command line for these calls, and the error a caller of the helper holds names what failed
  and nothing of the command or its output, whatever the caller does with it.
- **Diagnosis loses stderr.** A syntax error in a query now reports `exit 1` where it used to print Neo4j's
  message. The seven reasons cover the failures an operator meets (program missing, database down, wrong password,
  timeout). For anything else the operator runs the query by hand. This is the cost of the fix, accepted because
  stderr can quote the query, and queries hold values from requests.
- The label must be a fixed string at the call site, never built from request input, or it becomes a way to put
  request text into logs. The test plan checks the messages against the fixed form.
- Shell quoting goes away, so a query that relied on the shell to turn `\"` into `"` or to expand something would
  reach `cypher-shell` changed. The story's AC-2 has each site's text compared before and after.
- The 67 shell scripts still pass `-p` (the story's Out of scope lists them).
- The helper is a stopgap for the route handlers. What replaces it is option 1B, done as its own story with its own
  response checks, after which the helper serves only the scripts or is deleted.

## Implementation notes

- **Options.** `label` (required), one of `query`, `input` (text for stdin) or `file`; and `format`, `params`,
  `timeout`, `maxBuffer`, `outFile`, `connection` (`{ user, password, address }`). Without `connection` the helper
  reads `NEO4J_USER` and `NEO4J_PASSWORD` with `getConfigFromFile`, as the handlers do now. The scripts pass the
  values they already read.
- **`outFile`.** The helper opens the file and gives it to the child as stdout, which replaces the shell redirect in
  `createReconciliationQueue.js` and keeps a large result out of memory.
- **Empty password.** Handlers that answer "password not configured" before they run a query keep that check.
- **`eventSync.js`.** Its module-level `NEO4J_USER` and `NEO4J_PASSWORD` constants go. `runCypher` and
  `executeCypher` call the helper with the timeouts they have (15 s and 30 s). `executeCypher`'s export and
  signature stay.
- **What the helper must not do.** Log anything itself; keep stderr on the error; set `cause`; fall back to a shell
  when `execFile` fails.
- **The scan (AC-7)** allows the word `cypher-shell` in comments and in `src/api/task-watchdog/queries/orphaned-processes.js`,
  which looks for the name in `ps` output and starts nothing.

## Out of scope

The shell scripts, `bin/update.js` and the move to the driver: see the story.

## Amendment 2026-12-11: the helper is gone

Story 28 (`engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md`) deleted
`src/lib/cypher-shell.js`, with `runCypherShell`, `runCypherShellSync` and `CypherShellError`. Stories 22 to 26 had moved
every caller onto the Bolt driver (ADR 0010), and story 27 deleted the scripts nothing ran, so nothing required it.
Decision 1's rule now reads with no exception: no JavaScript under `src/`, `lib/` or `bin/` starts `cypher-shell`, and
story 13's scan (`test/one-helper-runs-cypher-shell.test.js`, AC-7) allows no file to. Decisions 2 to 5 described the
helper and go with it. `src/lib/process-label.js` keeps its `cypher-shell` label, since 24 tasks in the task registry
still run shell scripts that start the program; those scripts are the follow-up named under "Out of scope".
