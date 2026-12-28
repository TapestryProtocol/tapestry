'use strict';
/**
 * Loading a weft into a graph that runs firmware v2 (ADR fibercode-v2/0002): what lifecycle load-weft, its dry run and
 * list-wefts share.
 *
 *   textOf(body)           the uploaded file's text, refused when it isn't UTF-8
 *   planLoad(read, body)   everything judged and nothing written, read through `read`: { weft, sha256, was, target, sums,
 *                          textFile, described, changes, moves, movesKept, changesKept, relabelled, already, skipped, retired, marks, links, watch, foreseen, text }. The weft is read strictly,
 *                          then woven by fibercode's own weaver with the warp and every weft the graph has loaded, then set against the graph as it is
 *                          now. target holds only what isn't there yet. Each refusal below is thrown from here
 *   REFUSALS               those refusals, for the declaration
 *
 * A weft that names a text file, its descriptions and schemas, is loaded with it: the body is the .weft and then the text
 * file. That is checked against the hash the weft names, kept with the weft, and each node's description written where
 * the app keeps one. Each field's schema, and each concept's list of what it requires, is put together into the concept's
 * one JSON schema (ADR fibercode-v2/0007). A thing here already that doesn't fit it stays as it is, and the load goes
 * through: graph list-misfits names it. A field that isn't given a schema is left out of the concept's.
 *
 * The text file may give a thing its fields' values too, under the key fields (ADR fibercode-v2/0009). A value that points
 * at a node is {"node": <number>} there, and tapestry:<key> on the thing.
 *
 * It may say why a node was retired and what replaces it, under the key retired. Where a field has one replacement, a
 * person's value under it moves there, listed in moves, and stays where the new field has one (_replaced.js).
 *
 * A newer version of a weft already loaded adds its new nodes and links to the ones here. A label or a description it
 * changes is changed here too, unless someone edited it here (_renew.js): that stays, and changesKept counts it. And what was deleted here since isn't put back: a new link to it is left out
 * (skipped counts those).
 *
 * What it marks retired (fibercode's SPEC.md, Retiring) never takes a person's work away. A retired node stays with all
 * its links, marked, since a person's own nodes may use it in ways no link shows, such as a field's value in a node's
 * JSON. Only the links it retires go, and of those only what a file of this weft wrote and nobody added to: `links.out`,
 * and links.kept counts the others. One at a retired node stays, since the node does. In a graph that never held the
 * weft, a retired node isn't written at all, unless another loaded weft still names it.
 */

const { refusal } = require('../../refusal');
const K = require('../../../lib/tapestry-key-cypher');

