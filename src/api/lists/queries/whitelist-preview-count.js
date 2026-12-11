/**
 * Whitelist Preview Count Query Handler
 * Returns the count of users that would be included in the whitelist based on specified criteria
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010). The influence
 * and hops thresholds are the query parameters $influence and $hops, never part of a query's text.
 */

const { exec } = require('child_process');
const { getNeo4jConnection } = require('../../../utils/config');
const { answerFailure } = require('../../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../../lib/neo4j-driver');

// One text for each combination the route builds. AND binds tighter than OR in Cypher, so the OR form with the
// blacklist clause counts a blacklisted user above the influence threshold. It counts what the route counted before
// (story security-auth-exposure #23, Follow-ups).
const PREVIEW_AND = 'MATCH (n:NostrUser) WHERE n.influence >= $influence AND n.hops <= $hops RETURN count(n) AS userCount';
const PREVIEW_AND_UNBLACKLISTED = 'MATCH (n:NostrUser) WHERE n.influence >= $influence AND n.hops <= $hops AND (n.blacklisted IS NULL OR n.blacklisted = 0) RETURN count(n) AS userCount';
const PREVIEW_OR = 'MATCH (n:NostrUser) WHERE n.influence >= $influence OR n.hops <= $hops RETURN count(n) AS userCount';
const PREVIEW_OR_UNBLACKLISTED = 'MATCH (n:NostrUser) WHERE n.influence >= $influence OR n.hops <= $hops AND (n.blacklisted IS NULL OR n.blacklisted = 0) RETURN count(n) AS userCount';
const READ_TIMEOUT = { timeout: 15000 };

const BAD_THRESHOLD = 'The influence must be a number and the hops a whole number.';
const COUNT_FAILED = 'Could not count users for the whitelist preview.';
const NO_COUNT = 'Failed to parse user count from Neo4j response';

/** The count in the first row under alias, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows, alias) {
    const n = rows.length > 0 ? rows[0][alias] : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/**
 * Handler for getting preview count of users that would be in the whitelist
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function handleGetWhitelistPreviewCount(req, res) {
    // Get all parameters from request
    const influenceThreshold = parseFloat(req.query.influence || 0.5);
    const hopsThreshold = parseInt(req.query.hops || 1, 10);
    const combinationLogic = req.query.logic || 'OR'; // 'AND' or 'OR'
    const incorporateBlacklist = req.query.blacklist === 'true';
    if (!Number.isFinite(influenceThreshold) || !Number.isSafeInteger(hopsThreshold)) {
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
        
        // The query for the combination logic ('AND', or anything else for OR) and the blacklist condition
        let query;
        if (combinationLogic === 'AND') {
            query = incorporateBlacklist ? PREVIEW_AND_UNBLACKLISTED : PREVIEW_AND;
        } else { // OR logic
            query = incorporateBlacklist ? PREVIEW_OR_UNBLACKLISTED : PREVIEW_OR;
        }
        
        Promise.resolve().then(() => {
            const d = driver();
            // The influence as a JavaScript number, a float on the wire; the hops as a Neo4j integer (ADR 0010 Decision 5).
            return d.runCypher(query, { influence: influenceThreshold, hops: d.wholeNumber(hopsThreshold) }, READ_TIMEOUT);
        }).then((rows) => {
            const userCount = countOf(rows, 'userCount');
            if (userCount === null) return res.json({ success: false, error: NO_COUNT });
            return res.json({ success: true, count: userCount });
        }, (error) => {
            answerFailure(res, error, { label: 'count whitelist preview', status: 200, body: { success: false, error: COUNT_FAILED } });
        });
    });
}

module.exports = {
    handleGetWhitelistPreviewCount
};
