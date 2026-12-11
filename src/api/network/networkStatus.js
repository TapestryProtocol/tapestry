/**
 * Brainstorm network status API endpoint
 * Provides information about follows network status
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010). The hops
 * value of each count is the query parameter $hops, never part of the query's text.
 */

const fs = require('fs');
const { logFailure } = require('../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../lib/neo4j-driver');

const USERS_AT_HOPS = 'MATCH (n:NostrUser) WHERE n.hops = $hops RETURN count(n) AS count';
const DISCONNECTED_USERS = 'MATCH (n:NostrUser) WHERE n.hops = 999 OR n.hops IS NULL RETURN count(n) AS count';
const FOLLOWS_NETWORK = 'MATCH (n:NostrUser) WHERE n.hops < 100 RETURN count(n) AS count';
const READ_TIMEOUT = { timeout: 15000 };

/** The count in the first row under alias, when it is a whole number of 0 or more; otherwise null. */
function countOf(rows, alias) {
    const n = rows.length > 0 ? rows[0][alias] : undefined;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

// Get Neo4j connection details
function getNeo4jConnection() {
    // Import this from the main server file or config module
    const getConfigFromFile = require('../../utils/config').getConfigFromFile;
    
    return {
        user: getConfigFromFile('NEO4J_USER', 'neo4j'),
        password: getConfigFromFile('NEO4J_PASSWORD', '')
    };
}

/**
 * Get follows network status
 */
function getNetworkStatus(req, res) {
    console.log('Getting follows network status...');
    
    // Result object
    const result = {
        success: true,
        timestamp: Math.floor(Date.now() / 1000),
        lastCalculated: null,
        byHops: {
            0: 0,
            1: 0,
            2: 0,
            3: 0,
            4: 0,
            5: 0,
            6: 0,
            7: 0,
            8: 0,
            9: 0,
            10: 0,
            999: 0 // Disconnected
        },
        total: 0
    };
    
    // Log directory
    const brainstormLogDir = process.env.BRAINSTORM_LOG_DIR || '/var/log/brainstorm';
    
    // Array to collect promises for parallel execution
    const promises = [];
    
    // Check Follows Network last calculated
    promises.push(
        new Promise((resolve) => {
            const hopsLogPath = `${brainstormLogDir}/calculateHops.log`;
            fs.access(hopsLogPath, fs.constants.F_OK, (err) => {
                if (err) {
                    console.error('Hops log file not found:', err);
                    resolve();
                    return;
                }
                
                fs.stat(hopsLogPath, (statErr, stats) => {
                    if (statErr) {
                        console.error('Error getting Hops log file stats:', statErr);
                        resolve();
                        return;
                    }
                    
                    result.lastCalculated = Math.floor(stats.mtime.getTime() / 1000);
                    resolve();
                });
            });
        })
    );
    
    // Get Neo4j connection details for Cypher queries
    const neo4jConnection = getNeo4jConnection();
    const neo4jUser = neo4jConnection.user;
    const neo4jPassword = neo4jConnection.password;
    
    if (neo4jUser && neo4jPassword) {
        // Count users by hops
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 999].forEach(hops => {
            promises.push(
                Promise.resolve().then(() => {
                    if (hops === 999) {
                        // Disconnected users (hops = 999)
                        return driver().runCypher(DISCONNECTED_USERS, {}, READ_TIMEOUT);
                    }
                    const d = driver();
                    return d.runCypher(USERS_AT_HOPS, { hops: d.wholeNumber(hops) }, READ_TIMEOUT);
                }).then((rows) => {
                    const count = countOf(rows, 'count');
                    if (count !== null) result.byHops[hops] = count;
                }, (error) => {
                    // A failed read leaves its count at 0 and is logged as one fixed line
                    logFailure('count users by hops', error);
                })
            );
        });
        
        // Count total users in follows network (hops < 20)
        promises.push(
            Promise.resolve().then(() => driver().runCypher(FOLLOWS_NETWORK, {}, READ_TIMEOUT)).then((rows) => {
                const count = countOf(rows, 'count');
                if (count !== null) result.total = count;
            }, (error) => {
                logFailure('count follows network', error);
            })
        );
    }
    
    // Execute all promises and return result
    Promise.all(promises)
        .then(() => {
            console.log('Network status data collected successfully');
            res.json(result);
        })
        .catch(error => {
            console.error('Error collecting network status data:', error);
            result.success = false;
            result.error = error.message;
            res.json(result);
        });
}

module.exports = {
    getNetworkStatus
};
