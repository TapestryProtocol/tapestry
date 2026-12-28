'use strict';
/**
 * The weft `local`: what is made in the app on firmware v2 (ADR fibercode-v2/0003). keyNode numbers each node as it is
 * made (src/lib/tapestry-key-cypher.js); this is the rest: the counters a seed starts, the block they count in, and the
 * file.
 *
 *   start(tx)                     makes the counters in an empty graph
 *   place(tx, loaded, read)       until a first node is numbered, moves `local` to the first block from 100 that no loaded
 *                                 weft uses. After that its block never changes
 *   pass(tx, number)              has `local` count from past `number`, after a local.weft was loaded
 *   reserve(tx, n)                the next n keys of `local`, taken: import file names its nodes before it makes them
 *   inGraph(read)                 how many nodes of `local` the graph holds
 *   counter(read)                 { first, next } of `local`, or null before a first seed or node
 *   localNow(read, loaded)        the file as the graph is now: { weft, was, changed, nodes, triples, leftOut, leftNodes,
 *                                 sharesBlock, text, textFile, valuesLeft }. textFile holds what its things say, or is null, and
 *                                 valuesLeft what it can't say (_values.js). `was` is the version kept last, or null; text is that version's
 *                                 when nothing changed, else the next version's
 *   sliceNow(read, loaded, { name, was, pick })  the same of some of local's nodes, as a weft of another name: one
 *                                 tapestry's (_tapestryWeft.js). was is that weft's last version kept, or null. pick({ nodes,
 *                                 links }) gives the Set of the keys to take, from all of local's nodes and links
 *
 * Which links are local's: each made here that no loaded weft could say itself, because it names a node of `local`, or
 * nodes of wefts that don't sit on each other. The rest go into that weft's own next version (_warp.js's fileNow).
 *
 * What a file of `local` can't say is left out and counted. Two wefts that number their nodes in the same block, as Dogs
 * and meaning do, can't both lie beneath it. The wefts beneath its last version are kept, then those loaded first. A
 * node whose every concept is in a weft left out this way is left out too (leftNodes): the file would break R1 with it.
 */

const K = require('../../../lib/tapestry-key-cypher');
const { refusal } = require('../../refusal');

const { LOCAL, COUNTER } = K;
const BLOCK = 100000;
const blockOf = (n) => Math.floor(n / BLOCK);
const HAS_ELEMENT = '99004';

const R = (code, status, when) => Object.freeze({ code, status, when });
const NO_LOCAL = R('nothing-local', 404, 'Nothing has been made in the app yet, so there is no local.weft to write');
const NOT_APPEND_ONLY = R('not-append-only', 409, "A node or a link of the last version was taken out since, so it can't be written as a newer one. The refusal says what is gone");

const int = (n) => require('neo4j-driver').int(n);

async function start(tx) {
  for (const name of K.SERIES) {
    await tx.run(
      `MERGE (c:${COUNTER} {name: $name})
       ON CREATE SET c:GraphChange:${K.LABEL}, c.tapestryKey = $key, c.first = $first, c.next = $first`,
      { name, key: `counter#${K.SERIES.indexOf(name) + 1}`, first: int(name === LOCAL ? K.LOCAL_FIRST : 1) },
    );
  }
}

async function counter(read) {
  const [row] = await read(`MATCH (c:${COUNTER} {name: $name}) RETURN c.first AS first, c.next AS next`, { name: LOCAL });
  if (!row) return null;
  const first = row.first === null || row.first === undefined ? K.LOCAL_FIRST : Number(row.first);
  return { first, next: Number(row.next) };
}

/** The block each loaded weft numbers its nodes in, `local` apart. */
async function blocksOf(loaded) {
  const { read: readFile } = require('../../../firmware/v2/fibercode');
  const out = new Map();
  for (const w of loaded) {
    if (w.name === LOCAL) continue;
    const [first] = (await readFile(w.text)).nodes.keys();
    if (first !== undefined) out.set(w.name, blockOf(first));
  }
  return out;
}

const SET = `MATCH (c:${COUNTER} {name: $name}) SET c.first = $first, c.next = $next`;

async function place(tx, loaded, read) {
  const now = await counter(read);
  if (!now || now.next !== now.first) return;
  const used = new Set((await blocksOf(loaded)).values());
  let block = blockOf(K.LOCAL_FIRST);
  while (used.has(block)) block += 1;
  if (block !== blockOf(now.first)) await tx.run(SET, { name: LOCAL, first: int(block * BLOCK), next: int(block * BLOCK) });
}

async function pass(tx, number, read) {
  const now = await counter(read);
  if (now && now.next > number) return;
  if (!now) await start(tx);
  await tx.run(SET, { name: LOCAL, first: int(blockOf(number) * BLOCK), next: int(number + 1) });
}

