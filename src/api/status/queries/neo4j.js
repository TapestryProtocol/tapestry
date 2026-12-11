/**
 * Neo4j Status Query Handler
 * Returns detailed status information about the Neo4j database
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010).
 */

const { exec } = require('child_process');
const { getNeo4jConnection } = require('../../../utils/config');
const { answerFailure } = require('../../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../../lib/neo4j-driver');

// What a failed query answers: one fixed sentence (story security-auth-exposure #13).
const QUERY_FAILED = 'Could not run a status query against Neo4j.';
const NO_PASSWORD = 'Neo4j password not configured. Please update /etc/brainstorm.conf with NEO4J_PASSWORD.';

// Each read's text, a constant (ADR 0010 Decision 4). SHOW only reads, so it runs in a read session like the counts.
const USERS = 'MATCH (u:NostrUser) RETURN count(u) AS count';
const FOLLOWS = 'MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count';
const MUTES = 'MATCH ()-[r:MUTES]->() RETURN count(r) AS count';
const REPORTS = 'MATCH ()-[r:REPORTS]->() RETURN count(r) AS count';
const CONSTRAINT_NAMES = 'SHOW CONSTRAINTS YIELD name RETURN name ORDER BY name';
const INDEX_NAMES = 'SHOW INDEXES YIELD name RETURN name ORDER BY name';
const READ_TIMEOUT = { timeout: 15000 };

/** The count in the first row, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows) {
    const n = rows.length > 0 ? rows[0].count : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** Each row's name that is a string, in the order the rows come. */
function namesOf(rows) {
    return rows.map((row) => row.name).filter((name) => typeof name === 'string');
}

/**
 * Handler for getting Neo4j status information
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function handleNeo4jStatus(req, res) {
    console.log('Getting Neo4j status information...');

    const neo4jStatus = {
        running: false,
        userCount: 0,
        relationships: {
            follow: 0,
            mute: 0,
            report: 0
        },
        constraints: [],
        indexes: [],
        error: null
    };

    // Check if Neo4j service is running (supervisord in Docker, systemd on bare metal)
    exec('supervisorctl status neo4j 2>/dev/null || systemctl is-active neo4j 2>/dev/null', (serviceError, serviceStdout) => {
        const out = serviceStdout.trim();
        neo4jStatus.running = out.includes('RUNNING') || out === 'active';

        // If not running, return early
        if (!neo4jStatus.running) {
            return res.json({
                success: true,
                status: neo4jStatus
            });
        }

        // Get Neo4j credentials from the configuration system
        const { password } = getNeo4jConnection();
        if (!password) {
            neo4jStatus.error = NO_PASSWORD;
            return res.json({
                success: false,
                status: neo4jStatus,
                error: neo4jStatus.error
            });
        }

        // The reads, one after another as before; the first that fails answers at once, in the shape of the full answer,
        // and no later read runs.
        readStatus(neo4jStatus).then(() => {
            res.json({
                success: true,
                status: neo4jStatus,
                error: neo4jStatus.error
            });
        }, (error) => {
            neo4jStatus.error = QUERY_FAILED;
            answerFailure(res, error, {
                label: 'neo4j status',
                status: 200,
                body: { success: false, status: neo4jStatus, error: neo4jStatus.error }
            });
        });
    });
}

/** Read the counts, then the constraint and index names, into status. */
async function readStatus(status) {
    const read = (query) => driver().runCypher(query, {}, READ_TIMEOUT);
    const counted = async (query, set) => {
        const n = countOf(await read(query));
        if (n !== null) set(n);
    };
    await counted(USERS, (n) => { status.userCount = n; });
    await counted(FOLLOWS, (n) => { status.relationships.follow = n; });
    await counted(MUTES, (n) => { status.relationships.mute = n; });
    await counted(REPORTS, (n) => { status.relationships.report = n; });
    status.constraints = namesOf(await read(CONSTRAINT_NAMES));
    status.indexes = namesOf(await read(INDEX_NAMES));
}

module.exports = {
    handleNeo4jStatus
};
