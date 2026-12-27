import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields, optionConfirmDataSchema } from '../options-contract-shared'
import { createTreeFieldOwnProperties } from './tree-field-properties'

export const INPUT_TREE_EVENT = {
  change: 'change',
  itemClick: 'itemClick',
  addConfirm: 'addConfirm',
  editConfirm: 'editConfirm',
  deleteConfirm: 'deleteConfirm',
  deferLoadFinished: 'deferLoadFinished',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_TREE_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({ exclude: ['clearable'] }),
  ...createOptionsSearchProperties({ exclude: ['filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
]

const INPUT_TREE_EXTRA_OWN: readonly ComponentPropertyContract[] = [
  { name: 'treeContainerClassName', labelKey: 'InputTree.property.treeContainerClassName', valueType: 'string', edit: 'auto' },
  { name: 'treeClassName', labelKey: 'InputTree.property.treeClassName', valueType: 'string', edit: 'auto' },
  { name: 'heightAuto', labelKey: 'InputTree.property.heightAuto', valueType: 'boolean', edit: 'auto' },
  { name: 'highlightTxt', labelKey: 'InputTree.property.highlightTxt', valueType: 'string', edit: 'auto' },
]

export const INPUT_TREE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_TREE_OPTIONS_PROPS,
  createOptionValueProperties('InputTree'),
  createTreeFieldOwnProperties('InputTree', { extras: INPUT_TREE_EXTRA_OWN }),
])

export const INPUT_TREE_STYLES: readonly ComponentStyleContract[] = []

function treeDataSchema(prefix: string, keys: Array<[string, string]>): Array<Record<string, unknown>> {
  const props: Record<string, unknown> = {}
  for (const [key, type] of keys) {
    props[key] = { ...(type ? { type } : {}), title: `${prefix}.event.data.${key}` }
  }
  return [{ type: 'object', properties: { data: { type: 'object', title: `${prefix}.event.data.data`, properties: props } } }]
}

export const INPUT_TREE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_TREE_EVENT.change,
    eventLabel: 'InputTree.event.change',
    description: 'InputTree.event.change.description',
    defaultShow: true,
    dataSchema: treeDataSchema('InputTree', [['value', ''], ['item', 'object'], ['options', 'array'], ['items', 'array'], ['selectedItems', 'array']]),
  },
  {
    eventName: INPUT_TREE_EVENT.itemClick,
    eventLabel: 'InputTree.event.itemClick',
    description: 'InputTree.event.itemClick.description',
    dataSchema: treeDataSchema('InputTree', [['item', 'object'], ['options', 'array'], ['items', 'array']]),
  },
  {
    eventName: INPUT_TREE_EVENT.addConfirm,
    eventLabel: 'InputTree.event.addConfirm',
    description: 'InputTree.event.addConfirm.description',
    dataSchema: optionConfirmDataSchema('InputTree'),
  },
  {
    eventName: INPUT_TREE_EVENT.editConfirm,
    eventLabel: 'InputTree.event.editConfirm',
    description: 'InputTree.event.editConfirm.description',
    dataSchema: optionConfirmDataSchema('InputTree'),
  },
  {
    eventName: INPUT_TREE_EVENT.deleteConfirm,
    eventLabel: 'InputTree.event.deleteConfirm',
    description: 'InputTree.event.deleteConfirm.description',
    dataSchema: optionConfirmDataSchema('InputTree'),
  },
  {
    eventName: INPUT_TREE_EVENT.deferLoadFinished,
    eventLabel: 'InputTree.event.deferLoadFinished',
    description: 'InputTree.event.deferLoadFinished.description',
    dataSchema: treeDataSchema('InputTree', [['result', ''], ['items', 'array'], ['value', '']]),
  },
  ...createHostMouseEvents('InputTree'),
]

export interface InputTreeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TREE_NON_PROPERTY_FIELDS: Record<string, InputTreeNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('InputTree', 'change/itemClick/*Confirm/deferLoadFinished 由 useTreeField/useTreeState/runOptionConfirm 经 runOnEvent 派发（context 无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发。'),
  clearable: { owner: 'InputTree.vue / useTreeField.ts 未读取 clearable', reason: 'InputTree 内联树无清除按钮（种子表误列 clearable），清空通过 doAction clear 或点击根节点触发；不声明无效开关。' },
  optionsPlaceholder: { owner: 'useTreeField.ts placeholder computed 仅 type === "tree-select" 分支', reason: 'InputTree 空树占位读取 schema.placeholder（FormItem 片段 placeholder 属性已覆盖），optionsPlaceholder 仅对 tree-select 类型生效，不为 InputTree 重复声明。' },
  filterOption: { owner: 'useTreeField.ts filteredOptions 本地 filterOptionTree', reason: '树搜索本地过滤固定走 filterOptionTree 或 searchApi/autoComplete 接口，不调用 filterOption。' },
  selectFirst: { owner: 'useTreeField.ts 无默认选中首项逻辑', reason: 'useTreeField 不读取 selectFirst，不虚报默认选中首项。' },
  checkAll: { owner: 'useTreeField.ts 根节点全选由 hideRoot/rootValue 控制', reason: '树勾选使用 autoCheckChildren/cascade，不读取 Select 的 checkAll 开关。' },
  checkAllBySearch: { owner: 'useTreeField.ts 未读取', reason: '树勾选不读取 checkAllBySearch。' },
  hideSelected: { owner: 'useTreeField.ts 未读取', reason: '树节点始终全部展示，不读取 hideSelected。' },
  itemHeight: { owner: 'TreeBranch.vue 默认行高 props（InputTree 未透传 item-height）', reason: 'InputTree 模板未向 TreeBranch 传 item-height，行高固定走 TreeBranch 默认值，不声明无效 itemHeight。' },
  readOnly: { owner: 'InputTree.vue props.disabled 传入 useTreeField/TreeBranch', reason: 'InputTree 锁定态走 disabled，不读取 schema.readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'InputTree 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'InputTree.vue 自身未调用 useCustomStyle（FormItem 为 inject:false），INPUT_TREE_STYLES 显式 []，不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'InputTree.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const INPUT_TREE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-tree',
  properties: INPUT_TREE_PROPERTIES,
  styles: INPUT_TREE_STYLES,
  events: INPUT_TREE_EVENTS,
}
