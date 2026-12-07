export default function CustomContextPadProvider(
  config,
  contextPad,
  create,
  elementFactory,
  injector,
  contextPadProvider,
  bpmnReplace
) {
  this._contextPad = contextPad;
  this._create = create;
  this._elementFactory = elementFactory;
  this._injector = injector;
  this._contextPadProvider = contextPadProvider;
  this._bpmnReplace = bpmnReplace;

  // Register ourselves as a provider
  contextPad.registerProvider(this);
}

// Match function parameters' order to injection tokens
CustomContextPadProvider.$inject = [
  'config',
  'contextPad',
  'create',
  'elementFactory',
  'injector',
  'contextPadProvider',
  'bpmnReplace'
];

CustomContextPadProvider.prototype.getContextPadEntries = function(element) {
  // Get the built-in context pad entries
  const entries = this._contextPadProvider.getContextPadEntries(element);
  console.log('## Context pad entry keys:', Object.keys(entries));

  // “replace” is the 'Change element' submenu. We can filter out gateway items from it.
  if (entries.replace && entries.replace.options && entries.replace.options.entries) {
    // Filter out any label referencing “Gateway”
    entries.replace.options.entries = entries.replace.options.entries.filter(opt => {
      return !opt.label?.toLowerCase().includes('gateway');
    });

    // If you want to remove “Change element” altogether, just delete the entire entry:
    // delete entries.replace;
  }

  return entries;
};