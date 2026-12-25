'use strict';
/**
 * What is made in the app is numbered in the weft `local`, and comes out as local.weft (ADR fibercode-v2/0003). Over the
 * tapestry-fiber stand-up, inside its container, as a local caller:
 *   docker exec -i tapestry-fiber node - < test/fiber/local.e2e.js
 * It makes a teapot concept with two elements, a set, a property and a link of a type of its own, exports local.weft, and
 * leaves them all. It prints the file's head. KEEP=<path> also writes the file there, inside the container.
 */
if (process.env.TAPESTRY_FIRMWARE !== 'v2') { console.error('not a firmware v2 instance: nothing run'); process.exit(2); }
const ROOT = '/usr/local/lib/node_modules/brainstorm';
const fibercode = require(`${ROOT}/src/firmware/v2/fibercode`);
const API = 'http://127.0.0.1:7778/api';
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(JSON.stringify(got)).slice(0, 900)}`}`); };
const ask = async (path, body) => (await fetch(`${API}/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const op = async (name, body) => { const r = await ask(`tapestry/${name}`, body); check(name, r.success === true, r); return r.data; };
const rows = async (cypher) => (await ask('neo4j/query', { cypher })).data;
const LOCAL = /^local#7\d{5}$/;

(async () => {
  const pot = (await op('graph/create-concept', { name: 'teapot' })).concept;
  const make = async (concept, name, more) => (await op('graph/create-element', { concept, name, ...more })).element.tapestryKey;
  const betty = await make(pot.conceptHeader, 'Brown Betty');
  const gong = await make(pot.conceptHeader, 'Gongfu pot');
  const type = await make('99001', 'pours better than', { fields: { alias: 'POURS_BETTER_THAN' } });
  const set = (await op('graph/create-set', { parent: pot.nodes.superset, name: 'clay teapots' })).set.tapestryKey;
  await op('graph/add-relationship', { from: gong, to: betty, type: 'POURS_BETTER_THAN' });
  await op('graph/add-property', { concept: pot.conceptHeader, name: 'glaze', type: 'string' });
  const batch = await op('graph/batch', { steps: [{ op: 'create-element', as: 'kyusu', inputs: { concept: pot.conceptHeader, name: 'Kyusu' } }, { op: 'add-relationship', inputs: { from: { ref: 'kyusu' }, to: betty, type: 'POURS_BETTER_THAN' } }] });
  const made = [...Object.values(pot.nodes), betty, gong, type, set];
  check(`every key is local's: ${made.join(' ')}`, made.every((k) => LOCAL.test(k)) && /local#7\d{5}/.test(JSON.stringify(batch)), made);

  const seen = await op(`graph/describe-node?node=${encodeURIComponent(betty)}`);
  check('a node is read by its number', JSON.stringify(seen).includes('Brown Betty'), seen);

  const keys = await rows("MATCH (n) RETURN count(n) AS nodes, sum(CASE WHEN n.tapestryKey =~ '([a-z][a-z0-9-]*#)?[1-9][0-9]*' THEN 0 ELSE 1 END) AS others, sum(CASE WHEN n:TapestryNode THEN 0 ELSE 1 END) AS unlabelled");
  check(`no node has any other key: ${JSON.stringify(keys)}`, Number(keys[0].others) === 0 && Number(keys[0].nodes) > 0 && Number(keys[0].unlabelled) === 0, keys);
  console.log(`info  by weft: ${JSON.stringify(await rows("MATCH (n:TapestryNode) WITH CASE WHEN n.tapestryKey CONTAINS '#' THEN split(n.tapestryKey, '#')[0] ELSE 'warp' END AS weft RETURN weft, count(*) AS nodes ORDER BY weft"))}`);
  const wire = await op('rules/check-wire');
  check(`the graph is tight: ${wire.nodes} nodes, ${wire.triples} links`, wire.tight, wire.brokenEnds);

  const file = await op('lifecycle/export-local', {});
  const again = await op('lifecycle/export-local', {});
  check('exported again, it is the same file and version', again.text === file.text && again.version === file.version && again.changed === false, { ...again, text: undefined });
  const read = await fibercode.read(file.text);
  check("fibercode's reader takes it, and writes the same bytes", fibercode.write(read.nodes, read.triples, read.weft) === file.text);
  // Fibercode's own weaver and check wire, over the files it sits on, as the instance exports them.
  const { weave } = await import(`${ROOT}/src/firmware/v2/fibercode/js/weave.mjs`);
  const { check: judge } = await import(`${ROOT}/src/firmware/v2/fibercode/js/checkwire.mjs`);
  const loaded = (await op('lifecycle/list-wefts')).wefts.filter((w) => !w.own);
  const beneath = [];
  for (const w of loaded) beneath.push((await ask(`tapestry/lifecycle/export-weft?weft=${w.name}`)).data.text);
  const whole = weave((await ask('tapestry/lifecycle/export-weft')).data.text, [...beneath, file.text]);
  const ends = judge([...whole.nodes.keys()], whole.triples, require('fs').readFileSync(`${ROOT}/src/firmware/v2/fibercode/checkwire/rules.dl`, 'utf8'));
  check(`woven by fibercode with ${loaded.map((w) => w.name).join(', ')}, it is tight: ${whole.nodes.size} nodes, ${whole.triples.length} triples`, ends.length === 0, ends);
  console.log(`info  ${file.file}: ${file.nodes} nodes, ${file.triples} triples, sha256 ${file.sha256}; left out: ${file.leftOut} links, ${JSON.stringify(file.leftNodes)}, ${JSON.stringify(file.sharesBlock)}`);
  console.log(file.text.split('\n').slice(0, 12).join('\n'));
  if (process.env.KEEP) require('fs').writeFileSync(process.env.KEEP, file.text);
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
