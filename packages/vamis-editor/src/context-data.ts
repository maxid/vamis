import type { TranslateFn } from '@maxid-open/vamis-core'

interface VueComponentLike {
  props?: Record<string, unknown> | null
  parent?: VueComponentLike | null
  subTree?: VueVnodeLike | null
}

interface VueVnodeLike {
  component?: VueComponentLike | null
  children?: unknown
}

function isDataObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function findChildRendererData(vnode: VueVnodeLike | null | undefined, depth = 0): Record<string, unknown> | undefined {
  if (!vnode || depth > 6) return undefined
  if (vnode.component) {
    const props = vnode.component.props
    return props && isDataObject(props.data) ? props.data : undefined
  }
  if (Array.isArray(vnode.children)) {
    for (const child of vnode.children) {
      if (!child || typeof child !== 'object') continue
      const found = findChildRendererData(child as VueVnodeLike, depth + 1)
      if (found) return found
    }
  }
  return undefined
}

export function findContextDataFromElement(el: unknown): Record<string, unknown> | undefined {
  const startVm = (el as { __vueParentComponent?: VueComponentLike | null } | null | undefined)?.__vueParentComponent
  let fallback: Record<string, unknown> | undefined

  for (let vm = startVm; vm; vm = vm.parent || undefined) {
    const data = vm.props?.data
    if (isDataObject(data)) {
      if (vm.props?.schema) return data
      if (!fallback) fallback = data
    }
  }

  const ownChildData = findChildRendererData(startVm?.subTree)
  return ownChildData || fallback
}

export interface ContextDataLayer {
  label: string
  data: Record<string, unknown>
}

interface ScopeLike {
  parent?: ScopeLike | null
  data: Record<string, unknown>
  resolved: (...args: never[]) => unknown
}

const INTERNAL_CONTEXT_KEYS = new Set([
  '__super',
  '__prev',
  '__changeReason',
  '__scoped',
  '__env',
])
const MAX_SANITIZE_DEPTH = 16

function isScopeLike(value: unknown): value is ScopeLike {
  return (
    isDataObject(value) &&
    isDataObject(value.data) &&
    typeof value.resolved === 'function'
  )
}

function isInternalContextKey(key: string): boolean {
  return key.startsWith('$$') || INTERNAL_CONTEXT_KEYS.has(key) || key === 'constructor' || key === 'prototype'
}

export function contextLayerLabel(index: number): string {
  if (index <= 0) return '当前'
  if (index === 1) return '上层'
  return `上${index}层`
}

export function contextLayerDisplayLabel(index: number, translate?: TranslateFn): string {
  if (!translate) return contextLayerLabel(index)
  if (index <= 0) return translate('Editor.contextData.layerCurrent')
  if (index === 1) return translate('Editor.contextData.layerParent')
  return translate('Editor.contextData.layerAncestor', { count: index })
}

function sanitizeContextValue(value: unknown, ancestors: WeakSet<object>, depth: number): unknown {
  if (value == null || typeof value !== 'object') {
    if (typeof value === 'function' || typeof value === 'symbol') return undefined
    if (typeof value === 'bigint') return String(value)
    return value
  }
  if (ancestors.has(value)) return '[Circular]'
  if (depth >= MAX_SANITIZE_DEPTH) return '[Object]'
  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      return value.map((item) => {
        const next = sanitizeContextValue(item, ancestors, depth + 1)
        return next === undefined ? null : next
      })
    }
    if (value instanceof Date) return value.toISOString()
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value)) {
      if (isInternalContextKey(key)) continue
      const raw = (value as Record<string, unknown>)[key]
      if (typeof raw === 'function' || typeof raw === 'symbol') continue
      const clean = sanitizeContextValue(raw, ancestors, depth + 1)
      if (clean !== undefined) out[key] = clean
    }
    return out
  } finally {
    ancestors.delete(value)
  }
}

