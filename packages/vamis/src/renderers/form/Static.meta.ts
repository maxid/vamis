import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

const STATIC_BORDER_OPTIONS = ['full', 'half', 'none'] as const

const STATIC_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'Static.property.value', valueType: 'string', edit: 'custom' },
  { name: 'tpl', labelKey: 'Static.property.tpl', valueType: 'string', edit: 'auto' },
  { name: 'text', labelKey: 'Static.property.text', valueType: 'string', edit: 'auto' },
  {
    name: 'borderMode',
    labelKey: 'Static.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: STATIC_BORDER_OPTIONS.map((value) => ({
      labelKey: `Static.property.borderMode.option.${value}`,
      value,
    })),
  },
  { name: 'quickEdit', labelKey: 'Static.property.quickEdit', valueType: 'object', edit: 'custom' },
  { name: 'quickSaveItemApi', labelKey: 'Static.property.quickSaveItemApi', valueType: 'object', edit: 'custom' },
  { name: 'popOver', labelKey: 'Static.property.popOver', valueType: 'object', edit: 'custom' },
  { name: 'copyable', labelKey: 'Static.property.copyable', valueType: 'object', edit: 'custom' },
]

export const STATIC_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({
    exclude: ['static', 'staticOn', 'staticSchema', 'staticPlaceholder', 'staticClassName', 'staticLabelClassName', 'staticInputClassName'],
  }),
  STATIC_OWN_PROPERTIES,
])

export const STATIC_STYLES: readonly never[] = []
export const STATIC_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Static')

export interface StaticNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const STATIC_NON_PROPERTY_FIELDS: Record<string, StaticNonPropertyFieldMeta> = {
  type: {
    owner: 'Static.vue subType computed 与 SchemaRenderer / RENDERER_DEFS（alias static-tpl/static-image 及 test 匹配 static-*）',
    reason: 'type 决定子渲染分流：static 无 tpl 走 plain、带 tpl 走 tpl、static-tpl 走 tpl、static-image 走 image 子 Schema；业务 type 字段不改写。',
  },
  static: {
    owner: 'Static.vue formItemSchema 强制 static:false（L85）',
    reason: 'Static 自身就是静态展示控件，对内部 FormItem 强制 static:false，不声明顶层 static 开关避免与 Static 语义混淆；static* 外壳静态态字段亦按同源剔除。',
  },
  staticOn: { owner: 'Static.vue formItemSchema 强制 static:false（L85）', reason: 'Static 外壳 static 被强制 false，staticOn 条件静态不生效，不列入属性。' },
  staticSchema: { owner: 'Static.vue targetSchema 透传（仅非 plain/tpl 子 Schema）', reason: 'Static 外壳 static 为 false，staticSchema 不作为 FormItem 静态模板消费；普通属性清单不重复声明 G4 剔除项。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Static.vue（子 Schema targetSchema 原样透传 rest）', reason: 'STATIC_STYLES 显式 []，不伪造 Static 自身 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperCustomStyle / targetSchema rest 透传', reason: 'Static.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 targetSchema rest（静态内容盒为 .vamis-form-static.vamis-static）',
    reason: '通用节点 class 走外观通用 className 槽位，落在 .vamis-node 外层包装而非 .vamis-static 内层类名配置；borderMode 类由专有属性生成。',
  },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（及 targetSchema rest 透传）', reason: '内联 style 作用于外层 .vamis-node 包装或子渲染 Schema，由外观通用 style.* 槽位编辑。' },
  onEvent: {
    owner: '事件页 EventEditor + STATIC_EVENTS（canonical static 仅 3 个宿主鼠标事件）',
    reason: 'Static.vue 无 runOnEvent/dispatchEvent 专有派发点，不伪造 change；quickEdit 的 @change 是内部 Vue 组件事件触发 onQuickChange 写值而非业务 onEvent.change。scenarioTypes 未声明，static-tpl/static-image alias 事件保持原 generic/none 回退不误继承。',
  },
}

export const STATIC_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'static',
  properties: STATIC_PROPERTIES,
  styles: STATIC_STYLES,
  events: STATIC_EVENTS,
}
