'use strict';
/**
 * lifecycle auto-adopt — the automatic adopt's switch (story dlist-watchlist #5, ADR dlist-watchlist/0005 Decisions 2
 * and 10).
 *
 * A lifecycle write that keeps run: its value is a file on the data volume, switch.json, which the program's bash
 * wrapper reads, so it is no graph write and changes no node (W1). It is the only writer of that file, in its one
 * canonical form, atomically. A call that changes nothing writes nothing; an unreadable file is overwritten, so turning
 * it off always works. It signs nothing and reads no key.
 */

const { refusal } = require('../../refusal');
const AA = require('./_autoAdopt');

const NOTHING_ASKED = Object.freeze({ code: 'nothing-asked', status: 400, when: 'Neither on nor sweepMinutes was given: there is nothing to change' });

module.exports = {
  group: 'lifecycle',
  name: 'auto-adopt',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Turn the automatic adopt on or off, and set how often it sweeps',
  description: [
    "While it is on, this instance runs graph adopt by itself, with the owner's Watchlist and rank, as graph adopt reads them at each call:",
    "on each item (kind 9999 or 39999) of a watched DList as it arrives on this instance's relay, within about a minute,",
    'and in a sweep of every watched DList every sweepMinutes (60 by default), which retries the items skipped before, such as an author whose rank was too low,',
    'and catches the items that arrived while it was off or the instance was down.',
    'It starts off on a new instance, and the setting survives a restart and a redeploy.',
    'The program sees a change within about 2 s: turning it on starts the first sweep at once, and turning it off stops both arrivals and sweeps.',
    'The automatic adopt adds nothing to a concept the owner protects, whoever turned it on: such an item fails with reason protected-concept, and the owner adopts it with graph adopt.',
    'Give on, sweepMinutes or both. lifecycle auto-adopt-results shows what it did, and why it skipped any item.',
  ].join(' '),
  inputs: {
    on: { schema: { type: 'boolean' }, required: false, description: 'true to turn it on, false to turn it off' },
    sweepMinutes: { schema: { type: 'integer', minimum: 5, maximum: 1440 }, required: false, description: 'Minutes between one sweep\'s start and the next, 5 to 1440' },
  },
  result: {
    description: 'The switch as it now is, and whether this call changed it',
    schema: {
      type: 'object',
      required: ['on', 'sweepMinutes', 'onSince', 'changedAt', 'by', 'changed'],
      properties: {
        ...AA.SWITCH_PROPERTIES,
        changed: { type: 'boolean', description: 'false when the switch already was as asked: nothing was written' },
      },
    },
  },
  refusals: [NOTHING_ASKED],

  async run(inputs, ctx) {
    if (inputs.on === undefined && inputs.sweepMinutes === undefined) {
      throw refusal(NOTHING_ASKED.code, 'Give on, sweepMinutes or both. Nothing changed.');
    }
    const S = AA.store();
    const now = S.readSwitch();
    const on = inputs.on === undefined ? now.on : inputs.on;
    const sweepMinutes = inputs.sweepMinutes === undefined ? now.sweepMinutes : inputs.sweepMinutes;
    const answer = (s, changed) => ({ on: s.on, sweepMinutes: s.sweepMinutes, onSince: s.onSince, changedAt: s.changedAt, by: s.by, changed });

    if (!now.unreadable && on === now.on && sweepMinutes === now.sweepMinutes) return answer(now, false);

    const at = new Date().toISOString();
    const caller = (ctx && ctx.caller) || {};
    const role = ['owner', 'admin'].includes(caller.role) ? caller.role : 'local';
    const next = {
      version: 1,
      on,
      sweepMinutes,
      onSince: on ? (now.on && now.onSince ? now.onSince : at) : null,
      changedAt: at,
      by: { role, pubkey: role === 'local' ? null : caller.pubkey },
    };
    S.writeSwitch(next);
    return answer(next, true);
  },
};
