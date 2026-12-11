#!/usr/bin/env node

/**
 * Brainstorm Publish Kind 30382 Events
 * 
 * This script publishes kind 30382 events for users in the Web of Trust.
 * Each event is signed with the keys ownerScoreSigners gives (owner-assistant #3, ADR owner-assistant/0006
 * decision 2): the SBA's, and the owner's own Tapestry Assistant's once they have asked, until the SBA hands over.
 * Each key's set is imported directly into local strfry for maximum speed.
 * External relay distribution is handled by strfry's router presets.
 *
 * It runs main() only as a script; required, it exports createEvent and buildEvents.
 */

const { exec } = require('child_process');
const neo4j = require('neo4j-driver');
const { decodeStoredKey } = require('../../lib/stored-key');
const nostrTools = require('nostr-tools');
const { getConfigFromFile } = require('../../utils/config');
const { ownerScoreSigners } = require('./ownerScoreSigners');

// Get config
const neo4jUri = getConfigFromFile('NEO4J_URI', 'bolt://localhost:7687');
const neo4jUser = getConfigFromFile('NEO4J_USER', 'neo4j');
const neo4jPassword = getConfigFromFile('NEO4J_PASSWORD', 'neo4j');
const kind30382_limit = getConfigFromFile('BRAINSTORM_30382_LIMIT', '250000');

console.log(`Neo4j URI: ${neo4jUri}`);
console.log(`Kind 30382 limit: ${kind30382_limit}`);

// Connect to Neo4j
const driver = neo4j.driver(
  neo4jUri,
  neo4j.auth.basic(neo4jUser, neo4jPassword)
);

// Function to get users with WoT scores from Neo4j
async function getUsers(limitOverride = null) {
  const session = driver.session();
  const effectiveLimit = (limitOverride && !isNaN(parseInt(limitOverride))) ? parseInt(limitOverride) : kind30382_limit;

  try {
    console.log(`Querying Neo4j for users with WoT scores (limit: ${effectiveLimit})...`);

    let query = `
      MATCH (u:NostrUser)
      WHERE u.personalizedPageRank IS NOT NULL
      AND u.influence IS NOT NULL
      AND (u.influence > 0.01 OR u.muterInput > 0.1 OR u.reporterInput > 0.1)
      AND u.hops IS NOT NULL
      AND u.hops < 100
      AND u.pubkey IS NOT NULL
      RETURN u.pubkey AS pubkey,
             u.personalizedPageRank AS personalizedPageRank,
             u.hops AS hops,
             u.influence AS influence,
             u.average AS average,
             u.confidence AS confidence,
             u.input AS input,
             u.verifiedFollowerCount AS verifiedFollowerCount,
             u.verifiedMuterCount AS verifiedMuterCount,
             u.verifiedReporterCount AS verifiedReporterCount
      ORDER BY u.influence DESC
      LIMIT ${effectiveLimit}
    `;
    
    const result = await session.run(query);
    
    // Process the records
    const users = result.records.map(record => processUserRecord(record));
    
    console.log(`Found ${users.length} users with WoT scores`);
    
    return users;
  } catch (error) {
    console.error('Error querying Neo4j:', error);
    throw error;
  } finally {
    await session.close();
  }
}

// Helper function to process a Neo4j record into a user object
function processUserRecord(record) {
  const user = {
    pubkey: record.get('pubkey'),
    personalizedPageRank: record.get('personalizedPageRank'),
    hops: record.get('hops'),
    influence: record.get('influence'),
    average: record.get('average'),
    confidence: record.get('confidence'),
    input: record.get('input'),
    verifiedFollowerCount: record.get('verifiedFollowerCount'),
    verifiedMuterCount: record.get('verifiedMuterCount'),
    verifiedReporterCount: record.get('verifiedReporterCount')
  };
  
  // Ensure all values are defined
  if (user.personalizedPageRank === null || user.personalizedPageRank === undefined) {
    user.personalizedPageRank = 0;
  }
  
  if (user.hops === null || user.hops === undefined) {
    user.hops = 999;
  }
  
  if (user.influence === null || user.influence === undefined) {
    user.influence = 0;
  }
  
  if (user.average === null || user.average === undefined) {
    user.average = 0;
  }
  
  if (user.confidence === null || user.confidence === undefined) {
    user.confidence = 0;
  }
  
  if (user.input === null || user.input === undefined) {
    user.input = 0;
  }

  if (user.verifiedFollowerCount === null || user.verifiedFollowerCount === undefined) {
    user.verifiedFollowerCount = 0;
  }

  if (user.verifiedMuterCount === null || user.verifiedMuterCount === undefined) {
    user.verifiedMuterCount = 0;
  }

  if (user.verifiedReporterCount === null || user.verifiedReporterCount === undefined) {
    user.verifiedReporterCount = 0;
  }
  
  return user;
}

/** A private key as bytes: a Uint8Array as it is, an nsec decoded, else hex. */
function secretOf(privkey) {
  if (privkey instanceof Uint8Array) return privkey;
  const s = String(privkey);
  if (s.startsWith('nsec')) return decodeStoredKey(s, 'the signing key');
  return Uint8Array.from(Buffer.from(s, 'hex'));
}

/**
 * Create and sign one user's kind 30382 event with one signer.
 * @param {Object} user  a getUsers row: pubkey, personalizedPageRank, hops, influence, average, confidence, input,
 *                       verifiedFollowerCount, verifiedMuterCount, verifiedReporterCount
 * @param {{ privkey: string|Uint8Array, pubkey: string }} signer
 */
