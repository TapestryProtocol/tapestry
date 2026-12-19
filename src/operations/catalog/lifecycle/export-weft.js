'use strict';
/**
 * lifecycle export-weft: one loaded weft as the graph holds it now, or the warp, written as its fibercode file (ADR
 * fibercode-v2/0002). The other half of load-weft. A weft nobody changed here comes back byte for byte; one that was
 * changed comes back as its next version, when a next version may say so: wefts only grow.
 */

const { refusal } = require('../../refusal');

const R = (code, status, when) => Object.freeze({ code, status, when });
const NO_WARP = R('no-warp', 404, 'The graph holds no firmware that lifecycle seed-warp wrote');
const NOT_LOADED = R('not-loaded', 404, 'No weft of that name is loaded; the refusal names those that are');
const NOT_APPEND_ONLY = R('not-append-only', 409, 'A node or a link of the weft was taken out of the graph since it was loaded, so it can\'t be written as a newer version. The refusal says what is gone');
const WARP_CHANGED = R('warp-changed', 409, 'The warp in the graph is not the one it was seeded from, so it can\'t be written as that warp');

module.exports = {
  group: 'lifecycle',
  name: 'export-weft',
  kind: 'read',
  access: 'owner-only',
  summary: 'One loaded weft as a .weft file, as the graph holds it now; with no weft named, the warp',
  description: [
    "Writes one weft back as a canonical .weft file, in `text`, under the name in `file`. It holds the weft's own nodes with their labels, the links the weft was loaded with, and each link made here since that runs between its nodes, the warp's and those of the wefts beneath it. With no `weft` it writes the warp as a .warp file.",
    "A weft unchanged since it was loaded is the same file, byte for byte (`changed` false). One changed here is written with the next version number (`changed` true), as long as the change only adds or relabels. When a node or a link was taken out it is refused not-append-only: a weft's versions never remove anything.",
    'Nodes made in the app have no number, so no weft can hold them: `leftOut` counts the links to them, and to wefts this one does not sit on. It changes nothing.',
  ].join('\n\n'),
  inputs: {
    weft: { schema: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,62}$' }, required: false, description: "The weft's name, as lifecycle list-wefts gives it. Leave it out for the warp" },
  },
  result: {
    description: 'The file',
    schema: {
      type: 'object',
      required: ['weft', 'version', 'loadedVersion', 'changed', 'file', 'sha256', 'nodes', 'triples', 'leftOut', 'text'],
      properties: {
        weft: { type: 'string', nullable: true, description: "The weft's name; null for the warp" },
        version: { type: 'integer', nullable: true, description: 'The version the file says; null for the warp' },
        loadedVersion: { type: 'integer', nullable: true, description: 'The version loaded last; null for the warp' },
        changed: { type: 'boolean', description: 'Whether the file differs from the one loaded' },
        file: { type: 'string', description: 'A name for the file' },
        sha256: { type: 'string', description: "The file's sha256" },
        nodes: { type: 'integer', description: 'How many nodes it holds' },
        triples: { type: 'integer', description: 'How many triples' },
        leftOut: { type: 'integer', description: "Links of the weft's nodes that no version of it could hold" },
        text: { type: 'string', description: 'The file' },
      },
    },
  },
  refusals: [NO_WARP, NOT_LOADED, NOT_APPEND_ONLY, WARP_CHANGED],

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
    const was = name && loaded.find((w) => w.name === name);
    if (name && !was) throw refusal(NOT_LOADED.code, `No weft named ${name} is loaded. Loaded: ${loaded.map((w) => w.name).join(', ') || 'none'}.`);

    const now = await W.fileNow(read, name, loaded);
    const answer = (text, weft, changed, file) => ({
      weft: name, version: weft && weft.version, loadedVersion: was ? was.version : null, changed, file,
      sha256: fibercode.sha256(text), nodes: now.nodes.size, triples: now.triples.length, leftOut: now.leftOut, text,
    });
    if (!name) {
      const text = fibercode.write(now.nodes, now.triples);
      if (fibercode.sha256(text) !== warpSum) throw refusal(WARP_CHANGED.code, `The warp in the graph was changed since it was seeded from ${warpSum.slice(0, 12)}…. Findings may say where.`);
      return answer(text, null, false, 'firmware-slim.warp');
    }
    const old = await fibercode.read(was.text);
    const same = fibercode.write(now.nodes, now.triples, old.weft);
    if (same === was.text) return answer(same, old.weft, false, `${name}-${was.version}.weft`);
    const weft = { ...old.weft, version: was.version + 1 };
    const text = fibercode.write(now.nodes, now.triples, weft);
    const why = fibercode.compat(old, await fibercode.read(text)); // and fibercode's own reader takes the file
    if (why.length) throw refusal(NOT_APPEND_ONLY.code, `${name} was changed here in a way no newer version of it may say: compared with ${name} ${was.version}, ${why.join('; ')}. Wefts only grow. Put back what was taken out, or make a weft with a new name.`);
    return answer(text, weft, true, `${name}-${weft.version}.weft`);
  },
};
