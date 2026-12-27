import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionValueProperties,
  optionConfirmDataSchema,
  optionCommonNonPropertyFields,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const SELECT_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  addConfirm: 'addConfirm',
  editConfirm: 'editConfirm',
  deleteConfirm: 'deleteConfirm',
  deferLoadFinished: 'deferLoadFinished',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const SELECT_MODE_VALUES = ['list', 'group', 'table', 'tree', 'chained', 'associated'] as const

function enumProp(
  name: string,
  values: readonly string[],
  options: { defaultValue?: string | number | boolean | null; descriptionKey?: boolean; editorPrecision?: number } = {},
): ComponentPropertyContract {
  return {
    name,
    labelKey: `Select.property.${name}`,
    ...(options.descriptionKey ? { descriptionKey: `Select.property.${name}.description` } : {}),
    valueType: 'string',
    edit: 'auto',
    options: values.map((value) => ({ labelKey: `Select.property.${name}.option.${value}`, value })),
    ...(options.defaultValue !== undefined ? { defaultValue: options.defaultValue } : {}),
  }
}

function numberAuto(name: string, descriptionKey = false): ComponentPropertyContract {
  return {
    name,
    labelKey: `Select.property.${name}`,
    ...(descriptionKey ? { descriptionKey: `Select.property.${name}.description` } : {}),
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  }
}

const SELECT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  enumProp('selectMode', SELECT_MODE_VALUES, { descriptionKey: true }),
  enumProp('searchResultMode', SELECT_MODE_VALUES, { descriptionKey: true }),
  { name: 'searchResultColumns', labelKey: 'Select.property.searchResultColumns', valueType: 'array', edit: 'custom' },
  { name: 'columns', labelKey: 'Select.property.columns', valueType: 'array', edit: 'custom' },
  { name: 'menuTpl', labelKey: 'Select.property.menuTpl', valueType: 'schema', edit: 'custom' },
  numberAuto('maxTagCount'),
  { name: 'valuesNoWrap', labelKey: 'Select.property.valuesNoWrap', valueType: 'boolean', edit: 'auto' },
  { name: 'defaultCheckAll', labelKey: 'Select.property.defaultCheckAll', valueType: 'boolean', edit: 'auto' },
  { name: 'checkAllLabel', labelKey: 'Select.property.checkAllLabel', valueType: 'string', edit: 'auto' },
  { name: 'createBtnLabel', labelKey: 'Select.property.createBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'optionLabel', labelKey: 'Select.property.optionLabel', valueType: 'string', edit: 'auto' },
  { name: 'noResultsText', labelKey: 'Select.property.noResultsText', valueType: 'string', edit: 'auto' },
  { name: 'searchPlaceholder', labelKey: 'Select.property.searchPlaceholder', valueType: 'string', edit: 'auto' },
  { name: 'showInvalidMatch', labelKey: 'Select.property.showInvalidMatch', valueType: 'boolean', edit: 'auto' },
  numberAuto('virtualThreshold', true),
  { name: 'itemHeight', labelKey: 'Select.property.itemHeight', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'overlay', labelKey: 'Select.property.overlay', valueType: 'object', edit: 'custom' },
  { name: 'popOverContainerSelector', labelKey: 'Select.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'Select.property.mobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'loading', labelKey: 'Select.property.loading', valueType: 'boolean', edit: 'auto' },
  { name: 'loadingConfig', labelKey: 'Select.property.loadingConfig', valueType: 'object', edit: 'custom' },
  { name: 'overflowTagPopover', labelKey: 'Select.property.overflowTagPopover', valueType: 'object', edit: 'custom' },
  { name: 'optionClassName', labelKey: 'Select.property.optionClassName', valueType: 'string', edit: 'auto' },
  { name: 'mobileClassName', labelKey: 'Select.property.mobileClassName', valueType: 'string', edit: 'auto' },
  { name: 'editable', labelKey: 'Select.property.editable', valueType: 'boolean', edit: 'auto' },
  { name: 'removable', labelKey: 'Select.property.removable', valueType: 'boolean', edit: 'auto' },
  { name: 'addApi', labelKey: 'Select.property.addApi', valueType: 'object', edit: 'custom' },
  { name: 'addControls', labelKey: 'Select.property.addControls', valueType: 'array', edit: 'custom' },
  { name: 'addDialog', labelKey: 'Select.property.addDialog', valueType: 'object', edit: 'custom' },
  { name: 'editApi', labelKey: 'Select.property.editApi', valueType: 'object', edit: 'custom' },
  { name: 'editControls', labelKey: 'Select.property.editControls', valueType: 'array', edit: 'custom' },
  { name: 'editDialog', labelKey: 'Select.property.editDialog', valueType: 'object', edit: 'custom' },
  { name: 'editInitApi', labelKey: 'Select.property.editInitApi', valueType: 'object', edit: 'custom' },
  { name: 'deleteApi', labelKey: 'Select.property.deleteApi', valueType: 'object', edit: 'custom' },
  { name: 'deleteConfirmText', labelKey: 'Select.property.deleteConfirmText', valueType: 'string', edit: 'auto', descriptionKey: 'Select.property.deleteConfirmText.description' },
  { name: 'deferApi', labelKey: 'Select.property.deferApi', valueType: 'object', edit: 'custom' },
  { name: 'deferField', labelKey: 'Select.property.deferField', valueType: 'string', edit: 'auto' },
  { name: 'onlyChildren', labelKey: 'Select.property.onlyChildren', valueType: 'boolean', edit: 'auto', descriptionKey: 'Select.property.onlyChildren.description' },
  { name: 'autoCheckChildren', labelKey: 'Select.property.autoCheckChildren', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'initiallyOpen', labelKey: 'Select.property.initiallyOpen', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'unfoldedLevel', labelKey: 'Select.property.unfoldedLevel', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'itemActions', labelKey: 'Select.property.itemActions', valueType: 'object', edit: 'custom' },
  { name: 'leftOptions', labelKey: 'Select.property.leftOptions', valueType: 'array', edit: 'custom' },
  { name: 'leftDefaultValue', labelKey: 'Select.property.leftDefaultValue', valueType: 'string', edit: 'custom' },
  enumProp('leftMode', ['list', 'tree']),
  enumProp('rightMode', ['list', 'table', 'tree', 'chained']),
  { name: 'clearValueOnSourceChange', labelKey: 'Select.property.clearValueOnSourceChange', valueType: 'boolean', edit: 'auto', descriptionKey: 'Select.property.clearValueOnSourceChange.description' },
  { name: 'unique', labelKey: 'Select.property.unique', valueType: 'boolean', edit: 'auto' },
  { name: 'initFetch', labelKey: 'Select.property.initFetch', valueType: 'boolean', edit: 'auto' },
  { name: 'initFetchOn', labelKey: 'Select.property.initFetchOn', valueType: 'string', edit: 'auto' },
  ...createOptionValueProperties('Select'),
]

