/**
 * Brainstorm authentication API endpoints
 * Provides handlers for user authentication and session management
 */

const crypto = require('crypto');
const fs = require('fs');
const { getConfigFromFile, getAdminPubkeys } = require('../utils/config');
const CustomerManager = require('../utils/customerManager');
const { resolveRouteAccess, matchesRoute } = require('./routeAccess');
const { isDirectLocal, isOwnOrigin, secureCookieOn, arrivedOverHttps } = require('../lib/instance-access');
const { answerFailure } = require('../lib/answer-failure');
const { isOn: passkeysOn } = require('../lib/passkeys/setting');

// ── Signed-challenge verification (ADR security-auth-exposure/0003) ──
// Loaded by name (ADR graph-operations-first-slice/0068 Decision 1), and resilient: with nostr-tools missing this module
// still loads, and no login verifies.
let _verifyEvent = null;
try { _verifyEvent = require('nostr-tools').verifyEvent; } catch { _verifyEvent = null; }

// Auth-handshake event kinds accepted at login. The React app signs kind 22242; the legacy
// static sign-in pages sign kind 27235. Both are accepted; any other kind is rejected.
const AUTH_EVENT_KINDS = new Set([22242, 27235]);
// Freshness bound on the signed event's created_at — secondary to the single-use, session-
// bound challenge; it only rejects absurdly old / future timestamps.
const AUTH_EVENT_MAX_AGE_S = 600; // ±10 min
// The texts a sign-in signs, as the event's content: the React app's and the command line's, then the legacy static
// sign-in pages' (ADR security-auth-exposure/0018).
const SIGN_IN_TEXTS = Object.freeze(['Tapestry authentication', 'Brainstorm Control Panel Authentication']);

/**
 * Verify a signed login challenge. Returns { ok, reason }.
 * The security property is the conjunction of (a) event.pubkey === the pubkey the challenge was
 * issued for and (b) a valid signature for event.pubkey — together they prove the caller controls
 * the key the challenge was addressed to. verifyEvent runs on a JSON round-trip so a client-attached
 * `verifiedSymbol` cache / getters cannot be trusted.
 */
function verifyLoginEvent(event, { challenge, expectedPubkey }) {
    if (!_verifyEvent) return { ok: false, reason: 'verifier unavailable' };
    if (!event || typeof event !== 'object') return { ok: false, reason: 'no event' };
    if (!AUTH_EVENT_KINDS.has(event.kind)) return { ok: false, reason: 'bad kind' };
    if (event.pubkey !== expectedPubkey) return { ok: false, reason: 'pubkey mismatch' };
    const tag = Array.isArray(event.tags) && event.tags.find(t => Array.isArray(t) && t[0] === 'challenge');
    if (!tag || tag[1] !== challenge) return { ok: false, reason: 'bad challenge' };
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - Number(event.created_at)) > AUTH_EVENT_MAX_AGE_S) return { ok: false, reason: 'stale' };
    let verified = false;
    try { verified = _verifyEvent(JSON.parse(JSON.stringify(event))) === true; } catch { verified = false; }
    return verified ? { ok: true } : { ok: false, reason: 'bad signature' };
}

/**
 * Verify a sign-in: the signed challenge, with one of the sign-in texts as its content, exactly. Returns { ok, reason }.
 * Both sign-in routes ask this. verifyLoginEvent leaves the text to its caller (ADR security-auth-exposure/0018).
 */
function verifySignInEvent(event, expected) {
    const result = verifyLoginEvent(event, expected);
    if (!result.ok || SIGN_IN_TEXTS.includes(event.content)) return result;
    return { ok: false, reason: 'not a sign-in text' };
}

/**
 * On a verified login, regenerate the session (defeat fixation), then set the minimal
 * authenticated shape. Identity (session.pubkey) is established ONLY here. `passkey` is the { n, mark } of the passkey
 * that opened the session, when one did: src/middleware/loadSession.js ends the session once that passkey no longer counts.
 */
function finalizeAuthenticatedSession(req, pubkey, { passkey } = {}) {
    return new Promise((resolve, reject) => {
        req.session.regenerate(err => {
            if (err) return reject(err);
            req.session.authenticated = true;
            req.session.pubkey = pubkey;
            if (passkey !== undefined) req.session.passkey = { n: passkey.n, mark: passkey.mark };
            req.session.save(saveErr => (saveErr ? reject(saveErr) : resolve()));
        });
    });
}

// A key as the handshake takes it. Case is left to the signature check.
const PUBKEY_FORM = /^[0-9a-fA-F]{64}$/;

