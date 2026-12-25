import type { LocaleConfig } from '@maxid-open/vamis-core'

export type ComponentContractScalar = string | number | boolean | null

export interface ComponentPropertyContract {
  name: string
  labelKey: string
  descriptionKey?: string
  valueType: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'schema'
  accepts?: readonly ComponentContractScalar[]
  edit: 'auto' | 'custom' | 'readonly'
  defaultValue?: ComponentContractScalar
  options?: readonly { labelKey: string; value: ComponentContractScalar }[]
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
}

export interface ComponentActionContract {
  actionType: string
  actionLabel: string
  description?: string
}

export interface ComponentContract {
  readonly protocol: 1
  readonly type: string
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
