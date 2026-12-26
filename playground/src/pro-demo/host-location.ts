/** `/pro/demo` 宿主路由 ↔ 内部 `app` 位置映射（非 hash 模式，绝不写全局 `#/`）。 */

export const PRO_DEMO_BASE = '/pro/demo'
export const PRO_DEMO_HOME_INTERNAL = '/dashboard'

export interface InternalLocationSnapshot {
  pathname: string
  search: string
  hash: string
}

function normalizeSearch(search: string): string {
  const raw = String(search || '')
  if (!raw) return ''
  const trimmed = raw.replace(/^\?/, '')
  return trimmed ? `?${trimmed}` : ''
}

/**
 * 宿主 `/pro/demo[/...]` 路径映射为内部 App `pathname`：
 * - `/pro/demo`（或 `/pro/demo/`）→ `/dashboard`（默认首页内部路径）；
 * - `/pro/demo/<rest>` → `/<rest>`；
 * - `hash` 恒为空串，确保内部 `App` 以非 hash 模式把内部路径交给 `updateLocation`。
 */
export function internalLocationForDemoRoute(demoPath: string, search = ''): InternalLocationSnapshot {
  const rawPath = String(demoPath || PRO_DEMO_BASE).replace(/\/+$/, '') || '/'
  let internal = PRO_DEMO_HOME_INTERNAL
  if (rawPath === PRO_DEMO_BASE) {
    internal = PRO_DEMO_HOME_INTERNAL
  } else if (rawPath.startsWith(`${PRO_DEMO_BASE}/`)) {
    const rest = rawPath.slice(PRO_DEMO_BASE.length + 1).replace(/^\/+/, '')
    internal = rest ? `/${rest}` : PRO_DEMO_HOME_INTERNAL
  } else if (rawPath !== '/') {
    internal = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
  }
  return { pathname: internal, search: normalizeSearch(search), hash: '' }
}

/**
 * 内部 `App` `updateLocation(to)` 的 `to`（如 `/orders?status=pending`）映射回宿主 vue-router 目标路径。
 */
export function demoRouteTargetFromInternalTo(to: string): string {
  let raw = String(to || '/').trim()
  if (raw.startsWith('#')) raw = raw.slice(1) || '/'
  if (!raw.startsWith('/')) raw = `/${raw}`
  if (raw === PRO_DEMO_BASE || raw.startsWith(`${PRO_DEMO_BASE}/`)) return raw
  return `${PRO_DEMO_BASE}${raw}`
}
