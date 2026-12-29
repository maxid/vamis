/**
 * Pro 对标演示同构 Mock 网关（纯内存、同构 Node/浏览器、无网络与 DOM 依赖）。
 * 全部端点挂在 `/api/pro-mock/benchmark/` 下，由 `handler.ts` 分发并传入全局 `currentScenario`。
 * 所有非 GET 写操作受 `mockScenario`（query 或 body，单次请求覆盖后自动恢复）与全局场景约束。
 */

import { jsonRaw, type MockRaw } from '../../mock/raw-response'
import type { MockPayload } from '../../mock/handler'
import {
  BENCHMARK_ASSET_CATEGORIES,
  BENCHMARK_ASSET_PRIORITIES,
  BENCHMARK_DEPT_TREE,
  BENCHMARK_MENU_TREE,
  BENCHMARK_ROLE_SEEDS,
  BENCHMARK_THRESHOLD_DEFAULTS,
  collectDeptIdsWithDescendants,
  createAuditLogs,
  createBenchmarkArticles,
  createBenchmarkDictSeeds,
  createBenchmarkItemSeeds,
  createBenchmarkSchedules,
  createInitialRoleMenus,
  createOrderDetail,
  createPipelineSeed,
  flattenMenuTreeLabels,
  type ArticleSeed,
  type BenchmarkItem,
  type DictItemSeed,
  type PipelineCard,
  type ScheduleSeed,
} from './benchmark-data'

export type BenchmarkPayload = MockPayload | MockRaw

export interface BenchmarkHandleInput {
  method: string
  pathname: string
  query: Record<string, string>
  body: Record<string, unknown>
}

export interface BenchmarkHandleContext {
  globalScenario: string
}

export const BENCHMARK_SCENARIOS: readonly string[] = [
  'normal',
  'empty',
  'fail500',
  'businessError',
  'unmappedCode',
  'unauthorized401',
  'forbidden403',
  'writeFail500',
  'writeBusinessError',
  'writeConflict',
  'writeNetworkError',
]

export interface BenchmarkLogRecord {
  seq: number
  method: string
  path: string
  fullPath: string
  role: string
  query: Record<string, string>
  body: Record<string, unknown>
  bodyFields: string[]
}

const SECRET_KEY_RE = /password|token|secret|cookie|authorization/i

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeValue)
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_RE.test(k)) continue
      out[k] = sanitizeValue(v)
    }
    return out
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value == null) return value
  return String(value)
}

function sanitizeQuery(query: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(query)) {
    if (SECRET_KEY_RE.test(k)) continue
    out[k] = String(v)
  }
  return out
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function ok(data: unknown, msg = 'ok'): MockPayload {
  return { status: 0, msg, data }
}

function bizFail(status: number, msg: string, extra?: Record<string, unknown>): MockPayload {
  return { status, msg, ...(extra ? { data: extra } : {}) }
}

function http500(): MockRaw {
  return jsonRaw(500, { status: 500, msg: '服务端模拟异常（Mock HTTP 500）' })
}

function httpError(status: number, msg: string): MockRaw {
  return jsonRaw(status, { status, msg })
}

function roleOf(input: BenchmarkHandleInput): string {
  return String(input.query.role || input.body.actorRole || 'admin')
}

function scenarioOf(input: BenchmarkHandleInput, globalScenario: string): string {
  const override = String(input.query.mockScenario || (typeof input.body.mockScenario === 'string' ? input.body.mockScenario : '') || '')
  if (override && BENCHMARK_SCENARIOS.includes(override)) return override
  return BENCHMARK_SCENARIOS.includes(globalScenario) ? globalScenario : 'normal'
}

