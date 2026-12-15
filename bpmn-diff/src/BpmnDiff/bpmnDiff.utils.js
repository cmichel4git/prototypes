/**
 * Helpers for formatting BPMN diff results from bpmn-js-differ.
 */

export const CHANGE_TYPES = {
  ADDED: 'added',
  REMOVED: 'removed',
  CHANGED: 'changed',
  LAYOUT_CHANGED: 'layoutChanged',
};

export const CHANGE_LABELS = {
  [CHANGE_TYPES.ADDED]: 'Added',
  [CHANGE_TYPES.REMOVED]: 'Deleted',
  [CHANGE_TYPES.CHANGED]: 'Updated',
  [CHANGE_TYPES.LAYOUT_CHANGED]: 'Layout changed',
};

function formatBpmnType($type) {
  return ($type || 'Element').replace(/^bpmn:/, '');
}

export function formatElementLabel(model) {
  if (!model) {
    return 'Unknown element';
  }

  const type = formatBpmnType(model.$type);
  const name = model.name ? ` "${model.name}"` : '';
  const id = model.id ? ` (${model.id})` : '';

  return `${type}${name}${id}`;
}

const ATTR_LABELS = {
  name: 'Name',
  id: 'ID',
  sourceRef: 'Source',
  targetRef: 'Target',
  default: 'Default flow',
  isExecutable: 'Executable',
  processRef: 'Process',
  calledElement: 'Called element',
  conditionExpression: 'Condition',
  documentation: 'Documentation',
  loopCharacteristics: 'Loop',
  eventDefinitions: 'Event definition',
};

