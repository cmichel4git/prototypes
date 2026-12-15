/**
 * Line-based raw XML diff for BPMN .bpmn files.
 */

export const XML_CHANGE_TYPES = {
  ADDED: 'added',
  REMOVED: 'removed',
  CHANGED: 'changed',
};

const XML_CHANGE_LABELS = {
  [XML_CHANGE_TYPES.ADDED]: 'Line added',
  [XML_CHANGE_TYPES.REMOVED]: 'Line removed',
  [XML_CHANGE_TYPES.CHANGED]: 'Line changed',
};

function truncateLine(line, maxLength = 120) {
  const text = line == null ? '' : String(line);
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength)}…`;
}

/**
 * Myers-style LCS diff producing insert/delete/equal operations.
 */
function diffLines(linesA, linesB) {
  const n = linesA.length;
  const m = linesB.length;
  const lcs = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (linesA[i] === linesB[j]) {
        lcs[i][j] = lcs[i + 1][j + 1] + 1;
      } else {
        lcs[i][j] = Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (linesA[i] === linesB[j]) {
      ops.push({ type: 'equal', lineA: i + 1, lineB: j + 1, content: linesA[i] });
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      ops.push({ type: 'remove', lineA: i + 1, content: linesA[i] });
      i += 1;
    } else {
      ops.push({ type: 'insert', lineB: j + 1, content: linesB[j] });
      j += 1;
    }
  }

  while (i < n) {
    ops.push({ type: 'remove', lineA: i + 1, content: linesA[i] });
    i += 1;
  }

  while (j < m) {
    ops.push({ type: 'insert', lineB: j + 1, content: linesB[j] });
    j += 1;
  }

  return ops;
}

/**
 * Merge adjacent remove+insert into a single "changed" entry when useful.
 */
function coalesceOps(ops) {
  const result = [];
  let index = 0;

  while (index < ops.length) {
    const current = ops[index];
    const next = ops[index + 1];

    if (current.type === 'remove' && next?.type === 'insert') {
      result.push({
        type: 'change',
        lineA: current.lineA,
        lineB: next.lineB,
        contentA: current.content,
        contentB: next.content,
      });
      index += 2;
      continue;
    }

    result.push(current);
    index += 1;
  }

  return result;
}

function opToChangeEntry(op, index) {
  if (op.type === 'insert') {
    return {
      id: `xml-line-b-${op.lineB}-${index}`,
      type: XML_CHANGE_TYPES.ADDED,
      label: XML_CHANGE_LABELS[XML_CHANGE_TYPES.ADDED],
      summary: `Version B line ${op.lineB}`,
      details: truncateLine(op.content),
      lineB: op.lineB,
      content: op.content,
    };
  }

  if (op.type === 'remove') {
    return {
      id: `xml-line-a-${op.lineA}-${index}`,
      type: XML_CHANGE_TYPES.REMOVED,
      label: XML_CHANGE_LABELS[XML_CHANGE_TYPES.REMOVED],
      summary: `Version A line ${op.lineA}`,
      details: truncateLine(op.content),
      lineA: op.lineA,
      content: op.content,
    };
  }

  return {
    id: `xml-line-${op.lineA}-${op.lineB}-${index}`,
    type: XML_CHANGE_TYPES.CHANGED,
    label: XML_CHANGE_LABELS[XML_CHANGE_TYPES.CHANGED],
    summary: `Line ${op.lineA} → ${op.lineB}`,
    details: `${truncateLine(op.contentA)}\n→ ${truncateLine(op.contentB)}`,
    lineA: op.lineA,
    lineB: op.lineB,
    contentA: op.contentA,
    contentB: op.contentB,
  };
}

export function buildXmlDiffResult(xmlA, xmlB) {
  const linesA = xmlA.split(/\r?\n/);
  const linesB = xmlB.split(/\r?\n/);
  const ops = coalesceOps(diffLines(linesA, linesB));
  const changes = ops
    .filter((op) => op.type !== 'equal')
    .map((op, index) => opToChangeEntry(op, index));

  const lookup = Object.fromEntries(changes.map((change) => [change.id, change]));

  return {
    changes,
    lookup,
    counts: {
      added: changes.filter((c) => c.type === XML_CHANGE_TYPES.ADDED).length,
      removed: changes.filter((c) => c.type === XML_CHANGE_TYPES.REMOVED).length,
      changed: changes.filter((c) => c.type === XML_CHANGE_TYPES.CHANGED).length,
      layoutChanged: 0,
    },
    identical: changes.length === 0 && xmlA === xmlB,
    lineCountA: linesA.length,
    lineCountB: linesB.length,
  };
}
