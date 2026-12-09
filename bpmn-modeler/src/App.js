import React from 'react';
import { BpmnModeler } from '@miragon/camunda-web-modeler';
import 'diagram-js-minimap/assets/diagram-js-minimap.css';
import './bpmn-js-override.css';
import useBPMNSetup from './BPMNSetup';

const SaveIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

const MinimapIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
    <line x1="8" y1="2" x2="8" y2="18" />
    <line x1="16" y1="6" x2="16" y2="22" />
  </svg>
);

const App = () => {
  const {
    xml,
    onEvent,
    xmlTabOptions,
    modelerTabOptions,
    onSaveClicked,
    isDiagramActive,
    isMinimapOpen,
    onToggleMinimap
  } = useBPMNSetup();

  return (
    <div style={{ height: '100vh', position: 'relative' }}>
      <div className="bpmn-floating-toolbar">
        <button
          type="button"
          className="bpmn-toolbar-icon-btn"
          onClick={onSaveClicked}
          title="Save Diagram"
          aria-label="Save Diagram"
        >
          <SaveIcon />
        </button>

        {isDiagramActive && (
          <button
            type="button"
            className={`bpmn-toolbar-icon-btn${isMinimapOpen ? ' is-active' : ''}`}
            onClick={onToggleMinimap}
            title={isMinimapOpen ? 'Hide Minimap' : 'Show Minimap'}
            aria-label={isMinimapOpen ? 'Hide Minimap' : 'Show Minimap'}
            aria-pressed={isMinimapOpen}
          >
            <MinimapIcon />
          </button>
        )}
      </div>

      <BpmnModeler
        xml={xml}
        onEvent={onEvent}
        xmlTabOptions={xmlTabOptions}
        modelerTabOptions={modelerTabOptions}
      />
    </div>
  );
};

export default App;
