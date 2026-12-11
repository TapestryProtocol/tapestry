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
 *   FS1  seeded from files: all, every concept in the graph, none missing, none labelled NostrEvent, installedBy seed-firmware,
 *        installedVersion 1.0.0; the note's first sentence says so and a later one names GET /api/ready
 *   FS2  today's signed install: all, every header labelled NostrEvent, installedBy install, installedVersion null; the note says
 *        it records no version and names the version carried
 *   FS3  an empty graph: none, every slug missing, installedBy and installedVersion null; the note names seed-firmware
 *   FS4  seeded, then dog's header removed: some, missing ['dog'], the note names dog
 *   FS5  status and the guard agree: present slugs have a superset; on the empty graph, and for word once removed, the
 *        guard refuses not-installed. The guard asks only the slugs code names, each in the installed-firmware reader's
 *        kernel table (story graph-operations-first-slice #93, ADR 0093 Decision 2), so dog, which isn't one, is left to
 *        FS4
 *   FS6  one label match: _concepts exports FIRMWARE_HEADER_LABELS and firmwareHeadersIn; supersetsOf builds its
 *        query from the constant
 *   FS7  the schema: withLetters, installedBy and installedVersion declared; the old "counting the headers a letter
 *        backs" gone; every answer above validates against the declared part
 *   FS8 to FS15  review round 1's findings (see each test)
 *   FS16 seeded, then each header given a letter as export nostr records one (id, created_at, sentTo, sentIds, and no
 *        NostrEvent label): all, withLetters 0, and the note says the headers have no NostrEvent label, never that
 *        they have no letter or wait to be signed; withLetters', installed's, installedBy's and the operation's
 *        descriptions say the NostrEvent label where they once said a letter
 *
 * Story graph-operations-first-slice #96 (ADR graph-operations-first-slice/0096 Decision 7, which replaces ADR 0069
 * Decision 2): the concepts counted are the installed firmware's, from the installed-firmware reader: those its list
 * names, or the kernel's slugs with no list (`basis`). FS2, FS3, FS8, FS12 and FS14 are re-aimed to it. The plan's
 * FS12 to FS17 run as FS17 to FS22, each with no firmware folder unless it says otherwise:
 *   FS17 seeded: version null, installedVersion 1.0.0, all 41, basis list; the first sentence names nothing carried
 *   FS18 seeded minus dog: some, missing dog
 *   FS19 today's install: all of the kernel's slugs, basis kernel
 *   FS20 empty: none of the kernel's slugs, and the sentence says no files are carried; no assistant key, says so
 *   FS21 every read failing: { known: false, problem } even after a good run in the same process; the other parts answer
 *   FS22 status.js no longer holds firmwareHeadersIn; _concepts.headersAt answers by address
 * Story 96, review round 1: FS1, FS4, FS13 and FS16 are re-aimed to the owner's ruling of 2026-12-10 (with a list,
 * GET /api/ready and install-status count a header labelled TapestryNode, so the NostrEvent label sentence is said only
 * with no list); FS19 and FS20 pin more of the sentence (finding 6), and:
 *   FS23 seeded, every header removed, no folder: the list's version named, and no files carried (finding 6)
 *   FS24 the driver failing while the seam answers: the part is known (finding 5)
 *   FS25 firmwareHeadersIn answers present only what the read found (finding 8)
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
// The installed firmware's concepts come in slug order (ADR graph-operations-first-slice/0096 Decision 1); with no
// installed-firmware list they are the kernel's slugs.
const SORTED = [...SLUGS].sort();
const KERNEL = [...require('../../helpers/installedFirmwareGraph').SLUGS].sort();
// How many slugs the kernel table holds (17 since tapestry joined it); counted from the helper, never a literal.
const K = KERNEL.length;
const GUARDED = ['concept-header', 'superset', 'set', 'word', 'graph'];

const firmwareA = () => F.sharedFirmware();
// The graph after one seed-firmware run on an empty graph, shared with the firmware routes' suite (story
// graph-operations-first-slice #96).
const seeded = () => F.seededState();
function without(slug) {
  const s = JSON.parse(JSON.stringify(seeded()));
  const h = s.nodes.find((n) => n.props && n.props.uuid === `39998:${TA}:${slug}`);
  assert(h, `the seeded graph has ${slug}'s header`);
  s.nodes = s.nodes.filter((n) => n !== h);
  s.rels = s.rels.filter((r) => r.from !== h.eid && r.to !== h.eid);
  return s;
}
const withoutDog = () => without('dog');
const OUTS = {};
function statusOf(name) {
  if (OUTS[name]) return OUTS[name];
  const make = { seeded, todays: () => F.todayState(), empty: F.emptyGraph, noDog: withoutDog, noWord: () => without('word') }[name];
  OUTS[name] = Promise.resolve(make()).then((st) => F.statusFirmware(st, { firmwareDir: firmwareA(), supersets: GUARDED }));
  return OUTS[name];
}
const firstSentence = (note) => String(note || '').split(/(?<=\.)\s+/)[0];

