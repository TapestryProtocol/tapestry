/**
 * Pure helpers for a relationship's page (tapestry-explorer-connections #7; ADR tapestry-explorer-connections/0003
 * Decision 3): read outcomes, rule sentences (RT1-RT12), end display labels, and own property rows. Also
 * where the name of a relationship type may break (ADR tapestry-explorer-finish/0014 Amendment 1).
 *
 * Pure CommonJS, zero requires and zero imports. Exposed to `ui/` via `@tapestry/explorerRelationship`.
 */

'use strict';

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const HEADER_LABELS = ['ConceptHeader', 'ListHeader'];

function isHeader(node) {
  return !!(node && Array.isArray(node.labels) && HEADER_LABELS.some((l) => node.labels.includes(l)));
}

function endLabel(node) {
  if (node && typeof node.name === 'string' && node.name !== '') return { text: node.name, workedOut: false };
  if (node && typeof node.workedOutName === 'string' && node.workedOutName !== '') return { text: node.workedOutName, workedOut: true };
  return { text: null, workedOut: false };
}

function displayEnd(node, WORDS) {
  const l = endLabel(node);
  return l.text !== null ? l.text : ((WORDS && WORDS.X84) || 'no name of its own');
}

function relationshipOutcome(status, body) {
  if (status === 401 || status === 403) return 'refused';
  const code = body && typeof body.code === 'string' ? body.code : null;
  if (status === 404 && (code === 'unknown-node' || code === 'unknown-relationship')) return 'not-found';
  if (status === 400 && code === 'invalid-input' && ['type', 'from', 'to'].includes(body.input)) return 'not-found';
  if (status !== 200) return 'failed';
  const d = body && body.data;
  if (!d || typeof d.type !== 'string' || !d.from || !d.to || typeof d.from.tapestryKey !== 'string' || typeof d.to.tapestryKey !== 'string') {
    return 'failed';
  }
  return 'in';
}

function recordOutcome(status, body) {
  if (status === 401 || status === 403) return 'refused';
  if (status !== 200) return 'failed';
  const d = body && body.data;
  if (!d || !Object.prototype.hasOwnProperty.call(d, 'record')) return 'failed';
  return 'in';
}

const WIRING_TO_HEADER = {
  IS_THE_JSON_SCHEMA_FOR: 'RT6',
  IS_THE_PRIMARY_PROPERTY_FOR: 'RT7',
  IS_THE_PROPERTIES_SET_FOR: 'RT8',
  IS_THE_PROPERTY_TREE_GRAPH_FOR: 'RT9',
  IS_THE_CONCEPT_GRAPH_FOR: 'RT10',
  IS_THE_CORE_GRAPH_FOR: 'RT11',
};

function sentenceFor(rel, WORDS) {
  if (!rel || typeof rel.type !== 'string' || !rel.from || !rel.to) return null;
  const from = rel.from;
  const to = rel.to;
  const fromName = displayEnd(from, WORDS);
  const toName = displayEnd(to, WORDS);

  if (rel.type === 'ENUMERATES') {
    if (from.concept && to.concept) {
      return { id: 'RT2', fills: { B: from.concept.name || displayEnd(from.concept, WORDS), A: to.concept.name || displayEnd(to.concept, WORDS) } };
    }
    if (from.concept && Array.isArray(to.labels) && to.labels.includes('Property')) {
      return { id: 'RT1', fills: { property: toName, concept: from.concept.name || displayEnd(from.concept, WORDS) } };
    }
    return null;
  }
  if (rel.type === 'IS_A_SUPERSET_OF') return { id: 'RT3', fills: { 'set B': toName, 'set A': fromName } };
  if (rel.type === 'HAS_ELEMENT') return { id: 'RT4', fills: { node: toName, set: fromName } };
  if (rel.type === 'IS_THE_CONCEPT_FOR') {
    if (!isHeader(from) && !from.concept) return null;
    return { id: 'RT5', fills: { superset: toName, concept: fromName } };
  }
  if (WIRING_TO_HEADER[rel.type]) {
    if (!isHeader(to) && !to.concept) return null;
    // A primary property may point to its concept's JSON Schema node: the sentence names the concept all the same.
    const concept = rel.type === 'IS_THE_PRIMARY_PROPERTY_FOR' && !isHeader(to) ? displayEnd(to.concept, WORDS) : toName;
    return { id: WIRING_TO_HEADER[rel.type], fills: { node: fromName, concept } };
  }
  if (rel.type === 'IS_A_PROPERTY_OF') return { id: 'RT12', fills: { property: fromName, parent: toName } };
  return null;
}

function fieldValue(v) {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'string') return { text: v };
  if (Array.isArray(v)) {
    if (v.length === 0) return { json: '[]' };
    return {
      items: v.map((item) => (
        typeof item === 'string'
          ? { text: item }
          : (item !== null && typeof item === 'object' ? { json: JSON.stringify(item) } : { text: JSON.stringify(item) })
      )),
    };
  }
  if (isObject(v)) return { json: JSON.stringify(v) };
  return { text: JSON.stringify(v) };
}

function ownPropertyRows(properties) {
  if (!isObject(properties)) return [];
  return Object.keys(properties).sort(byCode).map((key) => ({ key, value: fieldValue(properties[key]) }));
}

/** A relationship type's name cut after each underscore, where it may go on to a next line; joined, it is the name. */
function typeSegments(type) {
  return String(type === null || type === undefined ? '' : type).match(/[^_]*_|[^_]+$/g) || [];
}

module.exports = {
  typeSegments,
  relationshipOutcome,
  recordOutcome,
  endLabel,
  sentenceFor,
  ownPropertyRows,
};
