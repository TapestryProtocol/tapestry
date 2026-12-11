'use strict';
/**
 * The graphs story graph-operations-first-slice #124's suite shares (the writes outside the write path; ADR
 * graph-operations-first-slice/0124). Its test plan,
 * engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.test-plan.md, says what each
 * test holds. Every statement runs on the Cypher engine (test/helpers/cypherEngine.js, through cypherGraphFake.js).
 *
 * The assistant is importFixtures' KEYS.ta and the owner its KEYS.ownerSigner, as export nostr's suites have them
 * (exportFixtures.js), so one graph serves import nostr's runs (runImport) and export nostr's (runExport): export signs
 * with the assistant's key, and the guard finds the instance's own concepts by the assistant's pubkey.
 *
 * world() → Promise<{ state, ownEvents, k, addr }>, built once a process and kept in memory. It starts from
 * exportFixtures' firmwareOnly() (firmware's fourteen concepts as an install leaves them, their letters in the own
 * relay), and then the REAL graph operations, as the owner, make:
 *   create-concept    protected, ruling, toy, ball, shelf
 *   link-set          ball's superset under toy's: ball is toy's subconcept
 *   add-to-concept    toy's header into protected: toy is marked, so toy and ball are protected
 *   create-element    the rulings: toyRuling (concepts [toy]), ballRuling ([ball]), shelfRuling ([shelf]); the
 *                     elements teddy (toy), red (ball) and oak (shelf), Oak's description a markdown link to Teddy, [Teddy](tapestry:<key>)
 * k names each concept as create-concept answered it (k.toy.conceptHeader, k.toy.nodes.superset …) and each ruling's
 * and element's tapestryKey (k.toyRuling, k.teddy …); addr the address (uuid) of each header and element by the same
 * names (addr.toy, addr.teddy …).
 *
 * plain() → the same firmware with shelf and Oak alone, and neither a protected nor a ruling concept.
 *
 * Readers: nodeByKey, isOwnRead (the guard's first read, protected.js's OWN_READ, in a graph log entry of either kind),
 * statements(state) (every statement the state's log holds, as { call, query }), entriesOf (the stored change entries,
 * changes parsed).
 */

const path = require('path');
const S = require('./graphOpsSuite');
const F = require('./importFixtures');
const X = require('./exportFixtures');
const CG = require('./cypherGraphFake');

const copy = (x) => JSON.parse(JSON.stringify(x));
const { op } = X;

function setup(a, id, what) {
  const r = a.req(id);
  if (!(r.status === 200 && r.body && r.body.success === true)) throw new Error(`the suite's setup failed at ${what} (${id}), which is test/helpers/outsideWritePathGraph.js's, not the feature's: ${r.status} ${S.show(r.body).slice(0, 700)}`);
  return r.body.data;
}

const element = (concept, name, fields = {}) => ({ concept, name, fields: { description: `the ${name}`, ...fields } });

async function build(withControls) {
  const { state, ownEvents } = X.firmwareOnly();
  const dir = S.tmp('outside-write-path-world-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, state);
  const names = withControls ? ['protected', 'ruling', 'toy', 'ball', 'shelf'] : ['shelf'];
  const k = {};
  let a = X.runOps(file, names.map((n) => op(n, 'create-concept', { name: n })));
  for (const n of names) k[n] = setup(a, n, 'graph create-concept').concept;
  const steps = [];
  if (withControls) {
    steps.push(
      op('link', 'link-set', { set: k.ball.nodes.superset, parent: k.toy.nodes.superset }),
      op('mark', 'add-to-concept', { node: k.toy.conceptHeader, concept: k.protected.conceptHeader, fields: { description: 'the owner keeps it' } }),
      op('toyRuling', 'create-element', element(k.ruling.conceptHeader, 'toy ruling', { concepts: [k.toy.conceptHeader] })),
      op('ballRuling', 'create-element', element(k.ruling.conceptHeader, 'ball ruling', { concepts: [k.ball.conceptHeader] })),
      op('shelfRuling', 'create-element', element(k.ruling.conceptHeader, 'shelf ruling', { concepts: [k.shelf.conceptHeader] })),
      op('teddy', 'create-element', element(k.toy.conceptHeader, 'Teddy')),
      op('red', 'create-element', element(k.ball.conceptHeader, 'Red')),
    );
  }
  steps.push(op('oak', 'create-element', element(k.shelf.conceptHeader, 'Oak')));
  a = X.runOps(file, steps);
  const made = withControls ? ['toyRuling', 'ballRuling', 'shelfRuling', 'teddy', 'red', 'oak'] : ['oak'];
  for (const n of made) k[n] = setup(a, n, 'graph create-element').element.tapestryKey;
  if (withControls) {
    a = X.runOps(file, [op('oakLink', 'update-node', { node: k.oak, fields: { description: `beside [Teddy](tapestry:${k.teddy})` } })]);
    setup(a, 'oakLink', 'graph update-node');
  }
  const s = CG.readState(file);
  const addr = {};
  for (const n of names) addr[n] = nodeByKey(s, k[n].conceptHeader).props.uuid;
  for (const n of made) addr[n] = nodeByKey(s, k[n]).props.uuid;
  return { state: { ...s, log: [] }, ownEvents, k, addr };
}

let WORLD = null;
let PLAIN = null;
async function world() {
  if (!WORLD) WORLD = build(true).catch((e) => { WORLD = null; throw e; });
  return copy(await WORLD);
}
async function plain() {
  if (!PLAIN) PLAIN = build(false).catch((e) => { PLAIN = null; throw e; });
  return copy(await PLAIN);
}

const nodeByKey = (s, key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
const oneLine = (q) => String(q || '').replace(/\s+/g, ' ').trim();
/** The guard's first read, in a log entry of a transaction (tx.read) or of a read outside one (read). */
function isOwnRead(x) {
  if (!x || (x.call !== 'tx.read' && x.call !== 'read')) return false;
  const q = oneLine(x.query);
  return q.length >= 40 && oneLine(require(path.join(S.ROOT, 'src/operations/protected.js')).OWN_READ).startsWith(q);
}
/** Every statement in a state's log, in order: { call, query }. */
const statements = (s) => (s.log || []).filter((x) => ['read', 'tx.read', 'tx.run'].includes(x.call)).map((x) => ({ call: x.call, query: x.query }));
const entriesOf = (s) => S.entriesOf(s);

module.exports = { world, plain, element, nodeByKey, isOwnRead, statements, entriesOf, OWNER: X.OWNER, TA: X.TA };
