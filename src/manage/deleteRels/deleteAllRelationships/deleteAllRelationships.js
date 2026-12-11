#!/usr/bin/env node
/**
 * deleteAllRelationships.js
 * 
 * This script deletes all relationships from Neo4j in batches
 * to avoid memory errors. It tracks progress and can be resumed if interrupted.
 *
 * Usage: node deleteAllRelationships.js [batch size]   (400000 when not given; deleteAllRelationships.sh gives none)
 */

const fs = require('fs');
const path = require('path');
const { logFailure, fixedFailure } = require('../../../lib/answer-failure');

// Neo4j is reached through the Bolt driver helper, required when called, with its credentials from the conf (story
// security-auth-exposure #26, ADR security-auth-exposure/0010 Decisions 8 and 9). A failed call is logged as a fixed
// sentence, `<label> failed: <reason>`, which holds nothing of the driver's error (Decision 7).
const driver = () => require('../../../lib/neo4j-driver');

// Configuration
const config = {
  batchSize: 400000, // Number of relationships to delete in each batch, unless the first argument gives another
  progressFile: '/var/lib/brainstorm/manage/deleteRels/progress.json',
  logDir: process.env.BRAINSTORM_LOG_DIR || "/var/log/brainstorm"
};

// The batch size, when given, is a whole number from 1; it goes to Neo4j as an integer (Decision 5).
const BATCH_SIZE = /^[1-9][0-9]{0,14}$/;
const USAGE = 'Usage: node deleteAllRelationships.js [batch size, a whole number from 1]';

// The two queries. Neither had a timeout, so neither has one (Decision 6). Each batch is one auto-commit write, a
// transaction of its own, as each cypher-shell call was.
const COUNT_RELATIONSHIPS = 'MATCH ()-[r]->() RETURN count(r) as count';
const DELETE_BATCH = 'MATCH ()-[r]->() WITH r LIMIT $batchSize DELETE r RETURN count(r) as deleted';

/** A row's whole number, or throw: no row, or a value that isn't one, fails the call as an error would. */
function wholeOf(rows, key) {
  const value = rows.length ? rows[0][key] : undefined;
  if (!Number.isSafeInteger(value)) throw new TypeError(`no whole number in ${key}`);
  return value;
}

