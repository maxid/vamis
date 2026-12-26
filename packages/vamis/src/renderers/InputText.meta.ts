import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { composeContractProperties, createFormItemProperties } from './FormItem.meta'
import { createOptionsBaseProperties } from './Options.meta'

export const INPUT_TEXT_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  enter: 'enter',
  clear: 'clear',
  review: 'review',
  encrypt: 'encrypt',
} as const

export type InputTextEventName = (typeof INPUT_TEXT_EVENT)[keyof typeof INPUT_TEXT_EVENT]

export interface InputTextEventContext {
  nativeEvent?: {
    type: string
    target?: { className: string }
  }
}

function inputTextValueDataSchema(withNativeEvent: boolean): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {
    data: {
      type: 'object',
      title: 'InputText.event.data.data',
      properties: {
        value: {
          title: 'InputText.event.data.value',
        },
      },
    },
  }
  if (withNativeEvent) {
    properties.context = {
      type: 'object',
      title: 'InputText.event.data.context',
      properties: {
        nativeEvent: {
          type: 'object',
          title: 'InputText.event.data.nativeEvent',
          properties: {
            type: {
              type: 'string',
              title: 'InputText.event.data.nativeEventType',
            },
          },
        },
      },
    }
  }
  return [{ type: 'object', properties }]
}

export const INPUT_TEXT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_TEXT_EVENT.change,
    eventLabel: 'InputText.event.change',
    description: 'InputText.event.change.description',
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.focus,
    eventLabel: 'InputText.event.focus',
    description: 'InputText.event.focus.description',
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.blur,
    eventLabel: 'InputText.event.blur',
    description: 'InputText.event.blur.description',
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.click,
    eventLabel: 'InputText.event.click',
    description: 'InputText.event.click.description',
    requiresSuggest: true,
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.enter,
    eventLabel: 'InputText.event.enter',
    description: 'InputText.event.enter.description',
    requiresSuggest: true,
    requiresCreatable: true,
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.clear,
    eventLabel: 'InputText.event.clear',
    description: 'InputText.event.clear.description',
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.review,
    eventLabel: 'InputText.event.review',
    description: 'InputText.event.review.description',
    types: ['input-password'],
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.encrypt,
    eventLabel: 'InputText.event.encrypt',
    description: 'InputText.event.encrypt.description',
    types: ['input-password'],
    dataSchema: inputTextValueDataSchema(false),
  },
]

const INPUT_TEXT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'readOnly', labelKey: 'InputText.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'value', labelKey: 'InputText.property.value', valueType: 'string', edit: 'auto' },
  { name: 'prefix', labelKey: 'InputText.property.prefix', valueType: 'string', edit: 'auto' },
  { name: 'suffix', labelKey: 'InputText.property.suffix', valueType: 'string', edit: 'auto' },
  { name: 'trimContents', labelKey: 'InputText.property.trimContents', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'clearValueOnEmpty', labelKey: 'InputText.property.clearValueOnEmpty', valueType: 'boolean', edit: 'auto' },
  {
    name: 'revealPassword',
    labelKey: 'InputText.property.revealPassword',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    types: ['input-password'],
  },
  { name: 'addOn', labelKey: 'InputText.property.addOn', valueType: 'schema', edit: 'custom' },
  { name: 'maxLength', labelKey: 'InputText.property.maxLength', valueType: 'number', edit: 'auto' },
  { name: 'minLength', labelKey: 'InputText.property.minLength', valueType: 'number', edit: 'auto' },
  { name: 'showCounter', labelKey: 'InputText.property.showCounter', valueType: 'boolean', edit: 'auto' },
  {
    name: 'borderMode',
    labelKey: 'InputText.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputText.property.borderMode.option.full', value: 'full' },
      { labelKey: 'InputText.property.borderMode.option.half', value: 'half' },
      { labelKey: 'InputText.property.borderMode.option.none', value: 'none' },
    ],
  },
  { name: 'resetValue', labelKey: 'InputText.property.resetValue', valueType: 'string', edit: 'auto' },
  { name: 'nativeAutoComplete', labelKey: 'InputText.property.nativeAutoComplete', valueType: 'string', edit: 'auto' },
  { name: 'inputControlClassName', labelKey: 'InputText.property.inputControlClassName', valueType: 'string', edit: 'auto' },
  { name: 'nativeInputClassName', labelKey: 'InputText.property.nativeInputClassName', valueType: 'string', edit: 'auto' },
  { name: 'transform', labelKey: 'InputText.property.transform', valueType: 'object', edit: 'custom' },
  { name: 'loadingConfig', labelKey: 'InputText.property.loadingConfig', valueType: 'object', edit: 'custom' },
]

