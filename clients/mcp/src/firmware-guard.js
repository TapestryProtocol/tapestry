/**
 * MCP-side HTTP firmware lock (Proposed ADR mcp-server/0008).
 *
 * Keeps firmware's own core, firmware-made sets, and the installed-firmware record locked to remote HTTP writes
 * in both phases even when the owner turns instance-side firmware safety off for direct work, pauses HTTP writes
 * while a firmware install is running, allows additions beside the core (owner sections in `tapestryOwnSections`,
 * new elements outside firmware's own sets, owner-made sets anywhere including inside a firmware concept, and
 * links of declared non-reserved types), and leaves stdio untouched.
 *
 * Discovers the instance's node-inspection and concept-inspection read operations generically from the live
 * operations list's declared inputs and result schemas (ADR mcp-server/0001), with zero hardcoded firmware name
 * lists or read tool names. Fails closed if a write has no rule, if a required read operation is unavailable or
 * returns an ambiguous or non-boolean answer, or if the deploy-safety status cannot confirm no install is running.
 *
 * Replaceable alone: anything implementing `FIRMWARE_GUARD_METHODS` (`checkWrite`, `checkNoFirmwareInstall`) can swap in.
 */

export const FIRMWARE_GUARD_METHODS = Object.freeze(['checkWrite', 'checkNoFirmwareInstall']);
/** Upper bound (ms) for each firmware-guard read so a hanging instance refuses promptly instead of waiting 300s. */
export const FIRMWARE_CHECK_TIMEOUT_MS = 15_000;

/** Every HTTP write operation the guard knows, with the reason for its rule. Unknown writes are refused. */
export const KNOWN_HTTP_WRITES = Object.freeze({
  'graph create-concept': 'Creates a new owner concept (its eight core nodes and its three property nodes) without modifying existing nodes or the installed-firmware record.',
  'graph create-element': 'Creates a new owner element; inspects set when given to refuse firmware-made sets and the installed-firmware record.',
  'graph add-relationship': 'Adds a link of a declared non-reserved type (instance refuses firmware types regardless of firmware safety); inspects from and to to refuse targeting the installed-firmware record.',
  'graph update-node': 'Inspects node to refuse the installed-firmware record, firmware node renames, structural or set-link firmware nodes, and edits outside an owner section kept beside a firmware element.',
  'graph add-to-concept': 'Inspects set when given (refuses firmware-made sets and the installed-firmware record), node (refuses the installed-firmware record and firmware set-link nodes), and concept (allows an owner-made set even inside a firmware element\'s own concept while refusing set-less section shadowing).',
  'graph add-property': 'Inspects concept (and parent when given) to refuse firmware concepts, firmware properties, and the installed-firmware record.',
  'graph update-property': 'Inspects property (address, own firmware flag, partOfMore, and each owning concept) to refuse firmware properties, properties of firmware concepts, and the installed-firmware record.',
});

const RESERVED_SECTION_KEYS = new Set(['word', 'graphContext']);
const FIRMWARE_SET_LINK_TAGS = Object.freeze(['nodeFrom', 'nodeTo', 'relationshipType']);
const INSTALLED_FIRMWARE_ADDRESS_RE = /^39999:[0-9a-f]{64}:installed-firmware$/i;

/** Key and address inputs that each known HTTP write accepts; every provided value must be plain text. */
const KEY_INPUTS_BY_WRITE = Object.freeze({
  'graph create-concept': Object.freeze([]),
  'graph create-element': Object.freeze(['concept', 'set']),
  'graph add-relationship': Object.freeze(['from', 'to']),
  'graph update-node': Object.freeze(['node', 'concept']),
  'graph add-to-concept': Object.freeze(['node', 'concept', 'set']),
  'graph add-property': Object.freeze(['concept', 'parent']),
  'graph update-property': Object.freeze(['property']),
});

/** Throw unless `guard` implements every method of the firmware-guard contract. */
export function assertFirmwareGuard(guard) {
  const missing = FIRMWARE_GUARD_METHODS.filter((m) => !guard || typeof guard[m] !== 'function');
  if (missing.length) throw new Error(`Firmware guard is missing: ${missing.join(', ')}`);
  return guard;
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function hasOwn(obj, key) {
  return isObject(obj) && typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
}

function hasFirmwareSetLinkTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return false;
  return FIRMWARE_SET_LINK_TAGS.every((type) => tags.some((t) => t && t.type === type));
}

