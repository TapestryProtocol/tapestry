#!/usr/bin/env node

/**
 * Brainstorm Control Panel
 * 
 * This script starts the Brainstorm Control Panel web interface
 * and API server for managing NIP-85 data generation and publication.
 */

// Load secure storage environment variables first
const fs = require('fs');
const path = require('path');
const { secureStorageEnvFiles } = require('../src/lib/instance-paths');

// The places the secure storage config may be, the first found loaded: the one BRAINSTORM_SECURE_STORAGE_ENV names,
// else /etc/brainstorm, $HOME/.brainstorm and the checkout's config/ (ADR graph-operations-first-slice/0068 Decision 6).
const configPaths = secureStorageEnvFiles();

let configLoaded = false;
for (const configPath of configPaths) {
    try {
        if (fs.existsSync(configPath)) {
            require('dotenv').config({ path: configPath });
            console.log(`✅ Loaded secure storage configuration from: ${configPath}`);
            configLoaded = true;
            break;
        }
    } catch (error) {
        // Continue to next path
    }
}

if (!configLoaded) {
    console.log('⚠️  Secure storage config not found - using environment defaults');
    console.log('   Run setup/setup-secure-storage.sh to configure secure storage');
}

const https = require('https');
const http = require('http');
const { listenArgs, problems, bootLines } = require('../src/lib/instance-access');

// Import centralized configuration utility
const { getConfigFromFile } = require('../src/utils/config');

