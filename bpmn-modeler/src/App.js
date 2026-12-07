import React from 'react';
import { BpmnModeler } from '@miragon/camunda-web-modeler';
import useBPMNSetup from './BPMNSetup';
import './App.css';

const App = () => {
  const {
    xml,
    onEvent,
    xmlTabOptions,
    modelerTabOptions,
    modelerModules,
    onSaveClicked
  } = useBPMNSetup();

  return (
    <div style={{ height: '100vh' }}>
      <button
        onClick={onSaveClicked}
        style={{
          position: 'absolute',
          zIndex: 100,
          top: 25,
          left: 'calc(50% - 100px)',
          fontWeight: 'bold',
          minWidth: '200px',
          minHeight: '40px',
          backgroundColor: 'yellow',
          borderWidth: '1px',
          borderRadius: '4px'
        }}
      >
        Save Diagram
      </button>

      <BpmnModeler
        xml={xml}
        onEvent={onEvent}
        xmlTabOptions={xmlTabOptions}
        modelerTabOptions={modelerTabOptions}
        modelerModules={modelerModules}
      />
    </div>
  );
};

export default App;