/** Match the installed-firmware record by its reserved address. */
function isInstalledFirmwareListNode(node) {
  return isObject(node) && typeof node.address === 'string' && INSTALLED_FIRMWARE_ADDRESS_RE.test(node.address);
}

/** Return the set of 404 "not found" error codes declared by an inspection operation's `refusals` list. */
function declaredNotFoundCodes(op) {
  const codes = new Set();
  if (op && Array.isArray(op.refusals)) {
    for (const r of op.refusals) {
      if (r && r.status === 404 && typeof r.code === 'string' && r.code) codes.add(r.code);
    }
  }
  return codes;
}

/** Discover the read operation that inspects one node with its firmware flag, fields, and partOf structure. */
function findNodeInspector(operations) {
  if (!Array.isArray(operations)) return null;
  return operations.find((op) => {
    if (!op || op.kind !== 'read') return false;
    const inputs = op.inputs || {};
    if (!inputs.node || !inputs.node.required) return false;
    const props = op.result && op.result.schema && op.result.schema.properties;
    if (!isObject(props)) return false;
    const nodeProps = props.node && props.node.properties;
    return isObject(nodeProps) && hasOwn(nodeProps, 'firmware') && hasOwn(props, 'fields') && hasOwn(props, 'partOf');
  }) || null;
}

/** Discover the unpaged read operation that inspects one concept with its firmware flag and key. */
function findConceptInspector(operations) {
  if (!Array.isArray(operations)) return null;
  return operations.find((op) => {
    if (!op || op.kind !== 'read') return false;
    const inputs = op.inputs || {};
    if (!inputs.concept || !inputs.concept.required) return false;
    if (inputs.cursor || inputs.limit) return false;
    const props = op.result && op.result.schema && op.result.schema.properties;
    return isObject(props) && hasOwn(props, 'firmware') && hasOwn(props, 'concept');
  }) || null;
}

const allow = () => ({ allow: true });
const deny = (code, message, extra = null) => (extra ? { allow: false, code, message, ...extra } : { allow: false, code, message });
const denyInstalledList = () => deny(
  'firmware-locked',
  'The installed-firmware record is locked over HTTP even when instance firmware safety is off. Nothing changed.',
);

function transportFailureRefusal(err, fallbackMessage) {
  const detail = err && err.message ? err.message : String(err);
  const t = err && typeof err === 'object' && err.transport && typeof err.transport === 'object' ? err.transport : null;
  if (t && (t.phase === 'sign-in' || t.requestSent === false)) {
    return deny(
      'not-sent',
      'Write was not sent because the server could not reach or sign in to the brain. Nothing changed.',
      { outcome: 'not-sent', status: typeof t.httpStatus === 'number' ? t.httpStatus : null, detail },
    );
  }
  return deny('firmware-check-unavailable', fallbackMessage, { detail });
}

