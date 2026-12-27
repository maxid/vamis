import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionReadOnlyProperties,
  createOptionValueProperties,
  optionCommonNonPropertyFields,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const LIST_SELECT_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const LIST_SELECT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'itemSchema', labelKey: 'ListSelect.property.itemSchema', valueType: 'schema', edit: 'custom' },
  { name: 'activeItemSchema', labelKey: 'ListSelect.property.activeItemSchema', valueType: 'schema', edit: 'custom' },
  { name: 'imageClassName', labelKey: 'ListSelect.property.imageClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemClassName', labelKey: 'ListSelect.property.itemClassName', valueType: 'string', edit: 'auto' },
  { name: 'listClassName', labelKey: 'ListSelect.property.listClassName', valueType: 'string', edit: 'auto' },
  { name: 'submitOnDBClick', labelKey: 'ListSelect.property.submitOnDBClick', valueType: 'boolean', edit: 'auto' },
  ...createOptionReadOnlyProperties('ListSelect'),
  ...createOptionValueProperties('ListSelect'),
]

export const LIST_SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'creatable'] }),
  createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
  LIST_SELECT_OWN_PROPERTIES,
])

export const LIST_SELECT_STYLES: readonly ComponentStyleContract[] = []

export const LIST_SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: LIST_SELECT_EVENT.change,
    eventLabel: 'ListSelect.event.change',
    description: 'ListSelect.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('ListSelect'),
  },
  ...createHostMouseEvents('ListSelect'),
]

export interface ListSelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const LIST_SELECT_NON_PROPERTY_FIELDS: Record<string, ListSelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('ListSelect', 'change 由 useOptionsControl 派发；submitOnDBClick 在 toggle 后调用父 form.submit()（派发表单自身 submit 事件而非 ListSelect 专有事件）；focus/blur 因 ctl.open 不变而从不触发。'),
  searchable: { owner: 'optionsControl filtered（ListSelect 渲染 ctl.options / ctl.selected）', reason: 'ListSelect 无搜索输入且直接渲染 ctl.options，不消费 searchable。' },
  searchApi: { owner: 'optionsControl searchApi（依赖 ctl.keyword）', reason: 'ListSelect 无搜索输入绑定，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl filteredCandidates', reason: 'ListSelect 不渲染 ctl.filtered，不消费 filterOption。' },
  checkAll: { owner: 'ListSelect.vue 未读取 checkAll', reason: 'ListSelect 卡片模板无全选开关，不声明 checkAll。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll（无全选 UI）', reason: 'ListSelect 无全选与搜索 UI，不声明 checkAllBySearch。' },
  hideSelected: { owner: 'optionsControl filtered omitSelectedOptions', reason: 'ListSelect 渲染 ctl.options 或 ctl.selected，不消费 hideSelected。' },
  autoComplete: { owner: 'optionsControl 补全配置（ListSelect 无补全输入）', reason: 'ListSelect 无补全输入 UI，不声明 autoComplete。' },
  creatable: { owner: 'optionsControl 新增配置（ListSelect 无新增入口）', reason: 'ListSelect 模板不渲染新增按钮，不声明 creatable。' },
  'option.body': { owner: 'ListSelect.vue cardNode 读取选项项内 body 字段', reason: 'option.body 属 options 数组元素内嵌字段（字符串转 tpl 或 Schema 对象），归 options 项内 owner，非顶层 schema.body。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：ListSelect.vue', reason: 'LIST_SELECT_STYLES 显式 []；listClassName/imageClassName/itemClassName 为顶层字符串类名属性，非 themeCss 键，不伪造样式区域。' },
  wrapperCustomStyle: { owner: 'ListSelect.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值透传。' },
}

export const LIST_SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'list-select',
  properties: LIST_SELECT_PROPERTIES,
  styles: LIST_SELECT_STYLES,
  events: LIST_SELECT_EVENTS,
}