function createEvent(user, signer) {
  const {
    pubkey: userPubkey, personalizedPageRank, hops, influence, average, confidence, input,
    verifiedFollowerCount, verifiedMuterCount, verifiedReporterCount,
  } = user;
  // Create the event object
  const rankValue = Math.round(parseFloat(influence) * 100).toString();
  const event = {
    kind: 30382,
    pubkey: signer.pubkey,
    created_at: Math.floor(Date.now() / 1000),
    tags: [
      ['d', userPubkey],
      ['rank', rankValue],
      ["followers", verifiedFollowerCount ? verifiedFollowerCount.toString() : '0'],
      ['hops', hops.toString()],
      ['personalizedGrapeRank_influence', influence ? influence.toString() : '0'],
      ['personalizedGrapeRank_average', average ? average.toString() : '0'],
      ['personalizedGrapeRank_confidence', confidence ? confidence.toString() : '0'],
      ['personalizedGrapeRank_input', input ? input.toString() : '0'],
      ["personalizedPageRank", personalizedPageRank ? personalizedPageRank.toString() : '0'],
      ["verifiedFollowerCount", verifiedFollowerCount ? verifiedFollowerCount.toString() : '0'],
      ["verifiedMuterCount", verifiedMuterCount ? verifiedMuterCount.toString() : '0'],
      ["verifiedReporterCount", verifiedReporterCount ? verifiedReporterCount.toString() : '0']
    ],
    content: ''
  };
  
  // Use finalizeEvent to calculate ID and sign in one step
  return nostrTools.finalizeEvent(event, secretOf(signer.privkey));
}

/** One event per user per signer, signer by signer. A user whose event can't be made is counted by onFailure. */
function buildEvents(users, signers, onFailure = () => {}) {
  const events = [];
  for (const signer of signers) {
    for (const user of users) {
      try {
        events.push(createEvent(user, signer));
      } catch (error) {
        console.error(`Error creating event for user ${user.pubkey}:`, error.message);
        onFailure(error);
      }
    }
  }
  return events;
}

/**
 * Import an array of signed events into local strfry via stdin pipe.
 */
function importToStrfry(events) {
  return new Promise((resolve, reject) => {
    const child = exec('strfry import', { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) console.error(`strfry import error: ${err.message}`);
      if (stderr) console.log(`strfry import stderr: ${stderr.trim()}`);
      resolve({ success: true, output: (stdout || '').trim() });
    });
    // A child that exits before it reads (strfry not installed) fails the write with EPIPE; its exit says
    // why, through exec's callback, so the stream's error is dropped rather than left to stop the process.
    child.stdin.on('error', () => {});
    for (const event of events) {
      child.stdin.write(JSON.stringify(event) + '\n');
    }
    child.stdin.end();
  });
}

// Main function
async function main() {
  try {
    // The keys that sign this run: the SBA, and the owner's own Tapestry Assistant once they have asked, until the
    // SBA hands over (ownerScoreSigners asks POST /api/owner-scores/hand-over, and falls back safe).
    const signers = await ownerScoreSigners();
    if (signers.length === 0) {
      console.error('No key to sign the owner\'s scores with. Cannot continue.');
      process.exit(1);
    }
    console.log(`Signing with: ${signers.map((k) => `${k.role} ${k.pubkey.substring(0, 8)}...`).join(', ')}`);

    // Check if a limit was provided as a command-line argument
    const args = process.argv.slice(2);
    let limit = null;
    
    if (args.length > 0 && !isNaN(parseInt(args[0]))) {
      limit = parseInt(args[0]);
      console.log(`Using limit: ${limit}`);
    }
    
    // Fetch users with personalizedPageRank
    const users = await getUsers(limit);
    
    if (users.length === 0) {
      console.log('No users found with WoT scores');
      return { success: false, message: 'No users found with WoT scores' };
    }

    console.log(`Found ${users.length} users. Creating signed events...`);

    // One set per key, each imported in its own strfry import, so each import is the size it was with one key.
    let eventsCreated = 0;
    let createFailures = 0;
    const startTime = Date.now();
    for (const signer of signers) {
      const events = buildEvents(users, [signer], () => { createFailures++; });
      console.log(`Created ${events.length} events signed by ${signer.role} ${signer.pubkey.substring(0, 8)}... Importing to local strfry...`);
      await importToStrfry(events);
      eventsCreated += events.length;
    }
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`strfry import complete in ${elapsed}s`);
    console.log(`- Events created: ${eventsCreated}`);
    console.log(`- Create failures: ${createFailures}`);

    return {
      success: true,
      message: `Imported ${eventsCreated} kind 30382 events to local strfry in ${elapsed}s`,
      summary: {
        total: users.length,
        signers: signers.map((k) => ({ role: k.role, pubkey: k.pubkey })),
        eventsCreated,
        createFailures,
        importTimeSeconds: parseFloat(elapsed)
      }
    };
  } catch (error) {
    console.error('Error in main function:', error);
    return {
      success: false,
      message: `Error: ${error.message}`
    };
  } finally {
    // Close the Neo4j driver
    await driver.close();
  }
}

module.exports = { createEvent, buildEvents, main };

// Run the main function, only as a script
if (require.main === module) {
  main()
    .then(result => {
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.success ? 0 : 1);
    })
    .catch(error => {
      console.error('Unhandled error:', error);
      process.exit(1);
    });
}
