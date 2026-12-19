'use strict';
/**
 * graph list-node-links: resolve every `tapestry:<tapestryKey>` link referenced inside a word's displayed JSON
 * sections (whole field values, list items, and Markdown prose links via CommonMark `findLinks`), returning target
 * existence, display name, W7 workedOutName fallback, and concept memberships under `pov` (story
 * tapestry-explorer-connections #4; ADR tapestry-explorer-connections/0004 Decision 1).
 *
 * Read-only: opens no write transaction, signs nothing, writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { WORDS } = require('../../../lib/explorerWords');
const { findLinks } = require('../../../lib/markdownLinks');
const { KEY_PATTERN } = require('./_nodes');
const { conceptsOf } = require('./_walk');
const { wordOf, storedJsonOf, sectionsOf, UNKNOWN_NODE } = require('./_word');

const { W7 } = WORDS;
const WHOLE_LINK = /^tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-])))$/;
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isText = (x) => `(valueType(${x}) STARTS WITH 'STRING' AND ${x} <> '')`;

function formOf(i, slots, params) {
  const pieces = String(W7[i]).split(/\{([^{}]+)\}/);
  const terms = [];
  pieces.forEach((piece, j) => {
    if (j % 2 === 1) terms.push(`(${slots[piece]})`);
    else if (piece !== '') { params[`w${i}_${j}`] = piece; terms.push(`$w${i}_${j}`); }
  });
  return terms.length ? terms.join(' + ') : "''";
}

function workedOf(params) {
  const json = formOf(0, { name: 'owner' }, params);
  const tag = formOf(1, { type: 'n.type', name: 'owner' }, params);
  const person = formOf(3, { '8 characters': 'substring(n.pubkey, 0, 8)' }, params);
  const placeholder = formOf(4, { name: 'named' }, params);
  return `CASE
       WHEN n IS NULL THEN null
       WHEN name IS NOT NULL THEN null
       WHEN isTag AND owner IS NOT NULL THEN CASE WHEN n.type = 'json' THEN ${json} WHEN ${isText('n.type')} THEN ${tag} END
       WHEN isPerson AND valueType(n.pubkey) STARTS WITH 'STRING' THEN CASE WHEN size(n.pubkey) >= 8 THEN ${person} END
       WHEN isPlaceholder AND named IS NOT NULL THEN ${placeholder}
     END`;
}

function targetStatement(params) {
  const ownName = 'coalesce(o.tapestryValue, o.name)';
  const refName = 'coalesce(ref.tapestryValue, ref.name)';
  return `UNWIND $keys AS targetKey
     OPTIONAL MATCH (n:TapestryNode {tapestryKey: targetKey})
     WHERE NOT n:GraphChange
     WITH targetKey, n, coalesce(n.tapestryValue, n.name) AS stored,
       (n:NostrEventTag) AS isTag,
       (n:NostrUser) AS isPerson,
       (${PLACEHOLDER}) AS isPlaceholder
     WITH targetKey, n, isTag, isPerson, isPlaceholder,
       CASE WHEN n IS NULL THEN null WHEN isPerson THEN null WHEN ${isText('stored')} THEN stored END AS name
     OPTIONAL MATCH (o)-[:HAS_TAG]->(n)
     WITH targetKey, n, isTag, isPerson, isPlaceholder, name, min(CASE WHEN ${isText(ownName)} THEN ${ownName} END) AS owner
     OPTIONAL MATCH (ref)-[:REFERENCES]->(n)
     WITH targetKey, n, isTag, isPerson, isPlaceholder, name, owner, min(CASE WHEN ${isText(refName)} THEN ${refName} END) AS named
     ${R.trust('n', ['targetKey', 'isTag', 'isPerson', 'isPlaceholder', 'name', 'owner', 'named'])}
     WITH targetKey, n, name, ${workedOf(params)} AS worked, counts
     RETURN targetKey AS tapestryKey, (n IS NOT NULL) AS exists, name, worked AS workedOutName, counts`;
}

function collectStrings(value, out) {
  if (typeof value === 'string') { out.push(value); return; }
  if (Array.isArray(value)) { for (const v of value) collectStrings(v, out); return; }
  if (value && typeof value === 'object') { for (const v of Object.values(value)) collectStrings(v, out); }
}

async function extractTargetKeys(sections) {
  const strings = [];
  collectStrings(sections, strings);
  const keys = new Set();
  for (const s of strings) {
    if (!s.includes('tapestry:')) continue;
    const whole = WHOLE_LINK.exec(s);
    if (whole) { keys.add(whole[1].toLowerCase()); continue; }
    const links = await findLinks(s);
    for (const l of links) {
      if (!l || typeof l.destination !== 'string') continue;
      const m = WHOLE_LINK.exec(l.destination);
      if (m) keys.add(m[1].toLowerCase());
    }
  }
  return [...keys].sort(byCode);
}

module.exports = {
  group: 'graph',
  name: 'list-node-links',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Resolve every tapestry: link key inside a word's JSON sections (name, workedOutName, existence, and concepts)",
  description: [
    "For one node (`node`, its tapestryKey), inspects its stored Tapestry JSON sections named word, conceptHeader, or its concepts' keys (the same sections `graph list-node-fields` reads), finds every `tapestry:<tapestryKey>` value or Markdown link outside code spans and code blocks, and resolves each distinct target in Neo4j.",
    'Each item of `targets`, ordered by tapestryKey, reports `tapestryKey`, `exists`, `name`, `workedOutName` (for unnamed tag nodes, person nodes, or placeholders), and `concepts` (concept header tapestryKeys whose class thread reaches the target and passes the requested `pov`). No paging. Read-only.',
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node asked, the point of view read from, and resolved target facts ordered by tapestryKey',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'targets'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        targets: {
          type: 'array',
          description: 'Resolved target nodes ordered by tapestryKey',
          items: {
            type: 'object',
            required: ['tapestryKey', 'exists', 'name', 'workedOutName', 'concepts'],
            properties: {
              tapestryKey: { type: 'string', description: 'The target tapestryKey' },
              exists: { type: 'boolean', description: 'Whether the graph holds a non-change node with this key' },
              name: { type: 'string', nullable: true, description: 'Stored name when present; null otherwise' },
              workedOutName: { type: 'string', nullable: true, description: 'Worked-out label for unnamed tag/person/placeholder nodes; null otherwise' },
              concepts: { type: 'array', items: { type: 'string' }, description: 'Concept header tapestryKeys reaching the target under pov' },
            },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, key, { keys: true, schemas: false, json: false });
    const concepts = word.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key }));
    const stored = storedJsonOf(key);
    const sections = sectionsOf(stored, concepts);
    const keys = await extractTargetKeys(sections);

    let targets = [];
    if (keys.length > 0) {
      const params = { keys, ...R.trustParams(pov) };
      const rows = await read(targetStatement(params), params);
      const byKey = new Map();
      for (const r of rows) {
        if (typeof r.tapestryKey !== 'string') continue;
        const prev = byKey.get(r.tapestryKey);
        const exists = r.exists === true;
        const counts = exists && r.counts === true;
        if (prev) {
          prev.counts = prev.counts || counts;
        } else {
          byKey.set(r.tapestryKey, {
            tapestryKey: r.tapestryKey,
            exists,
            name: typeof r.name === 'string' && r.name !== '' ? r.name : null,
            workedOutName: typeof r.workedOutName === 'string' && r.workedOutName !== '' ? r.workedOutName : null,
            counts,
          });
        }
      }
      const trustedKeys = [...byKey.values()].filter((t) => t.exists && t.counts).map((t) => t.tapestryKey);
      const conceptMap = trustedKeys.length ? await conceptsOf(read, trustedKeys) : new Map();
      targets = keys.map((k) => {
        const info = byKey.get(k) || { tapestryKey: k, exists: false, name: null, workedOutName: null, counts: false };
        const cs = info.counts ? (conceptMap.get(k) || []).map((c) => c.tapestryKey).sort(byCode) : [];
        return {
          tapestryKey: k,
          exists: info.exists,
          name: info.name,
          workedOutName: info.workedOutName,
          concepts: cs,
        };
      });
    }

    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      targets,
    };
  },
};
