'use strict';
/**
 * lifecycle status's firmware part, counted by the node at each header's address from either install — run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0069-status-counts-firmware-by-either-install.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.test-plan.md
 *
 * Stack-free. Status's real firmware part runs in a child whose Neo4j driver and graph seam answer from a cypher-engine
 * graph (seedFirmwareFixtures.statusFirmware), over four graphs: SEEDED, an empty graph after one real lifecycle
 * seed-firmware run over a copy of firmware/active; TODAYS, today's signed install (todaysGraph over the oracle); EMPTY;
 * and NO_DOG, SEEDED with dog's header removed. The same child asks the writes' guard, _concepts.supersetsOf.
 *
 *   FS1  seeded from files: all, every concept in the graph, none missing, no letters, installedBy seed-firmware,
 *        installedVersion 1.0.0; the note's first sentence says so and a later one names GET /api/ready
 *   FS2  today's signed install: all, every header a letter, installedBy install, installedVersion null; the note says
 *        it records no version and names the version carried
 *   FS3  an empty graph: none, every slug missing, installedBy and installedVersion null; the note names seed-firmware
 *   FS4  seeded, then dog's header removed: some, missing ['dog'], the note names dog
 *   FS5  status and the guard agree: present slugs have a superset; on the empty graph, and for dog once removed, the
 *        guard refuses not-installed
 *   FS6  one label match: _concepts exports FIRMWARE_HEADER_LABELS and firmwareHeadersIn; supersetsOf builds its
 *        query from the constant
 *   FS7  the schema: withLetters, installedBy and installedVersion declared; the old "counting the headers a letter
 *        backs" gone; every answer above validates against the declared part
 */

const F = require('../../helpers/seedFirmwareFixtures');
const S = require('../../helpers/graphOpsSuite');

const { assert, show, TA, ROOT } = F;
const path = require('path');
const { test, run } = S.makeSuite('operations: lifecycle status — the firmware part counts firmware concepts by the node at each address, from either install');

const STATUS_FILE = path.join(ROOT, 'src/operations/catalog/lifecycle/status.js');
const CONCEPTS_FILE = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const MANIFEST = require(path.join(F.ACTIVE, 'manifest.json'));
const SLUGS = MANIFEST.concepts.map((c) => c.slug);
const GUARDED = ['concept-header', 'superset', 'set', 'word', 'dog', 'graph'];

let FA = null;
const firmwareA = () => { if (!FA) FA = F.copyFirmware({}, { label: 'status-firmware-fa-' }); return FA; };

let SEEDED = null;
function seeded() {
  if (SEEDED) return SEEDED;
  F.needDecl();
  const a = F.runSeed({ firmwareDir: firmwareA(), label: 'status-firmware-seed-', requests: [F.seed('seed', 'owner')] });
  const d = F.data(a, 'seed');
  assert(F.countOf(d, 'added') > 0, `the seed run installed the firmware; got ${show(d.counts)}`);
  SEEDED = a.state();
  return SEEDED;
}
function withoutDog() {
  const s = JSON.parse(JSON.stringify(seeded()));
  const h = s.nodes.find((n) => n.props && n.props.uuid === `39998:${TA}:dog`);
  assert(h, 'the seeded graph has dog\'s header');
  s.nodes = s.nodes.filter((n) => n !== h);
  s.rels = s.rels.filter((r) => r.from !== h.eid && r.to !== h.eid);
  return s;
}
const OUTS = {};
function statusOf(name) {
  if (OUTS[name]) return OUTS[name];
  const make = { seeded, todays: async () => F.todaysGraph(await F.oracle(firmwareA())), empty: F.emptyGraph, noDog: withoutDog }[name];
  OUTS[name] = Promise.resolve(make()).then((st) => F.statusFirmware(st, { firmwareDir: firmwareA(), supersets: GUARDED }));
  return OUTS[name];
}
const firstSentence = (note) => String(note || '').split(/(?<=\.)\s+/)[0];

