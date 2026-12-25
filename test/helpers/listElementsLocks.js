'use strict';
/**
 * What the two suites of list-elements' lock reasons share (story concept-sets-workspace #2):
 * test/operations/graph/list-elements-lock-reasons.test.js (LR1 to LR11) and
 * list-elements-lock-reasons-one-concept.test.js (LR12). The requests they send, how they read an answer, the settings
 * file with the owner's firmware safety switch, and the concepts of the seeded graph the installed-firmware record is
 * placed in.
 */

const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const ROUTE = '/api/tapestry/graph/list-elements';

/** A settings file of the run's own: the admin, and the owner's firmware safety switch. */
function settingsFile(mode) {
  const f = path.join(tmp('list-elements-lock-reasons-settings-'), 'settings.json');
  fs.writeFileSync(f, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
  return f;
}

const q = (params) => {
  const u = new URLSearchParams();
  for (const [key, v] of Object.entries(params)) if (v !== undefined) u.set(key, String(v));
  return `${ROUTE}?${u.toString()}`;
};
const le = (id, params) => ({ id, method: 'GET', url: q(params), caller: 'owner' });
const rm = (id, node, concept, set) => ({ id, method: 'POST', url: '/api/tapestry/graph/remove-from-concept', caller: 'owner', body: { node, concept, set, dryRun: true } });

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.elements), `${id} answers { elements, … }; got ${show(d).slice(0, 600)}`);
  return d;
}
const codeOf = (x) => (x.status === 200 ? null : (x.body && x.body.code) || `status ${x.status}`);

/** The seeded graph's node at an address, no tag. */
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag'));

/**
 * The seeded graph's concepts the record is placed in, each with its superset: every one with a superset but graph and
 * word, which hold it already, and those whose elements another operation makes → [{ ch, sup }].
 */
function sweptConcepts(st) {
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_elements.js'));
  const elsewhereSlugs = new Set(Object.keys(X.MADE_ELSEWHERE));
  const byEid = new Map(st.nodes.map((n) => [n.eid, n]));
  const out = [];
  for (const r of st.rels.filter((x) => x.type === 'IS_THE_CONCEPT_FOR')) {
    const ch = byEid.get(r.from);
    const sup = byEid.get(r.to);
    if (!ch || !sup || !ch.props || !sup.props || !ch.props.tapestryKey || !sup.props.tapestryKey) continue;
    const slug = String(ch.props.uuid || '').split(':').slice(2).join(':');
    if (slug === 'graph' || slug === 'word' || elsewhereSlugs.has(slug)) continue;
    out.push({ ch, sup });
  }
  return out;
}

module.exports = { ROUTE, settingsFile, le, rm, ok, codeOf, nodeAt, sweptConcepts };