const MAX_NODES = 5000;
const MAX_BYTES = 16 * 1024 * 1024;
const NAMED = 5;
const R = (code, status, when) => Object.freeze({ code, status, when });
const NOT_SEEDED = R('not-seeded', 409, 'The graph holds no firmware v2 that lifecycle seed-warp wrote, or not the warp the app carries, so there is nothing to weave a weft onto');
const NO_ASSISTANT = R('no-assistant', 409, "The instance has no assistant key, whose pubkey every node's address carries");
const BAD_WEFT = R('bad-weft', 400, "The file isn't a weft in canonical fibercode, or a node of it holds something the app has no place for; the refusal names the line or the node");
const TOO_BIG = R('too-big', 413, `The weft has more than ${MAX_NODES} nodes`);
const WRONG_WARP = R('wrong-warp', 409, 'The weft is woven onto another warp than the one the graph runs');
const MISSING_STRATUM = R('missing-stratum', 409, "A weft it sits on isn't loaded, or is loaded in an older version than it needs");
const ALREADY_LOADED = R('already-loaded', 409, 'This version of the weft, or a later one, is loaded already, or it is the file of a tapestry made here, whose nodes are in local');
const NOT_APPEND_ONLY = R('not-append-only', 409, 'A newer version of a loaded weft that removes a node, a triple or a weft beneath it. Wefts only grow: taking something out needs a new name');
const WONT_WEAVE = R('wont-weave', 409, "Fibercode's weaver refuses it beside the loaded wefts: it names a number nothing defines, or shares a number block with a weft beneath it");
const MISSING_NODE = R('missing-node', 409, 'It links to nodes of the warp or of a loaded weft that were deleted from this graph since');
const ALIAS_TAKEN = R('alias-taken', 409, 'It declares a link type by a name another node declares already. Neo4j could not tell their links apart');
const RESERVED = R('reserved-name', 409, "Its name is one this app numbers its own nodes by (tag, change, person, card, counter), or it is another local.weft than this instance's, whose numbers this graph uses already");
const DRAFT = R('draft-weft', 409, 'It is meaning, nostr or app from before json, wot and neo4j were split off them, or one of those three for a graph that holds such a draft. Together they would hold the same nodes twice');
const NO_TEXT = R('text-missing', 400, 'It names a text file, with its descriptions and schemas, and the body has none after it');
const WRONG_TEXT = R('wrong-text', 400, 'The text file sent with it is not the one the weft names, or not a canonical one');
const MAX_DESCRIPTION = 10000;
const REFUSALS = Object.freeze([NO_TEXT, WRONG_TEXT, RESERVED, DRAFT, NOT_SEEDED, NO_ASSISTANT, BAD_WEFT, TOO_BIG, WRONG_WARP, MISSING_STRATUM, ALREADY_LOADED, NOT_APPEND_ONLY, WONT_WEAVE, MISSING_NODE, ALIAS_TAKEN]);

const NOTHING = 'Nothing was loaded.';
const no = (r, message) => refusal(r.code, `${message} ${NOTHING}`);
const some = (list) => `${list.slice(0, NAMED).join(', ')}${list.length > NAMED ? ` and ${list.length - NAMED} more` : ''}`;
const ALIAS = /^[A-Z][A-Z0-9_]{0,63}$/;

async function textOf(body) {
  const chunks = [];
  if (body) for await (const chunk of body) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks);
  if (!bytes.length) throw no(BAD_WEFT, 'The file is empty.');
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { throw no(BAD_WEFT, "The file isn't UTF-8 text, which a .weft file is."); }
}

/** Fibercode's own answer, or its refusal as ours. */
async function orRefuse(work, r, says) {
  const fibercode = require('../../../firmware/v2/fibercode');
  try { return await work(); } catch (e) {
    if (await fibercode.isFibercodeError(e)) throw no(r, `${says}: ${e.message}.`);
    throw e;
  }
}

/**
 * What a node says retired it: the weft and the version ("dogs 2"), or the weft alone. An r line doesn't say in which
 * version it came, so the version is known only when the one before it is: `older`, the version loaded until now, or the
 * first, which had nothing to retire (ADR fibercode-v2/0005, Amendment 1).
 */
function retiredBy(file, n, older) {
  const { retiredOf } = require('../../../firmware/v2/fibercode');
  const { name } = file.weft;
  const before = older && retiredOf(older).nodes.has(n);
  const by = before ? older.weft.version : file.weft.version;
  const kept = older && !before ? older.weft.version : 1; // the last version known to have it still
  return by <= kept + 1 ? `${name} ${by}` : name;
}

/** Why a node of the weft can't be a node of the app's, or null. */
function oddNode(contents) {
  const { CONTENTS, nameOf } = require('../../../firmware/v2/target');
  if (contents.name !== undefined && (typeof contents.name !== 'string' || !contents.name.trim())) return 'has an empty name';
  if (!nameOf(contents)) return 'has no name and no sym to call it by';
  const odd = Object.keys(contents).filter((k) => !CONTENTS.includes(k) || typeof contents[k] !== 'string');
  if (odd.length) return `holds ${odd.join(', ')}, which the app has no property for`;
  if (contents.alias !== undefined && !ALIAS.test(contents.alias)) return `has the alias ${JSON.stringify(contents.alias)}, which isn't a link type's name: capitals, digits and underscores, up to 64`;
  return null;
}

