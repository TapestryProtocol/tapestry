'use strict';
/**
 * rules check-brain on a fresh install of the active firmware, and what each rule does with the nodes the install
 * leaves for firmware's set links (story graph-operations-first-slice #118). It runs on the throwaway container of
 * scripts/measure/list-misfits/, with that folder's env.js, and never touches a running instance:
 *
 *   MEASURE_CONTAINER=<name> MEASURE_PORT=<port> bash scripts/measure/list-misfits/container.sh start
 *   MEASURE_PORT=<port> MEASURE_DIR=<scratch> node scripts/measure/check-brain/fresh-install.js
 *   MEASURE_CONTAINER=<name> bash scripts/measure/list-misfits/container.sh stop
 *
 * On a new, empty container it applies the schema as setup.js does, runs lifecycle seed-firmware once, and then:
 *   1. finds the set-link nodes: each TapestryNode, not a Set, holding the nodeFrom, nodeTo and relationshipType tags,
 *      and says for each whether K.isFirmwareSetLink and K.isFirmwareNode hold;
 *   2. runs rules check-brain over the whole graph, page by page at limit 200, and counts each rule's findings by code,
 *      and the findings whose node is a set-link node;
 *   3. for each rule that can run, scans its items over the whole graph and judges the set-link nodes among them with
 *      the rule's own violations(), so it says which rules read one and what each answers.
 * It prints the summary and writes it to check-brain-fresh-install.json in the scratch folder. On a graph that isn't
 * empty it stops before it writes anything.
 */

const E = require('../list-misfits/env');
const fs = require('fs');
const path = require('path');

(async () => {
  const db = E.cypher();
  const [{ nodes: before }] = await db.run('MATCH (n) RETURN count(n) AS nodes');
  if (Number(before) !== 0) throw new Error(`the graph on port ${E.PORT} holds ${before} nodes; this measures a fresh install, so start a new container`);

  const schema = require(path.join(E.ROOT, 'scripts/run-from-checkout/schema.js'));
  const statements = schema.readStatements(fs.readFileSync(path.join(E.ROOT, 'setup/neo4jConstraintsAndIndexes.sh'), 'utf8'));
  await schema.applySchema({ run: (c) => db.run(c) }, statements);
  await db.run('CREATE CONSTRAINT tapestry_key IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE');
  await db.run('CREATE INDEX tapestry_node_uuid IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)');
  await db.run('CREATE INDEX graph_change_at IF NOT EXISTS FOR (c:GraphChange) ON (c.at)');
  await db.run('CREATE INDEX graph_change_by IF NOT EXISTS FOR (c:GraphChange) ON (c.byPubkey)');
  await db.run('CALL db.awaitIndexes(300)');

  const seeded = await E.call('lifecycle', 'seed-firmware', {});
  if (seeded.status !== 200) throw new Error(`lifecycle seed-firmware answered ${seeded.status}: ${JSON.stringify(seeded.body).slice(0, 400)}`);
  const install = seeded.body.data;
  const [{ nodes, links }] = await db.run('MATCH (n) WITH count(n) AS nodes MATCH ()-[r]->() RETURN nodes, count(r) AS links');

  // 1. The set-link nodes, found by their shape, and the marks the graph operations give each.
  const K = require(path.join(E.ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const letters = await db.run(`MATCH (n:TapestryNode) WHERE NOT n:Set AND NOT n:GraphChange AND NOT n:NostrEventTag
      AND EXISTS { MATCH (n)-[:HAS_TAG]->(a:NostrEventTag {type: 'nodeFrom'}) }
      AND EXISTS { MATCH (n)-[:HAS_TAG]->(b:NostrEventTag {type: 'nodeTo'}) }
      AND EXISTS { MATCH (n)-[:HAS_TAG]->(c:NostrEventTag {type: 'relationshipType'}) }
    RETURN n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name, n.uuid AS address, n.pubkey AS author,
      n.cameFrom AS cameFrom, n.installed AS installed ORDER BY key`);
  const setLinks = letters.map((r) => ({
    key: r.key,
    name: r.name,
    isFirmwareSetLink: K.isFirmwareSetLink({ author: r.author, cameFrom: r.cameFrom, installed: r.installed, relationshipLetter: true }),
    isFirmwareNode: K.isFirmwareNode(r.address),
  }));
  const linkKeys = new Set(setLinks.map((l) => l.key));

  // 2. rules check-brain over the whole graph, every page.
  const pages = [];
  const findings = [];
  let cursor;
  let last = null;
  do {
    const r = await E.call('rules', 'check-brain', cursor ? { scope: 'graph', limit: 200, cursor } : { scope: 'graph', limit: 200 });
    if (r.status !== 200) throw new Error(`rules check-brain answered ${r.status}: ${JSON.stringify(r.body).slice(0, 400)}`);
    const d = r.body.data;
    pages.push({ stopped: d.stopped, violations: d.violations.length });
    findings.push(...d.violations);
    cursor = d.cursor;
    last = d;
  } while (cursor);
  const byRule = {};
  for (const f of findings) {
    const r = byRule[f.rule] || (byRule[f.rule] = { findings: 0, codes: {}, onSetLinks: 0 });
    r.findings++;
    r.codes[f.code] = (r.codes[f.code] || 0) + 1;
    if (f.node && linkKeys.has(f.node.tapestryKey)) r.onSetLinks++;
  }

  // 3. Each rule's own items over the whole graph, and its answer for the set-link nodes among them.
  const graph = require(path.join(E.ROOT, 'src/operations/graph.js'));
  const B = require(path.join(E.ROOT, 'src/operations/brain-rules'));
  const read = (c, p) => graph.read(c, p);
  const scope = { kind: 'graph' };
  const reached = {};
  for (const entry of B.RULES) {
    if (!entry.rule) { reached[entry.name] = { ran: false, why: 'not-built' }; continue; }
    const why = await entry.canRun(read, scope);
    if (why) { reached[entry.name] = { ran: false, why }; continue; }
    const items = await entry.rule.scan(read, scope, null);
    const ofLinks = items.filter((i) => i && typeof i.node === 'string' && linkKeys.has(i.node));
    const answers = ofLinks.length ? await entry.rule.violations(ofLinks, read) : [];
    reached[entry.name] = {
      ran: true,
      items: items.length,
      itemKind: items.length && typeof items[0].node === 'string' ? 'node' : Object.keys(items[0] || {}).join(',') || null,
      setLinkItems: ofLinks.length,
      findingsOnThem: answers.filter((a) => !a.unjudged).map((a) => a.code),
      unjudgedOnThem: answers.filter((a) => a.unjudged).reduce((o, a) => ({ ...o, [a.code]: (o[a.code] || 0) + 1 }), {}),
    };
  }

  const summary = {
    at: new Date().toISOString(),
    install: { counts: install && install.counts, nodes: Number(nodes), links: Number(links), rulesCheck: install && install.rulesCheck && { findings: install.rulesCheck.findings, judged: install.rulesCheck.judged } },
    setLinks: { count: setLinks.length, marked: setLinks.filter((l) => l.isFirmwareSetLink).length, byAddress: setLinks.filter((l) => l.isFirmwareNode).length, names: setLinks.map((l) => l.name) },
    checkBrain: { calls: pages.length, stopped: pages.map((p) => p.stopped), rules: last.rules, judged: last.judged, found: last.found, notJudged: last.notJudged, notRun: last.notRun, complete: last.complete, byRule },
    reached,
  };
  fs.writeFileSync(path.join(E.DIR, 'check-brain-fresh-install.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary, null, 1));
  await db.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
