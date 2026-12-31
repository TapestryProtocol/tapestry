/**
 * The destinations both avatar menus offer (navigation-scaffolding #2).
 *
 * The app has two shells — the Brainstorm search side and the Tapestry control
 * panel — each with its own avatar dropdown. They drifted: which menu offered
 * your own profile, your assistant's, or the dashboards depended on which half
 * of the app you were standing in, and several links were owner-gated for no
 * reason a user could see. This module is the single list both menus render, so
 * they can't drift again.
 *
 * There are two deliberate differences, both keyed on the caller's
 * `profileBase`, which says which shell the menu is in. "My Profile": the Main
 * menu sends you to `/user/<pubkey>` (the same profile page search results link
 * to), the Tapestry menu to `/tapestry/users/<pubkey>`. "My Treasure Map": the
 * Main menus open the Manage your Treasure Map page, the Tapestry menu the TA
 * Treasure Map page (manage-treasure-map #1, ADR manage-treasure-map/0001
 * sub-decision 2). "My Assistant's Profile" opens the one Edit Assistant Profile
 * page from both (assistant-profile #4; moved by assistant-management #1), and
 * "Assistant Management" opens the Assistant Management page.
 *
 * Every link here is for every signed-in user, except an entry marked with an
 * `audience`: the menus hide it from everyone else (ADR
 * tapestry-explorer-read/0001 Decision 6). The Explorer's entry is the first. A
 * link that leads only to a refusal tells a reader nothing, so
 * destinationLinksFor drops it for any reader outside its audience. "My
 * Assistant's Profile" keeps the disabled form, since its reader can act on it:
 * it has no target when the caller has no assistant and cannot create one here,
 * and it stays visible and disabled. The Tapestry menu shows its Settings by
 * role, outside this module.
 *
 * This module has no imports, so the Node test suites can load it as it is
 * (test/my-assistant-page.test.js, test/assistant-management-page.test.js), and
 * ui/src/pages/assistant/actions.js and ui/src/utils/topBarAlert.js can import
 * it. Keep it that way.
 */

export const NO_ASSISTANT_REASON =
  'No assistant is provisioned for your account yet.';

/**
 * The Assistant Management page — the hub for everything a person's assistant does (ADR
 * assistant-management/0001). Its ten action pages live under it (ui/src/pages/assistant/actions.js).
 */
export const ASSISTANT_MANAGEMENT_PATH = '/assistant';

/**
 * The Edit Assistant Profile page — the one place anyone edits and publishes their own assistant's
 * profile (ADR assistant-profile/0004). It was the My Assistant page at /assistant; ADR
 * assistant-management/0001 moved it under the profile page and kept this name, so every entry point
 * that links through the constant followed it. The server names the same address in its refusals
 * (src/utils/assistantPages.js); test/assistant-management-page.test.js keeps the two equal.
 */
export const MY_ASSISTANT_PATH = `${ASSISTANT_MANAGEMENT_PATH}/profile/edit`;

/**
 * The My Assistants page — every profile the viewer tagged as one of their Assistants, and their Assistant here
 * (my-assistants #1, ADR my-assistants/0001). Not to be confused with ASSISTANT_MANAGEMENT_PATH (/assistant).
 */
export const MY_ASSISTANTS_PATH = '/assistants';

/**
 * The Manage your Treasure Map page and its Advanced management placeholder, on the Brainstorm side, and the TA
 * Treasure Map page the Tapestry side keeps (manage-treasure-map #1, ADR manage-treasure-map/0001 sub-decision 1).
 */
export const MANAGE_TREASURE_MAP_PATH = '/treasure-map';
export const TREASURE_MAP_ADVANCED_PATH = `${MANAGE_TREASURE_MAP_PATH}/advanced`;
export const TA_TREASURE_MAP_PATH = '/tapestry/grapevine/treasure-map';

/**
 * The reading views (experimental): the instance's concept graph as Table, Outline, Drift and Dictionary boards,
 * read-only (ui/src/pages/reading/ReadingViews.jsx).
 */
export const READING_VIEWS_PATH = '/reading';

/**
 * The Explorer: the whole graph in Neo4j, read in the terms of the concept graph, for the instance's owner and admins
 * (ADR tapestry-explorer-read/0001 Decisions 4 and 6). Points to /explorer so the setup check runs first.
 */
export const EXPLORER_PATH = '/explorer';

export const HOME_PATH = '/';
export const SEARCH_PATH = '/search';
export const CONNECT_PATH = '/connect';
export const ADVANCED_PATH = '/advanced';
export const SETTINGS_PATH = '/settings';

/** Is this the Tapestry header's menu? Its profile pages live under /tapestry/; the Main menus' don't. */
function isTapestryMenu(profileBase) {
  return typeof profileBase === 'string' && profileBase.startsWith('/tapestry/');
}

