class CustomContextPadProvider {
  constructor(contextPad) {
    contextPad.registerProvider(this);
  }

  getContextPadEntries() {
    return function (entries) {
      // Prune unsupported default actions from the context pad
      delete entries['append.gateway'];
      delete entries['append.intermediate-event'];
      delete entries['append.text-annotation'];

      // Filter out gateway items from the 'Change element' submenu if present
      if (entries.replace && entries.replace.options && entries.replace.options.entries) {
        entries.replace.options.entries = entries.replace.options.entries.filter((opt) => {
          return !opt.label?.toLowerCase().includes('gateway');
        });
      }

      return entries;
    };
  }
}

CustomContextPadProvider.$inject = ['contextPad'];

const CustomContextPadModule = {
  __init__: ['customContextPadProvider'],
  customContextPadProvider: ['type', CustomContextPadProvider]
};

export default CustomContextPadModule;
