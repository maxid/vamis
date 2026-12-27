import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const TEXTAREA_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TextareaEventName = (typeof TEXTAREA_EVENT)[keyof typeof TEXTAREA_EVENT]

const TEXTAREA_BORDER_OPTIONS = ['full', 'half', 'none'] as const

const TEXTAREA_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'minRows', labelKey: 'Textarea.property.minRows', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxRows', labelKey: 'Textarea.property.maxRows', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxLength', labelKey: 'Textarea.property.maxLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'minLength', labelKey: 'Textarea.property.minLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'showCounter', labelKey: 'Textarea.property.showCounter', valueType: 'boolean', edit: 'auto' },
  { name: 'trimContents', labelKey: 'Textarea.property.trimContents', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'clearable', labelKey: 'Textarea.property.clearable', valueType: 'boolean', edit: 'auto' },
  { name: 'resetValue', labelKey: 'Textarea.property.resetValue', valueType: 'string', edit: 'auto' },
  { name: 'readOnly', labelKey: 'Textarea.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'value', labelKey: 'Textarea.property.value', valueType: 'string', edit: 'auto' },
  {
    name: 'borderMode',
    labelKey: 'Textarea.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: TEXTAREA_BORDER_OPTIONS.map((value) => ({
      labelKey: `Textarea.property.borderMode.option.${value}`,
      value,
    })),
  },
]

export const TEXTAREA_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  TEXTAREA_OWN_PROPERTIES,
])

export const TEXTAREA_STYLES: readonly never[] = []
export const TEXTAREA_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TEXTAREA_EVENT.change,
    eventLabel: 'Textarea.event.change',
    description: 'Textarea.event.change.description',
    dataSchema: valueEventDataSchema('Textarea', true),
  },
  {
    eventName: TEXTAREA_EVENT.focus,
    eventLabel: 'Textarea.event.focus',
    description: 'Textarea.event.focus.description',
    dataSchema: valueEventDataSchema('Textarea', true),
  },
  {
    eventName: TEXTAREA_EVENT.blur,
    eventLabel: 'Textarea.event.blur',
    description: 'Textarea.event.blur.description',
    dataSchema: valueEventDataSchema('Textarea', true),
  },
  ...createHostMouseEvents('Textarea'),
]

export interface TextareaNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TEXTAREA_NON_PROPERTY_FIELDS: Record<string, TextareaNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Textarea.vue', reason: 'TEXTAREA_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'Textarea.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；控件盒样式类 vamis-textarea-control--* 由 borderMode 生成。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: { owner: '事件页 EventEditor + TEXTAREA_EVENTS（change/focus/blur + 3 宿主鼠标）', reason: 'change/focus/blur 由 emitEvent 真实派发（输入/焦点/失焦带原生事件 context.nativeEvent；清空按钮与 Ctrl+Z 的 change 无 nativeEvent），宿主鼠标由外层 .vamis-node 派发。' },
}

export const TEXTAREA_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'textarea',
  properties: TEXTAREA_PROPERTIES,
  styles: TEXTAREA_STYLES,
  events: TEXTAREA_EVENTS,
}
