/**
 * Blacklist Count Query Handler
 * Returns the count of blacklisted users in the Neo4j database
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010).
 */

const { exec } = require('child_process');
const { getNeo4jConnection } = require('../../../utils/config');
const { answerFailure } = require('../../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../../lib/neo4j-driver');

const BLACKLIST_COUNT = 'MATCH (n:NostrUser) WHERE n.blacklisted = 1 RETURN count(n) AS userCount';
const READ_TIMEOUT = { timeout: 15000 };

const COUNT_FAILED = 'Could not count blacklisted users.';
const NO_COUNT = 'Failed to parse user count from Neo4j response';

/** The count in the first row under alias, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows, alias) {
    const n = rows.length > 0 ? rows[0][alias] : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/**
 * Handler for getting count of blacklisted users
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function handleGetBlacklistCount(req, res) {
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
        
        Promise.resolve().then(() => driver().runCypher(BLACKLIST_COUNT, {}, READ_TIMEOUT)).then((rows) => {
            const userCount = countOf(rows, 'userCount');
            if (userCount === null) return res.json({ success: false, error: NO_COUNT });
            return res.json({ success: true, count: userCount });
        }, (error) => {
            answerFailure(res, error, { label: 'count blacklist', status: 200, body: { success: false, error: COUNT_FAILED } });
        });
    });
}

module.exports = {
    handleGetBlacklistCount
};