export const SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsProperties(),
  SELECT_OWN_PROPERTIES,
])

export const SELECT_STYLES: readonly ComponentStyleContract[] = []

export const SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SELECT_EVENT.change,
    eventLabel: 'Select.event.change',
    description: 'Select.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.focus,
    eventLabel: 'Select.event.focus',
    description: 'Select.event.focus.description',
    dataSchema: optionsValueDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.blur,
    eventLabel: 'Select.event.blur',
    description: 'Select.event.blur.description',
    dataSchema: optionsValueDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.addConfirm,
    eventLabel: 'Select.event.addConfirm',
    description: 'Select.event.addConfirm.description',
    dataSchema: optionConfirmDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.editConfirm,
    eventLabel: 'Select.event.editConfirm',
    description: 'Select.event.editConfirm.description',
    dataSchema: optionConfirmDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.deleteConfirm,
    eventLabel: 'Select.event.deleteConfirm',
    description: 'Select.event.deleteConfirm.description',
    dataSchema: optionConfirmDataSchema('Select'),
  },
  {
    eventName: SELECT_EVENT.deferLoadFinished,
    eventLabel: 'Select.event.deferLoadFinished',
    description: 'Select.event.deferLoadFinished.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Select.event.data.data',
            properties: {
              value: { title: 'Select.event.data.value' },
              items: { type: 'array', title: 'Select.event.data.items' },
              result: { type: 'object', title: 'Select.event.data.result' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('Select'),
]

export interface SelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SELECT_NON_PROPERTY_FIELDS: Record<string, SelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('Select', 'change/focus/blur/*Confirm/deferLoadFinished 与宿主鼠标事件由事件契约声明；onEvent 映射本身在事件页编辑，切语言不改 eventName 键。'),
  readOnly: { owner: 'Select.vue locked 仅读 props.disabled（SchemaRenderer disabled/disabledOn 计算）', reason: 'Select.vue 未读取 schema.readOnly/readOnlyOn；静态只读展示由 G4 static/staticOn/staticSchema 承担。' },
  readOnlyOn: { owner: 'Select.vue locked 未消费 readOnlyOn', reason: 'Select.vue 不读取 readOnlyOn，避免提供写了不生效的假开关；条件只读展示可用 staticOn。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Select.vue', reason: 'SELECT_STYLES 显式 []；Select.vue 未调用 useCustomStyle，不伪造 themeCss 区域，原值透传保真。' },
  'themeCss.selectControlClassName': { owner: 'Amis 编辑器 Select themeCss 区域在 Vamis Select.vue 未挂载', reason: 'Vamis Select.vue 无 useCustomStyle，themeCss.selectControlClassName 不生成 CSS，不声明契约样式区域。' },
  'themeCss.selectPopoverClassName': { owner: 'Amis 编辑器 Select 弹层 themeCss 区域在 Vamis 未挂载', reason: '弹层在 VamisOverlay/VamisPopUp 中渲染，Select.vue 无对应 useCustomStyle 键，不伪造 themeCss 编辑区。' },
  wrapperCustomStyle: { owner: '无组件级 useCustomStyle 注入：Select.vue（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值随 Schema 深等透传。' },
  'overlay.width': { owner: 'Select.vue overlay 对象内嵌键（calcSelectOverlayWidth）', reason: '嵌套路径 overlay.width 由 overlay 整体源码编辑，不按扁平 key 写入污染 Schema。' },
  'overlay.align': { owner: 'Select.vue overlay 对象内嵌键（selectOverlayPlacement）', reason: '嵌套路径 overlay.align 在 overlay custom 只读对象内维护（left/center/right）。' },
  'overlay.height': { owner: 'Select.vue overlay 对象内嵌键（selectPopupHeight 移动端弹层高度）', reason: '嵌套路径 overlay.height 在 overlay 整体配置中维护，不拆扁平路径。' },
}

export const SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'select',
  scenarioTypes: ['multi-select'],
  properties: SELECT_PROPERTIES,
  styles: SELECT_STYLES,
  events: SELECT_EVENTS,
}
