'use strict';
/**
 * The server's process (ADR graph-operations-first-slice/0071 Decisions 7 and 8, story 71 AC9 to AC11).
 *
 * The server is node with the checkout's bin/control-panel.js by its full path and one more argument,
 * --run-id=<run id>, which the server doesn't read and which makes the command line the run's own. A pid is treated as
 * the run's only when its command line holds both. A lifecycle job's worker is the checkout's
 * src/operations/catalog/lifecycle/_worker.js with the lifecycle run's id as its one argument, the id the run's lock
 * holds; the worker's command line carries nothing of this run's own id, so the lock's id is what ties it to the run.
 *
 * The server is ready when its port answers and its log, logs/server.log, holds the two lines bin/control-panel.js
 * writes from its listen callback (the port, and story 70's "Listening on 127.0.0.1"), and its pid is still alive.
 * Another program on the port can answer a GET; it can't write those lines into the run's log.
 *
 * `processes` is { alive(pid), commandLine(pid), kill(pid, signal) }; `clock` is { now(), sleep(ms) }.
 */

const fs = require('fs');
const path = require('path');

const STOP_WAIT_MS = 10000;
const READY_WAIT_MS = 120000;

function controlPanelPath(checkout) { return path.join(checkout, 'bin', 'control-panel.js'); }
function workerPath(checkout) { return path.join(checkout, 'src', 'operations', 'catalog', 'lifecycle', '_worker.js'); }
const runIdArg = (runId) => `--run-id=${runId}`;

/** The server's command line: [node, script, --run-id=…]. */
function serverCommand({ execPath, checkout, runId }) {
  return [execPath, controlPanelPath(checkout), runIdArg(runId)];
}

/** The spawn of the server: detached, from home/, its output appended to logs/server.log. */
function serverSpawn({ execPath, checkout, runId, env, layout }) {
  const [command, ...args] = serverCommand({ execPath, checkout, runId });
  return { command, args, cwd: layout.home, env, detached: true, log: layout.serverLog };
}

/** Whether a command line holds `word` as a whole argument (a path may hold spaces, so this is not a split). */
const holds = (line, word) => typeof line === 'string' && ` ${line.trim()} `.includes(` ${word} `);

function isOurServer(commandLine, { checkout, runId }) {
  return holds(commandLine, controlPanelPath(checkout)) && holds(commandLine, runIdArg(runId));
}

/** Whether a command line is the checkout's lifecycle worker for the lifecycle run `jobId`. No jobId, no match. */
function isOurWorker(commandLine, { checkout, jobId }) {
  return typeof jobId === 'string' && jobId !== '' && holds(commandLine, workerPath(checkout)) && holds(commandLine, jobId);
}

/** False only when both start times are known and differ: the pid was reused. */
function sameStart(recorded, now) {
  if (recorded === null || recorded === undefined || now === null || now === undefined) return true;
  return recorded === now;
}

/**
 * A term signal, up to ten seconds, then a kill. `stillOurs()` is asked again before each signal, so a pid that came to
 * belong to another process while the run's waited gets none. 'stopped' when the process is gone, 'reused' when the
 * pid no longer passes the check (the run's process is gone and another holds the pid), 'running' when it outlived both.
 */
async function stopProcess(pid, { processes, clock, stillOurs = () => true }) {
  if (!processes.alive(pid)) return 'stopped';
  if (!stillOurs()) return 'reused';
  try { processes.kill(pid, 'SIGTERM'); } catch { /* checked below */ }
  const until = clock.now() + STOP_WAIT_MS;
  while (processes.alive(pid) && clock.now() < until) await clock.sleep(250);
  if (!processes.alive(pid)) return 'stopped';
  if (!stillOurs()) return 'reused';
  try { processes.kill(pid, 'SIGKILL'); } catch { /* checked below */ }
  for (let i = 0; i < 20 && processes.alive(pid); i++) await clock.sleep(100);
  return processes.alive(pid) ? 'running' : 'stopped';
}

/** The lines bin/control-panel.js logs from its listen callback, for a server on 127.0.0.1 at `port`. */
function readyLines(port) {
  return [`Brainstorm Control Panel running on HTTP port ${port}`, 'Listening on 127.0.0.1 (CONTROL_PANEL_HOST).'];
}

/** Whether the log's text holds each ready line as a line of its own. */
function logSaysReady(text, port) {
  const lines = new Set(String(text || '').split('\n').map((l) => l.trim()));
  return readyLines(port).every((l) => lines.has(l));
}

const readFileOrEmpty = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

/**
 * Wait until GET /api/auth/status answers and the server's log says it listens on the port, for up to two minutes,
 * stopping early when the process exits or an interrupt comes. Throws when either is missing at the end.
 */
async function waitReady({
  url, port, log, pid, processes, httpReady, clock, interrupted = () => false, timeoutMs = READY_WAIT_MS, readLog = () => readFileOrEmpty(log),
}) {
  const until = clock.now() + timeoutMs;
  let answered = false;
  for (;;) {
    if (interrupted()) throw Object.assign(new Error('interrupted'), { interrupted: true });
    if (!processes.alive(pid)) throw new Error('the server exited before it answered');
    if (await httpReady(`${url}/api/auth/status`)) {
      answered = true;
      if (logSaysReady(readLog(), port) && processes.alive(pid)) return;
    }
    if (clock.now() >= until) {
      throw new Error(answered
        ? `something answers at ${url}, and the server's log (${log}) has no line saying it listens there within ${Math.round(timeoutMs / 1000)} seconds; another program may hold port ${port}`
        : `the server did not answer within ${Math.round(timeoutMs / 1000)} seconds`);
    }
    await clock.sleep(1000);
  }
}

module.exports = {
  STOP_WAIT_MS, READY_WAIT_MS, controlPanelPath, workerPath, serverCommand, serverSpawn, isOurServer, isOurWorker, sameStart, stopProcess,
  readyLines, logSaysReady, waitReady,
};
