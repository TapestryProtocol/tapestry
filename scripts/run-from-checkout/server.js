'use strict';
/**
 * The server's process (ADR graph-operations-first-slice/0071 Decisions 7 and 8, story 71 AC9 to AC11).
 *
 * The server is node with the checkout's bin/control-panel.js by its full path and one more argument,
 * --run-id=<run id>, which the server doesn't read and which makes the command line the run's own. A pid is treated as
 * the run's only when its command line holds both. A lifecycle job's worker is the checkout's
 * src/operations/catalog/lifecycle/_worker.js.
 *
 * `processes` is { alive(pid), commandLine(pid), kill(pid, signal) }; `clock` is { now(), sleep(ms) }.
 */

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

function isOurWorker(commandLine, { checkout }) {
  return holds(commandLine, workerPath(checkout));
}

/** A term signal, up to ten seconds, then a kill. True when the process is gone. */
async function stopProcess(pid, { processes, clock }) {
  if (!processes.alive(pid)) return true;
  try { processes.kill(pid, 'SIGTERM'); } catch { /* checked below */ }
  const until = clock.now() + STOP_WAIT_MS;
  while (processes.alive(pid) && clock.now() < until) await clock.sleep(250);
  if (!processes.alive(pid)) return true;
  try { processes.kill(pid, 'SIGKILL'); } catch { /* checked below */ }
  for (let i = 0; i < 20 && processes.alive(pid); i++) await clock.sleep(100);
  return !processes.alive(pid);
}

/**
 * Wait until GET /api/auth/status answers, for up to two minutes, stopping early when the process exits or an
 * interrupt comes. Throws when it doesn't answer.
 */
async function waitReady({ url, pid, processes, httpReady, clock, interrupted = () => false, timeoutMs = READY_WAIT_MS }) {
  const until = clock.now() + timeoutMs;
  for (;;) {
    if (interrupted()) throw Object.assign(new Error('interrupted'), { interrupted: true });
    if (!processes.alive(pid)) throw new Error('the server exited before it answered');
    if (await httpReady(`${url}/api/auth/status`)) return;
    if (clock.now() >= until) throw new Error(`the server did not answer within ${Math.round(timeoutMs / 1000)} seconds`);
    await clock.sleep(1000);
  }
}

module.exports = {
  STOP_WAIT_MS, READY_WAIT_MS, controlPanelPath, workerPath, serverCommand, serverSpawn, isOurServer, isOurWorker, stopProcess, waitReady,
};
