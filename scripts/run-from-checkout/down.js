'use strict';
/**
 * What `down` removes, and only that (ADR graph-operations-first-slice/0071 Decision 8, story 71 AC11).
 *
 * planDown reads what run.json recorded and what it finds, and answers a plan a test can read:
 *   processes   the server's pid, stopped only when its command line holds this checkout's bin/control-panel.js and
 *               --run-id=<run id>; then each holder the lifecycle lock names whose command line is this checkout's
 *               _worker.js. Any other live pid is left and named.
 *   containers  the ids run.json recorded and those the run's label finds, each inspected: removed with its volumes
 *               only when its label holds this run's id; gone ones are skipped; any other is left and named.
 * carryOut does it, and deletes the folder when the run.json in it names that folder and nothing of the run is left.
 *
 * `docker` is the runner of ./docker.js, `processes` and `clock` are as in ./server.js.
 */

const fs = require('fs');
const { idsByLabel, inspect, removeContainer } = require('./docker');
const { isOurServer, isOurWorker, stopProcess } = require('./server');
const { layout } = require('./run-folder');

/** The pids the lifecycle lock names, or [] when there is no lock or it doesn't parse. */
function lockHolders(runDir) {
  try {
    const lock = JSON.parse(fs.readFileSync(layout(runDir).lock, 'utf8'));
    return (lock.holders || []).map((h) => h && h.pid).filter((p) => Number.isInteger(p) && p > 0);
  } catch { return []; }
}

function planDown({ runDir, record, docker, processes }) {
  const checkout = record.checkout;
  const runId = record.runId;
  const plan = { runDir, runId, processes: [], containers: [] };

  const serverPid = record.server && Number.isInteger(record.server.pid) ? record.server.pid : null;
  if (serverPid !== null) {
    if (!processes.alive(serverPid)) plan.processes.push({ pid: serverPid, role: 'server', action: 'gone' });
    else if (isOurServer(processes.commandLine(serverPid), { checkout, runId })) plan.processes.push({ pid: serverPid, role: 'server', action: 'stop' });
    else plan.processes.push({ pid: serverPid, role: 'server', action: 'leave', why: 'its command line is not this run\'s server' });
  }
  for (const pid of lockHolders(runDir)) {
    if (pid === serverPid || plan.processes.some((p) => p.pid === pid)) continue;
    if (!processes.alive(pid)) continue;
    if (isOurWorker(processes.commandLine(pid), { checkout })) plan.processes.push({ pid, role: 'lifecycle worker', action: 'stop' });
    else plan.processes.push({ pid, role: 'lifecycle lock holder', action: 'leave', why: 'its command line is not this checkout\'s lifecycle worker' });
  }

  const asked = [...(record.containers || []).map((c) => c && c.id).filter(Boolean)];
  let labelled = [];
  try { labelled = idsByLabel(docker, runId); } catch (e) { plan.containers.push({ id: null, action: 'leave', why: e.message }); }
  for (const id of labelled) if (!asked.includes(id)) asked.push(id);
  const seen = new Set();
  for (const id of asked) {
    let found;
    try { found = inspect(docker, id); } catch (e) { plan.containers.push({ id, action: 'leave', why: e.message }); continue; }
    if (!found) { plan.containers.push({ id, action: 'gone' }); continue; }
    if (seen.has(found.id)) continue;
    seen.add(found.id);
    if (found.runId === runId) plan.containers.push({ id: found.id, action: 'remove' });
    else plan.containers.push({ id: found.id, action: 'leave', why: 'its label is not this run\'s' });
  }
  return plan;
}

/**
 * Carry the plan out. { stopped, removed, left, folderDeleted }. `left` names each pid and container left, with why.
 * The folder is deleted only when `deleteFolder` is set, the run.json in it names it, and nothing was left.
 */
async function carryOut(plan, { docker, processes, clock, say = () => {}, deleteFolder = true }) {
  const out = { stopped: [], removed: [], left: [], folderDeleted: false };
  for (const p of plan.processes) {
    if (p.action === 'gone') continue;
    if (p.action === 'leave') { out.left.push(`pid ${p.pid} (${p.role}): ${p.why}; left alone`); continue; }
    say(`stopping the ${p.role}, pid ${p.pid}`);
    if (await stopProcess(p.pid, { processes, clock })) out.stopped.push(p.pid);
    else out.left.push(`pid ${p.pid} (${p.role}): still running after a term signal and a kill`);
  }
  for (const c of plan.containers) {
    if (c.action === 'gone') continue;
    if (c.action === 'leave') { out.left.push(`container ${c.id || '(unknown)'}: ${c.why}; left alone`); continue; }
    say(`removing container ${c.id.slice(0, 12)} and its volumes`);
    try { removeContainer(docker, c.id); out.removed.push(c.id); } catch (e) { out.left.push(`container ${c.id}: ${e.message}`); }
  }
  if (deleteFolder && out.left.length === 0) {
    const fromDisk = (() => { try { return JSON.parse(fs.readFileSync(layout(plan.runDir).runJson, 'utf8')); } catch { return null; } })();
    if (fromDisk && fromDisk.runDir === plan.runDir && fromDisk.runId === plan.runId) {
      fs.rmSync(plan.runDir, { recursive: true, force: true });
      out.folderDeleted = true;
    }
  }
  return out;
}

module.exports = { planDown, carryOut, lockHolders };
