'use strict';
/**
 * lifecycle export-weft: one loaded weft as the graph holds it now, or the warp, written as its fibercode file (ADR
 * fibercode-v2/0002). The other half of load-weft. A weft nobody changed here comes back byte for byte; one that was
 * changed comes back as its next version, when a next version may say so: wefts only grow.
 */

const { refusal } = require('../../refusal');
const L = require('./_local');
const { result, answerOf } = require('./_exported');

const R = (code, status, when) => Object.freeze({ code, status, when });
const NO_WARP = R('no-warp', 404, 'The graph holds no firmware that lifecycle seed-warp wrote');
const NOT_LOADED = R('not-loaded', 404, 'No weft of that name is loaded; the refusal names those that are');
const NOT_APPEND_ONLY = R('not-append-only', 409, 'A node or a link of the weft was taken out of the graph since it was loaded, so it can\'t be written as a newer version. The refusal says what is gone');
const WARP_CHANGED = R('warp-changed', 409, 'The warp in the graph is not the one it was seeded from, so it can\'t be written as that warp');

/** The least version of each weft beneath, raised to the loaded one where a link made here names a node of it. */
async function leastNow(old, now, loaded) {
  const fibercode = require('../../../firmware/v2/fibercode');
  const files = new Map();
  for (const w of loaded) files.set(w.name, await fibercode.read(w.text));
  const under = new Set();
  const reach = (weft) => { for (const [b] of weft.beneath) if (files.has(b) && !under.has(b)) { under.add(b); reach(files.get(b).weft); } };
  reach(old.weft);
  const said = new Set(old.triples.map(String));
  const numbers = new Set(now.triples.filter((t) => !said.has(String(t))).flat().filter((n) => n >= fibercode.WEFT_FIRST && !now.nodes.has(n)));
  const least = new Map(old.weft.beneath);
  for (const b of under) {
    const { nodes, weft } = files.get(b);
    if ([...numbers].some((n) => nodes.has(n))) least.set(b, Math.max(weft.version, least.get(b) || 0));
  }
  return least;
}

module.exports = {
  group: 'lifecycle',
  name: 'export-weft',
  kind: 'read',
  access: 'owner-only',
  summary: 'One loaded weft as a .weft file, as the graph holds it now; with no weft named, the warp',
  description: [
    "Writes one weft back as a canonical .weft file, in `text`, under the name in `file`. It holds the weft's own nodes with their labels, the links the weft was loaded with, and each link made here since that runs between its nodes, the warp's and those of the wefts beneath it. With no `weft` it writes the warp as a .warp file.",
    "A weft unchanged since it was loaded is the same file, byte for byte (`changed` false). One changed here is written with the next version number (`changed` true), as long as the change only adds or relabels. When a node or a link was taken out it is refused not-append-only: a weft's versions never remove anything.",
    'A weft that names a text file comes with it in `textFile`, as it was loaded: a description changed here is not in it.',
    'Nodes made in the app are in the weft local, so `leftOut` counts the links to them, and to wefts this one does not sit on. With weft local it shows that file as lifecycle export-local would write it, and keeps no version of it; `sharesBlock`, `leftNodes` and `valuesLeft` then say what it could not hold, and are empty, or not given, for any other. It changes nothing.',
  ].join('\n\n'),
  inputs: {
    weft: { schema: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,62}$' }, required: false, description: "The weft's name, as lifecycle list-wefts gives it. Leave it out for the warp" },
  },
  result,
  refusals: [NO_WARP, NOT_LOADED, L.NO_LOCAL, NOT_APPEND_ONLY, WARP_CHANGED],

  async run(inputs) {
    const graph = require('../../graph');
    const fibercode = require('../../../firmware/v2/fibercode');
    const W = require('./_warp');
    const read = (cypher, params) => graph.read(cypher, params);
    await require('../../../lib/installedFirmware').ensure(read);
    const warpSum = await W.warpOf(read);
    if (!warpSum) throw refusal(NO_WARP.code, 'The graph holds no firmware v2. lifecycle seed-warp writes it into an empty graph.');
    const loaded = await W.loadedWefts(read);
    const name = inputs.weft || null;
    if (name === L.LOCAL) return answerOf(await L.localNow(read, loaded));
    const was = name && loaded.find((w) => w.name === name);
    if (name && !was) throw refusal(NOT_LOADED.code, `No weft named ${name} is loaded. Loaded: ${loaded.map((w) => w.name).join(', ') || 'none'}.`);

    const now = await W.fileNow(read, name, loaded);
    const answer = (text, weft, changed, file) => ({
      weft: name, version: weft && weft.version, loadedVersion: was ? was.version : null, changed, file,
      sha256: fibercode.sha256(text), nodes: now.nodes.size, triples: now.triples.length, leftOut: now.leftOut, leftNodes: [], sharesBlock: [], text,
      textFile: was && was.textFile ? { file: file.replace(/\.weft$/, '.text'), text: was.textFile } : null,
    });
    if (!name) {
      const text = fibercode.write(now.nodes, now.triples);
      if (fibercode.sha256(text) !== warpSum) throw refusal(WARP_CHANGED.code, `The warp in the graph was changed since it was seeded from ${warpSum.slice(0, 12)}…. Findings may say where.`);
      return answer(text, null, false, 'firmware-slim.warp');
    }
    const old = await fibercode.read(was.text);
    const same = fibercode.write(now.nodes, now.triples, old.weft);
    if (same === was.text) return answer(same, old.weft, false, `${name}-${was.version}.weft`);
    // A link made here may name a node only a later version of a weft beneath has: each such weft is needed as it is loaded.
    const least = await leastNow(old, now, loaded);
    const weft = { ...old.weft, version: was.version + 1, beneath: [...least].sort(([a], [b]) => (a < b ? -1 : 1)) };
    const text = fibercode.write(now.nodes, now.triples, weft);
    const why = fibercode.compat(old, await fibercode.read(text)); // and fibercode's own reader takes the file
    if (why.length) throw refusal(NOT_APPEND_ONLY.code, `${name} was changed here in a way no newer version of it may say: compared with ${name} ${was.version}, ${why.join('; ')}. Wefts only grow. Put back what was taken out, or make a weft with a new name.`);
    return answer(text, weft, true, `${name}-${weft.version}.weft`);
  },
};
