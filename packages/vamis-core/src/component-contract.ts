import type { SchemaObject } from './types'
import type { LocaleConfig } from './locale'

export type ComponentContractScalar = string | number | boolean | null

export interface ComponentPropertyContract {
  name: string
  labelKey: string
  descriptionKey?: string
  valueType: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'schema'
  accepts?: readonly ComponentContractScalar[]
  edit: 'auto' | 'custom' | 'readonly'
  defaultValue?: ComponentContractScalar
  /** 编辑器 auto number 控件的小数位提示（默认 10；整数字段设 0 避免面板补零显示）。 */
  editorPrecision?: number
  options?: readonly { labelKey: string; value: ComponentContractScalar }[]
  types?: readonly string[]
  /** 契约字段在 Schema 上的读写路径（如 `'props.src'`），缺省为 `name`（节点顶层属性）。 */
  bindPath?: string
}

export interface ComponentStyleContract {
  className: string
  labelKey: string
  states?: readonly ('default' | 'hover' | 'active' | 'focused' | 'disabled')[]
  capabilities?: readonly (
    | 'font'
    | 'background'
    | 'border'
    | 'radius'
    | 'padding'
    | 'margin'
    | 'shadow'
  )[]
  selectors?: readonly { labelKey: string; selector: string; isRoot?: boolean }[]
}

export interface ComponentEventContract {
  eventName: string
  eventLabel: string
  description?: string
  defaultShow?: boolean
  strongDesc?: string
  dataSchema?: readonly Record<string, unknown>[]
  types?: readonly string[]
  requiresSuggest?: boolean
  requiresCreatable?: boolean
}

/** 组件专有动作在设计器事件配置面板中的纯数据参数项（如 `args.content`）。 */
export interface ComponentActionFieldContract {
  /** 动作对象上的字段路径，通常以 `args.` 开头（如 `args.content`）。 */
  key: string
  labelKey?: string
  label?: string
  control?: 'text' | 'textarea' | 'number' | 'boolean' | 'json' | 'select'
  options?: ReadonlyArray<{ label: string; value: string }>
  placeholderKey?: string
  placeholder?: string
  defaultValue?: unknown
  min?: number
  max?: number
  descriptionKey?: string
  description?: string
}

export interface ComponentActionContract {
  actionType: string
  actionLabel: string
  description?: string
  types?: readonly string[]
  /** 除默认 `componentId` 目标字段外，动作在设计器事件面板可编辑的参数（通常写入 `args.*`）。 */
  fields?: readonly ComponentActionFieldContract[]
  /** 默认 true：动作通过 `componentId`（目标组件 `id`）跨数据域定位执行；全局动作可设 false 隐藏 `componentId` 字段。 */
  targetable?: boolean
}

/** 组件结构插槽契约：声明子 Schema 放在节点 `key` 属性上（单对象或数组），供设计器区域与索引、校验、补全同源消费。 */
export interface ComponentSlotContract {
  key: string
  labelKey?: string
  label?: string
  /** 默认 `true`（数组子节点）；`false` 表示节点上以单个 Schema 对象存放。 */
  multiple?: boolean
  acceptTypes?: readonly string[]
  minItems?: number
  maxItems?: number
}

export interface ComponentContract {
  readonly protocol: 1
  readonly type: string
  /** 物料/组件目录显示名（词包 key 或普通文案，经 translate 原样回退）。 */
  labelKey?: string
  descriptionKey?: string
  /** 组件分类（物料分组与补全目录分类）。 */
  category?: string
  /** 物料默认 Schema 片段（纯 JSON）。 */
  scaffold?: Record<string, unknown>
  scenarioTypes?: readonly string[]
  properties?: readonly ComponentPropertyContract[]
  styles?: readonly ComponentStyleContract[]
  events?: readonly ComponentEventContract[]
  actions?: readonly ComponentActionContract[]
  slots?: readonly ComponentSlotContract[]
}

export interface ComponentContractDiagnostic {
  type: string
  path: string
  reason: string
}

export type ComponentContractLookup =
  | { status: 'found'; requestedType: string; canonicalType: string; contract: ComponentContract }
  | { status: 'absent'; requestedType: string }
  | { status: 'unsupported'; requestedType: string; canonicalType?: string; diagnostics: ComponentContractDiagnostic[] }

export type ComponentContractLocaleLookup =
  | { status: 'found'; requestedType: string; canonicalType: string; locales: Record<string, LocaleConfig> }
  | { status: 'absent'; requestedType: string }
  | { status: 'unsupported'; requestedType: string; canonicalType?: string; diagnostics: ComponentContractDiagnostic[] }

export interface ComponentContractEntry {
  contract: ComponentContract
  locales?: Record<string, LocaleConfig>
}

export function selectContractProperties(
  contract: ComponentContract,
  requestedType: string,
  schema?: SchemaObject,
): ComponentPropertyContract[] {
  const scenarioType = String(requestedType || schema?.type || contract.type || '').toLowerCase()
  const list = Array.isArray(contract.properties) ? contract.properties : []
  return list.filter((prop) => {
    if (prop.types === undefined) return true
    return prop.types.some((type: string) => String(type).toLowerCase() === scenarioType)
  })
}

export function selectContractEvents(
  contract: ComponentContract,
  requestedType: string,
  schema?: SchemaObject,
): ComponentEventContract[] {
  const scenarioType = String(requestedType || schema?.type || contract.type || '').toLowerCase()
  const list = Array.isArray(contract.events) ? contract.events : []
  return list.filter((event) => {
    if (event.types !== undefined && !event.types.some((type: string) => String(type).toLowerCase() === scenarioType)) {
      return false
    }
    if (event.requiresSuggest === true && !contractSchemaHasSuggest(schema)) return false
    if (event.requiresCreatable === true && schema?.creatable === false) return false
    return true
  })
}

function contractSchemaHasSuggest(schema?: SchemaObject): boolean {
  if (!schema || schema.autoComplete === false) return false
  const options = schema.options
  return !!(schema.source || schema.autoComplete || (Array.isArray(options) && options.length))
}
