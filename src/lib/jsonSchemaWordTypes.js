'use strict';
/**
 * A JSON schema node's word types, coarse to fine: every JSON schema is a validation tool, since firmware's manifest
 * makes json schema's superset a set of validation tool's (sets.validation-tools). Every writer of a JSON schema's
 * word block writes a copy of this, so validation tool's class thread and the node's wordTypes agree (story
 * graph-operations-first-slice #47, ADR graph-operations-first-slice/0047 Decision 8). firmware's json-schema.json files
 * say the same, and test/firmware-nodes-hold-their-concepts-keys.test.js holds both to the manifest's wiring.
 *
 * It describes what code writes, so it is code's, not the firmware's files' (story graph-operations-first-slice #112,
 * ADR graph-operations-first-slice/0112 Decision 11). src/api/normalize/firmware.js exports this same array for the
 * readers that have not moved. It requires nothing.
 */

const JSON_SCHEMA_WORD_TYPES = Object.freeze(['word', 'validationTool', 'jsonSchema']);

module.exports = { JSON_SCHEMA_WORD_TYPES };