/** The weft read, and judged by its header alone against the warp, the wefts loaded and the tapestries exported here. */
async function readWeft(text, warp, loaded, made) {
  const fibercode = require('../../../firmware/v2/fibercode');
  const file = await orRefuse(() => fibercode.read(text), BAD_WEFT, "This isn't a weft in canonical fibercode");
  if (!file.weft) throw no(BAD_WEFT, 'This is a .warp, the firmware itself, and not a .weft.');
  const { name, version, beneath } = file.weft;
  if (K.SERIES.includes(name) && name !== K.LOCAL || name === 'counter') throw no(RESERVED, `A weft can't be named ${name}: the app numbers nodes of its own by that name. Give it another.`);
  if (fibercode.isDraft(file)) throw no(DRAFT, `This ${name} is a draft from before json, wot and neo4j were split off it. Take the current file.`);
  if (fibercode.SPLIT_OFF.includes(name)) {
    for (const w of loaded.values()) {
      if (fibercode.isDraft(await fibercode.read(w.text))) throw no(DRAFT, `This graph holds a draft of ${w.name}, from before json, wot and neo4j were split off, so ${name} could put the same nodes in it twice. Start over from an empty graph to take the current files.`);
    }
  }
  if (file.nodes.size > MAX_NODES) throw no(TOO_BIG, `The weft ${name} has ${file.nodes.size} nodes; one load takes at most ${MAX_NODES}.`);
  if (file.weft.warp !== warp.sha256) throw no(WRONG_WARP, `The weft ${name} is woven onto the warp ${file.weft.warp.slice(0, 12)}…, and this graph runs ${warp.sha256.slice(0, 12)}….`);
  const was = loaded.get(name) || null;
  const mine = was ? null : made.find((w) => w.name === name);
  if (mine) {
    throw no(ALREADY_LOADED, mine.sha256 === fibercode.sha256(text)
      ? `${name} ${version} is already present: it was exported from this graph, and its nodes are here in local.`
      : `${name} is a tapestry made in this graph, exported last as version ${mine.version}, and its nodes are here in local. Loading ${name} ${version} would make a second copy of them.`);
  }
  if (was) {
    if (version < was.version) throw no(ALREADY_LOADED, `${name} ${was.version} is loaded, and this file is ${name} ${version}, an older version. A graph never goes back to one.`);
    if (version === was.version) {
      const same = was.sha256 === fibercode.sha256(text);
      throw no(ALREADY_LOADED, `${name} ${was.version} is loaded already${same ? '' : `, and this file is another ${name} ${version}. A changed weft takes a higher version`}.`);
    }
    const why = fibercode.compat(await fibercode.read(was.text), file);
    if (why.length) throw no(NOT_APPEND_ONLY, `${name} ${version} can't follow ${name} ${was.version}, which is loaded: ${why.join('; ')}. A newer version keeps every line of the one before; to take something out, mark it retired with an r line.`);
  }
  const lacking = beneath.filter(([under, least]) => !loaded.has(under) || loaded.get(under).version < least);
  if (lacking.length) {
    throw no(MISSING_STRATUM, `${name} sits on ${lacking.map(([under, least]) => `${under} ${least} or later, and ${loaded.has(under) ? `${under} ${loaded.get(under).version} is loaded` : `${under} isn't loaded`}`).join('; and on ')}. Load that first.`);
  }
  const odd = [...file.nodes].map(([n, c]) => [n, !Number.isSafeInteger(n) ? 'has too large a number' : oddNode(c)]).filter(([, why]) => why);
  if (odd.length) throw no(BAD_WEFT, `${some(odd.map(([n, why]) => `Node ${n} ${why}`))}.`);
  return { file, was };
}

/**
 * Its text file, judged against it: { described: Map(key → description), schemas: Map(key → schema), values: Map(key →
 * fields), replaced: Map(a retired node's key → the numbers of what replaces it) }.
 */
