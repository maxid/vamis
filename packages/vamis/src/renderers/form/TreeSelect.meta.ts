import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields, optionConfirmDataSchema } from '../options-contract-shared'
import { createTreeFieldOwnProperties } from './tree-field-properties'

export const TREE_SELECT_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  itemClick: 'itemClick',
  addConfirm: 'addConfirm',
  editConfirm: 'editConfirm',
  deleteConfirm: 'deleteConfirm',
  deferLoadFinished: 'deferLoadFinished',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const TREE_SELECT_OPTIONS_PROPS = createOptionsProperties({
  exclude: ['filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected'],
})

const TREE_SELECT_EXTRA_OWN: readonly ComponentPropertyContract[] = [
  { name: 'maxTagCount', labelKey: 'TreeSelect.property.maxTagCount', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'overflowTagPopover', labelKey: 'TreeSelect.property.overflowTagPopover', valueType: 'object', edit: 'custom' },
  { name: 'popOverContainerSelector', labelKey: 'TreeSelect.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'optionsPlaceholder', labelKey: 'TreeSelect.property.optionsPlaceholder', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'TreeSelect.property.mobileUI', valueType: 'boolean', edit: 'auto' },
]

export const TREE_SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  TREE_SELECT_OPTIONS_PROPS,
  createOptionValueProperties('TreeSelect'),
  createTreeFieldOwnProperties('TreeSelect', { extras: TREE_SELECT_EXTRA_OWN }),
])

export const TREE_SELECT_STYLES: readonly ComponentStyleContract[] = []

function treeDataSchema(prefix: string, keys: Array<[string, string]>): Array<Record<string, unknown>> {
  const props: Record<string, unknown> = {}
  for (const [key, type] of keys) {
    props[key] = { ...(type ? { type } : {}), title: `${prefix}.event.data.${key}` }
  }
  return [{ type: 'object', properties: { data: { type: 'object', title: `${prefix}.event.data.data`, properties: props } } }]
}

const FOCUS_CHANGE_PROPS: Array<[string, string]> = [['value', ''], ['item', ''], ['options', 'array'], ['items', 'array'], ['selectedItems', 'array']]

export const TREE_SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TREE_SELECT_EVENT.change,
    eventLabel: 'TreeSelect.event.change',
    description: 'TreeSelect.event.change.description',
    defaultShow: true,
    dataSchema: treeDataSchema('TreeSelect', FOCUS_CHANGE_PROPS),
  },
  {
    eventName: TREE_SELECT_EVENT.focus,
    eventLabel: 'TreeSelect.event.focus',
    description: 'TreeSelect.event.focus.description',
    dataSchema: treeDataSchema('TreeSelect', FOCUS_CHANGE_PROPS),
  },
  {
    eventName: TREE_SELECT_EVENT.blur,
    eventLabel: 'TreeSelect.event.blur',
    description: 'TreeSelect.event.blur.description',
    dataSchema: treeDataSchema('TreeSelect', FOCUS_CHANGE_PROPS),
  },
  {
    eventName: TREE_SELECT_EVENT.itemClick,
    eventLabel: 'TreeSelect.event.itemClick',
    description: 'TreeSelect.event.itemClick.description',
    dataSchema: treeDataSchema('TreeSelect', [['item', 'object'], ['options', 'array'], ['items', 'array']]),
  },
  {
    eventName: TREE_SELECT_EVENT.addConfirm,
    eventLabel: 'TreeSelect.event.addConfirm',
    description: 'TreeSelect.event.addConfirm.description',
    dataSchema: optionConfirmDataSchema('TreeSelect'),
  },
  {
    eventName: TREE_SELECT_EVENT.editConfirm,
    eventLabel: 'TreeSelect.event.editConfirm',
    description: 'TreeSelect.event.editConfirm.description',
    dataSchema: optionConfirmDataSchema('TreeSelect'),
  },
  {
    eventName: TREE_SELECT_EVENT.deleteConfirm,
    eventLabel: 'TreeSelect.event.deleteConfirm',
    description: 'TreeSelect.event.deleteConfirm.description',
    dataSchema: optionConfirmDataSchema('TreeSelect'),
  },
  {
    eventName: TREE_SELECT_EVENT.deferLoadFinished,
    eventLabel: 'TreeSelect.event.deferLoadFinished',
    description: 'TreeSelect.event.deferLoadFinished.description',
    dataSchema: treeDataSchema('TreeSelect', [['result', ''], ['items', 'array'], ['value', '']]),
  },
  ...createHostMouseEvents('TreeSelect'),
]

export interface TreeSelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TREE_SELECT_NON_PROPERTY_FIELDS: Record<string, TreeSelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('TreeSelect', 'change/focus/blur/itemClick/*Confirm/deferLoadFinished 由 TreeSelect.vue emitTreeEvent 与 useTreeField/useTreeState/runOptionConfirm 派发（context 无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发。'),
  heightAuto: { owner: 'TreeSelect.vue virtualThreshold 直接使用 tree.virtualThreshold.value', reason: 'TreeSelect 未读取 schema.heightAuto，虚拟阈值固定由 virtualThreshold 决定（heightAuto 仅 InputTree 透传生效）。' },
  itemHeight: { owner: 'TreeBranch.vue 默认行高（TreeSelect 未传 item-height）', reason: 'TreeSelect 未向 TreeBranch 绑定 item-height，itemHeight 不影响行高，不声明伪属性。' },
  highlightTxt: { owner: 'TreeSelect.vue :query="tree.query.value"', reason: 'TreeSelect 高亮查询直接绑定内部搜索词 tree.query，不读取 schema.highlightTxt。' },
  treeContainerClassName: { owner: 'InputTree.vue 专有外层类名', reason: 'TreeSelect 根类名为 vamis-select vamis-tree-select，不读取 treeContainerClassName。' },
  treeClassName: { owner: 'InputTree.vue 专有 tree-class', reason: 'TreeSelect 未向 TreeBranch 绑定 tree-class，不读取 treeClassName。' },
  filterOption: { owner: 'useTreeField.ts filteredOptions 本地 filterOptionTree', reason: '树过滤固定走 filterOptionTree / searchApi / autoComplete，不读取 filterOption。' },
  selectFirst: { owner: 'useTreeField.ts 未读取', reason: 'useTreeField 不执行 selectFirst 默认选中，不虚报开关。' },
  checkAll: { owner: 'useTreeField.ts 根节点选择由 hideRoot 控制', reason: '树全选交互走根节点行，不读取 Select 的 checkAll。' },
  checkAllBySearch: { owner: 'useTreeField.ts 未读取', reason: '不读取 checkAllBySearch。' },
  hideSelected: { owner: 'useTreeField.ts 未读取', reason: '下拉树不过滤已选项，不读取 hideSelected。' },
  readOnly: { owner: 'TreeSelect.vue locked = !!props.disabled', reason: 'TreeSelect 锁定只看 disabled prop（SchemaRenderer disabled/disabledOn），不读 schema.readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'TreeSelect 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'TreeSelect.vue 自身未调用 useCustomStyle，TREE_SELECT_STYLES 显式 []，不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'TreeSelect.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const TREE_SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tree-select',
  properties: TREE_SELECT_PROPERTIES,
  styles: TREE_SELECT_STYLES,
  events: TREE_SELECT_EVENTS,
}
