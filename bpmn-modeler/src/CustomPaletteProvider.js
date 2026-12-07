export default function CustomPaletteProvider(
    palette,
    create,
    elementFactory,
    globalConnect,
    translate,
    paletteProvider
  ) {
    this._palette = palette;
    this._create = create;
    this._elementFactory = elementFactory;
    this._globalConnect = globalConnect;
    this._translate = translate;
    this._originalPaletteProvider = paletteProvider;
  
    // Register ourselves with the palette
    palette.registerProvider(this);
  }

CustomPaletteProvider.$inject = [
    'palette',
    'create',
    'elementFactory',
    'globalConnect',
    'translate',
    'paletteProvider'
];

CustomPaletteProvider.prototype.getPaletteEntries = function(element) {
  const entries = this._originalPaletteProvider.getPaletteEntries(element);
  console.log('## Palette entry keys:', Object.keys(entries));
  
  // remove hand tool
  delete entries['hand-tool'];

  // remove all gateways
  delete entries['create.gateway'];
  delete entries['create.exclusive-gateway'];
  delete entries['create.inclusive-gateway'];
  delete entries['create.parallel-gateway'];
  delete entries['create.event-based-gateway'];

  return entries;
};