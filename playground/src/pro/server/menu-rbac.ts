/**
 * 【后端模拟】Pro 示例站统一菜单 RBAC 模型（纯 TS，零 Vue / 前端组件依赖）。
 *
 * 与旧演示假树彻底分离：
 * - 菜单权限分配树直接从左侧导航同一份 `pages` 源投影（同层级、同中文标题、value 直接取该节点对应菜单权限码）；
 * - 角色-菜单授权持久在 mock 后端 `roleGrantedCodes`（权限码集合，保存时补全祖先目录闭包）；
 * - 左侧导航由 `pro-admin` 内聚 `ProAccess`（`subjectApi` 拉当前角色 codes + 节点 `access: { codes }`）判权，
 *   未授权菜单 `visible:false` 且非分组直达替换为 403 禁止访问页；保存后前端经壳动作 `proReloadMenus` 原地刷新左侧菜单。
 */

export type MenuRbacRole = 'admin' | 'manager' | 'viewer'

export const MENU_RBAC_ROLES: readonly MenuRbacRole[] = ['admin', 'manager', 'viewer']

export function normalizeMenuRbacRole(raw: unknown): MenuRbacRole {
  if (raw === 'viewer' || raw === 'manager') return raw
  return 'admin'
}

export function roleLabelOf(role: MenuRbacRole): string {
  return role === 'admin' ? '系统管理员' : role === 'manager' ? '部门主管' : '访客角色'
}

interface Rec {
  [key: string]: unknown
}

function isRec(v: unknown): v is Rec {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

function cloneJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => cloneJson(v)) as unknown as T
  if (isRec(value)) {
    const out: Rec = {}
    for (const [k, v] of Object.entries(value)) out[k] = cloneJson(v)
    return out as T
  }
  return value
}

function isBareOrLogin(item: Rec): boolean {
  if (item.bare === true) return true
  const s = isRec(item.schema) ? item.schema : undefined
  if (s && s.type === 'pro-login') return true
  const url = typeof item.url === 'string' ? item.url : ''
  return ['/login', '/register', '/register-result'].some((p) => url === p || url.startsWith(`${p}/`))
}

