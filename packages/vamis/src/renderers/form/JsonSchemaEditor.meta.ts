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

export const JSON_SCHEMA_EDITOR_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const JSON_SCHEMA_EDITOR_OWN_SPECS: readonly JsonSchemaPropertySpec[] = [
  ...JSON_SCHEMA_SHARED_SPECS,
  {
    name: 'definitions',
    zh: '类型定义模板',
    en: 'Type definitions',
    descriptionZh: '预设类型模板；键名作为 $ref 可选类型并展开其对象/数组结构',
    descriptionEn: 'Preset type templates; keys become $ref type options and expand their object/array structure',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'rootTypeMutable',
    zh: '顶层类型可修改',
    en: 'Root type mutable',
    descriptionZh: '允许在根节点切换类型，默认关闭',
    descriptionEn: 'Allow changing the root node type; off by default',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'showRootInfo',
    zh: '显示顶层类型信息',
    en: 'Show root info',
    descriptionZh: '对象/数组根节点是否显示类型信息，默认隐藏',
    descriptionEn: 'Whether object/array root nodes show type info; hidden by default',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'disabledTypes',
    zh: '禁用的类型',
    en: 'Disabled types',
    descriptionZh: '隐藏的类型列表，缺省禁用 null',
    descriptionEn: 'Types hidden from the type selector; null is disabled by default',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'mini',
    zh: '迷你模式',
    en: 'Mini mode',
    descriptionZh: '窄宽度面板的迷你模式：仅展示字段标题/类型，点击编辑打开详情弹窗',
    descriptionEn: 'Compact mode for narrow panels: show title/type and open details in a dialog',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'enableAdvancedSetting',
    zh: '开启高级配置',
    en: 'Enable advanced settings',
    descriptionZh: '为每个字段显示高级配置按钮，弹窗包含名称/描述/默认值及 advancedSettings 自定义字段',
    descriptionEn: 'Show an advanced settings button per field with title/description/default and custom advancedSettings fields',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'advancedSettings',
    zh: '自定义高级配置',
    en: 'Custom advanced settings',
    descriptionZh: '按字段类型配置高级设置弹窗中的附加表单字段（type → Schema 数组）',
    descriptionEn: 'Per-type schema fields rendered inside the advanced settings dialog (type → schema list)',
    valueType: 'object',
    edit: 'custom',
    accepts: ['object'],
  },
  {
    name: 'placeholder',
    zh: '占位提示配置',
    en: 'Placeholder config',
    descriptionZh: '覆盖 key/title/description/default/empty 占位提示文本',
    descriptionEn: 'Override key/title/description/default/empty placeholder texts',
    valueType: 'object',
    edit: 'custom',
    accepts: ['object'],
  },
]

export const JSON_SCHEMA_EDITOR_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createJsonSchemaProperties('JsonSchemaEditor', JSON_SCHEMA_EDITOR_OWN_SPECS),
])

/** JsonSchemaEditor.vue 与 schemaeditor/* 子件均未调用 useCustomStyle：显式空样式，不伪造 themeCss 区域。 */
export const JSON_SCHEMA_EDITOR_STYLES: readonly ComponentStyleContract[] = []

export const JSON_SCHEMA_EDITOR_EVENTS: readonly ComponentEventContract[] =
  createHostMouseEvents('JsonSchemaEditor')

export interface JsonSchemaEditorNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const JSON_SCHEMA_EDITOR_NON_PROPERTY_FIELDS: Record<string, JsonSchemaEditorNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS json-schema-editor',
    reason: '节点 type 由渲染器注册体系持有，不作为 Schema 编辑器业务属性。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与 scoped registry',
    reason: '通用节点标识，不作为 Schema 编辑器业务属性。',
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
    owner: '无组件级 useCustomStyle 挂载：JsonSchemaEditor.vue / schemaeditor/*.vue',
    reason: 'JSON_SCHEMA_EDITOR_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue formItemWrapperClass',
    reason: 'JsonSchemaEditor.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + JSON_SCHEMA_EDITOR_EVENTS（3 宿主鼠标）',
    reason: '运行时无专有事件派发（源码无 runOnEvent/dispatchEvent）；宿主鼠标 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  desc: {
    owner: 'FormItem.vue description ?? desc 回退别名',
    reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。',
  },
}

export const JSON_SCHEMA_EDITOR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'json-schema-editor',
  properties: JSON_SCHEMA_EDITOR_PROPERTIES,
  styles: JSON_SCHEMA_EDITOR_STYLES,
  events: JSON_SCHEMA_EDITOR_EVENTS,
}
