/**
 * JSON 树的不可变路径操作，供 Json 渲染器的编辑 / 路径复制 / 搜索 / 虚拟化共用。
 * 对齐 Amis 6.13.0 `Json.tsx` → react-json-view 的 `updateSrc` 语义：
 * onEdit 写回值、onDelete 删除键 / 数组项、onAdd 给对象加键 / 数组尾部加 null。
 */

export type JsonPath = Array<string | number>

function isContainer(value: unknown): value is Record<string, unknown> | unknown[] {
  return value != null && typeof value === 'object'
}

export function jsonGetAt(root: unknown, path: JsonPath): unknown {
  let cur: unknown = root
  for (const key of path) {
    if (!isContainer(cur)) return undefined
    cur = (cur as Record<string | number, unknown>)[key]
  }
  return cur
}

export function jsonSetAt(root: unknown, path: JsonPath, value: unknown): unknown {
  if (!path.length) return value
  const [head, ...rest] = path
  if (Array.isArray(root)) {
    const next = root.slice()
    const index = typeof head === 'number' ? head : Number(head)
    next[index] = jsonSetAt(next[index], rest, value)
    return next
  }
  const base = isContainer(root) ? { ...(root as Record<string, unknown>) } : {}
  base[String(head)] = jsonSetAt((root as Record<string, unknown> | undefined)?.[String(head)], rest, value)
  return base
}

export function jsonRemoveAt(root: unknown, path: JsonPath): unknown {
  if (!path.length) return undefined
  const [head, ...rest] = path
  if (rest.length) {
    if (!isContainer(root)) return root
    if (Array.isArray(root)) {
      const next = root.slice()
      const index = typeof head === 'number' ? head : Number(head)
      next[index] = jsonRemoveAt(next[index], rest)
      return next
    }
    const next = { ...(root as Record<string, unknown>) }
    next[String(head)] = jsonRemoveAt(next[String(head)], rest)
    return next
  }
  if (Array.isArray(root)) {
    const next = root.slice()
    const index = typeof head === 'number' ? head : Number(head)
    next.splice(index, 1)
    return next
  }
  if (isContainer(root)) {
    const next = { ...(root as Record<string, unknown>) }
    delete next[String(head)]
    return next
  }
  return root
}

/** Amis onAdd：对象 → `{...src, [key]: defaultValue(null)}`；数组 → `[...src, null]`。 */
export function jsonAddChild(root: unknown, path: JsonPath, key: string | number | null): unknown {
  const target = path.length ? jsonGetAt(root, path) : root
  let nextTarget: unknown
  if (Array.isArray(target)) {
    nextTarget = [...target, null]
  } else if (isContainer(target)) {
    nextTarget = { ...(target as Record<string, unknown>), [String(key ?? 'newKey')]: null }
  } else {
    nextTarget = { [String(key ?? 'newKey')]: null }
  }
  return path.length ? jsonSetAt(root, path, nextTarget) : nextTarget
}

/** `$.a.b[0]` 形式的路径，供路径复制与搜索命中定位。 */
export function jsonPathString(path: JsonPath): string {
  let out = '$'
  for (const key of path) {
    if (typeof key === 'number' || /^\d+$/.test(String(key))) out += `[${key}]`
    else if (/^[A-Za-z_$][\w$]*$/.test(String(key))) out += `.${key}`
    else out += `[${JSON.stringify(String(key))}]`
  }
  return out
}

function searchableText(value: unknown): string {
  if (value == null) return String(value)
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

/**
 * 搜索 key 与标量值（大小写不敏感子串），返回命中路径与它们的所有祖先路径。
 * 大对象虚拟化 / 自动展开只用路径集合，不依赖渲染。
 */
export function jsonSearchPaths(
  root: unknown,
  query: string,
): { matches: JsonPath[]; ancestors: Set<string> } {
  const needle = query.trim().toLowerCase()
  const matches: JsonPath[] = []
  const ancestors = new Set<string>()
  if (!needle) return { matches, ancestors }
  const walk = (value: unknown, path: JsonPath) => {
    if (isContainer(value)) {
      const entries = Array.isArray(value)
        ? value.map((item, index) => [index, item] as [string | number, unknown])
        : Object.entries(value as Record<string, unknown>)
      for (const [key, child] of entries) {
        const childPath = [...path, key]
        if (String(key).toLowerCase().includes(needle)) {
          matches.push(childPath)
          for (let i = 0; i <= path.length; i++) ancestors.add(jsonPathString(path.slice(0, i)))
          for (let i = 0; i <= childPath.length; i++) ancestors.add(jsonPathString(childPath.slice(0, i)))
        } else if (searchableText(child).toLowerCase().includes(needle)) {
          matches.push(childPath)
          for (let i = 0; i <= childPath.length; i++) ancestors.add(jsonPathString(childPath.slice(0, i)))
        }
        if (isContainer(child)) walk(child, childPath)
      }
      return
    }
    if (searchableText(value).toLowerCase().includes(needle)) matches.push(path)
  }
  walk(root, [])
  return { matches, ancestors }
}

/** 虚拟化：只把下标的窗口给渲染器；扁平容器（所有 child 非容器）才用。 */
export function jsonVirtualWindow(
  total: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight = 24,
  overscan = 6,
): { start: number; end: number; topPad: number; bottomPad: number } {
  const safeTotal = Math.max(0, total)
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
  const visible = Math.ceil(viewportHeight / rowHeight)
  const end = Math.min(safeTotal, start + visible + overscan * 2)
  return {
    start,
    end,
    topPad: start * rowHeight,
    bottomPad: Math.max(0, safeTotal - end) * rowHeight,
  }
}
