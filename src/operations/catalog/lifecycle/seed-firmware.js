'use strict';
/**
 * lifecycle seed-firmware — install or update the built-in concepts as the instance's own nodes, unsigned, by the
 * bootstrap path, keeping what was edited (catalog §8; story graph-operations-first-slice #37, ADR
 * graph-operations-first-slice/0037 Decisions 1 and 11).
 *
 * Its source is the firmware the instance carries, its files read once and checked before anything is written
 * (src/firmware/target.js). Holding the lifecycle lock, it reads what the graph holds at the firmware's addresses,
 * plans each node's and relationship's outcome, and writes the plan in one transaction, with one change entry
 * (_seed.js). Then the cache, and rules check over the firmware's own nodes (Amendment 4). It runs inline, not as a
 * job, so the caller's role reaches the entry. Nothing is signed or sent to any relay, and no guard runs: today's
 * install, POST /api/firmware/install, stays the install until export nostr can sign what this writes (ADR 0043,
 * Decision 1).
 *
 * Called by lifecycle migrate's installed-firmware-list, it runs inside the migration's run, which holds the lifecycle
 * lock: the job's context gives heldLock, the run's id, and the run takes no lock of its own (story
 * graph-operations-first-slice #110, ADR graph-operations-first-slice/0110 Decision 8). heldLock is never an input, so
 * no HTTP or command call can give it. Once the transaction commits, the installed-firmware reader is loaded again
 * before the rules check, so the check, and the calls after it, read the list just written (Decision 9).
 *
 * takeRelationships names kept relationships to bring in line, as take names kept nodes: the way a membership taken
 * out of a concept comes back with its node (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 5c).
 * The answer and the note are unchanged.
 */

const path = require('path');
const C = require('./_common');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');

const MAX_TAKE = 500;
const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_V1 = D('not-v1', 409, 'The instance is set to run firmware v2 (TAPESTRY_FIRMWARE=v2), which lifecycle install-setup installs');
const UNKNOWN_VERSION = D('unknown-version', 409, 'A version the instance doesn\'t carry; the refusal names the one it carries');
const FIRMWARE_UNREADABLE = D('firmware-unreadable', 409, 'Firmware files that can\'t be read or don\'t hold together: a file missing, a file that isn\'t JSON, a concept an enumeration names that the firmware doesn\'t define, or a relationship type a concept manifest uses that the firmware lacks; the refusal names each file and its problem. Nothing is written');
const NO_ASSISTANT = D('no-assistant', 409, 'The instance has no assistant key, whose pubkey every firmware node\'s address carries');

const OUTCOMES = ['added', 'changed', 'unchanged', 'kept', 'put-back', 'not-in-source', 'blocked'];
const count = (description) => ({ type: 'integer', minimum: 0, description });
const REL = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    from: { type: 'string', description: 'The address of the node it runs from' },
    to: { type: 'string', description: 'The address of the node it runs to' },
    properties: { type: 'object', description: "Its properties, such as ENUMERATES' sourcePath and destinationPath" },
    noRecord: { type: 'boolean', description: 'For a kept one, true when no installed-firmware graph records it as installed' },
    missing: { type: 'boolean', description: 'For a kept one, true when it isn\'t there: taken out since it was installed' },
    was: { type: 'object', description: 'For a kept one that is there, its properties as they are' },
  },
};
const RELS = (description) => ({ type: 'array', items: REL, description });

/** The firmware's version as the instance carries it, and what a version input may say for it. */
function versionsCarried(dir, version) {
  const fs = require('fs');
  const names = new Set([version, `v${version}`]);
  try { names.add(path.basename(fs.realpathSync(dir))); } catch { /* the folder's name is only another spelling */ }
  return names;
}

