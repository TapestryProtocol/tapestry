'use strict';
/**
 * A preload (NODE_OPTIONS=--require) that lets the real command, `node bin/tapestry.js lifecycle …`, and the detached
 * job it starts (src/operations/catalog/lifecycle/_worker.js, which inherits the environment) run over a graph kept in a
 * file, in processes of their own, while an instance's server runs over the same file in another. Before anything loads
 * them it replaces three modules, and nothing above them:
 *   src/operations/graph.js                          test/helpers/cypherGraphFake.js's fakeGraph over the graph's file
 *   src/lib/neo4j-driver.js                          the same graph, through runCypher, streamCypher and writeCypher
 *   src/operations/catalog/lifecycle/_system.js      test/helpers/lifecycleFakes.js's fakeSystem, whose database is that
 *                                                    graph: its dump holds the graph's nodes and relationships, and its
 *                                                    load puts a dump's in the graph's file
 * TAPESTRY_TEST_GRAPH names the graph's file and TAPESTRY_TEST_SYSTEM the fake system's. Without the first it does
 * nothing. test/helpers/installWorld.js makes both files and the environment. It opens no Neo4j and no network.
 */

const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const graphFile = process.env.TAPESTRY_TEST_GRAPH;
const systemFile = process.env.TAPESTRY_TEST_SYSTEM;

function replace(rel, exports) {
  const file = path.join(ROOT, rel);
  require.cache[file] = { id: file, filename: file, loaded: true, children: [], paths: [], exports };
}

function readAll(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', (c) => chunks.push(Buffer.from(c)));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

/** fakeSystem over the shared graph: before each call its own graph is made again from the shared one. */
function sharedSystem(CG, LF) {
  const fake = LF.fakeSystem(systemFile);
  const sync = () => {
    const g = CG.readState(graphFile);
    const s = LF.readState(systemFile);
    const tagged = new Map();
    for (const r of g.rels) if (r.type === 'HAS_TAG') tagged.set(r.from, (tagged.get(r.from) || 0) + 1);
    s.graph = LF.nodeGraph({
      tx: s.graph.tx,
      schema: s.graph.schema,
      relationships: g.rels.length,
      concepts: g,
      nodes: g.nodes.map((n) => ({ labels: n.labels, key: n.props.tapestryKey || null, id: n.props.id || null, uuid: n.props.uuid || null, tags: tagged.get(n.eid) || 0 })),
    });
    LF.writeState(systemFile, s);
    return { g, s };
  };
  return {
    ...fake,
    async cypher(query, params, opts) { sync(); return fake.cypher(query, params, opts); },
    async cypherEach(query, params, onRow) { for (const row of await this.cypher(query, params)) onRow(row); },
    async neo4jAdmin(args, opts = {}) {
      const a = [].concat(args || []).map(String);
      const { g, s } = sync();
      if (a.includes('dump')) {
        if (s.online) return { code: 1, stdout: '', stderr: 'It is not possible to dump a database that is mounted in a running Neo4j server.' };
        const bytes = Buffer.from(LF.DUMP_MAGIC + JSON.stringify({ tx: s.graph.tx, schema: s.graph.schema, shared: { nodes: g.nodes, rels: g.rels, nextEid: g.nextEid } }));
        await new Promise((resolve, reject) => opts.stdout.write(bytes, (err) => (err ? reject(err) : resolve())));
        return { code: 0, stdout: '', stderr: '' };
      }
      if (a.includes('load') && !a.includes('--info')) {
        const dump = LF.parseFakeDump(await readAll(opts.stdin));
        if (s.online || !dump) return { code: 1, stdout: '', stderr: s.online ? 'It is not possible to replace a database that is mounted in a running Neo4j server.' : 'Unknown frame descriptor' };
        CG.writeState(graphFile, { ...g, ...dump.shared });
        LF.writeState(systemFile, { ...s, graph: LF.nodeGraph({ tx: dump.tx, schema: dump.schema }) });
        return { code: 0, stdout: 'Done.', stderr: '' };
      }
      return fake.neo4jAdmin(args, opts);
    },
  };
}

if (graphFile) {
  const CG = require('./cypherGraphFake');
  const LF = require('./lifecycleFakes');
  const statement = (write) => async (cypher, params) => {
    const s = CG.readState(graphFile);
    const { rows } = CG.exec(s, cypher, params || {}, { write });
    if (write) CG.writeState(graphFile, s);
    return rows;
  };
  replace('src/operations/graph.js', CG.fakeGraph(graphFile));
  replace('src/lib/neo4j-driver.js', {
    runCypher: statement(false),
    writeCypher: statement(true),
    streamCypher: async (cypher, params, onRow) => { for (const row of await statement(false)(cypher, params)) onRow(row); },
    getDriver: () => { throw new Error('lifecycleCommandPreload: there is no driver in a test run'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });
  replace('src/operations/catalog/lifecycle/_system.js', sharedSystem(CG, LF));
}
