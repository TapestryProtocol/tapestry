#!/usr/bin/env node

/**
 * initializeScorecards.js
 * 
 * This script creates a scorecards_init.json file in the temporary directory by:
 * 1. Reading ratees.csv from the temporary directory
 * 2. For each ratee_pubkey, adding a property with key equal to the ratee_pubkey and value [0,0,0,0]
 * 3. Setting the value for BRAINSTORM_OWNER_PUBKEY to [1,1,1,9999]
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');
const { emitTaskEvent } = require('../../../utils/structuredLogging');
const { logFailure, fixedFailure } = require('../../../lib/answer-failure');

// Neo4j is reached through the Bolt driver helper, required when called (story security-auth-exposure #25, ADR
// security-auth-exposure/0010 Decision 9). A failed read rejects with a fixed sentence, `<label> failed: <reason>`, which
// holds nothing of the driver's error (Decision 7).
const driver = () => require('../../../lib/neo4j-driver');

// Extract CUSTOMER_PUBKEY, CUSTOMER_ID, CUSTOMER_NAME, and optional WARM_START flag
const CUSTOMER_PUBKEY = process.argv[2];
const CUSTOMER_ID = process.argv[3];
const CUSTOMER_NAME = process.argv[4];
const WARM_START = process.argv[5] === 'warmStart';

const CONFIG_FILES = {
  brainstorm: '/etc/brainstorm.conf'
};

// Maximum FOLLOWS-hop distance from the new customer TO the owner for
// the owner's scorecards to be a useful seed. FOLLOWS is directed; we
// want influence to actually propagate from the customer through the
// owner's network, which requires the owner to be downstream of the
// customer along FOLLOWS edges within this threshold.
const OWNER_SEED_MAX_HOPS = 3;

// The queries. Values go as parameters; the bound of a variable-length pattern can't be one, so OWNER_SEED_MAX_HOPS is
// written into the text.
const OWNER_REACHABLE = `MATCH p = shortestPath((c:NostrUser {pubkey: $customerPubkey})-[:FOLLOWS*..${OWNER_SEED_MAX_HOPS}]->(o:NostrUser {pubkey: $ownerPubkey})) RETURN length(p) AS hops`;
const OWNER_SCORES = 'MATCH (u:NostrUser) WHERE u.influence IS NOT NULL RETURN u.pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input';
const CUSTOMER_SCORES = 'MATCH (u:NostrUserWotMetricsCard {customer_id: $customerId}) WHERE u.influence IS NOT NULL RETURN u.observee_pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input';
// The timeouts cypher-shell had, now Neo4j's for the transaction (Decision 6).
const REACHABLE_TIMEOUT = { timeout: 30000 };
const SCORES_TIMEOUT = { timeout: 300000 };

// Get the owner pubkey from brainstorm.conf (same execSync-based pattern
// used for Neo4j credentials).
function getOwnerPubkey() {
  try {
    // stderr ignored and .status logged, not .message: on a line bash can't parse, it prints that line,
    // value and all (security-auth-exposure #11).
    const ownerPubkey = execSync(
      `source ${CONFIG_FILES.brainstorm} && echo $BRAINSTORM_OWNER_PUBKEY`,
      { shell: '/bin/bash', encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    return ownerPubkey || null;
  } catch (error) {
    console.error(`Error reading BRAINSTORM_OWNER_PUBKEY (status ${error.status})`);
    return null;
  }
}

// Is the owner reachable from the customer within OWNER_SEED_MAX_HOPS
// along directed FOLLOWS edges? Returns the hop count if yes, null if
// not (either no path within the cap or the query failed).
//
// Directionality matters: GrapeRank influence propagates from the
// observer (customer) outward along FOLLOWS. For the owner to have
// non-zero influence in the customer's POV — and therefore for the
// owner's scorecards to be a useful seed — there must be a directed
// FOLLOWS path FROM the customer TO the owner.
async function checkOwnerReachable(customerPubkey, ownerPubkey) {
  const neo4jConfig = getNeo4jConfig();
  if (!neo4jConfig) {
    return null;
  }

  // shortestPath with a length cap is cheap even on large graphs.
  try {
    const rows = await driver().runCypher(OWNER_REACHABLE, { customerPubkey, ownerPubkey }, REACHABLE_TIMEOUT);
    const hops = rows.length ? rows[0].hops : null;
    return Number.isInteger(hops) ? hops : null;
  } catch (error) {
    console.warn(`shortestPath query failed: ${fixedFailure('owner reachable', error).message}`);
    return null;
  }
}

// A score the way the text was read: a number as it is, null as 0, a string parsed.
const score = (v) => parseFloat(v) || 0;

// Stream one read's rows into a map {pubkey: [influence, average, confidence, input]}: each row is handed on as Neo4j
// sends it, so nothing but the map is held. Rejects with a fixed sentence.
async function readScorecards(label, cypher, params) {
  const scorecards = {};
  try {
    await driver().streamCypher(cypher, params(), (row) => {
      if (typeof row.pubkey !== 'string' || !row.pubkey) return;
      scorecards[row.pubkey] = [score(row.influence), score(row.average), score(row.confidence), score(row.input)];
    }, SCORES_TIMEOUT);
  } catch (error) {
    throw fixedFailure(label, error);
  }
  return scorecards;
}

// Load the owner's scorecards directly from NostrUser nodes (the owner
// GrapeRank calculation writes influence/average/confidence/input as
// node properties, not into NostrUserWotMetricsCard). Returns a map
// {pubkey: [influence, average, confidence, input]}.
async function loadOwnerScorecards() {
  const neo4jConfig = getNeo4jConfig();
  if (!neo4jConfig) {
    return {};
  }
  return readScorecards('owner scores', OWNER_SCORES, () => ({}));
}

// The customer id as a Neo4j integer, as the cards store it (Decision 5); a TypeError for anything but 1 to 15 digits,
// so no read is sent for it.
function customerIdOf(text) {
  if (!/^[0-9]{1,15}$/.test(String(text))) throw new TypeError('the customer id is not a whole number');
  return driver().wholeNumber(Number(text));
}

// Get Neo4j configuration from brainstorm.conf (same pattern as updateNeo4jWithApoc.js)
function getNeo4jConfig() {
  try {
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
      console.error('Missing Neo4j connection details in brainstorm.conf');
      return null;
    }

    return { uri: neo4jUri, username: neo4jUsername, password: neo4jPassword };
  } catch (error) {
    console.error(`Error loading Neo4j configuration: lookup of NEO4J_URI, NEO4J_USER or NEO4J_PASSWORD failed (status ${error.status})`);
    return null;
  }
}

// Load existing scorecards from Neo4j for warm start
async function loadScorecardsFromNeo4j(customerId) {
  const neo4jConfig = getNeo4jConfig();
  if (!neo4jConfig) {
    return {};
  }
  return readScorecards('customer scores', CUSTOMER_SCORES, () => ({ customerId: customerIdOf(customerId) }));
}

// Main function
async function main() {
  try {
    console.log('Initializing scorecards for CUSTOMER_PUBKEY: ' + CUSTOMER_PUBKEY + ' CUSTOMER_ID: ' + CUSTOMER_ID + ' CUSTOMER_NAME: ' + CUSTOMER_NAME);
    
    // Define paths
    const tempDir = '/var/lib/brainstorm/algos/personalizedGrapeRank/tmp';
    const rateesFile = path.join(tempDir, 'ratees.csv');
    const scorecardsFile = path.join(tempDir, CUSTOMER_NAME, 'scorecards_init.json');
    
    const observerPubkey = CUSTOMER_PUBKEY
    
    // Initialize scorecards object
    const scorecards = {};

    // Set default value for observer pubkey
    scorecards[observerPubkey] = [1, 1, 1, 9999];

    // Load seed scores for warm start. Tiered fallback:
    //   1. Use the customer's own prior scorecards if present (normal warm start).
    //   2. Otherwise (first-time customer), if the owner is reachable from
    //      the customer within OWNER_SEED_MAX_HOPS via directed FOLLOWS,
    //      seed from the owner's scorecards.
    //   3. Otherwise, cold start.
    let neo4jScorecards = {};
    let warmStartStatus = 'disabled';
    let warmStartSource = 'disabled';  // 'self' | 'owner' | 'cold' | 'failed' | 'disabled'
    let warmStartError = null;
    let ownerSeedHops = null;
    if (WARM_START) {
      try {
        // Tier 0: prior scores for this customer
        neo4jScorecards = await loadScorecardsFromNeo4j(CUSTOMER_ID);
        const selfCount = Object.keys(neo4jScorecards).length;
        if (selfCount > 0) {
          console.log(`Warm start: loaded ${selfCount} existing scores from Neo4j (source=self)`);
          warmStartStatus = 'loaded';
          warmStartSource = 'self';
        } else {
          // Tier 1: owner-seed fallback
          const ownerPubkey = getOwnerPubkey();
          if (!ownerPubkey) {
            console.warn('Warm start: no BRAINSTORM_OWNER_PUBKEY available; cold start');
            warmStartStatus = 'no_prior_scores';
            warmStartSource = 'cold';
          } else if (ownerPubkey === CUSTOMER_PUBKEY) {
            // Customer IS the owner; owner-seed would be self-seed but their
            // scores live on NostrUser nodes — fetch them.
            neo4jScorecards = await loadOwnerScorecards();
            const ownerCount = Object.keys(neo4jScorecards).length;
            console.log(`Warm start: customer is the owner; loaded ${ownerCount} scores from NostrUser (source=owner)`);
            warmStartStatus = ownerCount > 0 ? 'loaded' : 'no_prior_scores';
            warmStartSource = ownerCount > 0 ? 'owner' : 'cold';
            ownerSeedHops = 0;
          } else {
            const hops = await checkOwnerReachable(CUSTOMER_PUBKEY, ownerPubkey);
            if (hops !== null && hops <= OWNER_SEED_MAX_HOPS) {
              neo4jScorecards = await loadOwnerScorecards();
              const ownerCount = Object.keys(neo4jScorecards).length;
              console.log(`Warm start: owner is ${hops} hop(s) downstream; loaded ${ownerCount} scores from NostrUser (source=owner)`);
              warmStartStatus = ownerCount > 0 ? 'loaded' : 'no_prior_scores';
              warmStartSource = ownerCount > 0 ? 'owner' : 'cold';
              ownerSeedHops = hops;
            } else {
              console.log(`Warm start: owner not within ${OWNER_SEED_MAX_HOPS} hops of customer; cold start (source=cold)`);
              warmStartStatus = 'no_prior_scores';
              warmStartSource = 'cold';
            }
          }
        }
      } catch (error) {
        console.warn(`Warm start failed, falling back to cold start: ${error.message}`);
        neo4jScorecards = {};
        warmStartStatus = 'failed';
        warmStartSource = 'failed';
        warmStartError = error.message;
      }
    }

    // Check if ratees.csv exists
    if (!fs.existsSync(rateesFile)) {
      console.error(`Ratees file not found: ${rateesFile}`);
      process.exitCode = 1;
      return;
    }

    // Create readline interface
    const fileStream = fs.createReadStream(rateesFile);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    // Skip header line
    let isFirstLine = true;
    let warmCount = 0;
    let coldCount = 0;

    // Process each line
    for await (const line of rl) {
      // Skip header
      if (isFirstLine) {
        isFirstLine = false;
        continue;
      }

      // Skip empty lines
      if (!line.trim()) continue;

      // Extract ratee_pubkey (remove quotes if present)
      const ratee_pubkey = line.trim().replace(/"/g, '');

      // Skip if empty or already in scorecards
      if (!ratee_pubkey || scorecards[ratee_pubkey]) continue;

      // Use Neo4j score if available (warm start), otherwise cold start [0,0,0,0]
      if (neo4jScorecards[ratee_pubkey]) {
        scorecards[ratee_pubkey] = neo4jScorecards[ratee_pubkey];
        warmCount++;
      } else {
        scorecards[ratee_pubkey] = [0, 0, 0, 0];
        coldCount++;
      }
    }

    // Write scorecards to file
    fs.writeFileSync(scorecardsFile, JSON.stringify(scorecards, null, 2));

    if (WARM_START) {
      console.log(`Successfully created scorecards_init.json: ${warmCount} warm-started, ${coldCount} cold-started, ${Object.keys(scorecards).length} total`);
    } else {
      console.log(`Successfully created scorecards_init.json with ${Object.keys(scorecards).length} entries (cold start)`);
    }

    // Emit structured event so warm_start outcome is visible in task.html timeline
    try {
      await emitTaskEvent('PROGRESS', 'calculateCustomerGrapeRank', CUSTOMER_PUBKEY, {
        customer_id: CUSTOMER_ID,
        customer_pubkey: CUSTOMER_PUBKEY,
        customer_name: CUSTOMER_NAME,
        message: 'Scorecards initialized',
        phase: 'scorecards_initialization',
        step: 'initialize_scorecards_summary',
        warm_start: WARM_START ? 'warmStart' : 'coldStart',
        warm_start_status: warmStartStatus,
        warm_start_source: warmStartSource,
        warm_start_error: warmStartError,
        owner_seed_hops: ownerSeedHops,
        owner_seed_max_hops: OWNER_SEED_MAX_HOPS,
        warm_started_count: warmCount,
        cold_started_count: coldCount,
        total_scorecards: Object.keys(scorecards).length,
        algorithm: 'personalized_graperank'
      });
    } catch (emitErr) {
      console.warn(`Warning: failed to emit initialize_scorecards_summary event: ${emitErr.message}`);
    }
  } catch (error) {
    console.error(`Error initializing scorecards: ${error.message}`);
    process.exitCode = 1;
  }
}

// Run the main function, then close the driver so the process can end; never process.exit, which could cut off the
// close (Decision 8). A failed close is logged and leaves the exit code as the work set it.
main()
  .catch((err) => { logFailure('initialize scorecards', err); process.exitCode = 1; })
  .then(() => driver().closeDriver())
  .catch((err) => { logFailure('close the driver', err); });
