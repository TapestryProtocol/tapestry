'use strict';
/**
 * Steps 3 and 4's start (ADR graph-operations-first-slice/0091 Decision 6): the schema, firmware, and the prototype the
 * synthetic graph is copied from.
 *
 *   node scripts/measure/list-misfits/setup.js
 *
 * Applies setup/neo4jConstraintsAndIndexes.sh's statements through scripts/run-from-checkout/schema.js, then by hand
 * the tapestry_key uniqueness rule and the tapestry_node_uuid, graph_change_at and graph_change_by indexes, as the
 * migrations make them; runs lifecycle seed-firmware; makes proto with graph create-concept and Proto One with graph
 * create-element; and writes their header, superset, JSON schema node and element, with their tags, to proto.json in
 * the scratch folder, for gen.js to copy.
 */

const E = require('./env');
const fs = require('fs');
const path = require('path');

(async () => {
  const db = E.cypher();
  const schema = require(path.join(E.ROOT, 'scripts/run-from-checkout/schema.js'));
  const statements = schema.readStatements(fs.readFileSync(path.join(E.ROOT, 'setup/neo4jConstraintsAndIndexes.sh'), 'utf8'));
  await schema.applySchema({ run: (c) => db.run(c) }, statements);
  await db.run('CREATE CONSTRAINT tapestry_key IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE');
  await db.run('CREATE INDEX tapestry_node_uuid IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)');
  await db.run('CREATE INDEX graph_change_at IF NOT EXISTS FOR (c:GraphChange) ON (c.at)');
  await db.run('CREATE INDEX graph_change_by IF NOT EXISTS FOR (c:GraphChange) ON (c.byPubkey)');
  await db.run('CALL db.awaitIndexes(300)');
  console.log('schema statements', statements.length, 'and four by hand');

  const t = Date.now();
  const seeded = await E.call('lifecycle', 'seed-firmware', {});
  if (seeded.status !== 200) throw new Error(`lifecycle seed-firmware answered ${seeded.status}: ${JSON.stringify(seeded.body).slice(0, 400)}`);
  console.log('seed-firmware', Date.now() - t, 'ms');

  const concept = await E.call('graph', 'create-concept', { name: 'proto' });
  if (concept.status !== 200) throw new Error(`graph create-concept answered ${concept.status}: ${JSON.stringify(concept.body).slice(0, 400)}`);
  const element = await E.call('graph', 'create-element', { concept: concept.body.data.concept.conceptHeader, name: 'Proto One', fields: { description: 'one' } });
  if (element.status !== 200) throw new Error(`graph create-element answered ${element.status}: ${JSON.stringify(element.body).slice(0, 400)}`);

  const proto = {};
  for (const [k, name] of [['header', 'proto'], ['superset', 'superset for the concept of protos'], ['schema', 'JSON schema for the concept of protos'], ['element', 'Proto One']]) {
    const rows = await db.run('MATCH (n:TapestryNode {name: $name}) OPTIONAL MATCH (n)-[:HAS_TAG]->(t) RETURN labels(n) AS labels, properties(n) AS props, collect(properties(t)) AS tags', { name });
    if (!rows.length) throw new Error(`no node named ${name}`);
    proto[k] = rows[0];
  }
  fs.writeFileSync(path.join(E.DIR, 'proto.json'), JSON.stringify(proto, null, 1));
  console.log(await db.run('MATCH (n) RETURN count(n) AS nodes'), await db.run('MATCH ()-[r]->() RETURN count(r) AS links'));
  await db.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
