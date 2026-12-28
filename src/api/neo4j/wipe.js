'use strict';
/**
 * POST /api/neo4j/wipe — Delete all nodes and relationships from Neo4j in one transaction.
 *
 * Takes no query and no options; request bodies are ignored.
 * Allowed only for the owner's session or a direct-local caller (never an admin),
 * and only while firmware safety is turned off.
 */

const { isOwnerSession } = require('../../middleware/auth');
const { answerFailure } = require('../../lib/answer-failure');
const installedFirmware = require('../../lib/installedFirmware');

const WIPE_FAILED_MESSAGE = 'Could not wipe the Neo4j graph. Nothing changed.';
const WIPE_OUTCOME_UNKNOWN_MESSAGE =
  'The wipe commit could not be confirmed, so the Neo4j graph may or may not have been wiped. Check the database counts; wiping again is safe.';

async function handleWipeNeo4j(req, res) {
  if (!isOwnerSession(req) && !req.localTrusted) {
    return res.status(403).json({ success: false, error: 'Only the owner can wipe the Neo4j graph.' });
  }

  const FS = require('../../operations/catalog/graph/_firmwareSafety');
  if (FS.firmwareLocked()) {
    const err = FS.lockRefusal(
      'firmware-node',
      'Wiping the Neo4j graph requires firmware safety to be turned off first. Nothing changed.',
    );
    return res.status(409).json({ success: false, code: err.code, error: err.message });
  }

  const graph = require('../../operations/graph');
  try {
    const deleted = await graph.writeTransaction(async (tx) => {
      const { counters } = await tx.run('MATCH (n) DETACH DELETE n');
      return Number((counters && counters.nodesDeleted) || 0);
    });
    return res.status(200).json({ success: true, deleted });
  } catch (err) {
    if (graph.isCommitOutcomeUnknown(err)) {
      answerFailure(res, err, {
        label: 'neo4j wipe outcome-unknown',
        status: 500,
        body: {
          success: false,
          code: graph.OUTCOME_UNKNOWN_CODE,
          error: WIPE_OUTCOME_UNKNOWN_MESSAGE,
        },
      });
      return undefined;
    }
    answerFailure(res, err, {
      label: 'neo4j wipe',
      status: 500,
      body: {
        success: false,
        error: WIPE_FAILED_MESSAGE,
      },
    });
    return undefined;
  } finally {
    installedFirmware.invalidate();
  }
}

module.exports = { handleWipeNeo4j, WIPE_FAILED_MESSAGE, WIPE_OUTCOME_UNKNOWN_MESSAGE };
