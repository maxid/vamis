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