export function sanitizeContextLayer(
  obj: unknown,
  parentLayer?: Record<string, unknown>,
): Record<string, unknown> {
  if (!isDataObject(obj)) return {}
  const out: Record<string, unknown> = {}
  const ancestors = new WeakSet<object>()
  ancestors.add(obj)
  for (const key of Object.keys(obj)) {
    if (isInternalContextKey(key)) continue
    const val = obj[key]
    if (typeof val === 'function' || typeof val === 'symbol') continue
    if (parentLayer && Object.prototype.hasOwnProperty.call(parentLayer, key) && Object.is(val, parentLayer[key])) {
      continue
    }
    const clean = sanitizeContextValue(val, ancestors, 1)
    if (clean !== undefined) out[key] = clean
  }
  return out
}

function nextRawLayer(current: Record<string, unknown>): Record<string, unknown> | undefined {
  const superData = current.__super
  if (isDataObject(superData) && superData !== current) return superData
  const proto = Object.getPrototypeOf(current)
  if (proto && proto !== Object.prototype && isDataObject(proto)) return proto
  return undefined
}

export function buildContextDataChain(data: unknown): ContextDataLayer[] {
  const layers: ContextDataLayer[] = []
  if (isScopeLike(data)) {
    const seenScopes = new WeakSet<object>()
    let scope: ScopeLike | null | undefined = data
    while (scope && !seenScopes.has(scope)) {
      seenScopes.add(scope)
      const clean = sanitizeContextLayer(scope.data)
      if (layers.length === 0 || Object.keys(clean).length > 0) {
        layers.push({ label: contextLayerLabel(layers.length), data: clean })
      }
      scope = scope.parent
    }
    if (layers.length) return layers
  }
  if (isDataObject(data)) {
    const seen = new WeakSet<object>()
    let current: Record<string, unknown> | undefined = data
    while (current && !seen.has(current)) {
      seen.add(current)
      const parentRaw = nextRawLayer(current)
      const clean = sanitizeContextLayer(current, parentRaw)
      if (layers.length === 0 || Object.keys(clean).length > 0) {
        layers.push({ label: contextLayerLabel(layers.length), data: clean })
      }
      current = parentRaw
    }
    if (layers.length) return layers
  }
  return [{ label: '当前', data: {} }]
}

function findProvidedScope(vm: VueComponentLike | null | undefined): ScopeLike | undefined {
  let provides = (vm as { provides?: Record<symbol, unknown> } | null | undefined)?.provides
  while (provides && provides !== (Object.prototype as unknown)) {
    for (const sym of Object.getOwnPropertySymbols(provides)) {
      if (sym.description !== 'vamis-scope') continue
      const raw = provides[sym] as { value?: unknown; __v_isRef?: boolean } | undefined
      const value = raw && raw.__v_isRef ? raw.value : raw
      if (isScopeLike(value)) return value
    }
    provides = Object.getPrototypeOf(provides)
  }
  return undefined
}

export function findContextDataChainFromElement(el: unknown): ContextDataLayer[] {
  const startVm = (el as { __vueParentComponent?: VueComponentLike | null } | null | undefined)?.__vueParentComponent
  for (let vm = startVm; vm; vm = vm.parent || undefined) {
    const scope = findProvidedScope(vm)
    if (scope) {
      const propsData = isDataObject(vm.props?.data) ? vm.props.data : undefined
      const chain = buildContextDataChain(scope)
      if (chain.length && Object.keys(chain[0].data).length === 0 && propsData) {
        chain[0] = { label: chain[0].label, data: sanitizeContextLayer(propsData, scope.parent?.data) }
      }
      return chain
    }
  }
  return buildContextDataChain(findContextDataFromElement(el))
}

export function safeStringifyContextData(value: unknown): string {
  const seen = new WeakSet<object>()
  try {
    const result = JSON.stringify(
      value,
      (key, val: unknown) => {
        if (key.startsWith('$$') || typeof val === 'function') return undefined
        if (val && typeof val === 'object') {
          if (seen.has(val)) return '[Circular]'
          seen.add(val)
        }
        return val
      },
      2,
    )
    return result ?? String(value)
  } catch (err) {
    return String(err)
  }
}