/** 场景硬失败（不含 empty 空态，由列表资源各自返回空结构）。返回 null 表示继续正常处理。 */
function scenarioGate(scenario: string, isWrite: boolean, role: string, allowViewerWrite: boolean): BenchmarkPayload | null {
  if (scenario === 'unauthorized401') {
    return httpError(401, '登录状态已失效，请重新登录')
  }
  if (scenario === 'forbidden403') {
    return httpError(403, '无权执行该请求（Mock 403 场景）')
  }
  if (isWrite && role === 'viewer' && !allowViewerWrite) {
    return httpError(403, '当前 viewer 角色无写操作权限')
  }
  if (scenario === 'writeNetworkError' && isWrite) {
    return httpError(502, '模拟网络网关异常（Mock writeNetworkError）')
  }
  if (scenario === 'fail500' || (scenario === 'writeFail500' && isWrite)) {
    return http500()
  }
  if (scenario === 'writeBusinessError' && isWrite) {
    return bizFail(7, '模拟写入被业务规则拒绝（writeBusinessError）')
  }
  if (scenario === 'businessError') {
    return bizFail(7, '模拟请求被业务规则拒绝（businessError）')
  }
  if (scenario === 'writeConflict' && isWrite) {
    return bizFail(409, '数据已被他人修改，请刷新后重试')
  }
  return null
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function str(value: unknown, fallback = ''): string {
  return value == null ? fallback : String(value)
}

function paginate<T>(rows: T[], query: Record<string, string>): { items: T[]; total: number; page: number; perPage: number } {
  const page = Math.max(1, Math.floor(num(query.page, 1)) || 1)
  const perPage = Math.min(200, Math.max(1, Math.floor(num(query.perPage, 10)) || 10))
  const total = rows.length
  const start = (page - 1) * perPage
  return { items: clone(rows.slice(start, start + perPage)), total, page, perPage }
}

function normalizeDateTime(value: string): string {
  const raw = value.trim().replace('T', ' ')
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw} 09:00:00`
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(raw)) return `${raw}:00`
  return raw
}

function plusOneHour(text: string): string {
  const d = new Date(text.replace(/-/g, '/'))
  if (Number.isNaN(d.getTime())) return text
  const next = new Date(d.getTime() + 3600_000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())} ${pad(next.getHours())}:${pad(next.getMinutes())}:00`
}

const registeredAccountsSeed = ['admin', 'viewer', 'vamis-demo'] as const
const registeredPhonesSeed = ['13800000000'] as const

let items: BenchmarkItem[] = []
let articles: ArticleSeed[] = []
let schedules: ScheduleSeed[] = []
let dictSeed = createBenchmarkDictSeeds()
let roleMenus: Record<string, string[]> = createInitialRoleMenus()
let roleMenuVersion = 1
let pipeline = createPipelineSeed()
let savedThresholds: typeof BENCHMARK_THRESHOLD_DEFAULTS = clone(BENCHMARK_THRESHOLD_DEFAULTS)
let thresholdVersion = 1
let itemSeq = 100
let scheduleSeq = 100
let dictItemSeq = 100
let taskSeq = 100
let logSeq = 0
let log: BenchmarkLogRecord[] = []
const registeredExtra = new Set<string>()

export function resetBenchmarkMock(): void {
  items = createBenchmarkItemSeeds()
  articles = createBenchmarkArticles()
  schedules = createBenchmarkSchedules()
  dictSeed = createBenchmarkDictSeeds()
  roleMenus = createInitialRoleMenus()
  roleMenuVersion = 1
  pipeline = createPipelineSeed()
  savedThresholds = clone(BENCHMARK_THRESHOLD_DEFAULTS)
  thresholdVersion = 1
  itemSeq = 100
  scheduleSeq = 100
  dictItemSeq = 100
  taskSeq = 100
  logSeq = 0
  log = []
  registeredExtra.clear()
}

resetBenchmarkMock()

export function benchmarkRequestLog(): BenchmarkLogRecord[] {
  return clone(log)
}

export function clearBenchmarkRequestLog(): void {
  log = []
}

export function benchmarkLogSnapshotForGlobal(): Array<Record<string, unknown>> {
  return benchmarkRequestLog().map((r) => ({
    method: r.method,
    path: r.fullPath,
    query: { ...r.query },
    role: r.role,
    body: { ...r.body },
    bodyFields: [...r.bodyFields],
  }))
}

function recordRequest(input: BenchmarkHandleInput, role: string): void {
  const cleanQuery = sanitizeQuery(input.query)
  const cleanBody = (sanitizeValue(input.body) || {}) as Record<string, unknown>
  const qs = new URLSearchParams(cleanQuery).toString()
  log.push({
    seq: ++logSeq,
    method: input.method.toUpperCase(),
    path: input.pathname,
    fullPath: `${input.pathname}${qs ? `?${qs}` : ''}`,
    role,
    query: cleanQuery,
    body: cleanBody,
    bodyFields: Object.keys(cleanBody),
  })
  if (log.length > 1000) log = log.slice(-1000)
}

const ITEM_PATCH_KEYS = ['title', 'status', 'category', 'priority', 'ownerId', 'deptId', 'amount', 'stock', 'remark'] as const

function applyItemPatch(row: BenchmarkItem, body: Record<string, unknown>): void {
  for (const key of ITEM_PATCH_KEYS) {
    if (body[key] !== undefined) {
      if (key === 'amount' || key === 'stock') (row[key] as number) = num(body[key], row[key] as number)
      else (row[key] as string) = str(body[key])
    }
  }
  if (body.code !== undefined && str(body.code).trim()) row.code = str(body.code).trim()
  row.version += 1
  row.updatedAt = '2026-12-29 12:00:00'
}

