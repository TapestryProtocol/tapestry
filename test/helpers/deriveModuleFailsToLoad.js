'use strict';
/**
 * A preload for the operations harness (spec.preload) under which src/lib/tapestry-derive.js cannot be loaded: every
 * require of it throws, as a module that breaks at load would. Written for story firmware-from-file #4 (ADR
 * firmware-from-file/0003 Decision 2: "If require('../../../lib/tapestry-derive') itself throws, every listed node goes
 * into notRebuilt with outcome failed and the error as why"). Only the operations that load the derive step lazily, after
 * their commit, meet it; the harness and the catalog load without it.
 */

const path = require('path');
const Module = require('module');

const DERIVE = path.join(path.resolve(__dirname, '..', '..'), 'src/lib/tapestry-derive.js');
const load = Module._load;
Module._load = function loadWithoutDerive(request, parent, isMain) {
  if (typeof request === 'string' && request.includes('tapestry-derive')) {
    let file = null;
    try { file = Module._resolveFilename(request, parent, isMain); } catch { file = null; }
    if (file === DERIVE) throw new Error('the test made src/lib/tapestry-derive.js fail to load (test/helpers/deriveModuleFailsToLoad.js)');
  }
  return load.apply(this, arguments);
};

module.exports = {};