function humanizeAttrName(key) {
  return ATTR_LABELS[key] || key
    .replace(/Ref$/, '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

/**
 * Turn a BPMN/moddle diff value into plain text (avoids [object Object]).
 */
export function formatDiffValue(value) {
  if (value == null || value === '') {
    return '(empty)';
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '(empty list)';
    }
    return value.map(formatDiffValue).join(', ');
  }

  if (typeof value === 'object') {
    if (value.$type) {
      const type = formatBpmnType(value.$type);
      if (value.name) {
        return `${type} "${value.name}"`;
      }
      if (value.id) {
        return `${type} (${value.id})`;
      }
      if (value.body != null && value.body !== '') {
        return `${type}: ${value.body}`;
      }
      return type;
    }

    if (value.name || value.id || value.body != null) {
      const parts = [];
      if (value.name) {
        parts.push(`"${value.name}"`);
      }
      if (value.id) {
        parts.push(`(${value.id})`);
      }
      if (value.body != null && value.body !== '') {
        parts.push(String(value.body));
      }
      if (parts.length > 0) {
        return parts.join(' ');
      }
    }

    const keys = Object.keys(value).filter((key) => !key.startsWith('$') && key !== '__proto__');
    if (keys.length === 0) {
      return '(object)';
    }
    if (keys.length <= 4) {
      return keys
        .map((key) => `${humanizeAttrName(key)}: ${formatDiffValue(value[key])}`)
        .join(', ');
    }
  }

  return String(value);
}

function collectAttributeChangeLines(attrs, prefix = '') {
  if (!attrs || typeof attrs !== 'object') {
    return [];
  }

  const lines = [];

  Object.entries(attrs).forEach(([key, change]) => {
    const label = prefix ? `${prefix} › ${humanizeAttrName(key)}` : humanizeAttrName(key);

    if (!change || typeof change !== 'object') {
      return;
    }

    if ('oldValue' in change || 'newValue' in change) {
      const from = formatDiffValue(change.oldValue);
      const to = formatDiffValue(change.newValue);
      lines.push(`${label}: ${from} → ${to}`);
      return;
    }

    lines.push(...collectAttributeChangeLines(change, label));
  });

  return lines;
}

export function formatAttributeChanges(attrs) {
  const lines = collectAttributeChangeLines(attrs);

  if (lines.length === 0) {
    return 'Attributes updated';
  }

  return lines.join('\n');
}

/**
 * Build a lookup map from element id to change metadata for hover tooltips.
 * When an element has multiple change types, layout-only is included only if
 * no semantic change exists (legacy single-entry lookup).
 */
export function buildChangeLookup(changes) {
  const lookup = {};

  Object.entries(changes._added || {}).forEach(([id, model]) => {
    lookup[id] = {
      id,
      type: CHANGE_TYPES.ADDED,
      label: CHANGE_LABELS[CHANGE_TYPES.ADDED],
      summary: formatElementLabel(model),
      details: 'New element in version B',
      model,
    };
  });

  Object.entries(changes._removed || {}).forEach(([id, model]) => {
    lookup[id] = {
      id,
      type: CHANGE_TYPES.REMOVED,
      label: CHANGE_LABELS[CHANGE_TYPES.REMOVED],
      summary: formatElementLabel(model),
      details: 'Element removed in version B',
      model,
    };
  });

  Object.entries(changes._changed || {}).forEach(([id, change]) => {
    lookup[id] = {
      id,
      type: CHANGE_TYPES.CHANGED,
      label: CHANGE_LABELS[CHANGE_TYPES.CHANGED],
      summary: formatElementLabel(change.model),
      details: formatAttributeChanges(change.attrs),
      model: change.model,
      attrs: change.attrs,
    };
  });

  Object.entries(changes._layoutChanged || {}).forEach(([id, model]) => {
    if (lookup[id]) {
      return;
    }

    lookup[id] = {
      id,
      type: CHANGE_TYPES.LAYOUT_CHANGED,
      label: CHANGE_LABELS[CHANGE_TYPES.LAYOUT_CHANGED],
      summary: formatElementLabel(model),
      details: 'Position or size changed on the diagram',
      model,
    };
  });

  return lookup;
}

function createAddedEntry(id, model, customizeEntry) {
  const entry = {
    id,
    type: CHANGE_TYPES.ADDED,
    label: CHANGE_LABELS[CHANGE_TYPES.ADDED],
    summary: formatElementLabel(model),
    details: 'New element in version B',
    model,
  };
  return customizeEntry ? customizeEntry(entry) : entry;
}

function createRemovedEntry(id, model, customizeEntry) {
  const entry = {
    id,
    type: CHANGE_TYPES.REMOVED,
    label: CHANGE_LABELS[CHANGE_TYPES.REMOVED],
    summary: formatElementLabel(model),
    details: 'Element removed in version B',
    model,
  };
  return customizeEntry ? customizeEntry(entry) : entry;
}

function createChangedEntry(id, change, customizeEntry) {
  const entry = {
    id,
    type: CHANGE_TYPES.CHANGED,
    label: CHANGE_LABELS[CHANGE_TYPES.CHANGED],
    summary: formatElementLabel(change.model),
    details: formatAttributeChanges(change.attrs),
    model: change.model,
    attrs: change.attrs,
  };
  return customizeEntry ? customizeEntry(entry) : entry;
}

function createLayoutEntry(id, model, customizeEntry) {
  const entry = {
    id,
    type: CHANGE_TYPES.LAYOUT_CHANGED,
    label: CHANGE_LABELS[CHANGE_TYPES.LAYOUT_CHANGED],
    summary: formatElementLabel(model),
    details: 'Position or size changed on the diagram',
    model,
  };
  return customizeEntry ? customizeEntry(entry) : entry;
}

const TYPE_SORT_ORDER = [
  CHANGE_TYPES.ADDED,
  CHANGE_TYPES.REMOVED,
  CHANGE_TYPES.CHANGED,
  CHANGE_TYPES.LAYOUT_CHANGED,
];

function sortChangeEntries(entries) {
  return [...entries].sort((a, b) => {
    const typeDiff = TYPE_SORT_ORDER.indexOf(a.type) - TYPE_SORT_ORDER.indexOf(b.type);
    if (typeDiff !== 0) {
      return typeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * All semantic change entries (includes layout alongside updated on same element).
 */
export function buildFlatChangeEntries(changes, options = {}) {
  const { customizeEntry } = options;
  const entries = [];

  Object.entries(changes._added || {}).forEach(([id, model]) => {
    entries.push(createAddedEntry(id, model, customizeEntry));
  });

  Object.entries(changes._removed || {}).forEach(([id, model]) => {
    entries.push(createRemovedEntry(id, model, customizeEntry));
  });

  Object.entries(changes._changed || {}).forEach(([id, change]) => {
    entries.push(createChangedEntry(id, change, customizeEntry));
  });

  Object.entries(changes._layoutChanged || {}).forEach(([id, model]) => {
    entries.push(createLayoutEntry(id, model, customizeEntry));
  });

  return sortChangeEntries(entries);
}

/**
 * Group flat entries by BPMN element id with combined labels and details.
 */
export function buildGroupedChangeList(flatEntries) {
  const groups = new Map();

  flatEntries.forEach((entry) => {
    if (!groups.has(entry.id)) {
      groups.set(entry.id, {
        id: entry.id,
        summary: entry.summary,
        changes: [],
        types: [],
      });
    }

    const group = groups.get(entry.id);
    group.changes.push(entry);
    if (!group.types.includes(entry.type)) {
      group.types.push(entry.type);
    }
  });

  return [...groups.values()]
    .map((group) => {
      const sortedTypes = [...group.types].sort(
        (a, b) => TYPE_SORT_ORDER.indexOf(a) - TYPE_SORT_ORDER.indexOf(b)
      );

      return {
        id: group.id,
        grouped: true,
        type: sortedTypes[0],
        types: sortedTypes,
        label: sortedTypes.map((type) => CHANGE_LABELS[type]).join(', '),
        summary: group.summary,
        details: group.changes
          .map((entry) => `${entry.label}: ${entry.details}`)
          .join('\n'),
        changes: sortChangeEntries(group.changes),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function buildDisplayChangeList(flatEntries, groupByElement) {
  if (groupByElement) {
    return buildGroupedChangeList(flatEntries);
  }
  return flatEntries;
}

export function getChangesForElement(flatEntries, elementId) {
  return flatEntries.filter((entry) => entry.id === elementId);
}

export function buildHoverChangeEntry(flatEntries, elementId) {
  const entries = getChangesForElement(flatEntries, elementId);
  if (entries.length === 0) {
    return null;
  }
  if (entries.length === 1) {
    return entries[0];
  }

  const grouped = buildGroupedChangeList(entries);
  return grouped[0] || entries[0];
}

/**
 * Flat list of changes for the sidebar, sorted by type then id.
 */
export function buildChangeList(changes, options = {}) {
  return buildFlatChangeEntries(changes, options);
}

export function countChanges(changes) {
  return {
    added: Object.keys(changes._added || {}).length,
    removed: Object.keys(changes._removed || {}).length,
    changed: Object.keys(changes._changed || {}).length,
    layoutChanged: Object.keys(changes._layoutChanged || {}).length,
  };
}
