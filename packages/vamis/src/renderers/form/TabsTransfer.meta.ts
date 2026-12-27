import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'
import { createTransferCoreProperties } from './transfer-properties'
import { deferFinishedDataSchema, transferSelectionDataSchema } from './Transfer.meta'

export const TABS_TRANSFER_EVENT = {
  change: 'change',
  selectAll: 'selectAll',
  tabChange: 'tab-change',
  deferLoadFinished: 'deferLoadFinished',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const TABS_TRANSFER_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({ exclude: ['source', 'autoComplete', 'multiple', 'creatable', 'clearable'] }),
  ...createOptionsSearchProperties({ exclude: ['filterOption', 'selectFirst', 'checkAllBySearch', 'hideSelected'] }),
]

export const TABS_TRANSFER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  TABS_TRANSFER_OPTIONS_PROPS,
  createOptionValueProperties('TabsTransfer'),
  createTransferCoreProperties('TabsTransfer', {
    exclude: ['statistics', 'leftTitle', 'selectTitle', 'pagination'],
  }),
], {
  checkAll: { defaultValue: true },
  options: { descriptionKey: 'TabsTransfer.property.options.description' },
})

export const TABS_TRANSFER_STYLES: readonly ComponentStyleContract[] = []

const TABS_TRANSFER_TAB_CHANGE_SCHEMA = [
  {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        title: 'TabsTransfer.event.data.data',
        properties: {
          key: { type: 'number', title: 'TabsTransfer.event.data.key' },
        },
      },
    },
  },
]

export const TABS_TRANSFER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TABS_TRANSFER_EVENT.change,
    eventLabel: 'TabsTransfer.event.change',
    description: 'TabsTransfer.event.change.description',
    defaultShow: true,
    dataSchema: transferSelectionDataSchema('TabsTransfer'),
  },
  {
    eventName: TABS_TRANSFER_EVENT.selectAll,
    eventLabel: 'TabsTransfer.event.selectAll',
    description: 'TabsTransfer.event.selectAll.description',
    dataSchema: transferSelectionDataSchema('TabsTransfer'),
  },
  {
    eventName: TABS_TRANSFER_EVENT.tabChange,
    eventLabel: 'TabsTransfer.event.tab-change',
    description: 'TabsTransfer.event.tab-change.description',
    dataSchema: TABS_TRANSFER_TAB_CHANGE_SCHEMA,
  },
  {
    eventName: TABS_TRANSFER_EVENT.deferLoadFinished,
    eventLabel: 'TabsTransfer.event.deferLoadFinished',
    description: 'TabsTransfer.event.deferLoadFinished.description',
    dataSchema: deferFinishedDataSchema('TabsTransfer'),
  },
  ...createHostMouseEvents('TabsTransfer'),
]

export interface TabsTransferNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TABS_TRANSFER_NON_PROPERTY_FIELDS: Record<string, TabsTransferNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('TabsTransfer', 'tab-change 由 TabsTransfer.vue onTabChange 经 runOnEvent 派发（payload 含 key，无 nativeEvent）；change/selectAll/deferLoadFinished 由内嵌 Transfer.vue 及子 Pane useTreeState 经 transferSchema 透传的 onEvent 派发（context 无 nativeEvent）；宿主三鼠标由外层 .vamis-node 派发。'),
  source: { owner: 'TabsTransfer.vue transferSchema 强制 source: undefined', reason: 'TabsTransfer 不把顶层 source 交给内层 Transfer 拉取（transferSchema 148 行 source: undefined），自身也不发起 source 请求；候选固定来自各页签 options.children。' },
  maxTagCount: { owner: 'TabsTransfer.vue / Transfer.vue 均未读取 maxTagCount', reason: '内嵌穿梭器结果区按列表/表格/树行展示而非结果标签折叠，maxTagCount 在 TabsTransfer 链路不生效（种子误列 maxTagCount）。' },
  statistics: { owner: 'TabsTransfer.vue transferSchema 强制 statistics: false 且左标题插槽替代', reason: 'TabsTransfer 用 #left-header 渲染页签并强制 statistics false，统计数量不显示，不把统计开关作为有效配置声明。' },
  leftTitle: { owner: 'TabsTransfer.vue #left-header 插槽替换内层默认左标题块', reason: '内层 Transfer 的 v-if="!$slots.left-header" 左标题块不渲染，leftTitle 不在页签模式下显示；左区标题由页签承担。' },
  selectTitle: { owner: 'TabsTransfer.vue #left-header 插槽替换内层默认左标题块（selectTitle 同 leftTitle 槽位）', reason: 'selectTitle 仅在默认左标题块内渲染，页签模式下该块被插槽替代，不声明左标题开关。' },
  pagination: { owner: 'TabsTransfer.vue 内层 Transfer 的 source 被置 undefined', reason: '分页开启与总数依赖 loadSource 对 source 的拉取/变量分页，而 TabsTransfer 强制内层 source undefined，常规分页无法产出页数总数，不作为有效分页开关声明。' },
  defaultSelectedIndex: { owner: 'TabsTransfer.vue 透传 option.defaultSelectedIndex 但内层 Transfer.vue 未读取', reason: 'transferSchema 虽把页签项 defaultSelectedIndex 透传给内层 Transfer，但 Transfer.vue 全文未读取该字段，顶层 schema.defaultSelectedIndex 也不被读取，不虚报默认选中序号属性。' },
  multiple: { owner: '内层 Transfer.vue 固定 parseJoined(currentValue(), true, ...)', reason: '内层穿梭固定多值模型，不读取顶层 multiple 开关。' },
  autoComplete: { owner: '内层 Transfer.vue 远程搜索走 searchApi', reason: '远程候选检索通过 searchApi（已入契约）而非 autoComplete 字段。' },
  readOnly: { owner: 'TabsTransfer.vue onTabChange 检查 props.disabled，内层检查 disabled prop', reason: 'TabsTransfer 锁定只看 disabled（SchemaRenderer disabled/disabledOn），不读取 schema.readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'TabsTransfer 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'TabsTransfer.vue 自身未调用 useCustomStyle，TABS_TRANSFER_STYLES 显式 []，不伪造页签穿梭专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'TabsTransfer.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const TABS_TRANSFER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tabs-transfer',
  properties: TABS_TRANSFER_PROPERTIES,
  styles: TABS_TRANSFER_STYLES,
  events: TABS_TRANSFER_EVENTS,
}
