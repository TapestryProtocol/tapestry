'use strict';
/**
 * What lifecycle auto-adopt and lifecycle auto-adopt-results share (story dlist-watchlist #5, ADR dlist-watchlist/0005
 * Decision 10): the switch as both answer it, and the way to its files. The files are reached only through
 * src/pipeline/auto-adopt/store.js, required when first called, so loading the catalog opens nothing (L4).
 */

/** The switch's fields, as both operations answer them (Decision 2). */
const SWITCH_PROPERTIES = {
  on: { type: 'boolean', description: 'Whether the automatic adopt is on. It starts off on a new instance.' },
  sweepMinutes: { type: 'integer', minimum: 5, maximum: 1440, description: 'Minutes between one sweep\'s start and the next, 60 by default' },
  onSince: { type: 'string', nullable: true, description: 'When it was last turned on; null while it is off' },
  changedAt: { type: 'string', nullable: true, description: 'When the switch last changed; null when it never has' },
  by: {
    type: 'object',
    nullable: true,
    description: 'Who last changed the switch: owner, admin, or local (a shell in the instance, with no pubkey); null when no one has',
    properties: { role: { type: 'string' }, pubkey: { type: 'string', nullable: true } },
  },
};

/** src/pipeline/auto-adopt/store.js, required when first called. */
const store = () => require('../../../pipeline/auto-adopt/store');

module.exports = { SWITCH_PROPERTIES, store };
