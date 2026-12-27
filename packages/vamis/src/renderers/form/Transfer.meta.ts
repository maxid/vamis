import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'
import { createTransferCoreProperties } from './transfer-properties'

export const TRANSFER_EVENT = {
  change: 'change',
  selectAll: 'selectAll',
  deferLoadFinished: 'deferLoadFinished',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const TRANSFER_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({ exclude: ['multiple', 'autoComplete', 'creatable', 'clearable'] }),
  ...createOptionsSearchProperties({ exclude: ['filterOption', 'selectFirst', 'checkAllBySearch', 'hideSelected'] }),
]

export const TRANSFER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['mode'] }),
  TRANSFER_OPTIONS_PROPS,
  createOptionValueProperties('Transfer'),
  createTransferCoreProperties('Transfer'),
], {
  checkAll: { defaultValue: true },
})

export const TRANSFER_STYLES: readonly ComponentStyleContract[] = []

export function transferSelectionDataSchema(prefix: string): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties: {
            value: { title: `${prefix}.event.data.value` },
            item: { title: `${prefix}.event.data.item` },
            options: { type: 'array', title: `${prefix}.event.data.options` },
            items: { type: 'array', title: `${prefix}.event.data.items` },
            selectedItems: { type: 'array', title: `${prefix}.event.data.selectedItems` },
          },
        },
      },
    },
  ]
}

export function deferFinishedDataSchema(prefix: string): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties: {
            result: { title: `${prefix}.event.data.result` },
            items: { type: 'array', title: `${prefix}.event.data.items` },
            value: { title: `${prefix}.event.data.value` },
          },
        },
      },
    },
  ]
}

export const TRANSFER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TRANSFER_EVENT.change,
    eventLabel: 'Transfer.event.change',
    description: 'Transfer.event.change.description',
    defaultShow: true,
    dataSchema: transferSelectionDataSchema('Transfer'),
  },
  {
    eventName: TRANSFER_EVENT.selectAll,
    eventLabel: 'Transfer.event.selectAll',
    description: 'Transfer.event.selectAll.description',
    dataSchema: transferSelectionDataSchema('Transfer'),
  },
  {
    eventName: TRANSFER_EVENT.deferLoadFinished,
    eventLabel: 'Transfer.event.deferLoadFinished',
    description: 'Transfer.event.deferLoadFinished.description',
    dataSchema: deferFinishedDataSchema('Transfer'),
  },
  ...createHostMouseEvents('Transfer'),
]

export interface TransferNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TRANSFER_NON_PROPERTY_FIELDS: Record<string, TransferNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('Transfer', 'change/selectAll 由 Transfer.vue emitTransferEvent 经 runOnEvent 派发，deferLoadFinished 由子面板内 useTreeState 经 runOnEvent 派发（均无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发（勾选标记 @click.stop 不冒泡，结果项容器点击冒泡一次）。'),
  mode: { owner: 'Transfer.vue mode = schema.selectMode || schema.mode || "list" 与 FormItem 布局 mode 同名', reason: 'mode 是 selectMode 的旧别名回退且与 FormItem G4 布局 mode 同名；编辑统一收敛到 selectMode 属性避免布局/值模式串义（B-Opt1 desc/description 同先例），原 mode 值透传保真。' },
  multiple: { owner: 'Transfer.vue selected computed 固定 parseJoined(currentValue(), true, ...)', reason: 'Transfer 固定多值穿梭模型，写死 multiple 参数为 true，不读取 schema.multiple（种子误列 multiple），不声明无效多选开关。' },
  clearable: { owner: 'Transfer.vue 右侧结果区头部清空按钮恒渲染（1350 行无 v-if clearable）', reason: '结果区清空按钮不受 schema.clearable 控制（disabled 或空选时禁用按钮），种子 clearable 未读取，清空走 UI 清空钮或 doAction clear。' },
  autoComplete: { owner: 'Transfer.vue 远程搜索使用 searchApi + scheduleRemoteSearch', reason: 'Transfer 远程检索接口字段为 searchApi，不读取 schema.autoComplete，不声明补全别名。' },
  creatable: { owner: 'Transfer.vue 无自由创建选项 UI', reason: 'Transfer 仅从候选面板挑选到结果区，不消费 Options 的 creatable 创建开关。' },
  filterOption: { owner: 'Transfer.vue 本地过滤 matched/filterOptionTree', reason: '左侧本地搜索使用 label includes 与树 filterOptionTree，不调用 Options 的 filterOption 函数配置。' },
  selectFirst: { owner: 'Transfer.vue 未读取 selectFirst', reason: 'Transfer 不执行默认选中首项，不声明 selectFirst。' },
  hideSelected: { owner: 'Transfer.vue left computed 自行排除已选值', reason: '左侧待选列表固定过滤掉已选值，hideSelected 开关不影响结果（不消费该字段）。' },
  checkAllBySearch: { owner: 'Transfer.vue toggleAll 使用 options 候选全集或合并搜索结果', reason: 'Transfer 自身全选逻辑按当前候选/远程搜索合并处理，未读取 checkAllBySearch 字段。' },
  readOnly: { owner: 'Transfer.vue 仅消费 disabled prop 与 FormItem 状态', reason: 'Transfer.vue 不读取 schema.readOnly（不同于 TransferPicker locked），禁用走 G4 disabled/disabledOn。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'Transfer.vue 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'Transfer.vue 自身未调用 useCustomStyle，TRANSFER_STYLES 显式 []，不伪造穿梭器专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'Transfer.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const TRANSFER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'transfer',
  properties: TRANSFER_PROPERTIES,
  styles: TRANSFER_STYLES,
  events: TRANSFER_EVENTS,
}