test('FS1 [AC2, AC3, AC4]: seeded from files: all, every concept in the graph, none missing, no letters, installedBy seed-firmware, installedVersion 1.0.0, and a note that says so', async () => {
  const { part: p } = await statusOf('seeded');
  assert(p.known === true && p.version === '1.0.0' && p.concepts === SLUGS.length, `the version carried and the concepts counted; got ${show({ version: p.version, concepts: p.concepts })}`);
  assert(p.installed === 'all' && p.conceptsInGraph === p.concepts && Array.isArray(p.missing) && p.missing.length === 0,
    `installed all, ${SLUGS.length} of ${SLUGS.length} in the graph, none missing; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === 0 && p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0',
    `withLetters 0, installedBy seed-firmware, installedVersion 1.0.0; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  assert(p.seeded && p.seeded.version === '1.0.0', `seeded is unchanged beside it; got ${show(p.seeded).slice(0, 200)}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && first.includes('1.0.0') && /seed-firmware/.test(first),
    `the note's first sentence says firmware 1.0.0 is installed, by seed-firmware; got ${show(p.note)}`);
  const rest = String(p.note).slice(first.length);
  assert(/GET \/api\/ready/.test(rest) && new RegExp(`\\b${SLUGS.length}\\b`).test(rest) && /letter/i.test(rest),
    `a later sentence says ${SLUGS.length} have no letter, naming GET /api/ready; got ${show(p.note)}`);
});

test('FS2 [AC3, AC4]: today\'s signed install: all, every header a letter, installedBy install, installedVersion null; the note says it records no version and names the version carried', async () => {
  const { part: p } = await statusOf('todays');
  assert(p.installed === 'all' && p.conceptsInGraph === p.concepts && p.missing.length === 0, `installed all; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === p.concepts && p.installedBy === 'install' && p.installedVersion === null && p.seeded === null,
    `withLetters ${SLUGS.length}, installedBy install, installedVersion null, seeded null; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion, seeded: p.seeded })}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && /today's install/.test(first) && /no version/.test(first) && first.includes('1.0.0'),
    `the first sentence says installed, by today's install, which records no version, and names 1.0.0 as carried; got ${show(p.note)}`);
  assert(!/GET \/api\/ready/.test(p.note), `no sentence about missing letters; got ${show(p.note)}`);
});