function listItems(input: BenchmarkHandleInput, scenario: string): BenchmarkPayload {
  if (scenario === 'empty') {
    return ok({ items: [], total: 0, page: 1, perPage: num(input.query.perPage, 10) })
  }
  const q = input.query
  let rows = items
  const titleKw = str(q.title || q.keyword).trim().toLowerCase()
  const codeKw = str(q.code).trim().toLowerCase()
  if (titleKw) rows = rows.filter((r) => r.title.toLowerCase().includes(titleKw))
  if (codeKw) rows = rows.filter((r) => r.code.toLowerCase().includes(codeKw))
  if (q.status) rows = rows.filter((r) => r.status === q.status)
  if (q.category) rows = rows.filter((r) => r.category === q.category)
  if (q.priority) rows = rows.filter((r) => r.priority === q.priority)
  if (q.ownerId) rows = rows.filter((r) => r.ownerId === q.ownerId)
  if (q.exactCode) rows = rows.filter((r) => r.code === q.exactCode)
  if (q.deptId) {
    const allowed = collectDeptIdsWithDescendants(q.deptId)
    rows = rows.filter((r) => (allowed ? allowed.includes(r.deptId) : r.deptId === q.deptId))
  }
  return ok(paginate(rows, q))
}

function handleItems(input: BenchmarkHandleInput, rest: string, scenario: string, role: string, isWrite: boolean): BenchmarkPayload | null {
  const gate = scenarioGate(scenario, isWrite, role, false)
  if (gate) return gate
  const q = input.query
  const body = input.body

  if (rest === '/items' && !isWrite) return listItems(input, scenario)

  if (rest === '/items' && isWrite) {
    const title = str(body.title || body.name).trim()
    if (!title) return bizFail(4002, '资产名称不能为空')
    const code = str(body.code).trim() || `AST-${++itemSeq}`
    if (items.some((r) => r.code === code)) return bizFail(409, `业务编码 ${code} 已存在`)
    const row: BenchmarkItem = {
      id: `item-new-${++itemSeq}`,
      code,
      title,
      status: str(body.status, 'enabled') || 'enabled',
      category: str(body.category, 'compute') || 'compute',
      priority: str(body.priority, 'medium') || 'medium',
      ownerId: str(body.ownerId, role === 'viewer' ? 'u-viewer' : 'u-admin'),
      deptId: str(body.deptId, 'd-dev-web') || 'd-dev-web',
      amount: num(body.amount, 0),
      stock: num(body.stock, 0),
      version: 1,
      updatedAt: '2026-12-29 12:00:00',
      remark: str(body.remark, ''),
    }
    items.unshift(row)
    return ok(clone(row), '新建成功')
  }

  if (rest === '/items/batch-delete' && isWrite) {
    const idsRaw = Array.isArray(body.ids) ? body.ids.map((v) => String(v)) : str(body.ids).split(',').filter(Boolean)
    if (!idsRaw.length) return bizFail(4004, '请先选择要删除的记录')
    const before = items.length
    const idSet = new Set(idsRaw)
    items = items.filter((r) => !idSet.has(String(r.id)))
    return ok({ deleted: before - items.length, ids: idsRaw }, '批量删除成功')
  }

  if (rest === '/items/batch-status' && isWrite) {
    const idsRaw = Array.isArray(body.ids) ? body.ids.map((v) => String(v)) : str(body.ids).split(',').filter(Boolean)
    const status = str(body.status, 'enabled') || 'enabled'
    if (!idsRaw.length) return bizFail(4004, '请先选择要更新的记录')
    const idSet = new Set(idsRaw)
    let updated = 0
    for (const row of items) {
      if (idSet.has(String(row.id))) {
        row.status = status
        row.version += 1
        updated += 1
      }
    }
    return ok({ updated, status }, '批量更新状态成功')
  }

  if (rest.startsWith('/items/by-code/')) {
    const tail = rest.slice('/items/by-code/'.length)
    const isDelete = tail.endsWith('/delete')
    const codeParam = isDelete ? tail.slice(0, -'/delete'.length) : tail
    let code: string
    try {
      code = decodeURIComponent(codeParam)
    } catch {
      code = codeParam
    }
    if (!isWrite) {
      const found = items.find((r) => r.code === code)
      if (!found) return bizFail(4044, '未找到对应编码的记录')
      return ok(clone(found))
    }
    const idx = items.findIndex((r) => r.code === code)
    if (idx === -1) return bizFail(4044, '未找到对应编码的记录')
    const row = items[idx]!
    if (isDelete) {
      if (body.version !== undefined && num(body.version, -1) !== row.version) {
        return bizFail(409, '数据已被他人修改，请刷新后重试')
      }
      items.splice(idx, 1)
      return ok({ code, deleted: true }, '删除成功')
    }
    if (body.version === undefined || num(body.version, -1) !== row.version) {
      return bizFail(409, '数据已被他人修改，请刷新后重试')
    }
    applyItemPatch(row, body)
    return ok(clone(row), '保存成功')
  }

  const itemMatch = /^\/items\/([^/]+)(\/delete)?$/.exec(rest)
  if (itemMatch) {
    const id = decodeURIComponent(itemMatch[1]!)
    const isDelete = Boolean(itemMatch[2])
    if (!isWrite) {
      const found = items.find((r) => String(r.id) === id)
      if (!found) return bizFail(4044, '记录不存在')
      return ok(clone(found))
    }
    const idx = items.findIndex((r) => String(r.id) === id)
    if (idx === -1) return bizFail(4044, '记录不存在')
    const row = items[idx]!
    if (isDelete) {
      if (body.version !== undefined && num(body.version, -1) !== row.version) {
        return bizFail(409, '数据已被他人修改，请刷新后重试')
      }
      items.splice(idx, 1)
      return ok({ id, deleted: true }, '删除成功')
    }
    if (body.version === undefined || num(body.version, -1) !== row.version) {
      return bizFail(409, '数据已被他人修改，请刷新后重试')
    }
    applyItemPatch(row, body)
    return ok(clone(row), '保存成功')
  }

  return null
}

