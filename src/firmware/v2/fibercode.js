'use strict';
/**
 * Fibercode for the app (github.com/vcavallo/fibercode, SPEC.md). A .warp file is one firmware version: a numbered node a
 * line, then a triple a line. A .weft file is one tapestry woven onto one warp: the same, with its name, its version, the
 * warp's sha256 and the wefts beneath it in the header. Fibercode's own reader and weaver do the reading and the weaving
 * (./fibercode/js/, vendored); they are ES modules, so what uses them here is async.
 *
 *   await read(text)                { weft: null or { name, version, warp, beneath: [[name, least version]], retired: [a node's
 *                                   number, or a triple], text: its text file's sha256 or null }, nodes: Map number →
 *                                   contents, triples: [[a, b, c]] }, or FibercodeError. What is retired is in nodes and
 *                                   triples too: a version keeps every line of the one before
 *   write(nodes, triples, weft)     the file's text
 *   sha256(text)                    its hash, in lower-case hex
 *   await weave(warpText, weftTexts)  the whole concept graph: { nodes: [{ key, contents, weft }], triples: [{ a, b, c, weft }] },
 *                                   weft the name of the file that says it, or null for the warp. A warp node's key is its
 *                                   number as text, "99004"; a weft node's is its weft's name and its number, "nostr#200000".
 *                                   What a weft marks retired is left out, but for a retired node another weft still names
 *   retiredOf(read)                 what a weft, read, marks retired: { nodes: Set of numbers, triples: Set of "a b c" }
 *   absent(read, has)               the lines a version keeps for what a graph no longer holds: its retired nodes that
 *                                   has(number) denies, the triples that name them, and its retired triples → { nodes, triples }
 *   compat(old, next)               why `next`, read, isn't an append-only successor of `old`, in words; [] when it is.
 *                                   tools/fibercode.py's compat
 *   await readText(text)            a weft's text file, its descriptions and schemas: { name, nodes: Map number → contents,
 *                                   triples: [[[a, b, c], contents]] }, or FibercodeError
 *   await checkText(weftText, text) why `text` isn't the text file the weft names, in words; [] when it is
 *   writeText(name, entries)        a text file of the weft `name`, from a Map of a node's number to what it says of it
 *   splitBody(text)                 a .weft with its text file after it, as load-weft's body: { text, textFile or null }
 *   isDraft(read)                   whether a weft, read, is meaning, nostr or app from before json, wot and neo4j were split off
 *   await load()                    the files the app carries, each checked against its recorded sha256:
 *                                   { warp: { text, sha256, … }, wefts: [the same], … what weave gives }
 *   await isFibercodeError(e)       whether fibercode refused the text, rather than something failing
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const HEADER = 'fibercode 1';
const DIR = path.join(__dirname, 'fibercode');
const file = (name, sha256) => Object.freeze({ file: path.join(DIR, name), sha256 });
/** ./fibercode/README.md has the commit they come from. The wefts stand in the order they are woven, each above those it names. */
const WARP = file('warps/firmware-slim.warp', '620b30036b4bf970f56da0ba984ac0cae0117d2b2a2c11ea1ad7559fdf21c437');
const WEFTS = Object.freeze([
  file('wefts/meaning.weft', '84596171c0a059b6822a9d888d1c231001cec657970eb75bc1e26ff5998c1b13'),
  file('wefts/json.weft', '99de16131eca7f5d28c5c17f45aa65ed7e41d656478c2b3fdb997d2814d1c23a'),
  file('wefts/nostr.weft', 'df4b118cd025d503c6f473ffa3f4ef87bac62599d712ceea4f6497c94fb78e14'),
  file('wefts/wot.weft', '1877b6c7f287c940c0d094704598e16fc1e950f6206433b1b44232e38e4c23b2'),
  file('wefts/neo4j.weft', '049150e3b2453bc42d1d335dd7b596d65a7cb9a0ee699bbb3abe9a0123fec745'),
  file('wefts/app.weft', 'e09ddc6315f40c4c0fe8c2dda8eaab65af8144a9bfe85ec0f6a6da0e783149e4'),
]);
/**
 * The numbers that left meaning, nostr and app when json, wot and neo4j were split off them, as [first, last]
 * (fibercode's sources/vacated.tsv). The three kept version 1, so only a node at one of these tells a draft from its
 * replacement. No number is ever given again, so no later version has one either.
 */
const VACATED = Object.freeze({ meaning: [[100000, 100002], [100004, 100013]], nostr: [[200049, 200052]], app: [[300034, 300038]] });
const SPLIT_OFF = Object.freeze(['json', 'wot', 'neo4j']);
/** A weft's own nodes are numbered from here; a lower number in its triples names a warp node. */
const WEFT_FIRST = 100000;

const reader = () => import('./fibercode/js/fibercode.mjs');
const weaver = () => import('./fibercode/js/weave.mjs');
const isFibercodeError = async (e) => e instanceof (await reader()).FibercodeError;

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

async function read(text) {
  return (await reader()).readAny(text);
}
const readText = async (text) => (await reader()).readText(text);
const checkText = async (weftText, text) => (await reader()).checkText(weftText, text);

/** No line of a weft begins as a text file's first does, and no line break is inside one, so the header parts the two. */
function splitBody(body) {
  const at = body.indexOf('\nfibercode-text ');
  return at < 0 ? { text: body, textFile: null } : { text: body.slice(0, at + 1), textFile: body.slice(at + 1) };
}

