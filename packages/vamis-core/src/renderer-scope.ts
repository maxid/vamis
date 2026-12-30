import { inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import type { LocalRendererEntry, RendererConfig, SchemaObject } from './types'

export type RendererScopeLookup = (type?: string, schema?: SchemaObject) => RendererConfig | null | undefined

export const RendererScopeKey: InjectionKey<RendererScopeLookup> = Symbol('vamis-renderer-scope')

export function normalizeLocalRenderer(type: string, entry?: LocalRendererEntry | null): RendererConfig | undefined {
  if (!entry) return undefined
  if (typeof entry === 'object' && 'component' in entry && entry.component) {
    const config = entry as RendererConfig
    return { ...config, type: (config.type || type || '').toLowerCase() }
  }
  return { type: String(type || '').toLowerCase(), component: entry as RendererConfig['component'] }
}

export function lookupLocalRendererMap(
  map: Record<string, LocalRendererEntry> | undefined,
  type?: string,
): RendererConfig | undefined {
  if (!map || !type || typeof type !== 'string') return undefined
  const target = type.toLowerCase()
  for (const key of Object.keys(map)) {
    if (key.toLowerCase() !== target) continue
    const normalized = normalizeLocalRenderer(key, map[key])
    if (normalized) return normalized
  }
  for (const key of Object.keys(map)) {
    const entry = map[key]
    if (!entry || typeof entry !== 'object' || !('component' in entry)) continue
    const aliases = (entry as RendererConfig).alias
    if (Array.isArray(aliases) && aliases.some((a) => String(a).toLowerCase() === target)) {
      return normalizeLocalRenderer(key, entry)
    }
  }
  return undefined
}

/**
 * 在当前 setup 作用域提供一层局部渲染器覆盖：就近作用域优先，未命中向外回退到父级 provideRendererScope。
 * 不写全局 registerRenderer 注册表，卸载后随组件树销毁。
 */
export function provideRendererScope(
  overrides: MaybeRefOrGetter<Record<string, LocalRendererEntry> | undefined>,
): RendererScopeLookup {
  const parent = inject(RendererScopeKey, undefined)
  const lookup: RendererScopeLookup = (type, schema) => {
    const local = lookupLocalRendererMap(toValue(overrides), type)
    if (local) return local
    return parent?.(type, schema)
  }
  provide(RendererScopeKey, lookup)
  return lookup
}