function handleDict(input: BenchmarkHandleInput, rest: string, scenario: string, role: string, isWrite: boolean): BenchmarkPayload | null {
  if (!isWrite) {
    const readGate = scenarioGate(scenario, false, role, true)
    if (readGate) return readGate
  }
  if (rest === '/dict-types' && !isWrite) {
    return ok({ items: clone(dictSeed.types), total: dictSeed.types.length })
  }
  if (rest === '/dict-options' && !isWrite) {
    const type = str(input.query.type, 'asset_status') || 'asset_status'
    const dictType = dictSeed.types.find((t) => t.code === type)
    if (scenario === 'empty') return ok({ options: [], map: {}, version: dictType?.version ?? 1 })
    const dictItems = dictSeed.items
      .filter((d) => d.type === type && d.enabled !== false)
      .sort((a, b) => a.sort - b.sort)
    const options = dictItems.map((d) => ({ label: d.label, value: d.value }))
    const map: Record<string, string> = {}
    for (const d of dictItems) map[d.value] = d.label
    return ok({ options, map, version: dictType?.version ?? 1 })
  }
  if (rest === '/dict-items' && !isWrite) {
    const type = str(input.query.type, 'asset_status') || 'asset_status'
    if (scenario === 'empty') return ok({ items: [], total: 0, version: 1 })
    const rows = dictSeed.items
      .filter((d) => d.type === type)
      .sort((a, b) => a.sort - b.sort)
    const result = paginate(rows, input.query)
    const dt = dictSeed.types.find((t) => t.code === type)
    return ok({ ...result, version: dt?.version ?? 1 })
  }

  const gate = scenarioGate(scenario, true, role, false)
  if (gate) return gate

  if (rest === '/dict-items' && isWrite) {
    const type = str(input.body.type, 'asset_status') || 'asset_status'
    const label = str(input.body.label).trim()
    const value = str(input.body.value).trim()
    if (!label || !value) return bizFail(4005, '字典项名称与编码值不能为空')
    const dictType = dictSeed.types.find((t) => t.code === type)
    if (!dictType) return bizFail(4044, '字典类型不存在')
    if (dictSeed.items.some((d) => d.type === type && d.value === value)) {
      return bizFail(409, `字典值 ${value} 在该字典下已存在`)
    }
    const row: DictItemSeed = {
      id: `dict-item-${++dictItemSeq}`,
      type,
      label,
      value,
      sort: num(input.body.sort, dictSeed.items.filter((d) => d.type === type).length + 1),
      enabled: input.body.enabled === undefined ? true : Boolean(input.body.enabled) && input.body.enabled !== 'false',
      version: 1,
    }
    dictSeed.items.push(row)
    dictType.version += 1
    return ok({ ...clone(row), dictVersion: dictType.version }, '字典项已新增')
  }

  const itemMatch = /^\/dict-items\/([^/]+)(\/delete)?$/.exec(rest)
  if (itemMatch && isWrite) {
    const id = itemMatch[1]!
    const isDelete = Boolean(itemMatch[2])
    const idx = dictSeed.items.findIndex((d) => d.id === id)
    if (idx === -1) return bizFail(4044, '字典项不存在')
    const row = dictSeed.items[idx]!
    const dictType = dictSeed.types.find((t) => t.code === row.type)
    if (isDelete) {
      dictSeed.items.splice(idx, 1)
      if (dictType) dictType.version += 1
      return ok({ id, deleted: true, dictVersion: dictType?.version ?? 1 }, '字典项已删除')
    }
    if (input.body.label !== undefined) row.label = str(input.body.label).trim() || row.label
    if (input.body.sort !== undefined) row.sort = num(input.body.sort, row.sort)
    if (input.body.enabled !== undefined) row.enabled = input.body.enabled === true || input.body.enabled === 'true' || input.body.enabled === 1
    row.version += 1
    if (dictType) dictType.version += 1
    return ok({ ...clone(row), dictVersion: dictType?.version ?? 1 }, '字典项已保存')
  }

  return null
}