/** RFC 8785 for what a node may hold: sorted keys, no white space, no number but an integer. */
function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v !== null && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
const byNumber = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Fibercode's JavaScript has no writer yet, so this is the app's: tools/fibercode.py's write. */
function write(nodes, triples, weft = null) {
  const lines = [HEADER];
  if (weft) lines.push(`weft ${weft.name} ${weft.version}`, `warp ${weft.warp}`, ...weft.beneath.map(([name, least]) => `on ${name} ${least}`), ...(weft.text ? [`text ${weft.text}`] : []));
  for (const n of [...nodes.keys()].sort((a, b) => a - b)) lines.push(`n ${n} ${canon(nodes.get(n))}`);
  const said = new Set([...triples].sort(byNumber).map((t) => `t ${t.join(' ')}`));
  const marks = ((weft && weft.retired) || []).map((x) => `r ${[x].flat().join(' ')}`);
  return `${[...lines, ...said, ...marks].join('\n')}\n`;
}

/** A weft's text file, from a Map of a node's number to its entry: tools/fibercode.py's write_text, for nodes alone. */
const writeText = (name, entries) => `${['fibercode-text 1', `of ${name}`, ...[...entries.keys()].sort((a, b) => a - b).map((n) => `n ${n} ${canon(entries.get(n))}`)].join('\n')}\n`;

function retiredOf({ weft }) {
  const marks = (weft && weft.retired) || [];
  return { nodes: new Set(marks.filter((x) => !Array.isArray(x))), triples: new Set(marks.filter(Array.isArray).map((t) => t.join(' '))) };
}

function absent(file, has) {
  const out = retiredOf(file);
  const nodes = new Map([...out.nodes].filter((n) => !has(n)).map((n) => [n, file.nodes.get(n)]));
  return { nodes, triples: file.triples.filter((t) => out.triples.has(t.join(' ')) || t.some((n) => nodes.has(n))) };
}

async function weave(warpText, weftTexts) {
  const whole = (await weaver()).weave(warpText, weftTexts);
  const ownerOf = (key) => (typeof key === 'number' ? null : key.slice(0, key.indexOf('#')));
  const nodes = [...whole.nodes].map(([key, contents]) => ({ key: String(key), contents, weft: ownerOf(key) }));
  // The weaver gives the triples with no file. It refused anything that doesn't resolve, so each number names one node.
  const files = new Map();
  for (const text of weftTexts) { const f = await read(text); files.set(f.weft.name, f); }
  const keysFor = (name, keys = new Map()) => {
    const f = files.get(name);
    for (const n of f.nodes.keys()) keys.set(n, `${name}#${n}`);
    for (const [under] of f.weft.beneath) keysFor(under, keys);
    return keys;
  };
  const triples = [];
  const said = new Set();
  const there = new Set(nodes.map((n) => n.key));
  const add = (list, keyOf, weft, retired = new Set()) => {
    for (const t of list) {
      if (retired.has(t.join(' '))) continue;
      const [a, b, c] = t.map(keyOf);
      if (![a, b, c].every((k) => there.has(k))) continue; // it names a retired node that was left out
      const text = `${a} ${b} ${c}`;
      if (!said.has(text)) triples.push({ a, b, c, weft });
      said.add(text);
    }
  };
  add((await read(warpText)).triples, String, null);
  for (const [name, f] of files) {
    const keys = keysFor(name);
    add(f.triples, (n) => (n < WEFT_FIRST ? String(n) : keys.get(n)), name, retiredOf(f).triples);
  }
  if (triples.length !== whole.triples.length) throw new Error(`the weave holds ${whole.triples.length} triples, and its files ${triples.length}`);
  return { nodes, triples };
}

function compat(old, next) {
  const out = [];
  const o = old.weft;
  const w = next.weft;
  if (o.name !== w.name) out.push(`it is named ${w.name}, not ${o.name}`);
  if (w.version <= o.version) out.push(`its version, ${w.version}, is not above ${o.version}`);
  if (o.warp !== w.warp) out.push('it is woven onto a different warp');
  const some = (list) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? ', …' : ''}`;
  const gone = [...old.nodes.keys()].filter((n) => !next.nodes.has(n));
  if (gone.length) out.push(`it removes ${gone.length} node${gone.length === 1 ? '' : 's'} (${some(gone)})`);
  const kept = new Set(next.triples.map(String));
  const lost = old.triples.filter((t) => !kept.has(String(t)));
  if (lost.length) out.push(`it removes ${lost.length} triple${lost.length === 1 ? '' : 's'} (${some(lost.map((t) => t.join(' ')))})`);
  const under = new Map(w.beneath);
  for (const [name, least] of o.beneath) {
    if (!under.has(name)) out.push(`it no longer sits on ${name}`);
    else if (under.get(name) < least) out.push(`it lowers the version of ${name} it needs from ${least} to ${under.get(name)}`);
  }
  return out;
}

const isDraft = ({ weft, nodes }) => !!weft && Object.hasOwn(VACATED, weft.name) && [...nodes.keys()].some((n) => VACATED[weft.name].some(([a, b]) => n >= a && n <= b));

async function loadFile({ file: from, sha256: expected }) {
  const text = fs.readFileSync(from, 'utf8');
  const sum = sha256(text);
  if (sum !== expected) throw new Error(`${path.basename(from)} has sha256 ${sum}, not the recorded ${expected}`);
  return { text, sha256: sum, ...(await read(text)) };
}

async function load() {
  const warp = await loadFile(WARP);
  const wefts = [];
  for (const w of WEFTS) wefts.push(await loadFile(w));
  return { warp, wefts, ...(await weave(warp.text, wefts.map((w) => w.text))) };
}

module.exports = { DIR, WARP, WEFTS, WEFT_FIRST, SPLIT_OFF, read, readText, checkText, splitBody, write, writeText, sha256, weave, retiredOf, absent, compat, isDraft, load, isFibercodeError };