async function saidBy(name, text, textFile, file) {
  const fibercode = require('../../../firmware/v2/fibercode');
  if (!textFile) {
    if (file.weft.text) throw no(NO_TEXT, `${name} ${file.weft.version} comes with a text file, which holds its descriptions. Send both: the .weft, then the .text.`);
    return { described: new Map(), schemas: new Map(), values: new Map(), replaced: new Map() };
  }
  const why = await orRefuse(() => fibercode.checkText(text, textFile), WRONG_TEXT, "Its text file isn't canonical");
  if (why.length) throw no(WRONG_TEXT, `The text file doesn't belong to this ${name}: ${why.join('; ')}.`);
  const out = new Map();
  const schemas = new Map();
  const values = new Map();
  const replaced = new Map();
  const gone = fibercode.retiredOf(file).nodes;
  for (const [n, { description, schema, fields, retired }] of (await fibercode.readText(textFile)).nodes) {
    if (schema !== undefined) {
      if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) throw no(WRONG_TEXT, `Its text file gives node ${n} a schema that isn't an object.`);
      schemas.set(`${name}#${n}`, schema);
    }
    if (fields !== undefined) {
      if (fields === null || typeof fields !== 'object' || Array.isArray(fields) || !Object.keys(fields).length) throw no(WRONG_TEXT, `Its text file gives node ${n} fields that aren't an object of values.`);
      const said = ['name', 'slug', 'description'].filter((k) => Object.hasOwn(fields, k));
      if (said.length) throw no(WRONG_TEXT, `Its text file gives node ${n} ${said.join(' and ')} among its fields. A name and a slug are the node's own, in the .weft, and a description has its own key.`);
      values.set(`${name}#${n}`, fields);
    }
    if (retired !== undefined) {
      const by = retired !== null && typeof retired === 'object' && !Array.isArray(retired) ? retired.replacedBy || [] : null;
      if (!Array.isArray(by) || !by.every((x) => x && typeof x === 'object' && Object.keys(x).join() === 'node' && Number.isSafeInteger(x.node))) throw no(WRONG_TEXT, `Its text file says of node ${n} that it is retired, and not in the form {"why":"…","replacedBy":[{"node":<number>}]}.`);
      if (!gone.has(n)) throw no(WRONG_TEXT, `Its text file says node ${n} is retired, and the .weft has no r line for it.`);
      replaced.set(`${name}#${n}`, by.map((x) => x.node));
    }
    if (description === undefined) continue;
    if (typeof description !== 'string' || !description.trim() || description.length > MAX_DESCRIPTION) throw no(WRONG_TEXT, `Its text file gives node ${n} a description that isn't words, up to ${MAX_DESCRIPTION} characters.`);
    out.set(`${name}#${n}`, description.trim());
  }
  return { described: out, schemas, values, replaced };
}

/** The key of a number a weft's file uses: the warp's, its own, or that of the one weft beneath it that has it; else null. */
function keyIn(files, file, n) {
  const { WEFT_FIRST } = require('../../../firmware/v2/fibercode');
  if (n < WEFT_FIRST) return String(n);
  const owner = (f) => (f.nodes.has(n) ? f.weft.name : f.weft.beneath.map(([under]) => owner(files.get(under))).find(Boolean));
  const name = owner(file);
  return name ? `${name}#${n}` : null;
}

/** A value as the app keeps it: each {"node": <number>} in it as that node's tapestry:<key>, and all else as it stands. */
function valueOf(value, linkTo) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => valueOf(v, linkTo));
  if (Object.keys(value).join() === 'node' && Number.isSafeInteger(value.node)) return linkTo(value.node);
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, valueOf(v, linkTo)]));
}

/**
 * The values a text file gives, with their nodes named by key. known, given for the file being loaded, holds the key of
 * every node the graph would have, and a value that points at any other refuses the file.
 */
