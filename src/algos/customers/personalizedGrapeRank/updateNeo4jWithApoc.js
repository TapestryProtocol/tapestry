#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { logFailure, fixedFailure } = require('../../../lib/answer-failure');

// Neo4j is reached through the Bolt driver helper, required when called (story security-auth-exposure #25, ADR
// security-auth-exposure/0010 Decision 9). A failed write rejects with a fixed sentence, `<label> failed: <reason>`,
// which holds nothing of the driver's error (Decision 7).
const driver = () => require('../../../lib/neo4j-driver');

// Get command line arguments
const CUSTOMER_PUBKEY = process.argv[2];
const CUSTOMER_ID = process.argv[3];
const CUSTOMER_NAME = process.argv[4];

// Configuration
const TEMP_DIR = `/var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${CUSTOMER_NAME}`;
const NEO4J_IMPORT_DIR = '/var/lib/neo4j/import';
const CONFIG_FILES = {
  brainstorm: '/etc/brainstorm.conf'
};

// The score update. APOC hands the `params` of its config to both statements, which are strings the outer query's
// parameters don't reach: $file names the update file in Neo4j's import folder, $customerId is the customer's id
// (the amendment of ADR 0010 for this story). One auto-commit write, with no timeout, as it had none (Decision 6).
const APOC_UPDATE = `CALL apoc.periodic.iterate(
  "CALL apoc.load.json($file) YIELD value AS update RETURN update",
  "
  MATCH (u:NostrUserWotMetricsCard {customer_id: $customerId})
  WHERE u.observee_pubkey = update.pubkey
  SET u.influence = update.influence,
      u.average = update.average,
      u.confidence = update.confidence,
      u.input = update.input
  ",
  {batchSize: 250, parallel: false, retries: 3, errorHandler: 'IGNORE_AND_LOG', params: {file: $file, customerId: $customerId}}
) YIELD batches, total, timeTaken, committedOperations, failedOperations, failedBatches, retries, errorMessages
RETURN batches, total, timeTaken, committedOperations, failedOperations, failedBatches, retries, errorMessages`;

// Logging setup, made by main once the arguments are checked
const LOG_DIR = `/var/log/brainstorm/customers/${CUSTOMER_NAME}`;
const LOG_FILE = path.join(LOG_DIR, 'updateNeo4jWithApoc.log');
function setUpLog() {
  execSync(`mkdir -p ${LOG_DIR}`);
  execSync(`chown brainstorm:brainstorm ${LOG_DIR}`);
  execSync(`touch ${LOG_FILE}`);
  execSync(`chown brainstorm:brainstorm ${LOG_FILE}`);
}

// Get Neo4j configuration from brainstorm.conf
function getNeo4jConfig_deprecated() {
  const configContent = fs.readFileSync(CONFIG_FILES.brainstorm, 'utf8');
  const lines = configContent.split('\n');
  
  const config = {};
  lines.forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, value] = trimmed.split('=');
      if (key && value) {
        config[key.trim()] = value.trim().replace(/['"]/g, '');
      }
    }
  });
  
  return {
    uri: config.NEO4J_URI || 'bolt://localhost:7687',
    username: config.NEO4J_USER || 'neo4j',
    password: config.NEO4J_PASSWORD || 'password'
  };
}

