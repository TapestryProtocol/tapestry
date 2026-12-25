'use strict';
/**
 * End-to-end POST /api/firmware/install with firmware safety on (ADR firmware-safety-switch/0006): the install again over
 * an installed graph (FI2). Stack-free. The cases are in test/helpers/firmwareInstallCases.js.
 */

const { installSuite } = require('./helpers/firmwareInstallCases');

module.exports = { run: installSuite(__filename, ['FI2']) };
