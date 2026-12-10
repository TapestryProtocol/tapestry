'use strict';
/**
 * What `down` removes, and only that (ADR graph-operations-first-slice/0071 Decision 8, story 71 AC11).
 *
 * planDown reads what run.json recorded and what it finds, and answers a plan a test can read:
 *   processes   the server's pid, stopped only when its command line holds the recorded checkout's
 *               bin/control-panel.js and --run-id=<run id>, and its start time is the one up recorded; then each holder
 *               the lifecycle lock names whose command line is that checkout's _worker.js for the lock's own lifecycle
 *               run, and whose start time, where the lock and /proc both give one, is the lock's. Any other live pid is
 *               left and named.
 *   containers  the ids run.json recorded and those the run's label finds, each inspected: removed with its volumes
 *               only when its label holds this run's id; gone ones are skipped; one docker couldn't inspect, and a label
 *               search that failed, are left and named.
 * carryOut does it, asking each pid's check again before each signal, and deletes the folder when the run.json in it
 * names that folder and that run and nothing of the run is left.
 *
 * `docker` is the runner of ./docker.js, `processes` and `clock` are as in ./server.js.
 */

const fs = require('fs');
const { idsByLabel, inspect, removeContainer } = require('./docker');
const { isOurServer, isOurWorker, sameStart, stopProcess } = require('./server');
const { layout } = require('./run-folder');

/** { jobId, holders: [{ pid, startTime }] } from the lifecycle lock, or no holders when there is no lock or it doesn't parse. */
function lockHolders(runDir) {
  try {
    const lock = JSON.parse(fs.readFileSync(layout(runDir).lock, 'utf8'));
    const holders = (Array.isArray(lock.holders) ? lock.holders : [])
      .filter((h) => h && Number.isInteger(h.pid) && h.pid > 1)
      .map((h) => ({ pid: h.pid, startTime: Number.isFinite(h.startTime) ? h.startTime : null }));
    return { jobId: typeof lock.runId === 'string' && lock.runId !== '' ? lock.runId : null, holders };
  } catch { return { jobId: null, holders: [] }; }
}

const procStartTime = (processes, pid) => (typeof processes.procStartTime === 'function' ? processes.procStartTime(pid) : null);
const psStartTime = (processes, pid) => (typeof processes.startTime === 'function' ? processes.startTime(pid) : null);

/** Why a live pid of the plan is not the run's process, or null when it is. Asked by the plan and again before each signal. */
function notOurs(p, processes) {
  if (p.role === 'server') {
    if (!isOurServer(processes.commandLine(p.pid), { checkout: p.checkout, runId: p.runId })) return 'its command line is not this run\'s server';
    if (!sameStart(p.startTime, psStartTime(processes, p.pid))) return 'it started at another time than the server up started, so the pid was reused';
    return null;
  }
  if (!sameStart(p.startTime, procStartTime(processes, p.pid))) return 'it started at another time than the lock records, so the pid was reused';
  if (!isOurWorker(processes.commandLine(p.pid), { checkout: p.checkout, jobId: p.jobId })) return 'its command line is not this checkout\'s lifecycle worker for the lock\'s run';
  return null;
}

function planDown({ runDir, record, docker, processes }) {
  const checkout = record.checkout;
  const runId = record.runId;
  const plan = { runDir, runId, processes: [], containers: [] };

  const server = record.server && Number.isInteger(record.server.pid) && record.server.pid > 1 ? record.server : null;
  if (server) {
    const p = { pid: server.pid, role: 'server', checkout, runId, startTime: server.startTime === undefined ? null : server.startTime };
    if (!processes.alive(p.pid)) plan.processes.push({ ...p, action: 'gone' });
    else {
      const why = notOurs(p, processes);
      plan.processes.push(why ? { ...p, action: 'leave', why } : { ...p, action: 'stop' });
    }
  }
  const { jobId, holders } = lockHolders(runDir);
  for (const h of holders) {
    if (plan.processes.some((p) => p.pid === h.pid)) continue;
    if (!processes.alive(h.pid)) continue;
    const p = { pid: h.pid, role: 'lifecycle worker', checkout, jobId, startTime: h.startTime };
    if (!sameStart(h.startTime, procStartTime(processes, h.pid))) continue; // the holder is gone; its pid is another process's
    const why = notOurs(p, processes);
    plan.processes.push(why ? { ...p, role: 'lifecycle lock holder', action: 'leave', why } : { ...p, action: 'stop' });
  }

  const asked = [...(record.containers || []).map((c) => c && c.id).filter(Boolean)];
  let labelled = [];
  try { labelled = idsByLabel(docker, runId); } catch (e) { plan.containers.push({ id: null, action: 'leave', why: `the search by the run's label failed (${e.message}), so a container of the run may be left` }); }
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
 * The folder is deleted only when `deleteFolder` is set, the run.json in it names it and the plan's run, and nothing was
 * left.
 */
async function carryOut(plan, { docker, processes, clock, say = () => {}, deleteFolder = true }) {
  const out = { stopped: [], removed: [], left: [], folderDeleted: false };
  for (const p of plan.processes) {
    if (p.action === 'gone') continue;
    if (p.action === 'leave') { out.left.push(`pid ${p.pid} (${p.role}): ${p.why}; left alone`); continue; }
    say(`stopping the ${p.role}, pid ${p.pid}`);
    const how = await stopProcess(p.pid, { processes, clock, stillOurs: () => notOurs(p, processes) === null });
    if (how === 'stopped') out.stopped.push(p.pid);
    else if (how === 'reused') say(`pid ${p.pid} no longer runs the run's ${p.role}, so it got no further signal`);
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

module.exports = { planDown, carryOut, lockHolders, notOurs };
