'use strict';
/**
 * The graph story graph-operations-first-slice #78's suite seeds for test/helpers/graphFake.js: graph list-misfits with
 * no concept, which judges every concept (ADR graph-operations-first-slice/0078). It starts from
 * test/helpers/misfitsGraph.js's seed, whose header says what it holds: beagle (its section requires a name, a slug and
 * a description) and gadget (name, slug and size, an integer; color only red or green; nothing else) with schemas,
 * scroll with none, twoFaced in pet and gadget (each section lacking a required field), the elements whose JSON can't
 * be read or that have none, Dutch, Lop and OTHER's score.
 *
 * To that it adds, by the state's own builder ("lacks size" is a gadget section with a name and a slug only):
 *   both          '…0001', made here, in gadget's superset and beagle's: a gadget section that lacks size and a beagle
 *                 section with no description, so it fails each concept
 *   fwMisfitA     '…0002', a node at an address of firmware's own nodes (K.firmwareNodeAddresses()) that is no firmware
 *                 concept's and no element file's, in gadget, its section lacking size
 *   scrollGadget  '…0003', made here, in scroll's superset and gadget's, its gadget section lacking size
 *   fwMisfitB     '…0004', another such firmware node, in gadget, lacking size. Its key sorts apart from fwMisfitA's
 *   fwHeader      '…0005', a firmware concept's header (K.isFirmware: set's), in gadget, its gadget section, which lacks
 *                 size, kept beside in tapestryOwnSections
 *   fwFits        '…0006', a firmware node in gadget whose section fits
 *   fwNoJson      '…0007', a firmware node in gadget with no json tag
 *   ace           the admin's beagle, whose author isn't scored, joins gadget beside, its section lacking size
 *   broken        a concept whose JSON schema node holds a schema that doesn't compile, with one element, brokenOne
 *   twoSchemas    a concept with two JSON schema nodes, with one element, twoOne
 *   onlyScroll    made here, an element of scroll alone, its JSON doesn't parse
 *   underScroll   in scroll's superset, nodes no walk takes: a change entry, a node with no tapestryKey and one keyed '{}'
 *
 * The firmware nodes' addresses need the run's assistant key and firmware folder, so they are worked out in a child
 * process with the environment the harness gives a run (graphOpsSuite's childEnv), from the target lifecycle
 * seed-firmware builds. If the target answers a problem there, the seed throws, saying so.
 *
 * Since story graph-operations-first-slice #110 (ADR graph-operations-first-slice/0110), what firmware made is read from
 * the installed-firmware list, not the files: the seed holds that list (test/helpers/firmwareListSeed.js), naming every
 * node of the target but its relationship letters' stand-ins, and the target's relationships. A node the list doesn't
 * name isn't firmware's, whatever its shape. addSetLinks names the set links' nodes in it too; their look-alikes stay
 * out. Because the list is in the seed, a run's harness adds none, and a state read after a run compares with the seed.
 *
 * seedWholeMisfits() → misfitsGraph's seed ({ state, keys, uuids, file, … }) with the keys above, and fwAddresses.
 * addBrokenConcepts(state, n) adds n more concepts with schemas that don't compile, each with one element → their keys.
 * addProbes(state, keys, fwAddresses) adds, for the cases story 78's review asked for, by the state's own builder:
 *   listOnly     a concept whose header is a ListHeader alone, with a schema; listOnlyOne, its element, lacks size
 *   waits        a concept whose schema requires only graphContext of the whole JSON, so an empty JSON waits for the
 *                derive step and fails nothing else; waitsOne, its element, holds a size that isn't an integer
 *   deepOne      in a set of a set of gadget's superset, two propagations down, lacking size
 *   strayOne     an element of a concept whose initiation leads to a node that isn't a superset: no thread reaches it
 *   setLink      a node at the address firmware's install gives a set's relationship letter, in gadget, no json tag
 *   odd          a gadget element whose tapestryKey is 37 characters, a UUID and one more, lacking size
 *   headerEntry  a change entry labelled ConceptHeader too
 *   and a second IS_THE_JSON_SCHEMA_FOR link from gadget's one JSON schema node to its header
 *   → their keys, with setLinkAddress.
 * firmwareSetLinks() and addSetLinks(state, keys, links) add the nodes lifecycle seed-firmware leaves for firmware's
 * set links, with their install record, and their look-alikes (story graph-operations-first-slice #95; each function's
 * comment says what it adds).
 * LIST is the list's address; listed(state) the addresses it names; nameInList(state, addresses) names more.
 */

