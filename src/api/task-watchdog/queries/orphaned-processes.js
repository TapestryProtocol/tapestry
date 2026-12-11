const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { processLabel, LABELS } = require('../../../lib/process-label');
const { logFailure, answerFailure } = require('../../../lib/answer-failure');

const execFileAsync = promisify(execFile);

// The processes this read reports: every labelled one. A process not tracked by a task is suspicious when it is one
// the task queue starts (a Brainstorm script, a Neo4j client or Neo4j itself), as the read has always counted them.
const REPORTED = new Set(LABELS.filter((l) => l !== 'other'));
const SUSPICIOUS = new Set(LABELS.filter((l) => l !== 'other' && l !== 'strfry'));

/**
 * The running processes, each with a label and never its arguments (ADR security-auth-exposure/0008 Decision 7).
 * Started without a shell; the lines are filtered here.
 */
async function readProcesses() {
    const { stdout } = await execFileAsync('ps', ['-eo', 'user=,pid=,pcpu=,pmem=,args='], { maxBuffer: 16 * 1024 * 1024 });
    const out = [];
    for (const line of String(stdout).split('\n')) {
        const parts = line.trim().split(/\s+/);
        if (parts.length < 5) continue;
        const label = processLabel(parts.slice(4));
        if (!REPORTED.has(label)) continue;
        out.push({ user: parts[0], pid: parts[1], cpu: parts[2], mem: parts[3], command: label });
    }
    return out;
}

/**
 * Orphaned Processes Handler
 * Returns information about processes that may be orphaned (parent task died but process still running)
 */
async function handleOrphanedProcesses(req, res) {
    try {
        const eventsLogPath = path.join(process.env.BRAINSTORM_LOG_DIR || '/var/log/brainstorm', 'taskQueue', 'events.jsonl');
        
        if (!fs.existsSync(eventsLogPath)) {
            return res.json({
                timestamp: new Date().toISOString(),
                status: 'success',
                data: {
                    orphanedProcesses: [],
                    totalOrphanedProcesses: 0,
                    suspiciousProcesses: []
                },
                metadata: {
                    dataSource: 'events.jsonl',
                    lastUpdated: new Date().toISOString(),
                    recordCount: 0
                }
            });
        }

        // Read and parse events log
        const eventsData = fs.readFileSync(eventsLogPath, 'utf8');
        const events = eventsData.trim().split('\n')
            .filter(line => line.trim())
            .map(line => {
                try {
                    return JSON.parse(line);
                } catch (e) {
                    return null;
                }
            })
            .filter(event => event !== null);

        // Get recent events (last 24 hours)
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentEvents = events.filter(event => {
            const eventTime = new Date(event.timestamp);
            return eventTime > twentyFourHoursAgo;
        });

        // Extract PIDs from events
        const trackedPids = new Set();
        const pidToTaskMap = new Map();
        const taskEndEvents = new Set();

        recentEvents.forEach(event => {
            // Extract PID from various event types
            let pid = null;
            if (event.metadata) {
                pid = event.metadata.pid || event.metadata.child_pid || event.metadata.neo4j_pid;
            }

            if (pid) {
                trackedPids.add(pid.toString());
                pidToTaskMap.set(pid.toString(), {
                    taskName: event.taskName,
                    target: event.target,
                    eventType: event.eventType,
                    timestamp: event.timestamp
                });
            }

            // Track task completion events
            if (event.eventType === 'TASK_END' || event.eventType === 'TASK_ERROR') {
                taskEndEvents.add(`${event.taskName}_${event.target}`);
            }
        });

        // Get currently running processes
        let runningProcesses = [];
        try {
            runningProcesses = await readProcesses();
        } catch (error) {
            logFailure('orphaned processes read', error);
        }

        // Identify potentially orphaned processes
        const orphanedProcesses = [];
        const suspiciousProcesses = [];

        runningProcesses.forEach(proc => {
            const pid = proc.pid;
            const taskInfo = pidToTaskMap.get(pid);
            
            if (taskInfo) {
                // Check if the task that started this process has ended
                const taskKey = `${taskInfo.taskName}_${taskInfo.target}`;
                if (taskEndEvents.has(taskKey)) {
                    // Task ended but process still running - potentially orphaned
                    orphanedProcesses.push({
                        pid: pid,
                        taskName: taskInfo.taskName,
                        target: taskInfo.target,
                        command: proc.command,
                        startTime: taskInfo.timestamp,
                        cpu: proc.cpu,
                        memory: proc.mem,
                        status: 'orphaned',
                        severity: 'warning',
                        actions: [
                            'Verify process is actually orphaned',
                            'Check if process can be safely terminated',
                            'Kill process if confirmed orphaned'
                        ]
                    });
                }
            } else {
                // Process not tracked in events - suspicious
                if (SUSPICIOUS.has(proc.command)) {

                    suspiciousProcesses.push({
                        pid: pid,
                        command: proc.command,
                        cpu: proc.cpu,
                        memory: proc.mem,
                        user: proc.user,
                        status: 'suspicious',
                        severity: 'info',
                        reason: 'Process not tracked in recent events',
                        actions: [
                            'Investigate process origin',
                            'Check if process is legitimate',
                            'Monitor process behavior'
                        ]
                    });
                }
            }
        });

        // Get additional system information
        let systemLoad = 'unknown';
        try {
            const { stdout: loadOutput } = await execFileAsync('uptime', []);
            const loadMatch = String(loadOutput).match(/load averages?: ([\d.]+)/);
            if (loadMatch) {
                systemLoad = parseFloat(loadMatch[1]);
            }
        } catch (error) {
            logFailure('system load read', error);
        }

        const responseData = {
            orphanedProcesses,
            totalOrphanedProcesses: orphanedProcesses.length,
            suspiciousProcesses,
            totalSuspiciousProcesses: suspiciousProcesses.length,
            systemInfo: {
                totalTrackedPids: trackedPids.size,
                totalRunningProcesses: runningProcesses.length,
                systemLoad,
                analysisTimeframe: '24 hours'
            }
        };

        res.json({
            timestamp: new Date().toISOString(),
            status: 'success',
            data: responseData,
            metadata: {
                dataSource: 'events.jsonl + ps command',
                lastUpdated: new Date().toISOString(),
                recordCount: orphanedProcesses.length + suspiciousProcesses.length
            }
        });

    } catch (error) {
        answerFailure(res, error, {
            label: 'orphaned processes',
            body: (reason) => ({
                timestamp: new Date().toISOString(),
                status: 'error',
                error: 'Failed to get orphaned processes',
                message: reason
            })
        });
    }
}

module.exports = { handleOrphanedProcesses };