async function reserve(tx, n) {
  const { rows } = await tx.run(
    `MERGE (c:${COUNTER} {name: $name})
       ON CREATE SET c:GraphChange:${K.LABEL}, c.tapestryKey = 'counter#1', c.first = $first, c.next = $first
     SET c.locked = true
     SET c.next = c.next + $n
     RETURN c.next AS next`, { name: LOCAL, first: int(K.LOCAL_FIRST), n: int(n) },
  );
  const next = Number(rows[0].next);
  return Array.from({ length: n }, (_, i) => `${LOCAL}#${next - n + i}`);
}

const MINE = () => `${require('../../brain-rules/r1').JUDGED} AND n.tapestryKey STARTS WITH '${LOCAL}#'`;

async function inGraph(read) {
  const [row] = await read(`MATCH (n:TapestryNode) WHERE ${MINE()} RETURN count(n) AS n`, {});
  return Number(row.n);
}

/** A node's JSON, from its json tag, wherever the value is held. */
function jsonOf(raw) {
  const { isLmdbRef, resolveValue } = require('../../../lib/tapestry-resolve');
  try {
    const v = isLmdbRef(raw) ? resolveValue(raw) : raw;
    const j = typeof v === 'string' ? JSON.parse(v) : v;
    return j && typeof j === 'object' ? j : {};
  } catch { return {}; }
}

/** What fibercode holds of a node: its labels, from its properties, and for one made here from its JSON. */
function contentsOf({ key, p, json }) {
  const { CONTENTS } = require('../../../firmware/v2/target');
  const CN = require('../../../lib/conceptNames');
  const c = Object.fromEntries(CONTENTS.filter((k) => typeof p[k] === 'string' && p[k]).map((k) => [k, p[k]]));
  if (!c.name) c.name = p.tapestryValue || key;
  if (p.weft) return c; // it came in a file, with everything the file said
  const j = jsonOf(json);
  const alias = j.relationshipType && j.relationshipType.alias;
  if (!c.alias && typeof alias === 'string' && alias) c.alias = alias;
  const head = j.conceptHeader;
  if (head && head.oNames && typeof head.oNames.plural === 'string') {
    if (!c.plural) c.plural = head.oNames.plural;
    const slug = head.oSlugs && head.oSlugs.singular;
    if (!c.slug && typeof slug === 'string' && slug && slug !== CN.deriveAllNames(c.name, c.plural).oSlugs.singular) c.slug = slug;
  }
  return c;
}

async function localNow(read, loaded) {
  const was = loaded.find((w) => w.name === LOCAL) || null;
  if (!was && !(await inGraph(read))) throw refusal(NO_LOCAL.code, 'Nothing has been made in the app yet, so there is no local.weft to write.');
  return sliceNow(read, loaded, { name: LOCAL, was, pick: null });
}

