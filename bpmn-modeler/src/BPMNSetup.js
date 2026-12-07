import { useCallback, useMemo, useState } from 'react';
import { isContentSavedEvent } from '@miragon/camunda-web-modeler';
import CustomPaletteProvider from './CustomPaletteProvider';
import CustomContextPadProvider from './CustomContextPadProvider';

/*const EMPTY_BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                  id="Definitions_1"
                  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_1" isExecutable="true"/>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1"/>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;*/

const BPMN = `<?xml version="1.0" encoding="UTF-8"?>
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

export default function useBPMNSetup() {
  console.log('== BPMN setup ==');
  const [xml, setXml] = useState(BPMN);

  const onEvent = useCallback((event) => {
    if (isContentSavedEvent(event)) {
      setXml(event.data.xml);
    }
  }, []);

  const onSaveClicked = useCallback(() => {
    // handle saving, e.g., trigger an event or console.log
    console.log('Saved XML:', xml);
  }, [xml]);

  const xmlTabOptions = useMemo(() => ({}), []);
  /*const modelerTabOptions = useMemo(() => ({
    modelerOptions: {
      additionalModules: [
        {
          __init__: ['customPaletteProvider', 'customContextPadProvider'],
          customPaletteProvider: ['type', CustomPaletteProvider],
          customContextPadProvider: ['type', CustomContextPadProvider]
        }
      ]
    },
    propertiesPanelOptions: {}
  }), []);*/
  const modelerTabOptions = useMemo(() => ({}), []);
  const modelerModules = useMemo(() => (
    [
      {
        __init__: ['customPaletteProvider', 'customContextPadProvider'],
        customPaletteProvider: ['type', CustomPaletteProvider],
        customContextPadProvider: ['type', CustomContextPadProvider]
      }
    ]
  ), []);

  return {
    xml,
    onEvent,
    xmlTabOptions,
    modelerTabOptions,
    modelerModules,
    onSaveClicked
  };
}