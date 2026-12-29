import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { createOptionReadOnlyProperties, createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'
import { createTransferCoreProperties, createTransferPickerTriggerProperties } from './transfer-properties'
import { transferSelectionDataSchema } from './Transfer.meta'

export const TRANSFER_PICKER_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const TRANSFER_PICKER_OPTIONS_PROPS = [
  ...createOptionsBaseProperties({ exclude: ['multiple', 'autoComplete', 'creatable', 'clearable'] }),
  ...createOptionsSearchProperties({ exclude: ['filterOption', 'selectFirst', 'checkAllBySearch', 'hideSelected'] }),
]

export const TRANSFER_PICKER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['mode'] }),
  TRANSFER_PICKER_OPTIONS_PROPS,
  createOptionValueProperties('TransferPicker'),
  createOptionReadOnlyProperties('TransferPicker', false),
  createTransferPickerTriggerProperties('TransferPicker'),
  createTransferCoreProperties('TransferPicker'),
], {
  checkAll: { defaultValue: true },
})

export const TRANSFER_PICKER_STYLES: readonly ComponentStyleContract[] = []

export const TRANSFER_PICKER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TRANSFER_PICKER_EVENT.change,
    eventLabel: 'TransferPicker.event.change',
    description: 'TransferPicker.event.change.description',
    defaultShow: true,
    dataSchema: transferSelectionDataSchema('TransferPicker'),
  },
  {
    eventName: TRANSFER_PICKER_EVENT.focus,
    eventLabel: 'TransferPicker.event.focus',
    description: 'TransferPicker.event.focus.description',
    dataSchema: valueEventDataSchema('TransferPicker', false),
  },
  {
    eventName: TRANSFER_PICKER_EVENT.blur,
    eventLabel: 'TransferPicker.event.blur',
    description: 'TransferPicker.event.blur.description',
    dataSchema: valueEventDataSchema('TransferPicker', false),
  },
  ...createHostMouseEvents('TransferPicker'),
]

export interface TransferPickerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TRANSFER_PICKER_NON_PROPERTY_FIELDS: Record<string, TransferPickerNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('TransferPicker', 'change/focus/blur 由 TransferPicker.vue 自身 commitValue/emitNamed 经 runOnEvent 派发（无 nativeEvent；draftSchema 清空了 onEvent，弹层内层 Transfer 不直接触发外层专有事件）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发（icon 按钮 @click.stop，点击 trigger 主体冒泡一次宿主 click 且与 focus 同手势派发）。'),
  mode: { owner: '内层 draftSchema 传入 Transfer.vue 的 mode = selectMode || mode 回退及 FormItem 布局 mode 同名', reason: 'mode 为 selectMode 兼容别名回退，与 FormItem 布局 mode 同名易串义；编辑统一走 selectMode，schema.mode 原值透传。' },
  multiple: { owner: 'TransferPicker.vue selectedValues 固定 parseJoined(rawValue, true, ...)', reason: '穿梭结果固定多值数组/拼接模型，不读取 schema.multiple，不声明多选开关。' },
  clearable: { owner: 'TransferPicker.vue 触发器无清空按钮', reason: 'TransferPicker 模板只有标签/溢出计数与铅笔图标按钮，未渲染 clearable 清除按钮；清空通过 doAction clear。' },
  readOnlyOn: { owner: 'TransferPicker.vue locked 仅含 props.disabled / schema.disabled / schema.readOnly === true', reason: 'locked 计算不读取 readOnlyOn，只读布尔已由 readOnly 属性表达。' },
  modalTitle: { owner: 'TransferPicker.vue DialogTitle 固定 env.translate("Select.placeholder")', reason: 'TransferPicker.vue 344 行弹窗标题写死 Select.placeholder，未读取 schema.modalTitle（与 Picker.vue 不同），不声明无效标题属性。' },
  modalMode: { owner: 'TransferPicker.vue 桌面 Dialog / 移动 PopUp', reason: '桌面渲染 Dialog/DialogContent，移动 env.mobileUI 切底部 PopUp；不读取 modalMode，不支持 drawer 分支。' },
  modalSize: { owner: 'TransferPicker.vue 弹层尺寸字段为 pickerSize', reason: '弹层宽度尺寸由 pickerSize 经 dialogSizeClass 消费（已在契约属性 pickerSize），不读取 Picker 的 modalSize。' },
  embed: { owner: 'TransferPicker.vue 无内嵌 embed 分支', reason: 'TransferPicker 固定触发器+Dialog 弹层模式，不读取 embed 布尔（区别于 Picker.vue embed）。' },
  pickerSchema: { owner: 'TransferPicker.vue 内嵌固定 Transfer/TabsTransfer 组件而非 CRUD pickerSchema', reason: '弹层内容固定由内嵌 Transfer（或 tabs 时 TabsTransfer）承载并通过 draftSchema 透传 Transfer 字段，不读取 CRUD 子 Schema 配置 pickerSchema。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'TransferPicker.vue 自身未调用 useCustomStyle，TRANSFER_PICKER_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'TransferPicker.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const TRANSFER_PICKER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'transfer-picker',
  properties: TRANSFER_PICKER_PROPERTIES,
  styles: TRANSFER_PICKER_STYLES,
  events: TRANSFER_PICKER_EVENTS,
}