function handleArticles(input: BenchmarkHandleInput, rest: string, scenario: string, role: string, isWrite: boolean): BenchmarkPayload | null {
  const gate = scenarioGate(scenario, isWrite, role, true)
  if (gate) return gate
  if (rest === '/articles' && !isWrite) {
    if (scenario === 'empty') return ok({ items: [], total: 0 })
    const tab = str(input.query.tab).trim()
    const keyword = str(input.query.keyword).trim().toLowerCase()
    let rows = articles
    if (tab && tab !== 'all') rows = rows.filter((a) => a.tab === tab)
    if (keyword) rows = rows.filter((a) => a.title.toLowerCase().includes(keyword) || a.summary.toLowerCase().includes(keyword))
    return ok(paginate(rows, input.query))
  }
  const favMatch = /^\/articles\/([^/]+)\/toggle-favorite$/.exec(rest)
  if (favMatch && isWrite) {
    const id = decodeURIComponent(favMatch[1]!)
    const found = articles.find((a) => a.id === id)
    if (!found) return bizFail(4044, '内容不存在')
    found.favorite = !found.favorite
    return ok(clone(found), found.favorite ? '收藏成功' : '已取消收藏')
  }
  return null
}

function handleRoleMenus(input: BenchmarkHandleInput, rest: string, scenario: string, role: string, isWrite: boolean): BenchmarkPayload | null {
  if (!isWrite) {
    const readGate = scenarioGate(scenario, false, role, true)
    if (readGate) return readGate
  }
  if (rest === '/roles' && !isWrite) {
    return ok({ items: clone(BENCHMARK_ROLE_SEEDS), total: BENCHMARK_ROLE_SEEDS.length })
  }
  if (rest === '/menu-tree' && !isWrite) {
    return ok(clone(BENCHMARK_MENU_TREE))
  }
  if (rest === '/role-menus' && !isWrite) {
    const readGate = scenarioGate(scenario, false, role, true)
    if (readGate) return readGate
    const r = str(input.query.targetRole || input.query.roleCode || 'admin') || 'admin'
    const ids = roleMenus[r] || []
    return ok({
      role: r,
      menuIds: [...ids],
      menuLabels: flattenMenuTreeLabels(ids),
      menuSummary: flattenMenuTreeLabels(ids).join('、') || '暂无已授权菜单',
      roleMenuVersion,
    })
  }
  const match = /^\/roles\/([^/]+)\/menus$/.exec(rest)
  if (match && isWrite) {
    const gate = scenarioGate(scenario, true, role, false)
    if (gate) return gate
    const targetRole = decodeURIComponent(match[1]!)
    if (!Array.isArray(input.body.menuIds)) {
      return bizFail(4006, 'menuIds 必须为字符串数组')
    }
    const menuIds = input.body.menuIds.map((v) => String(v))
    roleMenus[targetRole] = menuIds
    roleMenuVersion += 1
    const labels = flattenMenuTreeLabels(menuIds)
    return ok({
      role: targetRole,
      menuIds: [...menuIds],
      menuLabels: labels,
      menuSummary: labels.join('、') || '暂无已授权菜单',
      roleMenuVersion,
    }, '角色权限已保存')
  }
  return null
}

