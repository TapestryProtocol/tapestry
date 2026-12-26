'use strict';
/**
 * End-to-end POST /api/firmware/install with firmware safety on (ADR firmware-safety-switch/0006): the install that
 * restores an edited graph with undoFirmwareEdits (FI3), and one with no installed-firmware record (FI5). Both start
 * from a graph made by `lifecycle seed-firmware` instead of a full install. Stack-free. The cases are in
 * test/helpers/firmwareInstallCases.js.
 */

const { installSuite } = require('./helpers/firmwareInstallCases');

module.exports = { run: installSuite(__filename, ['FI3', 'FI5']) };
