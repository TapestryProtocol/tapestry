/**
 * Pure rules and display helpers for a concept part or tapestry opened as a word (P8 / B17):
 * tapestry-explorer-connections #6 (ADR tapestry-explorer-connections/0007 Decision 2).
 *
 * Pure CJS, zero requires and zero imports. Imported by the browser through `@tapestry/explorerPart`.
 */

'use strict';

const PART_ROLES = [
  'conceptHeader',
  'superset',
  'set',
  'jsonSchema',
  'primaryProperty',
  'property',
  'properties',
  'propertyTreeGraph',
  'conceptGraph',
  'coreNodesGraph',
];

const DATA_ROLES = [
  'superset',
  'set',
  'jsonSchema',
  'primaryProperty',
  'property',
  'propertyTreeGraph',
  'conceptGraph',
  'coreNodesGraph',
];

const SLOTS = /\{([^{}]+)\}/g;
const FIRST_TWELVE = 12;

function isPartRole(role) {
  return typeof role === 'string' && PART_ROLES.includes(role);
}

function needsPartRead(role) {
  return typeof role === 'string' && DATA_ROLES.includes(role);
}

function partHead(place, isTapestry, WORDS) {
  if (isTapestry) {
    return { kindId: 'K18', sentenceId: 'T31', conceptName: null, fills: {}, isCompound: false };
  }
  const role = place && place.as;
  const concept = place && place.concept;
  const conceptName = concept && typeof concept.name === 'string' && concept.name !== '' ? concept.name : WORDS.X84;
  if (role === 'conceptHeader') return { kindId: 'K8', sentenceId: 'T9', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'superset') return { kindId: 'K9', sentenceId: 'T6', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'set') return { kindId: 'K10', sentenceId: 'T5', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'jsonSchema') return { kindId: 'K11', sentenceId: 'T11', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'primaryProperty') return { kindId: 'K12', sentenceId: 'T8', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'property') return { kindId: 'K13', sentenceId: 'T7', conceptName, fills: { concept: conceptName }, isCompound: false };
  if (role === 'properties') return { kindId: 'K14', sentenceId: 'K14', conceptName, fills: { concept: conceptName }, isCompound: true };
  if (role === 'propertyTreeGraph') return { kindId: 'K15', sentenceId: 'K15', conceptName, fills: { concept: conceptName }, isCompound: true };
  if (role === 'conceptGraph') return { kindId: 'K16', sentenceId: 'K16', conceptName, fills: { concept: conceptName }, isCompound: true };
  if (role === 'coreNodesGraph') return { kindId: 'K17', sentenceId: 'K17', conceptName, fills: { concept: conceptName }, isCompound: true };
  return null;
}

function sliceTwelve(list, max = FIRST_TWELVE) {
  const items = Array.isArray(list) ? list : [];
  return { shown: items.slice(0, max), more: Math.max(0, items.length - max) };
}

function joinList(items) {
  const xs = (items || []).map(String);
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

function schemaSummaryText(summary, WORDS) {
  if (!summary || !summary.conceptKey) return null;
  const req = Array.isArray(summary.required) ? summary.required : [];
  const opt = Array.isArray(summary.optional) ? summary.optional : [];
  const fill = (tmpl, vals) => String(tmpl).replace(SLOTS, (_, k) => (k in vals ? String(vals[k]) : ''));
  const full = fill(WORDS.RT13, {
    'concept key': summary.conceptKey,
    n: req.length.toLocaleString('en-US'),
    names: joinList(req),
    m: opt.length.toLocaleString('en-US'),
  });
  const firstEnd = full.indexOf('. It names ');
  if (firstEnd === -1) return full;
  if (opt.length === 0) return full.slice(0, firstEnd + 1);
  return `${full.slice(0, firstEnd)}. It names ${opt.length.toLocaleString('en-US')} more: ${joinList(opt)}.`;
}

function fieldsTotalText(count, WORDS) {
  const n = Number(count) || 0;
  if (n === 1) return WORDS.L20[7];
  return WORDS.L20[6].replace('{n}', n.toLocaleString('en-US'));
}

function graphRoleSentence(role, nodeName, conceptName, WORDS) {
  const name = nodeName || WORDS.X84;
  const concept = conceptName || WORDS.X84;
  if (role === 'propertyTreeGraph') return WORDS.RT9.replace('{node}', name).replace('{concept}', concept);
  if (role === 'conceptGraph') return WORDS.RT10.replace('{node}', name).replace('{concept}', concept);
  if (role === 'coreNodesGraph') return WORDS.RT11.replace('{node}', name).replace('{concept}', concept);
  return null;
}

module.exports = {
  PART_ROLES,
  DATA_ROLES,
  FIRST_TWELVE,
  isPartRole,
  needsPartRead,
  partHead,
  sliceTwelve,
  schemaSummaryText,
  fieldsTotalText,
  graphRoleSentence,
};
