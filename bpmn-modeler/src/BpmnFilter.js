// BPMN 2.0 filter and sanitizer built on top of bpmn-moddle
// This function parses BPMN XML via moddle, validates critical reference integrity,
// prunes orphaned elements and synchronizes DI accordingly. It preserves extensionElements
// and foreign-namespace attributes, including camunda:* extensions and attributes.

/**
 * @param {string} xml - Raw BPMN 2.0 XML
 * @param {{ moddle: any, mode?: 'strict'|'lax' }} options - Provide a moddle instance via modeler.get('moddle')
 * @returns {Promise<{ xml: string, excludedElements: string[], excludedProperties: string[] }>}
 */
export async function filterToSupportedElementsAndProperties(xml, options = {}) {
  const { moddle, mode = 'strict' } = options || {};
  if (!moddle) {
    throw new Error('filterToSupportedElementsAndProperties requires a moddle instance (modeler.get(\'moddle\')).');
  }

  const excludedElements = [];
  const excludedProperties = [];

  // Parse BPMN XML with lax mode to collect warnings yet keep as much as possible
  const { rootElement: definitions, warnings = [] } = await moddle.fromXML(xml, 'bpmn:Definitions', { lax: true });

  // Utility: Check if value is a moddle element
  function isElement(obj) {
    return !!(obj && typeof obj === 'object' && typeof obj.$type === 'string');
  }

  // Build descriptors cache for performance
  const descriptorCache = new Map();
  function getDescriptor(type) {
    if (!descriptorCache.has(type)) {
      descriptorCache.set(type, moddle.getTypeDescriptor(type));
    }
    return descriptorCache.get(type);
  }

  // Traverse moddle graph: collect elements, id map, and parent relations
  const elements = new Set();
  const byId = new Map();
  const parents = new Map(); // child -> Array<{ parent, prop }>

  function linkParent(child, parent, propName) {
    let arr = parents.get(child);
    if (!arr) {
      arr = [];
      parents.set(child, arr);
    }
    arr.push({ parent, propName });
  }

  function visit(element) {
    if (!isElement(element) || elements.has(element)) return;
    elements.add(element);
    if (element.id) byId.set(element.id, element);

    const desc = getDescriptor(element.$type);
    if (!desc || !Array.isArray(desc.properties)) return;

    for (const prop of desc.properties) {
      const value = element[prop.name];
      if (value == null) continue;

      if (prop.isMany) {
        if (Array.isArray(value)) {
          for (const v of value) {
            if (isElement(v)) {
              linkParent(v, element, prop.name);
              visit(v);
            }
          }
        }
      } else {
        if (isElement(value)) {
          linkParent(value, element, prop.name);
          visit(value);
        }
      }
    }
  }

  visit(definitions);

  // Identify elements that must be removed due to invalid/missing required references
  const toRemove = new Set();

  function markRemove(el, reason) {
    if (!toRemove.has(el)) {
      toRemove.add(el);
      excludedElements.push(`${el.$type}${el.id ? `#${el.id}` : ''} (${reason})`);
    }
  }

  // Helper: ensure a reference exists; if missing, either clear the property or mark for removal
  function ensureRef(element, propName, { requiredForExistence = false, label }) {
    const ref = element[propName];
    const hasValid = !!(ref && isElement(ref) && !toRemove.has(ref));
    if (!hasValid) {
      if (requiredForExistence) {
        markRemove(element, `${label || propName} missing`);
      } else if (element[propName] != null) {
        excludedProperties.push(`${element.$type}${element.id ? `#${element.id}` : ''}[@${propName}] (cleared invalid reference)`);
        element[propName] = null;
      }
    }
  }

  // First pass: apply well-known BPMN constraints
  for (const el of elements) {
    const t = el.$type;
    switch (t) {
      case 'bpmn:SequenceFlow':
      case 'bpmn:MessageFlow':
      case 'bpmn:Association': {
        ensureRef(el, 'sourceRef', { requiredForExistence: true, label: 'sourceRef' });
        ensureRef(el, 'targetRef', { requiredForExistence: true, label: 'targetRef' });
        break;
      }
      case 'bpmn:BoundaryEvent': {
        ensureRef(el, 'attachedToRef', { requiredForExistence: true, label: 'attachedToRef' });
        break;
      }
      case 'bpmn:DataInputAssociation':
      case 'bpmn:DataOutputAssociation': {
        // Arrays of references: sourceRef (many), targetRef (one)
        if (Array.isArray(el.sourceRef)) {
          const before = el.sourceRef.length;
          el.sourceRef = el.sourceRef.filter((r) => isElement(r) && !toRemove.has(r));
          if (el.sourceRef.length !== before) {
            excludedProperties.push(`${t}${el.id ? `#${el.id}` : ''}[@sourceRef] (filtered invalid references)`);
          }
        }
        ensureRef(el, 'targetRef', { requiredForExistence: true, label: 'targetRef' });
        // Remove association entirely if no valid refs remain
        const hasSources = Array.isArray(el.sourceRef) && el.sourceRef.length > 0;
        if (!hasSources || !el.targetRef) {
          markRemove(el, 'orphaned data association');
        }
        break;
      }
      default: {
        // Clear invalid default flow on tasks/gateways
        if (el.default && (!isElement(el.default) || toRemove.has(el.default))) {
          excludedProperties.push(`${t}${el.id ? `#${el.id}` : ''}[@default] (cleared invalid reference)`);
          el.default = null;
        }

        // Event definitions: clear invalid refs (message/signal/error/escalation)
        if (t.endsWith('EventDefinition')) {
          for (const key of ['messageRef', 'signalRef', 'errorRef', 'escalationRef']) {
            if (key in el && el[key] && (!isElement(el[key]) || toRemove.has(el[key]))) {
              excludedProperties.push(`${t}${el.id ? `#${el.id}` : ''}[@${key}] (cleared invalid reference)`);
              el[key] = null;
            }
          }
        }

        // Lane flowNodeRef: filter invalid
        if (t === 'bpmn:Lane' && Array.isArray(el.flowNodeRef)) {
          const before = el.flowNodeRef.length;
          el.flowNodeRef = el.flowNodeRef.filter((r) => isElement(r) && !toRemove.has(r));
          if (el.flowNodeRef.length !== before) {
            excludedProperties.push(`${t}${el.id ? `#${el.id}` : ''}[@flowNodeRef] (filtered invalid references)`);
          }
        }
      }
    }
  }

  // Second pass: remove elements marked for removal from their parents
  if (toRemove.size > 0) {
    for (const child of toRemove) {
      const links = parents.get(child) || [];
      for (const { parent, propName } of links) {
        const desc = getDescriptor(parent.$type);
        const prop = desc.properties.find((p) => p.name === propName);
        if (prop && prop.isMany && Array.isArray(parent[propName])) {
          parent[propName] = parent[propName].filter((e) => e !== child);
        } else if (parent[propName] === child) {
          parent[propName] = null;
        }
      }
    }
  }

  // Third pass: synchronize DI - remove shapes/edges referencing removed or missing BPMN elements
  function pruneDI(defs) {
    if (!defs || !Array.isArray(defs.diagrams)) return;
    for (const diagram of defs.diagrams) {
      const plane = diagram && diagram.plane;
      if (!plane) continue;
      const planeElements = Array.isArray(plane.planeElement) ? plane.planeElement : [];
      for (let i = planeElements.length - 1; i >= 0; i--) {
        const diEl = planeElements[i];
        const ref = diEl && diEl.bpmnElement;
        const invalid = !(ref && isElement(ref) && !toRemove.has(ref));
        if (invalid) {
          excludedElements.push(`${diEl.$type || 'bpmndi:Element'} (pruned DI referencing removed element)`);
          planeElements.splice(i, 1);
        }
      }
    }
  }

  pruneDI(definitions);

  // Optionally, in strict mode, clear unknown BPMN-namespace attributes captured in $attrs
  if (mode === 'strict') {
    for (const el of elements) {
      if (!el.$attrs) continue;
      // Never prune attributes on extensionElements container; its children are extension payloads
      if (el.$type === 'bpmn:ExtensionElements') continue;
      const desc = getDescriptor(el.$type);
      const allowedAttrNames = new Set((desc.properties || []).filter((p) => p.isAttr).map((p) => p.ns && p.ns.localName ? p.ns.localName : p.name));
      for (const qname of Object.keys(el.$attrs)) {
        // keep xmlns:* and xsi:* and any foreign namespace
        if (qname.startsWith('xmlns:') || qname === 'xmlns' || qname.startsWith('xsi:')) continue;
        const hasPrefix = qname.includes(':');
        const [prefix, local] = hasPrefix ? qname.split(':') : [null, qname];
        // Preserve all non-BPMN prefixes (e.g., camunda:*, reused:*)
        if (hasPrefix && prefix && prefix !== 'bpmn') continue;
        // If attribute is BPMN (no prefix or explicit bpmn:) and not allowed, drop it
        if (!allowedAttrNames.has(local)) {
          excludedProperties.push(`${el.$type}${el.id ? `#${el.id}` : ''}[@${qname}] (removed unknown attribute)`);
          delete el.$attrs[qname];
        }
      }
    }
  }

  // Serialize back to XML in a canonical way
  const { xml: sanitized } = await moddle.toXML(definitions, { format: true });

  // Include parser warnings as property removals for visibility (non-breaking)
  for (const w of warnings) {
    excludedProperties.push(`warning: ${w.message || String(w)}`);
  }

  return { xml: sanitized, excludedElements, excludedProperties };
}
