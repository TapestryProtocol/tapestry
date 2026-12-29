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
      { label: 'Explorer', to: '/explorer', placement: 'clear' },
    ],
    graphDatabase: [
      { label: 'Neo4j Overview', to: '/tapestry/databases/neo4j', placement: 'clear' },
      { label: 'Neo4j Nodes', to: '/tapestry/databases/neo4j/nodes', placement: 'clear' },
      { label: 'Databases (Settings)', to: '/tapestry/settings/databases', placement: 'clear' },
      { label: 'Auditing Tools', to: '/tapestry/settings/auditing', placement: 'clear' },
    ],
    trustScores: [
      { label: 'Trusted Assertions', to: '/tapestry/grapevine/assertions', placement: 'clear' },
      { label: 'Trusted Lists', to: '/tapestry/grapevine/trusted-lists', placement: 'clear' },
      { label: 'Trust Determination', to: '/tapestry/grapevine/trust-determination', placement: 'clear' },
    ],
    nostr: [
      { label: 'Brainstorm Search', to: '/search', placement: 'guess' },
      { label: 'Strfry Overview', to: '/tapestry/databases/strfry', placement: 'clear' },
      { label: 'Relays', to: '/tapestry/settings/relays', placement: 'clear' },
      { label: 'Nostr Users: Directory', to: '/tapestry/users', placement: 'clear' },
      { label: 'Nostr Users: Search', to: '/tapestry/users/search', placement: 'clear' },
    ],
    connectByCommand: [],
    administration: [
      { label: 'Legacy Dashboard', to: '/legacy/', external: true, placement: 'clear' },
      { label: 'Manage Admins', to: '/legacy/manage-administrators.html', external: true, placement: 'clear' },
      { label: 'Task Queues', to: '/admin/queues', external: true, placement: 'clear' },
    ],
    other: [
      { label: 'My Profile', to: profileTo, placement: 'guess' },
      { label: "My Assistant's Profile", to: '/assistant/profile/edit', placement: 'fits-none' },
      { label: 'My Treasure Map', to: '/treasure-map', placement: 'guess' },
      { label: 'My Assistants', to: '/assistants', placement: 'fits-none' },
      { label: 'My Trusted Agents', to: '/tapestry/trusted-agents/mine', placement: 'fits-none' },
      { label: 'Dictionaries', to: '/tapestry/dictionaries', placement: 'guess' },
      { label: 'Dictionary', to: '/dictionary', placement: 'guess' },
      { label: 'Tapestry Dashboard', to: '/tapestry/', placement: 'guess' },
      { label: 'Reading Views (experimental)', to: '/reading', placement: 'guess' },
      { label: 'Account Setup', to: '/setup', placement: 'fits-none' },
      ...(assistantManagementPath ? [{ label: 'Assistant Management', to: assistantManagementPath, placement: 'fits-none' }] : []),
      { label: 'Your pins', to: '/pins', placement: 'guess' },
      { label: 'Settings', to: '/settings', placement: 'guess' },
      { label: 'Tapestry Settings', to: '/tapestry/settings', placement: 'guess' },
      { label: 'Goals (table)', to: '/tapestry/goals', placement: 'fits-none' },
      { label: 'Goals (graph)', to: '/tapestry/goals/graph', placement: 'fits-none' },
      { label: 'Rationale', to: '/tapestry/goals/rationale', placement: 'fits-none' },
      { label: 'Goal Sets', to: '/tapestry/goals/sets', placement: 'fits-none' },
      { label: 'Goal Relationship Types', to: '/tapestry/goals/relationship-types', placement: 'fits-none' },
      { label: 'Proposals', to: '/tapestry/proposals', placement: 'fits-none' },
      { label: 'List Headers', to: '/tapestry/lists', placement: 'guess' },
      { label: 'List Items', to: '/tapestry/lists/items', placement: 'guess' },
      { label: 'Concept Headers', to: '/tapestry/concepts', placement: 'guess' },
      { label: 'TA Treasure Map', to: '/tapestry/grapevine/treasure-map', placement: 'guess' },
      { label: 'My Curated DLists', to: '/tapestry/grapevine/curated-dlists', placement: 'guess' },
      { label: 'Search Preferences', to: '/tapestry/grapevine/search-preferences', placement: 'guess' },
      { label: 'Meilisearch', to: '/tapestry/grapevine/meilisearch', placement: 'guess' },
      { label: 'View Tapestries', to: '/tapestry/tapestries', placement: 'guess' },
      { label: 'Create New Tapestry', to: '/tapestry/tapestries/new', placement: 'guess' },
      { label: 'Shared Concepts: Registry', to: '/tapestry/shared-concepts', placement: 'guess' },
      { label: 'Shared Concepts: Add to Registry', to: '/tapestry/shared-concepts/new', placement: 'guess' },
      { label: 'Shared Concepts: Active b-tags', to: '/tapestry/shared-concepts/b-tags', placement: 'guess' },
      { label: 'Shared Concepts: Active z-tags', to: '/tapestry/shared-concepts/z-tags', placement: 'guess' },
      { label: 'Shared Concepts: Shared by me', to: '/tapestry/shared-concepts/mine', placement: 'guess' },
      { label: 'Shared Concepts: Shared with the community', to: '/tapestry/shared-concepts/self-declared', placement: 'guess' },
      { label: 'Shared Concepts: Adoption Queue', to: '/tapestry/shared-concepts/adoption-queue', placement: 'guess' },
      { label: 'Shared Concepts: Trusted Dictionary', to: '/tapestry/shared-concepts/dictionary', placement: 'guess' },
      { label: 'Dictionaries: Tags', to: '/tapestry/dictionaries/tags', placement: 'guess' },
      { label: 'Dictionaries: DLists', to: '/tapestry/dictionaries/dlists', placement: 'guess' },
      { label: 'Dictionaries: Concepts', to: '/tapestry/dictionaries/concepts', placement: 'guess' },
      { label: 'Trusted Agents: All', to: '/tapestry/trusted-agents/all', placement: 'fits-none' },
      { label: 'Trusted Agents: Set Up', to: '/tapestry/trusted-agents/setup', placement: 'fits-none' },
      { label: 'I/O: Import', to: '/tapestry/io/import', placement: 'guess' },
      { label: 'I/O: Export', to: '/tapestry/io/export', placement: 'guess' },
    ],
  };

  return ADVANCED_GROUP_ORDER.map((key) => ({
    key,
    heading: g[key],
    items: groups[key],
  }));
}

module.exports = { ADVANCED_GROUP_ORDER, advancedGroupsFor };