async function sliceNow(read, loaded, { name: called, was, pick }) {
  const W = require('./_warp');
  const fibercode = require('../../../firmware/v2/fibercode');
  const rows = await read(
    `MATCH (n:TapestryNode) WHERE ${MINE()}
     OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN n.tapestryKey AS key, properties(n) AS p, head(collect(t.value)) AS json`, {},
  );
  const nodes = new Map(rows.map((r) => [W.partsOf(r.key)[1], contentsOf(r)]));
  const old = was && await fibercode.read(was.text);

  const all = await W.linksOf(read, LOCAL, loaded);
  let { links } = all;
  if (pick) {
    const taken = await pick({ nodes, links });
    for (const n of [...nodes.keys()]) if (!taken.has(`${LOCAL}#${n}`)) nodes.delete(n);
    // A link to a node of local the slice doesn't take is another tapestry's to say; pick's caller tells of those.
    links = links.filter((l) => l.some((k) => taken.has(k)) && l.every((k) => taken.has(k) || W.partsOf(k)[0] !== LOCAL));
  }
  // What its things say. A value may point at a node of a weft no link names, so the file sits on that one too.
  const V = require('./_values');
  const things = await V.thingsOf(read, all);
  const pointed = [...nodes.keys()].flatMap((n) => (things.has(n) ? V.refsIn(things.get(n).fields) : []));

  // The wefts its links and values name, those it sat on first, each taken with what is beneath it unless a block is taken twice.
  const blocks = await blocksOf(loaded);
  const fileOf = new Map();
  for (const w of loaded) if (w.name !== LOCAL) fileOf.set(w.name, await fibercode.read(w.text));
  const beneathOf = new Map([...fileOf].map(([name, f]) => [name, f.weft.beneath.map(([b]) => b)]));
  const closure = (name, seen = new Set()) => { if (!seen.has(name)) { seen.add(name); for (const b of beneathOf.get(name) || []) closure(b, seen); } return seen; };
  const wanted = new Set([...links.flat(), ...pointed].map((k) => W.partsOf(k)[0]).filter((o) => o && o !== LOCAL));
  const first = old ? old.weft.beneath.map(([name]) => name) : [];
  const order = [...first, ...loaded.map((w) => w.name).filter((n) => wanted.has(n) && !first.includes(n))];
  const numbers = [...nodes.keys()];
  const holder = new Map(numbers.length ? [[blockOf(Math.min(...numbers)), LOCAL]] : []);
  const under = new Set();
  const sharesBlock = [];
  for (const name of order) {
    const whole = [...closure(name)];
    const clash = whole.map((n) => [n, holder.get(blocks.get(n))]).find(([n, has]) => has && has !== n);
    if (clash) { sharesBlock.push({ weft: name, with: clash[1] }); continue; }
    under.add(name);
    for (const n of whole) if (blocks.has(n)) holder.set(blocks.get(n), n);
  }
  const reach = new Set([...holder.values(), null]);

  // A link that can't be said, and then each node no concept in the file reaches any more, with its links.
  let kept = links.filter((l) => l.every((k) => reach.has(W.partsOf(k)[0])));
  const hadConcept = new Set(all.links.filter((l) => l[1] === HAS_ELEMENT).map((l) => l[2]));
  const leftNodes = [];
  for (;;) {
    const has = new Set(kept.filter((l) => l[1] === HAS_ELEMENT).map((l) => l[2]));
    const homeless = [...nodes.keys()].map((n) => `${LOCAL}#${n}`).filter((k) => hadConcept.has(k) && !has.has(k));
    if (!homeless.length) break;
    for (const k of homeless) { const n = W.partsOf(k)[1]; leftNodes.push({ key: k, name: nodes.get(n).name }); nodes.delete(n); }
    const out = new Set(homeless);
    kept = kept.filter((l) => !l.some((k) => out.has(k)));
  }
  const triples = kept.map((l) => l.map((k) => W.partsOf(k)[1]));

  // A graph with this file has the file's own nodes and those of what it sits on; a retired one only where a link names it.
  const linked = new Set(kept.flat());
  const pointsAt = new Set();
  const numberOf = (key) => {
    const [weft, n] = W.partsOf(key);
    if (weft === LOCAL) return nodes.has(n) ? n : null;
    if (weft === null) return n < fibercode.WEFT_FIRST ? n : null;
    const f = under.has(weft) && fileOf.get(weft);
    if (!f || !f.nodes.has(n) || (fibercode.retiredOf(f).nodes.has(n) && !linked.has(key))) return null;
    pointsAt.add(weft);
    return n;
  };
  const before = was && was.textFile ? (await fibercode.readText(was.textFile)).nodes : new Map();
  const { textFile, left: valuesLeft } = V.textFileOf(called, { nodes, old: before, things, numberOf });
  const sum = textFile && fibercode.sha256(textFile);

  const named = new Set([...[...linked].map((k) => W.partsOf(k)[0]).filter((o) => o && o !== LOCAL), ...pointsAt]);
  const least = new Map(old ? old.weft.beneath : []);
  for (const w of loaded) if (named.has(w.name) && under.has(w.name)) least.set(w.name, Math.max(w.version, least.get(w.name) || 0));
  const beneath = [...least].sort(([a], [b]) => (a < b ? -1 : 1));
  const told = { nodes, triples, leftOut: (pick ? 0 : all.nameless) + links.length - kept.length, leftNodes, sharesBlock, textFile, valuesLeft };
  // A stratum loaded in a newer version since is no change of local's own.
  if (old && fibercode.write(nodes, triples, { ...old.weft, text: sum }) === was.text) return { ...told, weft: old.weft, was: was.version, changed: false, text: was.text };
  const weft = { name: called, version: was ? was.version + 1 : 1, warp: await W.warpOf(read), beneath, text: sum };
  const text = fibercode.write(nodes, triples, weft);
  const fresh = await fibercode.read(text); // fibercode's own reader takes it: one block, in order
  if (old) {
    const why = fibercode.compat(old, fresh);
    if (why.length) throw refusal(NOT_APPEND_ONLY.code, `${called} was changed in a way no newer version of it may say: compared with ${called} ${was.version}, ${why.join('; ')}. A weft's versions only grow. Put back what was taken out.`);
  }
  return { ...told, weft, was: was ? was.version : null, changed: true, text };
}

module.exports = { LOCAL, NO_LOCAL, NOT_APPEND_ONLY, start, counter, place, pass, reserve, inGraph, localNow, sliceNow };
