'use strict';
/**
 * lifecycle install-setup: one step of the first install, from the files the instance's environment names (_setup.js).
 * The Explorer's Set up page sends it and follows it with setup-status, so an answer lost on the way costs nothing.
 */

const C = require('./_common');
const S = require('./_setup');

const int = (description) => ({ type: 'integer', description });

module.exports = {
  group: 'lifecycle',
  name: 'install-setup',
  kind: 'write',
  access: 'owner-only',
  summary: 'Install one step of the first setup: the firmware, the foundation, or a knowledge pack',
  description: [
    "Downloads the files the instance's environment names for a step (TAPESTRY_SETUP_WARP, TAPESTRY_SETUP_WEFTS, TAPESTRY_SETUP_PACKS) and writes them into the graph. `firmware` is the .warp, into an empty graph. `foundation` is the .weft files every other weft sits on, in their order; one already loaded is passed over, so a step that failed halfway goes on. `pack` is one optional .weft, by its name.",
    'Every file of a step is downloaded and read before the first is written, and each is written in one transaction, judged by the check wire as lifecycle seed-warp and load-weft judge theirs. Nothing is signed or sent to any relay.',
    'It answers when the step is done, with the wefts it loaded in `installed`. lifecycle setup-status tells how far it is meanwhile. No answer names the address of a file.',
  ].join('\n\n'),
  inputs: {
    step: { schema: { type: 'string', enum: ['firmware', 'foundation', 'pack'] }, required: true, description: 'Which step' },
    pack: { schema: { type: 'string' }, required: false, description: "For the step pack, the pack's name, as setup-status lists it" },
  },
  result: {
    description: 'What was installed',
    schema: {
      type: 'object',
      required: ['step', 'pack', 'installed', 'nodes', 'triples'],
      properties: {
        step: { type: 'string', description: 'The step' },
        pack: { type: 'string', nullable: true, description: 'The pack, for that step' },
        installed: { type: 'array', items: { type: 'string' }, description: 'The wefts loaded now; empty for the firmware, and when all were there' },
        nodes: int('Nodes written'),
        triples: int('Links written'),
      },
    },
  },
  refusals: [...S.REFUSALS, require('../../checkwire').BROKEN_END, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    return S.install({ step: inputs.step, pack: inputs.pack || null, caller: context && context.caller });
  },
};