export const INPUT_TEXT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties(
  [createFormItemProperties(), createOptionsBaseProperties(), INPUT_TEXT_OWN_PROPERTIES],
  { creatable: { defaultValue: true } },
)

export interface InputTextNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TEXT_NON_PROPERTY_FIELDS: Record<string, InputTextNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS 节点类型与 inputNativeType（core utils/input-text.ts）',
    reason: '节点类型同时决定原生 input type（text/email/password/url/date/time/number），不进入顶层字符串属性编辑以免破坏 type 身份。',
  },
  id: {
    owner: 'SchemaRenderer nodeId、textApi 注册标识与 useCustomStyle 样式类名后缀',
    reason: '通用节点 id 与 themeCss/wrapperCustomStyle 类名后缀来源，由通用节点标识与 CustomStyle 管道负责。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node（nodeClass）与 FormItem.vue labelClass 中的 resolveClassName(schema.className)',
    reason: '通用节点 class 落在宿主包裹层与 FormItem 标签槽，不伪造为 themeCss 区域；与 Amis 一致外观页不为 input-text 单列 className 组。',
  },
  style: {
    owner: 'SchemaRenderer.vue 外层 .vamis-node nodeStyle（resolveInlineStyle）',
    reason: '内联 style 作用于外层包裹 div，不是 InputText 内部控件 themeCss 通道。',
  },
  themeCss: {
    owner: 'INPUT_TEXT_STYLES 三个 contract-style 区域（inputControlClassName / labelClassName / addOnClassName）+ FormItem descriptionClassName 组',
    reason: 'themeCss 各控制键由对应 contract-style 区域与非契约描述样式组编辑，不重复建顶层对象属性。',
  },
  wrapperCustomStyle: {
    owner: 'useCustomStyleEffect CSS 注入与 inputWrapperClass（挂 .vamis-text-control）/ formItemWrapperClass（挂 .vamis-form-item）',
    reason: 'InputText.vue 在根 div.vamis-text-control 挂载 inputWrapperClass（FormItem 同时挂 formItemWrapperClass），声明的 selectors 目标真实可达。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_TEXT_CONTRACT.events 事件契约',
    reason: '事件监听与动作链由事件页与事件契约负责，切语言与写回均不改 eventName 键。',
  },
}

export const INPUT_TEXT_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'inputControlClassName',
    labelKey: 'InputText.style.inputControlClassName',
    states: ['default', 'hover', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'InputText.style.selector.root', selector: '.vamis-text-control', isRoot: true },
      { labelKey: 'InputText.style.selector.nativeInput', selector: '.vamis-text-control__native' },
    ],
  },
  {
    className: 'labelClassName',
    labelKey: 'InputText.style.labelClassName',
    states: ['default', 'hover', 'active', 'disabled'],
    capabilities: ['font', 'padding'],
    selectors: [{ labelKey: 'InputText.style.selector.label', selector: '.vamis-form-item__label' }],
  },
  {
    className: 'addOnClassName',
    labelKey: 'InputText.style.addOnClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'padding'],
    selectors: [{ labelKey: 'InputText.style.selector.addOn', selector: '.vamis-text-control__addon' }],
  },
]

export const INPUT_TEXT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-text',
  scenarioTypes: ['input-password'],
  properties: INPUT_TEXT_PROPERTIES,
  styles: INPUT_TEXT_STYLES,
  events: INPUT_TEXT_EVENTS,
}