function shortHash(text: string): string {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

function chineseLabel(label: unknown, dict: Record<string, string>): string {
  const raw = typeof label === 'string' ? label : ''
  return Object.prototype.hasOwnProperty.call(dict, raw) ? (dict[raw] || raw) : raw
}

function groupSlug(label: string, pathKey: string): string {
  if (label.startsWith('ProDemo.nav.')) {
    const tail = label.slice('ProDemo.nav.'.length)
    if (/^[A-Za-z0-9_-]+$/.test(tail)) return tail
  }
  return `h${shortHash(label || pathKey)}`
}

function computeNodeCode(item: Rec, url: string, isDir: boolean, pathKey: string): string {
  const label = String(item.label || '')
  if (isDir) return `menu:group:${groupSlug(label, pathKey)}`
  if (url && !url.includes(':')) return `menu:${url}`
  return `menu:node:${shortHash(pathKey)}`
}

export interface MenuCatalogNode {
  code: string
  label: string
  value: string
  icon: string
  children: MenuCatalogNode[]
}

interface CatalogBuild {
  tree: MenuCatalogNode[]
  parentDirCode: Record<string, string | null>
  allCodes: string[]
  systemGroupCodes: Set<string>
}

function buildMenuCatalog(pages: unknown, dict: Record<string, string> = {}): CatalogBuild {
  const parentDirCode: Record<string, string | null> = {}
  const allCodes: string[] = []
  const systemGroupCodes = new Set<string>()

  function visit(items: unknown[], parentDir: string | null, insideSystemGroup: boolean, pathPrefix: string): MenuCatalogNode[] {
    const out: MenuCatalogNode[] = []
    items.forEach((raw, idx) => {
      if (!isRec(raw) || isBareOrLogin(raw)) return
      const url = typeof raw.url === 'string' ? raw.url : ''
      if (url.includes(':')) {
        if (Array.isArray(raw.children)) out.push(...visit(raw.children, parentDir, insideSystemGroup, `${pathPrefix}${idx}-`))
        return
      }
      const hasChildren = Array.isArray(raw.children) && raw.children.length > 0
      const isDir = hasChildren && !url
      const code = computeNodeCode(raw, url, isDir, `${pathPrefix}${idx}`)
      const label = chineseLabel(raw.label, dict)
      const visible = raw.visible !== false
      const isSystem = insideSystemGroup || code === 'menu:group:systemScenes'
      const rawIcon = typeof raw.icon === 'string' && raw.icon
        ? raw.icon
        : (isRec(raw.extend) && typeof raw.extend.icon === 'string' ? raw.extend.icon : '')
      const icon = rawIcon || (isDir ? 'fa fa-folder' : 'fa fa-file')

      if (visible) {
        parentDirCode[code] = parentDir
        if (!allCodes.includes(code)) allCodes.push(code)
        const kids = Array.isArray(raw.children) ? visit(raw.children, isDir ? code : parentDir, isSystem, `${pathPrefix}${idx}-`) : []
        out.push({ code, label, value: code, icon, children: kids })
        if (isSystem) systemGroupCodes.add(code)
      } else if (Array.isArray(raw.children)) {
        out.push(...visit(raw.children, parentDir, isSystem, `${pathPrefix}${idx}-`))
      }
    })
    return out
  }

  const tree = visit(Array.isArray(pages) ? pages : [], null, false, '')
  return { tree, parentDirCode, allCodes, systemGroupCodes }
}

let roleGrantedCodes: Record<string, string[]> | null = null
let roleMenuVersion = 1

export function resetMenuRbac(): void {
  roleGrantedCodes = null
  roleMenuVersion = 1
}

function ensureRoleState(catalog: CatalogBuild): Record<string, string[]> {
  if (!roleGrantedCodes) {
    const viewerSet = catalog.allCodes.filter((c) => c !== 'menu:/reports')
    const managerSet = catalog.allCodes.filter((c) => !catalog.systemGroupCodes.has(c) && c !== 'menu:/settings')
    roleGrantedCodes = {
      admin: [...catalog.allCodes],
      manager: [...managerSet],
      viewer: [...viewerSet],
    }
  }
  return roleGrantedCodes
}

export function menuCatalogTree(pages: unknown, dict: Record<string, string> = {}): MenuCatalogNode[] {
  return cloneJson(buildMenuCatalog(pages, dict).tree)
}

/** 为左侧导航 pages 注入 `ProAccess` 路由判权规则 `access: { codes: [code] }`（登录/裸页豁免；隐藏页/参数路由继承最近可见父菜单码）。 */
export function annotatePagesWithMenuAccess(pages: unknown): unknown {
  if (!Array.isArray(pages)) return pages

  function walk(list: unknown[], parentVisibleCode: string | null, pathPrefix: string): unknown[] {
    return list.map((raw, idx) => {
      if (!isRec(raw)) return raw
      const item = { ...raw }
      if (isBareOrLogin(item)) {
        if (Array.isArray(item.children)) item.children = walk(item.children, parentVisibleCode, `${pathPrefix}${idx}-`)
        return item
      }
      const url = typeof item.url === 'string' ? item.url : ''
      const hasChildren = Array.isArray(item.children) && (item.children as unknown[]).length > 0
      const isDir = hasChildren && !url
      const visible = item.visible !== false
      const isParam = url.includes(':')

      let ownCode = parentVisibleCode
      if (!isParam && visible) {
        ownCode = computeNodeCode(item, url, isDir, `${pathPrefix}${idx}`)
      }
      if (ownCode) item.access = { codes: [ownCode] }
      if (Array.isArray(item.children)) item.children = walk(item.children, ownCode, `${pathPrefix}${idx}-`)
      return item
    })
  }

  return walk(pages, null, '')
}

function expandWithParentDirs(codes: Iterable<string>, parentDirCode: Record<string, string | null>): Set<string> {
  const set = new Set<string>()
  for (const c of codes) {
    if (!(c in parentDirCode)) continue
    let cur: string | null | undefined = c
    const guard = new Set<string>()
    while (cur && !(cur in guard)) {
      guard.add(cur)
      set.add(cur)
      cur = parentDirCode[cur] || null
    }
  }
  return set
}

/** 最小全选集：仅当节点自身及全部直接子节点均被选中时才返回该节点（半选父节点不返回，避免回填时误全选子项）。 */
function minimalFullCheckedSet(granted: Set<string>, nodes: MenuCatalogNode[]): string[] {
  const out: string[] = []
  function visit(n: MenuCatalogNode): boolean {
    const kidsOk = n.children.every((k) => visit(k))
    const selfGranted = granted.has(n.code)
    const checked = n.children.length ? selfGranted && kidsOk : selfGranted
    if (checked) out.push(n.code)
    return checked
  }
  nodes.forEach((n) => visit(n))
  return out
}

function labelsForCodes(codes: Set<string>, nodes: MenuCatalogNode[], into: string[] = []): string[] {
  for (const n of nodes) {
    if (codes.has(n.code)) into.push(n.label)
    if (n.children.length) labelsForCodes(codes, n.children, into)
  }
  return into
}

function snapshotForRole(catalog: CatalogBuild, role: MenuRbacRole, sessionRole: MenuRbacRole): Record<string, unknown> {
  const store = ensureRoleState(catalog)
  const granted = expandWithParentDirs(store[role] || [], catalog.parentDirCode)
  store[role] = [...granted]
  const menuIds = minimalFullCheckedSet(granted, catalog.tree)
  const labels = labelsForCodes(granted, catalog.tree)
  return {
    role,
    roleLabel: roleLabelOf(role),
    currentSessionRole: sessionRole,
    currentSessionRoleLabel: roleLabelOf(sessionRole),
    menuIds,
    grantedCodes: [...granted].sort(),
    menuLabels: labels,
    menuSummary: labels.join('、') || '暂无已授权菜单',
    roleMenuVersion,
  }
}

export interface MenuRbacReply {
  status: number
  msg: string
  data?: unknown
}

export function handleMenuRbacEndpoint(
  pages: unknown,
  input: { method: string; rest: string; query: Record<string, string>; body: Record<string, unknown>; sessionRole: MenuRbacRole },
  labelDict: Record<string, string> = {},
): MenuRbacReply | null {
  const catalog = buildMenuCatalog(pages, labelDict)
  ensureRoleState(catalog)
  const isWrite = input.method !== 'GET' && input.method !== 'HEAD'

  if (input.rest === '/menu-tree' && !isWrite) {
    return { status: 0, msg: 'ok', data: menuCatalogTree(pages, labelDict) }
  }

  if (input.rest === '/role-menus' && !isWrite) {
    const target = normalizeMenuRbacRole(input.query.targetRole || input.query.roleCode || input.sessionRole)
    return { status: 0, msg: 'ok', data: snapshotForRole(catalog, target, input.sessionRole) }
  }

  const match = /^\/roles\/([^/]+)\/menus$/.exec(input.rest)
  if (match && isWrite) {
    const target = normalizeMenuRbacRole(decodeURIComponent(match[1]!))
    if (!Array.isArray(input.body.menuIds)) {
      return { status: 4006, msg: 'menuIds 必须为字符串数组' }
    }
    const store = ensureRoleState(catalog)
    const submitted = (input.body.menuIds as unknown[]).map((v) => String(v))
    const granted = expandWithParentDirs(submitted, catalog.parentDirCode)
    store[target] = [...granted]
    roleMenuVersion += 1
    return {
      status: 0,
      msg: '角色菜单权限已保存',
      data: { ...snapshotForRole(catalog, target, input.sessionRole), saved: true },
    }
  }

  if (input.rest === '/roles' && !isWrite) {
    const store = ensureRoleState(catalog)
    return {
      status: 0,
      msg: 'ok',
      data: {
        items: MENU_RBAC_ROLES.map((r) => ({
          value: r,
          code: r,
          label: roleLabelOf(r),
          current: r === input.sessionRole,
          menuIds: minimalFullCheckedSet(new Set(store[r] || []), catalog.tree),
        })),
        total: MENU_RBAC_ROLES.length,
      },
    }
  }

  return null
}

export function buildMenuAccessSubject(pages: unknown, role: MenuRbacRole, labelDict: Record<string, string> = {}): Record<string, unknown> {
  const catalog = buildMenuCatalog(pages, labelDict)
  const store = ensureRoleState(catalog)
  const granted = expandWithParentDirs(store[role] || [], catalog.parentDirCode)
  return {
    roles: [role],
    roleLabel: roleLabelOf(role),
    codes: [...granted].sort(),
    permissionRevision: roleMenuVersion,
  }
}

export function isMenuCodeGranted(pages: unknown, role: MenuRbacRole, code: string): boolean {
  const catalog = buildMenuCatalog(pages)
  const store = ensureRoleState(catalog)
  const granted = expandWithParentDirs(store[role] || [], catalog.parentDirCode)
  return granted.has(code)
}