export function createHttpFirmwareGuard({ client }) {
  async function invokeInspector(op, roleLabel, inputs) {
    if (!op) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          `Cannot check firmware lock because no ${roleLabel} read operation is listed by this instance. Nothing changed.`,
        ),
      };
    }
    let response;
    try {
      response = await client.callOperation(op, inputs, { timeout: FIRMWARE_CHECK_TIMEOUT_MS });
    } catch (err) {
      return {
        ok: false,
        refusal: transportFailureRefusal(
          err,
          `Cannot check firmware lock because ${roleLabel} read failed. Nothing changed.`,
        ),
      };
    }
    if (response && response.status >= 200 && response.status < 300
      && isObject(response.json) && response.json.success === true && isObject(response.json.data)) {
      return { ok: true, data: response.json.data };
    }
    // Only declared 404 "not found" refusals mean the target does not exist; letting the write proceed
    // lets the instance return its own normal refusal unchanged. Every other error fails closed.
    const notFoundCodes = declaredNotFoundCodes(op);
    if (response && response.status === 404
      && isObject(response.json) && typeof response.json.code === 'string'
      && notFoundCodes.has(response.json.code)) {
      return { ok: false, declaredNotFound: true, code: response.json.code };
    }
    return {
      ok: false,
      refusal: deny(
        'firmware-check-unavailable',
        `Cannot check firmware lock: ${roleLabel} read answered HTTP ${response ? response.status : 'unknown'}. Nothing changed.`,
      ),
    };
  }

  async function inspectNode(operations, nodeKey) {
    const op = findNodeInspector(operations);
    const hasView = op && op.inputs && op.inputs.view;
    const res = await invokeInspector(op, 'node', hasView ? { node: nodeKey, view: 'full' } : { node: nodeKey });
    if (!res.ok) return res;
    const node = res.data.node;
    if (!isObject(node) || typeof node.firmware !== 'boolean'
      || !hasOwn(node, 'address') || (node.address !== null && typeof node.address !== 'string')) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: node read did not return a clear firmware flag and address. Nothing changed.',
        ),
      };
    }
    if (!Array.isArray(res.data.partOf)) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: node read did not return partOf. Nothing changed.',
        ),
      };
    }
    if (!isObject(res.data.fields)) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: node read did not return fields. Nothing changed.',
        ),
      };
    }
    return res;
  }

  async function inspectConcept(operations, conceptKey) {
    const op = findConceptInspector(operations);
    const res = await invokeInspector(op, 'concept', { concept: conceptKey });
    if (!res.ok) return res;
    if (typeof res.data.firmware !== 'boolean') {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: concept read did not return a clear firmware flag. Nothing changed.',
        ),
      };
    }
    if (!isObject(res.data.concept) || typeof res.data.concept.key !== 'string' || !res.data.concept.key) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: concept read did not return a clear concept key. Nothing changed.',
        ),
      };
    }
    return res;
  }

  /**
   * Inspect a named target `set` input: refuses firmware-made sets and the installed-firmware record,
   * fails closed on unreadable answers, and identifies owner-made sets (`ownerSet: true`).
   */
  async function checkSetTarget(setKey, operations) {
    const sRes = await inspectNode(operations, setKey);
    if (!sRes.ok) {
      if (sRes.declaredNotFound) return { ok: true, ownerSet: false };
      return { ok: false, refusal: sRes.refusal };
    }
    if (isInstalledFirmwareListNode(sRes.data.node)) {
      return { ok: false, refusal: denyInstalledList() };
    }
    if (sRes.data.node.firmware === true) {
      return {
        ok: false,
        refusal: deny(
          'firmware-locked',
          'Adding into sets made by firmware is locked over HTTP even when instance firmware safety is off. Nothing changed.',
        ),
      };
    }
    return { ok: true, ownerSet: true };
  }

  async function checkCreateConcept() {
    return allow();
  }

  async function checkCreateElement(inputs, operations) {
    if (inputs && typeof inputs.set === 'string' && inputs.set) {
      const setCheck = await checkSetTarget(inputs.set, operations);
      if (!setCheck.ok) return setCheck.refusal;
    }
    return allow();
  }

  function checkInstalledRecordTag(nodeData) {
    const rels = nodeData && isObject(nodeData.relationships) ? nodeData.relationships : null;
    const incoming = rels && Array.isArray(rels.in) ? rels.in : null;
    if (incoming && incoming.some((r) => r && r.type === 'HAS_TAG' && isInstalledFirmwareListNode(r.node))) {
      return denyInstalledList();
    }
    const labels = nodeData && isObject(nodeData.node) && Array.isArray(nodeData.node.labels)
      ? nodeData.node.labels
      : [];
    if (labels.includes('NostrEventTag')) {
      const moreIn = rels && isObject(rels.more) && rels.more.in === true;
      if (!incoming || moreIn) {
        return deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: tag node owner could not be verified. Nothing changed.',
        );
      }
    }
    return null;
  }

  async function checkAddRelationship(inputs, operations) {
    if (!inputs) return allow();
    for (const endKey of [inputs.from, inputs.to]) {
      if (typeof endKey !== 'string' || !endKey) continue;
      const res = await inspectNode(operations, endKey);
      if (!res.ok) {
        if (res.declaredNotFound) continue;
        return res.refusal;
      }
      if (isInstalledFirmwareListNode(res.data.node)) return denyInstalledList();
      const tagRefusal = checkInstalledRecordTag(res.data);
      if (tagRefusal) return tagRefusal;
    }
    return allow();
  }

  async function checkAddProperty(inputs, operations) {
    if (inputs && typeof inputs.concept === 'string' && inputs.concept) {
      const res = await inspectConcept(operations, inputs.concept);
      if (!res.ok) return res.declaredNotFound ? allow() : res.refusal;
      if (res.data.firmware === true) {
        return deny(
          'firmware-locked',
          'Firmware concepts are locked over HTTP even when instance firmware safety is off. Nothing changed.',
        );
      }
    }
    if (inputs && typeof inputs.parent === 'string' && inputs.parent) {
      const pRes = await inspectNode(operations, inputs.parent);
      if (!pRes.ok) return pRes.declaredNotFound ? allow() : pRes.refusal;
      if (isInstalledFirmwareListNode(pRes.data.node)) return denyInstalledList();
      if (pRes.data.node.firmware === true) {
        return deny(
          'firmware-locked',
          'Firmware properties are locked over HTTP even when instance firmware safety is off. Nothing changed.',
        );
      }
    }
    return allow();
  }

  async function checkUpdateProperty(inputs, operations) {
    if (!inputs || typeof inputs.property !== 'string' || !inputs.property) return allow();
    const res = await inspectNode(operations, inputs.property);
    if (!res.ok) return res.declaredNotFound ? allow() : res.refusal;
    const nodeData = res.data;
    if (isInstalledFirmwareListNode(nodeData.node)) return denyInstalledList();
    if (nodeData.node.firmware === true) {
      return deny(
        'firmware-locked',
        'Firmware properties are locked over HTTP even when instance firmware safety is off. Nothing changed.',
      );
    }
    if (nodeData.partOfMore === true) {
      return deny(
        'firmware-locked',
        'Could not inspect all owning concepts for this property; refused over HTTP. Nothing changed.',
      );
    }
    const rawPartOf = Array.isArray(nodeData.partOf) ? nodeData.partOf : [];
    const owningConcepts = [];
    for (const p of rawPartOf) {
      if (!isObject(p) || typeof p.concept !== 'string' || !p.concept || typeof p.as !== 'string' || !p.as) {
        return deny(
          'firmware-check-unavailable',
          'Cannot check firmware lock: property ownership entry has an unfamiliar shape. Nothing changed.',
        );
      }
      if (p.as === 'property' || p.as === 'primaryProperty') {
        owningConcepts.push(p);
      }
    }
    if (owningConcepts.length === 0) {
      return deny(
        'firmware-check-unavailable',
        'Cannot check firmware lock: owning concept for this property is unknown. Nothing changed.',
      );
    }
    for (const p of owningConcepts) {
      const cRes = await inspectConcept(operations, p.concept);
      if (!cRes.ok) {
        return cRes.refusal || deny(
          'firmware-check-unavailable',
          'Could not inspect the owning concept for this property. Nothing changed.',
        );
      }
      if (cRes.data.firmware === true) {
        return deny(
          'firmware-locked',
          'Properties of firmware concepts are locked over HTTP even when instance firmware safety is off. Nothing changed.',
        );
      }
    }
    return allow();
  }

  async function checkUpdateNode(inputs, operations) {
    if (!inputs || typeof inputs.node !== 'string' || !inputs.node) return allow();
    const res = await inspectNode(operations, inputs.node);
    if (!res.ok) return res.declaredNotFound ? allow() : res.refusal;
    const nodeData = res.data;
    if (isInstalledFirmwareListNode(nodeData.node)) return denyInstalledList();
    if (nodeData.node.firmware !== true) return allow();

    // Firmware node: renaming is always refused over HTTP.
    if (inputs.name !== undefined) {
      return deny(
        'firmware-locked',
        'Renaming a firmware node is locked over HTTP even when instance firmware safety is off. Nothing changed.',
      );
    }

    // Structural firmware nodes (concept headers, supersets, sets, properties, core nodes) and firmware set-link
    // nodes are locked whole over HTTP.
    const isStructural = nodeData.node.kind !== 'node'
      || (Array.isArray(nodeData.partOf) && nodeData.partOf.length > 0)
      || nodeData.partOfMore === true
      || hasFirmwareSetLinkTags(nodeData.tags);
    if (isStructural) {
      return deny(
        'firmware-locked',
        'Firmware structural nodes are locked over HTTP even when instance firmware safety is off. Nothing changed.',
      );
    }

    // On a firmware element, only editing an owner section kept beside it (`tapestryOwnSections`) is allowed.
    const fieldsInfo = isObject(nodeData.fields) ? nodeData.fields : {};
    if (fieldsInfo.keptIn !== 'beside' || !isObject(fieldsInfo.ownSections)) {
      return deny(
        'firmware-locked',
        'Firmware elements are locked over HTTP; only an owner section kept beside a firmware element may be edited. Nothing changed.',
      );
    }
    if (inputs.fields === undefined && inputs.description === undefined) {
      return deny(
        'firmware-locked',
        'Firmware elements are locked over HTTP; only an owner section kept beside a firmware element may be edited. Nothing changed.',
      );
    }
    const ownSections = fieldsInfo.ownSections;
    const letter = isObject(fieldsInfo.letter) ? fieldsInfo.letter : {};

    const targetConceptKey = typeof inputs.concept === 'string' && inputs.concept ? inputs.concept : null;
    let targetOKey = null;
    if (targetConceptKey) {
      const cRes = await inspectConcept(operations, targetConceptKey);
      if (!cRes.ok) {
        return deny(
          'firmware-locked',
          'Could not verify the target section for this firmware element; refused over HTTP. Nothing changed.',
        );
      }
      targetOKey = cRes.data.concept && typeof cRes.data.concept.key === 'string' ? cRes.data.concept.key : null;
    } else {
      if (nodeData.conceptsMore === true) {
        return deny(
          'firmware-locked',
          'Specify concept explicitly when editing an owner section beside a firmware element. Nothing changed.',
        );
      }
      const candidates = [];
      for (const c of Array.isArray(nodeData.concepts) ? nodeData.concepts : []) {
        if (!c || typeof c.tapestryKey !== 'string') continue;
        const cRes = await inspectConcept(operations, c.tapestryKey);
        if (!cRes.ok) {
          return deny(
            'firmware-check-unavailable',
            'Could not verify concepts for this firmware element. Nothing changed.',
          );
        }
        const key = cRes.data.concept && typeof cRes.data.concept.key === 'string' ? cRes.data.concept.key : null;
        if (key && !RESERVED_SECTION_KEYS.has(key)) {
          candidates.push({ concept: c.tapestryKey, key });
        }
      }
      if (candidates.length !== 1) {
        return deny(
          'firmware-locked',
          'Specify the owner concept explicitly when editing a section beside a firmware element. Nothing changed.',
        );
      }
      targetOKey = candidates[0].key;
    }

    if (!targetOKey || !hasOwn(ownSections, targetOKey) || hasOwn(letter, targetOKey)) {
      return deny(
        'firmware-locked',
        'Editing firmware\'s own section is locked over HTTP even when instance firmware safety is off. Only an owner section kept beside a firmware element may be edited. Nothing changed.',
      );
    }
    return allow();
  }

  async function checkAddToConcept(inputs, operations) {
    let ownerSetGiven = false;
    if (inputs && typeof inputs.set === 'string' && inputs.set) {
      const setCheck = await checkSetTarget(inputs.set, operations);
      if (!setCheck.ok) return setCheck.refusal;
      ownerSetGiven = setCheck.ownerSet;
    }
    if (!inputs || typeof inputs.node !== 'string' || !inputs.node
      || typeof inputs.concept !== 'string' || !inputs.concept) {
      return allow();
    }
    const res = await inspectNode(operations, inputs.node);
    if (!res.ok) return res.declaredNotFound ? allow() : res.refusal;
    const nodeData = res.data;
    if (isInstalledFirmwareListNode(nodeData.node)) return denyInstalledList();
    if (nodeData.node.firmware !== true) return allow();

    // Firmware set-link nodes are locked whole.
    if (hasFirmwareSetLinkTags(nodeData.tags)) {
      return deny(
        'firmware-locked',
        'Firmware set-link nodes are locked over HTTP. Nothing changed.',
      );
    }

    // Adding a firmware element or header to another concept keeps the section beside (`tapestryOwnSections`)
    // without touching firmware's own JSON. Placing a firmware element into an owner-made set inside its own
    // firmware concept adds only that set's link when the element is already in that concept; without an
    // owner-made set (or when not yet in the concept), refuse any target whose section key firmware's own
    // letter already holds.
    const cRes = await inspectConcept(operations, inputs.concept);
    if (!cRes.ok) return cRes.declaredNotFound ? allow() : cRes.refusal;
    const oKey = cRes.data.concept.key;
    const conceptHeaderKey = typeof cRes.data.concept.conceptHeader === 'string'
      ? cRes.data.concept.conceptHeader
      : null;
    if (!isObject(nodeData.fields) || !isObject(nodeData.fields.letter)) {
      return deny(
        'firmware-check-unavailable',
        'Cannot check firmware lock: firmware node read did not return readable fields. Nothing changed.',
      );
    }
    const letter = nodeData.fields.letter;
    if (oKey && hasOwn(letter, oKey)) {
      const alreadyInConcept = Boolean(
        conceptHeaderKey
        && Array.isArray(nodeData.concepts)
        && nodeData.concepts.some((c) => c && c.tapestryKey === conceptHeaderKey),
      );
      if (ownerSetGiven && alreadyInConcept) return allow();
      return deny(
        'firmware-locked',
        'Adding a section with the same key as firmware\'s own section is locked over HTTP. Nothing changed.',
      );
    }
    return allow();
  }

  /**
   * Last read before a write goes out: refuse every HTTP write while a firmware install is running,
   * failing closed if the instance's deploy-safety status cannot be read clearly.
   */
  async function checkNoFirmwareInstall() {
    if (!client || typeof client.fetchDeploySafety !== 'function') {
      return deny(
        'firmware-check-unavailable',
        'Cannot check whether a firmware install is running. Nothing changed.',
      );
    }
    let response;
    try {
      response = await client.fetchDeploySafety({ timeout: FIRMWARE_CHECK_TIMEOUT_MS });
    } catch (err) {
      return transportFailureRefusal(
        err,
        'Cannot check whether a firmware install is running. Nothing changed.',
      );
    }
    if (!response || response.status !== 200 || !isObject(response.json) || response.json.success !== true
      || !isObject(response.json.firmware) || !Number.isInteger(response.json.firmware.installCount)
      || response.json.firmware.installCount < 0) {
      return deny(
        'firmware-check-unavailable',
        'Cannot check whether a firmware install is running: instance status was unreadable. Nothing changed.',
      );
    }
    if (response.json.firmware.installCount > 0) {
      return deny(
        'firmware-install-running',
        'Firmware is being installed on this instance right now. Try again in a moment. Nothing changed.',
      );
    }
    return allow();
  }

  const handlers = {
    'graph create-concept': checkCreateConcept,
    'graph create-element': checkCreateElement,
    'graph add-relationship': checkAddRelationship,
    'graph update-node': checkUpdateNode,
    'graph add-to-concept': checkAddToConcept,
    'graph add-property': checkAddProperty,
    'graph update-property': checkUpdateProperty,
  };

  function checkKeyInputTypes(full, inputs) {
    if (inputs !== undefined && !isObject(inputs)) {
      return deny('invalid-input-type', `Inputs for '${full}' must be an object. Nothing changed.`);
    }
    if (!inputs) return null;
    const keyFields = KEY_INPUTS_BY_WRITE[full] || [];
    for (const field of keyFields) {
      if (Object.prototype.hasOwnProperty.call(inputs, field) && inputs[field] !== undefined && typeof inputs[field] !== 'string') {
        return deny('invalid-input-type', `Input '${field}' on '${full}' must be plain text. Nothing changed.`);
      }
    }
    return null;
  }

  return {
    checkNoFirmwareInstall,
    async checkWrite({ op, inputs, operations }) {
      const full = op ? `${op.group} ${op.name}` : '';
      const handler = Object.prototype.hasOwnProperty.call(handlers, full) ? handlers[full] : null;
      if (!handler) {
        return deny(
          'firmware-check-unavailable',
          `Write '${full || 'unknown'}' has no firmware-lock rule in the HTTP server. Nothing changed.`,
        );
      }
      const keyTypeRefusal = checkKeyInputTypes(full, inputs);
      if (keyTypeRefusal) return keyTypeRefusal;
      const verdict = await handler(inputs, operations);
      if (!verdict || verdict.allow !== true) return verdict;
      return checkNoFirmwareInstall();
    },
  };
}