// Ensure directories exist
function ensureDirectories() {
  const dir = path.dirname(config.progressFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  // Ensure log directory exists
  if (!fs.existsSync(config.logDir)) {
    fs.mkdirSync(config.logDir, { recursive: true });
  }
}

// Log message to console and file
function log(message) {
  const timestamp = new Date().toISOString();
  const logMessage = `${timestamp}: ${message}`;
  console.log(logMessage);
  
  // Append to log file
  const logFile = path.join(config.logDir, 'deleteAllRelationships.log');
  fs.appendFileSync(logFile, logMessage + '\n');
}

// Load progress from file or initialize
function loadProgress() {
  if (fs.existsSync(config.progressFile)) {
    try {
      const data = fs.readFileSync(config.progressFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      log(`Error reading progress file: ${error.message}`);
      return { deleted: 0, totalCount: null, startTime: new Date().toISOString() };
    }
  } else {
    return { deleted: 0, totalCount: null, startTime: new Date().toISOString() };
  }
}

// Save progress to file
function saveProgress(progress) {
  try {
    fs.writeFileSync(config.progressFile, JSON.stringify(progress, null, 2));
  } catch (error) {
    log(`Error saving progress: ${error.message}`);
  }
}

// Get total count of ALL relationships
async function getTotalCount() {
  try {
    log('Counting total relationships...');
    const rows = await driver().runCypher(COUNT_RELATIONSHIPS);
    const count = wholeOf(rows, 'count');
    
    log(`Found ${count} relationships to delete`);
    return count;
  } catch (error) {
    log(`Error counting relationships: ${fixedFailure('count relationships', error).message}`);
    return null;
  }
}

// Delete a batch of relationships
async function deleteBatch(batchSize) {
  try {
    const rows = await driver().writeCypher(DELETE_BATCH, { batchSize: driver().wholeNumber(batchSize) });
    return wholeOf(rows, 'deleted');
  } catch (error) {
    log(`Error deleting batch: ${fixedFailure('delete relationships batch', error).message}`);
    return 0;
  }
}

// Calculate and log time estimates
function logTimeEstimates(progress) {
  const startTime = new Date(progress.startTime);
  const currentTime = new Date();
  const elapsedMs = currentTime - startTime;
  const elapsedMinutes = elapsedMs / (1000 * 60);
  
  if (progress.totalCount && progress.deleted > 0) {
    const percentComplete = (progress.deleted / progress.totalCount) * 100;
    const msPerRel = elapsedMs / progress.deleted;
    const remainingRels = progress.totalCount - progress.deleted;
    const remainingMs = remainingRels * msPerRel;
    const remainingMinutes = remainingMs / (1000 * 60);
    
    log(`Progress: ${progress.deleted.toLocaleString()} / ${progress.totalCount.toLocaleString()} (${percentComplete.toFixed(2)}%)`);
    log(`Time elapsed: ${elapsedMinutes.toFixed(2)} minutes`);
    log(`Estimated time remaining: ${remainingMinutes.toFixed(2)} minutes`);
    log(`Deletion rate: ${(progress.deleted / elapsedMinutes).toFixed(2)} relationships per minute`);
  } else {
    log(`Progress: ${progress.deleted.toLocaleString()} relationships deleted`);
    log(`Time elapsed: ${elapsedMinutes.toFixed(2)} minutes`);
  }
}

// Main function
async function main() {
  const arg = process.argv[2];
  if (arg !== undefined && !BATCH_SIZE.test(arg)) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  const batchSize = arg === undefined ? config.batchSize : Number(arg);

  try {
    ensureDirectories();
    log('Starting ALL RELS relationship deletion process');
    
    // Load progress
    let progress = loadProgress();
    
    // Get total count if not already known
    if (progress.totalCount === null) {
      progress.totalCount = await getTotalCount();
      saveProgress(progress);
    }
    
    // Main deletion loop
    let batchCount = 0;
    let continueDeleting = true;
    
    while (continueDeleting) {
      batchCount++;
      log(`Processing batch #${batchCount}...`);
      
      const deleted = await deleteBatch(batchSize);
      if (deleted > 0) {
        progress.deleted += deleted;
        saveProgress(progress);
        log(`Deleted ${deleted.toLocaleString()} relationships in this batch`);
        logTimeEstimates(progress);
      } else {
        continueDeleting = false;
        log('No more relationships to delete or an error occurred');
      }
      
      // Check if we've deleted all relationships
      if (progress.totalCount !== null && progress.deleted >= progress.totalCount) {
        continueDeleting = false;
        log('All relationships have been deleted');
      }
    }
    
    // Final verification
    const remainingCount = await getTotalCount();
    if (remainingCount === 0) {
      log('SUCCESS: All relationships have been deleted');
      // Clean up progress file
      if (fs.existsSync(config.progressFile)) {
        fs.unlinkSync(config.progressFile);
      }
    } else if (remainingCount > 0) {
      log(`WARNING: ${remainingCount} relationships still remain`);
    }
    
  } catch (error) {
    log(`Fatal error: ${error.message}`);
    process.exitCode = 1;
  }
}

// Run the main function, then close the driver so the process can end; never process.exit, which could cut off the
// close (Decision 8). The shell script reads the exit code. A failed close is logged and leaves the exit code as the
// work set it.
main()
  .catch((err) => { logFailure('delete all relationships', err); process.exitCode = 1; })
  .then(() => driver().closeDriver())
  .catch((err) => { logFailure('close the driver', err); });
