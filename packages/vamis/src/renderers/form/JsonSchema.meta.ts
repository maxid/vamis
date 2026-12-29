import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  JSON_SCHEMA_SHARED_SPECS,
  createJsonSchemaProperties,
  type JsonSchemaPropertySpec,
} from './json-schema-properties'

export const JSON_SCHEMA_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const JSON_SCHEMA_OWN_SPECS: readonly JsonSchemaPropertySpec[] = [
  ...JSON_SCHEMA_SHARED_SPECS,
  {
    name: 'schema',
    zh: 'JSON Schema',
    en: 'JSON Schema',
    descriptionZh: '按 JSON Schema 递归渲染表单；可为对象、JSON 字符串、表达式或远程 schema URL',
    descriptionEn: 'Render the form recursively from a JSON Schema; object, JSON string, expression or remote schema URL',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
  },
  {
    name: 'formula',
    zh: '字段公式编辑器配置',
    en: 'Field formula picker config',
    descriptionZh: '非对象/数组字段使用 InputFormula 公式输入组（mode/mixedMode/variables/functions/inputSettings 等）',
    descriptionEn: 'Use the InputFormula picker input-group for scalar fields (mode/mixedMode/variables/functions/inputSettings)',
    valueType: 'object',
    edit: 'custom',
  },
]

export const JSON_SCHEMA_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createJsonSchemaProperties('JsonSchema', JSON_SCHEMA_OWN_SPECS),
])

/** JsonSchema.vue 与 jsonschema/* 子件均未调用 useCustomStyle：显式空样式，不伪造 themeCss 区域。 */
export const JSON_SCHEMA_STYLES: readonly ComponentStyleContract[] = []

export const JSON_SCHEMA_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('JsonSchema')

export interface JsonSchemaNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const JSON_SCHEMA_NON_PROPERTY_FIELDS: Record<string, JsonSchemaNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS json-schema',
    reason: '节点 type 由渲染器注册体系持有，不作为 JSON Schema 表单业务属性。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与 scoped registry',
    reason: '通用节点标识，不作为 JSON Schema 表单业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位',
    reason: '通用节点类名由外观通用槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: '内联样式作用于外层节点，由外观通用 style.* 槽位编辑。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：JsonSchema.vue / jsonschema/*.vue',
    reason: 'JSON_SCHEMA_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue formItemWrapperClass',
    reason: 'JsonSchema.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + JSON_SCHEMA_EVENTS（3 宿主鼠标）',
    reason: '运行时无专有事件派发（源码无 runOnEvent/dispatchEvent）；宿主鼠标 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  desc: {
    owner: 'FormItem.vue description ?? desc 回退别名',
    reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。',
  },
  placeholder: {
    owner: 'FormItem.vue 静态占位/控件占位透传（JsonSchema 未消费）',
    reason: '运行时 JsonSchema 不读取顶层 schema.placeholder；子字段占位来自 JSON Schema 子项的 title/description，不声明无效槽位。',
  },
  jsonSchema: {
    owner: 'JsonSchema.vue rawJson 的 schema 回退别名',
    reason: 'schema 优先，jsonSchema 仅作兼容读取；编辑入口统一收敛到 schema 避免双写。',
  },
}

export const JSON_SCHEMA_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'json-schema',
  properties: JSON_SCHEMA_PROPERTIES,
  styles: JSON_SCHEMA_STYLES,
  events: JSON_SCHEMA_EVENTS,
}
