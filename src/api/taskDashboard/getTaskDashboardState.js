const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const StructuredEventsAnalyzer = require('./structuredEventsAnalyzer');
const { processLabel } = require('../../lib/process-label');
const { logFailure, answerFailure } = require('../../lib/answer-failure');

/**
 * API endpoint to get comprehensive task dashboard state
 * 
 * This endpoint serves data for the owner task management dashboard
 * by reading the system state gathered by systemStateGatherer.js
 */

async function getTaskDashboardState(req, res) {
    try {
        // The owner's side only: the route table gives this read OWNER_READ (story security-auth-exposure #18).
        // For now, allowing access for development
        
        const config = loadConfig();
        const stateFile = path.join(config.BRAINSTORM_LOG_DIR, 'taskQueue', 'fullSystemState.json');
        
        // The read starts nothing: the task queue writes the snapshot (ADR security-auth-exposure/0008 Decision 7).
        // Without one, the read answers the "State file not available" body below.

        // Read the snapshot
        if (fs.existsSync(stateFile)) {
            try {
                const stateData = scrubbed(JSON.parse(fs.readFileSync(stateFile, 'utf8')));
                
                // Enhance with structured events analysis (Phase 2)
                try {
                    const eventsAnalyzer = new StructuredEventsAnalyzer(config);
                    const eventsData = eventsAnalyzer.generateDashboardData();
                    
                    stateData.structuredEvents = eventsData;
                    stateData.enhanced = true;
                } catch (eventsError) {
                    logFailure('task dashboard events', eventsError);
                    stateData.structuredEvents = {
                        summary: { message: 'Structured events analysis unavailable' },
                        performance: {},
                        realTime: { runningTasks: [], recentActivity: [] },
                        customers: []
                    };
                    stateData.enhanced = false;
                }
                
                // Add some real-time data that might not be in the cached state
                stateData.realtime = {
                    timestamp: new Date().toISOString(),
                    serverUptime: getServerUptime(),
                    currentLoad: getCurrentLoad()
                };
                
                res.json(stateData);
                return;
            } catch (error) {
                logFailure('task dashboard snapshot', error);
            }
        }
        
        // Fallback: return minimal state if file doesn't exist or can't be read
        res.json({
            timestamp: new Date().toISOString(),
            error: 'State file not available',
            customers: { error: 'State file not available' },
            taskHistory: { error: 'State file not available' },
            systemHealth: { error: 'State file not available' },
            failedTasks: [],
            priorityQueue: [],
            taskStatus: []
        });
        
    } catch (error) {
        answerFailure(res, error, {
            label: 'task dashboard state',
            body: (reason) => ({
                error: 'Internal server error',
                message: reason,
                timestamp: new Date().toISOString()
            })
        });
    }
}

/**
 * A snapshot as this read may answer it, whichever code wrote it (ADR security-auth-exposure/0008 Decision 7): each
 * stored process's command becomes its label, and a stored error's text becomes `unavailable`. A snapshot written
 * before the gatherer stored labels holds arguments and error text; this answers neither.
 */
function scrubbed(state) {
    const walk = (value) => {
        if (Array.isArray(value)) return value.map(walk);
        if (!value || typeof value !== 'object') return value;
        const out = {};
        for (const [key, v] of Object.entries(value)) {
            if (key === 'command' && typeof v === 'string') out[key] = processLabel(v);
            else if (key === 'error' && typeof v === 'string') out[key] = 'unavailable';
            else if (key === 'message' && typeof v === 'string' && /error/.test(String(value.status))) out[key] = 'unavailable';
            else out[key] = walk(v);
        }
        return out;
    };
    return walk(state);
}

function loadConfig() {
    const configFile = '/etc/brainstorm.conf';
    const configContent = fs.readFileSync(configFile, 'utf8');
    const config = {};
    
    configContent.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
            const [key, value] = trimmed.split('=', 2);
            config[key.trim()] = value.trim().replace(/['"]/g, '');
        }
    });
    
    return config;
}

function getServerUptime() {
    try {
        const output = execFileSync('uptime', [], { encoding: 'utf8' });
        return output.trim();
    } catch (error) {
        return 'Unknown';
    }
}

function getCurrentLoad() {
    try {
        const output = execFileSync('uptime', [], { encoding: 'utf8' });
        const match = output.match(/load averages?: ([\d.]+)/);
        return match ? parseFloat(match[1]) : null;
    } catch (error) {
        return null;
    }
}

module.exports = getTaskDashboardState;
