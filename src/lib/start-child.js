'use strict';
/**
 * spawn, for code that listens for a child's 'error' event (ADR security-auth-exposure/0008). Node's spawn throws at
 * once, rather than emitting 'error', when it refuses its arguments (a null byte, say), and its message quotes the whole
 * command. Thrown inside a Promise executor, that is an unhandled rejection whose text reaches the logs.
 *
 *   startChild(command, args, options, label)
 *     the child spawn gives; when spawn throws, a stand-in with stdout and stderr that emits 'error' on the next tick,
 *     with a fixed message naming the label and the reason. The throw is logged with logFailure.
 */

const { EventEmitter } = require('events');
const { logFailure } = require('./answer-failure');

function startChild(command, args, options, label = 'child process') {
  try {
    return require('child_process').spawn(command, args, options);
  } catch (err) {
    const reason = logFailure(label, err);
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdin = null;
    child.pid = undefined;
    child.killed = false;
    child.kill = () => false;
    process.nextTick(() => child.emit('error', new Error(`${label} could not start (${reason})`)));
    return child;
  }
}

module.exports = { startChild };
