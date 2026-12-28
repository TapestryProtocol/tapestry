'use strict';
const crypto = require('node:crypto');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a brain's choices object before rendering files. Throws on missing or invalid values so a caller that
 * forgets choices fails before any file is written or container is touched.
 */
function validateChoices(choices) {
  if (!choices || typeof choices !== 'object') {
    throw new Error('choices is required to render a brain');
  }
  if (choices.readAccess !== 'private' && choices.readAccess !== 'public') {
    throw new Error(`readAccess must be "private" or "public", not ${JSON.stringify(choices.readAccess)}`);
  }
  if (typeof choices.publishLocalOnly !== 'string' || /[\r\n]/.test(choices.publishLocalOnly)) {
    throw new Error('publishLocalOnly must be a single-line string');
  }
  if (choices.leftPublicByUpgrade !== null && choices.leftPublicByUpgrade !== undefined) {
    if (typeof choices.leftPublicByUpgrade !== 'string' || !DATE_RE.test(choices.leftPublicByUpgrade)) {
      throw new Error(`leftPublicByUpgrade must be YYYY-MM-DD or null, not ${JSON.stringify(choices.leftPublicByUpgrade)}`);
    }
  }
  if (choices.closedByUpgrade !== null && choices.closedByUpgrade !== undefined) {
    if (typeof choices.closedByUpgrade !== 'string' || !DATE_RE.test(choices.closedByUpgrade)) {
      throw new Error(`closedByUpgrade must be YYYY-MM-DD or null, not ${JSON.stringify(choices.closedByUpgrade)}`);
    }
  }
  if (choices.leftPublicByUpgrade && choices.closedByUpgrade) {
    throw new Error('choices cannot hold both leftPublicByUpgrade and closedByUpgrade');
  }
  if (choices.readAccess === 'private' && choices.leftPublicByUpgrade) {
    throw new Error('private readAccess cannot hold leftPublicByUpgrade');
  }
  if (choices.readAccess === 'public' && choices.closedByUpgrade) {
    throw new Error('public readAccess cannot hold closedByUpgrade');
  }
  if (choices.firmware !== undefined && choices.firmware !== 'v1' && choices.firmware !== 'v2') {
    throw new Error(`firmware must be "v1" or "v2", not ${JSON.stringify(choices.firmware)}`);
  }
}

/** A record with no firmware is a v1 brain. */
const firmwareOf = (choices) => choices?.firmware ?? 'v1';

/**
 * What one brain's compose project is made of. The compose file is the template as it stands; compose reads the values
 * from .env beside it. A self-hoster can run one brain by copying the template and writing this .env by hand.
 */
function renderBrain({ slug, ownerPubkey, imageTag, config, template, neo4jPassword, choices }) {
  validateChoices(choices);
  const domain = `${slug}.${config.baseDomain}`;
  const v2 = firmwareOf(choices) === 'v2';
  const env = {
    SLUG: slug,
    IMAGE_TAG: imageTag,
    TAPESTRY_IMAGE: config.image,
    SEARCH_IMAGE: config.searchImage,
    OWNER_PUBKEY: ownerPubkey,
    ADMIN_PUBKEYS: ownerPubkey,
    NEO4J_PASSWORD: neo4jPassword || crypto.randomBytes(16).toString('hex'),
    DOMAIN_NAME: domain,
    NEO4J_BROWSER_URL: `https://${domain}/browser/`,
    BRAINSTORM_NEO4J_HEAP_MB: String(config.neo4jHeapMb),
    BRAINSTORM_NEO4J_CACHE_MB: String(config.neo4jCacheMb),
    BRAINSTORM_NEO4J_TX_MAX_MB: String(config.neo4jTxMaxMb),
    TAPESTRY_FIRMWARE: firmwareOf(choices),
    // On v2 the owner installs from the Set up page, from these addresses. The app reads an empty one as unset.
    TAPESTRY_FIRMWARE_ON_BOOT: v2 ? 'false' : 'true',
    TAPESTRY_SETUP_WARP: v2 ? config.setupWarp : '',
    TAPESTRY_SETUP_WEFTS: v2 ? config.setupWefts : '',
    TAPESTRY_SETUP_PACKS: v2 ? config.setupPacks : '',
    TAPESTRY_SETUP_TEXTS: v2 ? config.setupTexts : '',
    // Written as the raw string the record holds (ADR brains-launcher/0003).
    BRAINSTORM_PUBLISH_LOCAL_ONLY: choices.publishLocalOnly,
    BRAINSTORM_READ_ACCESS: choices.readAccess,
    BRAINSTORM_READ_ACCESS_LEFT_PUBLIC: choices.leftPublicByUpgrade ?? '',
  };
  const envText = `${Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n')}\n`;
  return { compose: template, envText, neo4jPassword: env.NEO4J_PASSWORD };
}

function parseEnv(text) {
  const env = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) env[line.slice(0, i)] = line.slice(i + 1);
  }
  return env;
}

module.exports = { renderBrain, parseEnv, validateChoices, firmwareOf };
