/**
 * Event-less node primitive — POST /api/normalize/add-subset is closed.
 *
 * Replaced by `graph create-set`, which creates an event-less set in Neo4j
 * (only a Neo4j backup preserves an event-less set, BIBLE §30) through the
 * operations write path with schema and firmware safety checks.
 *
 * The route stays registered to answer 410 and name the replacement operation.
 * Owner gate (isOwner OR req.localTrusted) stays in place before returning 410.
 */

const { isOwner } = require('../../middleware/auth');

const ADD_SUBSET_CLOSED =
  'POST /api/normalize/add-subset is closed. Use graph create-set instead.';

function handleAddSubset(req, res) {
  if (!isOwner(req) && !req.localTrusted) {
    return res.status(403).json({ success: false, error: 'Creating sets requires owner authentication' });
  }
  return res.status(410).json({ success: false, error: ADD_SUBSET_CLOSED });
}

module.exports = { handleAddSubset, ADD_SUBSET_CLOSED };
