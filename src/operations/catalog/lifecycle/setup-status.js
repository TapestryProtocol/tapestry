'use strict';
/**
 * lifecycle setup-status: how far the first install is, for the Explorer's Set up page (_setup.js). What is installed is
 * read from the graph, so it holds after a restart and for a graph that was seeded another way.
 */

const WAIT_MS = 5000;
const int = (description) => ({ type: 'integer', description });
const bool = (description) => ({ type: 'boolean', description });
const str = (description, more = {}) => ({ type: 'string', description, ...more });

module.exports = {
  group: 'lifecycle',
  name: 'setup-status',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Which steps of the first setup are installed, and how far the running one is',
  description: "Tells, for the firmware, the foundation and each optional knowledge pack in `packs`, whether the instance's environment names its files (`configured`) and whether the graph holds it (`installed`). `graph` is `starting` while the graph database doesn't answer, `blank` with nothing in it, `ready` with the firmware in it, and `other` when it holds something and no firmware v2, which can't be set up. `job` is the step lifecycle install-setup is running, or ran last, since the instance started: its `phase` is download, check, write or cache, and `percent` goes from 0 to 100. It names no file's address, and changes nothing.",
  inputs: {},
  result: {
    description: 'The steps, and the running one',
    schema: {
      type: 'object',
      required: ['on', 'mayInstall', 'graph', 'firmware', 'foundation', 'packs', 'job'],
      properties: {
        on: bool('Whether the instance runs firmware v2, which this setup installs'),
        mayInstall: bool('Whether this caller may install: the owner, or a direct-local caller'),
        graph: str("The graph's state", { enum: ['starting', 'blank', 'ready', 'other'] }),
        firmware: { type: 'object', properties: { configured: bool('Whether its file is named'), installed: bool('Whether the graph holds it'), nodes: int('How many of its nodes the graph holds') } },
        foundation: {
          type: 'object',
          properties: {
            configured: bool('Whether its files are named'), installed: bool('Whether the graph holds all of them'), nodes: int('How many of their nodes the graph holds'),
            parts: { type: 'array', description: 'Its wefts, in the order they are loaded', items: { type: 'object', properties: { name: str("The weft's name"), installed: bool('Whether the graph holds it') } } },
          },
        },
        packs: { type: 'array', description: 'The optional knowledge packs', items: { type: 'object', properties: { name: str("The weft's name"), installed: bool('Whether the graph holds it'), nodes: int('How many of its nodes the graph holds') } } },
        job: {
          type: 'object',
          nullable: true,
          properties: {
            step: str('firmware, foundation or pack'), pack: str("The pack's name", { nullable: true }), phase: str('download, check, write or cache'), percent: int('How far it is, 0 to 100'),
            running: bool('Whether it is running'), error: str('Why it failed', { nullable: true }), code: str("The refusal's code", { nullable: true }), startedAt: str('When it started'), finishedAt: str('When it ended', { nullable: true }),
          },
        },
      },
    },
  },
  refusals: [],

  async run(inputs, context) {
    const S = require('./_setup');
    const on = require('../../../lib/installedFirmware').isV2();
    const caller = context && context.caller;
    const from = S.sources();
    const answer = (graph, held, loaded) => ({
      on,
      mayInstall: on && !!caller && ['owner', 'local'].includes(caller.role),
      graph,
      firmware: { configured: !!from.warp, installed: graph === 'ready', nodes: held.get(null) || 0 },
      foundation: {
        configured: from.wefts.length > 0,
        installed: graph === 'ready' && from.wefts.length > 0 && !S.missing(from.wefts, loaded).length,
        nodes: from.wefts.reduce((sum, w) => sum + (held.get(w.name) || 0), 0),
        parts: from.wefts.map(({ name }) => ({ name, installed: loaded.some((w) => w.name === name) })),
      },
      packs: from.packs.map(({ name }) => ({ name, installed: loaded.some((w) => w.name === name), nodes: held.get(name) || 0 })),
      job: S.current(),
    });
    if (!on) return answer('other', new Map(), []);
    const W = require('./_warp');
    const graph = require('../../graph');
    const read = (cypher, params) => graph.read(cypher, params);
    let timer;
    try {
      // The database takes about a minute to start on a first run, and a read may wait for it as long.
      const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('no answer yet')), WAIT_MS); });
      const now = async () => {
        if (await W.warpOf(read)) return answer('ready', await W.countByWeft(read), await W.loadedWefts(read));
        return answer((await W.held(read)).count ? 'other' : 'blank', new Map(), []);
      };
      const reading = now();
      reading.catch(() => {}); // when it lost the race, nobody else hears it fail
      return await Promise.race([reading, late]);
    } catch {
      return answer('starting', new Map(), []);
    } finally {
      clearTimeout(timer);
    }
  },
};
