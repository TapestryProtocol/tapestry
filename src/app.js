'use strict';
/**
 * The app: every middleware, static folder, page and API route of one instance, in the order a request meets them.
 *
 * buildApp(parts) makes it from what it is given. It opens no port, connects to nothing and installs no signal handler;
 * bin/control-panel.js does those, and a test can build the same app with a session store of its own.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const WebSocket = require('ws');
const { useWebSocketImplementation } = require('nostr-tools/pool');
const { authMiddleware } = require('./middleware/auth');
const { appFiles, brainPages, sendAppPage, sendOlderPage } = require('./middleware/appPage');
const { loadSession } = require('./middleware/loadSession');
const { atStart: passkeysAtStart } = require('./lib/passkeys');
const { ownOrigin } = require('./middleware/ownOrigin');
const { readAccessGate } = require('./middleware/readAccessGate');
const { SecureSessionStore } = require('./middleware/secureSessionStore');
const { isOwnOrigin, secureCookieOn } = require('./lib/instance-access');
const { isPublic } = require('./lib/readAccess');
const { dataPath } = require('./lib/instance-paths');
const { isV2 } = require('./lib/installedFirmware');
const { BRAIN_ICON } = require('./lib/brainHome');
// Loaded before the API modules, which open WebSockets.
require('websocket-polyfill');

useWebSocketImplementation(WebSocket);

// Import API modules
const api = require('./api');
const passkeys = require('./api/auth/passkeys');

// Import centralized configuration utility
const { getConfigFromFile } = require('./utils/config');
const {
    buildSecurityTxt, buildRobotsTxt, isBlockedProbePath, buildLlmsTxt, LLMS_TXT_PATH,
    INFORMATION_FOR_AGENTS_PATH, readInformationForAgents,
} = require('./utils/siteTrust');

// Helper function to serve HTML files
function serveHtmlFile(filename, req, res) {
    console.log(`[SERVER] Attempting to serve file: ${filename}`);
    
    try {
        // Build all possible file paths to check
        const customersPath = path.join(__dirname, '../public/pages/customers', filename);
        const managePath = path.join(__dirname, '../public/pages/manage', filename);
        const pagesPath = path.join(__dirname, '../public/pages', filename);
        const originalPath = path.join(__dirname, '../public', filename);
        
        console.log(`[SERVER] Checking paths:
            Pages path: ${pagesPath}
            Original path: ${originalPath}`);
        
        // Check if files exist
        const customersExists = fs.existsSync(customersPath);
        const manageExists = fs.existsSync(managePath);
        const pagesExists = fs.existsSync(pagesPath);
        const originalExists = fs.existsSync(originalPath);
        
        console.log(`[SERVER] File existence:
            In customers directory: ${customersExists}
            In manage directory: ${manageExists}
            In pages directory: ${pagesExists}
            In original directory: ${originalExists}`);
        
        // Determine which file to serve
        if (customersExists) {
            console.log(`[SERVER] Serving from customers directory: ${customersPath}`);
            sendOlderPage(customersPath, req, res);
        } else if (manageExists) {
            console.log(`[SERVER] Serving from manage directory: ${managePath}`);
            sendOlderPage(managePath, req, res);
        } else if (pagesExists) {
            console.log(`[SERVER] Serving from pages directory: ${pagesPath}`);
            sendOlderPage(pagesPath, req, res);
        } else if (originalExists) {
            console.log(`[SERVER] Serving from original directory: ${originalPath}`);
            sendOlderPage(originalPath, req, res);
        } else {
            console.log(`[SERVER] File not found in either location: ${filename}`);
            res.status(404).send(`File not found: ${filename}<br>
                Checked pages path: ${pagesPath}<br>
                Checked original path: ${originalPath}`);
        }
    } catch (error) {
        console.error(`[SERVER] Error serving HTML file: ${error.message}`);
        res.status(500).send(`Internal server error: ${error.message}`);
    }
}

/**
 * The express-session options, made here and nowhere else: the app's session and the gate's own instance both use them
 * (ADR security-auth-exposure/0014 Decision 6).
 *
 * With TAPESTRY_SECURE_COOKIE=on the cookie is Secure, and the session's own `proxy` option reads X-Forwarded-Proto for
 * the one question of whether a request arrived over HTTPS. A stored session whose cookie is not Secure is then no
 * session. Express's `trust proxy` stays off, so req.ip is still the address of the socket's other end, which the
 * local-caller rule needs.
 */
function sessionOptionsFor({ sessionStore, useHTTPS }) {
    const keptToHttps = secureCookieOn();
    return {
        // The store is the caller's: bin/control-panel.js gives a Redis-backed one, so sessions survive Docker rebuilds.
        store: keptToHttps ? new SecureSessionStore(sessionStore) : sessionStore,
        secret: getConfigFromFile('SESSION_SECRET', 'brainstorm-default-session-secret-please-change-in-production'),
        resave: false,
        saveUninitialized: false,
        ...(keptToHttps ? { proxy: true } : {}),
        cookie: {
            secure: useHTTPS || keptToHttps,
            maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
            sameSite: 'lax',
        },
    };
}

