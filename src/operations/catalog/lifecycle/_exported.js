'use strict';
/** What lifecycle export-weft and export-local answer: a file, and what it couldn't say. */

const result = {
  description: 'The file',
  schema: {
    type: 'object',
    required: ['weft', 'version', 'loadedVersion', 'changed', 'file', 'sha256', 'nodes', 'triples', 'leftOut', 'leftNodes', 'sharesBlock', 'text', 'textFile'],
    properties: {
      weft: { type: 'string', nullable: true, description: "The weft's name; null for the warp" },
      version: { type: 'integer', nullable: true, description: 'The version the file says; null for the warp' },
      loadedVersion: { type: 'integer', nullable: true, description: 'The version loaded last, or for local the one exported last; null for the warp, and for a local never exported' },
      changed: { type: 'boolean', description: 'Whether the file differs from that one' },
      file: { type: 'string', description: 'A name for the file' },
      sha256: { type: 'string', description: "The file's sha256" },
      nodes: { type: 'integer', description: 'How many nodes it holds' },
      triples: { type: 'integer', description: 'How many triples' },
      leftOut: { type: 'integer', description: "Links of the weft's nodes that no version of it could hold" },
      leftNodes: { type: 'array', description: 'For local, the nodes whose only concepts are in a weft it could not sit on', items: { type: 'object', properties: { key: { type: 'string', description: "The node's tapestryKey" }, name: { type: 'string', description: 'Its name' } } } },
      sharesBlock: { type: 'array', description: 'For local, each weft it could not sit on, because another beneath it numbers its nodes in the same block', items: { type: 'object', properties: { weft: { type: 'string', description: 'The weft left out' }, with: { type: 'string', description: 'The one with the same block' } } } },
      valuesLeft: { type: 'array', description: "For local and a tapestry, each value of a thing its text file can't say, and why", items: { type: 'object', properties: { key: { type: 'string', description: "The thing's tapestryKey" }, name: { type: 'string', description: 'Its name' }, field: { type: 'string', description: 'The field' }, why: { type: 'string', description: 'Why, in words' } } } },
      text: { type: 'string', description: 'The file' },
      textFile: { type: 'object', nullable: true, description: "The text file the weft names. A loaded weft's is as it was loaded; local's and a tapestry's hold the fields and the description of each thing made here. null for a file that names none", properties: { file: { type: 'string', description: 'A name for it' }, text: { type: 'string', description: 'The text file' } } },
    },
  },
};

/** local's answer, from _local.js's localNow. */
const answerOf = (now) => ({
  weft: now.weft.name, version: now.weft.version, loadedVersion: now.was, changed: now.changed, file: `${now.weft.name}-${now.weft.version}.weft`,
  sha256: require('../../../firmware/v2/fibercode').sha256(now.text), nodes: now.nodes.size, triples: now.triples.length,
  leftOut: now.leftOut, leftNodes: now.leftNodes, sharesBlock: now.sharesBlock, text: now.text,
  textFile: now.textFile ? { file: `${now.weft.name}-${now.weft.version}.text`, text: now.textFile } : null, valuesLeft: now.valuesLeft,
});

module.exports = { result, answerOf };
