'use strict';
/**
 * lifecycle list-wefts: the warp the graph runs and each weft loaded onto it (ADR fibercode-v2/0002). The Explorer's
 * Findings page shows it. So does the Tapestries page, which offers a load when `mayLoad` says this caller may.
 */

module.exports = {
  group: 'lifecycle',
  name: 'list-wefts',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The warp the graph runs and the wefts loaded onto it, each with its version and how many nodes it has',
  description: 'Lists the wefts lifecycle seed-warp and load-weft wrote, in the order they were loaded, at the version loaded last. Each of `wefts` gives the name, version and sha256 of its file: `nodes` is how many the file has, less those it retired that the graph lacks, `retired` how many retired ones the graph still holds, and `inGraph` how many of them the graph still holds: a weft\'s nodes can be edited and deleted like any others. Nodes made in the app are in `local`, which is `own`: it is listed once it has a node, its `version`, `sha256`, `beneath` and `loadedAt` are those of the last export (version 0 and null before one), and its `nodes` are those the graph holds. `tapestries` are the tapestries made in the app, each with the version exported last. `on` is false on an instance that doesn\'t run firmware v2, and `warp` is null until it is seeded. It changes nothing.',
  inputs: {},
  result: {
    description: 'The warp and its wefts',
    schema: {
      type: 'object',
      required: ['on', 'mayLoad', 'warp', 'wefts', 'tapestries'],
      properties: {
        on: { type: 'boolean', description: 'Whether the instance runs firmware v2' },
        mayLoad: { type: 'boolean', description: 'Whether this caller may load a weft: the owner, or a direct-local caller' },
        warp: { type: 'object', nullable: true, properties: { sha256: { type: 'string', description: "The warp's sha256" }, inGraph: { type: 'integer', description: 'How many of its nodes the graph holds' } } },
        tapestries: {
          type: 'array',
          description: 'The tapestries made in the app, whose nodes are in local; lifecycle export-tapestry writes one as a weft of its own',
          items: {
            type: 'object',
            required: ['key', 'uuid', 'title', 'weft', 'version', 'nodes', 'beneath'],
            properties: {
              key: { type: 'string', description: "The tapestry's tapestryKey" },
              uuid: { type: 'string', nullable: true, description: 'Its address' },
              title: { type: 'string', description: 'Its title' },
              weft: { type: 'string', description: "Its file's name as a weft" },
              version: { type: 'integer', description: 'The version exported last; 0 before one' },
              nodes: { type: 'integer', nullable: true, description: 'How many nodes that version has; null before one' },
              beneath: { type: 'array', description: 'The wefts that version sits on', items: { type: 'object', properties: { name: { type: 'string' }, least: { type: 'integer', description: 'The least version it needs' } } } },
            },
          },
        },
        wefts: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'own', 'stratum', 'version', 'sha256', 'beneath', 'nodes', 'inGraph', 'retired', 'hasText', 'loadedAt'],
            properties: {
              name: { type: 'string', description: "The weft's name, which begins its nodes' keys" },
              own: { type: 'boolean', description: 'Whether it is local, the weft of what was made in the app' },
              stratum: { type: 'boolean', description: 'Whether it is one of the strata that ship with the app' },
              version: { type: 'integer', description: 'The version loaded' },
              sha256: { type: 'string', nullable: true, description: "Its file's sha256" },
              beneath: { type: 'array', description: 'The wefts it sits on', items: { type: 'object', properties: { name: { type: 'string' }, least: { type: 'integer', description: 'The least version it needs' } } } },
              nodes: { type: 'integer', description: 'How many nodes the file has' },
              inGraph: { type: 'integer', description: 'How many of them the graph holds' },
              retired: { type: 'integer', description: 'How many of those the version loaded has retired: they stay for what uses them' },
              hasText: { type: 'boolean', description: 'Whether it came with a text file, its descriptions and schemas' },
              loadedAt: { type: 'string', nullable: true, description: 'When this version was loaded' },
            },
          },
        },
      },
    },
  },
  refusals: [],

  async run(inputs, context) {
    const on = require('../../../lib/installedFirmware').isV2();
    const caller = context && context.caller;
    const mayLoad = on && !!caller && ['owner', 'local'].includes(caller.role);
    if (!on) return { on, mayLoad, warp: null, wefts: [], tapestries: [] };
    const graph = require('../../graph');
    const { read: readFile, retiredOf, WEFTS } = require('../../../firmware/v2/fibercode');
    const W = require('./_warp');
    const read = (cypher, params) => graph.read(cypher, params);
    const sha256 = await W.warpOf(read);
    if (sha256) await require('../../../lib/installedFirmware').ensure(read);
    const held = await W.countByWeft(read);
    const still = await W.countByWeft(read, { retired: true });
    const wefts = [];
    const L = require('./_local');
    const own = await L.inGraph(read);
    const loaded = await W.loadedWefts(read);
    if (own && !loaded.some((w) => w.name === L.LOCAL)) wefts.push({ name: L.LOCAL, own: true, stratum: false, version: 0, sha256: null, beneath: [], nodes: own, inGraph: own, retired: 0, hasText: false, loadedAt: null });
    for (const w of loaded) {
      const file = await readFile(w.text);
      const { weft, nodes } = file;
      const gone = retiredOf(file).nodes.size;
      const stays = still.get(w.name) || 0;
      const mine = w.name === L.LOCAL;
      wefts.push({ name: w.name, own: mine, stratum: WEFTS.some((s) => s.file.endsWith(`/${w.name}.weft`)), version: w.version, sha256: w.sha256, beneath: weft.beneath.map(([name, least]) => ({ name, least })), nodes: mine ? own : nodes.size - gone + stays, inGraph: mine ? own : held.get(w.name) || 0, retired: stays, hasText: !!w.textFile, loadedAt: w.at });
    }
    const tapestries = [];
    for (const { key, uuid, title, weft: name, last } of sha256 ? await require('./_tapestryWeft').made(read) : []) {
      const file = last && await readFile(last.text);
      tapestries.push({ key, uuid: uuid || null, title, weft: name, version: last ? last.version : 0, nodes: file && file.nodes.size, beneath: file ? file.weft.beneath.map(([under, least]) => ({ name: under, least })) : [] });
    }
    return { on, mayLoad, warp: sha256 ? { sha256, inGraph: held.get(null) || 0 } : null, wefts, tapestries };
  },
};