const HTTPS_REQUIRED = Object.freeze({ success: false, code: 'https-required', error: 'This instance keeps its session only over HTTPS.' });

/**
 * With the session cookie kept to HTTPS, a sign-in request that did not arrive over HTTPS can't be given a session. Each
 * of the four sign-in routes tells it so before it looks at anything else, and nothing is kept or spent (ADR
 * security-auth-exposure/0014 Decision 5). The passkey routes ask it too. Returns whether it answered.
 */
function refusedWithoutHttps(req, res) {
    if (!secureCookieOn() || arrivedOverHttps(req)) return false;
    res.status(400).json(HTTPS_REQUIRED);
    return true;
}

/**
 * The first step of both sign-ins: give the key a challenge to sign. The answer is the same for every key of the right
 * form, whoever it belongs to and whether or not an owner is set (ADR security-auth-exposure/0011 Decision 1), so this
 * never reads who the owner is. It keeps a PENDING claim and never a session identity, which only a verified login sets.
 *
 * A request from another origin has no session (Decision 2), so its claim is not kept: the answer starts no session and
 * sets no cookie.
 */
function startSignIn(req, res) {
    try {
        if (refusedWithoutHttps(req, res)) return undefined;

        const { pubkey } = req.body;

        if (!pubkey) {
            return res.status(400).json({ error: 'Missing pubkey parameter' });
        }
        if (typeof pubkey !== 'string') throw new TypeError('the pubkey is not a string');
        if (!PUBKEY_FORM.test(pubkey)) {
            return res.json({
                authorized: false,
                message: 'Invalid pubkey format. Must be 64-character hex string.'
            });
        }

        const challenge = crypto.randomBytes(32).toString('hex');
        if (isOwnOrigin(req)) req.session.pendingAuth = { pubkey, challenge };
        return res.json({ authorized: true, challenge });
    } catch (error) {
        // A request body of any type gets the same fixed sentence, and no stack (ADR security-auth-exposure/0008).
        return answerFailure(res, error, { label: 'sign-in check', body: { error: 'The sign-in check failed.' } });
    }
}

/**
 * Start the owner's sign-in. Whether the key is the owner's is said by handleAuthLogin, after the signature.
 */
function handleAuthVerify(req, res) {
    return startSignIn(req, res);
}

/**
 * Finish the owner's sign-in: the signature first, then whether the key is the owner's.
 */
async function handleAuthLogin(req, res) {
    try {
        if (refusedWithoutHttps(req, res)) return undefined;

        const { event } = req.body;

        if (!event) {
            return res.status(400).json({ error: 'Missing event parameter' });
        }

        // A challenge must have been issued for this session. The claimed pubkey lives on the
        // PENDING claim — never as session identity, which is established only on a verified login.
        const pending = req.session.pendingAuth;
        if (!pending || !pending.pubkey || !pending.challenge) {
            return res.status(400).json({
                success: false,
                message: 'No active authentication session'
            });
        }

        // Single-use: consume the challenge on EVERY path (success or failure), so a replay of
        // the same challenge finds nothing pending.
        delete req.session.pendingAuth;
        delete req.session.challenge; // legacy field, if any

        const result = verifySignInEvent(event, { challenge: pending.challenge, expectedPubkey: pending.pubkey });
        if (!result.ok) {
            return res.json({
                success: false,
                message: 'Challenge verification failed'
            });
        }

        // The caller holds this key, so the answer may now depend on whose it is. With no owner set, no key passes.
        const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
        if (!ownerPubkey || pending.pubkey !== ownerPubkey) {
            return res.status(403).json({
                success: false,
                message: 'Only the owner can sign in here.'
            });
        }

        // Verified. Regenerate the session (fixation defense), then set identity.
        await finalizeAuthenticatedSession(req, pending.pubkey);

        return res.json({
            success: true,
            message: 'Authentication successful'
        });
    } catch (error) {
        return answerFailure(res, error, { label: 'sign-in of the owner', body: { success: false, message: 'The sign-in failed.' } });
    }
}

/**
 * Handle user logout by destroying session
 */
function handleAuthLogout(req, res) {
    // Destroy the session
    req.session.destroy(err => {
        if (err) {
            console.error('Error destroying session:', err);
            return res.status(500).json({ error: 'Error logging out' });
        }
        
        res.json({ success: true, message: 'Logged out successfully' });
    });
}

/**
 * Get current authentication status
 */
