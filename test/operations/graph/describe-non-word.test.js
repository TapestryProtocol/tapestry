'use strict';
/**
 * graph describe-non-word: detailed read for non-word nodes (tag node, change entry, person node, placeholder)
 * and clean classification for words / outside-every-concept nodes.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.test-plan.md (DNW1-DNW8)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher'.
 *
 * EXPECTED NOW (pre-implementation): DNW1 to DNW8 FAIL because src/operations/catalog/graph/describe-non-word.js
 * does not exist yet.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-non-word');

const NAME = 'describe-non-word';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-nodes/0002';

const UUID_PREFIX = '00000000-0000-4000-8000-';
const uk = (n) => `${UUID_PREFIX}${String(n).padStart(12, '0')}`;

function needDecl() {
  if (!fs.existsSync(DECL)) {
    throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
  }
}

const get = (id, params = {}, caller = 'owner') => {
  const qs = new URLSearchParams(params).toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && d.node && typeof d.kind === 'string' && d.pov, `${id} answers { node, kind, workedOutName, pov }; got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code,
    `${id}: want ${status}/${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input) assert(x.body.input === input, `${id}: want input=${input}; got ${show(x.body)}`);
}

function buildSeed() {
  const st = emptyState();
  const addNode = (labels, props) => {
    const eid = st.nextEid++;
    st.nodes.push({ eid, labels: ['TapestryNode', ...labels], props });
    return eid;
  };
  const addRel = (fromEid, type, toEid, props = {}) => {
    st.rels.push({ eid: st.nextEid++, type, from: fromEid, to: toEid, props });
  };

  // Concept dog -> superset -> Rover
  const dogHeaderKey = uk(1);
  const dogHeaderEid = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    tapestryKey: dogHeaderKey,
    uuid: `39998:${TA}:dog`,
    name: 'dog',
    pubkey: TA,
    kind: 39998,
    created_at: 1730000000,
  });
  const dogSupEid = addNode(['NostrEvent', 'ListItem', 'Superset'], {
    tapestryKey: uk(2),
    uuid: `39999:${TA}:dog-sup`,
    name: 'superset for dogs',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogHeaderEid, 'IS_THE_CONCEPT_FOR', dogSupEid);

  const roverKey = uk(3);
  const roverEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: roverKey,
    uuid: `39999:${TA}:rover`,
    name: 'Rover',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogSupEid, 'HAS_ELEMENT', roverEid);

  // Tag nodes (json and plain type)
  const jsonTagKey = uk(101);
  const jsonTagEid = addNode(['NostrEventTag'], {
    tapestryKey: jsonTagKey,
    type: 'json',
    value: '{"word":{"name":"dog: Rover"}}',
  });
  addRel(roverEid, 'HAS_TAG', jsonTagEid);

  const nameTagKey = uk(102);
  const nameTagEid = addNode(['NostrEventTag'], {
    tapestryKey: nameTagKey,
    type: 'title',
    value: 'Rover the dog',
  });
  addRel(roverEid, 'HAS_TAG', nameTagEid);

  const orphanTagKey = uk(103);
  addNode(['NostrEventTag'], {
    tapestryKey: orphanTagKey,
    type: 'note',
    value: 'detachment',
  });

  // Change entry
  const changeKey = uk(201);
  addNode(['GraphChange'], {
    tapestryKey: changeKey,
    at: '2026-12-08T20:14:00.000Z',
    byRole: 'admin',
    byPubkey: OWNER,
    operation: 'graph update-node',
    keys: [roverKey, uk(999)],
    changes: JSON.stringify([
      { change: 'field-changed', node: roverKey, field: 'dog.breed', was: 'golden', now: 'goldenRetriever' },
    ]),
  });

  // Person node
  const personKey = uk(301);
  const fullPubkey = '9f8e7d6c'.repeat(8);
  addNode(['NostrUser'], {
    tapestryKey: personKey,
    pubkey: fullPubkey,
  });

  // Placeholder
  const placeholderKey = uk(401);
  const otherPubkey = 'f23a1ed7'.repeat(8);
  const placeholderEid = addNode(['NostrEvent'], {
    tapestryKey: placeholderKey,
    address: `39998:${otherPubkey}:rabbit-breed`,
    d: 'rabbit-breed',
    pubkey: otherPubkey,
    kind: 39998,
  });
  addRel(dogHeaderEid, 'REFERENCES', placeholderEid);

  // Outside node 1: unattached item without description tag
  const outsideKey = uk(501);
  addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: outsideKey,
    uuid: `39999:${TA}:outside-node`,
    name: 'Stray item',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });

  // Outside node 2: unattached item with a description tag
  const outsideDescribedKey = uk(502);
  const outsideDescribedEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: outsideDescribedKey,
    uuid: `39999:${TA}:outside-described`,
    name: 'Described stray item',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  const strayDescTagEid = addNode(['NostrEventTag'], {
    tapestryKey: uk(104),
    type: 'description',
    value: 'A stray item outside every concept.',
  });
  addRel(outsideDescribedEid, 'HAS_TAG', strayDescTagEid);

  // Outside node 3: no-superset ConceptHeader with names and description tags
  const outsideHeaderKey = uk(503);
  const outsideHeaderEid = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    tapestryKey: outsideHeaderKey,
    uuid: `39998:${TA}:outside-header`,
    name: 'stray concept',
    pubkey: TA,
    kind: 39998,
    created_at: 1730000000,
  });
  const hdrNamesTagEid = addNode(['NostrEventTag'], {
    tapestryKey: uk(105),
    type: 'names',
    value: 'stray concept',
    value1: 'stray concepts',
  });
  const hdrDescTagEid = addNode(['NostrEventTag'], {
    tapestryKey: uk(106),
    type: 'description',
    value: 'Concept header with no superset.',
  });
  addRel(outsideHeaderEid, 'HAS_TAG', hdrNamesTagEid);
  addRel(outsideHeaderEid, 'HAS_TAG', hdrDescTagEid);

  return {
    state: st,
    keys: {
      rover: roverKey,
      dogHeader: dogHeaderKey,
      jsonTag: jsonTagKey,
      nameTag: nameTagKey,
      orphanTag: orphanTagKey,
      change: changeKey,
      person: personKey,
      placeholder: placeholderKey,
      outside: outsideKey,
      outsideDescribed: outsideDescribedKey,
      outsideHeader: outsideHeaderKey,
      missing: uk(999),
    },
  };
}

test('DNW1: declaration shape (read, owner-and-admins, inputs, refusals), catalog and skill docs', () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `declaration shape: got ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  assert(op.inputs && op.inputs.node && op.inputs.pov, 'inputs must declare node and pov');
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(doc.includes('GET /api/tapestry/graph/describe-non-word'), 'docs/GRAPH_OPERATIONS_CATALOG.md must list GET /api/tapestry/graph/describe-non-word');
  const prob = OC.countedProblems(doc, 'Graph reads', ['describe-non-word']);
  assert(prob.length === 0, `catalog countedProblems: ${show(prob)}`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes('describe-non-word'), 'SKILL.md must mention describe-non-word');
});

test('DNW2–DNW8: describe-non-word answers tag-node (json & non-json), change-entry, person-node, placeholder, word, outside, and refusals', () => {
  needDecl();
  const { state, keys } = buildSeed();
  const dir = tmp('describe-non-word-');
  const file = path.join(dir, 'graph.json');
  writeState(file, state);
  const emptyFile = path.join(dir, 'empty.json');
  writeState(emptyFile, emptyState());

  const r = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('json-tag', { node: keys.jsonTag, pov: 'everyone' }),
        get('title-tag', { node: keys.nameTag, pov: 'everyone' }),
        get('orphan-tag', { node: keys.orphanTag, pov: 'everyone' }),
        get('change', { node: keys.change, pov: 'everyone' }),
        get('person', { node: keys.person, pov: 'everyone' }),
        get('placeholder', { node: keys.placeholder, pov: 'everyone' }),
        get('word', { node: keys.rover, pov: 'everyone' }),
        get('outside', { node: keys.outside, pov: 'everyone' }),
        get('outside-described', { node: keys.outsideDescribed, pov: 'everyone' }),
        get('outside-header', { node: keys.outsideHeader, pov: 'everyone' }),
        get('missing', { node: keys.missing, pov: 'everyone' }),
        get('bad-key', { node: 'not-a-uuid', pov: 'everyone' }),
        get('bad-pov', { node: keys.person, pov: 'ee'.repeat(32) }),
      ],
    }],
  }, { dir });

  const rEmpty = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: emptyFile, engine: 'cypher' },
      requests: [
        get('empty-missing', { node: keys.missing, pov: 'everyone' }),
      ],
    }],
  }, { dir });

  const a = S.answered(r);
  const aEmpty = S.answered(rEmpty);

  // DNW2: tag-node (json & plain)
  const jt = ok(a, 'json-tag');
  assert(jt.kind === 'tag-node' && jt.workedOutName === 'json tag node of Rover'
    && jt.tag && jt.tag.type === 'json' && jt.tag.value === '{"word":{"name":"dog: Rover"}}'
    && jt.tag.belongsTo && jt.tag.belongsTo.tapestryKey === keys.rover && jt.tag.belongsTo.name === 'Rover',
  `json-tag mismatch: ${show(jt)}`);

  const tt = ok(a, 'title-tag');
  assert(tt.kind === 'tag-node' && tt.workedOutName === 'title tag node of Rover'
    && tt.tag && tt.tag.type === 'title' && tt.tag.value === 'Rover the dog'
    && tt.tag.belongsTo && tt.tag.belongsTo.tapestryKey === keys.rover,
  `title-tag mismatch: ${show(tt)}`);

  const ot = ok(a, 'orphan-tag');
  assert(ot.kind === 'tag-node' && ot.workedOutName === null && ot.tag && ot.tag.belongsTo === null,
    `orphan-tag mismatch: ${show(ot)}`);

  // DNW3: change-entry (and omits byPubkey)
  const ce = ok(a, 'change');
  assert(ce.kind === 'change-entry'
    && ce.workedOutName === 'graph update-node · 8 Dec 2026, 20:14 UTC'
    && ce.change && ce.change.date === '8 Dec 2026, 20:14 UTC'
    && ce.change.byRole === 'admin'
    && ce.change.operation === 'graph update-node'
    && !('byPubkey' in ce.change)
    && Array.isArray(ce.change.keys) && ce.change.keys.length === 2
    && Array.isArray(ce.change.changes) && ce.change.changes[0].field === 'dog.breed',
  `change-entry mismatch: ${show(ce)}`);

  // DNW4: person-node (only 8-char prefix)
  const pn = ok(a, 'person');
  assert(pn.kind === 'person-node'
    && pn.workedOutName === 'person 9f8e7d6c…'
    && pn.person && pn.person.pubkeyPrefix === '9f8e7d6c'
    && !('pubkey' in pn.person),
  `person-node mismatch: ${show(pn)}`);

  // DNW5: placeholder (references concept header)
  const ph = ok(a, 'placeholder');
  assert(ph.kind === 'placeholder'
    && ph.workedOutName === 'placeholder for dog'
    && ph.placeholder && ph.placeholder.address.includes('rabbit-breed')
    && ph.placeholder.header && ph.placeholder.header.tapestryKey === keys.dogHeader && ph.placeholder.header.name === 'dog',
  `placeholder mismatch: ${show(ph)}`);

  // DNW6: word and outside classification
  const wd = ok(a, 'word');
  assert(wd.kind === 'word' && wd.node.tapestryKey === keys.rover && wd.node.name === 'Rover',
    `word classification mismatch: ${show(wd)}`);

  const out = ok(a, 'outside');
  assert(out.kind === 'outside' && out.node.tapestryKey === keys.outside && out.node.name === 'Stray item'
    && out.outside && out.outside.isHeader === false && out.outside.names === null && out.outside.description === null,
  `outside classification mismatch: ${show(out)}`);

  const outDesc = ok(a, 'outside-described');
  assert(outDesc.kind === 'outside' && outDesc.outside && outDesc.outside.isHeader === false
    && outDesc.outside.names === null && outDesc.outside.description === 'A stray item outside every concept.',
  `outside-described mismatch: ${show(outDesc)}`);

  const outHdr = ok(a, 'outside-header');
  assert(outHdr.kind === 'outside' && outHdr.outside && outHdr.outside.isHeader === true
    && outHdr.outside.names && outHdr.outside.names.singular === 'stray concept' && outHdr.outside.names.plural === 'stray concepts'
    && outHdr.outside.description === 'Concept header with no superset.',
  `outside-header mismatch: ${show(outHdr)}`);

  // DNW7 & DNW8: refusals
  refused(a, 'missing', 404, 'unknown-node', 'node');
  refused(aEmpty, 'empty-missing', 404, 'unknown-node', 'node');
  refused(a, 'bad-key', 400, 'invalid-input', 'node');
  refused(a, 'bad-pov', 400, 'unknown-pov', 'pov');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
