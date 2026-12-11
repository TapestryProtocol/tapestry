/**
 * GET /api/strfry/router-status
 *
 * Returns the strfry router status: process state and streams (with enabled flag).
 * Reads from router-state.json for the authoritative stream list.
 */
const { exec } = require('child_process');
const fs = require('fs');
const { dataPath, routerConfigPath } = require('../../lib/instance-paths');
const { answerFailure, logFailure } = require('../../lib/answer-failure');

// Read when used (ADR graph-operations-first-slice/0068 Decision 5).
const routerStatePath = () => dataPath('router-state.json');

function loadState() {
  try {
    const file = routerStatePath();
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
  } catch (e) {
    console.warn('[router-status] Failed to load state:', e.message);
  }
  return null;
}

/**
 * The strfry-router process state from supervisord: { status, uptime?, detail? },
 * status one of running / stopped / fatal / unknown. Never rejects.
 * Also used by routerConfig.js to decide between an in-place reload and a restart.
 */
function getRouterProcessStatus() {
  return new Promise((resolve) => {
    exec('supervisorctl status strfry-router', { timeout: 5000 }, (err, stdout) => {
      const line = (stdout || '').trim();
      if (err) {
        // A failed status read answers the state its output names and the reason, never the output itself
        // (ADR security-auth-exposure/0008). supervisorctl exits non-zero for a process that is not running.
        const reason = logFailure('router status read', err);
        const status = line.includes('RUNNING') ? 'running' : line.includes('STOPPED') ? 'stopped' : line.includes('FATAL') ? 'fatal' : 'unknown';
        resolve({ status, detail: reason });
        return;
      }
      if (line.includes('RUNNING')) {
        const uptimeMatch = line.match(/uptime\s+(\S+)/);
        resolve({ status: 'running', uptime: uptimeMatch ? uptimeMatch[1] : null });
      } else if (line.includes('STOPPED')) {
        resolve({ status: 'stopped' });
      } else if (line.includes('FATAL')) {
        resolve({ status: 'fatal', detail: line });
      } else {
        resolve({ status: 'unknown', detail: line });
      }
    });
  });
}

async function handleRouterStatus(req, res) {
  try {
    const processStatus = await getRouterProcessStatus();

    // Read state file for streams
    const state = loadState();
    const streams = state?.streams || [];

    res.json({
      success: true,
      router: {
        process: processStatus,
        configPath: routerConfigPath(),
        statePath: routerStatePath(),
        streams,
      },
    });
  } catch (err) {
    answerFailure(res, err, { label: 'router status', body: { success: false, error: 'Could not read the router status.' } });
  }
}

module.exports = { handleRouterStatus, getRouterProcessStatus };
