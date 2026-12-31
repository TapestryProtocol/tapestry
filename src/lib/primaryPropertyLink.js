'use strict';
/**
 * The one place that says how a query finds a concept's primary property (ADR graph-operations-first-slice/0139).
 *
 * IS_THE_PRIMARY_PROPERTY_FOR runs from a primary property to its concept's header, today's shape, or to its concept's
 * JSON Schema node, the new one; for a while a graph may hold both links at once. Every reader takes its pattern from
 * here, so each accepts both, and a sweep (test/both-shapes-on-the-older-pages.test.js, OP10) holds them to it. A pattern
 * may match one node by two ways, so a reader keeps each node once.
 *
 * It requires nothing, so the UI imports it too. Each takes the variables' names first, labels included where wanted, and
 * last the relationships' names: installedFirmware.rel()'s, or these, which are the same words.
 *
 *   down(h, pp)        from a header to its primary property
 *   up(pp, h)          from a primary property to its concept's header; the caller asks that `h` is a concept header,
 *                      since in the new shape the first step ends at a JSON Schema node
 *   coreDown(types, { h, c, r, via }) and coreUp(…)
 *                      a header with every node wired to it by one of `types`, its core nodes'; the caller asks isCore too
 *   isCore({ h, r, via })   what a WHERE asks of either: that a link through the JSON Schema node is a primary property's
 *   topDown(top, h) and topUp(top, h)
 *                      a header with what may stand at the top of its property tree: its primary property, or its JSON
 *                      Schema node (src/operations/catalog/graph/_tops.js asks which)
 *   toSchema(p, js, depth)  from a property up to the JSON Schema node over it, through property membership or, last, this
 *                      link; depth is how many steps at most, or a range as Cypher writes it ('0..')
 *   direct(pp, x)      the link itself, whatever it ends at
 */

const NAMES = Object.freeze({ PRIMARY: 'IS_THE_PRIMARY_PROPERTY_FOR', SCHEMA: 'IS_THE_JSON_SCHEMA_FOR', MEMBER: 'IS_A_PROPERTY_OF' });

const down = (h = 'h', pp = 'pp:Property', T = NAMES) => `(${h})<-[:${T.SCHEMA}*0..1]-()<-[:${T.PRIMARY}]-(${pp})`;
const up = (pp = 'pp:Property', h = 'h', T = NAMES) => `(${pp})-[:${T.PRIMARY}]->()-[:${T.SCHEMA}*0..1]->(${h})`;
const coreDown = (types, { h = 'h', c = 'c', r = 'r', via = 'via' } = {}, T = NAMES) => `(${h})<-[:${T.SCHEMA}*0..1]-(${via})<-[${r}:${types.join('|')}]-(${c})`;
const coreUp = (types, { h = 'h', c = 'c', r = 'r', via = 'via' } = {}, T = NAMES) => `(${c})-[${r}:${types.join('|')}]->(${via})-[:${T.SCHEMA}*0..1]->(${h})`;
const isCore = ({ h = 'h', r = 'r', via = 'via' } = {}, T = NAMES) => `(${via} = ${h} OR type(${r}) = '${T.PRIMARY}')`;
const topDown = (top, h = 'h', T = NAMES) => `(${h})<-[:${T.SCHEMA}*0..1]-()<-[:${T.PRIMARY}|${T.SCHEMA}]-(${top})`;
const topUp = (top, h = 'h', T = NAMES) => `(${top})-[:${T.PRIMARY}|${T.SCHEMA}]->()-[:${T.SCHEMA}*0..1]->(${h})`;
const toSchema = (p, js, depth, T = NAMES) => `(${p})-[:${T.MEMBER}|${T.PRIMARY}${depth === 1 ? '' : typeof depth === 'number' ? `*1..${depth}` : `*${depth}`}]->(${js})`;
const direct = (pp = 'pp', x = 'x', T = NAMES) => `(${pp})-[:${T.PRIMARY}]->(${x})`;

module.exports = { NAMES, down, up, coreDown, coreUp, isCore, topDown, topUp, toSchema, direct };
