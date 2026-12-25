'use strict';
/**
 * One instance whose install commands run as a person runs them, each in a process of its own, while its server runs in
 * another, both over one graph kept in a file (test/helpers/lifecycleCommandPreload.js).
 *
 *   makeInstallWorld(dir, { owner, admins }) → {
 *     env, graphFile, assistant,
 *     overGraph                        the environment of a process that runs over that graph, with the preload in it
 *     command(args, { firmwareDir })   runs `node bin/tapestry.js <args>` and resolves its answer's data; it rejects
 *                                      when the command refuses or fails. The environment names firmwareDir, or
 *                                      firmware/active, as the firmware the instance carries
 *     graph(), putGraph(state)         the graph as it is, and another in its place
 *     node(address)                    one node of the graph
 *     withoutList(state)               a copy of a graph with no installed-firmware list
 *   }
 *   twoFirmwares(world) → { full, older, element, reference }: firmware/active installed by its own command, then one
 *     without one of its relays. full is the graph after the first. older is the graph after the second, whose list
 *     leaves out the relay's node, at `element`; the node stays in the graph and is made a relay again by graph
 *     add-to-concept, as an owner would. reference is another author's node that the full list names. `temps`, when
 *     given, gets the folder it makes
 * The assistant's key is a real encrypted one, made for this instance alone, so a backup of it can be restored.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const LF = require('./lifecycleFakes');
const CG = require('./cypherGraphFake');
const SF = require('./seedFirmwareFixtures');

const ROOT = path.resolve(__dirname, '..', '..');
const COMMAND_MS = 180000;

async function makeInstallWorld(dir, { owner, admins = [] }) {
  const instance = await LF.makeInstance(dir, { owner, admins, graph: LF.nodeGraph({ schema: LF.migratedSchema() }) });
  const assistant = instance.identity.pubkey;
  const graphFile = path.join(instance.dir, 'graph.json');
  CG.writeState(graphFile, { nodes: [], rels: [], nextEid: 1, log: [] });
  const active = fs.realpathSync(path.join(ROOT, 'firmware/active'));
  const env = { ...instance.env, TAPESTRY_FIRMWARE_DIR: active };

  const overGraph = {
    ...env,
    TAPESTRY_TEST_GRAPH: graphFile,
    TAPESTRY_TEST_SYSTEM: instance.state,
    NODE_OPTIONS: `--require ${JSON.stringify(path.join(__dirname, 'lifecycleCommandPreload.js'))}`,
  };

  const command = (args, { firmwareDir = active } = {}) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'bin/tapestry.js'), ...args], {
      cwd: ROOT,
      env: { ...overGraph, TAPESTRY_FIRMWARE_DIR: firmwareDir },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    let late = false;
    const timer = setTimeout(() => { late = true; child.kill('SIGKILL'); }, COMMAND_MS);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      let body = null;
      try { body = JSON.parse(out); } catch { /* said below */ }
      if (code === 0 && body && body.success === true) resolve(body.data);
      else reject(new Error(`tapestry ${args.join(' ')} ${late ? `was still running after ${COMMAND_MS / 1000} s and was killed` : signal ? `was ended by ${signal}` : `exited ${code}`}: ${out.slice(-800)} ${err.slice(-800)}`));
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
  return { env, overGraph, graphFile, assistant, command, graph, putGraph, node, withoutList };
}

async function twoFirmwares(world, { temps = [] } = {}) {
  const olderDir = SF.copyFirmware({ 'concepts/nostr-relay/elements/dcosl-brainstorm-world.json': null });
  temps.push(path.dirname(olderDir));
  const listNow = () => {
    const g = world.graph();
    const list = g.nodes.find((n) => n.props.uuid === `39999:${world.assistant}:installed-firmware`);
    const tag = g.rels.filter((r) => r.from === list.eid && r.type === 'HAS_TAG').map((r) => g.nodes.find((n) => n.eid === r.to)).find((n) => n.props.type === 'json');
    return JSON.parse(tag.props.value);
  };
  const names = (list) => new Set(list.graph.nodes.map((n) => n.slug));
  await world.command(['lifecycle', 'seed-firmware']);
  const full = world.graph();
  const fullList = listNow();
  await world.command(['lifecycle', 'seed-firmware'], { firmwareDir: olderDir });
  const olderNames = names(listNow());
  const only = [...names(fullList)].filter((a) => !olderNames.has(a) && world.node(a));
  if (only.length !== 1) throw new Error(`one node of the graph must be named by the full list alone; got ${JSON.stringify(only)}`);
  const keyOf = (address) => world.node(address).props.tapestryKey;
  await world.command(['graph', 'add-to-concept', '--node', keyOf(only[0]), '--concept', keyOf(`39998:${world.assistant}:nostr-relay`)]);
  const reference = fullList.installedFirmware.references.find((a) => a.split(':')[1] !== world.assistant && world.node(a));
  if (!reference) throw new Error(`the full list must name another author's node; got ${JSON.stringify(fullList.installedFirmware.references)}`);
  return { full, older: world.graph(), element: only[0], reference };
}

module.exports = { makeInstallWorld, twoFirmwares };
