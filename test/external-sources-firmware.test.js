'use strict';
/**
 * Firmware knows external sources — external-sources #1.
 *   Story: engineering-team/stories/external-sources/1-firmware-knows-external-sources.md
 *   ADR:   engineering-team/decisions/external-sources/0001-firmware-external-sources.md (Decisions 1–6, Amendment 1)
 *   Plan:  engineering-team/stories/external-sources/1-firmware-knows-external-sources.test-plan.md
 *
 * Stack-free. The firmware files and manifest are read as they are; today's install routes run from their source
 * (test/helpers/todaysFirmwareRoutes.js, test/helpers/todaysCreateConcept.js); the enumeration helper is required; the
 * graph is test/helpers/cypherEngine.js through test/helpers/importFixtures.js. Import nostr's half of AC-4 and AC-5 is
 * test/operations/import/nostr-sourced-from.test.js.
 *
 *   XF1 [AC-1]  source-type: its folder, names, keys, normative description and schema section; a manifest entry
 *   XF2 [AC-1]  nostr-event is an element of source-type: the manifest's existing-nodes, and sourceType in its word types
 *   XF3 [AC-2]  external-source: its folder, names, keys and normative description (SOURCED_FROM's direction, the
 *               inherit b, "already adopted"); a manifest entry
 *   XF4 [AC-2]  external-source's schema: sourceType enum [nostrEvent], bTag a string with no pattern, bTagType the b
 *               registry's three types; name and sourceType required
 *   XF5 [AC-2]  the manifest's enumeration: source-types enumerates external-source's externalSource.sourceType by
 *               each element's oKey, with no word-type conditionals
 *   XF6 [AC-3]  SOURCED_FROM is a relationship-type element file, category provenance, from word to externalSource; the
 *               alias table keeps its eleven (RI1)
 *   XF7 [AC-3]  import's gate, structureTypes(), holds SOURCED_FROM (the rules guard's R8 reserves it from the same files)
 *   XF8 [AC-1, AC-2, AC-3]  today's install routes, run over firmware/active, sign source-type's and external-source's
 *               headers and schemas, nostr-event into source-type, and the SOURCED_FROM element
 *   XF9 [AC-2, Amendment 1]  enumerationEnds names both ends of every enumeration by address, under the instance's
 *               assistant: external-source and "external source" alike; each existing target unchanged
 *   XF10 [AC-2, Amendment 1]  enforcesWordTypeConditionals answers by slug: dog's breed on, external source's off
 *   XF11 [AC-2, Amendment 1]  install's Pass 1d¾ finds both ends by address through enumerationEnds, never by name;
 *               normalize's shouldEnforceWordTypeConditionals answers through enforcesWordTypeConditionals
 *   XF12 [AC-6]  a reinstall over a hand-made external source: today's create-concept re-signs its header at the same
 *               address, and today's importEventDirect, run on the graph, leaves its elements, their HAS_ELEMENT, a
 *               SOURCED_FROM between two of them and an external source's INHERITS_FROM (passes before the change too;
 *               it guards BIBLE §30 for these concepts)
 *   XF13        the changelog's first entry is 1.0.0 and names source-type, external-source and SOURCED_FROM
 *
 *   node test/external-sources-firmware.test.js
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO = path.join(__dirname, '..');
const FIRMWARE = path.join(REPO, 'firmware/versions/v1.0.0');
const CONCEPTS = path.join(FIRMWARE, 'concepts');
const MANIFEST = path.join(FIRMWARE, 'manifest.json');
const INSTALL = path.join(REPO, 'src/firmware/install.js');
const NORMALIZE = path.join(REPO, 'src/api/normalize/index.js');
const ENUMERATIONS = path.join(REPO, 'src/firmware/enumerations.js');
const LETTERS = path.join(REPO, 'src/operations/catalog/import/_letters.js');

function assert(c, m) { if (!c) throw new Error(m); }
const show = (x) => JSON.stringify(x);
const short = (x, n = 400) => { const s = typeof x === 'string' ? x : show(x); return s && s.length > n ? `${s.slice(0, n)}…` : s; };
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);
const manifest = () => readJson(MANIFEST);
const conceptDir = (slug) => path.join(CONCEPTS, slug);
const header = (slug) => readJson(path.join(conceptDir(slug), 'concept-header.json'));
const schema = (slug) => readJson(path.join(conceptDir(slug), 'json-schema.json'));
const TA = 'ee'.repeat(32);
const OTHER = 'ab'.repeat(32);

const tests = [];
const t = (name, fn) => tests.push([name, fn]);

function needFolder(slug) {
  const d = conceptDir(slug);
  assert(exists(path.join(d, 'concept-header.json')) && exists(path.join(d, 'json-schema.json')), `firmware has concepts/${slug}/ with concept-header.json and json-schema.json (ADR 0001 Decisions 1, 2); it has ${exists(d) ? show(fs.readdirSync(d)) : 'no such folder'}`);
}
function needEntry(slug) {
  const entry = (manifest().concepts || []).find((c) => c.slug === slug);
  assert(entry && entry.dir === `./concepts/${slug}/` && entry.conceptHeader === 'concept-header.json' && entry.jsonSchema === 'json-schema.json',
    `manifest.concepts has an entry for ${slug}, as every installed concept does (Decision 3); got ${show(entry)}`);
  return entry;
}

t('XF1 [AC-1]: source-type — its folder, names, keys, normative description and schema section; a manifest entry', () => {
  needFolder('source-type');
  const h = header('source-type').conceptHeader || {};
  assert(h.oNames && h.oNames.singular === 'source type' && h.oNames.plural === 'source types', `oNames source type / source types; got ${show(h.oNames)}`);
  assert(h.oKeys && h.oKeys.singular === 'sourceType' && h.oKeys.plural === 'sourceTypes', `oKeys sourceType / sourceTypes; got ${show(h.oKeys)}`);
  const d = String(h.description || '');
  assert(/each source type is a concept/i.test(d) && /nostr event/i.test(d) && /external source/i.test(d), `the description says each source type is a concept, nostr event first, taken by external source's property (Decision 1); got ${short(d)}`);
  const js = schema('source-type').jsonSchema || {};
  assert(js.properties && js.properties.sourceType && js.properties.sourceType.properties && js.properties.sourceType.properties.name, `the schema has a sourceType section with a name; got ${short(js.properties)}`);
  needEntry('source-type');
});

t('XF2 [AC-1]: nostr-event is an element of source-type — the manifest\'s existing-nodes, and sourceType in its word types', () => {
  const st = ((manifest().elements || {})['source-types'] || {})['existing-nodes'] || [];
  assert(st.some((e) => e.concept === 'nostr-event' && e['core-node-type'] === 'concept-header'), `manifest.elements["source-types"]["existing-nodes"] names nostr-event's concept header (Decision 3); got ${show(st)}`);
  const wt = (header('nostr-event').word || {}).wordTypes;
  assert(show(wt) === show(['word', 'conceptHeader', 'sourceType']), `nostr-event's header holds [word, conceptHeader, sourceType] (Decision 4; ADR graph-operations-first-slice/0047 Decision 9); got ${show(wt)}`);
});

t('XF3 [AC-2]: external-source — its folder, names, keys and normative description; a manifest entry', () => {
  needFolder('external-source');
  const h = header('external-source').conceptHeader || {};
  assert(h.oNames && h.oNames.singular === 'external source' && h.oNames.plural === 'external sources', `oNames external source / external sources; got ${show(h.oNames)}`);
  assert(h.oKeys && h.oKeys.singular === 'externalSource' && h.oKeys.plural === 'externalSources', `oKeys externalSource / externalSources; got ${show(h.oKeys)}`);
  const d = String(h.description || '');
  for (const [re, what] of [
    [/SOURCED_FROM \(from my element, to the external source\)/, 'SOURCED_FROM runs from my element to the external source'],
    [/\["b", <the original>, "inherit"\]/, 'a nostr source carries ["b", <the original>, "inherit"]'],
    [/carries no `?b`?/, 'my element carries no b'],
    [/already adopted/, 'what "already adopted" means'],
  ]) assert(re.test(d), `the description says ${what} (Decision 2, normative under Q7); got ${short(d, 800)}`);
  needEntry('external-source');
});

t('XF4 [AC-2]: external-source\'s schema — sourceType enum [nostrEvent], bTag a string with no pattern, bTagType the b registry; name and sourceType required', () => {
  const js = schema('external-source').jsonSchema || {};
  const sec = (js.properties || {}).externalSource || {};
  const p = sec.properties || {};
  assert(p.sourceType && p.sourceType.type === 'string' && show(p.sourceType.enum) === show(['nostrEvent']), `sourceType is a string, enum ["nostrEvent"] in the file, so seed-firmware has it (Decision 2); got ${show(p.sourceType)}`);
  assert(p.bTag && p.bTag.type === 'string' && p.bTag.pattern === undefined && p.bTag.enum === undefined, `bTag is a string with no pattern: an address or an event id (Decision 2; handoff Q3); got ${show(p.bTag)}`);
  assert(p.bTagType && p.bTagType.type === 'string' && show(p.bTagType.enum) === show(['pointer', 'inherit', 'inherit-items']), `bTagType is one of the b registry's three (Decision 2); got ${show(p.bTagType)}`);
  const req = sec.required || [];
  assert(req.includes('name') && req.includes('sourceType') && !req.includes('bTag') && !req.includes('bTagType'), `name and sourceType are required, the nostr fields aren't (Decision 2); got ${show(req)}`);
  assert(!js.allOf, `no word-type conditionals (Decision 3: enforce false); got ${short(js.allOf)}`);
});

t('XF5 [AC-2]: source-types enumerates external-source\'s externalSource.sourceType by each element\'s oKey, with no conditionals', () => {
  const en = ((manifest().enumerations || {})['source-types'] || {})['existing-nodes'] || [];
  assert(en.length === 1, `one enumeration under source-types; got ${show(en)}`);
  const e = en[0];
  assert(e.concept === 'external-source' && e['source-path'] === 'conceptHeader.oKeys.singular' && e['destination-path'] === 'externalSource.sourceType' && e['enforce-wordType-conditionals'] === false,
    `{concept: external-source, source-path: conceptHeader.oKeys.singular, destination-path: externalSource.sourceType, enforce false} (Decision 3); got ${show(e)}`);
});

t('XF6 [AC-3]: SOURCED_FROM is a relationship-type element file, category provenance; the alias table keeps its eleven', () => {
  const f = path.join(conceptDir('relationship-type'), 'elements', 'sourced-from.json');
  assert(exists(f), 'firmware has concepts/relationship-type/elements/sourced-from.json (Decision 5)');
  const j = readJson(f);
  const r = j.relationshipType || {};
  assert(r.slug === 'SOURCED_FROM' && r.alias === 'SOURCED_FROM' && r.category === 'provenance', `alias SOURCED_FROM, category provenance (Decision 5); got ${show(r)}`);
  assert(r.nodeFromType === 'word' && r.nodeToType === 'externalSource', `from word to externalSource (Decision 5); got ${show({ from: r.nodeFromType, to: r.nodeToType })}`);
  assert(show((j.word || {}).wordTypes) === show(['word', 'relationshipType']), `its word types are [word, relationshipType], as authors.json's; got ${show((j.word || {}).wordTypes)}`);
  const rt = manifest().relationshipTypes || [];
  assert(rt.length === 11 && !rt.some((x) => x.slug === 'SOURCED_FROM'), `manifest.relationshipTypes keeps its eleven, without SOURCED_FROM (Decision 5, option A; RI1); got ${rt.length}`);
});

t('XF7 [AC-3]: import\'s gate reads SOURCED_FROM as a structure type (the rules guard reserves it by the same files: relationship-type-allowed R8)', () => {
  const { structureTypes } = require(LETTERS);
  const types = [...structureTypes()];
  assert(types.includes('SOURCED_FROM'), `import nostr's structureTypes() holds SOURCED_FROM, so a relationship letter of that type between two of its author's nodes yields the relationship (BIBLE §6); got ${show(types)}`);
  assert(types.includes('IMPORT') && !types.includes('AUTHORS'), 'the gate is otherwise as it was: the editorial types in, the nostr category out');
});

let FW = null;
async function firmwareRun() {
  if (FW) return FW;
  const { todaysFirmware } = require('./helpers/todaysFirmwareRoutes');
  FW = await todaysFirmware({ dir: path.join(REPO, 'firmware/active'), ta: TA });
  return FW;
}

t('XF8 [AC-1, AC-2, AC-3]: today\'s install routes sign source-type\'s and external-source\'s headers and schemas, nostr-event into source-type, and the SOURCED_FROM element', async () => {
  const fw = await firmwareRun();
  const st = fw.headerOf('source-type'), es = fw.headerOf('external-source');
  assert(st === `39998:${TA}:source-type` && fw.letters.has(st), `source-type's header is signed at ${st}; signed: ${fw.letters.has(st)}`);
  assert(es === `39998:${TA}:external-source` && fw.letters.has(es), `external-source's header is signed at ${es}; signed: ${fw.letters.has(es)}`);
  const schemas = [...fw.letters.values()].filter((l) => l.role === 'jsonSchema' || (l.labels || []).includes('JSONSchema'));
  const esSchema = schemas.find((l) => l.concept === 'external-source');
  const p = esSchema && esSchema.json && esSchema.json.jsonSchema && esSchema.json.jsonSchema.properties && esSchema.json.jsonSchema.properties.externalSource;
  assert(p && p.properties && p.properties.sourceType && show(p.properties.sourceType.enum) === show(['nostrEvent']), `save-schema signs external-source's schema with sourceType's enum; got ${short(esSchema && esSchema.json)}`);
  const into = fw.edges.filter((e) => e.type === 'HAS_ELEMENT' && e.from === fw.supersetOf('source-type') && e.to === fw.headerOf('nostr-event'));
  assert(into.length >= 1, `Pass 1c makes nostr-event's header an element of source-type (HAS_ELEMENT from its superset); got ${short(fw.edges.filter((e) => e.to === fw.headerOf('nostr-event')))}`);
  const sf = fw.elementOf('concepts/relationship-type/elements/sourced-from.json');
  const l = sf && fw.letters.get(sf);
  assert(l && l.json && l.json.relationshipType && l.json.relationshipType.alias === 'SOURCED_FROM', `Pass 1b signs the SOURCED_FROM element in relationship-type; got ${short(l)}`);
});

function enumerationsModule() {
  assert(exists(ENUMERATIONS), 'src/firmware/enumerations.js exists (ADR 0001 Amendment 1)');
  return require(ENUMERATIONS);
}

t('XF9 [AC-2, Amendment 1]: enumerationEnds names both ends of every enumeration by address, under the instance\'s assistant', () => {
  const { enumerationEnds } = enumerationsModule();
  assert(typeof enumerationEnds === 'function', 'enumerations.js exports enumerationEnds');
  const ends = enumerationEnds(manifest().enumerations, TA);
  const find = (plural, concept) => ends.find((e) => e.enumeratingPlural === plural && e.concept === concept);
  const es = find('source-types', 'external-source');
  assert(es && es.enumeratingUuid === `39998:${TA}:source-type` && es.targetUuid === `39998:${TA}:external-source`, `source-types → external-source, by address; got ${show(es)}`);
  assert(es.sourcePath === 'conceptHeader.oKeys.singular' && es.destinationPath === 'externalSource.sourceType' && es.enforce === false, `with its paths and switch; got ${show(es)}`);
  const m = manifest().enumerations;
  for (const [plural, data] of Object.entries(m)) {
    for (const e of data['existing-nodes'] || []) {
      const got = find(plural, e.concept);
      const slug = e.concept.trim().toLowerCase().replace(/\s+/g, '-');
      assert(got && got.targetUuid === `39998:${TA}:${slug}`, `${plural} → ${e.concept}: the target is 39998:<TA>:${slug}; got ${show(got)}`);
    }
  }
  const spaced = enumerationEnds({ 'source-types': { 'existing-nodes': [{ concept: 'external source', 'destination-path': 'externalSource.sourceType' }] } }, TA)[0];
  assert(spaced && spaced.targetUuid === `39998:${TA}:external-source`, `"external source", with a space, resolves to the same address; got ${show(spaced)}`);
  const other = enumerationEnds(m, OTHER).find((e) => e.concept === 'external-source');
  assert(other && other.targetUuid === `39998:${OTHER}:external-source`, `another instance's assistant gives its own address: never a literal; got ${show(other)}`);
});

t('XF10 [AC-2, Amendment 1]: enforcesWordTypeConditionals answers by slug — dog\'s breed on, external source\'s off', () => {
  const { enforcesWordTypeConditionals } = enumerationsModule();
  const m = manifest().enumerations;
  assert(enforcesWordTypeConditionals(m, 'dog', 'dog.breed') === true, 'dog\'s breed pair stays on');
  assert(enforcesWordTypeConditionals(m, 'external source', 'externalSource.sourceType') === false, 'external source, named as the header names it: off');
  assert(enforcesWordTypeConditionals(m, 'external-source', 'externalSource.sourceType') === false, 'by slug: off');
  const on = { 'xs': { 'existing-nodes': [{ concept: 'external-source', 'destination-path': 'x.y', 'enforce-wordType-conditionals': true }] } };
  assert(enforcesWordTypeConditionals(on, 'external source', 'x.y') === true, 'a header name with a space matches a hyphenated manifest entry (the bug ADR 0001 names at :6045)');
  assert(enforcesWordTypeConditionals(m, 'dog', 'dog.name') === false, 'another path: off');
});

const sectionOf = (src, from, to, what) => {
  const a = src.indexOf(from);
  assert(a >= 0, `found ${what} (looked for ${show(from)})`);
  const b = src.indexOf(to, a + from.length);
  return src.slice(a, b < 0 ? undefined : b);
};

t('XF11 [AC-2, Amendment 1]: install\'s Pass 1d¾ finds both ends by address through enumerationEnds; normalize\'s switch answers through enforcesWordTypeConditionals', () => {
  const ins = fs.readFileSync(INSTALL, 'utf8');
  const pass = sectionOf(ins, '── 1d¾.', '── 1e.', 'install.js Pass 1d¾');
  assert(/enumerationEnds\s*\(/.test(pass), 'Pass 1d¾ calls enumerationEnds');
  assert(/getTAPubkey\s*\(\s*\)/.test(pass), 'with the instance\'s assistant, firmware.getTAPubkey()');
  assert(!/\{\s*name:\s*\$name\s*\}/.test(pass) && !/h\.name\s*=\s*\$name/.test(pass), 'and matches no header by name');
  assert(/\{\s*uuid:\s*\$\w+\s*\}|\.uuid\s*=\s*\$\w+/.test(pass), 'it matches headers by uuid');
  const norm = fs.readFileSync(NORMALIZE, 'utf8');
  const fn = sectionOf(norm, 'function shouldEnforceWordTypeConditionals(', '\n    }\n', 'normalize\'s shouldEnforceWordTypeConditionals');
  assert(/enforcesWordTypeConditionals\s*\(/.test(fn), `shouldEnforceWordTypeConditionals answers through enforcesWordTypeConditionals; got ${short(fn)}`);
});

/* ── XF12: a reinstall over a hand-made external source ── */