function handleSchedules(input: BenchmarkHandleInput, rest: string, scenario: string, role: string, isWrite: boolean): BenchmarkPayload | null {
  if (rest === '/schedules' && !isWrite) {
    if (scenario === 'empty') return ok({ schedules: [], total: 0 })
    let rows = schedules
    if (input.query.day) rows = rows.filter((s) => s.startTime.slice(0, 10) === input.query.day || (s.endTime.slice(0, 10) >= input.query.day! && s.startTime.slice(0, 10) <= input.query.day!))
    else if (input.query.month) rows = rows.filter((s) => s.startTime.slice(0, 7) === input.query.month)
    const sorted = [...rows].sort((a, b) => a.startTime.localeCompare(b.startTime))
    return ok({ schedules: clone(sorted), total: sorted.length })
  }
  const gate = scenarioGate(scenario, isWrite, role, false)
  if (gate) return gate
  if (rest === '/schedules' && isWrite) {
    const content = str(input.body.content || input.body.title).trim()
    const startRaw = str(input.body.startTime).trim()
    if (!content) return bizFail(4007, '日程事项内容不能为空')
    if (!startRaw) return bizFail(4008, '日程开始时间不能为空')
    const startTime = normalizeDateTime(startRaw)
    const endTime = input.body.endTime ? normalizeDateTime(str(input.body.endTime)) : plusOneHour(startTime)
    const row: ScheduleSeed = {
      id: `sch-new-${++scheduleSeq}`,
      startTime,
      endTime,
      content,
      className: str(input.body.className, 'bg-info') || 'bg-info',
    }
    schedules.push(row)
    return ok({ item: clone(row), schedule: clone(row) }, '日程新增成功')
  }
  const delMatch = /^\/schedules\/([^/]+)\/delete$/.exec(rest)
  if (delMatch && isWrite) {
    const id = delMatch[1]!
    schedules = schedules.filter((s) => s.id !== id)
    return ok({ id, deleted: true }, '日程已删除')
  }
  return null
}

