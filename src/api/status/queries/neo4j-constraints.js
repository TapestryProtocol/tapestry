/**
 * Neo4j Constraints Status Query Handler
 *
 * Reports whether all Brainstorm-required constraints and (online) indexes
 * exist in the running Neo4j instance. The Firmware settings page uses this
 * to gate the Install Firmware button — see ui/src/pages/settings/FirmwareExplorer.jsx.
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010).
 */

const { getNeo4jConnection } = require('../../../utils/config');
const { answerFailure } = require('../../../lib/answer-failure');
const { EXPECTED_CONSTRAINTS, EXPECTED_INDEXES } = require('./expectedNeo4jSchema');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../../lib/neo4j-driver');

// What a failed query answers: one fixed sentence (story security-auth-exposure #13), for every error (story 24).
const QUERY_FAILED = 'Could not read constraints and indexes from Neo4j.';
const NO_PASSWORD = 'Neo4j password not configured (NEO4J_PASSWORD)';

// Each read's text, a constant (ADR 0010 Decision 4). SHOW only reads, so it runs in a read session.
const CONSTRAINT_NAMES = 'SHOW CONSTRAINTS YIELD name';
const ONLINE_INDEX_NAMES = "SHOW INDEXES YIELD name, state WHERE state = 'ONLINE' RETURN name";
const READ_TIMEOUT = { timeout: 15000 };

/** The names a read's rows hold, as a Set; a name that is not a string is left out. */
async function readNames(query) {
    const rows = await driver().runCypher(query, {}, READ_TIMEOUT);
    return new Set(rows.map((row) => row.name).filter((name) => typeof name === 'string'));
}

async function handleGetNeo4jConstraintsStatus(req, res) {
    console.log('Getting Neo4j constraints setup status...');

    const notSetUp = (error) => ({
        success: false,
        error,
        constraintsTimestamp: 0,
        status: 'not set up',
        setupTime: null,
    });

    try {
        const { password } = getNeo4jConnection();
        if (!password) {
            return res.json(notSetUp(NO_PASSWORD));
        }

        const [constraintNames, indexNames] = await Promise.all([
            readNames(CONSTRAINT_NAMES),
            readNames(ONLINE_INDEX_NAMES),
        ]);

        const missingConstraints = EXPECTED_CONSTRAINTS.filter(n => !constraintNames.has(n));
        const missingIndexes = EXPECTED_INDEXES.filter(n => !indexNames.has(n));
        const ready = missingConstraints.length === 0 && missingIndexes.length === 0;
        const timestamp = ready ? Math.floor(Date.now() / 1000) : 0;

        return res.json({
            success: true,
            constraintsTimestamp: timestamp,
            status: ready ? 'set up' : 'not set up',
            setupTime: ready ? new Date(timestamp * 1000).toISOString() : null,
            missingConstraints,
            missingIndexes,
        });
    } catch (error) {
        return answerFailure(res, error, { label: 'read schema names', status: 200, body: notSetUp(QUERY_FAILED) });
    }
}

module.exports = {
    handleGetNeo4jConstraintsStatus,
};
