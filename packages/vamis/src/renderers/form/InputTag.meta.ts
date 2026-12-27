import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionReadOnlyProperties,
  createOptionValueProperties,
  optionCommonNonPropertyFields,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const INPUT_TAG_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_TAG_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'max', labelKey: 'InputTag.property.max', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxTagLength', labelKey: 'InputTag.property.maxTagLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxTagCount', labelKey: 'InputTag.property.maxTagCount', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'dropdown', labelKey: 'InputTag.property.dropdown', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'enableBatchAdd', labelKey: 'InputTag.property.enableBatchAdd', valueType: 'boolean', edit: 'auto' },
  { name: 'separator', labelKey: 'InputTag.property.separator', valueType: 'string', edit: 'auto' },
  { name: 'optionsTip', labelKey: 'InputTag.property.optionsTip', valueType: 'string', edit: 'custom' },
  ...createOptionReadOnlyProperties('InputTag', false),
  ...createOptionValueProperties('InputTag'),
]

export const INPUT_TAG_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'creatable'] }),
  INPUT_TAG_OWN_PROPERTIES,
])

export const INPUT_TAG_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_TAG_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_TAG_EVENT.change,
    eventLabel: 'InputTag.event.change',
    description: 'InputTag.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('InputTag'),
  },
  {
    eventName: INPUT_TAG_EVENT.focus,
    eventLabel: 'InputTag.event.focus',
    description: 'InputTag.event.focus.description',
    dataSchema: optionsValueDataSchema('InputTag'),
  },
  {
    eventName: INPUT_TAG_EVENT.blur,
    eventLabel: 'InputTag.event.blur',
    description: 'InputTag.event.blur.description',
    dataSchema: optionsValueDataSchema('InputTag'),
  },
  ...createHostMouseEvents('InputTag'),
]

export interface InputTagNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TAG_NON_PROPERTY_FIELDS: Record<string, InputTagNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('InputTag', 'change/focus/blur 由 InputTag.vue 自身 emitChange/emitRawChange/emitNamed 经 runOnEvent 派发（context 无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发，chip 删除钮与清空钮 @click.stop 不冒泡宿主 click。'),
  multiple: { owner: 'InputTag.vue controlSchema 强制覆盖 multiple: true', reason: 'InputTag 多标签语义固定 multiple true，作者 schema.multiple 被覆盖不生效，不声明开关。' },
  creatable: { owner: 'InputTag.vue 输入录入逻辑未读取 creatable', reason: 'InputTag 始终支持键盘自由录入标签，无 creatable:false 只选模式；Amis allowCreate 亦未实现。' },
  allowCreate: { owner: 'Amis InputTag 字段在 Vamis InputTag.vue 未读取', reason: 'InputTag.vue 全文未读取 allowCreate，自由输入始终开启，不虚报只选预设开关。' },
  readOnlyOn: { owner: 'InputTag.vue locked 未读 readOnlyOn', reason: 'locked 仅由 props.disabled 与 schema.readOnly 计算（disabledOn 走 SchemaRenderer disabled prop），不声明 readOnlyOn。' },
  searchable: { owner: 'optionsControl filtered（InputTag 自有过滤 suggestions）', reason: 'InputTag 候选列表由本地 draft 过滤 allLeaves，不消费 ctl.filtered，不声明 searchable。' },
  searchApi: { owner: 'optionsControl keyword watch（InputTag 未绑定 ctl.keyword）', reason: 'InputTag 输入框绑定本地 draft 而非 ctl.keyword，输入不会触发 searchApi，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl filteredCandidates', reason: 'InputTag suggestions 使用本地 includes 过滤，不调用 runSelectFilterOption/filterOption。' },
  autoComplete: { owner: 'optionsControl keyword watch（未绑定输入）', reason: 'InputTag 输入不驱动 ctl.keyword，不声明 autoComplete。' },
  checkAll: { owner: 'InputTag.vue 未读取 checkAll', reason: '标签控件无全选 UI，不声明 checkAll。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll（无全选 UI）', reason: '标签控件无全选入口，不声明 checkAllBySearch。' },
  hideSelected: { owner: 'optionsControl filtered / suggestions 本地去重', reason: 'InputTag suggestions 自行排除已选项，不读取 hideSelected。' },
  selectFirst: { owner: 'optionsControl.applyDefaultSelection（共享状态机挂载钩子）', reason: '共享 useOptionsControl onMounted 仍执行 selectFirst/defaultCheckAll 初值逻辑，但标签组件不将自动选中首项作为契约开关暴露。' },
  defaultCheckAll: { owner: 'optionsControl.applyDefaultSelection 多选分支', reason: '共享状态机钩子字段，非 InputTag 业务配置项，不声明 defaultCheckAll。' },
  draggable: { owner: 'Amis InputTag 拖拽排序字段在 Vamis InputTag.vue 未读取', reason: 'InputTag.vue 未实现标签拖拽排序，不声明 draggable 假开关。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputTag.vue', reason: 'INPUT_TAG_STYLES 显式 []，不伪造 themeCss 区域，原值透传。' },
  wrapperCustomStyle: { owner: 'InputTag.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值透传。' },
}

export const INPUT_TAG_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-tag',
  properties: INPUT_TAG_PROPERTIES,
  styles: INPUT_TAG_STYLES,
  events: INPUT_TAG_EVENTS,
}