/**
 * May this signed-in user create an assistant of their own here? An Admin or an
 * active Customer may: they are the roles POST /api/assistant/provision-key
 * accepts. So may the Owner, until they have asked for a Tapestry Assistant of
 * their own (ADR owner-assistant/0003): until then their own assistant is the
 * instance's SBA, so the two pubkeys sign-in answers are the same. The server
 * still enforces its own rule; this only decides what the page offers.
 * @param {?{ classification?: string, assistantPubkey?: ?string, ownAssistantPubkey?: ?string }} user
 */
export function mayCreateAssistant(user) {
  if (!user) return false;
  if (user.classification === 'owner') return !!user.assistantPubkey && user.ownAssistantPubkey === user.assistantPubkey;
  return user.classification === 'admin' || user.classification === 'customer';
}

/**
 * Where the owner stands with a Tapestry Assistant of their own (ADR owner-assistant/0005 decision 2), or null for
 * anyone but the owner. In this order: 'after-ask' once their own differs from the SBA; 'missing' when the SBA's key
 * is missing; 'unreadable' when sign-in says their key slot can't be read; 'before-ask' otherwise. For a session as
 * AuthContext builds it, mayCreateAssistant is true exactly for 'before-ask' and 'unreadable'.
 * @param {?{ classification?: string, assistantPubkey?: ?string, ownAssistantPubkey?: ?string, ownKeyUnreadable?: boolean }} user
 * @returns {'after-ask'|'missing'|'unreadable'|'before-ask'|null}
 */
export function ownerAssistantState(user) {
  if (!user || user.classification !== 'owner') return null;
  if (user.ownAssistantPubkey && user.ownAssistantPubkey !== user.assistantPubkey) return 'after-ask';
  if (!user.assistantPubkey) return 'missing';
  if (user.ownKeyUnreadable === true) return 'unreadable';
  return 'before-ask';
}

/**
 * Does the Edit Assistant Profile page have something for this user to manage? Their
 * assistant if they have one; the Owner's even when its key is missing (the page
 * says so); or one they may create there. "My Assistant's Profile" is enabled
 * exactly when this is true and the page shows its controls exactly when it is
 * true, so the two cannot disagree.
 * @param {?{ classification?: string, ownAssistantPubkey?: ?string }} user
 */
export function hasMyAssistantPage(user) {
  return Boolean(user && (user.ownAssistantPubkey || user.assistantPubkey || user.classification === 'owner' || mayCreateAssistant(user)));
}

/**
 * Personal destinations — "my things".
 * @param {{ pubkey: string, assistantPubkey: ?string, classification: ?string, profileBase: string }} opts
 *   `profileBase` is '/user' (Main menu) or '/tapestry/users' (Tapestry menu).
 * @returns {Array<{ key, icon, label, to: ?string, disabledReason?: string }>}
 */
export function personalLinks({ pubkey, assistantPubkey, classification, profileBase }) {
  return [
    {
      key: 'my-profile',
      icon: '👤',
      label: 'My Profile',
      to: `${profileBase}/${pubkey}`,
    },
    {
      key: 'my-assistant',
      icon: '🤖',
      label: "My Assistant's Profile",
      to: hasMyAssistantPage({ ownAssistantPubkey: assistantPubkey, classification }) ? MY_ASSISTANT_PATH : null,
      disabledReason: NO_ASSISTANT_REASON,
    },
    {
      key: 'my-treasure-map',
      icon: '🗺️',
      label: 'My Treasure Map',
      // Already per-viewer: both pages read the signed-in pubkey's kind 10040. Which page depends on the shell.
      to: isTapestryMenu(profileBase) ? TA_TREASURE_MAP_PATH : MANAGE_TREASURE_MAP_PATH,
    },
    {
      // Every Assistant the viewer has tagged as theirs, in the Brainstorm design's styling (the mock's account menu
      // → My Assistants; my-assistants #1).
      key: 'my-assistants',
      icon: '👥',
      label: 'My Assistants',
      to: MY_ASSISTANTS_PATH,
    },
    {
      key: 'my-trusted-agents',
      icon: '🕵️',
      label: 'My Trusted Agents',
      to: '/tapestry/trusted-agents/mine',
    },
    {
      key: 'dictionaries',
      icon: '📖',
      label: 'Dictionaries',
      to: '/tapestry/dictionaries',
    },
    {
      // The Concepts dictionary in the Brainstorm design's styling (the mock's account menu → Dictionary).
      key: 'dictionary',
      icon: '📘',
      label: 'Dictionary',
      to: '/dictionary',
    },
  ];
}

/**
 * Top-level destinations — the three front doors of the deployment.
 *
 * `external: true` means the target is NOT inside the React router and must be
 * reached by a full page load. `/legacy/` is served by Express
 * (bin/control-panel.js) — handing it to `navigate()` would 404 into NotFound.
 *
 * `audience: 'owner-or-admin'` marks an entry for the instance's owner and admins
 * alone. The menus render destinationLinksFor(classification), which drops it for
 * everyone else. `audienceOnBrain` marks one for them on a brain alone: a brain
 * serves its older pages to them and to nobody else (ADR brain-home/0008).
 */
