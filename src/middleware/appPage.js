'use strict';
/**
 * The web app's built files, and its one page, dist/index.html, which every address of the app answers with (ADR
 * brain-home/0004); and the older pages in public/, which have a page file each.
 *
 *   appFiles(dist)                  the files of the build, as express.static serves them
 *   brainPages(dist, older)         on a brain, the pages the static folders would answer with, with the brain's tab, and
 *                                   /favicon.ico. It stands above the folders and below the read gate
 *   sendAppPage(file, req, res)     the page, for the catch-all route, which stands below the session
 *   sendOlderPage(file, req, res, done)   a page of public/pages/, for the /legacy routes, which stand below it too. done
 *                                   gets the error when the file can't be sent, as res.sendFile's callback does
 *
 * On a brain every page has the Tapestry mark for its icon and no title that says Brainstorm, whoever asks (ADR
 * brain-home/0007). So a visitor who isn't signed in can tell from the tab that this install is a brain, on a private one
 * too, by its sign-in page. The tab is the same on every brain: it says nothing of whose it is, what it is called or how it
 * looks. Only the owner and the admins also get the mark of src/lib/brainHome.js, a line by which the app knows what it is
 * before it draws; to anyone else a page without that line says nothing more. An install that isn't a brain sends every
 * page as the file is.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const { isV2 } = require('../lib/installedFirmware');
const { BRAIN_ICON, withBrainMark, withBrainTab } = require('../lib/brainHome');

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

/** Every .html file below a folder, as paths from it, without the dotfiles that express.static doesn't serve. */
function pageFiles(folder, at = '') {
  return fs.readdirSync(path.join(folder, at), { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => {
    const file = path.posix.join(at, e.name);
    if (e.isDirectory()) return pageFiles(folder, file);
    return e.name.endsWith('.html') ? [file] : [];
  });
}

/** A path below a static folder, read as express.static reads it; null when it can't be read. */
function pathInFolder(pathname) {
  try {
    return path.posix.normalize(`./${decodeURIComponent(pathname)}`);
  } catch {
    return null;
  }
}

/**
 * The pages the static folders would send as they are: those of `older`, which src/app.js serves at /, /control and
 * /legacy, and the app's own page at /index.html. Only a file found at the start is ever read, so no path leads out of the
 * folder. There is no session here, so nobody gets the mark, as nobody did.
 */
function brainPages(dist, older) {
  if (!isV2()) return (req, res, next) => next();
  const pages = new Map();
  for (const at of pageFiles(older)) {
    pages.set(at, path.join(older, at));
    if (path.posix.basename(at) === 'index.html') pages.set(at.slice(0, -'index.html'.length), path.join(older, at));
  }
  return function brainPage(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    // What a browser asks for on its own, for an answer that names no icon.
    if (req.path === '/favicon.ico') return res.redirect(BRAIN_ICON);
    const file = pathInFolder(req.path) === 'index.html'
      ? path.join(dist, 'index.html')
      : pages.get(pathInFolder(req.path.replace(/^\/(?:control|legacy)(?=\/)/i, '')));
    return file ? sendBrainPage(file, withBrainTab, res, next) : next();
  };
}

/** Whether this caller is told by the mark that the install is a brain. A session that can't be judged is nobody's. */
function isToldOfTheBrain(req) {
  try {
    return require('./auth').isOwnerOrAdmin(req) === true;
  } catch {
    return false;
  }
}

/** Sends a page file as `dress` changes it. `asItIs` answers when there is nothing to change or no file. */
function sendBrainPage(file, dress, res, asItIs) {
  return fs.readFile(file, 'utf8', (err, html) => {
    const page = err ? null : dress(html);
    if (page === null) return asItIs();
    // It differs from the file, and the owner's from everyone else's: no shared cache keeps it, and the browser asks again
    // each time. Express gives each its own ETag.
    res.set('Cache-Control', 'private, no-cache');
    return res.type('html').send(page);
  });
}

function sendAppPage(file, req, res, done) {
  if (!isV2()) return res.sendFile(file, done);
  return sendBrainPage(file, isToldOfTheBrain(req) ? withBrainMark : withBrainTab, res, () => res.sendFile(file, done));
}

// The older pages the app links to. The owner and the admins get the mark on these; on the others nobody does.
const LINKED_OLDER_PAGES = Object.freeze(['index.html', 'manage-administrators.html', 'task.html']);

function sendOlderPage(file, req, res, done) {
  if (!isV2()) return res.sendFile(file, done);
  if (LINKED_OLDER_PAGES.includes(path.basename(file))) return sendAppPage(file, req, res, done);
  return sendBrainPage(file, withBrainTab, res, () => res.sendFile(file, done));
}

module.exports = { appFiles, brainPages, sendAppPage, sendOlderPage, LINKED_OLDER_PAGES };
