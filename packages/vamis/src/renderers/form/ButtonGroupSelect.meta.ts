import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { ACTION_PROPERTIES } from '../Action.meta'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionReadOnlyProperties,
  createOptionValueProperties,
  optionCommonNonPropertyFields,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const BUTTON_GROUP_SELECT_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

function actionLevelValues(): readonly (string | number | boolean | null)[] {
  const prop = ACTION_PROPERTIES.find((item) => item.name === 'level')
  return (prop?.options || []).map((option) => option.value)
}

const BTN_LEVEL_OPTIONS = actionLevelValues().map((value) => ({
  labelKey: `ButtonGroupSelect.property.btnLevel.option.${String(value)}`,
  value,
}))

const APPEARANCE_OPTIONS = [
  { labelKey: 'ButtonGroupSelect.property.appearance.option.default', value: 'default' },
  { labelKey: 'ButtonGroupSelect.property.appearance.option.separated', value: 'separated' },
  { labelKey: 'ButtonGroupSelect.property.appearance.option.text', value: 'text' },
  { labelKey: 'ButtonGroupSelect.property.appearance.option.segmented', value: 'segmented' },
]

const BUTTON_GROUP_SELECT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'btnLevel', labelKey: 'ButtonGroupSelect.property.btnLevel', valueType: 'string', edit: 'auto', options: BTN_LEVEL_OPTIONS.map((o) => ({ ...o })) },
  { name: 'btnActiveLevel', labelKey: 'ButtonGroupSelect.property.btnActiveLevel', valueType: 'string', edit: 'auto', options: BTN_LEVEL_OPTIONS.map((o) => ({ ...o })) },
  { name: 'btnClassName', labelKey: 'ButtonGroupSelect.property.btnClassName', valueType: 'string', edit: 'auto' },
  { name: 'btnActiveClassName', labelKey: 'ButtonGroupSelect.property.btnActiveClassName', valueType: 'string', edit: 'auto' },
  { name: 'vertical', labelKey: 'ButtonGroupSelect.property.vertical', valueType: 'boolean', edit: 'auto' },
  { name: 'tiled', labelKey: 'ButtonGroupSelect.property.tiled', valueType: 'boolean', edit: 'auto' },
  { name: 'block', labelKey: 'ButtonGroupSelect.property.block', valueType: 'boolean', edit: 'auto' },
  { name: 'appearance', labelKey: 'ButtonGroupSelect.property.appearance', valueType: 'string', edit: 'auto', options: APPEARANCE_OPTIONS.map((o) => ({ ...o })) },
  { name: 'badge', labelKey: 'ButtonGroupSelect.property.badge', valueType: 'object', edit: 'custom' },
  { name: 'buttons', labelKey: 'ButtonGroupSelect.property.buttons', valueType: 'array', edit: 'custom' },
  ...createOptionReadOnlyProperties('ButtonGroupSelect'),
  ...createOptionValueProperties('ButtonGroupSelect'),
]

export const BUTTON_GROUP_SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'creatable'] }),
  createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
  BUTTON_GROUP_SELECT_OWN_PROPERTIES,
])

export const BUTTON_GROUP_SELECT_STYLES: readonly ComponentStyleContract[] = []

export const BUTTON_GROUP_SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: BUTTON_GROUP_SELECT_EVENT.change,
    eventLabel: 'ButtonGroupSelect.event.change',
    description: 'ButtonGroupSelect.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('ButtonGroupSelect'),
  },
  ...createHostMouseEvents('ButtonGroupSelect'),
]

export interface ButtonGroupSelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const BUTTON_GROUP_SELECT_NON_PROPERTY_FIELDS: Record<string, ButtonGroupSelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('ButtonGroupSelect', 'change 由 useOptionsControl 派发；fallback buttons 子按钮只派发自身动作与外层宿主鼠标事件，不触发 ButtonGroupSelect 的 change。'),
  autoComplete: { owner: 'optionsControl 补全接口（ButtonGroupSelect 无补全输入框）', reason: 'ButtonGroupSelect 不渲染补全输入 UI，不声明 autoComplete。' },
  creatable: { owner: 'optionsControl 新增配置（ButtonGroupSelect 模板无新增按钮）', reason: 'ButtonGroupSelect 模板不渲染新增入口，不声明 creatable。' },
  searchable: { owner: 'optionsControl filtered（ButtonGroupSelect 渲染 ctl.options）', reason: 'ButtonGroupSelect 直接渲染 ctl.options 且无搜索框，不消费 searchable。' },
  searchApi: { owner: 'optionsControl searchApi（依赖 keyword）', reason: 'ButtonGroupSelect 无搜索输入绑定，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl filteredCandidates', reason: 'ButtonGroupSelect 渲染 ctl.options 不受 filterOption 影响。' },
  checkAll: { owner: 'Amis Select/Checkboxes 全选能力（ButtonGroupSelect 模板未读取 checkAll）', reason: 'ButtonGroupSelect.vue 全文未读取 schema.checkAll，无全选 UI，不声明 checkAll。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll 检索分支', reason: 'ButtonGroupSelect 无全选与搜索 UI，不声明 checkAllBySearch。' },
  hideSelected: { owner: 'optionsControl filtered omitSelectedOptions', reason: 'ButtonGroupSelect 直接渲染全部 ctl.options，不消费 hideSelected。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：ButtonGroupSelect.vue', reason: 'BUTTON_GROUP_SELECT_STYLES 显式 []；按钮主题由 btnLevel/btnActiveLevel/btnClassName 与 G4 size 消费，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'ButtonGroupSelect.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值随 Schema 透传。' },
}

export const BUTTON_GROUP_SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'button-group-select',
  properties: BUTTON_GROUP_SELECT_PROPERTIES,
  styles: BUTTON_GROUP_SELECT_STYLES,
  events: BUTTON_GROUP_SELECT_EVENTS,
}
