'use strict';
/**
 * Fibercode v1, read, written and woven (github.com/vcavallo/fibercode, SPEC.md). A .warp file is one firmware version: a
 * numbered node a line, then a triple a line. A .weft file is one tapestry woven onto one warp: the same, with its name and
 * the warp's sha256 in the header, its own nodes numbered from 100000. There is one way to write a given set of nodes and
 * triples, so a file's sha256 names it. This follows tools/fibercode.py and tools/weave.py.
 *
 *   read(text)                    { weft: null or { name, warp }, nodes: Map number → contents, triples: [[a, b, c]] }, or
 *                                 FibercodeError for any text write() wouldn't give back byte for byte
 *   write(nodes, triples, weft)   the file's text
 *   sha256(text)                  its hash, in lower-case hex
 *   weave(warp, wefts)            the whole concept graph: { nodes: [{ key, contents, weft }], triples: [{ a, b, c, weft }] },
 *                                 weft the file's name, or null for the warp. A warp node's key is its number as text,
 *                                 "99004"; a weft node's is its weft's name and its number, "brainstorm#100000"
 *   load()                        the files the app carries, each checked against its recorded sha256:
 *                                 { warp: { text, sha256, … }, wefts: [the same], … what weave gives }
 *
 * The .warp and .weft files are vendored and never edited here: change them in fibercode, copy them again, and record the
 * new sums.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const HEADER = 'fibercode 1';
/** From fibercode 59653de: the slim warp, and the weft that holds the rest of what firmware v2 had. */
const WARP = Object.freeze({ file: path.join(__dirname, 'firmware-slim.warp'), sha256: '620b30036b4bf970f56da0ba984ac0cae0117d2b2a2c11ea1ad7559fdf21c437' });
const WEFTS = Object.freeze([Object.freeze({ file: path.join(__dirname, 'brainstorm.weft'), sha256: 'd19a3e944fa6950d82b689306a3b3ba440ea2cffb27d0eec1fa39b4a7740b806' })]);
/** A weft's own nodes are numbered from here; a lower number in its triples names a warp node. */
const WEFT_FIRST = 100000;
const WEFT_NAME = /^[a-z][a-z0-9-]{0,62}$/;
const NUMBER = /^(0|[1-9][0-9]{0,15})$/;

class FibercodeError extends Error {}

/** RFC 8785 for what a node may hold: sorted keys, no white space, no number but an integer. */
function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v !== null && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  if (typeof v === 'number' && !Number.isSafeInteger(v)) throw new FibercodeError('node contents may not hold floats');
  return JSON.stringify(v);
}

const byNumber = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function write(nodes, triples, weft = null) {
  const lines = weft ? [HEADER, `weft ${weft.name}`, `warp ${weft.warp}`] : [HEADER];
  for (const n of [...nodes.keys()].sort((a, b) => a - b)) lines.push(`n ${n} ${canon(nodes.get(n))}`);
  const seen = new Set();
  for (const t of [...triples].sort(byNumber)) {
    const line = `t ${t.join(' ')}`;
    if (!seen.has(line)) lines.push(line);
    seen.add(line);
  }
  return `${lines.join('\n')}\n`;
}

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

function read(text) {
  if (typeof text !== 'string' || !text.endsWith('\n')) throw new FibercodeError('the file must end with a newline');
  const lines = text.slice(0, -1).split('\n');
  if (lines[0] !== HEADER) throw new FibercodeError(`line 1 must be "${HEADER}"`);
  let weft = null;
  if (/^weft /.test(lines[1] || '')) {
    weft = { name: lines[1].slice(5), warp: (/^warp ([0-9a-f]{64})$/.exec(lines[2] || '') || [])[1] };
    if (!WEFT_NAME.test(weft.name) || !weft.warp) throw new FibercodeError('lines 2 and 3 must be "weft <name>" and "warp <sha256>"');
  }
  const nodes = new Map();
  const triples = [];
  const head = weft ? 3 : 1;
  lines.slice(head).forEach((line, i) => {
    const at = `line ${i + head + 1}`;
    const node = /^n ([0-9]+) (.*)$/.exec(line);
    if (node && NUMBER.test(node[1])) {
      let contents;
      try { contents = JSON.parse(node[2]); } catch { throw new FibercodeError(`${at}: the contents are not JSON`); }
      if (contents === null || typeof contents !== 'object' || Array.isArray(contents)) throw new FibercodeError(`${at}: the contents are not an object`);
      nodes.set(Number(node[1]), contents);
      return;
    }
    const t = line.split(' ');
    if (t[0] !== 't' || t.length !== 4 || !t.slice(1).every((x) => NUMBER.test(x))) throw new FibercodeError(`${at}: neither a node nor a triple`);
    triples.push(t.slice(1).map(Number));
  });
  // The order, the repeats and the canonical form, all at once: one text for one set of nodes and triples.
  if (write(nodes, triples, weft) !== text) throw new FibercodeError('the file is not in canonical form: something is out of order, repeated or spaced differently');
  for (const n of nodes.keys()) if ((n >= WEFT_FIRST) !== !!weft) throw new FibercodeError(`node ${n}: a weft's own nodes are numbered from ${WEFT_FIRST}, and a warp's below it`);
  // A weft may name the warp's nodes, which weave looks for.
  for (const n of new Set(triples.flat())) if (!nodes.has(n) && !(weft && n < WEFT_FIRST)) throw new FibercodeError(`a triple names ${n}, which the file does not define`);
  return { weft, nodes, triples };
}

function weave(warp, wefts) {
  if (warp.weft) throw new FibercodeError('the first file must be a warp');
  const nodes = [...warp.nodes].map(([n, contents]) => ({ key: String(n), contents, weft: null }));
  const triples = warp.triples.map(([a, b, c]) => ({ a: String(a), b: String(b), c: String(c), weft: null }));
  const said = new Set(triples.map((t) => `${t.a} ${t.b} ${t.c}`));
  const names = new Set();
  for (const w of wefts) {
    if (!w.weft) throw new FibercodeError('only one warp at a time; the other files must be wefts');
    const { name, warp: on } = w.weft;
    if (on !== warp.sha256) throw new FibercodeError(`weft ${name} is woven onto warp ${on.slice(0, 12)}, not this one (${warp.sha256.slice(0, 12)})`);
    if (names.has(name)) throw new FibercodeError(`two wefts are named ${name}`);
    names.add(name);
    const key = (n) => {
      if (n >= WEFT_FIRST) return `${name}#${n}`;
      if (!warp.nodes.has(n)) throw new FibercodeError(`weft ${name} names ${n}, which this warp does not define`);
      return String(n);
    };
    for (const [n, contents] of w.nodes) nodes.push({ key: key(n), contents, weft: name });
    for (const [a, b, c] of w.triples) {
      const t = { a: key(a), b: key(b), c: key(c), weft: name };
      const text = `${t.a} ${t.b} ${t.c}`;
      if (!said.has(text)) triples.push(t);
      said.add(text);
    }
  }
  return { nodes, triples };
}

function loadFile({ file, sha256: expected }) {
  const text = fs.readFileSync(file, 'utf8');
  const sum = sha256(text);
  if (sum !== expected) throw new FibercodeError(`${path.basename(file)} has sha256 ${sum}, not the recorded ${expected}`);
  return { text, sha256: sum, ...read(text) };
}

function load() {
  const warp = loadFile(WARP);
  const wefts = WEFTS.map(loadFile);
  return { warp, wefts, ...weave(warp, wefts) };
}

module.exports = { FibercodeError, WARP, WEFTS, WEFT_FIRST, read, write, sha256, weave, load };
