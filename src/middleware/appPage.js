'use strict';
/**
 * The web app's built files, and its one page, dist/index.html, which every address of the app answers with (ADR
 * brain-home/0004); and the older pages in public/, which have a page file each.
 *
 *   appFiles(dist)                  the files of the build, as express.static serves them
 *   brainPages(dist, session)       on a brain, the app's page at /index.html, public/'s .html files, and /favicon.ico.
 *                                   It stands above the static folders and below the read gate, and runs `session`,
 *                                   the app's own session step, for those files
 *   sendAppPage(file, req, res)     the page, for the catch-all route, which stands below the session
 *   sendOlderPage(file, req, res, done)   a page of public/, for the routes that know the older pages by name, which stand
 *                                   below it too. done gets the error when the file can't be sent, as res.sendFile's
 *                                   callback does
 *   getsOlderPages(req)             whether a brain serves this caller its older pages
 *   sendNotFound(res)               the plain answer for a page that isn't there
 *
 * A brain keeps the older pages it links to, those of src/lib/brainOlderPages.js, for its owner and its admins (ADR
 * brain-home/0008). Which file a request leads to decides, not how its address is spelled. Any other .html file of public/
 * is not found on a brain, for every caller.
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
const { promisify } = require('util');
const express = require('express');
const { isV2 } = require('../lib/installedFirmware');
const { BRAIN_ICON, withBrainMark, withBrainTab, withOlderPageDress } = require('../lib/brainHome');
const { KEPT_PAGES, KEPT_PIECES } = require('../lib/brainOlderPages');

const OLDER = path.join(__dirname, '../../public');
const PIECES = path.join(__dirname, 'brainPieces');
const realpath = promisify(fs.realpath.native);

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

/** A path below a static folder, read as express.static reads it; null when it can't be read. */
function pathInFolder(pathname) {
  try {
    return path.posix.normalize(`./${decodeURIComponent(pathname)}`);
  } catch {
    return null;
  }
}

/**
 * The .html file below `folder` that a path leads to, as its path from there: the file itself, or the index.html of the
 * folder the path names. null when it leads to none. The disk says which file it is, so that one file has one name here
 * however the path is spelled.
 */
async function pageFileAt(folder, pathname) {
  const at = pathInFolder(pathname);
  if (at === null) return null;
  for (const end of ['', 'index.html']) {
    const file = await realpath(path.resolve(folder, at, end)).then((real) => path.relative(folder, real), () => null);
    if (file && /\.html$/i.test(file) && !file.startsWith('..')) return file;
  }
  return null;
}

/**
 * What the static folders would send as it is: the .html files of public/, which src/app.js serves at /, /control and
 * /legacy, and the app's own page at /index.html. `session` is the app's session step, which is mounted further down.
 */
function brainPages(dist, session) {
  if (!isV2()) return (req, res, next) => next();
  const older = fs.realpathSync(OLDER);
  return function brainPage(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    // What a browser asks for on its own, for an answer that names no icon.
    if (req.path === '/favicon.ico') return res.redirect(BRAIN_ICON);
    if (pathInFolder(req.path) === 'index.html') return sendBrainPage(path.join(dist, 'index.html'), withBrainTab, res, next);
    // A path can start with a folder's own address and lead out of it again, so both readings count.
    const readings = [req.path, req.path.replace(/^\/(?:control|legacy)(?=\/)/i, '')];
    return Promise.all(readings.map((p) => pageFileAt(older, p))).then((files) => {
      const file = files.find(Boolean);
      if (!file) return next();
      // Here, a session that can't be loaded is nobody's.
      return session(req, res, () => sendKeptPage(file, req, res, next));
    }).catch(next);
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

/** Who gets the older pages of a brain: its owner and its admins. They are for running it. */
function getsOlderPages(req) {
  return isToldOfTheBrain(req);
}

/**
 * A page that isn't there. On a brain the owner can get a page where someone else gets this, so every one of these answers is
 * kept from shared caches and asked for again, whatever was asked for.
 */
function sendNotFound(res) {
  if (isV2()) res.set('Cache-Control', 'private, no-cache');
  res.status(404).type('text/plain').send('Not found\n');
}

/**
 * A brain's answer for one .html file of public/, by the file's path from there. Whoever doesn't get the older pages gets one
 * answer for all of them, so it doesn't say which are kept.
 */
function sendKeptPage(file, req, res, done) {
  const addresses = KEPT_PAGES.get(file);
  if (!getsOlderPages(req) || !(addresses || KEPT_PIECES.has(file))) return sendNotFound(res);
  const from = path.join(OLDER, file);
  if (!addresses) {
    const own = KEPT_PIECES.get(file);
    return sendBrainPage(own ? path.join(PIECES, own) : from, (html) => html, res, () => sendNotFound(res));
  }
  if (addresses.includes(req.path)) return sendBrainPage(from, withOlderPageDress, res, () => res.sendFile(from, done));
  // The address is the list's, and only the query is the caller's.
  res.set('Cache-Control', 'private, no-cache');
  return res.redirect(302, addresses[0] + (req._parsedUrl.search || ''));
}

function sendOlderPage(file, req, res, done) {
  if (!isV2()) return res.sendFile(file, done);
  return sendKeptPage(path.relative(OLDER, file), req, res, done);
}

module.exports = { appFiles, brainPages, getsOlderPages, sendAppPage, sendNotFound, sendOlderPage };
