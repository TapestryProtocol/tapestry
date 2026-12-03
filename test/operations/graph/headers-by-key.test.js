'use strict';
/**
 * The read of concept headers by tapestryKey names the label its index is on — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md (AC3)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.test-plan.md
 *
 * Stack-free. Neo4j plans a scan of every node for a read of tapestryKey that names no label: the uniqueness rule
 * tapestry_key, which indexes it, is on TapestryNode (BIBLE §6).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: the read of concept headers by key');

const K = () => require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
const oneLine = (q) => String(q).replace(/\s+/g, ' ').trim();

test('HK1: headersByKey reads the headers from the nodes labelled TapestryNode', async () => {
  const sent = [];
  const rows = [{ key: 'k1', uuid: '39998:aa:dog', name: 'dog', author: 'aa', hasLetter: true, type: 'slug', value: 'dog', value1: null }];
  const got = await K().headersByKey(async (q, params) => { sent.push([oneLine(q), params]); return rows; }, ['k1']);
  assert(sent.length === 1 && /^MATCH \(h:TapestryNode\) WHERE h\.tapestryKey IN \$keys /.test(sent[0][0]) && show(sent[0][1]) === show({ keys: ['k1'] }), `one read, of TapestryNode by key; got ${show(sent)}`);
  assert(got.length === 1 && got[0].key === 'k1' && got[0].slug === 'dog', `it answers what it did; got ${show(got)}`);
  assert((await K().headersByKey(async () => { throw new Error('asked'); }, [])).length === 0, 'and asks nothing for no keys');
});

test('HK2: no statement of the graph, rules, import or export operations, or of a rule, matches a node by tapestryKey without a label', () => {
  // Two ways to write one: the key in the node's braces, or anywhere in the WHERE that follows its MATCH.
  const BARE = /MATCH \((\w+)\) WHERE (?:(?!\b(?:MATCH|RETURN|WITH|MERGE|SET|DELETE|CALL)\b).)*?\b\1\.tapestryKey (?:IN|=) |MATCH \(\w* ?\{ ?tapestryKey:/g;
  const found = (text) => [...oneLine(text).matchAll(BARE)].map((m) => m[0].slice(0, 80));
  for (const bad of ['MATCH (h) WHERE h.tapestryKey IN $keys', 'MATCH (h)\n WHERE h.name = $n AND h.tapestryKey = $key', 'MATCH (h {tapestryKey: $key})']) assert(found(bad).length === 1, `it finds ${show(bad)}`);
  for (const good of ['MATCH (h:TapestryNode) WHERE h.tapestryKey IN $keys', 'MATCH (h:TapestryNode {tapestryKey: $key})', 'MATCH (h) WHERE h.uuid = $u RETURN h.tapestryKey AS key']) assert(found(good).length === 0, `it passes ${show(good)}`);
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}/${e.name}`);
      else if (e.name.endsWith('.js')) files.push(`${dir}/${e.name}`);
    }
  };
  for (const dir of ['src/operations/catalog/graph', 'src/operations/catalog/rules', 'src/operations/catalog/import', 'src/operations/catalog/export', 'src/operations/rules']) walk(dir);
  const hits = files.flatMap((f) => found(fs.readFileSync(path.join(ROOT, f), 'utf8')).map((x) => `${f}: ${x}`));
  assert(files.length > 50 && hits.length === 0, `none in ${files.length} files; got ${show(hits)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
