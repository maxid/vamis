import type { ComponentContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

const COLOR_FORMAT_OPTIONS = ['hex', 'hexa', 'rgb', 'rgba', 'hsl'] as const

const INPUT_COLOR_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'format',
    labelKey: 'InputColor.property.format',
    valueType: 'string',
    edit: 'auto',
    options: COLOR_FORMAT_OPTIONS.map((value) => ({
      labelKey: `InputColor.property.format.option.${value}`,
      value,
    })),
  },
  { name: 'allowCustomColor', labelKey: 'InputColor.property.allowCustomColor', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'clearable', labelKey: 'InputColor.property.clearable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'presetColors', labelKey: 'InputColor.property.presetColors', valueType: 'array', edit: 'custom' },
  { name: 'value', labelKey: 'InputColor.property.value', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputColor.property.resetValue', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'InputColor.property.mobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'InputColor.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
]

export const INPUT_COLOR_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_COLOR_OWN_PROPERTIES,
])

export const INPUT_COLOR_STYLES: readonly never[] = []
export const INPUT_COLOR_EVENTS = createHostMouseEvents('InputColor')

export interface InputColorNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_COLOR_NON_PROPERTY_FIELDS: Record<string, InputColorNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  closeOnSelect: {
    owner: 'Amis schema 声明字段，Vamis InputColor.vue 当前未读取',
    reason: '源码核查 InputColor.vue（295 行）与 ColorSketch.vue 均未读取 closeOnSelect：pickPreset 后桌面浮层保持打开（仅 clearValue/外部点击/再点开关关闭），不虚报未实现字段。',
  },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputColor.vue（FormItem 仅 inject 类与 descriptionClassName）', reason: 'INPUT_COLOR_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 样式 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperCustomStyle（.vamis-form-item）与通用节点类', reason: 'InputColor.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass（及 FormItem labelClass 回退）',
    reason: '通用节点 class 由外观通用 className 槽位编辑，落在 .vamis-node 包裹层而非 themeCss 区域。',
  },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_COLOR_EVENTS（3 个宿主鼠标事件）',
    reason: 'InputColor.vue 无 runOnEvent/dispatchEvent 专有派发点，不声明 change/focus/blur；外层 .vamis-node 真实派发 click/mouseenter/mouseleave。',
  },
}

export const INPUT_COLOR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-color',
  properties: INPUT_COLOR_PROPERTIES,
  styles: INPUT_COLOR_STYLES,
  events: INPUT_COLOR_EVENTS,
}