test('FS3 [AC2, AC3, AC4]: an empty graph: none, every slug missing, installedBy and installedVersion null; the note says not installed and names lifecycle seed-firmware', async () => {
  const { part: p } = await statusOf('empty');
  assert(p.installed === 'none' && p.conceptsInGraph === 0 && show(p.missing) === show(SLUGS), `none, 0, every slug missing in the manifest's order; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === 0 && p.installedBy === null && p.installedVersion === null, `withLetters 0, installedBy and installedVersion null; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  const first = firstSentence(p.note);
  assert(/not installed/i.test(first) && /lifecycle seed-firmware/.test(first) && first.includes('1.0.0'), `the first sentence says not installed, names the version carried and lifecycle seed-firmware; got ${show(p.note)}`);
});

test('FS4 [AC2, AC4]: seeded, then dog\'s header removed: some, missing [dog], and the note names dog', async () => {
  const { part: p } = await statusOf('noDog');
  assert(p.installed === 'some' && p.conceptsInGraph === p.concepts - 1 && show(p.missing) === show(['dog']), `some, ${SLUGS.length - 1} in the graph, missing [dog]; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0', `still put there by seed-firmware; got ${show({ installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  const first = firstSentence(p.note);
  assert(/partly installed/i.test(first) && /\bdog\b/.test(first), `the first sentence says partly installed and names dog; got ${show(p.note)}`);
});

test('FS5 [AC5]: status and the writes\' guard agree: each slug status lists as present has a superset; on the empty graph, and for dog once removed, the guard refuses not-installed', async () => {
  const s = await statusOf('seeded');
  for (const slug of GUARDED) {
    assert(!s.part.missing.includes(slug), `status lists ${slug} as present on the seeded graph`);
    assert(s.supersets[slug] && typeof s.supersets[slug].superset === 'string', `supersetsOf finds ${slug}'s superset on the seeded graph; got ${show(s.supersets[slug])}`);
  }
  const e = await statusOf('empty');
  assert(e.part.installed === 'none', 'status says none on the empty graph');
  for (const slug of GUARDED) assert(e.supersets[slug] && e.supersets[slug].code === 'not-installed', `supersetsOf refuses ${slug} not-installed on the empty graph; got ${show(e.supersets[slug])}`);
  const d = await statusOf('noDog');
  for (const slug of GUARDED) {
    const want = slug === 'dog' ? 'not-installed' : undefined;
    assert(d.supersets[slug] && d.supersets[slug].code === want && (slug === 'dog') === d.part.missing.includes(slug),
      `with dog removed, the guard refuses dog alone and status lists dog alone missing; ${slug}: ${show(d.supersets[slug])}`);
  }
});

test('FS6 [AC1]: one label match: _concepts exports FIRMWARE_HEADER_LABELS and firmwareHeadersIn, and supersetsOf builds its query from the constant', () => {
  const C = require(CONCEPTS_FILE);
  assert(C.FIRMWARE_HEADER_LABELS === 'NostrEvent|TapestryNode', `FIRMWARE_HEADER_LABELS is 'NostrEvent|TapestryNode'; got ${show(C.FIRMWARE_HEADER_LABELS)}`);
  assert(typeof C.firmwareHeadersIn === 'function', '_concepts exports firmwareHeadersIn');
  for (const [name, fn] of [['supersetsOf', C.supersetsOf], ['firmwareHeadersIn', C.firmwareHeadersIn]]) {
    const src = String(fn);
    assert(src.includes('FIRMWARE_HEADER_LABELS') && !src.includes('NostrEvent|TapestryNode'), `${name} builds its query from FIRMWARE_HEADER_LABELS, with no label union of its own`);
  }
});

test('FS7 [AC2, AC3]: the schema declares withLetters, installedBy and installedVersion, says nothing of counting only the headers a letter backs, and every answer validates', async () => {
  const status = require(STATUS_FILE);
  const fw = status.result.schema.properties.firmware;
  const props = fw.properties;
  for (const k of ['version', 'installed', 'conceptsInGraph', 'concepts', 'missing', 'withLetters', 'installedBy', 'installedVersion', 'seeded', 'note']) assert(props[k], `the firmware part declares ${k}`);
  assert(show(props.installedBy.enum) === show(['seed-firmware', 'install', null]) && props.installedBy.nullable === true, `installedBy: 'seed-firmware' | 'install' | null; got ${show(props.installedBy)}`);
  assert(props.installedVersion.type === 'string' && props.installedVersion.nullable === true, `installedVersion: a nullable string; got ${show(props.installedVersion)}`);
  assert(props.withLetters.type === 'integer', `withLetters: an integer; got ${show(props.withLetters)}`);
  for (const k of ['installed', 'conceptsInGraph', 'missing']) {
    assert(!/a letter backs/.test(props[k].description), `${k}'s description no longer counts only the headers a letter backs; got ${show(props[k].description)}`);
  }
  assert(/either install|with a letter or without/i.test(props.installed.description), `installed's description says it counts either install's headers; got ${show(props.installed.description)}`);
  const Ajv = require('ajv');
  const validate = new Ajv({ allErrors: true, strict: false }).compile(fw);
  for (const name of ['seeded', 'todays', 'empty', 'noDog']) {
    const { part, schemaFields } = await statusOf(name);
    assert(validate(part), `${name}'s answer validates against the declared firmware part: ${show(validate.errors)}`);
    assert(schemaFields.includes('installedBy'), 'the child read the same declaration');
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
