'use strict';
/**
 * graph search-explorer — stack-free backend suite for Story tapestry-explorer-search-tapestries #1
 * (ADR tapestry-explorer-search-tapestries/0003 Decision 1).
 *
 *   SX1   Prefix and whole-word matching across name, description, and JSON fields ("phys" -> "physics", "geon" -> "Geon / 4-geon" and "geons")
 *   SX2   No middle-of-word match ("og" does NOT find "dog")
 *   SX3   Multi-word queries ("random walk") require every word or prefix to match across a node's texts; stop-word prefixes still match ("in" -> "index")
 *   SX4   All matched places listed in priority order (`Found in: Description, definition, aliases`), plus passage <= 200 chars containing a matched term
 *   SX5   Concepts and words only: concept + concept header deduplicated into ONE `kind: 'concept'` result with `hasSuperset: true`; lone concept header included with `hasSuperset: false`
 *   SX6   D53 exclusions: no tag nodes, no change entries, no person nodes (`NostrUser`), no placeholders, and no nodes outside every concept
 *   SX7   Ranking: Name match before Description match before Field match
 *   SX8   Word concepts ordered by B11 (`concepts[0]` is primary placement concept)
 *   SX9   Offset/limit pagination (`offset`, `limit`, `total`) and POV filtering
 *   SX10  Auth & refusals: owner/admin allowed; stranger/visitor refused; BAD_QUERY (400) and SEARCH_NOT_READY (409)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const { emptyState } = require('../../helpers/graphFake');
const { PLACEHOLDER } = require('../../../src/operations/brain-rules/r1');

const { ROOT, TA, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph search-explorer');

const ROUTE = '/api/tapestry/graph/search-explorer';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/search-explorer.js');
const STRANGER = 'ef'.repeat(32);

const INDEX = {
  name: 'graph_search_text',
  type: 'FULLTEXT',
  entityType: 'NODE',
  labelsOrTypes: ['TapestryNode'],
  properties: ['name', 'tapestryValue', 'value'],
  options: { indexProvider: 'fulltext-1.0', indexConfig: { 'fulltext.analyzer': 'standard-no-stop-words', 'fulltext.eventually_consistent': false } },
};

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/search-explorer.js does not exist yet');
}

function buildSeed({ index = 'online' } = {}) {
  const fulltextIndexes = index === 'missing' ? []
    : index === 'populating' ? [{ ...INDEX, state: 'POPULATING', populationPercent: 45 }]
      : [{ ...INDEX, state: 'ONLINE', populationPercent: 100 }];
  const state = emptyState({ fulltextIndexes });
  const keys = {};

  const add = (labelName, labels, props) => {
    const p = { tapestryKey: crypto.randomUUID(), ...props };
    const n = { eid: state.nextEid++, labels, props: p };
    state.nodes.push(n);
    if (labelName) keys[labelName] = p.tapestryKey;
    return n;
  };
  const link = (from, type, to) => {
    state.rels.push({ eid: state.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };
  const tag = (node, type, value) => {
    link(node, 'HAS_TAG', add(null, ['NostrEventTag', 'TapestryNode'], { type, value }));
  };

  // Concepts: word (firmware root), conceptA ('physics'), conceptB ('dog'), loneHeader ('orphan header')
  const wordH = add('wordH', ['ConceptHeader', 'TapestryNode'], { name: 'word', uuid: 'concept:word', pubkey: TA });
  const wordS = add('wordS', ['Superset', 'TapestryNode'], { name: 'words', uuid: 'superset:word', pubkey: TA });
  link(wordH, 'IS_THE_CONCEPT_FOR', wordS);

  const physH = add('physH', ['ConceptHeader', 'TapestryNode'], { name: 'physics', uuid: 'concept:physics', pubkey: TA });
  const physD = 'Studies matter and physics principles across scales.';
  tag(physH, 'description', physD);
  tag(physH, 'json', JSON.stringify({ conceptHeader: { description: physD } }));
  const physS = add('physS', ['Superset', 'TapestryNode'], { name: 'physics set', uuid: 'superset:physics', pubkey: TA });
  const physSub = add('physSub', ['Set', 'TapestryNode'], { name: 'quantum', uuid: 'set:quantum', pubkey: TA });
  link(physH, 'IS_THE_CONCEPT_FOR', physS);
  link(physS, 'IS_A_SUPERSET_OF', physSub);
  link(wordS, 'HAS_ELEMENT', physH);

  // dog (more specific than word for B11 order)
  const dogH = add('dogH', ['ConceptHeader', 'TapestryNode'], { name: 'dog', uuid: 'concept:dog', pubkey: TA });
  const dogS = add('dogS', ['Superset', 'TapestryNode'], { name: 'dogs', uuid: 'superset:dog', pubkey: TA });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogS);
  link(wordS, 'HAS_ELEMENT', dogH);

  // Lone concept header with no superset
  const loneH = add('loneH', ['ConceptHeader', 'TapestryNode'], { name: 'indexable concept', pubkey: TA });
  tag(loneH, 'description', 'A concept header with no superset.');

  // Rank test for 'phys': Name match > Description match > Field match
  const physNameWord = add('physNameWord', ['ListItem', 'TapestryNode'], { name: 'Physics constant', uuid: 'item:phys-name', pubkey: TA });
  tag(physNameWord, 'description', 'Unrelated summary.');
  link(physS, 'HAS_ELEMENT', physNameWord);

  const physDescWord = add('physDescWord', ['ListItem', 'TapestryNode'], { name: 'Momentum', uuid: 'item:phys-desc', pubkey: TA });
  tag(physDescWord, 'description', 'A core quantity in physics mechanics.');
  tag(physDescWord, 'json', JSON.stringify({ word: { slug: 'momentum', name: 'Momentum', wordTypes: ['physics'] }, idea: { definition: 'Mass times velocity.', notes: 'Classical rule.' } }));
  link(physSub, 'HAS_ELEMENT', physDescWord);

  const physFieldWord = add('physFieldWord', ['ListItem', 'TapestryNode'], { name: 'Action', uuid: 'item:phys-field', pubkey: TA });
  tag(physFieldWord, 'description', 'A functional over paths.');
  tag(physFieldWord, 'json', JSON.stringify({ word: { slug: 'action', name: 'Action', wordTypes: ['idea'] }, idea: { summary: 'Used in theoretical physics.' } }));
  link(physS, 'HAS_ELEMENT', physFieldWord);

  // Multi-place match & geon cases (multi-word & prefix)
  const geonWord = add('geonWord', ['ListItem', 'TapestryNode'], { name: 'Geon / 4-geon', uuid: 'item:geon', pubkey: TA });
  tag(geonWord, 'description', 'Geons form localized random walk bundles.');
  tag(geonWord, 'json', JSON.stringify({
    word: { slug: 'geon', name: 'Geon / 4-geon' },
    idea: {
      definition: 'Topological geons in spacetime.',
      aliases: '4-geon, random walk soliton',
    },
  }));
  link(physS, 'HAS_ELEMENT', geonWord);
  link(wordS, 'HAS_ELEMENT', geonWord);

  // Word in both dog and word concepts (checks B11 picks dog first, and mid-word 'og' doesn't match 'dog')
  const roverWord = add('roverWord', ['ListItem', 'TapestryNode'], { name: 'Rover', uuid: 'item:rover', pubkey: TA });
  tag(roverWord, 'description', 'A loyal dog in the yard.');
  link(dogS, 'HAS_ELEMENT', roverWord);
  link(wordS, 'HAS_ELEMENT', roverWord);

  // Exclusions (D53): tag node alone (created above), GraphChange, NostrUser, placeholder, outside node
  add('changeNode', ['GraphChange', 'TapestryNode'], { name: 'physics change', operation: 'update-node', at: '2026-12-08T10:00:00Z', pubkey: TA });
  add('personNode', ['NostrUser', 'TapestryNode'], { name: 'physics person', pubkey: '11'.repeat(32) });
  // Ensure PLACEHOLDER matches the r1 helper condition if placeholder props are needed; let's check what PLACEHOLDER uses or just skip via outside
  const outsideNode = add('outsideNode', ['ListItem', 'TapestryNode'], { name: 'physics outsider', uuid: 'item:outside', pubkey: TA });
  tag(outsideNode, 'description', 'Not inside any concept thread.');

  // Owner vs stranger POV node
  const lowPeer = '22'.repeat(32);
  state.nodes.push({ eid: state.nextEid++, labels: ['NostrUser'], props: { pubkey: lowPeer, influence: 0.01 } });
  const untrustedWord = add('untrustedWord', ['ListItem', 'TapestryNode'], { name: 'zphysics untrusted', uuid: 'item:untrusted', pubkey: lowPeer });
  link(physS, 'HAS_ELEMENT', untrustedWord);

  const file = path.join(tmp('search-explorer-'), 'graph.json');
  fs.writeFileSync(file, JSON.stringify(state));
  return { file, keys };
}

const get = (id, caller, params = {}) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.append(k, String(v));
  const qs = u.toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

test('SX1–SX9: prefix/word matching, D53 exclusions, dedup, Name > Description > Field ranking, all places, B11 order, paging', () => {
  needDecl();
  const { file, keys } = buildSeed();
  const res = S.answered(S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        get('phys', 'owner', { q: 'phys', pov: 'everyone' }),
        get('phys-page1', 'owner', { q: 'phys', pov: 'everyone', limit: 2, offset: 0 }),
        get('phys-page2', 'owner', { q: 'phys', pov: 'everyone', limit: 2, offset: 2 }),
        get('phys-owner', 'owner', { q: 'phys' }),
        get('geon', 'owner', { q: 'geon', pov: 'everyone' }),
        get('walk', 'owner', { q: 'random walk', pov: 'everyone' }),
        get('in-stop', 'owner', { q: 'in', pov: 'everyone' }),
        get('og', 'owner', { q: 'og', pov: 'everyone' }),
        get('rover', 'owner', { q: 'dog', pov: 'everyone' }),
        get('bad-space', 'owner', { q: '   ' }),
        get('visitor', 'visitor', { q: 'phys' }),
        get('stranger', 'stranger', { q: 'phys' }),
        get('admin', 'admin', { q: 'phys', pov: 'everyone' }),
      ],
    }],
  }, { dir: tmp('se-run-') }));

  const phys = res.req('phys').body.data;
  const resultKeys = phys.results.map((r) => r.tapestryKey);
  assert(!resultKeys.includes(keys.changeNode), 'SX6: GraphChange excluded');
  assert(!resultKeys.includes(keys.personNode), 'SX6: NostrUser excluded');
  assert(!resultKeys.includes(keys.outsideNode), 'SX6: node outside every concept excluded (D53)');
  assert(new Set(resultKeys).size === resultKeys.length, 'SX5: each node appears once');

  // Concept + header dedup & ranking: Name matches first ('physics' concept and 'Physics constant'), then Description ('Momentum'), then Field ('Action')
  const physConcept = phys.results.find((r) => r.tapestryKey === keys.physH);
  assert(physConcept && physConcept.kind === 'concept' && physConcept.hasSuperset === true, `SX5: concept header answered as concept; got ${show(physConcept)}`);
  const idxName = resultKeys.indexOf(keys.physNameWord);
  const idxDesc = resultKeys.indexOf(keys.physDescWord);
  const idxField = resultKeys.indexOf(keys.physFieldWord);
  assert(idxName >= 0 && idxDesc > idxName && idxField > idxDesc, `SX7: Name < Description < Field ranking; indices ${show({ idxName, idxDesc, idxField })}`);

  // All places
  const geon = res.req('geon').body.data;
  const gRow = geon.results.find((r) => r.tapestryKey === keys.geonWord);
  assert(gRow && show(gRow.places) === show(['Name', 'Description', 'definition', 'aliases']), `SX4: geon matched in all four places; got ${show(gRow && gRow.places)}`);
  assert(gRow.concepts[0] && gRow.concepts[0].tapestryKey === keys.physH, `SX8: geon B11 concepts[0] is physics; got ${show(gRow.concepts)}`);

  // Multi-word prefix / phrase
  const walk = res.req('walk').body.data;
  assert(walk.results.length === 1 && walk.results[0].tapestryKey === keys.geonWord, `SX3: multi-word finds geonWord only; got ${show(walk.results.map((r) => r.name))}`);

  // Stop-word prefix 'in' still finds 'indexable concept' (lone concept header with hasSuperset: false)
  const inStop = res.req('in-stop').body.data;
  const lone = inStop.results.find((r) => r.tapestryKey === keys.loneH);
  assert(lone && lone.kind === 'concept' && lone.hasSuperset === false, `SX3/SX5: lone header included with hasSuperset:false; got ${show(lone)}`);

  // Mid-word negative
  const og = res.req('og').body.data;
  assert(og.results.length === 0, `SX2: mid-word "og" finds nothing; got ${show(og.results)}`);

  // B11 primary concept on Rover
  const roverRes = res.req('rover').body.data.results.find((r) => r.tapestryKey === keys.roverWord);
  assert(roverRes && roverRes.concepts[0] && roverRes.concepts[0].tapestryKey === keys.dogH, `SX8: Rover B11 concept is dog; got ${show(roverRes)}`);

  // Pagination & POV
  const p1 = res.req('phys-page1').body.data;
  const p2 = res.req('phys-page2').body.data;
  assert(p1.results.length === 2 && p2.results.length === 2 && p1.total === phys.total, 'SX9: offset/limit pagination works');
  const povOwner = res.req('phys-owner').body.data;
  assert(!povOwner.results.some((r) => r.tapestryKey === keys.untrustedWord), 'SX9: owner POV filters untrusted peer');

  // Auth & refusals
  assert(res.req('bad-space').status === 400 && res.req('bad-space').body.code === 'bad-query', 'SX10: whitespace-only query refused 400 bad-query');
  assert(res.req('visitor').status === 401, 'SX10: visitor refused 401');
  assert(res.req('stranger').status === 403, 'SX10: stranger refused 403');
  assert(res.req('admin').status === 200, 'SX10: admin allowed 200');
});

test('SX11: SEARCH_NOT_READY (409) when index missing or populating, and search-explorer agrees with list-nodes on filled undated nodes vs bare placeholders', () => {
  needDecl();
  const pop = buildSeed({ index: 'populating' });
  const mis = buildSeed({ index: 'missing' });
  const rPop = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: pop.file }, requests: [get('pop', 'owner', { q: 'phys' })] }] }, { dir: tmp('se-pop-') }));
  const rMis = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: mis.file }, requests: [get('mis', 'owner', { q: 'phys' })] }] }, { dir: tmp('se-mis-') }));
  assert(rPop.req('pop').status === 409 && rPop.req('pop').body.code === 'search-not-ready', 'SX11: populating -> 409 search-not-ready');
  assert(rMis.req('mis').status === 409 && rMis.req('mis').body.code === 'search-not-ready', 'SX11: missing -> 409 search-not-ready');
  assert(typeof PLACEHOLDER === 'string' && PLACEHOLDER.length > 0, 'PLACEHOLDER guard loaded from r1.js');

  // Agreement with Nodes table (list-nodes): a filled undated NostrEvent (with name, no created_at) shows as a word in
  // both list-nodes and search-explorer, while a bare placeholder (no name/text/tags/created_at) is placeholder in
  // list-nodes and excluded from search-explorer.
  const seed = buildSeed();
  const st = JSON.parse(fs.readFileSync(seed.file, 'utf8'));
  const physSup = st.nodes.find((n) => n.props.tapestryKey === seed.keys.physS);
  const filledKey = crypto.randomUUID();
  const filledNode = {
    eid: st.nextEid++,
    labels: ['NostrEvent', 'ListItem', 'TapestryNode'],
    props: { tapestryKey: filledKey, name: 'Undated Physics Boson', uuid: `39999:${TA}:undated-boson`, kind: 39999, pubkey: TA },
  };
  st.nodes.push(filledNode);
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: physSup.eid, to: filledNode.eid, props: {} });
  const bareKey = crypto.randomUUID();
  const bareNode = {
    eid: st.nextEid++,
    labels: ['NostrEvent', 'TapestryNode'],
    props: { tapestryKey: bareKey, uuid: `39999:${TA}:bare-boson-placeholder`, kind: 39999, pubkey: TA },
  };
  st.nodes.push(bareNode);
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: physSup.eid, to: bareNode.eid, props: {} });
  const agreeFile = path.join(tmp('se-agree-'), 'graph.json');
  fs.writeFileSync(agreeFile, JSON.stringify(st));
  const rAgree = S.answered(S.runHarness({
    scenarios: [{
      graphFake: { stateFile: agreeFile, engine: 'cypher' },
      requests: [
        get('search', 'owner', { q: 'boson', pov: 'everyone' }),
        { id: 'nodes', method: 'GET', url: '/api/tapestry/graph/list-nodes?limit=200&pov=everyone', caller: 'owner' },
      ],
    }],
  }, { dir: tmp('se-agree-run-') }));
  assert(rAgree.req('search').status === 200 && rAgree.req('nodes').status === 200, `SX11: both reads answer 200; got ${rAgree.req('search').status} / ${rAgree.req('nodes').status}`);
  const searchKeys = rAgree.req('search').body.data.results.map((r) => r.tapestryKey);
  const byKey = new Map(rAgree.req('nodes').body.data.nodes.map((n) => [n.tapestryKey, n]));
  assert(byKey.get(filledKey) && byKey.get(filledKey).kind === 'word', `SX11: list-nodes shows filled undated NostrEvent as word; got ${show(byKey.get(filledKey))}`);
  assert(byKey.get(bareKey) && byKey.get(bareKey).kind === 'placeholder', `SX11: list-nodes shows bare placeholder as placeholder; got ${show(byKey.get(bareKey))}`);
  assert(searchKeys.includes(filledKey), `SX11: search-explorer must show filled undated NostrEvent just as list-nodes does; got ${show(searchKeys)}`);
  assert(!searchKeys.includes(bareKey), `SX11: search-explorer must exclude bare placeholder; got ${show(searchKeys)}`);
});

test('SX12: tapestry scoping excludes outside nodes and downgrades element-only concept headers to word', () => {
  needDecl();
  const fulltextIndexes = [{ ...INDEX, state: 'ONLINE', populationPercent: 100 }];
  const s = emptyState({ fulltextIndexes });
  const keys = {};
  const add = (labelName, labels, props) => {
    const p = { tapestryKey: crypto.randomUUID(), ...props };
    const n = { eid: s.nextEid++, labels, props: p };
    s.nodes.push(n);
    if (labelName) keys[labelName] = p.tapestryKey;
    return n;
  };
  const link = (from, type, to) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };
  const tag = (node, type, value) => {
    link(node, 'HAS_TAG', add(null, ['NostrEventTag', 'TapestryNode'], { type, value }));
  };

  const msUuid = `39998:${TA}:physics-manuscript`;
  const msH = add('msH', ['ConceptHeader', 'TapestryNode'], { name: 'physics manuscript', uuid: msUuid, pubkey: TA });
  const msS = add('msS', ['Superset', 'TapestryNode'], { name: 'physics superset', uuid: `39999:${TA}:ms-sup`, pubkey: TA });
  const msEl = add('msEl', ['ListItem', 'TapestryNode'], { name: 'Photon Paper', uuid: `39999:${TA}:photon`, pubkey: TA });
  const subH = add('subH', ['ConceptHeader', 'TapestryNode'], { name: 'photon subheader', uuid: `39998:${TA}:photon-sub`, pubkey: TA });
  link(msH, 'IS_THE_CONCEPT_FOR', msS);
  link(msS, 'HAS_ELEMENT', msEl);
  link(msS, 'HAS_ELEMENT', subH);

  const dogH = add('dogH', ['ConceptHeader', 'TapestryNode'], { name: 'photon hound', uuid: `39998:${TA}:dog`, pubkey: TA });
  const dogS = add('dogS', ['Superset', 'TapestryNode'], { name: 'dogs', uuid: `39999:${TA}:dog-sup`, pubkey: TA });
  const rover = add('rover', ['ListItem', 'TapestryNode'], { name: 'Photon Rover', uuid: `39999:${TA}:rover`, pubkey: TA });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogS);
  link(dogS, 'HAS_ELEMENT', rover);

  const tap = add('tap', ['ListItem', 'TapestryNode'], { name: 'physics', uuid: `39999:${TA}:tap`, pubkey: TA });
  tag(tap, 'json', JSON.stringify({ graph: { nodes: [{ uuid: msUuid, slug: 'physics-manuscript' }] } }));

  const file = path.join(tmp('se-tap-'), 'graph.json');
  fs.writeFileSync(file, JSON.stringify(s));
  const res = S.answered(S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        get('scoped', 'owner', { q: 'photon', tapestry: keys.tap, pov: 'everyone' }),
        get('missing-tap', 'owner', { q: 'photon', tapestry: crypto.randomUUID(), pov: 'everyone' }),
      ],
    }],
  }, { dir: tmp('se-tap-run-') }));

  const scoped = res.req('scoped');
  assert(scoped.status === 200, `SX12: 200 expected; got ${scoped.status} ${show(scoped.body)}`);
  const hitKeys = scoped.body.data.results.map((r) => r.tapestryKey);
  assert(hitKeys.includes(keys.msEl) && hitKeys.includes(keys.subH), `SX12: held matches returned; got ${show(hitKeys)}`);
  assert(!hitKeys.includes(keys.dogH) && !hitKeys.includes(keys.rover), `SX12: outside nodes excluded; got ${show(hitKeys)}`);
  const subRow = scoped.body.data.results.find((r) => r.tapestryKey === keys.subH);
  assert(subRow && subRow.kind === 'word', `SX12: element-only concept header classified as word; got ${show(subRow)}`);
  assert(res.req('missing-tap').status === 404 && res.req('missing-tap').body.code === 'unknown-node', 'SX12: unknown tapestry 404');
});

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}
module.exports = { run };