const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./graphOpsSuite');
const MG = require('./misfitsGraph');
const P = require('./propertyGraph');
const IG = require('./installedFirmwareGraph');
const SL = require('./firmwareListSeed');

const { TA, ADMIN, ROOT } = S;
const KEYS = Object.freeze({
  both: '00000000-0000-0000-0078-000000000001',
  fwMisfitA: '00000000-0000-0000-0078-000000000002',
  scrollGadget: '00000000-0000-0000-0078-000000000003',
  fwMisfitB: '00000000-0000-0000-0078-000000000004',
  fwHeader: '00000000-0000-0000-0078-000000000005',
  fwFits: '00000000-0000-0000-0078-000000000006',
  fwNoJson: '00000000-0000-0000-0078-000000000007',
});
/** A schema ajv refuses to compile: a type that names no type. */
const BROKEN_SCHEMA = Object.freeze({ type: 'object', properties: { size: { type: 'not-a-type' } } });

/**
 * Firmware's own addresses for this run, from the target lifecycle seed-firmware builds, in a child with the run's
 * environment → { addresses, setHeader, problems, letters, listNodes, listRelationships }:
 *   addresses          the target's 39999 nodes that are neither elements nor relationship letters, sorted: the free
 *                      ones are where the seed puts fwMisfitA, fwMisfitB, fwFits and fwNoJson
 *   setHeader          set's header address, when the target has it
 *   letters            the addresses the target gives its sets' relationship letters (stand-ins: the install puts each
 *                      at a d-tag of its own)
 *   listNodes          every address of the target but the letters': what the seed's list names
 *   listRelationships  the target's relationships that touch no letter, in the list's shape
 */
