'use strict';
/**
 * The ports (ADR graph-operations-first-slice/0071 Decision 4, story 71 AC4).
 *
 * Before `up` starts anything it listens on each port at 127.0.0.1 and closes it again. The check is a courtesy: a port
 * taken between the check and the start fails in Docker or in the server's listen, and `up` cleans up as for any
 * failed step.
 */

const net = require('net');
const { PORT_FLAGS } = require('./args');

/** Whether `port` can be listened on at 127.0.0.1 now. */
function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen({ port, host: '127.0.0.1', exclusive: true }, () => s.close(() => resolve(true)));
  });
}

/** null when every port is free, else the refusal, naming the first port taken and its flag. */
async function portsProblem(ports, isFree = portFree) {
  for (const role of ['server', 'bolt', 'redis']) {
    if (!(await isFree(ports[role]))) return `port ${ports[role]} (${PORT_FLAGS[role]}) is taken on 127.0.0.1; free it or give ${PORT_FLAGS[role]} another`;
  }
  return null;
}

module.exports = { portFree, portsProblem };