export const destinationLinks = [
  { key: 'brainstorm-landing', icon: '🔍', label: 'Brainstorm Landing Page', to: '/' },
  { key: 'tapestry-dashboard', icon: '📊', label: 'Tapestry Dashboard', to: '/tapestry/' },
  { key: 'explorer', icon: '🔭', label: 'Explorer', to: EXPLORER_PATH, audience: 'owner-or-admin' },
  { key: 'legacy-dashboard', icon: '🗂️', label: 'Legacy Dashboard', to: '/legacy/', external: true, audienceOnBrain: 'owner-or-admin' },
  { key: 'reading-views', icon: '📚', label: 'Reading Views (experimental)', to: READING_VIEWS_PATH },
];

/**
 * The destination links a reader with this classification sees: every entry with no audience, and the entries marked
 * `audience: 'owner-or-admin'` for the owner and admins alone (ADR tapestry-explorer-read/0001 Decision 6). An entry
 * marked with any other audience shows to nobody, so an audience this function does not know hides its entry.
 * On a firmware v2 brain viewed by owner/admin, `options.onBrain` hides destinations when Advanced is off and rewrites
 * Brainstorm Landing Page to /search when Advanced is on. `options.firmware` is 'v2' on a brain, whoever is looking, and
 * none until the app knows it.
 * @param {?string} classification  'owner', 'admin', 'customer', 'guest' or 'unauthenticated', or none
 * @param {{ onBrain?: boolean, showAdvanced?: boolean, firmware?: ?string }} [options]
 */
export function destinationLinksFor(classification, options = {}) {
  const onBrain = Boolean(options && options.onBrain);
  const showAdvanced = Boolean(options && options.showAdvanced);
  if (onBrain && !showAdvanced) return [];
  const ownerOrAdmin = classification === 'owner' || classification === 'admin';
  const isFor = (audience) => !audience || (audience === 'owner-or-admin' && ownerOrAdmin);
  const isBrain = Boolean(options) && options.firmware === 'v2';
  const filtered = destinationLinks.filter((link) => isFor(link.audience) && (!isBrain || isFor(link.audienceOnBrain)));
  if (!onBrain) return filtered;
  return filtered.map((link) => (link.key === 'brainstorm-landing' ? { ...link, to: SEARCH_PATH } : link));
}

/**
 * Shared layout plan for all account menus so trimming stays defined in one place.
 * @param {{ onBrain?: boolean, showAdvanced?: boolean }} [options]
 */
export function accountMenuPlan({ onBrain = false, showAdvanced = false } = {}) {
  if (onBrain && !showAdvanced) {
    return {
      mode: 'brain-simple',
      trimmed: true,
      brainLinks: [
        { key: 'brain-home', icon: '', label: 'Home', to: HOME_PATH },
        { key: 'brain-settings', icon: '', label: 'Settings', to: SETTINGS_PATH },
      ],
      showAlerts: false,
      showPov: false,
      showExtra: false,
      showPersonal: false,
      showDestinations: false,
      showAccount: false,
      showPins: false,
      showFooterSettings: false,
      showTapestrySettings: false,
      showAbout: false,
      showAppearance: true,
      showIcons: false,
    };
  }
  if (onBrain && showAdvanced) {
    return {
      mode: 'brain-advanced',
      trimmed: false,
      brainLinks: [
        { key: 'brain-home', icon: '', label: 'Home', to: HOME_PATH },
        { key: 'brain-advanced', icon: '', label: 'Advanced', to: ADVANCED_PATH },
      ],
      showAlerts: true,
      showPov: true,
      showExtra: true,
      showPersonal: true,
      showDestinations: true,
      showAccount: true,
      showPins: true,
      showFooterSettings: true,
      showTapestrySettings: true,
      showAbout: true,
      showAppearance: true,
      showIcons: null,
    };
  }
  return {
    mode: 'default',
    trimmed: false,
    brainLinks: [],
    showAlerts: true,
    showPov: true,
    showExtra: true,
    showPersonal: true,
    showDestinations: true,
    showAccount: true,
    showPins: true,
    showFooterSettings: true,
    showTapestrySettings: true,
    showAbout: true,
    showAppearance: true,
    showIcons: null,
  };
}

/**
 * Account destinations — getting your account set up, and managing your
 * assistant. Rendered as its own section, below the front doors.
 */
export const accountLinks = [
  { key: 'account-setup', icon: '🧭', label: 'Account Setup', to: '/setup' },
  { key: 'assistant-management', icon: '🎛️', label: 'Assistant Management', to: ASSISTANT_MANAGEMENT_PATH },
];
