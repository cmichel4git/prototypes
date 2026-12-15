import { CHANGE_TYPES } from './bpmnDiff.utils';

const DEFAULT_ZOOM = 1;

function getCanvasContainer(canvas) {
  if (typeof canvas.getContainer === 'function') {
    return canvas.getContainer();
  }

  return canvas._container;
}

/**
 * Center the viewer on a diagram point at the given zoom level (1 = 100%).
 */
export function focusViewerOnPoint(viewer, point, zoom = DEFAULT_ZOOM) {
  if (!viewer || !point) {
    return false;
  }

  const canvas = viewer.get('canvas');
  const container = getCanvasContainer(canvas);

  if (!container) {
    return false;
  }

  const width = container.clientWidth / zoom;
  const height = container.clientHeight / zoom;

  canvas.zoom(zoom, 'auto');
  canvas.viewbox({
    x: point.x - width / 2,
    y: point.y - height / 2,
    width,
    height,
  });

  return true;
}

/**
 * Center the viewer on a diagram element at 100% zoom.
 */
export function focusViewerOnElement(viewer, elementId, zoom = DEFAULT_ZOOM) {
  if (!viewer || !elementId) {
    return false;
  }

  const canvas = viewer.get('canvas');
  const elementRegistry = viewer.get('elementRegistry');
  const element = elementRegistry.get(elementId);

  if (!element) {
    return false;
  }

  canvas.zoom(zoom, 'auto');

  if (typeof canvas.scrollToElement === 'function') {
    canvas.scrollToElement(element);
    return true;
  }

  return focusViewerOnPoint(
    viewer,
    {
      x: element.x + (element.width || 0) / 2,
      y: element.y + (element.height || 0) / 2,
    },
    zoom
  );
}

/**
 * Center the viewer on raw BPMNDI bounds (used for added-element overlays).
 */
export function focusViewerOnBounds(viewer, bounds, zoom = DEFAULT_ZOOM) {
  if (!viewer || !bounds) {
    return false;
  }

  return focusViewerOnPoint(
    viewer,
    {
      x: bounds.x + (bounds.width || 0) / 2,
      y: bounds.y + (bounds.height || 0) / 2,
    },
    zoom
  );
}

/**
 * Focus the relevant diagram(s) in side-by-side diff at 100% zoom.
 */
export function focusDiffChange(viewerA, viewerB, change) {
  if (!change) {
    return false;
  }

  if (change.grouped && change.changes?.length) {
    return focusDiffElement(viewerA, viewerB, change.id, change.changes);
  }

  switch (change.type) {
    case CHANGE_TYPES.ADDED:
      return focusViewerOnElement(viewerB, change.id);
    case CHANGE_TYPES.REMOVED:
      return focusViewerOnElement(viewerA, change.id);
    case CHANGE_TYPES.CHANGED:
    case CHANGE_TYPES.LAYOUT_CHANGED: {
      const focusedA = viewerA ? focusViewerOnElement(viewerA, change.id) : false;
      const focusedB = viewerB ? focusViewerOnElement(viewerB, change.id) : false;
      return focusedA || focusedB;
    }
    default:
      return false;
  }
}

/**
 * Focus diagrams for an element that may have multiple change types.
 */
export function focusDiffElement(viewerA, viewerB, elementId, changes) {
  if (!elementId || !changes?.length) {
    return false;
  }

  const types = new Set(changes.map((change) => change.type));
  let focused = false;

  if (types.has(CHANGE_TYPES.ADDED) && viewerB) {
    focused = focusViewerOnElement(viewerB, elementId) || focused;
  }

  if (types.has(CHANGE_TYPES.REMOVED) && viewerA) {
    focused = focusViewerOnElement(viewerA, elementId) || focused;
  }

  if (types.has(CHANGE_TYPES.CHANGED) || types.has(CHANGE_TYPES.LAYOUT_CHANGED)) {
    if (viewerA) {
      focused = focusViewerOnElement(viewerA, elementId) || focused;
    }
    if (viewerB) {
      focused = focusViewerOnElement(viewerB, elementId) || focused;
    }
  }

  return focused;
}