// Get Neo4j configuration from brainstorm.conf
function getNeo4jConfig() {
  try {
    // Load Neo4j connection details from brainstorm.conf
    // stderr ignored and .status logged, not .message: on a line bash can't parse, it prints that line,
    // value and all (security-auth-exposure #11).
    const neo4jUri = execSync(`source ${CONFIG_FILES.brainstorm} && echo $NEO4J_URI`, { 
      shell: '/bin/bash',
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    
    const neo4jUsername = execSync(`source ${CONFIG_FILES.brainstorm} && echo $NEO4J_USER`, { 
      shell: '/bin/bash',
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    
    const neo4jPassword = execSync(`source ${CONFIG_FILES.brainstorm} && echo $NEO4J_PASSWORD`, { 
      shell: '/bin/bash',
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    
    if (!neo4jUri || !neo4jUsername || !neo4jPassword) {
      console.error('Missing Neo4j connection details in brainstorm.conf. Please ensure NEO4J_URI, NEO4J_USER, and NEO4J_PASSWORD are defined.');
      return null;
    }
    
    return {
      uri: neo4jUri,
      username: neo4jUsername,
      password: neo4jPassword
    };
  } catch (error) {
    console.error(`Error loading Neo4j configuration: lookup of NEO4J_URI, NEO4J_USER or NEO4J_PASSWORD failed (status ${error.status})`);
    return null;
  }
}

// The customer id as a Neo4j integer, as the cards store it (Decision 5); a TypeError for anything but 1 to 15 digits,
// so no write is sent for it.
function customerIdOf(text) {
  if (!/^[0-9]{1,15}$/.test(String(text))) throw new TypeError('the customer id is not a whole number');
  return driver().wholeNumber(Number(text));
}

// Load scorecards from JSON file
async function loadScorecards(filePath) {
  log(`Loading scorecards from ${filePath}...`);
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`Scorecards file not found: ${filePath}`);
  }
  
  const content = fs.readFileSync(filePath, 'utf8');
  const scorecards = JSON.parse(content);
  
  log(`Loaded scorecards for ${Object.keys(scorecards).length} pubkeys`);
  return scorecards;
}

// Convert scorecards to APOC-compatible JSON format
function createApocUpdateFile(scorecards, outputPath) {
  log(`Creating APOC update file at ${outputPath}...`);
  
  const updates = [];
  
  for (const [pubkey, scores] of Object.entries(scorecards)) {
    const [influence, average, confidence, input] = scores;
    updates.push({
      pubkey,
      influence,
      average,
      confidence,
      input
    });
  }
  
  fs.writeFileSync(outputPath, JSON.stringify(updates, null, 2));
  log(`Created APOC update file with ${updates.length} records`);
  
  return updates.length;
}

// Update Neo4j using APOC periodic iterate
async function updateNeo4jWithApoc(apocFilePath, totalRecords) {
  log(`Starting Neo4j update using APOC periodic iterate for ${CUSTOMER_NAME} using apocFilePath: ${apocFilePath} and file: ${path.basename(apocFilePath)}...`);

  log(`Cypher command: ${APOC_UPDATE}`);

  log(`Executing APOC update for ${totalRecords} records...`);
  log(`Using batch size: 1000, parallel: false, retries: 3`);

  try {
    const params = { file: `file:///${path.basename(apocFilePath)}`, customerId: customerIdOf(CUSTOMER_ID) };
    const rows = await driver().writeCypher(APOC_UPDATE, params);

    log('APOC update completed successfully');
    log(`Result: ${JSON.stringify(rows[0] || {})}`);
  } catch (error) {
    const failure = fixedFailure('apoc score update', error);
    log(`Error executing APOC update: ${failure.message}`);
    throw failure;
  }
}

// Function that logs to LOG_FILE and console
function log(message) {
  const date = new Date();
  console.log(`${date.toISOString()}: ${message}`);
  fs.appendFileSync(LOG_FILE, `${date.toISOString()}: ${message}\n`);
}

// Main function
async function main() {
  if (!CUSTOMER_NAME || !CUSTOMER_PUBKEY) {
    console.error('Usage: node updateNeo4jWithApoc.js <customer_name> <customer_pubkey>');
    process.exitCode = 1;
    return;
  }
  setUpLog();

  try {
    log('Starting Neo4j update with GrapeRank scores using APOC...');
    
    // Get Neo4j configuration: the gate in front of the driver, which reads its credentials from the same conf
    const neo4jConfig = getNeo4jConfig();
    if (!neo4jConfig) {
      process.exitCode = 1;
      return;
    }
    log(`Using Neo4j URI: ${neo4jConfig.uri}`);
    log(`Using Neo4j username: ${neo4jConfig.username}`);
    
    // Define file paths
    const scorecardsFile = path.join(TEMP_DIR, 'scorecards.json');
    const apocUpdateFile = path.join(NEO4J_IMPORT_DIR, `graperank_updates_${CUSTOMER_NAME}.json`);
    
    // Load scorecards
    const scorecards = await loadScorecards(scorecardsFile);
    
    // Create APOC-compatible update file
    const totalRecords = createApocUpdateFile(scorecards, apocUpdateFile);
    
    // Set proper permissions for Neo4j import directory
    execSync(`chown neo4j:neo4j "${apocUpdateFile}"`);
    execSync(`chmod 644 "${apocUpdateFile}"`);
    
    // Update Neo4j using APOC
    await updateNeo4jWithApoc(apocUpdateFile, totalRecords);
    
    // Clean up the APOC file
    if (fs.existsSync(apocUpdateFile)) {
      fs.unlinkSync(apocUpdateFile);
      log('Cleaned up APOC update file');
    }
    
    log('Neo4j update completed successfully');
  } catch (error) {
    log(`Error updating Neo4j: ${error.message}`);
    log(error.stack);
    process.exitCode = 1;
  }
}

// Run the main function, then close the driver so the process can end; never process.exit, which could cut off the
// close (Decision 8). A failed close is logged and leaves the exit code as the work set it.
main()
  .catch((err) => { logFailure('apoc score update', err); process.exitCode = 1; })
  .then(() => driver().closeDriver())
  .catch((err) => { logFailure('close the driver', err); });