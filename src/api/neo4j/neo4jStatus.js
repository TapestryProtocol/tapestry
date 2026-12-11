/**
 * Brainstorm Neo4j status API endpoint
 * Provides information about Neo4j service status, constraints, indexes, and node counts
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010).
 */

const { exec } = require('child_process');
const { logFailure } = require('../../lib/answer-failure');
const { EXPECTED_INDEXES } = require('../status/queries/expectedNeo4jSchema');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../lib/neo4j-driver');

// Each read's text, a constant (ADR 0010 Decision 4). SHOW only reads, so it runs in a read session like the counts.
const CONSTRAINTS = 'SHOW CONSTRAINTS YIELD name, type, labelsOrTypes, properties RETURN name, type, labelsOrTypes, properties';
const INDEXES = 'SHOW INDEXES YIELD name, state RETURN name, state';
const USERS = 'MATCH (n:NostrUser) RETURN count(n) AS userCount';
const RELATIONSHIPS = 'MATCH ()-[r]->() RETURN count(r) AS relationshipCount';
// A relationship type can't be a parameter, so each has its text, and its fixed log label (ADR 0008 Decision 3).
const RELATIONSHIP_TYPES = {
    FOLLOWS: 'MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count',
    REPORTS: 'MATCH ()-[r:REPORTS]->() RETURN count(r) AS count',
    MUTES: 'MATCH ()-[r:MUTES]->() RETURN count(r) AS count',
};
const COUNT_LABELS = {
    FOLLOWS: 'counting follows relationships',
    REPORTS: 'counting reports relationships',
    MUTES: 'counting mutes relationships',
};
const RECENT = 'MATCH ()-[r]->() WHERE r.timestamp >= $since RETURN count(r) AS recentCount';
const READ_TIMEOUT = { timeout: 15000 };

/** The count in the first row under alias, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows, alias) {
    const n = rows.length > 0 ? rows[0][alias] : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** Whether a SHOW CONSTRAINTS row is a uniqueness constraint on NostrUser's pubkey (Neo4j 5 types it UNIQUENESS or
 *  NODE_PROPERTY_UNIQUENESS). */
function isPubkeyUniqueness(row) {
    return typeof row.type === 'string' && row.type.includes('UNIQUENESS')
        && Array.isArray(row.labelsOrTypes) && row.labelsOrTypes.includes('NostrUser')
        && Array.isArray(row.properties) && row.properties.includes('pubkey');
}

// Helper function to get Neo4j connection details
function getNeo4jConnection() {
    // Import this from the main server file or config module
    const getConfigFromFile = require('../../utils/config').getConfigFromFile;
    
    return {
        user: getConfigFromFile('NEO4J_USER', 'neo4j'),
        password: getConfigFromFile('NEO4J_PASSWORD', '')
    };
}

/**
 * Get Neo4j status including service status, constraints, indexes, and node counts
 */
function getNeo4jStatus(req, res) {
    console.log('Getting Neo4j status...');
    
    // Result object
    const result = {
        success: true,
        timestamp: Math.floor(Date.now() / 1000),
        service: { status: 'checking...' },
        constraints: { status: 'checking...' },
        indexes: { status: 'checking...' },
        users: { total: 0 },
        relationships: {
            total: 0,
            recent: 0,
            follows: 0,
            reports: 0,
            mutes: 0
        }
    };
    
    // Array to collect promises for parallel execution
    const promises = [];
    
    // 1. Check Neo4j service status (supervisord in Docker, systemd on bare metal)
    promises.push(
        new Promise((resolve) => {
            exec('supervisorctl status neo4j 2>/dev/null || systemctl is-active neo4j 2>/dev/null', (error, stdout, stderr) => {
                const out = (stdout || '').trim();
                result.service.status = (out.includes('RUNNING') || out === 'active') ? 'running' : 'stopped';
                resolve();
            });
        })
    );
    
    // Get Neo4j connection details for Cypher queries
    const neo4jConnection = getNeo4jConnection();
    const neo4jUser = neo4jConnection.user;
    const neo4jPassword = neo4jConnection.password;
    
    // Check if Neo4j is not running or credentials are not available
    if (result.service.status === 'stopped' || !neo4jUser || !neo4jPassword) {
        // Execute only the service status check and return early
        Promise.all(promises)
            .then(() => {
                console.log('Neo4j service is not running, returning limited information');
                res.json(result);
            })
            .catch(error => {
                result.success = false;
                result.error = `The Neo4j status could not be read (${logFailure('checking neo4j service', error)}).`;
                res.json(result);
            });
        return;
    }
    
    // Each read: on gets its rows and onFailure its error, so no failure reaches Promise.all. params is an object, or a
    // function that builds one when the read starts.
    const read = (query, params, on, onFailure) => {
        promises.push(
            Promise.resolve()
                .then(() => driver().runCypher(query, typeof params === 'function' ? params() : params, READ_TIMEOUT))
                .then(on, onFailure)
        );
    };
    /** A count read: the count, when it is a whole number of 0 or more, set by set; a failure leaves it at 0 and goes to
     *  onFailure, which logs it under its fixed label. */
    const count = (query, params, alias, set, onFailure) => read(query, params, (rows) => {
        const n = countOf(rows, alias);
        if (n !== null) set(n);
    }, onFailure);

    // 2. Check Neo4j constraints: one uniqueness constraint on NostrUser's pubkey
    read(CONSTRAINTS, {}, (rows) => {
        result.constraints.status = rows.some(isPubkeyUniqueness) ? 'ok' : 'missing';
    }, (error) => {
        logFailure('instance constraints', error);
        result.constraints.status = 'error';
    });

    // 3. Check Neo4j indexes: every expected index online
    read(INDEXES, {}, (rows) => {
        const online = new Set(rows.filter((r) => r.state === 'ONLINE').map((r) => r.name));
        result.indexes.status = EXPECTED_INDEXES.every((name) => online.has(name)) ? 'ok' : 'missing';
    }, (error) => {
        logFailure('instance indexes', error);
        result.indexes.status = 'error';
    });

    // 4. Count NostrUser nodes
    count(USERS, {}, 'userCount', (n) => { result.users.total = n; }, (error) => {
        logFailure('counting nostruser nodes', error);
    });

    // 5. Count relationships
    count(RELATIONSHIPS, {}, 'relationshipCount', (n) => { result.relationships.total = n; }, (error) => {
        logFailure('counting relationships', error);
    });

    // 6. Count relationship types
    for (const relType of ['FOLLOWS', 'REPORTS', 'MUTES']) {
        count(RELATIONSHIP_TYPES[relType], {}, 'count', (n) => { result.relationships[relType.toLowerCase()] = n; }, (error) => {
            logFailure(COUNT_LABELS[relType], error);
        });
    }

    // 7. Count recent relationships (past hour): the hour's start a Neo4j integer, as r.timestamp is one (ADR 0010
    // Decision 5)
    const since = Math.floor(Date.now() / 1000) - 3600;
    count(RECENT, () => ({ since: driver().wholeNumber(since) }), 'recentCount', (n) => { result.relationships.recent = n; }, (error) => {
        logFailure('counting recent relationships', error);
    });
    
    // Execute all promises and return result
    Promise.all(promises)
        .then(() => {
            console.log('Neo4j status data collected successfully');
            res.json(result);
        })
        .catch(error => {
            result.success = false;
            result.error = `Could not read the Neo4j status (${logFailure('neo4j status', error)}).`;
            res.json(result);
        });
}

module.exports = {
    getNeo4jStatus
};
