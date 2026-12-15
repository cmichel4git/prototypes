import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BpmnViewer from 'bpmn-js/lib/NavigatedViewer';
import { BpmnModdle } from 'bpmn-moddle';
import { diff } from 'bpmn-js-differ';
import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';
import 'bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css';
import {
  buildChangeList,
  buildDisplayChangeList,
  buildHoverChangeEntry,
  countChanges,
  CHANGE_TYPES,
  CHANGE_LABELS,
} from './bpmnDiff.utils';
import {
  focusDiffChange,
} from './bpmnViewerFocus';
import {
  buildChangeTooltipState,
  getTooltipAnchorFromListItem,
} from './bpmnChangeTooltip.utils';
import { buildXmlDiffResult } from './bpmnXmlDiff.utils';
import './BpmnDiff.css';

const COMPARISON_TYPE = {
  XML: 'xml',
  SEMANTIC: 'semantic',
};

const MARKER_CLASSES = {
  [CHANGE_TYPES.ADDED]: 'bpmn-diff-marker-added',
  [CHANGE_TYPES.REMOVED]: 'bpmn-diff-marker-removed',
  [CHANGE_TYPES.CHANGED]: 'bpmn-diff-marker-changed',
  [CHANGE_TYPES.LAYOUT_CHANGED]: 'bpmn-diff-marker-layout',
};

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

async function parseBpmnXml(xml) {
  const moddle = new BpmnModdle();
  const { rootElement } = await moddle.fromXML(xml);
  return rootElement;
}

function destroyViewer(viewer) {
  if (viewer) {
    viewer.destroy();
  }
}

function isViewerDiagramReady(viewer) {
  if (!viewer) {
    return false;
  }

  try {
    const elementRegistry = viewer.get('elementRegistry');
    return elementRegistry.getAll().some((element) => element.type !== 'root');
  } catch {
    return false;
  }
}

function isMarkerableElement(element) {
  return Boolean(element && element.type !== 'root' && element.type !== 'label');
}

function safeFitViewport(viewer) {
  if (!isViewerDiagramReady(viewer)) {
    return;
  }

  try {
    const canvas = viewer.get('canvas');
    if (typeof canvas.resized === 'function') {
      canvas.resized();
    }
    canvas.zoom('fit-viewport');
  } catch {
    // Ignore zoom errors while the viewer is being recreated or resized.
  }
}

function clearMarkers(viewer) {
  if (!viewer || !isViewerDiagramReady(viewer)) {
    return;
  }

  const canvas = viewer.get('canvas');
  const elementRegistry = viewer.get('elementRegistry');

  elementRegistry.getAll().forEach((element) => {
    if (!isMarkerableElement(element)) {
      return;
    }

    Object.values(MARKER_CLASSES).forEach((markerClass) => {
      try {
        canvas.removeMarker(element.id, markerClass);
      } catch {
        // Ignore marker cleanup on elements that are not fully initialized yet.
      }
    });
  });
}

function applyMarkerEntry(viewer, entry) {
  if (!viewer || !entry || !isViewerDiagramReady(viewer)) {
    return;
  }

  const canvas = viewer.get('canvas');
  const elementRegistry = viewer.get('elementRegistry');
  const element = elementRegistry.get(entry.id);

  if (!isMarkerableElement(element)) {
    return;
  }

  const markerClass = MARKER_CLASSES[entry.type];
  if (markerClass) {
    try {
      canvas.addMarker(entry.id, markerClass);
    } catch {
      // Skip markers for elements that are not on the rendered diagram.
    }
  }
}

function applyMarkerEntryOnViewers(viewerA, viewerB, entry) {
  const showOnA = [
    CHANGE_TYPES.REMOVED,
    CHANGE_TYPES.CHANGED,
    CHANGE_TYPES.LAYOUT_CHANGED,
  ].includes(entry.type);
  const showOnB = [
    CHANGE_TYPES.ADDED,
    CHANGE_TYPES.CHANGED,
    CHANGE_TYPES.LAYOUT_CHANGED,
  ].includes(entry.type);

  if (showOnA) {
    applyMarkerEntry(viewerA, entry);
  }
  if (showOnB) {
    applyMarkerEntry(viewerB, entry);
  }
}

function refreshDiffMarkers(viewerA, viewerB, flatEntries, focusSelectedOnly, selectedChangeId) {
  if (
    !viewerA
    || !viewerB
    || !flatEntries
    || !isViewerDiagramReady(viewerA)
    || !isViewerDiagramReady(viewerB)
  ) {
    return;
  }

  clearMarkers(viewerA);
  clearMarkers(viewerB);

  if (focusSelectedOnly && !selectedChangeId) {
    return;
  }

  const entries = focusSelectedOnly && selectedChangeId
    ? flatEntries.filter((entry) => entry.id === selectedChangeId)
    : flatEntries;

  entries.forEach((entry) => {
    applyMarkerEntryOnViewers(viewerA, viewerB, entry);
  });
}

