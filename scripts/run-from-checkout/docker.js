'use strict';
/**
 * The Docker calls, each an argument list handed to a runner (ADR graph-operations-first-slice/0071 Decision 3,
 * story 71 AC3). The runner takes the list and answers { status, stdout, stderr }; the script's own runs `docker` with
 * no shell, and a test's records the list.
 *
 * Every container is named from the fixed prefix and the run's name, and carries the label that holds the run's
 * random id. A container is removed only after an inspect shows that label with this run's id on it.
 */

const PREFIX = 'tapestry-checkout-';
const LABEL = 'tapestry.run-from-checkout.run';
const NEO4J_IMAGE = 'neo4j:5.26';
const REDIS_IMAGE = 'redis:7-alpine';

/** Sizes that fit inside the memory limit: a second database on a laptop must start small. */
const NEO4J_MEMORY = Object.freeze({ limit: '2g', heap: '768m', pageCache: '384m' });

/** The run's two container names. */
function containerNames(name) {
  return { neo4j: `${PREFIX}${name}-neo4j`, redis: `${PREFIX}${name}-redis` };
}

function neo4jRunArgs({ name, runId, boltPort, envFile }) {
  return [
    'run', '-d',
    '--name', containerNames(name).neo4j,
    '--label', `${LABEL}=${runId}`,
    '-p', `127.0.0.1:${boltPort}:7687`,
    '--env-file', envFile,
    '--memory', NEO4J_MEMORY.limit,
    '-e', `NEO4J_server_memory_heap_initial__size=${NEO4J_MEMORY.heap}`,
    '-e', `NEO4J_server_memory_heap_max__size=${NEO4J_MEMORY.heap}`,
    '-e', `NEO4J_server_memory_pagecache_size=${NEO4J_MEMORY.pageCache}`,
    '-e', 'NEO4J_dbms_usage__report_enabled=false',
    '-e', 'NEO4J_PLUGINS=["apoc"]',
    NEO4J_IMAGE,
  ];
}

function redisRunArgs({ name, runId, redisPort }) {
  return [
    'run', '-d',
    '--name', containerNames(name).redis,
    '--label', `${LABEL}=${runId}`,
    '-p', `127.0.0.1:${redisPort}:6379`,
    REDIS_IMAGE,
  ];
}

/** Docker's own words, kept to their last line: never more than a line of a refusal. */
function lastLine(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '';
}

function failed(what, r) {
  return new Error(`docker ${what} failed (exit ${r.status}): ${lastLine(r.stderr) || 'no message'}`);
}

/** Whether a container of exactly this name exists, running or not. Throws when docker doesn't answer. */
function containerExists(docker, containerName) {
  const r = docker(['ps', '-a', '--filter', `name=${containerName}`, '--format', '{{.Names}}']);
  if (r.status !== 0) throw failed('ps', r);
  return String(r.stdout).split('\n').map((s) => s.trim()).includes(containerName);
}

/** Start a container; its id. */
function runContainer(docker, args) {
  const r = docker(args);
  if (r.status !== 0) throw failed('run', r);
  const id = String(r.stdout).trim().split('\n').pop().trim();
  if (!/^[0-9a-f]{12,64}$/.test(id)) throw new Error('docker run answered no container id');
  return id;
}

const INSPECT_FORMAT = `{{.Id}} {{index .Config.Labels "${LABEL}"}} {{.State.Running}}`;

/** { id, runId, running } for a container, null when it no longer exists. Throws when docker doesn't answer. */
function inspect(docker, id) {
  const r = docker(['container', 'inspect', '--format', INSPECT_FORMAT, id]);
  if (r.status !== 0) {
    if (/no such (container|object)/i.test(String(r.stderr))) return null;
    throw failed('inspect', r);
  }
  const [fullId, runId, running] = String(r.stdout).trim().split(/\s+/);
  return { id: fullId, runId, running: running === 'true' };
}

/** The ids of the containers that carry this run's label. */
function idsByLabel(docker, runId) {
  const r = docker(['ps', '-a', '-q', '--no-trunc', '--filter', `label=${LABEL}=${runId}`]);
  if (r.status !== 0) throw failed('ps', r);
  return String(r.stdout).split('\n').map((s) => s.trim()).filter(Boolean);
}

/** Remove a container and its volumes. */
function removeContainer(docker, id) {
  const r = docker(['rm', '-fv', id]);
  if (r.status !== 0 && !/no such (container|object)/i.test(String(r.stderr))) throw failed('rm', r);
}

module.exports = {
  PREFIX, LABEL, NEO4J_IMAGE, REDIS_IMAGE, NEO4J_MEMORY, containerNames, neo4jRunArgs, redisRunArgs,
  containerExists, runContainer, inspect, idsByLabel, removeContainer,
};