test('FS1 [AC2, AC3, AC4]: seeded from files: all, every concept in the graph, none missing, none labelled NostrEvent, installedBy seed-firmware, installedVersion 1.0.0, and a note that says so', async () => {
  const { part: p } = await statusOf('seeded');
  assert(p.known === true && p.version === '1.0.0' && p.concepts === SLUGS.length && p.basis === 'list', `the version carried, and the concepts counted from the installed list; got ${show({ version: p.version, concepts: p.concepts, basis: p.basis })}`);
  assert(p.installed === 'all' && p.conceptsInGraph === p.concepts && Array.isArray(p.missing) && p.missing.length === 0,
    `installed all, ${SLUGS.length} of ${SLUGS.length} in the graph, none missing; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === 0 && p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0',
    `withLetters 0, installedBy seed-firmware, installedVersion 1.0.0; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  assert(p.seeded && p.seeded.version === '1.0.0', `seeded is unchanged beside it; got ${show(p.seeded).slice(0, 200)}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && first.includes('1.0.0') && /seed-firmware/.test(first),
    `the note's first sentence says firmware 1.0.0 is installed, by seed-firmware; got ${show(p.note)}`);
  // Story 96, the owner's ruling of 2026-12-10: with an installed-firmware list, GET /api/ready and install-status count
  // a header labelled TapestryNode too, so no sentence says they count these missing. The first sentence says when
  // seed-firmware installed it, and the note doesn't give that time twice (story 69, review round 1, finding 5).
  assert(!/count (them|it) missing/.test(p.note) && !/no NostrEvent label/.test(p.note), `no sentence says a reader counts them missing; got ${show(p.note)}`);
  assert(p.seeded.at && first.includes(p.seeded.at) && String(p.note).split(p.seeded.at).length === 2, `the first sentence holds seeded.at, and the note gives it once; got ${show(p.note)}`);
});

test('FS2 [AC3, AC4; story 96 AC6]: today\'s signed install: all of the kernel\'s slugs, every header labelled NostrEvent, installedBy install, installedVersion null; the note says it records no version and names the version carried', async () => {
  const { part: p } = await statusOf('todays');
  // Story 96 (ADR 0096 Decision 7): with no installed-firmware list, the concepts counted are the kernel's slugs.
  assert(p.installed === 'all' && p.concepts === K && p.basis === 'kernel' && p.conceptsInGraph === p.concepts && p.missing.length === 0, `installed all of the kernel's ${K}; got ${show({ installed: p.installed, concepts: p.concepts, basis: p.basis, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === p.concepts && p.installedBy === 'install' && p.installedVersion === null && p.seeded === null,
    `withLetters ${K}, installedBy install, installedVersion null, seeded null; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion, seeded: p.seeded })}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && /today's install/.test(first) && /no version/.test(first) && first.includes('1.0.0'),
    `the first sentence says installed, by today's install, which records no version, and names 1.0.0 as carried; got ${show(p.note)}`);
  assert(!/GET \/api\/ready/.test(p.note), `no sentence about headers with no NostrEvent label; got ${show(p.note)}`);
  // Today's install records no version, so the first sentence names none as installed (mutation S37a, rerun after
  // review round 1): the version carried is named only as carried.
  assert(/^Firmware is installed: /.test(first), `the first sentence names no version as installed; got ${show(p.note)}`);
});

test('FS3 [AC2, AC3, AC4; story 96 AC6]: an empty graph: none, every kernel slug missing, installedBy and installedVersion null; the note says not installed and names lifecycle seed-firmware', async () => {
  const { part: p } = await statusOf('empty');
  assert(p.installed === 'none' && p.conceptsInGraph === 0 && p.concepts === K && p.basis === 'kernel' && show(p.missing) === show(KERNEL), `none, 0, the kernel's slugs missing in slug order; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, concepts: p.concepts, basis: p.basis, missing: p.missing })}`);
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
  const n = SLUGS.length;
  // Story 96, the owner's ruling of 2026-12-10: with a list, no sentence on the NostrEvent label follows.
  assert(first.includes(`${n - 1} of its ${n} concepts`) && !/no NostrEvent label/.test(p.note),
    `the counts in words, "${n - 1} of its ${n}", and no sentence on the NostrEvent label; got ${show(p.note)}`);
});