const VIEWER_LAYOUT = {
  HORIZONTAL: 'horizontal',
  VERTICAL: 'vertical',
};

function BpmnDiff() {
  const viewerARef = useRef(null);
  const viewerBRef = useRef(null);
  const containerARef = useRef(null);
  const containerBRef = useRef(null);
  const changeLookupRef = useRef({});
  const flatChangeListRef = useRef([]);
  const diagramsReadyRef = useRef(false);
  const comparisonTypeRef = useRef(null);
  const showTooltipForChangeRef = useRef(() => {});
  const hideTooltipRef = useRef(() => {});
  const mousePositionRef = useRef({ x: 0, y: 0 });
  const tooltipPinnedRef = useRef(false);
  const focusSelectedOnlyRef = useRef(false);
  const selectedChangeIdRef = useRef(null);

  const [fileA, setFileA] = useState(null);
  const [fileB, setFileB] = useState(null);
  const [xmlA, setXmlA] = useState('');
  const [xmlB, setXmlB] = useState('');
  const [changes, setChanges] = useState(null);
  const [flatChangeList, setFlatChangeList] = useState([]);
  const [xmlChangeList, setXmlChangeList] = useState([]);
  const [changeCounts, setChangeCounts] = useState(null);
  const [comparisonType, setComparisonType] = useState(null);
  const [error, setError] = useState('');
  const [isComparing, setIsComparing] = useState(false);
  const [comparingMode, setComparingMode] = useState(null);
  const [hasCompared, setHasCompared] = useState(false);
  const [tooltip, setTooltip] = useState(null);
  const [selectedChangeId, setSelectedChangeId] = useState(null);
  const [viewerLayout, setViewerLayout] = useState(VIEWER_LAYOUT.HORIZONTAL);
  const [focusSelectedOnly, setFocusSelectedOnly] = useState(false);
  const [groupByElement, setGroupByElement] = useState(false);

  const displayChangeList = useMemo(() => {
    if (comparisonType === COMPARISON_TYPE.XML) {
      return xmlChangeList;
    }
    if (comparisonType === COMPARISON_TYPE.SEMANTIC) {
      return buildDisplayChangeList(flatChangeList, groupByElement);
    }
    return [];
  }, [comparisonType, flatChangeList, xmlChangeList, groupByElement]);

  useEffect(() => {
    comparisonTypeRef.current = comparisonType;
  }, [comparisonType]);

  useEffect(() => {
    focusSelectedOnlyRef.current = focusSelectedOnly;
  }, [focusSelectedOnly]);

  useEffect(() => {
    selectedChangeIdRef.current = selectedChangeId;
  }, [selectedChangeId]);

  const hideTooltip = useCallback(() => {
    if (tooltipPinnedRef.current) {
      return;
    }
    setTooltip(null);
  }, []);

  const showTooltipForChange = useCallback((change, position) => {
    const anchor = position || {
      x: mousePositionRef.current.x + 12,
      y: mousePositionRef.current.y + 12,
    };

    if (position?.pinned) {
      tooltipPinnedRef.current = true;
    } else {
      tooltipPinnedRef.current = false;
    }

    setTooltip(buildChangeTooltipState(change, anchor));
  }, []);

  const showTooltipForElement = useCallback((element) => {
    const change = comparisonTypeRef.current === COMPARISON_TYPE.SEMANTIC
      ? buildHoverChangeEntry(flatChangeListRef.current, element.id)
      : changeLookupRef.current[element.id];

    if (!change) {
      hideTooltipRef.current();
      return;
    }

    if (
      focusSelectedOnlyRef.current
      && selectedChangeIdRef.current
      && element.id !== selectedChangeIdRef.current
    ) {
      if (!tooltipPinnedRef.current) {
        hideTooltipRef.current();
      }
      return;
    }

    tooltipPinnedRef.current = false;
    showTooltipForChangeRef.current(change);
  }, []);

  useEffect(() => {
    hideTooltipRef.current = hideTooltip;
  }, [hideTooltip]);

  useEffect(() => {
    showTooltipForChangeRef.current = (change, position) => {
      showTooltipForChange(change, position);
    };
  }, [showTooltipForChange]);

  const setupHoverHandlers = useCallback((viewer) => {
    const eventBus = viewer.get('eventBus');

    eventBus.on('element.hover', 500, (event) => {
      const { element } = event;
      if (!element || element.type === 'label') {
        return;
      }

      showTooltipForElement(element);
    });

    eventBus.on('element.out', 500, () => {
      hideTooltipRef.current();
    });
  }, [showTooltipForElement]);

  const createViewer = useCallback((containerRef, viewerRef) => {
    destroyViewer(viewerRef.current);

    if (!containerRef.current) {
      return null;
    }

    const viewer = new BpmnViewer({
      container: containerRef.current,
    });

    setupHoverHandlers(viewer);
    viewerRef.current = viewer;
    return viewer;
  }, [setupHoverHandlers]);

  useEffect(() => {
    const trackMouse = (event) => {
      mousePositionRef.current = { x: event.clientX, y: event.clientY };
    };

    window.addEventListener('mousemove', trackMouse);
    return () => window.removeEventListener('mousemove', trackMouse);
  }, []);

  useEffect(() => {
    createViewer(containerARef, viewerARef);
    createViewer(containerBRef, viewerBRef);

    return () => {
      destroyViewer(viewerARef.current);
      destroyViewer(viewerBRef.current);
      viewerARef.current = null;
      viewerBRef.current = null;
      diagramsReadyRef.current = false;
    };
  }, [createViewer]);

  useEffect(() => {
    if (!hasCompared) {
      return;
    }

    const viewerA = viewerARef.current;
    const viewerB = viewerBRef.current;

    const timer = window.setTimeout(() => {
      [viewerA, viewerB].forEach((viewer) => {
        safeFitViewport(viewer);
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [viewerLayout, hasCompared]);

  useEffect(() => {
    if (
      !hasCompared
      || comparisonType !== COMPARISON_TYPE.SEMANTIC
      || !diagramsReadyRef.current
    ) {
      return;
    }

    refreshDiffMarkers(
      viewerARef.current,
      viewerBRef.current,
      flatChangeListRef.current,
      focusSelectedOnly,
      selectedChangeId
    );
  }, [hasCompared, comparisonType, focusSelectedOnly, selectedChangeId, flatChangeList, groupByElement]);

  const resetComparisonState = useCallback(() => {
    setHasCompared(false);
    setComparisonType(null);
    setChanges(null);
    setFlatChangeList([]);
    setXmlChangeList([]);
    setChangeCounts(null);
    setSelectedChangeId(null);
    changeLookupRef.current = {};
    flatChangeListRef.current = [];
    diagramsReadyRef.current = false;
    tooltipPinnedRef.current = false;
    setTooltip(null);

    const viewerA = viewerARef.current;
    const viewerB = viewerBRef.current;
    if (viewerA) {
      clearMarkers(viewerA);
    }
    if (viewerB) {
      clearMarkers(viewerB);
    }
  }, []);

  const handleFileSelect = async (file, side) => {
    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith('.bpmn')) {
      setError('Please select a .bpmn file.');
      return;
    }

    setError('');

    try {
      const xml = await readFileAsText(file);

      if (side === 'A') {
        setFileA(file);
        setXmlA(xml);
      } else {
        setFileB(file);
        setXmlB(xml);
      }

      setHasCompared(false);
      resetComparisonState();
    } catch (readError) {
      setError(readError.message || 'Failed to read the selected file.');
    }
  };

  const loadDiagrams = async () => {
    diagramsReadyRef.current = false;

    const viewerA = viewerARef.current;
    const viewerB = viewerBRef.current;

    if (!viewerA || !viewerB) {
      throw new Error('Diagram viewers are not initialized.');
    }

    await Promise.all([
      viewerA.importXML(xmlA),
      viewerB.importXML(xmlB),
    ]);

    const loadedViewerA = viewerARef.current;
    const loadedViewerB = viewerBRef.current;

    if (!loadedViewerA || !loadedViewerB) {
      throw new Error('Diagram viewers were unavailable after import.');
    }

    safeFitViewport(loadedViewerA);
    safeFitViewport(loadedViewerB);
    diagramsReadyRef.current = true;

    return { viewerA: loadedViewerA, viewerB: loadedViewerB };
  };

  const compareSemantic = async () => {
    if (!xmlA || !xmlB) {
      setError('Select both version A and version B .bpmn files before comparing.');
      return;
    }

    setIsComparing(true);
    setComparingMode(COMPARISON_TYPE.SEMANTIC);
    setError('');
    setSelectedChangeId(null);
    hideTooltip();
    tooltipPinnedRef.current = false;
    setTooltip(null);

    try {
      const [definitionsA, definitionsB] = await Promise.all([
        parseBpmnXml(xmlA),
        parseBpmnXml(xmlB),
      ]);

      const diffResult = diff(definitionsA, definitionsB);
      const flatEntries = buildChangeList(diffResult);

      flatChangeListRef.current = flatEntries;
      setChanges(diffResult);
      setFlatChangeList(flatEntries);
      setXmlChangeList([]);
      setChangeCounts(countChanges(diffResult));
      setComparisonType(COMPARISON_TYPE.SEMANTIC);

      const { viewerA, viewerB } = await loadDiagrams();

      refreshDiffMarkers(viewerA, viewerB, flatEntries, focusSelectedOnly, selectedChangeId);
      setHasCompared(true);
    } catch (compareError) {
      setError(compareError.message || 'Failed to compare the BPMN diagrams semantically.');
      resetComparisonState();
    } finally {
      setIsComparing(false);
      setComparingMode(null);
    }
  };

  const compareXml = async () => {
    if (!xmlA || !xmlB) {
      setError('Select both version A and version B .bpmn files before comparing.');
      return;
    }

    setIsComparing(true);
    setComparingMode(COMPARISON_TYPE.XML);
    setError('');
    setSelectedChangeId(null);
    hideTooltip();
    tooltipPinnedRef.current = false;
    setTooltip(null);

    try {
      const xmlDiff = buildXmlDiffResult(xmlA, xmlB);

      changeLookupRef.current = xmlDiff.lookup;
      setChanges(null);
      setFlatChangeList([]);
      flatChangeListRef.current = [];
      setXmlChangeList(xmlDiff.changes);
      setChangeCounts(xmlDiff.counts);
      setComparisonType(COMPARISON_TYPE.XML);

      const { viewerA, viewerB } = await loadDiagrams();

      clearMarkers(viewerA);
      clearMarkers(viewerB);
      setHasCompared(true);
    } catch (compareError) {
      setError(compareError.message || 'Failed to compare the BPMN XML files.');
      resetComparisonState();
    } finally {
      setIsComparing(false);
      setComparingMode(null);
    }
  };

  const canCompare = Boolean(xmlA && xmlB) && !isComparing;

  const handleChangeClick = useCallback((change, event) => {
    setSelectedChangeId(change.id);

    if (comparisonType === COMPARISON_TYPE.SEMANTIC) {
      focusDiffChange(viewerARef.current, viewerBRef.current, change);
    }

    showTooltipForChange(change, {
      ...getTooltipAnchorFromListItem(event),
      pinned: true,
    });
  }, [comparisonType, showTooltipForChange]);

  return (
    <div className="bpmn-diff">
      <div className="bpmn-diff-controls">
        <div className="bpmn-diff-file-picker">
          <label htmlFor="bpmn-diff-file-a">Version A</label>
          <input
            id="bpmn-diff-file-a"
            type="file"
            accept=".bpmn"
            onChange={(event) => handleFileSelect(event.target.files?.[0], 'A')}
          />
          <span className="bpmn-diff-file-name">{fileA?.name || 'No file selected'}</span>
        </div>

        <div className="bpmn-diff-file-picker">
          <label htmlFor="bpmn-diff-file-b">Version B</label>
          <input
            id="bpmn-diff-file-b"
            type="file"
            accept=".bpmn"
            onChange={(event) => handleFileSelect(event.target.files?.[0], 'B')}
          />
          <span className="bpmn-diff-file-name">{fileB?.name || 'No file selected'}</span>
        </div>

        <div className="bpmn-diff-compare-actions">
          <button
            type="button"
            className="bpmn-diff-compare-btn"
            onClick={compareXml}
            disabled={!canCompare}
          >
            {comparingMode === COMPARISON_TYPE.XML ? 'Comparing…' : 'Compare XML'}
          </button>
          <button
            type="button"
            className="bpmn-diff-compare-btn bpmn-diff-compare-btn--secondary"
            onClick={compareSemantic}
            disabled={!canCompare}
          >
            {comparingMode === COMPARISON_TYPE.SEMANTIC ? 'Comparing…' : 'Compare semantic'}
          </button>
        </div>

        <div className="bpmn-diff-layout-toggle">
          <span className="bpmn-diff-layout-toggle-label">Diagram layout</span>
          <div className="bpmn-diff-layout-toggle-group" role="group" aria-label="Diagram layout">
            <button
              type="button"
              className={`bpmn-diff-layout-btn${viewerLayout === VIEWER_LAYOUT.HORIZONTAL ? ' bpmn-diff-layout-btn--active' : ''}`}
              onClick={() => setViewerLayout(VIEWER_LAYOUT.HORIZONTAL)}
              aria-pressed={viewerLayout === VIEWER_LAYOUT.HORIZONTAL}
            >
              Left / Right
            </button>
            <button
              type="button"
              className={`bpmn-diff-layout-btn${viewerLayout === VIEWER_LAYOUT.VERTICAL ? ' bpmn-diff-layout-btn--active' : ''}`}
              onClick={() => setViewerLayout(VIEWER_LAYOUT.VERTICAL)}
              aria-pressed={viewerLayout === VIEWER_LAYOUT.VERTICAL}
            >
              Top / Bottom
            </button>
          </div>
        </div>

        <label className="bpmn-diff-focus-checkbox">
          <input
            type="checkbox"
            checked={groupByElement}
            disabled={comparisonType !== COMPARISON_TYPE.SEMANTIC}
            onChange={(event) => setGroupByElement(event.target.checked)}
          />
          <span>Group by element</span>
        </label>

        <label className="bpmn-diff-focus-checkbox">
          <input
            type="checkbox"
            checked={focusSelectedOnly}
            disabled={comparisonType !== COMPARISON_TYPE.SEMANTIC}
            onChange={(event) => setFocusSelectedOnly(event.target.checked)}
          />
          <span>Focus selected change only</span>
        </label>
      </div>

      {error && <div className="bpmn-diff-error">{error}</div>}

      {changeCounts && (
        <div className="bpmn-diff-summary">
          {comparisonType === COMPARISON_TYPE.XML ? (
            <>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--mode">
                Raw XML comparison
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--added">
                Lines added: {changeCounts.added}
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--removed">
                Lines removed: {changeCounts.removed}
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--changed">
                Lines changed: {changeCounts.changed}
              </span>
            </>
          ) : (
            <>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--mode">
                Semantic comparison
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--added">
                Added: {changeCounts.added}
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--removed">
                Deleted: {changeCounts.removed}
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--changed">
                Updated: {changeCounts.changed}
              </span>
              <span className="bpmn-diff-summary-item bpmn-diff-summary-item--layout">
                Layout: {changeCounts.layoutChanged}
              </span>
            </>
          )}
        </div>
      )}

      <div className="bpmn-diff-body">
        <div className="bpmn-diff-changes-panel">
          <h3>
            List of Changes
            {comparisonType === COMPARISON_TYPE.XML ? ' (XML lines)' : comparisonType === COMPARISON_TYPE.SEMANTIC ? ' (semantic)' : ''}
          </h3>
          {displayChangeList.length > 0 ? (
            <ul className="bpmn-diff-changes-list">
              {displayChangeList.map((change) => (
                <li
                  key={change.grouped ? `group-${change.id}` : `${change.type}-${change.id}`}
                  className={`bpmn-diff-change-item${selectedChangeId === change.id ? ' bpmn-diff-change-item--selected' : ''}`}
                  onClick={(event) => handleChangeClick(change, event)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleChangeClick(change, event);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  {change.grouped ? (
                    <div className="bpmn-diff-change-types">
                      {change.types.map((type) => (
                        <span
                          key={`${change.id}-${type}`}
                          className={`bpmn-diff-change-type bpmn-diff-change-type--${type}`}
                        >
                          {type === CHANGE_TYPES.REMOVED ? 'Deleted' : CHANGE_LABELS[type]}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className={`bpmn-diff-change-type bpmn-diff-change-type--${change.type}`}>
                      {change.label}
                    </div>
                  )}
                  <div className="bpmn-diff-change-summary">{change.summary}</div>
                  <div className="bpmn-diff-change-details">{change.details}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="bpmn-diff-empty">
              {hasCompared
                ? 'No differences found.'
                : 'Select two files, then Compare XML or Compare semantic.'}
            </div>
          )}
        </div>

        <div className={`bpmn-diff-viewers bpmn-diff-viewers--${viewerLayout}`}>
          <div className="bpmn-diff-viewer-panel">
            <h3>Version A</h3>
            <div className="bpmn-diff-canvas" ref={containerARef} />
          </div>

          <div className="bpmn-diff-viewer-panel">
            <h3>Version B</h3>
            <div className="bpmn-diff-canvas" ref={containerBRef} />
          </div>
        </div>
      </div>

      {tooltip && (
        <div
          className="bpmn-diff-tooltip"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className={`bpmn-diff-tooltip-type bpmn-diff-tooltip-type--${tooltip.type}`}>
            {tooltip.label}
          </div>
          <div className="bpmn-diff-tooltip-summary">{tooltip.summary}</div>
          <div className="bpmn-diff-tooltip-details">{tooltip.details}</div>
        </div>
      )}
    </div>
  );
}

export default BpmnDiff;
