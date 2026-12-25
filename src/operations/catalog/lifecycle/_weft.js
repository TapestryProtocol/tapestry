'use strict';
/**
 * Loading a weft into a graph that runs firmware v2 (ADR fibercode-v2/0002): what lifecycle load-weft, its dry run and
 * list-wefts share.
 *
 *   textOf(body)           the uploaded file's text, refused when it isn't UTF-8
 *   planLoad(read, text)   everything judged and nothing written, read through `read`: { weft, sha256, was, target, sums,
 *                          relabelled, already, watch, foreseen, text }. The weft is read strictly, then woven by fibercode's own
 *                          weaver with the warp and every weft the graph has loaded, then set against the graph as it is
 *                          now. target holds only what isn't there yet. Each refusal below is thrown from here
 *   REFUSALS               those refusals, for the declaration
 *
 * A newer version of a weft already loaded adds its new nodes and links. A label it changes stays as the graph has it
 * (relabelled counts those), and what was deleted here since isn't put back.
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
const REFUSALS = Object.freeze([RESERVED, DRAFT, NOT_SEEDED, NO_ASSISTANT, BAD_WEFT, TOO_BIG, WRONG_WARP, MISSING_STRATUM, ALREADY_LOADED, NOT_APPEND_ONLY, WONT_WEAVE, MISSING_NODE, ALIAS_TAKEN]);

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
    if (version <= was.version) {
      const same = was.sha256 === fibercode.sha256(text);
      throw no(ALREADY_LOADED, `${name} ${was.version} is loaded already${same ? '' : `, and this file is another ${name} ${version}. A changed weft takes a higher version`}.`);
    }
    const why = fibercode.compat(await fibercode.read(was.text), file);
    if (why.length) throw no(NOT_APPEND_ONLY, `${name} ${version} can't follow ${name} ${was.version}, which is loaded: ${why.join('; ')}. A weft's versions only add; to take something out, give it a new name.`);
  }
  const lacking = beneath.filter(([under, least]) => !loaded.has(under) || loaded.get(under).version < least);
  if (lacking.length) {
    throw no(MISSING_STRATUM, `${name} sits on ${lacking.map(([under, least]) => `${under} ${least} or later, and ${loaded.has(under) ? `${under} ${loaded.get(under).version} is loaded` : `${under} isn't loaded`}`).join('; and on ')}. Load that first.`);
  }
  const odd = [...file.nodes].map(([n, c]) => [n, !Number.isSafeInteger(n) ? 'has too large a number' : oddNode(c)]).filter(([, why]) => why);
  if (odd.length) throw no(BAD_WEFT, `${some(odd.map(([n, why]) => `Node ${n} ${why}`))}.`);
  return { file, was };
}

const HELD = `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     RETURN key, n.alias AS alias`;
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

async function planLoad(read, text) {
  const { nameOf } = require('../../../firmware/v2/target');
  const fibercode = require('../../../firmware/v2/fibercode');
  const W = require('./_warp');
  const CW = require('../../checkwire');
  const ta = require('../graph/_concepts').assistant();
  if (!ta) throw no(NO_ASSISTANT, "This instance has no assistant key, so the weft's nodes have no address.");
  const { warp } = await fibercode.load();
  const there = await W.warpOf(read);
  if (there !== warp.sha256) throw no(NOT_SEEDED, there ? `The graph was seeded from the warp ${there.slice(0, 12)}…, and the app carries ${warp.sha256.slice(0, 12)}….` : 'The graph holds no firmware v2 yet: the owner seeds it with lifecycle seed-warp.');
  const loaded = new Map((await W.loadedWefts(read)).map((w) => [w.name, w]));
  const { file, was } = await readWeft(text, warp, loaded, [...(await W.tapestryWefts(read)).values()]);
  const { name } = file.weft;

  // What it adds to the whole concept graph: the weave with it, less the weave as it is.
  const now = [...loaded.values()].map((w) => w.text);
  const others = [...loaded.values()].filter((w) => w.name !== name).map((w) => w.text);
  const before = await fibercode.weave(warp.text, now);
  const woven = await orRefuse(() => fibercode.weave(warp.text, [...others, text]), WONT_WEAVE, `${name} doesn't weave with what is loaded`);
  const had = new Map(before.nodes.map((n) => [n.key, n.contents]));
  const said = new Set(before.triples.map((t) => `${t.a} ${t.b} ${t.c}`));
  const added = new Set(woven.nodes.filter((n) => !had.has(n.key)).map((n) => n.key));
  const triples = woven.triples.filter((t) => !said.has(`${t.a} ${t.b} ${t.c}`));
  const relabelled = woven.nodes.filter((n) => had.has(n.key) && JSON.stringify(n.contents) !== JSON.stringify(had.get(n.key))).length;

  if (name === K.LOCAL) await localFits(read, file, added);

  // The same against the graph, where a loaded weft's nodes may have been edited or deleted since.
  const contents = new Map(woven.nodes.map((n) => [n.key, n.contents]));
  const ends = [...new Set(triples.flatMap((t) => [t.a, t.b, t.c]))].filter((k) => !added.has(k));
  const held = new Map((await read(HELD, { keys: ends })).map((r) => [r.key, r.alias]));
  const gone = ends.filter((k) => !held.has(k));
  if (gone.length) throw no(MISSING_NODE, `${name} links to ${some(gone.map((k) => `${k} (${nameOf(contents.get(k))})`))}, deleted from this graph since.`);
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
  const target = require('../../../firmware/v2/target').buildTarget({ woven: { nodes: woven.nodes, triples: woven.triples }, ta, held: address, only: added });

  // The check wire's verdict on the whole graph with it, before anything is written.
  const watch = await CW.begin(read, { as: 'enforce' });
  if (!watch) throw no(NOT_SEEDED, "The graph lacks nodes the firmware's rules name, so a weft can't be checked against it.");
  const there2 = new Set(watch.before.triples);
  const fresh = triples.filter((t) => !there2.has(JSON.stringify([t.a, t.b, t.c])));
  const foreseen = await CW.foresee(watch, { nodes: target.nodes.map((n) => ({ key: n.key, name: nameOf(n.contents) })), triples: fresh.map((t) => [t.a, t.b, t.c]) });
  const sha256 = fibercode.sha256(text);
  return {
    weft: file.weft, sha256, was, text, relabelled, watch, foreseen,
    already: triples.length - fresh.length,
    target: { nodes: target.nodes, links: fresh.map((t) => ({ from: t.a, type: aliasOf.get(t.b), to: t.c, weft: name })) },
    sums: new Map([[name, sha256]]),
  };
}

module.exports = { MAX_NODES, MAX_BYTES, REFUSALS, textOf, planLoad };
