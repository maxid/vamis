import type { ComponentContract, ComponentContractEntry, ComponentPropertyContract } from './component-contract'
import type { LocaleConfig } from './locale'
import { getDefaultLocale, makeTranslator, registerLocalePack } from './locale'
import { registerSchemaTypeDoc, unregisterSchemaTypeDoc } from './schema-completions'
import { registerSchemaTypeCatalog, unregisterSchemaTypeCatalog, type TypeCatalog } from './schema-type-catalog'
import type { SchemaDoc } from './schema-type-docs'

const runtimeContracts = new Map<string, ComponentContractEntry>()

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function componentPropertyBindPath(prop: ComponentPropertyContract): string {
  return typeof prop.bindPath === 'string' && prop.bindPath.trim() ? prop.bindPath.trim() : prop.name
}

/**
 * 把组件契约派生成 schema 补全目录（`TypeCatalog`），保证补全、悬停与契约面板同源：
 * - properties：键为实际 Schema 字段路径（`bindPath` 优先，否则 `name`）；
 * - events：键为 `eventName`；actions：键为 `actionType`；slots：插槽 key 列表。
 */
export function componentContractToTypeCatalog(contract: ComponentContract): TypeCatalog {
  const translator = makeTranslator(getDefaultLocale())
  const text = (key: string | undefined, fallback = ''): string => {
    if (!key) return fallback
    const out = translator(key)
    return out || fallback
  }
  const category = text(contract.category, '组件')
  const properties: Record<string, SchemaDoc> = {}
  for (const prop of contract.properties || []) {
    if (!prop || typeof prop.name !== 'string' || !prop.name) continue
    properties[componentPropertyBindPath(prop)] = {
      title: text(prop.labelKey, prop.name),
      description: prop.descriptionKey ? text(prop.descriptionKey) : '',
      category,
    }
  }
  const events: Record<string, SchemaDoc> = {}
  for (const ev of contract.events || []) {
    if (!ev || typeof ev.eventName !== 'string' || !ev.eventName) continue
    events[ev.eventName] = {
      title: text(ev.eventLabel, ev.eventName),
      description: ev.description ? text(ev.description) : '',
      category,
    }
  }
  const actions: Record<string, SchemaDoc> = {}
  for (const act of contract.actions || []) {
    if (!act || typeof act.actionType !== 'string' || !act.actionType) continue
    actions[act.actionType] = {
      title: text(act.actionLabel, act.actionType),
      description: act.description ? text(act.description) : '',
      category,
    }
  }
  const catalog: TypeCatalog = {}
  if (Object.keys(properties).length) catalog.properties = properties
  if (Object.keys(events).length) catalog.events = events
  if (Object.keys(actions).length) catalog.actions = actions
  if (contract.slots?.length) catalog.slots = contract.slots.map((slot) => slot.key).filter(Boolean)
  return catalog
}

export interface RegisterComponentContractOptions {
  /** 契约词包（多语言映射），会同步经 `registerLocalePack` 注册进全局词包并随契约查询返回。 */
  locales?: Record<string, LocaleConfig>
}

/**
 * 运行时组件契约注册（纯数据，零 Vue 依赖）：
 * 宿主或组件包在 `registerRenderer` 时登记（也可直接由 `registerRenderer({ ..., contract })` 自动调用），
 * 使 `getComponentContract`、属性/事件/样式契约解析、组件专有动作校验与 YAML/JSON 补全同时拿到该组件。
 */
export function registerComponentContract(
  contract: ComponentContract,
  options: RegisterComponentContractOptions = {},
): ComponentContractEntry {
  if (!isPlainRecord(contract) || contract.protocol !== 1 || typeof contract.type !== 'string' || !contract.type.trim()) {
    throw new TypeError('registerComponentContract: contract.protocol must be 1 and contract.type must be a non-empty string')
  }
  const type = contract.type.toLowerCase()
  const entry: ComponentContractEntry = {
    contract: { ...contract, type: contract.type },
    ...(options.locales ? { locales: options.locales } : {}),
  }
  runtimeContracts.set(type, entry)
  if (options.locales) registerLocalePack(options.locales)

  const title = contract.labelKey
    ? makeTranslator(getDefaultLocale())(contract.labelKey) || contract.type
    : contract.type
  registerSchemaTypeDoc(type, {
    title,
    category: contract.category ? makeTranslator(getDefaultLocale())(contract.category) : '扩展',
    description: contract.descriptionKey ? makeTranslator(getDefaultLocale())(contract.descriptionKey) : '',
  })
  registerSchemaTypeCatalog(type, componentContractToTypeCatalog(entry.contract))
  return entry
}

/** 读取运行时注册的组件契约（供 `getComponentContract` 优先查询）。 */
export function getRuntimeComponentContract(type?: string): ComponentContract | undefined {
  const key = String(type || '').toLowerCase()
  return key ? runtimeContracts.get(key)?.contract : undefined
}

export function getRuntimeComponentContractLocales(type?: string): Record<string, LocaleConfig> | undefined {
  const key = String(type || '').toLowerCase()
  return key ? runtimeContracts.get(key)?.locales : undefined
}

export function hasRuntimeComponentContract(type?: string): boolean {
  const key = String(type || '').toLowerCase()
  return !!key && runtimeContracts.has(key)
}

export function listRuntimeComponentContracts(): ComponentContractEntry[] {
  return Array.from(runtimeContracts.values())
}

/** 注销运行时契约（同时移除该契约写入的运行时补全目录）。 */
export function unregisterComponentContract(type: string): void {
  const key = String(type || '').toLowerCase()
  if (!key || !runtimeContracts.delete(key)) return
  unregisterSchemaTypeCatalog(key)
  unregisterSchemaTypeDoc(key)
}