export function handleBenchmarkMock(rawInput: BenchmarkHandleInput, ctx: BenchmarkHandleContext): BenchmarkPayload {
  const method = String(rawInput.method || 'GET').toUpperCase()
  const pathname = String(rawInput.pathname || '').split('?')[0].replace(/\/+$/, '') || '/api/pro-mock/benchmark'
  const query: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawInput.query || {})) query[k] = String(v)
  const body = isPlainObject(rawInput.body) ? rawInput.body : {}
  const input: BenchmarkHandleInput = { method, pathname, query, body }
  const role = roleOf(input)
  const isWrite = method !== 'GET' && method !== 'HEAD'
  const scenario = scenarioOf(input, ctx.globalScenario)

  if (!pathname.startsWith('/api/pro-mock/benchmark/') && pathname !== '/api/pro-mock/benchmark') {
    return httpError(404, '非 Benchmark Mock 路径')
  }
  const rest = pathname.slice('/api/pro-mock/benchmark'.length) || ''

  if (rest === '/requests' && !isWrite) {
    const onlyWrites = input.query.onlyWrite === '1' || input.query.onlyWrite === 'true'
    const pathPrefix = str(input.query.pathPrefix)
    let rows = log
    if (onlyWrites) rows = rows.filter((r) => r.method !== 'GET')
    if (pathPrefix) rows = rows.filter((r) => r.path.startsWith(pathPrefix))
    const pageRows = input.query.page || input.query.perPage ? paginate(rows, input.query) : { items: clone(rows), total: rows.length, page: 1, perPage: rows.length || 10 }
    return ok(pageRows)
  }
  if (rest === '/requests/clear' && isWrite) {
    clearBenchmarkRequestLog()
    return ok({ cleared: true })
  }

  recordRequest(input, role)

  const isItemRoute = rest === '/items' || rest.startsWith('/items/')
  if (isItemRoute) {
    const out = handleItems(input, rest, scenario, role, isWrite)
    if (out) return out
  }

  if (rest.startsWith('/dict-')) {
    const out = handleDict(input, rest, scenario, role, isWrite)
    if (out) return out
  }

  if (rest === '/articles' || rest.startsWith('/articles/')) {
    const out = handleArticles(input, rest, scenario, role, isWrite)
    if (out) return out
  }

  if (rest === '/roles' || rest === '/menu-tree' || rest === '/role-menus' || rest.startsWith('/roles/')) {
    const out = handleRoleMenus(input, rest, scenario, role, isWrite)
    if (out) return out
  }

  if (rest === '/schedules' || rest.startsWith('/schedules/')) {
    const out = handleSchedules(input, rest, scenario, role, isWrite)
    if (out) return out
  }

  // 部门树与通用下拉树选项（返回裸数组 data，兼容 input-tree / tree-select source）
  if (rest === '/depts' && !isWrite) {
    if (scenario === 'empty') return ok([])
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    return ok(clone(BENCHMARK_DEPT_TREE))
  }

  if (rest === '/dashboard-charts' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    return ok({
      categories: ['12-23', '12-24', '12-25', '12-26', '12-27', '12-28', '12-29'],
      lineSeries: [12800, 16400, 14200, 18900, 17600, 21300, 19800],
      barSeries: [4200, 5300, 4900, 6100, 5800, 6600, 7200],
      pieData: [
        { name: '计算设备', value: 42 },
        { name: '网络设备', value: 26 },
        { name: '存储设备', value: 18 },
        { name: '安全设备', value: 14 },
      ],
      assetSummary: { total: items.length, enabled: items.filter((i) => i.status === 'enabled').length, repairing: items.filter((i) => i.status === 'repairing').length },
    })
  }

  if (rest === '/orders-detail' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    const orderNo = str(query.orderNo || (isPlainObject(body.data) ? body.data.orderNo : '') || 'PO-2026-0001').trim() || 'PO-2026-0001'
    const detail = createOrderDetail(orderNo, query.lang === 'en-US')
    return ok({
      ...detail,
      items: detail.lines,
      total: detail.lines.length,
      lineSummary: detail.lines.reduce((sum, l) => sum + l.total, 0),
    })
  }

  if (rest === '/audit-logs' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    const orderNo = str(query.orderNo || 'PO-2026-0001').trim() || 'PO-2026-0001'
    const list = scenario === 'empty' ? [] : createAuditLogs(orderNo)
    return ok({ items: list, total: list.length, logs: list, orderNo })
  }

  if (rest === '/related-items' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    if (scenario === 'empty') return ok({ items: [], total: 0 })
    const orderNo = str(query.orderNo || 'PO-2026-0001')
    const offset = Array.from(orderNo).reduce((s, c) => s + c.charCodeAt(0), 0) % 5
    const rows = items.filter((_, idx) => idx % 2 === offset % 2).map((row) => ({ ...row, orderNo }))
    return ok(paginate(rows, query))
  }

  if (rest === '/workbench-feed' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    const list = [
      { id: 'wf-1', time: '2026-12-29 09:30', title: '字典资产状态完成同步', detail: 'asset_status 字典版本已更新并通知关联列表' },
      { id: 'wf-2', time: '2026-12-29 10:15', title: '订单 V-002 完成审核', detail: '订单中心审核动作通过并刷新列表' },
      { id: 'wf-3', time: '2026-12-29 11:00', title: '新增设备资产入库', detail: '通用资产库新增一台边缘计算节点' },
      { id: 'wf-4', time: '2026-12-29 14:20', title: '角色菜单权限发布', detail: 'manager 角色菜单权限树已重新授权' },
    ]
    return ok({ items: list, logs: list, total: list.length })
  }

  if (rest === '/form-submit' && isWrite) {
    const gate = scenarioGate(scenario, true, role, false)
    if (gate) return gate
    const clean = clone(sanitizeValue(body)) as Record<string, unknown>
    delete clean.mockScenario
    if (clean.forceBizFail === true || clean.title === 'FAIL_DEMO') {
      return bizFail(7, '表单业务规则校验未通过（演示拒绝保存）')
    }
    taskSeq += 1
    return ok({ ...clean, savedId: `FORM-${taskSeq}`, formSaved: true }, '表单保存成功')
  }

  if (rest === '/wizard-submit' && isWrite) {
    const gate = scenarioGate(scenario, true, role, false)
    if (gate) return gate
    const clean = clone(sanitizeValue(body)) as Record<string, unknown>
    delete clean.mockScenario
    taskSeq += 1
    const orderNo = `WZ-2026-${String(taskSeq).padStart(4, '0')}`
    return ok({ orderNo, wizardOrderNo: orderNo, created: true, echo: clean }, '分步单据创建成功')
  }

  if (rest === '/import' && isWrite) {
    const gate = scenarioGate(scenario, true, role, false)
    if (gate) return gate
    const fileName = str(body.fileName, 'assets-import.csv').trim() || 'assets-import.csv'
    taskSeq += 1
    const taskNo = `IMP-2026-${String(taskSeq).padStart(4, '0')}`
    if (str(body.importResult, 'success') === 'fail') {
      const reasons = [
        `第 3 行资产编码为空（文件 ${fileName}）`,
        '第 7 行数量字段不是合法数字',
        '第 12 行部门编码不存在于部门字典',
      ]
      return ok({
        resultType: 'fail',
        taskNo: `FAIL-${taskNo}`,
        errorSummary: reasons.join('；'),
        errors: reasons,
        importFile: fileName,
        importCount: num(body.rowCount, 120),
      }, '导入完成但存在失败行（演示结果）')
    }
    return ok({
      resultType: 'success',
      taskNo,
      importFile: fileName,
      importCount: num(body.rowCount, 120),
      orderNo: `PO-2026-${String(taskSeq).padStart(4, '0')}`,
      successSummary: `共处理 ${num(body.rowCount, 120)} 行资产数据，全部写入成功。`,
    }, '批量导入成功')
  }

  if (rest === '/sms-code' && isWrite) {
    const gate = scenarioGate(scenario, true, role, true)
    if (gate) return gate
    const phone = str(body.phone || query.phone).trim()
    if (phone && !/^1\d{10}$/.test(phone)) {
      return bizFail(4009, '手机号格式不正确（需 11 位数字且 1 开头）')
    }
    return ok({ cooldown: 60, devCode: '246810' }, '验证码已发送（演示验证码 246810）')
  }

  if (rest === '/register' && isWrite) {
    const gate = scenarioGate(scenario, true, role, true)
    if (gate) return gate
    const username = str(body.username).trim()
    const phone = str(body.phone).trim()
    const password = str(body.password)
    const confirmPassword = str(body.confirmPassword)
    const smsCode = str(body.smsCode).trim()
    if (!username || !/^[a-zA-Z][a-zA-Z0-9_]{3,19}$/.test(username)) {
      return bizFail(4010, '账号需 4-20 位字母开头的字母数字或下划线')
    }
    if (!/^1\d{10}$/.test(phone)) return bizFail(4011, '请输入正确的 11 位手机号')
    if (password.length < 8) return bizFail(4012, '密码长度至少 8 位')
    if (password !== confirmPassword) return bizFail(4013, '两次输入的密码不一致')
    if (!/^\d{4,8}$/.test(smsCode)) return bizFail(4014, '请输入短信验证码')
    if ((registeredAccountsSeed as readonly string[]).includes(username) || (registeredPhonesSeed as readonly string[]).includes(phone) || registeredExtra.has(username)) {
      return bizFail(409, '该账号已注册')
    }
    registeredExtra.add(username)
    return ok({ account: username, registeredAt: '2026-12-29 12:00:00' }, '注册成功')
  }

  if (rest === '/blocks/thresholds' && isWrite) {
    const gate = scenarioGate(scenario, true, role, false)
    if (gate) return gate
    const raw = body.thresholds
    if (!Array.isArray(raw) || !raw.length) return bizFail(4015, '阈值规则至少保留一条')
    savedThresholds = clone(raw as typeof BENCHMARK_THRESHOLD_DEFAULTS)
    thresholdVersion += 1
    return ok({ thresholds: savedThresholds, version: thresholdVersion }, '阈值已保存')
  }

  if (rest === '/blocks/pipeline' && !isWrite) {
    const gate = scenarioGate(scenario, false, role, true)
    if (gate) return gate
    return ok(clone(pipeline))
  }

  if (rest === '/blocks/pipeline/move' && isWrite) {
    // 业务可预期的移动拒绝统一走 HTTP 200 + 非 0 status 信封，msg 在顶层，便于 Block 用 requestApi 判定 result.ok。
    if (scenario === 'writeFail500' || scenario === 'fail500') return http500()
    if (scenario === 'unauthorized401') return httpError(401, '登录状态已失效，请重新登录')
    if (scenario === 'writeBusinessError' || scenario === 'businessError' || body.forceFail === true || body.forceFail === 'true') {
      return bizFail(7, '移动卡片失败：服务端业务规则拒绝（演示）')
    }
    const targetId = str(body.id)
    const card = pipeline.cards.find((c) => c.id === targetId)
    if (!card) return bizFail(4044, '未找到要移动的卡片')
    const toStage = str(body.toStage)
    if (!pipeline.stages.some((s) => s.key === toStage)) return bizFail(4016, '目标阶段不存在')
    if (role === 'viewer' || scenario === 'forbidden403' || card.locked === true) {
      const msg = card.locked && role !== 'viewer' ? `卡片「${card.title}」已锁定，禁止移动` : '无权移动该卡片（当前角色为只读权限）'
      return bizFail(403, msg)
    }
    if (body.fromStage !== undefined && str(body.fromStage) !== card.stage) {
      return bizFail(409, '卡片位置已被他人变更，请刷新后重试')
    }
    card.stage = toStage
    card.version += 1
    return ok({ card: clone(card) }, '卡片阶段已更新')
  }

  if (rest === '/expired-probe') {
    if (query.expired === '1' || scenario === 'unauthorized401') {
      return httpError(401, '登录已过期，请重新登录')
    }
    return ok({ ok: true, serverTime: '2026-12-29T08:00:00.000Z', scenario })
  }

  return httpError(404, `未实现的 Benchmark Mock：${method} ${pathname}`)
}