test('FS5 [AC5]: status and the writes\' guard agree: each slug status lists as present has a superset; on the empty graph, and for word once removed, the guard refuses not-installed', async () => {
  const s = await statusOf('seeded');
  for (const slug of GUARDED) {
    assert(!s.part.missing.includes(slug), `status lists ${slug} as present on the seeded graph`);
    assert(s.supersets[slug] && typeof s.supersets[slug].superset === 'string', `supersetsOf finds ${slug}'s superset on the seeded graph; got ${show(s.supersets[slug])}`);
  }
  const e = await statusOf('empty');
  assert(e.part.installed === 'none', 'status says none on the empty graph');
  for (const slug of GUARDED) assert(e.supersets[slug] && e.supersets[slug].code === 'not-installed', `supersetsOf refuses ${slug} not-installed on the empty graph; got ${show(e.supersets[slug])}`);
  const d = await statusOf('noWord');
  for (const slug of GUARDED) {
    const want = slug === 'word' ? 'not-installed' : undefined;
    assert(d.supersets[slug] && d.supersets[slug].code === want && (slug === 'word') === d.part.missing.includes(slug),
      `with word removed, the guard refuses word alone and status lists word alone missing; ${slug}: ${show(d.supersets[slug])}`);
  }
});

test('FS6 [AC1; story 96 Decision 7]: one label match: _concepts exports FIRMWARE_HEADER_LABELS, firmwareHeadersIn and headersAt, and supersetsOf, lock and headersAt build their queries from the constant; firmwareHeadersIn calls headersAt', () => {
  const C = require(CONCEPTS_FILE);
  assert(C.FIRMWARE_HEADER_LABELS === 'NostrEvent|TapestryNode', `FIRMWARE_HEADER_LABELS is 'NostrEvent|TapestryNode'; got ${show(C.FIRMWARE_HEADER_LABELS)}`);
  assert(typeof C.firmwareHeadersIn === 'function' && typeof C.headersAt === 'function', '_concepts exports firmwareHeadersIn and headersAt');
  assert(/\bheadersAt\(/.test(String(C.firmwareHeadersIn)), 'firmwareHeadersIn calls headersAt');
  for (const [name, fn] of [['supersetsOf', C.supersetsOf], ['lock', C.lock], ['headersAt', C.headersAt]]) {
    const src = String(fn);
    assert(src.includes('FIRMWARE_HEADER_LABELS') && !src.includes('NostrEvent|TapestryNode'), `${name} builds its query from FIRMWARE_HEADER_LABELS, with no label union of its own`);
  }
});

test('FS7 [AC2, AC3]: the schema declares withLetters, installedBy and installedVersion, says nothing of counting only the headers a letter backs, and every answer validates', async () => {
  const status = require(STATUS_FILE);
  const fw = status.result.schema.properties.firmware;
  const props = fw.properties;
  for (const k of ['version', 'installed', 'conceptsInGraph', 'concepts', 'missing', 'withLetters', 'installedBy', 'installedVersion', 'seeded', 'basis', 'note']) assert(props[k], `the firmware part declares ${k}`);
  // Story 96 (ADR 0096 Decision 6): version is the carried version, null with no files; basis says what was counted.
  assert(props.version.type === 'string' && props.version.nullable === true, `version: a nullable string; got ${show(props.version)}`);
  assert(show(props.basis.enum) === show(['list', 'kernel']), `basis: 'list' | 'kernel'; got ${show(props.basis)}`);
  assert(show(props.installedBy.enum) === show(['seed-firmware', 'install', null]) && props.installedBy.nullable === true, `installedBy: 'seed-firmware' | 'install' | null; got ${show(props.installedBy)}`);
  assert(props.installedVersion.type === 'string' && props.installedVersion.nullable === true, `installedVersion: a nullable string; got ${show(props.installedVersion)}`);
  assert(props.withLetters.type === 'integer', `withLetters: an integer; got ${show(props.withLetters)}`);
  for (const k of ['installed', 'conceptsInGraph', 'missing']) {
    assert(!/a letter backs/.test(props[k].description), `${k}'s description no longer counts only the headers a letter backs; got ${show(props[k].description)}`);
  }
  assert(/either install/i.test(props.installed.description), `installed's description says it counts either install's headers; got ${show(props.installed.description)}`);
  const Ajv = require('ajv');
  const validate = new Ajv({ allErrors: true, strict: false }).compile(fw);
  for (const name of ['seeded', 'todays', 'empty', 'noDog']) {
    const { part, schemaFields } = await statusOf(name);
    assert(validate(part), `${name}'s answer validates against the declared firmware part: ${show(validate.errors)}`);
    // A part's schema allows other properties, so the validation alone can't catch an undeclared key (review round 1,
    // finding 5): every key answered is declared.
    for (const k of Object.keys(part)) assert(props[k], `${name}'s answer key ${k} is declared`);
    assert(schemaFields.includes('installedBy'), 'the child read the same declaration');
  }
});

// ── review round 1 (engineering-team/reviews/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md) ──
const headerOf = (slug) => `39998:${TA}:${slug}`;
/** SEEDED, copied, with the nodes at these addresses removed (and their relationships). */
function seededWithout(uuids) {
  const s = JSON.parse(JSON.stringify(seeded()));
  const gone = new Set(s.nodes.filter((n) => n.props && uuids.includes(n.props.uuid)).map((n) => n.eid));
  assert(gone.size === uuids.length, `the seeded graph holds each of ${uuids.length} addresses once; found ${gone.size}`);
  s.nodes = s.nodes.filter((n) => !gone.has(n.eid));
  s.rels = s.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  return s;
}
const partOf = (st, opts = {}) => F.statusFirmware(st, { firmwareDir: firmwareA(), ...opts }).part;

let FA11 = null;
/** firmware/active with its manifest's version made 1.1.0, and with `extra` a 42nd concept in the manifest. */
const firmware11 = () => { if (!FA11) FA11 = F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0', concepts: [...m.concepts, { ...m.concepts.find((c) => c.slug === 'dog'), slug: 'zebra' }] }) }, { label: 'status-firmware-11-' }); return FA11; };

test('FS8 [AC3, AC4; finding 1; story 96 Decision 7]: the instance carries a newer firmware than seed-firmware installed: version and installedVersion differ, the count is of the installed firmware, and the first sentence names both versions and says lifecycle seed-firmware updates it', () => {
  const p = F.statusFirmware(seeded(), { firmwareDir: firmware11() }).part;
  assert(p.version === '1.1.0' && p.installedVersion === '1.0.0' && p.installedBy === 'seed-firmware', `version 1.1.0 carried, 1.0.0 installed by seed-firmware; got ${show({ version: p.version, installedVersion: p.installedVersion, installedBy: p.installedBy })}`);
  // ADR 0096 Decision 7 replaces ADR 0069 Decision 2: the concepts counted are the installed firmware's, so the carried
  // manifest's 42nd concept, zebra, is not missing.
  assert(p.installed === 'all' && p.concepts === SLUGS.length && show(p.missing) === show([]), `counted against the installed firmware: all, ${SLUGS.length} concepts, none missing; got ${show({ installed: p.installed, concepts: p.concepts, missing: p.missing })}`);
  const first = firstSentence(p.note);
  assert(first.includes('1.0.0') && first.includes('1.1.0') && /lifecycle seed-firmware updates it to 1\.1\.0/.test(first),
    `the first sentence names 1.0.0 installed and 1.1.0 carried, and says lifecycle seed-firmware updates it; got ${show(p.note)}`);
  // Every concept of the newer firmware in the graph still isn't nothing to do: 'all' with the versions differing.
  const all = F.statusFirmware(seeded(), { firmwareDir: F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0' }) }, { label: 'status-firmware-11b-' }) }).part;
  const f2 = firstSentence(all.note);
  assert(all.installed === 'all' && all.version === '1.1.0' && all.installedVersion === '1.0.0' && f2.includes('1.0.0') && f2.includes('1.1.0') && /lifecycle seed-firmware updates it to 1\.1\.0/.test(f2),
    `all, but 1.0.0 installed and 1.1.0 carried: the first sentence names both and says lifecycle seed-firmware updates it; got ${show({ installed: all.installed, note: all.note })}`);
});

test('FS9 [AC4; finding 3]: no assistant key: none, and the note says the instance has no assistant key rather than pointing at seed-firmware', () => {
  const p = partOf(F.emptyGraph(), { noAssistant: true });
  assert(p.installed === 'none' && p.installedBy === null, `none; got ${show({ installed: p.installed, installedBy: p.installedBy })}`);
  const first = firstSentence(p.note);
  assert(/not installed/i.test(first) && /no assistant key/.test(first) && !/seed-firmware installs it/.test(p.note), `the first sentence says not installed and that the instance has no assistant key, not that seed-firmware installs it; got ${show(p.note)}`);
});

test('FS10 [AC3; finding 4]: seeded, then every header removed: none, installedBy and installedVersion null though seeded is still there, and the first sentence says not installed', () => {
  const p = partOf(seededWithout(SLUGS.map(headerOf)));
  assert(p.installed === 'none' && p.conceptsInGraph === 0 && p.installedBy === null && p.installedVersion === null && p.seeded && p.seeded.version === '1.0.0',
    `none, 0, installedBy and installedVersion null, seeded 1.0.0; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, installedBy: p.installedBy, installedVersion: p.installedVersion, seeded: p.seeded && p.seeded.version })}`);
  assert(/^Firmware is not installed/.test(firstSentence(p.note)), `the first sentence says not installed; got ${show(p.note)}`);
});

test('FS11 [AC3; finding 4]: today\'s install, then seed-firmware: installedBy seed-firmware, every header labelled NostrEvent, no sentence about the label', async () => {
  const o = await F.oracle(firmwareA());
  const a = F.runSeed({ state: F.todaysGraph(o), firmwareDir: firmwareA(), label: 'status-firmware-both-', requests: [F.seed('seed', 'owner')] });
  F.data(a, 'seed');
  const p = partOf(a.state());
  assert(p.installed === 'all' && p.withLetters === SLUGS.length && p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0',
    `all, withLetters ${SLUGS.length}, installedBy seed-firmware, installedVersion 1.0.0; got ${show({ installed: p.installed, withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  assert(!/no letter|NostrEvent label/.test(p.note), `no sentence about letters or the NostrEvent label; got ${show(p.note)}`);
});

test('FS12 [AC4; finding 4]: twelve headers removed: ten named, then "and 2 more"; ten removed: ten named and no more', () => {
  const twelve = SORTED.slice(-12);
  const p = partOf(seededWithout(twelve.map(headerOf)));
  const first = firstSentence(p.note);
  assert(show(p.missing) === show(twelve) && first.includes(`missing: ${twelve.slice(0, 10).join(', ')}, and 2 more.`) && !first.includes(twelve[10]),
    `missing lists all twelve; the first sentence names the first ten, then "and 2 more"; got ${show(p.note)}`);
  const ten = SORTED.slice(-10);
  const q = partOf(seededWithout(ten.map(headerOf)));
  assert(firstSentence(q.note).includes(`missing: ${ten.join(', ')}.`) && !/more/.test(firstSentence(q.note)), `ten removed: ten named, no "more"; got ${show(q.note)}`);
});

test('FS13 [AC4; finding 4; story 96, the owner\'s ruling]: today\'s install, no list, word\'s header without the NostrEvent label: "1 of the concepts in the graph has no NostrEvent label", and "it" after', async () => {
  // Story 96: with a list, GET /api/ready counts a TapestryNode too (the owner's ruling of 2026-12-10), so the sentence
  // is said only with no list, where the NostrEvent label alone counts.
  const s = F.withoutLabel(await F.todayState(), headerOf('word'));
  const p = partOf(s);
  assert(p.basis === 'kernel' && p.conceptsInGraph === K && p.withLetters === K - 1, `basis kernel, ${K} in the graph, withLetters ${K - 1}; got ${show({ basis: p.basis, conceptsInGraph: p.conceptsInGraph, withLetters: p.withLetters })}`);
  assert(/1 of the concepts in the graph has no NostrEvent label, so GET \/api\/ready, GET \/api\/firmware\/install-status and the Firmware Explorer page count it missing, whether or not export nostr has signed it, until those readers count the node at each address as status does\./.test(p.note),
    `the singular, naming the three readers; got ${show(p.note)}`);
});

test('FS14 [AC3, AC4; finding 4]: seeded, then its installed-firmware graph removed: installedBy null, and the first sentence says neither install\'s record is in the graph', () => {
  const p = partOf(seededWithout([F.installedGraphAddress()]));
  // Story 96: with the list gone, the kernel's slugs are counted.
  assert(p.installed === 'all' && p.concepts === K && p.basis === 'kernel' && p.installedBy === null && p.installedVersion === null && p.seeded === null, `all of the kernel's ${K}, installedBy null, seeded null; got ${show({ installed: p.installed, concepts: p.concepts, basis: p.basis, installedBy: p.installedBy, seeded: p.seeded })}`);
  assert(/neither install's record/.test(firstSentence(p.note)) && /carries 1\.0\.0/.test(firstSentence(p.note)), `the first sentence says neither record is in the graph and names the version carried; got ${show(p.note)}`);
});

test('FS15 [AC1; finding 4]: firmwareHeadersIn alone: one read; two rows at one address give one present slug labelled NostrEvent either way round; a slug given twice is answered once; present in the order given', () => {
  const dir = F.tmp('status-firmware-fhi-');
  const script = [
    "'use strict';",
    "for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};",
    `const C = require(${show(CONCEPTS_FILE)});`,
    `const TA = ${show(TA)};`,
    '(async () => {',
    '  const out = {};',
    '  for (const order of [[true, false], [false, true]]) {',
    '    const asked = [];',
    "    const read = async (q, p) => { asked.push(p.uuids); return [{ uuid: `39998:${TA}:dog`, letter: order[0] }, { uuid: `39998:${TA}:dog`, letter: order[1] }, { uuid: `39998:${TA}:set`, letter: false }, { uuid: `39998:${TA}:superset`, letter: false }]; };",
    "    out[order.join()] = { r: await C.firmwareHeadersIn(read, ['superset', 'dog', 'set', 'dog', 'no-such-slug']), asked };",
    '  }',
    "  process.stdout.write('RESULT:' + JSON.stringify(out) + '\\n');",
    "})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) }) + '\\n'));",
  ].join('\n');
  const file = path.join(dir, 'fhi.js');
  require('fs').writeFileSync(file, script);
  const r = require('child_process').spawnSync(process.execPath, [file], { cwd: ROOT, env: F.envFor(dir, {}), encoding: 'utf8', timeout: 60000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child printed no result: ${(r.stderr || '').slice(-400)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error, `the child failed: ${out.error}`);
  for (const k of ['true,false', 'false,true']) {
    const { r: x, asked } = out[k];
    assert(show(x.present) === show(['superset', 'dog', 'set']) && show(x.withLetters) === show(['dog']), `rows ${k}: present [superset, dog, set] in the order given, dog once, labelled NostrEvent; got ${show(x)}`);
    assert(asked.length === 1 && asked[0].length === 3 && new Set(asked[0]).size === 3, `one read, each address asked once, none for a slug with no address; got ${show(asked)}`);
  }
});

// ── the letter export nostr signs carries no NostrEvent label (_record.js, ADR 0069 Amendment 2) ──
/** SEEDED, copied, with each firmware header holding a letter as export nostr records one: id, created_at, sentTo and
 * sentIds, and no NostrEvent label (src/operations/catalog/export/_record.js). */
function seededThenSigned() {
  const s = JSON.parse(JSON.stringify(seeded()));
  let i = 0;
  for (const n of s.nodes) {
    if (!n.props || !SLUGS.some((x) => n.props.uuid === headerOf(x))) continue;
    const id = (++i).toString(16).padStart(64, 'a');
    Object.assign(n.props, { id, created_at: 1765000000 + i, sentTo: ['own'], sentIds: [id] });
    assert(!n.labels.includes('NostrEvent'), `the seeded header at ${n.props.uuid} has no NostrEvent label`);
  }
  assert(i === SLUGS.length, `every firmware header was given a letter; got ${i} of ${SLUGS.length}`);
  return s;
}

test('FS16 [AC3, AC4; Amendment 2]: seeded, then each header signed as export nostr records it (no NostrEvent label): all, withLetters 0, and the note says no NostrEvent label, never "no letter" or "until they are signed"', () => {
  const p = partOf(seededThenSigned());
  assert(p.installed === 'all' && p.conceptsInGraph === SLUGS.length && p.withLetters === 0 && p.installedBy === 'seed-firmware',
    `all, ${SLUGS.length} in the graph, withLetters 0 (what GET /api/ready counts), installedBy seed-firmware; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, withLetters: p.withLetters, installedBy: p.installedBy })}`);
  const note = String(p.note);
  assert(!/no letter/.test(note) && !/until (they are|it is) signed/.test(note),
    `the note neither says the headers have no letter nor that they wait to be signed: export nostr signed them; got ${show(note)}`);
  // Story 96, the owner's ruling of 2026-12-10: with a list, GET /api/ready counts them as TapestryNodes, so no
  // sentence says it counts them missing.
  assert(!/count (them|it) missing/.test(note), `no sentence says a reader counts them missing; got ${show(note)}`);
  // With its installed-firmware graph gone too, the first sentence names neither install's record without saying "no letter".
  const t = seededThenSigned();
  const g = t.nodes.find((n) => n.props && n.props.uuid === F.installedGraphAddress());
  assert(g, 'the seeded graph holds its installed-firmware graph');
  t.nodes = t.nodes.filter((n) => n !== g);
  t.rels = t.rels.filter((r) => r.from !== g.eid && r.to !== g.eid);
  const q = partOf(t);
  assert(q.installedBy === null && /neither install's record/.test(firstSentence(q.note)) && !/no letter/.test(String(q.note)),
    `neither install's record, and no "no letter"; got ${show(q.note)}`);
  const desc = require(STATUS_FILE).result.schema.properties.firmware.properties.withLetters.description;
  assert(!/a letter backs/.test(desc) && /NostrEvent/.test(desc) && /export nostr/.test(desc) && /GET \/api\/ready/.test(desc),
    `withLetters' description counts the NostrEvent label, says export nostr's letter doesn't add it, and names GET /api/ready; got ${show(desc)}`);
  // Review round 2, finding 4: the other descriptions an agent reads say the label, not a letter.
  const props = require(STATUS_FILE).result.schema.properties.firmware.properties;
  const OLD = /a letter backs|with a letter or without|has a letter|signs a letter/;
  for (const [name, d] of [['installed', props.installed.description], ['installedBy', props.installedBy.description], ['the operation', require(STATUS_FILE).description]]) {
    assert(/NostrEvent/.test(d) && !OLD.test(d), `${name}'s description names the NostrEvent label and none of the old letter wording; got ${show(d)}`);
  }
});

// ── story 96: status reads the installed-firmware reader (ADR graph-operations-first-slice/0096 Decision 7) ──
// The test plan numbers these FS12 to FS17; the suite already held FS12 to FS16, so they run here as FS17 to FS22.
const noFolder = (st, opts = {}) => F.statusFirmware(st, { firmwareDir: null, ...opts });

test('FS17 (plan FS12) [story 96 AC6, AC7]: seeded, no firmware folder: version null, installedVersion 1.0.0, all 41 of the list\'s concepts, basis list; the first sentence names no carried firmware', () => {
  const p = noFolder(seeded()).part;
  const want = { known: true, version: null, installedVersion: '1.0.0', installed: 'all', concepts: 41, conceptsInGraph: 41, missing: [], installedBy: 'seed-firmware', basis: 'list' };
  for (const [k, v] of Object.entries(want)) assert(show(p[k]) === show(v), `${k} is ${show(v)}; got ${show(p[k])} (part ${show(p).slice(0, 400)})`);
  const first = firstSentence(p.note);
  assert(first.startsWith('Firmware 1.0.0 is installed: all 41 of its concepts are in the graph, put there by lifecycle seed-firmware') && !/carries/.test(first),
    `the first sentence says 1.0.0 is installed by seed-firmware and nothing of what the instance carries; got ${show(p.note)}`);
});

test('FS18 (plan FS13) [story 96 AC6, AC7]: seeded minus dog, no firmware folder: some, missing dog, 40 in the graph', () => {
  const p = noFolder(withoutDog()).part;
  assert(p.installed === 'some' && show(p.missing) === show(['dog']) && p.conceptsInGraph === 40, `some, [dog], 40; got ${show({ installed: p.installed, missing: p.missing, conceptsInGraph: p.conceptsInGraph })}`);
});

test('FS19 (plan FS14) [story 96 AC6, AC7]: today\'s install, no firmware folder: all of the kernel\'s slugs, by today\'s install, no version either way', async () => {
  const p = noFolder(await F.todayState()).part;
  const want = { installed: 'all', concepts: K, basis: 'kernel', installedBy: 'install', installedVersion: null, version: null };
  for (const [k, v] of Object.entries(want)) assert(show(p[k]) === show(v), `${k} is ${show(v)}; got ${show(p[k])}`);
  assert(firstSentence(p.note).includes(`${K} of the kernel's ${K} concepts`), `the first sentence counts the kernel's ${K}; got ${show(p.note)}`);
  // Review round 1, finding 6 (S8): with no files, nothing is said of what the instance carries.
  assert(!/carries/.test(p.note) && !/null/.test(p.note), `the note says nothing of what is carried, and never null; got ${show(p.note)}`);
});

test('FS20 (plan FS15) [story 96 AC6, AC7]: an empty graph, no firmware folder: none of the kernel\'s slugs, and a sentence that says no files are carried; with no assistant key, it says so', () => {
  const p = noFolder(F.emptyGraph()).part;
  assert(p.installed === 'none' && p.concepts === K, `none of ${K}; got ${show({ installed: p.installed, concepts: p.concepts })}`);
  const first = firstSentence(p.note);
  assert(first === `Firmware is not installed: none of the kernel's ${K} concepts are in the graph, and this instance carries no firmware files.`, `the first sentence; got ${show(first)}`);
  assert(!/seed-firmware installs it/.test(p.note), `no pointer at seed-firmware, which needs files; got ${show(p.note)}`);
  const n = noFolder(F.emptyGraph(), { noAssistant: true }).part;
  assert(n.installed === 'none' && /no assistant key/.test(firstSentence(n.note)), `no assistant key: none, and the sentence says so; got ${show({ installed: n.installed, note: n.note })}`);
  // Review round 1, finding 6 (S5): the kernel's slugs are missing, in slug order.
  assert(show(n.missing) === show(KERNEL) && n.concepts === K && n.conceptsInGraph === 0, `no assistant key: missing is the kernel's slugs; got ${show({ missing: n.missing, concepts: n.concepts })}`);
});

test('FS21 (plan FS16) [story 96 AC6; Decision 7]: with every read failing the firmware part is { known: false, problem } and the other parts answer; after a good run in the same process, still unknown', () => {
  const out = noFolder(seeded(), { runs: [{ failReads: false }, { failReads: true }] });
  assert(Array.isArray(out.runs) && out.runs.length === 2, `two runs; got ${show(out).slice(0, 300)}`);
  const [good, bad] = out.runs;
  assert(good.firmware && good.firmware.known === true && good.firmware.installed === 'all', `the first run, reads working: the firmware part is known, all; got ${show(good.firmware).slice(0, 300)}`);
  assert(bad.firmware && bad.firmware.known === false && typeof bad.firmware.problem === 'string' && bad.firmware.problem.length > 0,
    `the second run, reads failing: { known: false, problem }, not the reader's last snapshot; got ${show(bad.firmware).slice(0, 300)}`);
  for (const part of ['backup', 'migrations', 'cache']) {
    assert(good[part] && typeof good[part].known === 'boolean' && bad[part] && typeof bad[part].known === 'boolean', `the ${part} part answers in both runs; got ${show([good[part], bad[part]]).slice(0, 300)}`);
  }
});

test('FS22 (plan FS17) [story 96 AC6; Decision 7]: status calls headersAt, not firmwareHeadersIn; headersAt answers addresses present, and those labelled NostrEvent', async () => {
  const text = require('fs').readFileSync(STATUS_FILE, 'utf8');
  assert(!text.includes('firmwareHeadersIn'), 'status.js no longer holds firmwareHeadersIn');
  const C = require(CONCEPTS_FILE);
  assert(typeof C.headersAt === 'function', '_concepts exports headersAt');
  const state = F.withoutLabel(await F.seededOverTodayState(), headerOf('dog'));
  const dir = F.tmp('status-firmware-headers-at-');
  const stateFile = path.join(dir, 'state.json');
  require('fs').writeFileSync(stateFile, JSON.stringify(state));
  const script = [
    "'use strict';",
    "for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};",
    `const E = require(${show(path.join(ROOT, 'test/helpers/cypherEngine.js'))});`,
    `const C = require(${show(CONCEPTS_FILE)});`,
    `const state = JSON.parse(require('fs').readFileSync(${show(stateFile)}, 'utf8'));`,
    'const read = async (q, p) => E.run(state, q, p || {}).rows;',
    `C.headersAt(read, [${show(headerOf('dog'))}, ${show(headerOf('word'))}]).then((r) => process.stdout.write('RESULT:' + JSON.stringify(r) + '\\n'), (e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) }) + '\\n'));`,
  ].join('\n');
  const file = path.join(dir, 'headers-at.js');
  require('fs').writeFileSync(file, script);
  const r = require('child_process').spawnSync(process.execPath, [file], { cwd: ROOT, env: F.envFor(dir, {}), encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child printed no result: ${(r.stderr || '').slice(-400)}`);
  const got = JSON.parse(line.slice(7));
  assert(!got.error, `the child failed: ${got.error}`);
  assert(show([...got.present].sort()) === show([headerOf('dog'), headerOf('word')].sort()) && show(got.withLetters) === show([headerOf('word')]),
    `present: both addresses; withLetters: word's only; got ${show(got)}`);
});

// ── story 96, review round 1 (findings 5, 6 and 8) ──

test('FS23 [story 96 AC6; review finding 6, S3 and S11]: seeded, every header then removed, no folder: none of the 41 the list names, the list\'s version named, and no files carried', () => {
  const p = noFolder(seededWithout(SLUGS.map(headerOf))).part;
  assert(p.installed === 'none' && p.concepts === 41 && p.basis === 'list', `none of 41, basis list; got ${show({ installed: p.installed, concepts: p.concepts, basis: p.basis })}`);
  const first = firstSentence(p.note);
  assert(first === 'Firmware is not installed: none of the 41 concepts lifecycle seed-firmware installed (firmware 1.0.0) are in the graph, and this instance carries no firmware files.',
    `the first sentence names the list's version and carries nothing; got ${show(first)}`);
});

test('FS24 [story 96 AC6; Decision 7; review finding 5, X2 and S1]: the driver failing while the graph seam answers: the firmware part is known, so status loads the reader through its own read', () => {
  const out = noFolder(seeded(), { runs: [{ failDriver: true }] });
  const fw = out.runs[0].firmware;
  assert(fw && fw.known === true && fw.installed === 'all' && fw.concepts === 41 && fw.basis === 'list', `known, all 41 of the list; got ${show(fw).slice(0, 300)}`);
});

test('FS25 [review finding 8, K7]: firmwareHeadersIn answers present only the slugs whose address the read found', () => {
  const dir = F.tmp('status-firmware-fhi-absent-');
  const script = [
    "'use strict';",
    "for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};",
    `const C = require(${show(CONCEPTS_FILE)});`,
    `const TA = ${show(TA)};`,
    "const read = async () => [{ uuid: `39998:${TA}:dog`, letter: true }];",
    "C.firmwareHeadersIn(read, ['word', 'dog', 'set']).then((r) => process.stdout.write('RESULT:' + JSON.stringify(r) + '\\n'), (e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) }) + '\\n'));",
  ].join('\n');
  const file = path.join(dir, 'fhi.js');
  require('fs').writeFileSync(file, script);
  const r = require('child_process').spawnSync(process.execPath, [file], { cwd: ROOT, env: F.envFor(dir, {}), encoding: 'utf8', timeout: 60000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child printed no result: ${(r.stderr || '').slice(-400)}`);
  const got = JSON.parse(line.slice(7));
  assert(!got.error, `the child failed: ${got.error}`);
  assert(show(got.present) === show(['dog']) && show(got.withLetters) === show(['dog']), `present and withLetters: dog alone; got ${show(got)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
