class CustomPaletteProvider {
  constructor(palette, create, elementFactory) {
    this._create = create;
    this._elementFactory = elementFactory;

    palette.registerProvider(this);
  }

  getPaletteEntries() {
    const elementFactory = this._elementFactory;
    const create = this._create;

    function startCreateCallActivity(event) {
      const callActivityShape = elementFactory.createShape({ type: 'bpmn:CallActivity' });
      create.start(event, callActivityShape);
    }

    function startCreateReused(event) {
      const shape = elementFactory.createShape({ type: 'reused:ReusedCallActivity' });
      create.start(event, shape);
    }

    return function (entries) {
      // Remove hand tool
      delete entries['hand-tool'];

      // Remove gateways
      delete entries['create.gateway'];
      delete entries['create.exclusive-gateway'];
      delete entries['create.inclusive-gateway'];
      delete entries['create.parallel-gateway'];
      delete entries['create.event-based-gateway'];

      // Add Call Activity
      entries['create.call-activity'] = {
        group: 'activity',
        className: 'bpmn-icon-call-activity',
        title: 'Create a Call Activity',
        action: {
          dragstart: startCreateCallActivity,
          click: startCreateCallActivity
        }
      };

      // Add Reused Call Activity
      entries['create.reused-call-activity'] = {
        group: 'activity',
        className: 'bpmn-icon-call-activity',
        title: 'Create a Reused Call Activity',
        action: {
          dragstart: startCreateReused,
          click: startCreateReused
        }
      };

      return entries;
    };
  }
}

CustomPaletteProvider.$inject = ['palette', 'create', 'elementFactory'];

const CustomPaletteModule = {
  __init__: ['customPaletteProvider'],
  customPaletteProvider: ['type', CustomPaletteProvider]
};

export default CustomPaletteModule;