function handleAuthStatus(req, res) {
    const isAuthenticated = req.session && req.session.authenticated === true;
    return res.json({
        authenticated: isAuthenticated,
        pubkey: isAuthenticated ? req.session.pubkey : null,
        ...(passkeysOn() ? { passkeys: true } : {})
    });
}

/**
 * Simple test endpoint to debug configuration access
 * Returns the owner public key directly
 */
function handleAuthTest(req, res) {
    try {
        // Direct config file inspection
        const confFile = '/etc/brainstorm.conf';
        let fileExists = false;
        let fileContents = '';
        
        try {
            if (fs.existsSync(confFile)) {
                fileExists = true;
                fileContents = fs.readFileSync(confFile, 'utf8').substring(0, 100) + '...'; // Just the first 100 chars
            }
        } catch (e) {
            console.error('Error reading config file directly:', e);
        }
        
        // Try to get owner key using our function
        const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
        
        return res.json({
            success: true,
            timestamp: Math.floor(Date.now() / 1000),
            ownerPubkey: ownerPubkey || 'NOT_FOUND',
            configFileExists: fileExists,
            configFilePath: confFile,
            configFilePreview: fileContents
        });
    } catch (error) {
        return answerFailure(res, error, { label: 'auth test', body: { success: false, error: 'The configuration check failed.' } });
    }
}

/**
 * Check if a user is authenticated as the owner or an admin
 * @param {Object} req - Express request object
 * @returns {boolean} True if the user is the owner or admin, false otherwise
 */
function isOwnerOrAdmin(req) {
    if (!req.session || !req.session.authenticated || !req.session.pubkey) {
        return false;
    }
    const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', '');
    if (req.session.pubkey === ownerPubkey) return true;
    const adminPubkeys = getAdminPubkeys();
    return adminPubkeys.includes(req.session.pubkey);
}

/**
 * Whether the request carries the owner's own session: signed in, with the pubkey BRAINSTORM_OWNER_PUBKEY names. Never
 * an admin, and never a direct-local caller with no session (req.localTrusted is the caller's own test). The central
 * check's 'owner-only' branch and queryPost's write test both use it (ADR graph-operations-first-slice/0125 Decision 2).
 * @param {Object} req - Express request object
 * @returns {boolean}
 */
function isOwnerSession(req) {
    if (!req.session || !req.session.authenticated || !req.session.pubkey) return false;
    const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', '');
    return !!ownerPubkey && req.session.pubkey === ownerPubkey;
}

/**
 * Backward-compat alias for isOwnerOrAdmin
 * @param {Object} req - Express request object
 * @returns {boolean}
 */
function isOwner(req) {
    return isOwnerOrAdmin(req);
}


/**
 * Check if a user is authenticated as a customer
 * @param {Object} req - Express request object
 * @returns {Promise<boolean>} True if the user is a customer, false otherwise
 */
async function isCustomer(req) {
    // Check basic authentication first
    if (!req.session || !req.session.authenticated || !req.session.pubkey) {
        return false;
    }

    // Check if user is a customer using CustomerManager
    try {
        const customerManager = new CustomerManager();
        await customerManager.initialize();
        
        // Get customer by pubkey
        const customer = await customerManager.getCustomer(req.session.pubkey);
        
        return customer && customer.status === 'active';
    } catch (error) {
        console.error('Error checking customer status:', error);
        return false;
    }
}


// The customer-or-owner quirk (ADR security-auth-exposure/0005 Decision 2.3), carried unchanged and keyed by the
// registered routes: a signed-in person who is neither the owner's side nor an active customer is refused these three
// reads, which visitors get. Whether to keep that is a product call outside ADR 0005.
const CUSTOMER_OR_OWNER_ROUTES = ['POST /api/neo4j/query', 'GET /api/get-customers', 'GET /api/get-customer'];

function refuse(res, status, error) {
    return res.status(status).json({ success: false, error });
}

/**
 * Authentication middleware — the central access check (ADR security-auth-exposure/0005 Decision 2).
 * Every /api request is resolved against the route table (src/middleware/routeAccess.js): 'public' passes,
 * 'signed-in' needs a session, 'owner' needs the owner or an admin, 'owner-only' needs the owner. A request no entry
 * matches is the owner's side's (fail closed). Direct-local callers are trusted before any of that (ADR 0001/0002).
 * Route guards and handler checks behind this still narrow what they narrow.
 */
