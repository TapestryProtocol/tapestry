'use strict';
/**
 * The web app's built files, and its one page, dist/index.html, which every address of the app answers with (ADR
 * brain-home/0004).
 *
 *   appFiles(dist)                  the files of the build, as express.static serves them
 *   sendAppPage(file, req, res)     the page, for the catch-all route, which stands below the session
 *   sendOlderPage(file, req, res)   a page of public/pages/, for the /legacy routes, which stand below it too
 *
 * On a brain, its owner and its admins get the page with one line more, the mark of src/lib/brainHome.js, so the app
 * knows what it is before it draws, and with the brain's icon for the tab (ADR brain-home/0006). Anyone else, and everyone
 * on an install that isn't a brain, gets the file as it was built: whoever isn't told by the mark can't tell from its
 * absence either.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const { isV2 } = require('../lib/installedFirmware');
const { withBrainMark } = require('../lib/brainHome');

function appFiles(dist) {
  return express.static(dist, {
    // The static folder answers `/` with its index.html before there is a session. On a brain `/` goes on to the
    // catch-all, as every other address of the app does.
    index: isV2() ? false : 'index.html',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.css')) res.set('Content-Type', 'text/css');
      else if (filePath.endsWith('.js')) res.set('Content-Type', 'text/javascript');
    },
  });
}

/** Whether this caller is told that the install is a brain. A session that can't be judged is nobody's. */
function isToldOfTheBrain(req) {
  try {
    return isV2() && require('./auth').isOwnerOrAdmin(req) === true;
  } catch {
    return false;
  }
}

function sendAppPage(file, req, res) {
  if (!isToldOfTheBrain(req)) return res.sendFile(file);
  return fs.readFile(file, 'utf8', (err, html) => {
    const marked = err ? null : withBrainMark(html);
    if (!marked) return res.sendFile(file);
    // This one is the caller's own: no shared cache keeps it, and the browser asks again each time.
    res.set('Cache-Control', 'private, no-cache');
    return res.type('html').send(marked);
  });
}

// The older pages the app links to. A brain's own icon goes on these; the other older pages are sent as they are.
const LINKED_OLDER_PAGES = Object.freeze(['index.html', 'manage-administrators.html', 'task.html']);

function sendOlderPage(file, req, res) {
  return LINKED_OLDER_PAGES.includes(path.basename(file)) ? sendAppPage(file, req, res) : res.sendFile(file);
}

module.exports = { appFiles, sendAppPage, sendOlderPage, LINKED_OLDER_PAGES };