function valuesOf({ values }, { files, file, known = null }) {
  const lost = [];
  const linkTo = (at) => (n) => {
    const key = keyIn(files, file, n);
    if (known && !known.has(key)) lost.push(`${at} points at ${n}`);
    return `tapestry:${key}`;
  };
  const out = new Map([...values].map(([at, fields]) => [at, valueOf(fields, linkTo(at))]));
  if (lost.length) throw no(WRONG_TEXT, `Its text file has values that point at no node of ${file.weft.name} or of what it sits on, or at a retired one: ${some(lost)}.`);
  return out;
}

/** Values belong to things: one on a concept, or on a core node of one, refuses the file. */
function judgeValues(nodes) {
  const stray = nodes.filter((n) => n.homeless).map((n) => n.key);
  if (stray.length) throw no(WRONG_TEXT, `Its text file gives fields to ${some(stray)}, which ${stray.length === 1 ? 'is' : 'are'} a concept, part of one, or in none. Only a thing in a concept has values.`);
}

/** Each JSON schema the text files give something, judged as graph set-schema judges one. */
function judgeSchemas(nodes) {
  const { schemaProblem } = require('../graph/_properties');
  for (const n of nodes.filter((x) => x.fromText)) {
    const doc = n.json.jsonSchema;
    const [key] = Object.keys(doc.properties);
    const why = schemaProblem(doc, key);
    if (why) throw no(WRONG_TEXT, `The schemas of its text file don't make one the app can use for ${key} (${n.key}): ${why.message}.`);
  }
}

const LINKS = `UNWIND $links AS l
     MATCH (a:TapestryNode {tapestryKey: l.from})-[r]->(b:TapestryNode {tapestryKey: l.to})
     WHERE type(r) = l.type
     RETURN l.at AS at, properties(r) AS p`;

/**
 * Each link the version retires that the one before didn't: { out: [{ from, by, type, to }], kept }. kept counts those left
 * here because a person made or changed one.
 */
async function retiredLinks(read, { files, file, older, woven }) {
  const fibercode = require('../../../firmware/v2/fibercode');
  const W = require('./_warp');
  const now = fibercode.retiredOf(file);
  const before = fibercode.retiredOf(older);
  const keyOf = (n) => keyIn(files, file, n);
  const said = new Set(woven.triples.map((t) => `${t.a} ${t.b} ${t.c}`)); // another weft may say it still
  const gone = file.triples.filter((t) => now.triples.has(t.join(' ')) && !before.triples.has(t.join(' ')) && !t.some((n) => now.nodes.has(n)))
    .map((t) => t.map(keyOf)).filter((t) => !said.has(t.join(' ')));
  if (!gone.length) return { out: [], kept: 0 };
  const alias = new Map((await read(HELD, { keys: [...new Set(gone.map((t) => t[1]))] })).map((r) => [r.key, r.alias]));
  const links = gone.map(([from, by, to], at) => ({ at: String(at), from, by, type: alias.get(by), to })).filter((l) => l.type);
  const sums = new Set((await W.records(read)).filter((r) => r.name === file.weft.name).map((r) => r.sha256));
  const there = new Map();
  for (const { at, p } of links.length ? await read(LINKS, { links }) : []) there.set(at, [...(there.get(at) || []), Object.keys(p).join() === 'weft' && sums.has(p.weft)]);
  const mine = links.filter((l) => there.has(l.at));
  const out = mine.filter((l) => there.get(l.at).every(Boolean)).map(({ at, ...l }) => l);
  return { out, kept: mine.length - out.length };
}

const HELD = `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     RETURN key, n.alias AS alias`;
const RETIRING = 'MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys AND n.retired IS NULL RETURN n.tapestryKey AS tapestryKey, coalesce(n.tapestryValue, n.name) AS name ORDER BY tapestryKey';
const ADDRESSES = 'MATCH (n:TapestryNode) WHERE n.uuid STARTS WITH $headers OR n.uuid STARTS WITH $items RETURN n.tapestryKey AS key, n.uuid AS uuid';

