'use strict';
/**
 * One instance whose install commands run as a person runs them, each in a process of its own, while its server runs in
 * another, both over one graph kept in a file (test/helpers/lifecycleCommandPreload.js).
 *
 *   makeInstallWorld(dir, { owner, admins }) → {
 *     env, graphFile, assistant,
 *     command(args, { firmwareDir })   runs `node bin/tapestry.js <args>` and resolves its answer's data; it rejects
 *                                      when the command refuses or fails. The environment names firmwareDir, or
 *                                      firmware/active, as the firmware the instance carries
 *     graph(), putGraph(state)         the graph as it is, and another in its place
 *     node(address)                    one node of the graph
 *     withoutList(state)               a copy of a graph with no installed-firmware list
 *   }
 * The assistant's key is a real encrypted one, made for this instance alone, so a backup of it can be restored.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const LF = require('./lifecycleFakes');
const CG = require('./cypherGraphFake');

const ROOT = path.resolve(__dirname, '..', '..');
const COMMAND_MS = 180000;

async function makeInstallWorld(dir, { owner, admins = [] }) {
  const instance = await LF.makeInstance(dir, { owner, admins, graph: LF.nodeGraph({ schema: LF.migratedSchema() }) });
  const assistant = instance.identity.pubkey;
  const graphFile = path.join(instance.dir, 'graph.json');
  CG.writeState(graphFile, { nodes: [], rels: [], nextEid: 1, log: [] });
  const active = fs.realpathSync(path.join(ROOT, 'firmware/active'));
  const env = { ...instance.env, TAPESTRY_FIRMWARE_DIR: active };

  const command = (args, { firmwareDir = active } = {}) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'bin/tapestry.js'), ...args], {
      cwd: ROOT,
      env: {
        ...env,
        TAPESTRY_FIRMWARE_DIR: firmwareDir,
        TAPESTRY_TEST_GRAPH: graphFile,
        TAPESTRY_TEST_SYSTEM: instance.state,
        NODE_OPTIONS: `--require ${JSON.stringify(path.join(__dirname, 'lifecycleCommandPreload.js'))}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), COMMAND_MS);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      let body = null;
      try { body = JSON.parse(out); } catch { /* said below */ }
      if (code === 0 && body && body.success === true) resolve(body.data);
      else reject(new Error(`tapestry ${args.join(' ')} exited ${code}: ${out.slice(-800)} ${err.slice(-800)}`));
    });
  });

  const graph = () => { const { nodes, rels, nextEid } = CG.readState(graphFile); return { nodes, rels, nextEid }; };
  const putGraph = (state) => CG.writeState(graphFile, { ...state, log: [] });
  const node = (address) => graph().nodes.find((n) => n.props.uuid === address && !n.labels.includes('NostrEventTag')) || null;
  const withoutList = (state) => {
    const list = state.nodes.find((n) => n.props.uuid === `39999:${assistant}:installed-firmware`);
    const gone = new Set([list.eid, ...state.rels.filter((r) => r.from === list.eid && r.type === 'HAS_TAG').map((r) => r.to)]);
    return { ...state, nodes: state.nodes.filter((n) => !gone.has(n.eid)), rels: state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to)) };
  };
  return { env, graphFile, assistant, command, graph, putGraph, node, withoutList };
}

module.exports = { makeInstallWorld };
