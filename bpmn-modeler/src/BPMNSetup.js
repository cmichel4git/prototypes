import { useCallback, useMemo, useRef, useState } from 'react';
import { isBpmnIoEvent, isContentSavedEvent, isUIUpdateRequiredEvent } from '@miragon/camunda-web-modeler';
import minimapModule from 'diagram-js-minimap';

import CustomPaletteProvider from './CustomPaletteProvider';
import CustomContextPadProvider from './CustomContextPadProvider';
import CustomReusedRenderer from './CustomReusedRenderer';
import ReusedPropertiesProvider from './ReusedPropertiesProvider';
import reusedDescriptor from './moddle/reused.json';
import { filterToSupportedElementsAndProperties } from './BpmnFilter';

const INITIAL_BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
                  id="Definitions_1"
                  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_1" isExecutable="true">
    <bpmn:startEvent id="StartEvent_1" name="Start" />
    <bpmn:task id="Task_1" name="Task 1" />
    <bpmn:exclusiveGateway id="Gateway_1" name="Decision" />
    <bpmn:task id="Task_2" name="Task 2" />
    <bpmn:endEvent id="EndEvent_1" name="End" />

    <bpmn:sequenceFlow id="Flow_1" sourceRef="StartEvent_1" targetRef="Task_1" />
    <bpmn:sequenceFlow id="Flow_2" sourceRef="Task_1" targetRef="Gateway_1" />
    <bpmn:sequenceFlow id="Flow_3" sourceRef="Gateway_1" targetRef="Task_2" />
    <bpmn:sequenceFlow id="Flow_4" sourceRef="Task_2" targetRef="EndEvent_1" />
  </bpmn:process>

  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="StartEvent_1_di" bpmnElement="StartEvent_1">
        <dc:Bounds x="100" y="100" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_1_di" bpmnElement="Task_1">
        <dc:Bounds x="160" y="90" width="100" height="56" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Gateway_1_di" bpmnElement="Gateway_1" isMarkerVisible="true">
        <dc:Bounds x="290" y="95" width="50" height="50" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_2_di" bpmnElement="Task_2">
        <dc:Bounds x="370" y="90" width="100" height="56" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="EndEvent_1_di" bpmnElement="EndEvent_1">
        <dc:Bounds x="500" y="100" width="36" height="36" />
      </bpmndi:BPMNShape>

      <bpmndi:BPMNEdge id="Flow_1_di" bpmnElement="Flow_1">
        <di:waypoint x="136" y="118" />
        <di:waypoint x="160" y="118" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_2_di" bpmnElement="Flow_2">
        <di:waypoint x="260" y="118" />
        <di:waypoint x="290" y="118" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_3_di" bpmnElement="Flow_3">
        <di:waypoint x="340" y="118" />
        <di:waypoint x="370" y="118" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_4_di" bpmnElement="Flow_4">
        <di:waypoint x="470" y="118" />
        <di:waypoint x="500" y="118" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

function injectDropShadowFilter(modeler) {
  try {
    const canvas = modeler.get('canvas');
    const svg = canvas?.getContainer()?.querySelector('svg');
    if (!svg) return;

    let defs = svg.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.insertBefore(defs, svg.firstChild);
    }

    if (!defs.querySelector('#bpmn-drop-shadow')) {
      const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
      filter.setAttribute('id', 'bpmn-drop-shadow');
      filter.setAttribute('x', '-20%');
      filter.setAttribute('y', '-20%');
      filter.setAttribute('width', '140%');
      filter.setAttribute('height', '140%');

      const feDropShadow = document.createElementNS('http://www.w3.org/2000/svg', 'feDropShadow');
      feDropShadow.setAttribute('dx', '0');
      feDropShadow.setAttribute('dy', '2');
      feDropShadow.setAttribute('stdDeviation', '2');
      feDropShadow.setAttribute('flood-color', '#000');
      feDropShadow.setAttribute('flood-opacity', '0.25');

      filter.appendChild(feDropShadow);
      defs.appendChild(filter);
    }
  } catch (_e) {
    // ignore if canvas SVG is not yet mounted
  }
}

export default function useBPMNSetup() {
  const [xml, setXml] = useState(INITIAL_BPMN);
  const [isDiagramActive, setIsDiagramActive] = useState(true);
  const [isMinimapOpen, setIsMinimapOpen] = useState(true);
  const xmlRef = useRef(INITIAL_BPMN);
  const modelerRef = useRef();
  const hasSanitizedInitialXml = useRef(false);

  const onEvent = useCallback((event) => {
    if (isUIUpdateRequiredEvent(event)) {
      setIsDiagramActive(Boolean(event.data?.isActive));
      return;
    }

    if (isContentSavedEvent(event)) {
      xmlRef.current = event.data.xml;
      setXml(event.data.xml);
      return;
    }

    if (isBpmnIoEvent(event) && event.event === 'import.done') {
      const modeler = modelerRef.current;
      if (!modeler) return;

      // Open minimap and inject SVG drop-shadow filter on diagram load
      try {
        modeler.get('minimap').open();
        setIsMinimapOpen(true);
      } catch (_e) {
        // ignore if minimap is unavailable
      }
      injectDropShadowFilter(modeler);

      // Sanitize initial XML once using the modeler's moddle instance
      if (!hasSanitizedInitialXml.current) {
        hasSanitizedInitialXml.current = true;
        const currentXml = xmlRef.current;
        (async () => {
          try {
            const moddle = modeler.get('moddle');
            const { xml: filteredXml, excludedElements, excludedProperties } =
              await filterToSupportedElementsAndProperties(currentXml, { moddle, mode: 'strict' });

            if (process.env.NODE_ENV !== 'production') {
              if (excludedElements.length > 0) {
                console.debug('Excluded BPMN elements not supported:', excludedElements);
              }
              if (excludedProperties.length > 0) {
                console.debug('Excluded BPMN properties not supported:', excludedProperties);
              }
            }

            if (filteredXml && filteredXml !== currentXml) {
              xmlRef.current = filteredXml;
              setXml(filteredXml);
            }
          } catch (err) {
            console.error('Failed to sanitize BPMN XML:', err);
          }
        })();
      }
    }
  }, []);

  const onSaveClicked = useCallback(async () => {
    try {
      const modeler = modelerRef.current;
      let savedXml = xmlRef.current;
      if (modeler) {
        const result = await modeler.save();
        savedXml = result.xml;
        xmlRef.current = savedXml;
        setXml(savedXml);
      }

      const blob = new Blob([savedXml], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'diagram.bpmn';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to save diagram:', err);
    }
  }, []);

  const onToggleMinimap = useCallback(() => {
    try {
      const minimap = modelerRef.current?.get('minimap');
      if (!minimap) return;
      minimap.toggle();
      setIsMinimapOpen(minimap.isOpen());
    } catch (_e) {
      // ignore if minimap is unavailable
    }
  }, []);

  const xmlTabOptions = useMemo(() => ({}), []);

  const modelerTabOptions = useMemo(() => ({
    bpmnJsOptions: {
      moddleExtensions: {
        reused: reusedDescriptor
      },
      additionalModules: [
        minimapModule,
        CustomPaletteProvider,
        CustomContextPadProvider,
        CustomReusedRenderer,
        ReusedPropertiesProvider
      ]
    },
    modelerOptions: {
      refs: [modelerRef]
    },
    propertiesPanelOptions: {}
  }), []);

  return {
    xml,
    onEvent,
    xmlTabOptions,
    modelerTabOptions,
    onSaveClicked,
    isDiagramActive,
    isMinimapOpen,
    onToggleMinimap
  };
}
