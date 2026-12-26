import type { LocaleConfig } from '@maxid-open/vamis-core'
import { ACTION_CONTRACT } from './renderers/Action.meta'
import { ACTION_EVENT_LOCALES } from './renderers/Action.locale'
import { RENDERER_DEFS } from './renderer-defs'
import type {
  ComponentContract,
  ComponentContractDiagnostic,
  ComponentContractEntry,
  ComponentContractLocaleLookup,
  ComponentContractLookup,
} from './component-contract'

export { ACTION_EVENT, ACTION_EVENTS, ACTION_PROPERTIES, ACTION_CONTRACT } from './renderers/Action.meta'
export type { ActionEventContext, ActionEventMeta, ActionEventName } from './renderers/Action.meta'
export { ACTION_EVENT_LOCALES, localizeActionEvents } from './renderers/Action.locale'
export type {
  ComponentActionContract,
  ComponentContract,
  ComponentContractDiagnostic,
  ComponentContractEntry,
  ComponentContractLocaleLookup,
  ComponentContractLookup,
  ComponentContractScalar,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from './component-contract'

interface IndexedContract {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
}

const DEFAULT_ENTRIES: ComponentContractEntry[] = [
  { contract: ACTION_CONTRACT, locales: ACTION_EVENT_LOCALES },
]

export function createComponentContractQuery(
  entries: readonly ComponentContractEntry[] = DEFAULT_ENTRIES,
  rendererDefs: readonly { type: string; alias?: string | string[] }[] = RENDERER_DEFS,
): {
  getComponentContract: (type: string) => ComponentContractLookup
  getComponentContractLocales: (type: string) => ComponentContractLocaleLookup
} {
  const byKey = new Map<string, IndexedContract>()
  for (const entry of entries) {
    const indexed: IndexedContract = { contract: entry.contract, locales: entry.locales ?? {} }
    const canonical = String(entry.contract?.type || '').toLowerCase()
    const keys = new Set<string>(canonical ? [canonical] : [])
    for (const def of rendererDefs) {
      if (def.type.toLowerCase() !== canonical) continue
      for (const alias of def.alias ? (Array.isArray(def.alias) ? def.alias : [def.alias]) : []) {
        keys.add(alias.toLowerCase())
      }
    }
    for (const key of keys) byKey.set(key, indexed)
  }

  function validateContract(contract: ComponentContract, requestedType: string): ComponentContractDiagnostic[] {
    if (!contract || typeof contract !== 'object') {
      return [{ type: requestedType, path: 'contract', reason: 'Component contract must be an object' }]
    }
    if (contract.protocol !== 1) {
      return [
        {
          type: requestedType,
          path: 'contract.protocol',
          reason: `Unsupported contract protocol ${String(contract.protocol)}; expected protocol 1`,
        },
      ]
    }
    const diagnostics: ComponentContractDiagnostic[] = []
    const events = contract.events
    if (events !== undefined) {
      if (!Array.isArray(events)) {
        diagnostics.push({ type: requestedType, path: 'contract.events', reason: 'contract.events must be an array' })
      } else {
        const seen = new Set<string>()
        events.forEach((item, index) => {
          if (!item || typeof item !== 'object' || typeof item.eventName !== 'string' || !item.eventName) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventName`,
              reason: 'Event contract requires a non-empty string eventName',
            })
            return
          }
          if (seen.has(item.eventName)) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventName`,
              reason: `Duplicate eventName "${item.eventName}" in contract.events`,
            })
          }
          seen.add(item.eventName)
          if (typeof item.eventLabel !== 'string' || !item.eventLabel) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventLabel`,
              reason: 'Event contract requires a non-empty string eventLabel',
            })
          }
        })
      }
    }

    const properties = contract.properties
    if (properties !== undefined) {
      if (!Array.isArray(properties)) {
        diagnostics.push({ type: requestedType, path: 'contract.properties', reason: 'contract.properties must be an array' })
      } else {
        const valueTypes = new Set(['string', 'number', 'boolean', 'object', 'array', 'schema'])
        const editModes = new Set(['auto', 'custom', 'readonly'])
        const seenNames = new Set<string>()
        properties.forEach((item, index) => {
          const base = `contract.properties[${index}]`
          if (!item || typeof item !== 'object' || typeof item.name !== 'string' || !item.name) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.name`,
              reason: 'Property contract requires a non-empty string name',
            })
            return
          }
          if (seenNames.has(item.name)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.name`,
              reason: `Duplicate property name "${item.name}" in contract.properties`,
            })
          }
          seenNames.add(item.name)
          if (typeof item.labelKey !== 'string' || !item.labelKey) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.labelKey`,
              reason: 'Property contract requires a non-empty string labelKey',
            })
          }
          if (!valueTypes.has(item.valueType)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.valueType`,
              reason: `Unsupported property valueType "${String(item.valueType)}"`,
            })
          }
          if (!editModes.has(item.edit)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.edit`,
              reason: `Unsupported property edit mode "${String(item.edit)}"`,
            })
          }
        })
      }
    }
    return diagnostics
  }

  function getComponentContract(type: string): ComponentContractLookup {
    const requestedType = String(type ?? '')
    const indexed = byKey.get(requestedType.toLowerCase())
    if (!indexed) return { status: 'absent', requestedType }
    const diagnostics = validateContract(indexed.contract, requestedType)
    if (diagnostics.length) {
      return {
        status: 'unsupported',
        requestedType,
        canonicalType: indexed.contract.type,
        diagnostics,
      }
    }
    return {
      status: 'found',
      requestedType,
      canonicalType: indexed.contract.type,
      contract: indexed.contract,
    }
  }

  function getComponentContractLocales(type: string): ComponentContractLocaleLookup {
    const found = getComponentContract(type)
    if (found.status !== 'found') return found
    const indexed = byKey.get(found.canonicalType.toLowerCase())
    return {
      status: 'found',
      requestedType: found.requestedType,
      canonicalType: found.canonicalType,
      locales: indexed?.locales ?? {},
    }
  }

  return { getComponentContract, getComponentContractLocales }
}

const defaultQuery = createComponentContractQuery()

export const getComponentContract = defaultQuery.getComponentContract
export const getComponentContractLocales = defaultQuery.getComponentContractLocales
