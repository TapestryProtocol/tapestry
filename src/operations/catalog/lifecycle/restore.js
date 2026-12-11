'use strict';
/**
 * lifecycle restore — put a backup in place: the graph, the assistant's key and the admin list, after a safety backup
 * of the instance as it is (catalog §8; story graph-operations-foundation #2, ADR graph-operations-foundation/0002
 * Decisions 1, 5–8).
 */

const C = require('./_common');

module.exports = {
  group: 'lifecycle',
  name: 'restore',
  kind: 'write',
  // The owner and a local caller only: what it writes passes no check of the owner's protected concepts, so an admin
  // may not run it (story graph-operations-first-slice #124, ADR graph-operations-first-slice/0124 Decision 1).
  access: 'owner-only',
  summary: "Restore a backup: the graph, the Tapestry LMDB, the assistant's key and the admins, after a safety backup of what is there",
  description: [
    'Checks the backup first — its files, its dump, its key and its version — and changes nothing if it refuses. Then, in one offline window, it dumps the graph as it is into a **safety backup**, loads the backup, and checks the loaded store is the one that was dumped, then puts the backup\'s Tapestry LMDB in place of the live one, every entry or none; if the load or the LMDB fails, it rolls back from the safety backup. A backup taken before backups carried the LMDB leaves it as it is, and the report says so. It then puts the backup\'s assistant key in place (under this instance\'s own master key) and its admins.',
    'The report compares what came back with what the backup recorded: the store\'s transaction, and the numbers of nodes, relationships and tapestryKeys and their exact set. When the assistant changes, the control panel restarts once it has answered, so within a minute the instance answers as the restored one. The owner stays as the instance\'s launch settings name it; the report says when the backup\'s differs.',
  ].join('\n\n'),
  inputs: { backup: C.idInput('The id of the backup to restore, one this instance holds') },
  result: {
    description: 'The report: { restored, safetyBackup, graph: { transaction, counts }, assistant, ownerAssistant, owner, admins, store, offlineMs, restarting, warnings }',
    schema: {
      type: 'object',
      properties: {
        restored: { type: 'string', pattern: C.ID_PATTERN, description: 'The backup restored' },
        safetyBackup: { type: 'string', pattern: C.ID_PATTERN, description: 'The safety backup of the graph as it was, taken first' },
        graph: {
          type: 'object',
          description: 'What proves the restore',
          properties: {
            transaction: {
              type: 'object',
              description: 'The store\'s last transaction, as the backup recorded it and as it was loaded',
              properties: { recorded: { type: 'string' }, loaded: { type: 'string', nullable: true }, same: { type: 'boolean' } },
            },
            counts: {
              type: 'object',
              description: 'The counts the backup recorded and those that came back; match is null when the recorded ones were not exact',
              properties: { recorded: { type: 'object' }, restored: { type: 'object' }, exact: { type: 'boolean' }, match: { type: 'boolean', nullable: true } },
            },
          },
        },
        assistant: {
          type: 'object',
          description: "The instance's assistant before and after",
          properties: { before: { type: 'string', nullable: true }, after: { type: 'string' }, changed: { type: 'boolean' } },
        },
        ownerAssistant: {
          type: 'object',
          description: "The owner's own Tapestry Assistant before and after, and whether the backup's was restored: only one taken under this instance's owner is (ADR owner-assistant/0002)",
          properties: { before: { type: 'string', nullable: true }, after: { type: 'string', nullable: true }, changed: { type: 'boolean' }, restored: { type: 'boolean' } },
        },
        owner: {
          type: 'object',
          description: "The backup's owner and this instance's, which stays",
          properties: { backup: { type: 'string' }, instance: { type: 'string' }, same: { type: 'boolean' } },
        },
        admins: {
          type: 'object',
          description: 'The admins before and after',
          properties: { before: { type: 'array', items: { type: 'string' } }, after: { type: 'array', items: { type: 'string' } } },
        },
        store: {
          type: 'object',
          description: 'The Tapestry LMDB: restored, with its entries, or left as it was (entries null) when the backup holds none',
          properties: { restored: { type: 'boolean' }, entries: { type: 'integer', minimum: 0, nullable: true } },
        },
        offlineMs: { type: 'integer', minimum: 0, description: 'How long the graph was offline' },
        restarting: { type: 'array', items: { type: 'string' }, description: 'What restarts to take the restored assistant: the control panel, once the answer is out' },
        warnings: C.WARNINGS,
      },
    },
  },
  refusals: [
    C.UNKNOWN,
    { code: 'damaged-backup', status: 422, when: "The backup is damaged or incomplete: a file missing or changed, a dump the graph database can't load, or a key that isn't its assistant" },
    { code: 'newer-database', status: 409, when: 'The backup was taken with another major version of the graph database, or a newer one' },
    { code: 'not-enough-space', status: 409, when: "There isn't room for the backup's database" },
    C.BUSY,
    C.GRAPH_UNAVAILABLE,
  ],

  async run(inputs, context) {
    const system = require('./_system');
    const store = require('./_store');
    const lock = await C.begin('restore', { backup: inputs.backup });
    let started = false;
    try {
      await C.verifyForRestore(inputs.backup, system);
      started = true;
      if (context && context.via === 'cli') {
        console.log('This restore runs as a job of its own. If this command is interrupted, the job still finishes, and `tapestry lifecycle status` shows how it went.');
      }
      const jobs = require('./_jobs');
      // Once the answer is out — or at once, if the caller has gone — the run is marked answered, and the job itself
      // restarts the control panel when the assistant changed (ADR 0002 Amendment 1). The job doesn't depend on this:
      // it also restarts once this caller's process is gone.
      context.afterAnswer(() => jobs.markAnswered(lock.runId));
      return C.finish(await jobs.runDetached({ op: 'restore', runId: lock.runId, backup: inputs.backup }));
    } finally {
      if (!started) store.releaseLock(lock.runId);
    }
  },
};
