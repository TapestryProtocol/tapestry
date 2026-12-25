'use strict';
/**
 * End-to-end POST /api/firmware/install with firmware safety on (ADR firmware-safety-switch/0006): the install over an
 * empty graph (FI1), over an edited one with keepFirmwareEdits (FI4), and what a child past its time limit reports
 * (FI6). Stack-free. The cases are in test/helpers/firmwareInstallCases.js.
 */

const { installSuite } = require('./helpers/firmwareInstallCases');

module.exports = { run: installSuite(__filename, ['FI1', 'FI4', 'FI6']) };
