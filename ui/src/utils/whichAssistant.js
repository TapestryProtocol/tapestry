/**
 * Which assistant a screen means (owner-assistant #5, Loom G5.9.e; ADR owner-assistant/0005).
 *
 * The rule is assistant-terms/0001's decision 3: a string about the instance's key says SBA (the Second Brain
 * Assistant), and a string about a person's own assistant says whose Tapestry Assistant it is. The words are story
 * 5's § Words, approved with it; change them there first:
 * engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md.
 *
 * This module has no imports, so the Node suites and every page can load it as it is. Keep it that way. It holds no
 * pubkey: which key is the SBA and which is the owner's own are read at runtime (useConfig()).
 */

export const WHICH_ASSISTANT_COPY = {
  /** Avatar labels (decision 1). */
  avatar: {
    sba: 'Second Brain Assistant',
    ownersOwn: (owner) => `Tapestry Assistant of ${owner}`,
    other: 'Tapestry Assistant',
  },
  /** The profile editor's heading and line, by profileEditorCase (decision 4). */
  editor: {
    'owner-before': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events. It acts for you until you get a Tapestry Assistant of your own.",
    },
    'owner-after': {
      heading: '🤖 Your Tapestry Assistant Profile',
      line: 'The kind 0 profile of your Tapestry Assistant, the key this instance holds for you.',
    },
    'sba-tab': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events.",
    },
    'sba-missing': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "This instance's Second Brain Assistant key is missing. It is created when the instance is first set up and can't be created from this page. It has to be restored on the server before its profile can be managed here.",
    },
  },
  /**
   * The owner's key slot holds a file this instance can't read (decision 2): shown in place of the ask in the editor,
   * Brainstorm Settings and Account Setup. The server's refusal says the same line.
   */
  unreadable: "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.",
  /** Brainstorm Settings' assistant card, for the owner before the ask (decision 5). */
  settingsBeforeAsk: "You don't have a Tapestry Assistant of your own yet, so this instance's Second Brain Assistant acts for you. Get one of your own on the Edit Assistant Profile page.",
};

const OWNER_FALLBACK = "this instance's owner";

/**
 * An avatar's label (decision 1): the SBA first, then the owner's own Tapestry Assistant, then any other assistant
 * this instance holds. Anyone else gets no label (undefined), as today.
 * @param {{ isSba?: boolean, isOwnersOwn?: boolean, isAssistant?: boolean, ownerName?: string }} kind
 * @returns {string|undefined}
 */
export function avatarLabel({ isSba, isOwnersOwn, isAssistant, ownerName } = {}) {
  if (isSba) return WHICH_ASSISTANT_COPY.avatar.sba;
  if (isOwnersOwn) return WHICH_ASSISTANT_COPY.avatar.ownersOwn(ownerName || OWNER_FALLBACK);
  if (isAssistant) return WHICH_ASSISTANT_COPY.avatar.other;
  return undefined;
}

/**
 * Which of the editor's cases this is (decision 4), or null for anyone but the owner on their own page, whose words
 * don't change. Before the ask the owner's own lookup is the SBA, so a missing key there is the SBA's.
 * @param {{ which?: 'own'|'sba', isOwner?: boolean, hasRelayKey?: boolean, ownAssistantAsked?: boolean }} status
 * @returns {'sba-tab'|'sba-missing'|'owner-after'|'owner-before'|null}
 */
export function profileEditorCase({ which, isOwner, hasRelayKey, ownAssistantAsked } = {}) {
  if (which === 'sba') return hasRelayKey ? 'sba-tab' : 'sba-missing';
  if (!isOwner) return null;
  if (!hasRelayKey) return 'sba-missing';
  return ownAssistantAsked === true ? 'owner-after' : 'owner-before';
}

/**
 * The one word rule for the SBA tab's sections (decision 3): "your Assistant" becomes "the Second Brain Assistant",
 * keeping the first letter's case. "your Assistants" is left alone. Anything not a string is returned as it is.
 */
export function sbaWords(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/\b([Yy])our Assistant(?!s)/g, (match, y) => `${y === 'Y' ? 'The' : 'the'} Second Brain Assistant`);
}

const unchanged = (text) => text;

/** The words for a section's target: the rule on the SBA tab, nothing changed on the My Assistant pages. */
export function wordsFor(which) {
  return which === 'sba' ? sbaWords : unchanged;
}

/** The self-Map's instance line on the SBA tab, whole, from § Words (the rule would keep its twin's "also"). */
export function sbaInstanceLine(n) {
  return `The Second Brain Assistant's Treasure Map is this instance's own Treasure Map. Its ${n} other entries are this instance's choices, not the Second Brain Assistant's own duties, and this page never changes them.`;
}
