'use strict';
/**
 * Where this instance's files are — ADR graph-operations-first-slice/0068 Decisions 2 and 6.
 *
 * Each function reads the environment when it is called, never when this module loads, and an empty value counts as
 * unset. A value is used as given: it is not resolved against the working folder. In the container the conf template
 * sets BRAINSTORM_BASE_DIR and BRAINSTORM_LOG_DIR to the defaults below and none of the others is set, so every
 * answer there is the path the code wrote before.
 *
 *   dataDir()               BRAINSTORM_BASE_DIR, else /var/lib/brainstorm
 *   dataPath(...parts)      path.join(dataDir(), ...parts)
 *   logDir()                BRAINSTORM_LOG_DIR, else /var/log/brainstorm
 *   confPath()              BRAINSTORM_CONF_PATH, else /etc/brainstorm.conf
 *   routerConfigPath()      BRAINSTORM_ROUTER_CONFIG_PATH, else /etc/strfry-router-tapestry.config
 *   secureStorageEnvFiles() the secure-storage.env files bin/control-panel.js tries, in order: the one
 *                           BRAINSTORM_SECURE_STORAGE_ENV names, else /etc/brainstorm, $HOME/.brainstorm and the
 *                           checkout's config/
 *
 * It loads nothing but `path`, so any module can use it.
 */

const path = require('path');

/** The setting's value, or `fallback` when it is unset or empty. */
function setting(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

function dataDir() { return setting('BRAINSTORM_BASE_DIR', '/var/lib/brainstorm'); }
function dataPath(...parts) { return path.join(dataDir(), ...parts); }
function logDir() { return setting('BRAINSTORM_LOG_DIR', '/var/log/brainstorm'); }
function confPath() { return setting('BRAINSTORM_CONF_PATH', '/etc/brainstorm.conf'); }
function routerConfigPath() { return setting('BRAINSTORM_ROUTER_CONFIG_PATH', '/etc/strfry-router-tapestry.config'); }

function secureStorageEnvFiles() {
  const named = setting('BRAINSTORM_SECURE_STORAGE_ENV', null);
  if (named !== null) return [named];
  return [
    '/etc/brainstorm/secure-storage.env',
    path.join(process.env.HOME || '/root', '.brainstorm/secure-storage.env'),
    path.join(__dirname, '../../config/secure-storage.env'),
  ];
}

module.exports = { dataDir, dataPath, logDir, confPath, routerConfigPath, secureStorageEnvFiles };