/** The answer's note, in words. */
function noteOf({ version, counts, rels, wrote, letterOutOfDate, cacheOutOfDate }) {
  if (!wrote) {
    if (!counts.kept && !rels.kept.length) return `Nothing changed: the graph already holds firmware ${version} as its files say.`;
    return `Nothing changed: the graph already holds firmware ${version} as its files say, but for what was kept: ${counts.kept} node${counts.kept === 1 ? '' : 's'} and ${rels.kept.length} relationship${rels.kept.length === 1 ? '' : 's'}. Name a kept node in take, or pass takeAll, to bring them in line.`;
  }
  const said = OUTCOMES.filter((o) => counts[o]).map((o) => `${counts[o]} ${o}`).join(', ');
  const words = [`Firmware ${version} installed from its files, unsigned: ${said}. Relationships: ${rels.added.length} added, ${rels.removed.length} removed, ${rels.changed.length} changed, ${rels.kept.length} kept.`];
  if (counts.kept) words.push('A kept node was edited since it was installed, or today\'s install made it differently: name it in take, or pass takeAll, to bring it in line.');
  if (letterOutOfDate.length) words.push(`${letterOutOfDate.length} written node${letterOutOfDate.length === 1 ? ' keeps' : 's keep'} an older letter until export nostr signs a new one.`);
  if (cacheOutOfDate) words.push(`The cache of ${cacheOutOfDate} node${cacheOutOfDate === 1 ? '' : 's'} could not be rebuilt; cache rebuild can.`);
  words.push('Nothing was signed or sent to any relay.');
  return words.join(' ');
}

