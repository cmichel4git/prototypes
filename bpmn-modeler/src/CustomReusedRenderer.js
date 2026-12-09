import BaseRenderer from 'diagram-js/lib/draw/BaseRenderer';
import { append as svgAppend, create as svgCreate } from 'tiny-svg';
import { is } from 'bpmn-js/lib/util/ModelUtil';

const HIGH_PRIORITY = 2000;

class CustomReusedRenderer extends BaseRenderer {
  constructor(eventBus, bpmnRenderer) {
    super(eventBus, HIGH_PRIORITY);
    this._bpmnRenderer = bpmnRenderer;
  }

  canRender(element) {
    if (!element || element.type === 'label') return false;
    return is(element, 'reused:ReusedCallActivity');
  }

  drawShape(parentNode, element) {
    // Temporarily render using the CallActivity handler to reuse visuals
    const originalType = element.type;
    element.type = 'bpmn:CallActivity';
    const shape = this._bpmnRenderer.drawShape(parentNode, element);
    element.type = originalType;

    // Add a dashed blue outline and a small "R" badge to distinguish the custom type
    const outline = svgCreate('rect');
    outline.setAttribute('x', 0);
    outline.setAttribute('y', 0);
    outline.setAttribute('width', element.width);
    outline.setAttribute('height', element.height);
    outline.setAttribute('fill', 'none');
    outline.setAttribute('stroke', '#2e74ff');
    outline.setAttribute('stroke-width', '2');
    outline.setAttribute('stroke-dasharray', '6,3');
    svgAppend(parentNode, outline);

    const badge = svgCreate('text');
    badge.setAttribute('x', String(element.width - 6));
    badge.setAttribute('y', '14');
    badge.setAttribute('text-anchor', 'end');
    badge.setAttribute('font-size', '11');
    badge.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
    badge.setAttribute('fill', '#2e74ff');
    badge.textContent = 'R';
    svgAppend(parentNode, badge);

    return shape;
  }

  getShapePath(shape) {
    return this._bpmnRenderer.getShapePath(shape);
  }
}

CustomReusedRenderer.$inject = ['eventBus', 'bpmnRenderer'];

const CustomReusedRendererModule = {
  __init__: ['customReusedRenderer'],
  customReusedRenderer: ['type', CustomReusedRenderer]
};

export default CustomReusedRendererModule;
