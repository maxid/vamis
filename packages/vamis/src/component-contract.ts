import type { LocaleConfig, SchemaObject } from '@maxid-open/vamis-core'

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

export interface ComponentActionContract {
  actionType: string
  actionLabel: string
  description?: string
}

export interface ComponentContract {
  readonly protocol: 1
  readonly type: string
  scenarioTypes?: readonly string[]
  properties?: readonly ComponentPropertyContract[]
  styles?: readonly ComponentStyleContract[]
  events?: readonly ComponentEventContract[]
  actions?: readonly ComponentActionContract[]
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
