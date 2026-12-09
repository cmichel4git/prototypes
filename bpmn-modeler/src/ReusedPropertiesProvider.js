import { TextFieldEntry, isTextFieldEntryEdited } from '@bpmn-io/properties-panel';
import { is } from 'bpmn-js/lib/util/ModelUtil';
import { useService } from 'bpmn-js-properties-panel';

function BaseCallActivityEntry(props) {
  const { element } = props;
  const modeling = useService('modeling');
  const translate = useService('translate');
  const debounce = useService('debounceInput');

  const getValue = () => {
    const bo = element.businessObject;
    if (!bo) return '';
    if (typeof bo.get === 'function') {
      return bo.get('reused:baseCallActivity') ?? bo.get('baseCallActivity') ?? bo.baseCallActivity ?? '';
    }
    return bo.baseCallActivity || '';
  };

  const setValue = (value) => {
    modeling.updateProperties(element, { 'reused:baseCallActivity': value || '' });
  };

  return TextFieldEntry({
    id: 'reused-baseCallActivity',
    element,
    label: translate('Base Call Activity'),
    getValue,
    setValue,
    debounce
  });
}

function createReusedGroup(element, translate) {
  return {
    id: 'reused',
    label: translate('Reused'),
    entries: [
      {
        id: 'reused-baseCallActivity',
        component: BaseCallActivityEntry,
        isEdited: isTextFieldEntryEdited
      }
    ]
  };
}

class ReusedPropertiesProvider {
  constructor(propertiesPanel, translate) {
    this._translate = translate;
    propertiesPanel.registerProvider(700, this);
  }

  getGroups(element) {
    const translate = this._translate;
    return (groups) => {
      if (is(element, 'reused:ReusedCallActivity')) {
        groups.push(createReusedGroup(element, translate));
      }
      return groups;
    };
  }
}

ReusedPropertiesProvider.$inject = ['propertiesPanel', 'translate'];

const ReusedPropertiesProviderModule = {
  __init__: ['reusedPropertiesProvider'],
  reusedPropertiesProvider: ['type', ReusedPropertiesProvider]
};

export default ReusedPropertiesProviderModule;