const LIST = `39999:${TA}:${IG.INSTALLED_D}`;
function firmwareAddresses() {
  const dir = S.tmp('whole-misfits-fw-');
  const child = spawnSync(process.execPath, ['-e', `
    const F = require(${JSON.stringify(path.join(ROOT, 'src/api/normalize/firmware.js'))});
    const target = require(${JSON.stringify(path.join(ROOT, 'src/firmware/target.js'))}).buildTarget({ dir: F.firmwareDir(), ta: '${TA}' });
    const nodes = (target.nodes || []).filter((n) => n && typeof n.address === 'string');
    const letters = nodes.filter((n) => n.letter).map((n) => n.address).sort();
    const isLetter = new Set(letters);
    const addresses = nodes.filter((n) => !n.letter && n.role !== 'element' && n.address.startsWith('39999:')).map((n) => n.address).sort();
    const setHeader = '39998:${TA}:set';
    const listNodes = nodes.filter((n) => !isLetter.has(n.address)).map((n) => n.address);
    const listRelationships = (target.relationships || []).filter((r) => r && !isLetter.has(r.from) && !isLetter.has(r.to))
      .map((r) => ({ nodeFrom: { slug: r.from }, relationshipType: { slug: r.type }, nodeTo: { slug: r.to } }));
    process.stdout.write('RESULT:' + JSON.stringify({ addresses, problems: (target.problems || []).map((p) => (p && p.message) || String(p)), setHeader: nodes.some((n) => n.address === setHeader) ? setHeader : null, letters, listNodes, listRelationships }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024 });
  const line = (child.stdout || '').split('RESULT:')[1];
  if (!line) throw new Error(`wholeMisfitsGraph: the child gave no firmware addresses: ${(child.stderr || '').slice(-600)}`);
  return JSON.parse(line);
}

/** The list node's json tag in `state`, and its parsed JSON; null when the state holds no list. */
function listTag(state) {
  const node = state.nodes.find((n) => n.props && n.props.uuid === LIST && !n.labels.includes('NostrEventTag'));
  if (!node) return null;
  const rel = state.rels.find((r) => r.type === 'HAS_TAG' && r.from === node.eid && (state.nodes.find((t) => t.eid === r.to) || { props: {} }).props.type === 'json');
  const tag = rel && state.nodes.find((t) => t.eid === rel.to);
  return tag ? { tag, json: JSON.parse(tag.props.value) } : null;
}
/** The addresses the seed's installed-firmware list names. */
function listed(state) {
  const t = listTag(state);
  return t ? t.json.graph.nodes.map((n) => n.uuid || n.slug) : [];
}
/** Names `addresses` in the seed's installed-firmware list too; `state` is changed in place. */
function nameInList(state, addresses) {
  const t = listTag(state);
  if (!t) throw new Error('wholeMisfitsGraph: the state holds no installed-firmware list');
  const have = new Set(t.json.graph.nodes.map((n) => n.uuid || n.slug));
  for (const a of addresses) if (!have.has(a)) { t.json.graph.nodes.push({ slug: a, uuid: a, name: a }); have.add(a); }
  t.tag.props.value = JSON.stringify(t.json);
}

/** A concept header by hand, with its superset; `schemas` JSON schema nodes, each holding `schema`. → { header, superset } */
function conceptWith(b, d, schemas, schema, labels = ['ListHeader', 'ConceptHeader']) {
  const header = b.lettered({ uuid: `39998:${TA}:${d}`, kind: 39998, labels, name: d, tags: [['d', d], ['names', d, `${d}s`], ['slug', d], ['json', JSON.stringify({ conceptHeader: { oNames: { singular: d, plural: `${d}s` }, oSlugs: { singular: d, plural: `${d}s` }, oKeys: { singular: d, plural: `${d}s` } } })]] });
  const superset = b.lettered({ uuid: `39999:${TA}:${d}-superset`, labels: ['ListItem', 'Superset'], name: `superset for the concept of ${d}s`, tags: [['d', `${d}-superset`], ['name', `superset for the concept of ${d}s`]] });
  b.link(header, 'IS_THE_CONCEPT_FOR', superset);
  for (let i = 0; i < schemas; i++) {
    const js = b.lettered({ uuid: `39999:${TA}:${d}-schema${i ? `-${i}` : ''}`, labels: ['ListItem', 'JSONSchema'], name: `JSON schema for ${d}`, tags: [['d', `${d}-schema${i ? `-${i}` : ''}`], ['name', `JSON schema for ${d}`], ['json', JSON.stringify({ word: { slug: `${d}-schema`, name: `JSON schema for ${d}`, wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: schema })]] });
    b.link(js, 'IS_THE_JSON_SCHEMA_FOR', header);
  }
  return { header, superset };
}

/** An element made here under each of `holders`, its JSON the text given (null: no json tag). */
function madeHere(b, { name, holders, json, key = null, uuid = null }) {
  const slug = P.slugOf(name);
  const n = b.add(['ListItem', 'TapestryNode'], { uuid: uuid || `39999:${TA}:${slug}-78`, kind: 39999, pubkey: TA, name, tapestryValue: name, created_at: 1763000000, tapestryKey: key || b.key() });
  const tags = [['d', (uuid || `39999:${TA}:${slug}-78`).split(':').slice(2).join(':')], ['name', name], ...(json === null ? [] : [['json', json]])];
  tags.forEach((t, i) => b.tag(n, t, i));
  for (const h of holders) b.link(h, 'HAS_ELEMENT', n);
  return n;
}

const wordOf = (name, types) => ({ slug: P.slugOf(name), name, wordTypes: ['word', ...types] });
const lacksSize = (name) => ({ name, slug: P.slugOf(name) });

/** `n` more concepts with schemas that don't compile, each with one element made here → their header keys. */
function addBrokenConcepts(state, n) {
  const b = P.over(state);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = `broken-${String(i).padStart(2, '0')}`;
    const { header, superset } = conceptWith(b, d, 1, BROKEN_SCHEMA);
    madeHere(b, { name: `${d} one`, holders: [superset], json: JSON.stringify({ word: wordOf(`${d} one`, [d]), [d]: { name: `${d} one`, slug: P.slugOf(`${d} one`) } }) });
    out.push(header.props.tapestryKey);
  }
  return out;
}

/** A schema for the whole JSON that asks for a section `key` holding an integer size. */
const sectionSchema = (key) => ({ type: 'object', required: [key], properties: { [key]: { type: 'object', required: ['size'], properties: { size: { type: 'integer' } } } } });

function addProbes(state, k, fw) {
  const b = P.over(state);
  const gadgetSup = b.byKey(k.gadgetSuperset);
  const gadget = b.byKey(k.gadget);
  if (!gadgetSup || !gadget) throw new Error("wholeMisfitsGraph: the seed lacks gadget's header or superset");
  const out = {};

  const listOnly = conceptWith(b, 'listonly', 1, sectionSchema('listonly'), ['ListHeader']);
  out.listOnly = listOnly.header.props.tapestryKey;
  out.listOnlyOne = madeHere(b, { name: 'List Only One', holders: [listOnly.superset], json: JSON.stringify({ word: wordOf('List Only One', ['listonly']), listonly: lacksSize('List Only One') }) }).props.tapestryKey;

  const waits = conceptWith(b, 'waits', 1, { type: 'object', required: ['graphContext'], properties: { waits: { type: 'object', properties: { size: { type: 'integer' } } } } });
  out.waits = waits.header.props.tapestryKey;
  out.waitsOne = madeHere(b, { name: 'Waits One', holders: [waits.superset], json: JSON.stringify({ word: wordOf('Waits One', ['waits']), waits: { size: 'big' } }) }).props.tapestryKey;

  const set = (d, parent) => {
    const n = b.lettered({ uuid: `39999:${TA}:${d}`, labels: ['ListItem', 'Set'], name: d, tags: [['d', d], ['name', d]] });
    b.link(parent, 'IS_A_SUPERSET_OF', n);
    return n;
  };
  const deep = set('deep-set-2', set('deep-set-1', gadgetSup));
  out.deepOne = madeHere(b, { name: 'Deep One', holders: [deep], json: JSON.stringify({ word: wordOf('Deep One', ['gadget']), gadget: lacksSize('Deep One') }) }).props.tapestryKey;

  const stray = b.lettered({ uuid: `39998:${TA}:stray`, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: 'stray', tags: [['d', 'stray'], ['names', 'stray', 'strays'], ['slug', 'stray']] });
  const notSuperset = b.lettered({ uuid: `39999:${TA}:stray-start`, labels: ['ListItem'], name: 'not a superset', tags: [['d', 'stray-start'], ['name', 'not a superset']] });
  b.link(stray, 'IS_THE_CONCEPT_FOR', notSuperset);
  out.strayOne = madeHere(b, { name: 'Stray One', holders: [notSuperset], json: JSON.stringify({ word: wordOf('Stray One', ['stray']), gadget: lacksSize('Stray One') }) }).props.tapestryKey;

  const letter = (fw.letters || []).find((a) => !b.byUuid(a));
  if (!letter) throw new Error("wholeMisfitsGraph: firmware's install gives no free relationship letter address");
  out.setLinkAddress = letter;
  out.setLink = madeHere(b, { name: 'Set Link', holders: [gadgetSup], uuid: letter, json: null }).props.tapestryKey;

  out.odd = madeHere(b, { name: 'Odd Key', holders: [gadgetSup], key: `${KEYS.both.slice(0, -1)}80`, json: JSON.stringify({ word: wordOf('Odd Key', ['gadget']), gadget: lacksSize('Odd Key') }) }).props.tapestryKey;

  out.headerEntry = b.add(['GraphChange', 'ConceptHeader', 'TapestryNode'], { tapestryKey: b.key(), at: '2026-01-01T00:00:00.000Z', byRole: 'owner', operation: 'graph create-concept', keys: [], changes: '[]' }).props.tapestryKey;

  const schemaLink = state.rels.find((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === gadget.eid);
  if (!schemaLink) throw new Error("wholeMisfitsGraph: gadget has no JSON schema node");
  state.rels.push({ eid: state.nextEid++, type: 'IS_THE_JSON_SCHEMA_FOR', from: schemaLink.from, to: gadget.eid, props: {} });
  return out;
}

/**
 * What firmware's install target holds for its sets' links in this run's environment, in a child (story
 * graph-operations-first-slice #95) → { version, source, links, setFiles, elementFile, problems }: links are the
 * target's nodes that have a letter, each { address (the stand-in), name, tags, file, cameFrom }; elementFile the file of
 * one of firmware's elements.
 */
function firmwareSetLinks() {
  const dir = S.tmp('whole-misfits-links-');
  const child = spawnSync(process.execPath, ['-e', `
    const F = require(${JSON.stringify(path.join(ROOT, 'src/api/normalize/firmware.js'))});
    const target = require(${JSON.stringify(path.join(ROOT, 'src/firmware/target.js'))}).buildTarget({ dir: F.firmwareDir(), ta: '${TA}' });
    const nodes = target.nodes || [];
    const links = nodes.filter((n) => n && n.letter).map((n) => ({ address: n.address, name: n.name, tags: n.tags, file: n.file, cameFrom: n.cameFrom }));
    const element = nodes.find((n) => n && n.role === 'element' && typeof n.file === 'string');
    process.stdout.write('RESULT:' + JSON.stringify({ version: target.version, source: target.source && target.source.digest, links, setFiles: nodes.filter((n) => n && n.role === 'set').map((n) => n.file), elementFile: element ? element.file : null, problems: target.problems || [] }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024 });
  const line = (child.stdout || '').split('RESULT:')[1];
  if (!line) throw new Error(`wholeMisfitsGraph: the child gave no set links: ${(child.stderr || '').slice(-600)}`);
  return JSON.parse(line);
}

/**
 * The nodes lifecycle seed-firmware leaves for firmware's set links, and their look-alikes, each an element of gadget's
 * superset, the concept the seed judges with a schema, so that one with no json tag is named no-json (story
 * graph-operations-first-slice #95; its test plan, "The graphs"). `fl` is firmwareSetLinks()'s answer.
 *   links         one for each of the target's set links: at a random d-tag, the target's name and tags but d, the
 *                 assistant as author, no json tag, cameFrom and installed as the install writes them
 *   alike         as the first, at another random d-tag, with neither property
 *   halfInstalled, halfCameFrom   as alike with installed alone, or cameFrom alone
 *   otherFile     as alike with the whole record, its cameFrom naming a path no set file of the firmware has
 *   elementFile   as alike with the whole record, its cameFrom naming one of firmware's elements' files
 *   theirs        as the first with the whole record, by another author
 *   badRecord     as alike with cameFrom right and installed '[1]'; badRecord2 with installed {"digest":1,"parts":{}}
 *   oldSet        a node labelled Set, at an address the target doesn't list, with no letter tags and the first's
 *                 whole record: a set whose slug a release changed and whose file it kept
 *   recordOnly    a node of the assistant's with the first's name and whole record and none of the letter tags
 *   bigRecord     as the first, its installed record over 10,000 characters
 * The 22 are named in the state's installed-firmware list (story graph-operations-first-slice #110); no look-alike is.
 * → { links: [{ key, address, file }], alike, halfInstalled, halfCameFrom, otherFile, elementFile, theirs, badRecord,
 *     badRecord2, oldSet, recordOnly, bigRecord } (keys), with record(file), the record given a node for a file.
 */
const OTHER_AUTHOR = 'ef'.repeat(32);
function addSetLinks(state, k, fl) {
  const b = P.over(state);
  const gadgetSup = b.byKey(k.gadgetSuperset);
  if (!gadgetSup) throw new Error("wholeMisfitsGraph: the seed lacks gadget's superset");
  if (!fl.links.length) throw new Error("wholeMisfitsGraph: firmware's target holds no set links");
  const crypto = require('crypto');
  const sha = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
  const record = (file, link) => ({
    cameFrom: JSON.stringify({ kind: 'file', address: file, id: (link && link.cameFrom && link.cameFrom.id) || sha(file) }),
    installed: JSON.stringify({ version: fl.version, source: fl.source, digest: sha(`node ${file}`), parts: { name: sha('name'), tags: sha('tags') }, at: '2026-12-10T00:00:00.000Z' }),
  });
  const LETTER = new Set(['nodeFrom', 'nodeTo', 'relationshipType']);
  const make = (link, { props = {}, author = TA, d = crypto.randomBytes(16).toString('hex'), labels = ['ListItem', 'TapestryNode'], letter = true } = {}) => {
    const uuid = `39999:${author}:${d}`;
    const n = b.add(labels, { uuid, kind: 39999, pubkey: author, name: link.name, created_at: 1763000000, tapestryKey: b.key(), ...props });
    link.tags.filter((t) => letter || !LETTER.has(t[0])).map((t) => (t[0] === 'd' ? ['d', d] : t)).forEach((t, i) => b.tag(n, t, i));
    b.link(gadgetSup, 'HAS_ELEMENT', n);
    return n;
  };
  const first = fl.links[0];
  const out = { links: [] };
  for (const link of fl.links) {
    const n = make(link, { props: record(link.file, link) });
    out.links.push({ key: n.props.tapestryKey, address: n.props.uuid, file: link.file });
  }
  // Story 110: a set link's node is firmware's because the installed-firmware list names it, not for its shape.
  if (listed(state).length) nameInList(state, out.links.map((l) => l.address));
  const whole = record(first.file, first);
  out.alike = make(first).props.tapestryKey;
  out.halfInstalled = make(first, { props: { installed: whole.installed } }).props.tapestryKey;
  out.halfCameFrom = make(first, { props: { cameFrom: whole.cameFrom } }).props.tapestryKey;
  out.otherFile = make(first, { props: record('concepts/no-such-concept/sets/no-such-set.json') }).props.tapestryKey;
  if (!fl.elementFile) throw new Error("wholeMisfitsGraph: firmware's target holds no element file");
  out.elementFile = make(first, { props: record(fl.elementFile) }).props.tapestryKey;
  out.theirs = make(first, { props: whole, author: OTHER_AUTHOR }).props.tapestryKey;
  out.badRecord = make(first, { props: { cameFrom: whole.cameFrom, installed: '[1]' } }).props.tapestryKey;
  out.badRecord2 = make(first, { props: { cameFrom: whole.cameFrom, installed: JSON.stringify({ digest: 1, parts: {} }) } }).props.tapestryKey;
  out.oldSet = make(first, { props: whole, d: 'a-set-slug-the-target-dropped', labels: ['ListItem', 'Set', 'TapestryNode'], letter: false }).props.tapestryKey;
  out.recordOnly = make(first, { props: whole, letter: false }).props.tapestryKey;
  const big = JSON.parse(whole.installed);
  big.parts.pad = 'p'.repeat(12000);
  out.bigRecord = make(first, { props: { cameFrom: whole.cameFrom, installed: JSON.stringify(big) } }).props.tapestryKey;
  out.record = record;
  return out;
}

async function seedWholeMisfits() {
  const fw = firmwareAddresses();
  if (fw.problems.length) throw new Error(`wholeMisfitsGraph: firmware's target answers a problem in the run's environment: ${fw.problems.join('; ')}`);
  if (fw.addresses.length < 4) throw new Error(`wholeMisfitsGraph: firmware gives fewer than four addresses of its own nodes to seed; got ${fw.addresses.length}`);
  if (!fw.setHeader) throw new Error("wholeMisfitsGraph: set's header address isn't a firmware concept's in the run's environment");
  const seed = await MG.seedMisfits();
  const s = seed.state;
  const k = seed.keys;
  const b = P.over(s);
  const nodeOf = (key) => b.byKey(key);
  const supOf = (header) => s.nodes.find((n) => n.eid === (s.rels.find((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === header.eid) || {}).to);
  const gadgetSup = nodeOf(k.gadgetSuperset);
  const beagleSup = nodeOf(k.beagleSuperset);
  const scrollSup = supOf(nodeOf(k.scroll));
  if (!gadgetSup || !beagleSup || !scrollSup) throw new Error('wholeMisfitsGraph: the seed lacks gadget\'s, beagle\'s or scroll\'s superset');
  const free = fw.addresses.filter((a) => !b.byUuid(a));
  const [aAt, bAt, fitsAt, noJsonAt] = free;
  if (!noJsonAt) throw new Error('wholeMisfitsGraph: too few free firmware addresses');

  const gadgetJson = (name, section) => JSON.stringify({ word: wordOf(name, ['gadget']), gadget: section });
  k.both = madeHere(b, { name: 'Both', holders: [gadgetSup, beagleSup], key: KEYS.both, json: JSON.stringify({ word: wordOf('Both', ['beagle', 'gadget']), beagle: lacksSize('Both'), gadget: lacksSize('Both') }) }).props.tapestryKey;
  k.fwMisfitA = madeHere(b, { name: 'Firmware A', holders: [gadgetSup], key: KEYS.fwMisfitA, uuid: aAt, json: gadgetJson('Firmware A', lacksSize('Firmware A')) }).props.tapestryKey;
  k.scrollGadget = madeHere(b, { name: 'Scroll Gadget', holders: [scrollSup, gadgetSup], key: KEYS.scrollGadget, json: JSON.stringify({ word: wordOf('Scroll Gadget', ['scroll', 'gadget']), scroll: lacksSize('Scroll Gadget'), gadget: lacksSize('Scroll Gadget') }) }).props.tapestryKey;
  k.fwMisfitB = madeHere(b, { name: 'Firmware B', holders: [gadgetSup], key: KEYS.fwMisfitB, uuid: bAt, json: gadgetJson('Firmware B', lacksSize('Firmware B')) }).props.tapestryKey;
  k.fwFits = madeHere(b, { name: 'Firmware Fits', holders: [gadgetSup], key: KEYS.fwFits, uuid: fitsAt, json: gadgetJson('Firmware Fits', { ...lacksSize('Firmware Fits'), size: 4 }) }).props.tapestryKey;
  k.fwNoJson = madeHere(b, { name: 'Firmware No Json', holders: [gadgetSup], key: KEYS.fwNoJson, uuid: noJsonAt, json: null }).props.tapestryKey;

  // set's header, a firmware concept's: its tapestryKey moved to sort among the firmware misfits, its gadget section beside.
  const header = b.byUuid(fw.setHeader);
  if (!header) throw new Error(`wholeMisfitsGraph: the seed has no node at ${fw.setHeader}`);
  for (const [name, key] of Object.entries(k)) if (key === header.props.tapestryKey) k[name] = KEYS.fwHeader;
  if (k.fw && k.fw.set) k.fw.set = KEYS.fwHeader;
  header.props.tapestryKey = KEYS.fwHeader;
  header.props.tapestryOwnSections = JSON.stringify({ gadget: lacksSize('set') });
  b.link(gadgetSup, 'HAS_ELEMENT', header);
  k.fwHeader = KEYS.fwHeader;

  // ace, the admin's, joins gadget beside its letter, as graph add-to-concept with tolerate leaves it.
  const ace = nodeOf(k.ace);
  ace.props.tapestryOwnSections = JSON.stringify({ gadget: lacksSize('Ace') });
  b.link(gadgetSup, 'HAS_ELEMENT', ace);

  const broken = conceptWith(b, 'broken', 1, BROKEN_SCHEMA);
  k.broken = broken.header.props.tapestryKey;
  k.brokenOne = madeHere(b, { name: 'Broken One', holders: [broken.superset], json: JSON.stringify({ word: wordOf('Broken One', ['broken']), broken: lacksSize('Broken One') }) }).props.tapestryKey;
  const two = conceptWith(b, 'two-schemas', 2, { type: 'object' });
  k.twoSchemas = two.header.props.tapestryKey;
  k.twoOne = madeHere(b, { name: 'Two One', holders: [two.superset], json: JSON.stringify({ word: wordOf('Two One', ['twoSchemas']), twoSchemas: lacksSize('Two One') }) }).props.tapestryKey;
  k.onlyScroll = madeHere(b, { name: 'Only Scroll', holders: [scrollSup], json: '{"scroll": {"name": "Only' }).props.tapestryKey;

  // What no walk takes: a change entry, a node with no tapestryKey and one keyed '{}', each an element of scroll.
  const entry = b.add(['GraphChange', 'TapestryNode'], { tapestryKey: b.key(), at: '2026-01-01T00:00:00.000Z', byRole: 'owner', operation: 'graph add-to-concept', keys: [], changes: '[]' });
  const keyless = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:keyless-78`, kind: 39999, pubkey: TA, name: 'Keyless' });
  const braced = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:braced-78`, kind: 39999, pubkey: TA, name: 'Braced', tapestryKey: '{}' });
  for (const n of [entry, keyless, braced]) b.link(scrollSup, 'HAS_ELEMENT', n);
  k.underScrollEntry = entry.props.tapestryKey;

  // The installed-firmware list: the target's nodes but its letters' stand-ins, and its relationships.
  SL.addSeedList(s, { ta: TA, nodes: fw.listNodes, relationships: fw.listRelationships });

  seed.fwAddresses = { a: aAt, b: bAt, fits: fitsAt, noJson: noJsonAt, header: fw.setHeader, letters: fw.letters };
  return seed;
}

module.exports = { seedWholeMisfits, addBrokenConcepts, addProbes, addSetLinks, firmwareAddresses, firmwareSetLinks, listed, nameInList, LIST, KEYS, BROKEN_SCHEMA, ADMIN, OTHER_AUTHOR };