async function authMiddleware(req, res, next) {
    // Express routes case-insensitively (/API/x and /api/X reach the handler registered at /api/x), so the prefix
    // and quirk tests and the table lookup all use one lowercased copy (the table also matches case-insensitively).
    const reqPath = req.path.toLowerCase();

    // 1. Outside the API prefix (static pages, the app shell, NIP-05, the open-ranking provider): not judged here.
    if (reqPath === '/sign-in.html' || 
        reqPath === '/index.html' ||
        reqPath === '/' || 
        reqPath === '/control-panel.html' ||
        reqPath === '/nip85.html' ||
        reqPath === '/nip85-control-panel.html' ||
        !reqPath.startsWith('/api/')) {
        return next();
    }
    
    // 2. A genuinely local caller is trusted (ADR security-auth-exposure/0001, broadened to all /api paths by ADR 0002).
    // isDirectLocal in src/lib/instance-access.js holds the rule and says why it is safe; when it is turned off, every
    // request is judged by its sign-in below.
    if (isDirectLocal(req)) {
        req.localTrusted = true;
        return next();
    }

    const signedIn = !!(req.session && req.session.authenticated);

    // 3. The customer-or-owner quirk, carried unchanged (see CUSTOMER_OR_OWNER_ROUTES).
    if (signedIn && CUSTOMER_OR_OWNER_ROUTES.some((key) => matchesRoute(key, req.method, reqPath))) {
        if (isOwner(req) || await isCustomer(req)) {
            return next();
        }
        return res.status(403).json({ 
            error: 'Proper authentication required. Only the system owner or a customer can perform this action.'
        });
    }

    // 4. The route table decides; no entry is the owner's side's.
    const access = resolveRouteAccess(req.method, reqPath);
    if (access === 'public') {
        return next();
    }
    if (access === 'signed-in') {
        return signedIn ? next() : refuse(res, 401, 'Sign in to do this.');
    }
    if (access === 'owner-only') {
        if (isOwnerSession(req)) return next();
        return signedIn
            ? refuse(res, 403, 'Only the owner can do this.')
            : refuse(res, 401, 'Sign in as the owner to do this.');
    }
    if (isOwnerOrAdmin(req)) {
        return next();
    }
    return signedIn
        ? refuse(res, 403, 'Only the owner or an admin can do this.')
        : refuse(res, 401, 'Sign in as the owner or an admin to do this.');
}

/**
 * Start the sign-in of any nostr user.
 */
function handleAuthVerifyUser(req, res) {
    return startSignIn(req, res);
}

/**
 * Login endpoint for general users (not just owner)
 * Processes the signed challenge from any authenticated user
 */
async function handleAuthLoginUser(req, res) {
    try {
        if (refusedWithoutHttps(req, res)) return undefined;

        const { event } = req.body;

        if (!event) {
            return res.status(400).json({ success: false, message: 'Missing signed event' });
        }

        const pending = req.session.pendingAuth;
        if (!pending || !pending.pubkey || !pending.challenge) {
            return res.status(400).json({ success: false, message: 'No active authentication session' });
        }

        // Single-use: consume the challenge on EVERY path (success or failure).
        delete req.session.pendingAuth;
        delete req.session.challenge; // legacy field, if any

        const result = verifySignInEvent(event, { challenge: pending.challenge, expectedPubkey: pending.pubkey });
        if (!result.ok) {
            return res.status(400).json({ success: false, message: 'Invalid signed event' });
        }

        const pubkey = pending.pubkey;

        // Role for the response body only (config-derived; not stored on the session).
        const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
        const adminPubkeys = getAdminPubkeys();
        const isOwnerUser = pubkey === ownerPubkey || adminPubkeys.includes(pubkey);
        const isCustomerUser = false;

        // Verified. Regenerate the session (fixation defense), then set identity.
        await finalizeAuthenticatedSession(req, pubkey);

        return res.json({
            success: true,
            message: 'Authentication successful',
            isOwner: isOwnerUser,
            isCustomer: isCustomerUser,
            pubkey
        });

    } catch (error) {
        return answerFailure(res, error, { label: 'sign-in', body: { success: false, message: 'Internal server error during login' } });
    }
}

module.exports = {
    handleAuthVerify,
    handleAuthLogin,
    handleAuthLogout,
    handleAuthStatus,
    handleAuthTest,
    handleAuthVerifyUser,
    handleAuthLoginUser,
    SIGN_IN_TEXTS,
    verifyLoginEvent,
    finalizeAuthenticatedSession,
    refusedWithoutHttps,
    authMiddleware,
    isOwner,
    isOwnerOrAdmin,
    isOwnerSession
};
