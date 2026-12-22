/**
 * MCP-side HTTP firmware lock (Proposed ADR mcp-server/0008).
 *
 * Keeps firmware's own core locked to remote HTTP writes even when the owner turns instance-side firmware safety
 * off for direct work, while allowing additions beside the core (owner sections in `tapestryOwnSections`,
 * new elements in firmware concepts, and links of new types) and leaving stdio untouched.
 *
 * Discovers the instance's node-inspection and concept-inspection read operations generically from the live
 * operations list's declared inputs and result schemas (ADR mcp-server/0001), with zero hardcoded firmware name
 * lists or read tool names. Fails closed if a required read operation is unavailable or fails unexpectedly.
 *
 * Replaceable alone: anything implementing `FIRMWARE_GUARD_METHODS` (`checkWrite`) can swap in.
 */

export const FIRMWARE_GUARD_METHODS = Object.freeze(['checkWrite']);

const RESERVED_SECTION_KEYS = new Set(['word', 'graphContext']);
const FIRMWARE_SET_LINK_TAGS = Object.freeze(['nodeFrom', 'nodeTo', 'relationshipType']);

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
const deny = (code, message) => ({ allow: false, code, message });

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
      response = await client.callOperation(op, inputs);
    } catch (err) {
      return {
        ok: false,
        refusal: deny(
          'firmware-check-unavailable',
          `Cannot check firmware lock because ${roleLabel} read failed (${err && err.message ? err.message : err}). Nothing changed.`,
        ),
      };
    }
    if (response && response.status >= 200 && response.status < 300
      && response.json && response.json.success === true && isObject(response.json.data)) {
      return { ok: true, data: response.json.data };
    }
    // Declared client refusals (400/404/409 with an error code) mean the target does not exist or is not
    // that kind of node; letting the write proceed lets the instance return its normal refusal unchanged.
    if (response && (response.status === 400 || response.status === 404 || response.status === 409)
      && response.json && typeof response.json.code === 'string') {
      return { ok: false, declaredRefusal: true, code: response.json.code };
    }
    return {
      ok: false,
      refusal: deny(
        'firmware-check-unavailable',
        `Cannot check firmware lock: ${roleLabel} read answered HTTP ${response ? response.status : 'unknown'}. Nothing changed.`,
      ),
    };
  }

  function inspectNode(operations, nodeKey) {
    const op = findNodeInspector(operations);
    const hasView = op && op.inputs && op.inputs.view;
    return invokeInspector(op, 'node', hasView ? { node: nodeKey, view: 'full' } : { node: nodeKey });
  }

  function inspectConcept(operations, conceptKey) {
    const op = findConceptInspector(operations);
    return invokeInspector(op, 'concept', { concept: conceptKey });
  }

  async function checkAddProperty(inputs, operations) {
    if (!inputs || typeof inputs.concept !== 'string' || !inputs.concept) return allow();
    const res = await inspectConcept(operations, inputs.concept);
    if (!res.ok) return res.declaredRefusal ? allow() : res.refusal;
    if (res.data.firmware === true) {
      return deny(
        'firmware-locked',
        'Firmware concepts are locked over HTTP even when instance firmware safety is off. Nothing changed.',
      );
    }
    return allow();
  }

  async function checkUpdateProperty(inputs, operations) {
    if (!inputs || typeof inputs.property !== 'string' || !inputs.property) return allow();
    const res = await inspectNode(operations, inputs.property);
    if (!res.ok) return res.declaredRefusal ? allow() : res.refusal;
    const nodeData = res.data;
    if (nodeData.node && nodeData.node.firmware === true) {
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
    const owningConcepts = (Array.isArray(nodeData.partOf) ? nodeData.partOf : [])
      .filter((p) => p && typeof p.concept === 'string' && (p.as === 'property' || p.as === 'primaryProperty'));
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
    if (!res.ok) return res.declaredRefusal ? allow() : res.refusal;
    const nodeData = res.data;
    if (!nodeData.node || nodeData.node.firmware !== true) return allow();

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
    if (!inputs || typeof inputs.node !== 'string' || !inputs.node
      || typeof inputs.concept !== 'string' || !inputs.concept) {
      return allow();
    }
    const res = await inspectNode(operations, inputs.node);
    if (!res.ok) return res.declaredRefusal ? allow() : res.refusal;
    const nodeData = res.data;
    if (!nodeData.node || nodeData.node.firmware !== true) return allow();

    // Firmware set-link nodes are locked whole.
    if (hasFirmwareSetLinkTags(nodeData.tags)) {
      return deny(
        'firmware-locked',
        'Firmware set-link nodes are locked over HTTP. Nothing changed.',
      );
    }

    // Adding a firmware element or header to another concept keeps the section beside (`tapestryOwnSections`)
    // without touching firmware's own JSON. Refuse if the target concept shares a section key that firmware's
    // own letter already holds, so nothing can shadow or overwrite firmware's own section or marked fields.
    const cRes = await inspectConcept(operations, inputs.concept);
    if (!cRes.ok) return cRes.declaredRefusal ? allow() : cRes.refusal;
    const oKey = cRes.data.concept && typeof cRes.data.concept.key === 'string' ? cRes.data.concept.key : null;
    const letter = isObject(nodeData.fields) && isObject(nodeData.fields.letter) ? nodeData.fields.letter : {};
    if (oKey && hasOwn(letter, oKey)) {
      return deny(
        'firmware-locked',
        'Adding a section with the same key as firmware\'s own section is locked over HTTP. Nothing changed.',
      );
    }
    return allow();
  }

  return {
    async checkWrite({ op, inputs, operations }) {
      const full = op ? `${op.group} ${op.name}` : '';
      if (full === 'graph add-property') return checkAddProperty(inputs, operations);
      if (full === 'graph update-property') return checkUpdateProperty(inputs, operations);
      if (full === 'graph update-node') return checkUpdateNode(inputs, operations);
      if (full === 'graph add-to-concept') return checkAddToConcept(inputs, operations);
      return allow();
    },
  };
}