function importEventDirectOver(F, state) {
  const src = fs.readFileSync(NORMALIZE, 'utf8');
  const at = src.indexOf('async function importEventDirect(');
  assert(at >= 0, 'found importEventDirect in src/api/normalize/index.js');
  const rest = src.slice(at);
  const end = rest.search(/\n}\n/);
  const code = rest.slice(0, end + 2);
  const { keyNode } = require(path.join(REPO, 'src/lib/tapestry-key-cypher'));
  const sandbox = { crypto, keyNode, writeCypher: async (q, p) => F.cy(state, q, p), result: null };
  vm.createContext(sandbox);
  vm.runInContext(`${code}\nresult = importEventDirect;`, sandbox);
  return sandbox.result;
}

t('XF12 [AC-6]: a reinstall over a hand-made external source leaves its elements, their HAS_ELEMENT, a SOURCED_FROM and an INHERITS_FROM', async () => {
  const F = require('./helpers/importFixtures');
  const CC = require('./helpers/todaysCreateConcept');
  const ta = F.KEYS.ta, bob = F.KEYS.bob;
  const s = F.emptyGraph();
  const es = F.ownConcept(s, { key: ta, slug: 'external-source', plural: 'external-sources' });
  const hdr = es.addr.header;
  assert(hdr === `39998:${ta.pubkey}:external-source`, `the hand-made concept sits where firmware will write; got ${hdr}`);
  const original = F.letter(bob, { kind: 39999, at: 1700000300, tags: [['d', 'dutch'], ['name', 'Dutch']] });
  const mine = F.letter(ta, { kind: 39999, at: 1700000301, tags: [['d', 'dutch-mine'], ['name', 'Dutch']] });
  const src1 = F.letter(ta, { kind: 39999, at: 1700000302, tags: [['d', 'dutch-from-bob'], ['name', 'Dutch, from Bob'], ['z', hdr], ['b', F.addressOf(original), 'inherit'],
    ['json', JSON.stringify({ externalSource: { name: 'Dutch, from Bob', sourceType: 'nostrEvent', bTag: F.addressOf(original), bTagType: 'inherit' } })]] });
  for (const e of [original, mine, src1]) F.today(s, e);
  F.cy(s, 'MATCH (a:NostrEvent {uuid: $a}), (b:NostrEvent {uuid: $b}) MERGE (a)-[:SOURCED_FROM]->(b)', { a: F.addressOf(mine), b: F.addressOf(src1) });
  const count = () => ({
    elements: F.relsOf(s, { type: 'HAS_ELEMENT', to: F.addressOf(src1) }).length + F.relsOf(s, { type: 'HAS_ELEMENT', to: es.addr.element }).length,
    sourced: F.relsOf(s, { type: 'SOURCED_FROM', from: F.addressOf(mine), to: F.addressOf(src1) }).length,
    inherits: F.relsOf(s, { type: 'INHERITS_FROM', from: F.addressOf(src1), to: F.addressOf(original) }).length,
    nodes: [F.addressOf(src1), es.addr.element, F.addressOf(mine), F.addressOf(original)].map((u) => F.nodesAt(s, u).length),
  });
  const before = count();
  assert(before.sourced === 1 && before.inherits === 1 && before.elements >= 1 && before.nodes.every((n) => n === 1), `the hand-made graph is as described before the reinstall; got ${show(before)}`);
  const made = await CC.todaysConcept({ name: 'external source', plural: 'external sources', ta: ta.pubkey, dTag: 'external-source', overwrite: true });
  const events = made.events || [];
  assert(events.some((e) => e.uuid === hdr), `today's create-concept, as install's Pass 1a calls it, re-signs the header at ${hdr}; got ${show(events.map((e) => e.uuid))}`);
  assert(!events.some((e) => [F.addressOf(src1), es.addr.element, F.addressOf(mine)].includes(e.uuid)), 'and signs nothing at an element\'s address');
  const imp = importEventDirectOver(F, s);
  let n = 0;
  for (const e of events) await imp({ id: crypto.createHash('sha256').update(`${e.uuid}:${n++}`).digest('hex'), pubkey: ta.pubkey, created_at: 1800000000 + n, kind: e.kind, tags: e.tags }, e.uuid);
  const after = count();
  assert(show(after) === show(before), `after the reinstall's imports, the elements, their HAS_ELEMENT, the SOURCED_FROM and the INHERITS_FROM are all still there (BIBLE §30); before ${show(before)}, after ${show(after)}`);
});

t('XF13: the changelog\'s first entry is 1.0.0 and names source-type, external-source and SOURCED_FROM', () => {
  const first = (manifest().changelog || [])[0] || {};
  const ch = (first.changes || []).join(' ');
  assert(first.version === '1.0.0' && /source-type/.test(ch) && /external-source/.test(ch) && /SOURCED_FROM/.test(ch), `a new first changelog entry, version 1.0.0 (Decision 3); got ${short(first)}`);
});

async function run() {
  console.log('\n--- firmware knows external sources (external-sources #1) ---');
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`); pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`); failures.push({ name, message: err.message }); fail++;
    }
  }
  console.log(`\nexternal-sources-firmware: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
