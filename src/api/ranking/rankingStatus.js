/**
 * Brainstorm ranking status API endpoint
 * Provides information about GrapeRank and PageRank status
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010).
 */

const fs = require('fs');
const { logFailure } = require('../../lib/answer-failure');

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../lib/neo4j-driver');

const VERIFIED_USERS = 'MATCH (n:NostrUser) WHERE n.influence >= 0.05 RETURN count(n) AS verifiedCount';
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
 * Get GrapeRank and PageRank status
 */
function getRankingStatus(req, res) {
    console.log('Getting ranking algorithms status...');
    
    // Result object
    const result = {
        success: true,
        timestamp: Math.floor(Date.now() / 1000),
        grapeRank: {
            verifiedUsers: 0,
            lastUpdated: null
        },
        pageRank: {
            lastUpdated: null
        }
    };
    
    // Log directory
    const brainstormLogDir = process.env.BRAINSTORM_LOG_DIR || '/var/log/brainstorm';
    
    // Array to collect promises for parallel execution
    const promises = [];
    
    // 1. Count verified users (GrapeRank influence > 0.05)
    const neo4jConnection = getNeo4jConnection();
    const neo4jUser = neo4jConnection.user;
    const neo4jPassword = neo4jConnection.password;
    
    if (neo4jUser && neo4jPassword) {
        promises.push(
            Promise.resolve().then(() => driver().runCypher(VERIFIED_USERS, {}, READ_TIMEOUT)).then((rows) => {
                const count = countOf(rows, 'verifiedCount');
                if (count !== null) result.grapeRank.verifiedUsers = count;
            }, (error) => {
                // A failed read leaves the count at 0 and is logged as one fixed line
                logFailure('count verified users', error);
            })
        );
    }
    
    // 2. Check GrapeRank last updated
    promises.push(
        new Promise((resolve) => {
            const grapeRankLogPath = `${brainstormLogDir}/calculatePersonalizedGrapeRank.log`;
            fs.access(grapeRankLogPath, fs.constants.F_OK, (err) => {
                if (err) {
                    console.error('GrapeRank log file not found:', err);
                    resolve();
                    return;
                }
                
                fs.stat(grapeRankLogPath, (statErr, stats) => {
                    if (statErr) {
                        console.error('Error getting GrapeRank log file stats:', statErr);
                        resolve();
                        return;
                    }
                    
                    result.grapeRank.lastUpdated = Math.floor(stats.mtime.getTime() / 1000);
                    resolve();
                });
            });
        })
    );
    
    // 3. Check PageRank last updated
    promises.push(
        new Promise((resolve) => {
            const pageRankLogPath = `${brainstormLogDir}/calculatePersonalizedPageRank.log`;
            fs.access(pageRankLogPath, fs.constants.F_OK, (err) => {
                if (err) {
                    console.error('PageRank log file not found:', err);
                    resolve();
                    return;
                }
                
                fs.stat(pageRankLogPath, (statErr, stats) => {
                    if (statErr) {
                        console.error('Error getting PageRank log file stats:', statErr);
                        resolve();
                        return;
                    }
                    
                    result.pageRank.lastUpdated = Math.floor(stats.mtime.getTime() / 1000);
                    resolve();
                });
            });
        })
    );
    
    // Execute all promises and return result
    Promise.all(promises)
        .then(() => {
            console.log('Ranking status data collected successfully');
            res.json(result);
        })
        .catch(error => {
            console.error('Error collecting ranking status data:', error);
            result.success = false;
            result.error = error.message;
            res.json(result);
        });
}

module.exports = {
    getRankingStatus
};
