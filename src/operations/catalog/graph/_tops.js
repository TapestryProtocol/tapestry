'use strict';
/**
 * The top of a concept's property tree (ADR fibercode-v2/0007): its primary property, or, for a file's concept with
 * none, its JSON schema node. A concept made in the app has a primary property, so one without is broken and has no
 * top. A weft on `meaning` alone draws its fields to the JSON schema node, since a primary property is
 * the app's own. A property that hangs from the JSON schema node of a concept with a primary property isn't in the tree.
 *
 *   topOf(T, h, top)   the pattern (h)<-[…]-(top), for a MATCH; T is firmware's relationship names (rel())
 *   isTop(T, h, top)   what a WHERE asks of that match, so that it is the top
 *   typed(top, p)      what a WHERE asks so that a property `p` of that tree is a field of the concept's schema: one from a file
 *                      that gives it no schema is no field, so a link into it limits no value. Each other has a type tag
 *   SAID               the fields every concept's schema takes with no property node for a file's concept: the app's own
 */

const topOf = (T, h = 'h', top = 'pp') => `(${h})<-[:${T.PRIMARY}|${T.SCHEMA}]-(${top}:Property|JSONSchema)`;
const isTop = (T, h = 'h', top = 'pp') => `(${top}:Property OR ((${top}.weft IS NOT NULL OR ${top}.warp IS NOT NULL) AND NOT EXISTS { MATCH (${h})<-[:${T.PRIMARY}]-(:Property) }))`;
const typed = (top = 'pp', p = 'p') => `(${top}:Property OR EXISTS { MATCH (${p})-[:HAS_TAG]->(:NostrEventTag {type: 'type'}) })`;
const SAID = Object.freeze(['name', 'slug', 'description']);

module.exports = { topOf, isTop, typed, SAID };
