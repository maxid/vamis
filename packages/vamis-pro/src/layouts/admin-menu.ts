import { ProCompileError } from '../error'
import type { AdminRoute } from './admin'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function cloneDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneDeep(item)) as T
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value)) out[key] = cloneDeep(val)
    return out as T
  }
  return value
}

/**
 * 纯函数菜单树投影（不修改输入，输出与输入零共享引用）：
 * - `flatMenu: true`：移除该分组节点，把递归投影后的直接子级按序提升到父级位置（子项自身子级保留）；
 * - `hideChildrenInMenu: true`：节点保留，投影副本的直接子项标 `visible: false`（路由 `appRoutes` 默认含隐藏项，URL 仍可访问）；
 * - `hideInBreadcrumb` 原样保留到投影节点，供底座面包屑过滤。
 */
export function projectAdminMenuTree<T extends Record<string, unknown>>(
  pages: readonly T[],
  options: { includeRouteOnly?: boolean } = {},
): T[] {
  if (!Array.isArray(pages)) return []
  const out: T[] = []
  for (const raw of pages) {
    if (!isPlainObject(raw)) continue
    const cloned = cloneDeep(raw) as Record<string, unknown>
    if (Array.isArray(raw.children)) {
      cloned.children = projectAdminMenuTree(raw.children as Array<Record<string, unknown>>, options)
    }
    if (raw.flatMenu === true && Array.isArray(raw.children)) {
      out.push(...(cloned.children as T[]))
      continue
    }
    if (raw.hideChildrenInMenu === true && Array.isArray(cloned.children)) {
      cloned.children = (cloned.children as Array<Record<string, unknown>>).map((child) => ({
        ...child,
        visible: false,
      }))
    }
    out.push(cloned as T)
  }
  return out
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(',')}]`
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

type RouteLike = Record<string, unknown>

function joinItemUrl(parent: string, url: string): string {
  if (!url) return parent
  if (url.startsWith('/')) return url
  if (!parent) return `/${url}`.replace(/^\/+/, '/')
  return `${parent.replace(/\/$/, '')}/${url}`
}

function itemFullUrl(item: RouteLike, parentUrl = ''): string | undefined {
  if (typeof item.url === 'string' && item.url.trim()) return joinItemUrl(parentUrl, item.url.trim())
  return undefined
}

function itemGroupIdentity(item: RouteLike): string | undefined {
  for (const field of ['name', 'id', 'path'] as const) {
    const v = item[field]
    if (typeof v === 'string' && v.trim()) return `group-id:${v.trim()}`
  }
  return undefined
}

function collectUrlMap(items: readonly RouteLike[], into: Map<string, RouteLike[]>, baseUrl = ''): void {
  for (const item of items) {
    if (!isPlainObject(item)) continue
    const parentUrl = typeof item.url === 'string' && item.url.startsWith('/') ? item.url : baseUrl
    if (typeof item.url === 'string' && item.url.trim()) {
      const url = item.url.startsWith('/')
        ? item.url
        : `${baseUrl.replace(/\/+$/, '')}/${item.url}`.replace(/\/{2,}/g, '/')
      const list = into.get(url) || []
      list.push(item)
      into.set(url, list)
    }
    if (Array.isArray(item.children)) {
      collectUrlMap(item.children as RouteLike[], into, parentUrl)
    }
  }
}

function assertNoRouteConflicts(localPages: readonly RouteLike[], backendPages: readonly RouteLike[]): void {
  const map = new Map<string, Array<{ item: RouteLike; source: string; index: number }>>()
  const collect = (items: readonly RouteLike[], source: 'local' | 'backend', parentUrl = '') => {
    items.forEach((item, index) => {
      if (!isPlainObject(item)) return
      const fullUrl = itemFullUrl(item, parentUrl)
      if (Array.isArray(item.children)) {
        const childBase = typeof item.url === 'string' && item.url.startsWith('/') ? item.url : (fullUrl || parentUrl)
        collect(item.children as RouteLike[], source, childBase)
      }
      const key = fullUrl ? `url:${fullUrl}` : undefined
      if (!key) return
      const list = map.get(key) || []
      list.push({ item, source, index })
      map.set(key, list)
    })
  }
  collect(localPages, 'local')
  collect(backendPages, 'backend')

  for (const [key, entries] of map) {
    const firstAccess = entries.find((e) => e.item.access !== undefined)?.item.access
    const firstOnDeny = entries.find((e) => e.item.onDeny !== undefined)?.item.onDeny
    for (const entry of entries) {
      if (entry.item.access !== undefined && stableStringify(entry.item.access) !== stableStringify(firstAccess)) {
        throw new ProCompileError('INVALID_ACCESS_RULE', `${entry.source}.pages.${key}.access`, 'duplicate url with conflicting access rule')
      }
      if (entry.item.onDeny !== undefined && firstOnDeny !== undefined && entry.item.onDeny !== firstOnDeny) {
        throw new ProCompileError('INVALID_ACCESS_RULE', `${entry.source}.pages.${key}.onDeny`, 'duplicate url with conflicting onDeny')
      }
    }
  }
}

/**
 * mixed 模式下按解析后完整 URL 合并前端 pages 与后端下发 pages：
 * 同 URL 配置冲突抛 INVALID_ACCESS_RULE；非 URL 分组优先按 name/id/path 再按同级位置配对（不依赖易变 label 文案）；
 * 本地 `access`/`onDeny` 规则始终保留到合并节点；残余重复 URL 合并规则而非丢弃。
 */
export function mergeMixedAdminPages(
  localPages: readonly AdminRoute[] | readonly RouteLike[],
  backendPages: readonly AdminRoute[] | readonly RouteLike[],
): RouteLike[] {
  if (!Array.isArray(localPages) || !Array.isArray(backendPages)) {
    throw new ProCompileError('INVALID_ACCESS_RULE', 'pages', 'mixed mode requires page arrays')
  }
  assertNoRouteConflicts(localPages as readonly RouteLike[], backendPages as readonly RouteLike[])

  const mergeLevel = (locals: readonly RouteLike[], backends: readonly RouteLike[], parentUrl = ''): RouteLike[] => {
    const localUsed = new Set<number>()
    const localGroupOrdinals = new Map<number, number>()
    let localGroupCount = 0
    locals.forEach((item, i) => {
      if (!isPlainObject(item) || itemFullUrl(item, parentUrl)) return
      localGroupOrdinals.set(i, localGroupCount++)
    })

    const findLocalMatch = (backend: RouteLike, backendIndex: number, backendGroupOrdinal: number): number => {
      const bUrl = itemFullUrl(backend, parentUrl)
      if (bUrl) {
        for (let i = 0; i < locals.length; i++) {
          if (localUsed.has(i) || !isPlainObject(locals[i])) continue
          if (itemFullUrl(locals[i], parentUrl) === bUrl) return i
        }
        return -1
      }
      const bIdentity = itemGroupIdentity(backend)
      if (bIdentity) {
        for (let i = 0; i < locals.length; i++) {
          if (localUsed.has(i) || !isPlainObject(locals[i]) || itemFullUrl(locals[i], parentUrl)) continue
          if (itemGroupIdentity(locals[i]) === bIdentity) return i
        }
      }
      for (const [i, ordinal] of localGroupOrdinals) {
        if (!localUsed.has(i) && ordinal === backendGroupOrdinal) return i
      }
      return -1
    }

    const out: RouteLike[] = []
    let backendGroupCount = 0
    backends.forEach((backend) => {
      if (!isPlainObject(backend)) return
      const isGroup = !itemFullUrl(backend, parentUrl)
      const backendGroupOrdinal = isGroup ? backendGroupCount++ : -1
      const li = findLocalMatch(backend, -1, backendGroupOrdinal)
      const local = li >= 0 ? locals[li] : undefined
      if (li >= 0) localUsed.add(li)

      const merged: RouteLike = {
        ...(local ? cloneDeep(local) : {}),
        ...cloneDeep(backend),
      }
      if (local && local.access !== undefined) merged.access = cloneDeep(local.access)
      if (local && local.onDeny !== undefined) merged.onDeny = local.onDeny
      const childBase = itemFullUrl(merged, parentUrl) || parentUrl
      if (Array.isArray(backend.children) || Array.isArray(local?.children)) {
        merged.children = mergeLevel(
          ((local?.children as RouteLike[] | undefined) || []).filter(isPlainObject),
          ((backend.children as RouteLike[] | undefined) || []).filter(isPlainObject),
          childBase,
        )
      }
      out.push(merged)
    })

    locals.forEach((local, i) => {
      if (!isPlainObject(local) || localUsed.has(i)) return
      localUsed.add(i)
      out.push(cloneDeep(local))
    })
    return out
  }

  const merged = mergeLevel(localPages as readonly RouteLike[], backendPages as readonly RouteLike[])

  const dedupeLevel = (items: RouteLike[], parentUrl = '', seen = new Map<string, RouteLike>()): RouteLike[] => {
    const out: RouteLike[] = []
    for (const item of items) {
      const fullUrl = itemFullUrl(item, parentUrl)
      const childBase = typeof item.url === 'string' && item.url.startsWith('/') ? item.url : (fullUrl || parentUrl)
      if (Array.isArray(item.children)) {
        item.children = dedupeLevel(item.children as RouteLike[], childBase, seen)
        if ((item.children as RouteLike[]).length === 0 && !fullUrl) continue
      }
      if (fullUrl) {
        const prev = seen.get(fullUrl)
        if (prev) {
          if (item.access !== undefined && prev.access === undefined) prev.access = cloneDeep(item.access)
          if (item.onDeny !== undefined && prev.onDeny === undefined) prev.onDeny = item.onDeny
          continue
        }
        seen.set(fullUrl, item)
      }
      out.push(item)
    }
    return out
  }
  return dedupeLevel(merged)
}

/** 收集页面树所有叶子路由 url（去重、保留声明顺序；子级相对路径按父路径拼接）。 */
export function collectAdminPageUrls(pages: unknown): string[] {
  if (!Array.isArray(pages)) return []
  const map = new Map<string, RouteLike[]>()
  collectUrlMap(pages as RouteLike[], map)
  return [...map.keys()]
}
