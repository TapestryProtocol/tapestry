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

test('HK2: no graph operation, rule or import reads nodes by tapestryKey alone without a label', () => {
  const dirs = ['src/operations/catalog/graph', 'src/operations/catalog/rules', 'src/operations/catalog/import', 'src/operations/catalog/export', 'src/operations/rules'];
  const found = [];
  for (const dir of dirs) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => x.endsWith('.js'))) {
      const text = oneLine(fs.readFileSync(path.join(ROOT, dir, f), 'utf8'));
      for (const m of text.matchAll(/MATCH \((\w+)\) WHERE \1\.tapestryKey (?:IN|=) |MATCH \((\w+) \{tapestryKey: /g)) found.push(`${dir}/${f}: ${text.slice(m.index, m.index + 60)}`);
    }
  }
  assert(found.length === 0, `none; got ${show(found)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