module.exports = {
  group: 'lifecycle',
  name: 'seed-firmware',
  kind: 'write',
  // The owner and a local caller only: what it writes passes no check of the owner's protected concepts, so an admin
  // may not run it (story graph-operations-first-slice #124, ADR graph-operations-first-slice/0124 Decision 1).
  access: 'owner-only',
  summary: 'Install or update the built-in concepts as the instance\'s own nodes, unsigned, keeping local edits',
  description: [
    'Installs the firmware the instance carries as nodes of its own, at the addresses today\'s install gives them, under the instance\'s assistant, with no letter: nothing is signed or sent to any relay, and no guard runs. Today\'s install, POST /api/firmware/install, stays the install, signs as it writes, and only the owner can call it.',
    'Run again, it brings each node in line with the firmware unless it was edited since it was installed: an edited node is **kept** as it is, and the answer names what differs (its JSON, its name, or a tag type such as a re-pointed b). A node today\'s install made has no record of what was installed: it is adopted when it matches, and kept when it differs. Name kept nodes in `take`, by tapestryKey or address, or pass `takeAll`, to bring them in line anyway. A kept relationship, such as a membership taken out, stays as it is unless `takeRelationships` names it, by its type and its two ends, or `takeAll` is passed. Graph-rule\'s items always follow the rulebook, an edit put back. A node the firmware no longer has is left as it is (`not-in-source`); a relationship the last install made that the firmware no longer makes is taken out, and nothing else is.',
    'Each node it writes records where it came from (`cameFrom`, its file) and what was installed (`installed`), which `cache get` answers. It keeps an installed-firmware graph, an element of the graph concept at `39999:<assistant>:installed-firmware`, that `lifecycle status` reads; it lists the relationships it kept apart, which no later install takes out. A node at that address without seed-firmware\'s mark is refused (`address-held`), and nothing is written. A run that changes nothing writes nothing. Then rules check runs over the firmware\'s own nodes, and reports what it finds on them. It runs the rules the install keeps a list of, named in `rulesCheck.rules`; `rulesCheck.leftOut` names each other rule that `rules check` can run, with its number and why the install leaves it out.',
  ].join('\n\n'),
  inputs: {
    version: { schema: { type: 'string', minLength: 1, maxLength: 64 }, required: false, description: 'The firmware to install: the version the instance carries (1.0.0, or its folder\'s name, v1.0.0); left out, that one' },
    take: { schema: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 200 }, maxItems: MAX_TAKE }, required: false, description: `Up to ${MAX_TAKE} kept nodes to bring in line anyway, each by its tapestryKey or address (--take <ref> --take <ref>)` },
    takeRelationships: {
      schema: {
        type: 'array',
        maxItems: MAX_TAKE,
        items: {
          type: 'object',
          required: ['type', 'from', 'to'],
          properties: {
            type: { type: 'string', minLength: 1, maxLength: 200, description: "The relationship's type, as the answer's relationships give it, such as HAS_ELEMENT" },
            from: { type: 'string', minLength: 1, maxLength: 200, description: 'The firmware node it runs from, by its tapestryKey or address' },
            to: { type: 'string', minLength: 1, maxLength: 200, description: 'The firmware node it runs to, by its tapestryKey or address' },
          },
        },
      },
      required: false,
      description: `Up to ${MAX_TAKE} kept relationships to bring in line anyway, each { type, from, to }: one missing is made again, one whose properties differ is brought in line. A ref that names no relationship the firmware makes is refused not-firmware, and nothing is written. A claim a b tag makes can't be named, since the node it points to isn't firmware's: it comes back with its node's tags`,
    },
    takeAll: { schema: { type: 'boolean' }, required: false, description: 'Bring every kept node and relationship in line' },
  },
  result: {
    description: 'What was installed from, each node\'s outcome but the unchanged (`nodes`), the counts, the relationships, the nodes whose letter is out of date (`letterOutOfDate`), how many caches failed, rules check, the change entry and a note',
    schema: {
      type: 'object',
      properties: {
        version: { type: 'string', description: 'The firmware installed' },
        source: { type: 'object', description: "What it was installed from: { kind: 'files', digest, files }, each file by its path in the firmware with its sha256" },
        nodes: {
          type: 'array',
          description: 'Each node whose outcome isn\'t unchanged',
          items: {
            type: 'object',
            properties: {
              outcome: { type: 'string', enum: OUTCOMES },
              tapestryKey: { type: 'string', nullable: true },
              address: { type: 'string' },
              role: { type: 'string', nullable: true, description: "Its role: conceptHeader, a core node's (superset, jsonSchema, …), element, set or relationshipLetter" },
              file: { type: 'string', nullable: true, description: 'The firmware file it comes from' },
              parts: { type: 'array', items: { type: 'string' }, description: "For a kept node, what differs from what was installed (or from the firmware, with noRecord): name, json, or tags:<type>" },
              fromSource: { type: 'array', items: { type: 'string' }, description: 'For a kept node with a record, what differs from the firmware' },
              noRecord: { type: 'boolean', description: 'For a kept node, true when it has no record of what was installed' },
            },
          },
        },
        counts: { type: 'object', description: 'How many nodes had each outcome', properties: Object.fromEntries(OUTCOMES.map((o) => [o, count(`Nodes ${o}`)])) },
        relationships: {
          type: 'object',
          properties: {
            added: RELS('Made'), removed: RELS('Taken out: the last install made it and the firmware no longer does'), changed: RELS('Brought in line'),
            kept: RELS('Left as they are: removed or changed since they were installed, or with no record'),
            unchanged: count('Already as the firmware makes them'), others: count("Between two firmware nodes and made by neither list: the instance's own"),
          },
        },
        letterOutOfDate: { type: 'array', items: { type: 'object' }, description: 'The written nodes a letter backs, { address, tapestryKey }: each keeps its old letter until export nostr sends a new one' },
        cacheOutOfDate: count('How many written nodes\' caches could not be rebuilt after the commit'),
        rulesCheck: { type: 'object', description: 'rules check over the firmware\'s own nodes, the findings on them: { findings, rules, judged, first, more, leftOut }. rules is the rules it ran, in a list the install keeps; first is the first 20 findings, by rule, then subject, then id; leftOut is each rule with a scan that it didn\'t run, [{ rule, number, why }] (ADR graph-operations-first-slice/0053 Decision 7)' },
        change: CHANGE_ENTRY,
        note: { type: 'string', description: 'What was done, in words' },
      },
    },
  },
  refusals: [NOT_V1, UNKNOWN_VERSION, FIRMWARE_UNREADABLE, require('./_seed').NOT_FIRMWARE, NO_ASSISTANT, require('./_seed').ADDRESS_HELD, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    if (require('../../../lib/installedFirmware').isV2()) throw refusal(NOT_V1.code, 'This instance runs firmware v2, and this installs firmware v1, which would put a second firmware in the graph. Use lifecycle install-setup. Nothing changed.');
    const K = require('../graph/_concepts');
    const ta = K.assistant();
    if (!ta) throw refusal(NO_ASSISTANT.code, "This instance has no assistant key, whose pubkey every firmware node's address carries, so the firmware can't be installed. Nothing changed.");
    const firmware = require('../../../api/normalize/firmware');
    const { buildTarget } = require('../../../firmware/target');
    const dir = firmware.firmwareDir();
    const target = buildTarget({ dir, ta });
    if (target.problems.length) {
      throw refusal(FIRMWARE_UNREADABLE.code, `The firmware the instance carries (${dir}) can't be installed: ${target.problems.join('; ')}. Nothing changed.`);
    }
    if (inputs.version !== undefined && !versionsCarried(dir, target.version).has(inputs.version)) {
      throw refusal(UNKNOWN_VERSION.code, `This instance carries firmware ${target.version}, not ${inputs.version}. Leave version out, or name ${target.version}. Nothing changed.`, { input: 'version' });
    }

    const S = require('./_seed');
    const store = require('./_store');
    const graph = require('../../graph');
    // The lock's op, 'seed-firmware', is also how the deploy-safety answer (src/api/deploy-safety) sees this run, from
    // any process, and holds merges until the finally below lets the lock go (story deploy-safety-gate #4, ADR 0004).
    // Rename it there too, or the gate goes blind to a running install.
    const held = context && typeof context.heldLock === 'string' && context.heldLock ? context.heldLock : null;
    const lock = held ? heldBy(held, store) : await C.begin('seed-firmware');
    try {
      const at = new Date().toISOString();
      const caller = context && context.caller;
      let txResult;
      try {
        txResult = await graph.writeTransaction(async (tx) => {
          // The lock every concept write takes first, when the firmware's concept-header is there (Decision 10).
          await tx.run('MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock', { uuid: `39998:${ta}:concept-header` });
          const state = await S.readState((cypher, params) => tx.read(cypher, params), target);
          const planned = S.plan(target, state, { take: inputs.take, takeRelationships: inputs.takeRelationships, takeAll: inputs.takeAll === true });
          return { p: planned, wrote: planned.writes ? await S.apply(tx, target, state, planned, { caller, at }) : null };
        });
      } catch (err) {
        if (typeof graph.isCommitOutcomeUnknown === 'function' && graph.isCommitOutcomeUnknown(err)) {
          // The list may be saved, so the reader drops the one it holds: the next call reads it again from the graph.
          try { require('../../../lib/installedFirmware').invalidate(); } catch { /* the unknown outcome is the answer */ }
        }
        throw err;
      }
      const { p, wrote } = txResult;
      // The reader loads again right after the commit: from here on every call reads the list just written, also when a
      // step below throws, and the rules run in the order of the rulebook just written (ADR 0111 Decision 2).
      await reloadReader(graph);
      const cacheOutOfDate = wrote ? await S.refreshCache(wrote.written) : 0;
      const rulesCheck = await S.rulesCheck(target);
      const entries = [...p.nodes, ...p.notInSource];
      const counts = Object.fromEntries(OUTCOMES.map((o) => [o, entries.filter((e) => e.outcome === o).length]));
      const rels = S.relationshipsAnswer(p.relationships);
      const letterOutOfDate = wrote ? wrote.letterOutOfDate : [];
      return {
        version: target.version,
        source: target.source,
        nodes: entries.filter((e) => e.outcome !== 'unchanged').map((e) => ({
          outcome: e.outcome, tapestryKey: e.tapestryKey || null, address: e.address, role: e.role || null, file: e.file || null,
          ...(e.parts ? { parts: e.parts } : {}), ...(e.fromSource ? { fromSource: e.fromSource } : {}), ...(e.noRecord ? { noRecord: true } : {}),
          ...(e.heldBy ? { heldBy: e.heldBy } : {}),
        })),
        counts,
        relationships: rels,
        letterOutOfDate,
        cacheOutOfDate,
        rulesCheck,
        change: wrote ? wrote.change : null,
        note: noteOf({ version: target.version, counts, rels, wrote: !!wrote, letterOutOfDate, cacheOutOfDate }),
      };
    } finally {
      if (!held) store.releaseLock(lock.runId);
    }
  },
};

/** The lock a migration's run holds, when heldLock names it; else busy, as a lock another run holds is. */
function heldBy(runId, store) {
  const lock = store.inspectLock();
  if (!lock || lock.stale || lock.runId !== runId) throw refusal(C.BUSY.code, store.busyMessage(lock));
  return lock;
}

/**
 * Load the installed-firmware reader again through the graph's read, once the transaction has committed (ADR 0110
 * Decision 9). A load that fails leaves the snapshot it had and is logged; the install stands.
 */
async function reloadReader(graph) {
  const R = require('../../../lib/installedFirmware');
  try {
    R.invalidate();
    await R.ensure((cypher, params) => graph.read(cypher, params));
  } catch (err) {
    console.warn(`[installed firmware] seed-firmware: loading the reader after the install failed (${(err && err.message) || err})`);
  }
}
