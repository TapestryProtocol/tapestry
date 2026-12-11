/**
 * Influence Count Query Handler
 * Returns the count of users with influence scores above the specified threshold
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010). The threshold
 * is the query parameter $threshold, never part of the query's text.
 */

const { exec } = require('child_process');
const { getNeo4jConnection } = require('../../../../utils/config');
const { answerFailure } = require('../../../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../../../lib/neo4j-driver');

const INFLUENCE_COUNT = 'MATCH (n:NostrUser) WHERE n.influence >= $threshold RETURN count(n) AS userCount';
const READ_TIMEOUT = { timeout: 15000 };

const BAD_THRESHOLD = 'The influence threshold must be a number.';
const COUNT_FAILED = 'Could not count users above the influence threshold.';
const NO_COUNT = 'Failed to parse user count from Neo4j response';

/** The count in the first row under alias, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows, alias) {
    const n = rows.length > 0 ? rows[0][alias] : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/**
 * Handler for getting count of users above influence threshold
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function handleGetInfluenceCount(req, res) {
    // A JavaScript number, which the driver sends as a float (ADR 0010 Decision 5).
    const threshold = parseFloat(req.query.threshold || 0.5);
    if (!Number.isFinite(threshold)) {
        return res.status(400).json({ success: false, error: BAD_THRESHOLD });
    }

    // Check if Neo4j is running
    exec('systemctl is-active neo4j', (serviceError, serviceStdout) => {
        const isRunning = serviceStdout.trim() === 'active';

        if (!isRunning) {
            return res.json({
                success: false,
                error: 'Neo4j service is not running'
            });
        }

        // Get Neo4j credentials from the configuration system
        const neo4jConnection = getNeo4jConnection();
        const neo4jPassword = neo4jConnection.password;

        if (!neo4jPassword) {
            return res.json({
                success: false,
                error: 'Neo4j password not configured. Please update /etc/brainstorm.conf with NEO4J_PASSWORD.'
            });
        }

        Promise.resolve().then(() => {
            return driver().runCypher(INFLUENCE_COUNT, { threshold }, READ_TIMEOUT);
        }).then((rows) => {
            const userCount = countOf(rows, 'userCount');
            if (userCount === null) return res.json({ success: false, error: NO_COUNT });
            return res.json({ success: true, count: userCount });
        }, (error) => {
            answerFailure(res, error, { label: 'count influence', status: 200, body: { success: false, error: COUNT_FAILED } });
        });
    });
}

module.exports = {
    handleGetInfluenceCount
};
