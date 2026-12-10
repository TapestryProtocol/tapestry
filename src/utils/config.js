/**
 * Brainstorm configuration utilities
 * Provides functions for reading configuration values
 */

const fs = require('fs');
const { execFileSync } = require('child_process');
const { config } = require('../../lib/config');
const { confPath } = require('../lib/instance-paths');

/**
 * Get configuration values from /etc/brainstorm.conf (or the file BRAINSTORM_CONF_PATH names, the same shape as
 * TAPESTRY_SETTINGS_PATH; ADR security-auth-exposure/0005 Decision 5). A key written with an empty quoted value,
 * KEY="" or KEY='', answers defaultValue, as an absent key does (ADR graph-operations-first-slice/0068 Decision 8).
 * @param {string} varName - Name of the configuration variable
 * @param {*} defaultValue - Default value to return if variable is not found
 * @returns {string} Value of the configuration variable or default value
 */
function getConfigFromFile(varName, defaultValue = null) {
    try {
        const confFile = confPath();
        if (fs.existsSync(confFile)) {
            // Read the file content directly
            const fileContent = fs.readFileSync(confFile, 'utf8');
            console.log(`Reading config for ${varName} from ${confFile}`);
            
            // Look for the variable in the file content
            // First try to match with quotes (either single or double)
            let regex = new RegExp(`${varName}=[\"\'](.*?)[\"\']`, 'gm');
            let match = regex.exec(fileContent);
            
            // Log the key's name and how it was resolved, never its value: these include
            // NEO4J_PASSWORD, SESSION_SECRET and relay keys (ngit issue c549202b).
            if (match) {
                if (match[1]) {
                    console.log(`Found ${varName} (quoted)`);
                    return match[1];
                }
                // KEY="" or KEY='': unset, as bash reads it under ${KEY:-default}. Not the unquoted match below, which
                // would answer the two quote characters (ADR graph-operations-first-slice/0068 Decision 8).
                console.log(`Found ${varName} (quoted, empty): using the default`);
                return defaultValue;
            }
            
            // If not found with quotes, try without quotes
            regex = new RegExp(`${varName}=([^\\s]+)`, 'gm');
            match = regex.exec(fileContent);
            
            if (match && match[1]) {
                console.log(`Found ${varName} (unquoted)`);
                return match[1];
            }
            
            // If not found with regex, try the source command as fallback
            try {
                console.log(`Trying source command for ${varName}`);
                // `source` is a bash builtin, so bash runs it (/bin/sh is dash on Debian/Ubuntu,
                // which has no `source`). The conf's path goes to bash as an argument, $1, and is
                // quoted there, so a path holding a space or a shell character reads as one file.
                const result = execFileSync('/bin/bash', ['-c', `source "$1" && echo $${varName}`, 'bash', confFile], {
                    // Keep bash's stderr out of the log: on a line it can't parse, bash prints
                    // that line, value and all (security-auth-exposure #10).
                    stdio: ['ignore', 'pipe', 'ignore']
                }).toString().trim();
                console.log(`Source command for ${varName}: ${result ? 'found' : 'not found'}`);
                if (result) {
                    return result;
                }
            } catch (sourceError) {
                // Not .message: it carries bash's stderr.
                console.error(`Source command for ${varName} failed (status ${sourceError.status})`);
            }
        } else {
            console.log(`Config file ${confFile} not found`);
        }
    } catch (error) {
        console.error(`Error reading config for ${varName}:`, error);
    }
    
    console.log(`Using default value for ${varName}`);
    return defaultValue;
}

// Function to get Neo4j connection details
function getNeo4jConnection() {
    // Try to get from config module first
    if (config && config.neo4j) {
      return config.neo4j;
    }
    
    // Fall back to direct file access
    return {
      uri: getConfigFromFile('NEO4J_URI', 'bolt://localhost:7687'),
      user: getConfigFromFile('NEO4J_USER', 'neo4j'),
      password: getConfigFromFile('NEO4J_PASSWORD')
    };
}

/**
 * Get the owner's public key from brainstorm.conf
 * @returns {string|null} Owner's public key or null if not found
 */
function getOwnerPubkey() {
    return getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', null);
}

/**
 * Get admin public keys.
 * Reads from settings.json first (runtime-editable, persistent across restarts),
 * falls back to BRAINSTORM_ADMIN_PUBKEYS in brainstorm.conf (Docker env, static).
 * @returns {string[]} Array of admin pubkeys (hex), empty if none configured
 */
function getAdminPubkeys() {
    // Check settings.json first (runtime-editable via admin management page)
    try {
        const { getSettings } = require('../config/settings');
        const settings = getSettings();
        if (settings.adminPubkeys && Array.isArray(settings.adminPubkeys) && settings.adminPubkeys.length > 0) {
            return settings.adminPubkeys;
        }
    } catch { /* settings module not available, fall through */ }
    // Fall back to brainstorm.conf (Docker env, static)
    const raw = getConfigFromFile('BRAINSTORM_ADMIN_PUBKEYS', '');
    if (!raw) return [];
    return raw.split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * Check if a pubkey is an admin pubkey
 * @param {string} pubkey - Hex pubkey to check
 * @returns {boolean}
 */
function isAdminPubkey(pubkey) {
    if (!pubkey) return false;
    return getAdminPubkeys().includes(pubkey);
}

module.exports = {
    getConfigFromFile,
    getNeo4jConnection,
    getOwnerPubkey,
    getAdminPubkeys,
    isAdminPubkey
};
