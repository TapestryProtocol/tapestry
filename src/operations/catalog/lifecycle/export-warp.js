'use strict';
/**
 * lifecycle export-warp: the firmware v2 the graph holds, written back as its fibercode files, the warp and each weft, each
 * hash beside the one it was seeded from. Equal hashes mean the graph's firmware is the files, byte for byte.
 */

const { refusal } = require('../../refusal');

const NO_WARP = Object.freeze({ code: 'no-warp', status: 404, when: 'The graph holds no firmware that lifecycle seed-warp wrote' });

module.exports = {
  group: 'lifecycle',
  name: 'export-warp',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The firmware v2 in the graph, as its fibercode files, and whether they are still the files it was seeded from',
  description: 'Reads the nodes and links lifecycle seed-warp wrote and writes them back as a .warp file and a .weft file for each weft, in `files`, the warp first. `same` says whether every sha256 is the one seeded: when it is, nothing in the firmware has changed. It covers the numbers, the contents and the triples; the addresses, labels and JSON the app adds for itself are in no file. It changes nothing.',
  inputs: {},
  result: {
    description: 'The files and their hashes',
    schema: {
      type: 'object',
      required: ['same', 'files'],
      properties: {
        same: { type: 'boolean', description: 'Whether every file is the one it was seeded from' },
        files: {
          type: 'array',
          description: 'The warp, then each weft by name',
          items: {
            type: 'object',
            required: ['weft', 'sha256', 'seededFrom', 'same', 'nodes', 'triples', 'text'],
            properties: {
              weft: { type: 'string', nullable: true, description: "The weft's name; null for the warp" },
              sha256: { type: 'string', description: "The written file's sha256" },
              seededFrom: { type: 'array', items: { type: 'string' }, description: 'The sha256 of each file the nodes say they came from: one, unless something is wrong' },
              same: { type: 'boolean', description: 'Whether the two are equal' },
              nodes: { type: 'integer', description: 'How many nodes' },
              triples: { type: 'integer', description: 'How many triples' },
              text: { type: 'string', description: 'The file' },
            },
          },
        },
      },
    },
  },
  refusals: [NO_WARP],

  async run() {
    const graph = require('../../graph');
    const { write, sha256 } = require('../../../firmware/v2/fibercode');
    const found = await require('./_warp').readFiles((cypher, params) => graph.read(cypher, params));
    if (!found) throw refusal(NO_WARP.code, 'The graph holds no firmware v2. lifecycle seed-warp writes it into an empty graph.');
    const files = found.map((f) => {
      const text = write(f.nodes, f.triples, f.weft);
      const sum = sha256(text);
      return { weft: f.weft ? f.weft.name : null, sha256: sum, seededFrom: f.marks, same: f.marks.length === 1 && f.marks[0] === sum, nodes: f.nodes.size, triples: f.triples.length, text };
    });
    return { same: files.every((f) => f.same), files };
  },
};
