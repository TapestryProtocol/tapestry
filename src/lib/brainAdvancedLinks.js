'use strict';
/**
 * The Advanced page's link groups, in order. Pure CJS with zero requires so Node tests and Vite share one source.
 * Omits only explicit "Coming soon." stubs (for example /tapestry/about).
 */

const ADVANCED_GROUP_ORDER = Object.freeze([
  'explorer',
  'graphDatabase',
  'trustScores',
  'nostr',
  'connectByCommand',
  'administration',
  'other',
]);

function advancedGroupsFor({ pubkey, words, assistantManagementPath }) {
  const g = words.groups;
  const profileTo = pubkey ? `/user/${pubkey}` : '/tapestry/users';

  const groups = {
    explorer: [
      { label: 'Explorer', to: '/explorer' },
    ],
    graphDatabase: [
      { label: 'Neo4j Overview', to: '/tapestry/databases/neo4j' },
      { label: 'Neo4j Nodes', to: '/tapestry/databases/neo4j/nodes' },
      { label: 'Databases (Settings)', to: '/tapestry/settings/databases' },
      { label: 'Auditing Tools', to: '/tapestry/settings/auditing' },
    ],
    trustScores: [
      { label: 'Trusted Assertions', to: '/tapestry/grapevine/assertions' },
      { label: 'Trusted Lists', to: '/tapestry/grapevine/trusted-lists' },
      { label: 'Trust Determination', to: '/tapestry/grapevine/trust-determination' },
    ],
    nostr: [
      { label: 'Brainstorm Search', to: '/search' },
      { label: 'Strfry Overview', to: '/tapestry/databases/strfry' },
      { label: 'Relays', to: '/tapestry/settings/relays' },
      { label: 'Nostr Users: Directory', to: '/tapestry/users' },
      { label: 'Nostr Users: Search', to: '/tapestry/users/search' },
    ],
    connectByCommand: [],
    administration: [
      { label: 'Legacy Dashboard', to: '/legacy/', external: true },
      { label: 'Manage Admins', to: '/legacy/manage-administrators.html', external: true },
      { label: 'Task Queues', to: '/admin/queues', external: true },
    ],
    other: [
      { label: 'My Profile', to: profileTo },
      { label: "My Assistant's Profile", to: '/assistant/profile/edit' },
      { label: 'My Treasure Map', to: '/treasure-map' },
      { label: 'My Assistants', to: '/assistants' },
      { label: 'My Trusted Agents', to: '/tapestry/trusted-agents/mine' },
      { label: 'Dictionaries', to: '/tapestry/dictionaries' },
      { label: 'Dictionary', to: '/dictionary' },
      { label: 'Tapestry Dashboard', to: '/tapestry/' },
      { label: 'Reading Views (experimental)', to: '/reading' },
      { label: 'Account Setup', to: '/setup' },
      ...(assistantManagementPath ? [{ label: 'Assistant Management', to: assistantManagementPath }] : []),
      { label: 'Your pins', to: '/pins' },
      { label: 'Settings', to: '/settings' },
      { label: 'Tapestry Settings', to: '/tapestry/settings' },
      { label: 'Goals (table)', to: '/tapestry/goals' },
      { label: 'Goals (graph)', to: '/tapestry/goals/graph' },
      { label: 'Rationale', to: '/tapestry/goals/rationale' },
      { label: 'Goal Sets', to: '/tapestry/goals/sets' },
      { label: 'Goal Relationship Types', to: '/tapestry/goals/relationship-types' },
      { label: 'Proposals', to: '/tapestry/proposals' },
      { label: 'List Headers', to: '/tapestry/lists' },
      { label: 'List Items', to: '/tapestry/lists/items' },
      { label: 'Concept Headers', to: '/tapestry/concepts' },
      { label: 'TA Treasure Map', to: '/tapestry/grapevine/treasure-map' },
      { label: 'My Curated DLists', to: '/tapestry/grapevine/curated-dlists' },
      { label: 'Search Preferences', to: '/tapestry/grapevine/search-preferences' },
      { label: 'Meilisearch', to: '/tapestry/grapevine/meilisearch' },
      { label: 'View Tapestries', to: '/tapestry/tapestries' },
      { label: 'Create New Tapestry', to: '/tapestry/tapestries/new' },
      { label: 'Shared Concepts: Registry', to: '/tapestry/shared-concepts' },
      { label: 'Shared Concepts: Add to Registry', to: '/tapestry/shared-concepts/new' },
      { label: 'Shared Concepts: Active b-tags', to: '/tapestry/shared-concepts/b-tags' },
      { label: 'Shared Concepts: Active z-tags', to: '/tapestry/shared-concepts/z-tags' },
      { label: 'Shared Concepts: Shared by me', to: '/tapestry/shared-concepts/mine' },
      { label: 'Shared Concepts: Shared with the community', to: '/tapestry/shared-concepts/self-declared' },
      { label: 'Shared Concepts: Adoption Queue', to: '/tapestry/shared-concepts/adoption-queue' },
      { label: 'Shared Concepts: Trusted Dictionary', to: '/tapestry/shared-concepts/dictionary' },
      { label: 'Dictionaries: Tags', to: '/tapestry/dictionaries/tags' },
      { label: 'Dictionaries: DLists', to: '/tapestry/dictionaries/dlists' },
      { label: 'Dictionaries: Concepts', to: '/tapestry/dictionaries/concepts' },
      { label: 'Trusted Agents: All', to: '/tapestry/trusted-agents/all' },
      { label: 'Trusted Agents: Set Up', to: '/tapestry/trusted-agents/setup' },
      { label: 'I/O: Import', to: '/tapestry/io/import' },
      { label: 'I/O: Export', to: '/tapestry/io/export' },
    ],
  };

  return ADVANCED_GROUP_ORDER.map((key) => ({
    key,
    heading: g[key],
    items: groups[key],
  }));
}

module.exports = { ADVANCED_GROUP_ORDER, advancedGroupsFor };
