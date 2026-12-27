import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields, optionsValueDataSchema } from '../options-contract-shared'

export const NESTED_SELECT_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const NESTED_SELECT_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({
    exclude: ['creatable'],
  }),
  ...createOptionsSearchProperties({
    exclude: ['filterOption', 'selectFirst', 'checkAllBySearch', 'hideSelected'],
  }),
]

const NESTED_SELECT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'withChildren', labelKey: 'NestedSelect.property.withChildren', valueType: 'boolean', edit: 'auto' },
  { name: 'onlyChildren', labelKey: 'NestedSelect.property.onlyChildren', valueType: 'boolean', edit: 'auto' },
  { name: 'onlyLeaf', labelKey: 'NestedSelect.property.onlyLeaf', valueType: 'boolean', edit: 'auto' },
  { name: 'cascade', labelKey: 'NestedSelect.property.cascade', valueType: 'boolean', edit: 'auto' },
  { name: 'hideNodePathLabel', labelKey: 'NestedSelect.property.hideNodePathLabel', valueType: 'boolean', edit: 'auto' },
  { name: 'checkAllLabel', labelKey: 'NestedSelect.property.checkAllLabel', valueType: 'string', edit: 'auto' },
  { name: 'noResultsText', labelKey: 'NestedSelect.property.noResultsText', valueType: 'string', edit: 'auto' },
  { name: 'menuClassName', labelKey: 'NestedSelect.property.menuClassName', valueType: 'string', edit: 'auto' },
]

export const NESTED_SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  NESTED_SELECT_OPTIONS_PROPS,
  createOptionValueProperties('NestedSelect'),
  NESTED_SELECT_OWN_PROPERTIES,
], {
  checkAll: { defaultValue: true },
})

export const NESTED_SELECT_STYLES: readonly ComponentStyleContract[] = []

export const NESTED_SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: NESTED_SELECT_EVENT.change,
    eventLabel: 'NestedSelect.event.change',
    description: 'NestedSelect.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('NestedSelect'),
  },
  {
    eventName: NESTED_SELECT_EVENT.focus,
    eventLabel: 'NestedSelect.event.focus',
    description: 'NestedSelect.event.focus.description',
    dataSchema: optionsValueDataSchema('NestedSelect'),
  },
  {
    eventName: NESTED_SELECT_EVENT.blur,
    eventLabel: 'NestedSelect.event.blur',
    description: 'NestedSelect.event.blur.description',
    dataSchema: optionsValueDataSchema('NestedSelect'),
  },
  ...createHostMouseEvents('NestedSelect'),
]

export interface NestedSelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

const sharedCtlUnused = (reason: string): NestedSelectNonPropertyFieldMeta => ({
  owner: 'useOptionsControl.ts 共享计算但 NestedSelect 模板未消费',
  reason,
})

export const NESTED_SELECT_NON_PROPERTY_FIELDS: Record<string, NestedSelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('NestedSelect', 'change 由 useOptionsControl.commit emitChange 派发，focus/blur 由 useOptionsControl watch(open) emitNamed 派发（均无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发。'),
  creatable: sharedCtlUnused('optionsControlConfig 虽计算 creatable，但 NestedSelect 模板不渲染新增按钮且自身 doAction 无 add 分支，不暴露无效创建开关。'),
  addApi: sharedCtlUnused('NestedSelect 无新增选项 UI/doAction 入口，addApi 不会被 NestedSelect 触发。'),
  editApi: sharedCtlUnused('NestedSelect 无编辑选项 UI/doAction 入口，editApi 不会被 NestedSelect 触发。'),
  deleteApi: sharedCtlUnused('NestedSelect 无删除选项 UI/doAction 入口，deleteApi 不会被 NestedSelect 触发。'),
  filterOption: { owner: 'NestedSelect.vue searchResults computed 本地 includes 过滤', reason: 'NestedSelect 远程搜索用 ctl.searchResults（searchApi/autoComplete），本地搜索自行按 label/value 包含过滤，不经过 ctl.filteredCandidates/filterOption。' },
  checkAllBySearch: sharedCtlUnused('NestedSelect 全选由自身 checkOptionList(tree) 处理，不调用 ctl.toggleAll，checkAllBySearch 不生效。'),
  hideSelected: sharedCtlUnused('NestedSelect 列表直接使用 ctl.options 多列与本地 searchResults，不读取 ctl.filtered（hideSelected 仅作用于 ctl.filtered）。'),
  selectFirst: { owner: 'useOptionsControl.applyDefaultSelection 挂载共享钩子', reason: 'useOptionsControl onMounted 在无 source 且字段值为空时会按 selectFirst 直写首项初始值（不派 change），作为共享状态机挂载副作用记录而不作为级联专有面板开关。' },
  defaultCheckAll: { owner: 'useOptionsControl.applyDefaultSelection 挂载共享钩子', reason: '同 selectFirst，为共享状态机挂载默认全选副作用字段，不在级联面板重复暴露。' },
  popOverContainerSelector: { owner: 'NestedSelect.vue VamisOverlay 未绑定 :container', reason: 'useOptionsControl 虽计算 overlayContainer，但 NestedSelect 模板 VamisOverlay（506 行）未传 :container，弹层固定使用默认 Teleport 容器。' },
  maxTagCount: { owner: 'NestedSelect.vue 标签循环未切片', reason: 'NestedSelect 多选标签直接遍历全部 selected（v-for item in selected），不读取 maxTagCount，不伪造折叠开关。' },
  readOnly: { owner: 'NestedSelect.vue locked = props.disabled || schema.disabled', reason: '锁定态只读 disabled，不读取 readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: '未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'NestedSelect.vue 自身未调用 useCustomStyle，NESTED_SELECT_STYLES 显式 []，不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'NestedSelect.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const NESTED_SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'nested-select',
  properties: NESTED_SELECT_PROPERTIES,
  styles: NESTED_SELECT_STYLES,
  events: NESTED_SELECT_EVENTS,
}
