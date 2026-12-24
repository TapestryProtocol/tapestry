'use strict';
/**
 * A tapestryKey's shape on the firmware this instance runs, for each server pattern that tells a key from other text.
 *
 * On firmware v1 every key is a UUID, so a number is a name like any other: a concept named 2026 is found by its name, and
 * tapestry:2026 in a text names no node. On firmware v2 a key is a warp node's number, all of which are 99000 to 99999, or
 * a weft's name and a number (nostr#200000), and what v1 made is still a UUID.
 *
 *   KEY_BODY        the shape, in either case of hex, with no ends: put it in a pattern
 *   KEY_BODY_LOWER  the same, as the graph writes one: lowercase hex alone
 *
 * It is read once, from the setting the process starts with. The browser's own patterns (src/lib/explorer*.js) can't read
 * the setting; they take both firmwares' keys, but for a key pasted in the search box, which is told.
 */

const uuid = (hex) => `[${hex}]{8}-[${hex}]{4}-[${hex}]{4}-[${hex}]{4}-[${hex}]{12}`;
const NUMBERED = '(?:99[0-9]{3}|[a-z][a-z0-9-]{0,62}#[1-9][0-9]{0,15})(?![0-9A-Za-z-])';

/** The shape on v2 or v1, for hex digits `hex`. */
const shapeOf = (v2, hex = '0-9A-Fa-f') => (v2 ? `(?:${uuid(hex)}|${NUMBERED})` : uuid(hex));

const V2 = process.env.TAPESTRY_FIRMWARE === 'v2';

module.exports = { shapeOf, KEY_BODY: shapeOf(V2), KEY_BODY_LOWER: shapeOf(V2, '0-9a-f') };
