import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import {
  createFormItemProperties,
  createFormItemStyles,
  type FormItemNonPropertyFieldMeta,
} from './FormItem.meta'

export const CONTROL_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ControlEventName = (typeof CONTROL_EVENT)[keyof typeof CONTROL_EVENT]

export interface ControlEventContext {
  nativeEvent?: {
    type: string
    target?: { className: string }
  }
}

function controlHostEventDataSchema(): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        context: {
          type: 'object',
          title: 'Control.event.data.context',
          properties: {
            nativeEvent: {
              type: 'object',
              title: 'Control.event.data.nativeEvent',
            },
          },
        },
      },
    },
  ]
}

export const CONTROL_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CONTROL_EVENT.click,
    eventLabel: 'Control.event.click',
    description: 'Control.event.click.description',
    defaultShow: true,
    dataSchema: controlHostEventDataSchema(),
  },
  {
    eventName: CONTROL_EVENT.mouseenter,
    eventLabel: 'Control.event.mouseenter',
    description: 'Control.event.mouseenter.description',
    dataSchema: controlHostEventDataSchema(),
  },
  {
    eventName: CONTROL_EVENT.mouseleave,
    eventLabel: 'Control.event.mouseleave',
    description: 'Control.event.mouseleave.description',
    dataSchema: controlHostEventDataSchema(),
  },
]

function createControlOwnProperties(): ComponentPropertyContract[] {
  return [
    { name: 'body', labelKey: 'Control.property.body', valueType: 'schema', edit: 'custom' },
    { name: 'control', labelKey: 'Control.property.control', valueType: 'schema', edit: 'custom' },
  ]
}

export function createControlProperties(): ComponentPropertyContract[] {
  const formItem = createFormItemProperties({ exclude: ['placeholder'] })
  const nameProp = formItem.filter((p) => p.name === 'name')
  const restFormItem = formItem.filter((p) => p.name !== 'name')
  return [...nameProp, ...createControlOwnProperties(), ...restFormItem]
}

export function createControlStyles(): ComponentStyleContract[] {
  return createFormItemStyles()
}

export const CONTROL_PROPERTIES: readonly ComponentPropertyContract[] = createControlProperties()
export const CONTROL_STYLES: readonly ComponentStyleContract[] = createControlStyles()

export type ControlNonPropertyFieldMeta = FormItemNonPropertyFieldMeta

export const CONTROL_NON_PROPERTY_FIELDS: Record<string, ControlNonPropertyFieldMeta> = {
  placeholder: {
    owner: 'Control 子 Schema 自身的 placeholder（或 FormItem 共享 placeholder 属性片段供其它控件使用）',
    reason: 'Control.vue 只把 formItemSchema 交给外壳渲染 label/description/remark，自身不渲染 placeholder 输入提示；为避免死槽位不纳入 Control 属性契约。',
  },
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（control）', reason: 'Control 是真实注册的包裹渲染器，type 身份由节点类型字段负责，不进契约文本编辑。' },
  id: { owner: 'SchemaRenderer nodeId 与 FormItem ${id}-item 样式后缀', reason: '节点 id 由通用管道维护并决定 FormItem descriptionClassName 样式后缀。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: 'Control.vue 把外层包裹交给 SchemaRenderer；formItemSchema 同样带 className 到 FormItem labelClass 回退。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 走通用节点解析，Control.vue 自身不消费 style。' },
  themeCss: { owner: 'FormItem.vue 共享 descriptionClassName 样式区域（CONTROL_STYLES 已声明）', reason: 'themeCss 对象通过 contract-style 区域编辑，不建顶层字符串属性；Control 无额外独立 useCustomStyle 键。' },
  wrapperCustomStyle: { owner: 'FormItem formItemWrapperClass（挂 .vamis-form-item）与消费链 CustomStyle 注入', reason: 'wrapperCustomStyle 类名由 FormItem 挂到外壳根 div，CSS 注入视包裹环境而定，不伪造独立 wrapperCustomStyle selector。' },
  onEvent: { owner: '事件页 EventEditor + CONTROL_CONTRACT.events 宿主事件契约', reason: 'Control.vue 不自行派发专有事件；click/mouseenter/mouseleave 由 SchemaRenderer 外层 .vamis-node 宿主真实派发。' },
}

export const CONTROL_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'control',
  properties: CONTROL_PROPERTIES,
  styles: CONTROL_STYLES,
  events: CONTROL_EVENTS,
}
