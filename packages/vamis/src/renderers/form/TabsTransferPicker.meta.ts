import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { createOptionReadOnlyProperties, createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'
import { createTransferCoreProperties, createTransferPickerTriggerProperties } from './transfer-properties'
import { transferSelectionDataSchema } from './Transfer.meta'

export const TABS_TRANSFER_PICKER_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const TABS_TRANSFER_PICKER_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({ exclude: ['source', 'autoComplete', 'multiple', 'creatable', 'clearable'] }),
  ...createOptionsSearchProperties({ exclude: ['filterOption', 'selectFirst', 'checkAllBySearch', 'hideSelected'] }),
]

export const TABS_TRANSFER_PICKER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  TABS_TRANSFER_PICKER_OPTIONS_PROPS,
  createOptionValueProperties('TabsTransferPicker'),
  createOptionReadOnlyProperties('TabsTransferPicker', false),
  createTransferPickerTriggerProperties('TabsTransferPicker'),
  createTransferCoreProperties('TabsTransferPicker', {
    exclude: ['statistics', 'leftTitle', 'selectTitle', 'pagination'],
  }),
], {
  checkAll: { defaultValue: true },
  options: { descriptionKey: 'TabsTransferPicker.property.options.description' },
})

export const TABS_TRANSFER_PICKER_STYLES: readonly ComponentStyleContract[] = []

export const TABS_TRANSFER_PICKER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TABS_TRANSFER_PICKER_EVENT.change,
    eventLabel: 'TabsTransferPicker.event.change',
    description: 'TabsTransferPicker.event.change.description',
    defaultShow: true,
    dataSchema: transferSelectionDataSchema('TabsTransferPicker'),
  },
  {
    eventName: TABS_TRANSFER_PICKER_EVENT.focus,
    eventLabel: 'TabsTransferPicker.event.focus',
    description: 'TabsTransferPicker.event.focus.description',
    dataSchema: valueEventDataSchema('TabsTransferPicker', false),
  },
  {
    eventName: TABS_TRANSFER_PICKER_EVENT.blur,
    eventLabel: 'TabsTransferPicker.event.blur',
    description: 'TabsTransferPicker.event.blur.description',
    dataSchema: valueEventDataSchema('TabsTransferPicker', false),
  },
  ...createHostMouseEvents('TabsTransferPicker'),
]

export interface TabsTransferPickerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TABS_TRANSFER_PICKER_NON_PROPERTY_FIELDS: Record<string, TabsTransferPickerNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('TabsTransferPicker', 'change/focus/blur 由外层 TransferPicker.vue（tabs=true）commitValue/emitNamed 派发（无 nativeEvent）；弹层 draftSchema 将 onEvent 置 undefined，故弹层内层 TabsTransfer/Transfer 的 tab-change/change/selectAll 均不会直接冒泡为外层专有事件；宿主三鼠标由外层 .vamis-node 派发（弹层 Teleport 内点击不冒泡到宿主）。'),
  source: { owner: '内层链 TabsTransfer 强制 transferSchema.source: undefined，外层 TransferPicker 也不拉 source', reason: 'TransferPicker(tabs) 外层仅读 schema.options 计算 flatOptions 标签，内层 TabsTransfer 又把 source 置 undefined，顶层 source 不会被请求，不作为有效数据源接口声明（候选经 options 页签 children 提供）。' },
  statistics: { owner: '内层 TabsTransfer 强制 statistics:false 并以页签替代左标题', reason: '弹层内层 TabsTransfer 强制 statistics false，左统计区不渲染，不声明无效统计开关。' },
  leftTitle: { owner: '内层 TabsTransfer #left-header 页签插槽替代左标题块', reason: '弹层内左默认标题块被页签插槽替代，leftTitle 不显示。' },
  selectTitle: { owner: '内层 TabsTransfer #left-header 页签插槽替代左标题块', reason: 'selectTitle 与 leftTitle 同在默认左标题槽位，页签模式下不渲染。' },
  pagination: { owner: '内层 TabsTransfer 强制 source: undefined', reason: '内层 source 被清空导致常规分页总数无法加载，不作为标准分页开关声明。' },
  defaultSelectedIndex: { owner: 'TabsTransfer 透传但内层 Transfer.vue 未读取', reason: '页签项 defaultSelectedIndex 透传后内层 Transfer 未读取，不作为有效配置属性声明。' },
  modalTitle: { owner: '外层 TransferPicker.vue DialogTitle 固定 Select.placeholder', reason: '弹窗标题固定 env.translate("Select.placeholder")，未读取 schema.modalTitle。' },
  modalMode: { owner: '外层 TransferPicker.vue 固定 Dialog', reason: '恒用对话框弹层，不读取 modalMode，不支持 drawer。' },
  modalSize: { owner: '外层弹层尺寸字段为 pickerSize', reason: '弹窗尺寸由 pickerSize（已入契约）控制，不读取 modalSize。' },
  embed: { owner: 'TransferPicker.vue 无 embed 内嵌分支', reason: '固定触发器+Dialog 弹层，不读取 schema.embed。' },
  pickerSchema: { owner: '弹层内嵌固定 TabsTransfer 而非 CRUD pickerSchema', reason: '内嵌子组件固定为 TabsTransfer（tabs=true）并靠 Transfer 链字段透传配置，不读取 CRUD pickerSchema。' },
  multiple: { owner: '外层 TransferPicker 固定 parseJoined(..., true)', reason: '固定多值结果模型，不读取 multiple 开关。' },
  clearable: { owner: '外层触发器无清空按钮', reason: '触发器无 clearable 清除按钮渲染分支，清空通过 doAction clear。' },
  readOnlyOn: { owner: 'TransferPicker.vue locked 只读 readOnly === true', reason: 'locked 不计算 readOnlyOn（readOnly 布尔已入契约属性）。' },
  autoComplete: { owner: '内层链远程搜索使用 searchApi', reason: '远程检索由 searchApi 处理，未读取 autoComplete。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'TabsTransferPicker.vue 为薄包装（TransferPicker tabs），自身与外层均未调组件级 useCustomStyle，TABS_TRANSFER_PICKER_STYLES 显式 []。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: '自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const TABS_TRANSFER_PICKER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tabs-transfer-picker',
  properties: TABS_TRANSFER_PICKER_PROPERTIES,
  styles: TABS_TRANSFER_PICKER_STYLES,
  events: TABS_TRANSFER_PICKER_EVENTS,
}