/**
 * Build the app.
 * @param {object} parts
 * @param {object} parts.sessionStore        an express-session store; required
 * @param {boolean} [parts.useHTTPS]         whether this server ends TLS itself, which marks the session cookie Secure; false unless
 *                                           given
 * @param {Function} [parts.beforeRegister]  awaited just before the API routes are registered
 * @param {Function} [parts.afterRegister]   given the app and awaited just after them, before the 404 rule and the page
 *                                           catch-all, so a route it adds is reached
 * @returns {Promise<object>} the Express app
 */
async function buildApp({ sessionStore, useHTTPS = false, beforeRegister, afterRegister } = {}) {
    if (!sessionStore) throw new Error('buildApp needs a sessionStore');

    const app = express();

    // Middleware
    // First, before anything can read a cookie: a request from another origin has no session.
    app.use(ownOrigin);

    // Before any session is loaded: those of passkeys that don't count now end for good (ADR security-auth-exposure/0016
    // Decision 6).
    passkeysAtStart();

    const sessionOptions = sessionOptionsFor({ sessionStore, useHTTPS });

    // Second, above everything that can answer: on a private brain only the owner, an admin and a local caller go on
    // (ADR security-auth-exposure/0012 Decision 4).
    app.use(readAccessGate(sessionOptions));

    // CORS: any origin may read what a visitor may, and only the instance's own may send credentials (ADR
    // security-auth-exposure/0011 Decision 4).
    app.use(cors((req, done) => {
        const own = isOwnOrigin(req);
        done(null, {
            origin: own ? true : '*',
            credentials: own,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
        });
    }));

    // The passkey routes read their own bodies, which are small (ADR security-auth-exposure/0016 Decision 12).
    app.use(passkeys.AT, passkeys.passkeyBody());
    app.use(express.json({ limit: '100mb' }));
    app.use(express.urlencoded({ extended: true, limit: '100mb' }));

    // On a brain, the pages the folders below would send as they are, with the brain's tab (ADR brain-home/0007).
    app.use(brainPages(path.join(__dirname, '../dist'), path.join(__dirname, '../public')));

    // Serve React SPA assets (JS, CSS, SVG, fonts) from Vite build output
    app.use(appFiles(path.join(__dirname, '../dist')));

    // Serve static files from the public directory (legacy assets: CSS, JS, images)
    app.use(express.static(path.join(__dirname, '../public'), {
        setHeaders: (res, path, stat) => {
            if (path.endsWith('.css')) {
                console.log('Setting CSS MIME type for:', path);
                res.set('Content-Type', 'text/css');
            } else if (path.endsWith('.js')) {
                console.log('Setting JS MIME type for:', path);
                res.set('Content-Type', 'text/javascript');
            }
        }
    }));

    // Serve static files under /control/ prefix (for nginx-less local/Docker setups)
    app.use('/control', express.static(path.join(__dirname, '../public')));

    // Serve public assets under /legacy/ so relative paths in legacy HTML pages
    // (e.g. ./components/header/header.js, ./css/common.css) resolve correctly.
    app.use('/legacy', express.static(path.join(__dirname, '../public')));

    // Serve generated assistant composite avatars (ta-avatar #3, ADR 0003).
    // This is the only directory that is BOTH persisted (the tapestry-data volume at
    // /var/lib/brainstorm, docker-compose.yml) and web-served — a published kind 0
    // names a URL here, so it must survive redeploys and be fetchable without auth.
    // It is <data folder>/generated, the folder read once here, at start (ADR
    // graph-operations-first-slice/0068 Decision 3).
    // Only the owner-gated upload writes here, under server-generated content-hash
    // filenames, so a caller cannot choose a path. No directory index.
    app.use('/generated', express.static(dataPath('generated'), {
        index: false,
        fallthrough: true,
        maxAge: '7d',
    }));

    // Serve Chart.js from node_modules
    app.use('/libs/chart.js', express.static(path.join(__dirname, '../node_modules/chart.js/dist')));
    app.use('/libs/chartjs-adapter-date-fns', express.static(path.join(__dirname, '../node_modules/chartjs-adapter-date-fns/dist')));

    // Site trust signals (story site-trust-signals/1, ADR 0036).
    //
    // Three well-known documents that state who operates this deployment, whether
    // it should be indexed, and (llms.txt) what to read next. Registered here
    // deliberately: after the static middleware above, and BEFORE the session
    // middleware below, so that scanners, crawlers, and agents fetching them do
    // not mint a Redis session on every request.
    //
    // security.txt and robots.txt cannot be plain files under public/ — express.static
    // ignores dotfile paths by default, so /.well-known/* would never be served.
    // Rendering them also lets Canonical name the actual deployment instead of a
    // hardcoded host. llms.txt has no dotfile problem, but stays here too (story
    // llms-txt #1, ADR llms-txt/0001) so one module and one registration block
    // owns every well-known root document, rather than splitting them across a
    // static file and this file. The information-for-agents briefing joins them
    // for the same reason (story information-for-agents #1, ADR
    // information-for-agents/0001).
    app.get('/.well-known/security.txt', (req, res) => {
        res.set('Content-Type', 'text/plain; charset=utf-8');
        res.send(buildSecurityTxt({ domain: process.env.DOMAIN_NAME }));
    });

    app.get('/robots.txt', (req, res) => {
        res.set('Content-Type', 'text/plain; charset=utf-8');
        res.send(buildRobotsTxt({ allowIndexing: process.env.ALLOW_INDEXING === 'true', closed: !isPublic() }));
    });

    // Placement is load-bearing, identically to the two routes above: `.txt` is a
    // blocked extension in isBlockedProbePath's BLOCKED_EXTENSIONS, so this MUST
    // be registered before the honest-404 deny-rule middleware below, or it 404s
    // itself (verified: isBlockedProbePath('/llms.txt') === true, same as
    // '/robots.txt' — see ADR llms-txt/0001).
    app.get(LLMS_TXT_PATH, (req, res) => {
        res.set('Content-Type', 'text/plain; charset=utf-8');
        res.send(buildLlmsTxt({ domain: process.env.DOMAIN_NAME }));
    });

    // The information-for-agents briefing, read from docs/information-for-agents.md.
    // Served as text/plain (like llms.txt and raw.githubusercontent.com) so every
    // browser shows it inline; some download text/markdown. Placement matters in a
    // different way from the .txt routes: `.md` is NOT a blocked extension, so a
    // missing or late route would not 404 — the request would fall through to the
    // SPA catch-all below and return the empty HTML shell with a 200.
    app.get(INFORMATION_FOR_AGENTS_PATH, async (req, res) => {
        try {
            const body = await readInformationForAgents();
            res.set('Content-Type', 'text/plain; charset=utf-8');
            res.send(body);
        } catch (err) {
            console.error('information-for-agents.md: could not read the briefing:', err.message);
            res.status(500).type('text/plain').send('The briefing is temporarily unavailable.\n');
        }
    });

    // Session middleware. It skips a request whose session the gate has read.
    app.use(loadSession(sessionOptions));

    // Legacy Brainstorm pages — served under /legacy/
    app.get('/legacy', (req, res) => {
        serveHtmlFile('index.html', req, res);
    });
    app.get('/legacy/:filename.html', (req, res) => {
        const filename = req.params.filename + '.html';
        console.log(`[SERVER] Legacy route hit: /legacy/${filename}`);
        serveHtmlFile(filename, req, res);
    });

    // Redirect bare /*.html requests to /legacy/*.html so internal links in
    // legacy HTML pages work without modification. Preserves query string.
    // Use 302 (not 301) — browsers cache 301 redirects permanently, which
    // causes query-string parameters to be lost on subsequent requests.
    app.get('/:filename.html', (req, res) => {
        const qs = req._parsedUrl.search || '';
        res.redirect(302, `/legacy/${req.params.filename}.html${qs}`);
    });

    // Swagger UI — serve OpenAPI docs at /docs (before auth so docs are public). The document is the YAML plus each graph
    // operation's entry, made from its declaration (ADR graph-operations-foundation/0001 Decision 6).
    const swaggerUi = require('swagger-ui-express');
    const yaml = require('js-yaml');
    const openapiSpec = require('./operations/openapi').withOperationDocs(yaml.load(fs.readFileSync(path.join(__dirname, 'api/openapi.yaml'), 'utf8')));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, {
      customSiteTitle: 'Tapestry API Docs',
      ...(isV2() ? { customfavIcon: BRAIN_ICON } : {}),
    }));

    // Apply auth middleware
    app.use(authMiddleware);

    // Register API modules (async — loads TA key from secure storage)
    if (beforeRegister) await beforeRegister();
    await api.register(app);
    if (afterRegister) await afterRegister(app);

    // Honest 404s (story site-trust-signals/1, ADR 0036). Probe and asset-shaped
    // paths must not fall through to the SPA shell — a host that answers 200 to
    // /.env, /wp-login.php, and /robots.txt reads to a reputation scanner as a
    // parked or cloned site, which is how this estate ended up on a blocklist.
    //
    // Placement is load-bearing: AFTER every express.static registration (so real
    // assets are served before this runs) and BEFORE the catch-all below (or the
    // catch-all swallows every probe path first and this becomes dead code).
    app.use((req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        if (!isBlockedProbePath(req.path)) return next();
        res.status(404);
        res.set('Content-Type', 'text/plain; charset=utf-8');
        res.send('Not found\n');
    });

    // SPA catch-all: any route that didn't match a static file, API endpoint, or legacy page
    // gets served the React app's index.html so client-side routing works on refresh.
    app.get('*', (req, res, next) => {
        // Don't catch API routes (already handled above)
        if (req.path.startsWith('/api/')) return next();
        sendAppPage(path.join(__dirname, '../dist/index.html'), req, res);
    });

    return app;
}

module.exports = { buildApp };