/** A local.weft fits where nothing was made in the app yet, or where it numbers on from what was, in the same block. */
async function localFits(read, file, added) {
  const now = await require('./_local').counter(read);
  if (!now || now.next === now.first || !added.size) return;
  const numbers = [...file.nodes.keys()];
  const taken = (await read(HELD, { keys: [...added] })).map((r) => r.key);
  const below = [...added].some((k) => Number(k.slice(k.indexOf('#') + 1)) < now.next);
  if (!taken.length && !below && Math.floor(numbers[0] / 100000) === Math.floor(now.first / 100000)) return;
  throw no(RESERVED, `This graph has nodes of its own named local, up to local#${now.next - 1}, and the file gives some of those numbers to others. Export it under another name, or load it where nothing was made yet.`);
}

async function planLoad(read, body) {
  const { nameOf } = require('../../../firmware/v2/target');
  const fibercode = require('../../../firmware/v2/fibercode');
  const W = require('./_warp');
  const CW = require('../../checkwire');
  const { text, textFile } = fibercode.splitBody(body);
  const ta = require('../graph/_concepts').assistant();
  if (!ta) throw no(NO_ASSISTANT, "This instance has no assistant key, so the weft's nodes have no address.");
  const { warp } = await fibercode.load();
  const there = await W.warpOf(read);
  if (there !== warp.sha256) throw no(NOT_SEEDED, there ? `The graph was seeded from the warp ${there.slice(0, 12)}…, and the app carries ${warp.sha256.slice(0, 12)}….` : 'The graph holds no firmware v2 yet: the owner seeds it with lifecycle seed-warp.');
  const loaded = new Map((await W.loadedWefts(read)).map((w) => [w.name, w]));
  const { file, was } = await readWeft(text, warp, loaded, [...(await W.tapestryWefts(read)).values()]);
  const { name } = file.weft;
  const { described, schemas, values, replaced } = await saidBy(name, text, textFile, file);

  // What it adds to the whole concept graph: the weave with it, less the weave as it is.
  const now = [...loaded.values()].map((w) => w.text);
  const others = [...loaded.values()].filter((w) => w.name !== name).map((w) => w.text);
  const before = await fibercode.weave(warp.text, now);
  const woven = await orRefuse(() => fibercode.weave(warp.text, [...others, text]), WONT_WEAVE, `${name} doesn't weave with what is loaded`);
  const had = new Map(before.nodes.map((n) => [n.key, n.contents]));
  const said = new Set(before.triples.map((t) => `${t.a} ${t.b} ${t.c}`));
  const added = new Set(woven.nodes.filter((n) => !had.has(n.key)).map((n) => n.key));
  let triples = woven.triples.filter((t) => !said.has(`${t.a} ${t.b} ${t.c}`));

  if (name === K.LOCAL) await localFits(read, file, added);

  // A retired node the weave takes back, because this weft names it or its mark is off, may be here still: it was kept.
  const files = new Map([[name, file]]);
  for (const w of loaded.values()) if (w.name !== name) files.set(w.name, await fibercode.read(w.text));
  const older = was ? await fibercode.read(was.text) : null;
  const retiredIn = (f) => [...fibercode.retiredOf(f).nodes].map((n) => [`${f.weft.name}#${n}`, retiredBy(f, n, f === file ? older : null)]);
  const marks = new Map([...files.values()].flatMap(retiredIn));
  const byKeys = (list, its) => new Map([...list].map(([k, by]) => [k, by.map((n) => keyIn(files, its, n))]));
  const inPlaceOf = byKeys(replaced, file);
  const exists = new Set([...woven.nodes.map((n) => n.key), ...marks.keys()]);
  const lost = [...inPlaceOf].filter(([, by]) => !by.every((k) => exists.has(k))).map(([k]) => k);
  if (lost.length) throw no(WRONG_TEXT, `Its text file replaces ${some(lost)} by a node that is in neither ${name} nor what it sits on.`);
  const once = new Set([...marks.keys(), ...(older ? retiredIn(older).map(([key]) => key) : [])]);
  const back = [...added].filter((k) => once.has(k));
  for (const { key } of back.length ? await read(HELD, { keys: back }) : []) added.delete(key);

  // The same against the graph, where a loaded weft's nodes may have been edited or deleted since.
  const contents = new Map(woven.nodes.map((n) => [n.key, n.contents]));
  const ends = [...new Set(triples.flatMap((t) => [t.a, t.b, t.c]))].filter((k) => !added.has(k));
  const held = new Map((await read(HELD, { keys: ends })).map((r) => [r.key, r.alias]));
  const gone = ends.filter((k) => !held.has(k));
  let skipped = 0;
  if (gone.length && was) {
    const all = triples.length;
    triples = triples.filter((t) => ![t.a, t.b, t.c].some((k) => gone.includes(k)));
    skipped = all - triples.length;
  } else if (gone.length) throw no(MISSING_NODE, `${name} links to ${some(gone.map((k) => `${k} (${nameOf(contents.get(k))})`))}, deleted from this graph since.`);
  const T = require('../../rules/relationship-type-allowed');
  const declared = new Map((await T.declarations(read, T.conceptHandle())).elements.filter((e) => e.alias).map((e) => [e.alias, e.key]));
  const aliasOf = new Map([...held, ...[...declared].map(([alias, key]) => [key, alias])]);
  const taken = [];
  for (const k of added) {
    const { alias } = contents.get(k);
    if (!alias) continue;
    if (declared.has(alias)) taken.push(`${alias}, which ${declared.get(alias)} declares`);
    declared.set(alias, k);
    aliasOf.set(k, alias);
  }
  if (taken.length) throw no(ALIAS_TAKEN, `${name} declares the link type ${some(taken)}. Two link types of one name can't be told apart in the graph.`);
  const nameless = [...new Set(triples.map((t) => t.b))].filter((k) => !aliasOf.get(k));
  if (nameless.length) throw no(BAD_WEFT, `${name} draws links of the type ${some(nameless.map((k) => `${k} (${nameOf(contents.get(k))})`))}, which has no alias, so the link has no name in the graph.`);

  const address = new Map((await read(ADDRESSES, { headers: `39998:${ta}:`, items: `39999:${ta}:` })).map((r) => [r.key, r.uuid]));
  const { buildTarget, conceptsIn, NUMBERS } = require('../../../firmware/v2/target');
  // A concept's slug and key are those it was first loaded with, whatever it is named since.
  const named = new Map();
  for (const r of await W.records(read)) for (const [n, c] of (await fibercode.read(r.text)).nodes) if (!named.has(`${r.name}#${n}`)) named.set(`${r.name}#${n}`, c);
  // A weft may add a field to a concept of another, so each concept's schema is put together from every file's.
  const texts = [];
  let replacedBefore = new Map();
  for (const w of loaded.values()) {
    if (!w.textFile) continue;
    const its = w.name === name ? older : files.get(w.name);
    const says = await saidBy(w.name, w.text, w.textFile, its);
    if (w.name === name) replacedBefore = byKeys(says.replaced, its);
    texts.push([w.name, { ...says, values: valuesOf(says, { files, file: its }) }]);
  }
  const join = (list) => ({ described: new Map(list.flatMap(([, x]) => [...x.described])), schemas: new Map(list.flatMap(([, x]) => [...x.schemas])), values: new Map(list.flatMap(([, x]) => [...x.values])) });
  const wasSaid = join(texts);
  const nowSaid = join([...texts.filter(([w]) => w !== name), [name, { described, schemas, values: valuesOf({ values }, { files, file, known: contents }) }]]);
  const build = (of, only, says) => buildTarget({ woven: { nodes: of.nodes, triples: of.triples }, ta, held: address, only, ...says, named }).nodes;
  const target = { nodes: build(woven, added, nowSaid) };
  judgeSchemas(target.nodes);
  judgeValues(target.nodes);
  // What it says of this weft's nodes here already, against what the version before said.
  let renewed = { changes: [], kept: 0 };
  const kept = new Set([...(was ? woven.nodes.filter((n) => n.weft === name).map((n) => n.key) : []), ...triples.filter((t) => t.b === NUMBERS.MEMBER).map((t) => t.c)].filter((k) => had.has(k)));
  // And of any other's node it puts in one more concept, which asks each of its elements for a section.
  const [wasIn, nowIn] = [conceptsIn(before), conceptsIn(woven)];
  for (const [k, concepts] of nowIn) {
    const those = wasIn.get(k);
    if (those && !kept.has(k) && concepts.size > those.size && [...those].every((c) => concepts.has(c))) kept.add(k);
  }
  if (kept.size) {
    const alike = woven.nodes.map((n) => {
      const { alias } = had.get(n.key) || {};
      return kept.has(n.key) && alias !== undefined ? { ...n, contents: { ...n.contents, alias } } : n;
    });
    const after = build({ ...woven, nodes: alike }, kept, nowSaid);
    judgeSchemas(after);
    judgeValues(after);
    renewed = await require('./_renew').changesOf(read, { before: build(before, kept, wasSaid), after });
  }

  // A person's values under a field it retires, where another takes its place.
  const R = require('./_replaced');
  const pairs = older ? R.replacements({ now: inPlaceOf, before: replacedBefore, marks, file, older, keyOf: (n) => keyIn(files, file, n) }) : [];
  // local's file says what a person made, as it was when exported: those values are theirs, not a file's.
  const filed = (key, field) => key.startsWith(`${K.LOCAL}#`) ? [] : [wasSaid, nowSaid].map((s) => s.values.get(key)).filter((v) => v && Object.hasOwn(v, field)).map((v) => v[field]);
  const { moves, stay, changes } = pairs.length ? await R.movesOf(read, { pairs, changes: renewed.changes, filed }) : { moves: [], stay: [], changes: renewed.changes };

  // The check wire's verdict on the whole graph with it, before anything is written.
  const watch = await CW.begin(read, { as: 'enforce' });
  if (!watch) throw no(NOT_SEEDED, "The graph lacks nodes the firmware's rules name, so a weft can't be checked against it.");
  const there2 = new Set(watch.before.triples);
  const fresh = triples.filter((t) => !there2.has(JSON.stringify([t.a, t.b, t.c])));
  const links = older ? await retiredLinks(read, { files, file, older, woven }) : { out: [], kept: 0 };
  const foreseen = await CW.foresee(watch, { nodes: target.nodes.map((n) => ({ key: n.key, name: nameOf(n.contents) })), triples: fresh.map((t) => [t.a, t.b, t.c]), without: links.out.map((l) => [l.from, l.by, l.to]) });
  const mine = [...marks.keys()].filter((k) => k.startsWith(`${name}#`));
  const retired = mine.length ? await read(RETIRING, { keys: mine }) : [];
  const sha256 = fibercode.sha256(text);
  return {
    weft: file.weft, sha256, was, text, textFile, skipped, changes, moves, movesKept: stay, changesKept: renewed.kept,
    relabelled: renewed.changes.filter((c) => c.named).length,
    described: target.nodes.filter((n) => n.says).length + renewed.changes.filter((c) => c.described).length, retired, marks, links, watch, foreseen,
    already: triples.length - fresh.length,
    target: { nodes: target.nodes, links: fresh.map((t) => ({ from: t.a, type: aliasOf.get(t.b), to: t.c, weft: t.weft })) },
    sums: new Map([...[...loaded.values()].map((w) => [w.name, w.sha256]), [name, sha256]]),
  };
}

module.exports = { MAX_NODES, MAX_BYTES, MAX_DESCRIPTION, REFUSALS, textOf, planLoad };