// Import configuration
let config;
try {
  const configModule = require('../lib/config');
  config = configModule.getAll();
} catch (error) {
  console.warn('Could not load configuration:', error.message);
  config = {};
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

/** Whether to use HTTPS (local development) or HTTP (behind proxy), and the certificates when it is HTTPS. */
function httpsSettings() {
  let useHTTPS = process.env.USE_HTTPS === 'true';
  console.log('Using HTTPS: ', useHTTPS);

  // Only load certificates if using HTTPS
  let credentials = null;
  if (useHTTPS) {
    try {
      const privateKey = fs.readFileSync(path.join(process.env.HOME, '.ssl', 'localhost.key'), 'utf8');
      const certificate = fs.readFileSync(path.join(process.env.HOME, '.ssl', 'localhost.crt'), 'utf8');
      credentials = { key: privateKey, cert: certificate };
      console.log('HTTPS credentials loaded successfully');
    } catch (error) {
      console.warn(`Warning: Could not load SSL certificates: ${error.message}`);
      console.warn('Falling back to HTTP mode');
      useHTTPS = false;
    }
  }
  return { useHTTPS, credentials };
}

/**
 * Start the server: answer a stop from here on, check the settings, connect the session store, build the app
 * (src/app.js), start the boot hooks and the schedules, and listen. Only a run of this file calls it.
 */
async function start() {
  // Graceful shutdown: close Neo4j Bolt driver. First, so a stop is answered while the app is still being built;
  // closeDriver() does nothing when no driver has been made.
  const { closeDriver } = require('../src/lib/neo4j-driver');
  process.on('SIGTERM', async () => { await closeDriver(); process.exit(0); });
  process.on('SIGINT', async () => { await closeDriver(); process.exit(0); });

  // The listen host, local trust (ADR graph-operations-first-slice/0070 Decision 4) and the session cookie's setting (ADR
  // security-auth-exposure/0014 Decision 1): an on-or-off value the server doesn't know stops it here, before anything
  // listens. The line names the setting, never the value.
  const accessProblems = problems();
  if (accessProblems.length) {
    for (const line of accessProblems) console.error(line);
    process.exit(1);
  }

  // Whether this install already held data is asked before the app writes anything (ADR security-auth-exposure/0012
  // Decision 7).
  require('../src/lib/readAccess').recordFirstStart();

  // Loaded here, so requiring this file loads no more than its configuration, and after secure storage above.
  const { buildApp } = require('../src/app');
  const { useHTTPS, credentials } = httpsSettings();
  const port = process.env.CONTROL_PANEL_PORT || 7778;

  // The session store, Redis-backed so sessions survive Docker rebuilds.
  const RedisStore = require('connect-redis').default;
  const Redis = require('ioredis');
  const sessionRedisHost = getConfigFromFile('REDIS_HOST', 'redis');
  const sessionRedisPort = parseInt(getConfigFromFile('REDIS_PORT', '6379'), 10);
  const sessionRedisClient = new Redis({ host: sessionRedisHost, port: sessionRedisPort });
  sessionRedisClient.on('error', (err) => console.error('Session-store Redis error:', err.message));
  const sessionStore = new RedisStore({ client: sessionRedisClient, prefix: 'brainstorm:sess:' });

  // Set by beforeRegister below, and read again by the schedule reconcile.
  let taskQueueEnabled = false;
  const app = await buildApp({
    sessionStore,
    useHTTPS,
    // Initialize the BullMQ task queue (story #13 / ADR 0010) BEFORE api.register
    // so the BullBoard mount inside api/index.js sees a populated queue list
    // (getAllQueues() returns the in-flight Queues, not []).
    // Gated on TASK_QUEUE_ENABLED — when off, the queue is never constructed
    // and the legacy direct-spawn path in /api/run-task runs unchanged
    // (that IS the rollback path).
    beforeRegister: async () => {
      taskQueueEnabled = getConfigFromFile('TASK_QUEUE_ENABLED', 'false') === 'true';
      if (taskQueueEnabled) {
        try {
          const taskQueue = require('../src/manage/taskQueue/queue');
          await taskQueue.initTaskQueue();
          console.log('Task queue initialized (TASK_QUEUE_ENABLED=true)');
        } catch (e) {
          console.error(`Failed to initialize task queue: ${e.message}`);
          console.error('Continuing without queue — /api/run-task will return 503 QUEUE_UNAVAILABLE');
        }
      } else {
        console.log('Task queue disabled (TASK_QUEUE_ENABLED=false) — legacy direct-spawn path active');
      }
    },
  });
  console.log('API routes registered');

  // The one-per-tagging rule (tagging-edges #2, ADR tagging-edges/0002 D12, AC-6), in place from deploy with no owner
  // step. Not awaited, and it never rejects: it retries while Neo4j starts or its password is still being set.
  require('../src/pipeline/tagging-edges/graph').ensureTagsConstraintOnBoot({
    runWrite: (cypher, params) => require('../src/lib/neo4j-driver').writeCypher(cypher, params),
    runRead: (cypher, params) => require('../src/lib/neo4j-driver').runCypher(cypher, params),
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

  // The index on TapestryNode.uuid, so lookups by address have one from the deploy on, before lifecycle migrate runs
  // (graph-operations-foundation ADR 0003 Amendment 1). Not awaited, and it never rejects; it makes no rule and no data.
  require('../src/lib/tapestry-node-index').ensureUuidIndexOnBoot({
    runWrite: (cypher, params) => require('../src/lib/neo4j-driver').writeCypher(cypher, params),
    runRead: (cypher, params) => require('../src/lib/neo4j-driver').runCypher(cypher, params),
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

  // The change entries' indexes, which graph history reads by (graph-operations-foundation ADR 0004 Decision 5). Made
  // as the one above is: not awaited, never rejecting, and changing no data.
  require('../src/lib/tapestry-node-index').ensureChangeIndexesOnBoot({
    runWrite: (cypher, params) => require('../src/lib/neo4j-driver').writeCypher(cypher, params),
    runRead: (cypher, params) => require('../src/lib/neo4j-driver').runCypher(cypher, params),
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

  // graph search's full-text index (graph-operations-first-slice ADR 0008 Decision 1), on an existing instance after a
  // deploy and on a fresh one alike. Made as the ones above are: not awaited, never rejecting, and changing no data; it
  // fills by itself, and graph search answers search-not-ready until it is online.
  require('../src/lib/graph-search-index').ensureSearchIndexOnBoot({
    runWrite: (cypher, params) => require('../src/lib/neo4j-driver').writeCypher(cypher, params),
    runRead: (cypher, params) => require('../src/lib/neo4j-driver').runCypher(cypher, params),
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

  // Reconcile recurring schedules into BullMQ Job Schedulers (story #22 / ADR 0019).
  // Replaces the in-process setInterval scheduler. Requires the queue, so it is
  // gated on TASK_QUEUE_ENABLED and runs after initTaskQueue + api.register.
  if (taskQueueEnabled) {
    try {
      const scheduledTasks = require('../src/api/scheduled-tasks');
      await scheduledTasks.reconcileSchedulesFromConfig();
      console.log('Scheduled tasks reconciled into BullMQ Job Schedulers');
    } catch (e) {
      console.error(`Failed to reconcile scheduled tasks: ${e.message}`);
    }
  } else {
    console.log('Task queue disabled — recurring scheduler not started (scheduling requires the queue)');
  }

  if (useHTTPS) {
    console.log('Starting in HTTPS mode with credentials:', {
      keyLength: credentials.key.length,
      certLength: credentials.cert.length
    });
    const httpsServer = https.createServer(credentials, app);
    httpsServer.on('error', (err) => {
      console.error('HTTPS server error:', err);
    });
    httpsServer.listen(...listenArgs(port), () => {
      console.log(`Brainstorm Control Panel running on HTTPS port ${port}`);
      for (const line of bootLines()) console.log(line);
    });
  } else {
    const httpServer = http.createServer(app);
    httpServer.listen(...listenArgs(port), () => {
      console.log(`Brainstorm Control Panel running on HTTP port ${port}`);
      for (const line of bootLines()) console.log(line);
    });
  }
}

if (require.main === module) {
  start().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

// Export utility functions for testing and reuse
module.exports = {
    getConfigFromFile,
    getNeo4jConnection
};