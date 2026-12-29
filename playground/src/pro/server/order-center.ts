import orderCenterMenus from './order-center-menus.json'

export type OrderCenterLocale = 'zh-CN' | 'en-US'
export type OrderCenterRole = 'admin' | 'viewer'

type MenuBucket = {
  plain: unknown[]
  approve: unknown[]
}

function orderCenterMenuPages(locale: OrderCenterLocale, role: OrderCenterRole, enableApprove: boolean): unknown[] {
  const bucket = (orderCenterMenus as Record<OrderCenterLocale, Record<OrderCenterRole, MenuBucket>>)[locale][role]
  return enableApprove ? bucket.approve : bucket.plain
}

export type OrderCenterScenario =
  | 'normal'
  | 'empty'
  | 'fail500'
  | 'businessError'
  | 'unmappedCode'
  | 'unauthorized401'
  | 'forbidden403'
  | 'writeFail500'
  | 'writeBusinessError'
  | 'writeConflict'
  | 'writeNetworkError'

export interface OrderCenterMockReply {
  httpStatus: number
  contentType: string
  bodyText: string
  /** 建议宿主在 transport 中等待的毫秒数（Mock 本身不启动定时器或网络）；写请求若需在超时前不落库，可先用 `delayFor(url)` 延时再调 `handle`。 */
  delayMs: number
}

export interface OrderCenterMockRequestRecord {
  method: string
  path: string
  query: Record<string, string>
  role: OrderCenterRole
  /** 仅非 GET 且 body 为普通对象时记录（只保留原始标量值并剔除 token/password 等敏感键）。 */
  body?: Record<string, unknown>
}

export interface OrderCenterMockHandleInput {
  method: string
  url: string
  role?: OrderCenterRole
  canViewReport?: boolean
  /** 请求体（普通对象或 JSON 字符串），用于校验并发 version 与读取审核原因。 */
  body?: unknown
}

export interface OrderFixtureRow {
  id: number
  orderNo: string
  amount: number
  status: string
  customer: string
  channel: string
  version: number
}

const ORDERS: OrderFixtureRow[] = [
  { id: 1, orderNo: 'V-001', amount: 1200, status: 'approved', customer: '云杉贸易', channel: 'online', version: 1 },
  { id: 2, orderNo: 'V-002', amount: 2350, status: 'pending', customer: '青禾科技', channel: 'direct', version: 1 },
  { id: 3, orderNo: 'V-003', amount: 890, status: 'pending', customer: '远山制造', channel: 'online', version: 1 },
  { id: 4, orderNo: 'V-004', amount: 5600, status: 'pending', customer: '星河商贸', channel: 'direct', version: 1 },
  { id: 5, orderNo: 'V-005', amount: 1780, status: 'approved', customer: '青禾科技', channel: 'online', version: 1 },
  { id: 6, orderNo: 'V-006', amount: 3100, status: 'pending', customer: '长风物流', channel: 'partner', version: 1 },
]

/** 请求日志只记录白名单查询键，绝不记录 token/lang/凭据或完整 header。 */
const LOG_QUERY_KEYS = new Set(['page', 'perPage', 'orderNo', 'status'])

const APPROVE_PATH_RE = /^\/api\/orders\/([^/]+)\/approve$/

const en = (locale: OrderCenterLocale) => locale === 'en-US'

function parseBody(raw: unknown): Record<string, unknown> | undefined {
  if (raw == null) return undefined
  if (typeof raw === 'string') {
    if (!raw.trim()) return undefined
    try {
      const parsed: unknown = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : undefined
    } catch {
      return undefined
    }
  }
  return typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined
}

function isSensitiveBodyKey(key: string): boolean {
  const k = key.toLowerCase()
  return k.includes('token') || k.includes('password') || k.includes('secret') || k.includes('authorization') || k === 'cookie'
}

/**
 * 纯内存、确定性的订单 Mock 网关（无网络、无 DOM、无定时器、无 Vue）。
 * 实例化后状态（数据行、场景/延时/请求日志）只属于当前实例；返回深拷贝快照。
 * 唯一开放的写端点是 `POST /api/orders/{id}/approve`（对应 `Order.approve`），其余写请求一律 405/404。
 */
export function createOrderCenterMock(options: { locale?: OrderCenterLocale; enableApprove?: boolean } = {}) {
  const locale: OrderCenterLocale = options.locale === 'en-US' ? 'en-US' : 'zh-CN'
  const enableApprove = options.enableApprove === true
  const rows: OrderFixtureRow[] = ORDERS.map((row) => ({ ...row }))
  let scenario: OrderCenterScenario = 'normal'
  let defaultDelayMs = 0
  const prefixDelays: Array<{ prefix: string; ms: number }> = []
  let log: OrderCenterMockRequestRecord[] = []

  function delayFor(url: string): number {
    for (const item of prefixDelays) {
      if (url.startsWith(item.prefix)) return item.ms
    }
    return defaultDelayMs
  }

  function reply(httpStatus: number, contentType: string, bodyText: string, pathForDelay: string): OrderCenterMockReply {
    return {
      httpStatus,
      contentType,
      bodyText,
      delayMs: delayFor(pathForDelay),
    }
  }

  function jsonReply(httpStatus: number, payload: unknown, pathForDelay: string): OrderCenterMockReply {
    return reply(httpStatus, 'application/json; charset=utf-8', JSON.stringify(payload), pathForDelay)
  }

  function conflictMsg(): string {
    return en(locale)
      ? 'Order was modified by someone else; reload the latest status before approving'
      : '订单已被他人修改或状态已变化，请重新加载最新状态后再审核'
  }

  function applyApprove(row: OrderFixtureRow): OrderCenterMockReply {
    row.status = 'approved'
    row.version = (Number(row.version) || 0) + 1
    return jsonReply(200, {
      status: 0,
      msg: en(locale) ? 'Order approved' : '审核通过',
      data: { id: row.id, orderNo: row.orderNo, status: row.status, version: row.version },
    }, `/api/orders/${row.id}/approve`)
  }

  function handleApprove(idParam: string, input: OrderCenterMockHandleInput, role: OrderCenterRole, path: string): OrderCenterMockReply {
    let decodedId = idParam
    try {
      decodedId = decodeURIComponent(idParam)
    } catch {
      return jsonReply(404, { status: 404, msg: en(locale) ? 'Order not found' : '订单不存在' }, path)
    }
    const row = rows.find((item) => String(item.id) === decodedId)
    if (!row) return jsonReply(404, { status: 404, msg: en(locale) ? 'Order not found' : '订单不存在' }, path)

    // 后端强制鉴权：不依赖前端按钮 visibleOn；viewer 一律无 order.approve 权限
    if (role !== 'admin' || scenario === 'forbidden403') {
      return jsonReply(403, { status: 403, msg: en(locale) ? 'Forbidden: missing order.approve permission' : '无权审核该订单（缺少 order.approve 权限）' }, path)
    }
    if (scenario === 'writeFail500') {
      return reply(500, 'text/html; charset=utf-8', '<html><body>Vamis isolated mock approve error</body></html>', path)
    }
    if (scenario === 'writeBusinessError') {
      return jsonReply(200, { status: 7, msg: en(locale) ? 'Mock approve rejected by business rule' : '模拟审核被业务规则拒绝' }, path)
    }
    if (scenario === 'writeConflict') {
      return jsonReply(200, { status: 409, msg: conflictMsg() }, path)
    }
    if (scenario === 'writeNetworkError') {
      // 模拟“服务端已提交但响应丢失”：先完成写入，再返回 httpStatus 0 让宿主 transport 抛网络异常。
      const reply0 = row.status === 'pending'
        ? applyApprove(row)
        : jsonReply(200, { status: 0, msg: '', data: { id: row.id } }, path)
      return { ...reply0, httpStatus: 0 }
    }

    if (row.status !== 'pending') {
      return jsonReply(200, {
        status: 409,
        msg: en(locale) ? 'Order is not pending approval; reload the latest status' : '订单当前状态不可审核，请重新加载最新状态',
      }, path)
    }

    const body = parseBody(input.body) || {}
    if (body.version === undefined || Number(body.version) !== row.version) {
      return jsonReply(200, { status: 409, msg: conflictMsg() }, path)
    }

    return applyApprove(row)
  }

  function handle(input: OrderCenterMockHandleInput): OrderCenterMockReply {
    const role: OrderCenterRole = input.role === 'admin' ? 'admin' : 'viewer'
    const method = String(input.method || 'get').toUpperCase()
    const parsed = new URL(String(input.url || '/'), 'http://localhost')
    const path = parsed.pathname || '/'
    const query: Record<string, string> = {}
    for (const [key, value] of parsed.searchParams.entries()) {
      if (LOG_QUERY_KEYS.has(key) && !Object.prototype.hasOwnProperty.call(query, key)) query[key] = value
    }
    const entry: OrderCenterMockRequestRecord = { method, path, query: { ...query }, role }
    if (method !== 'GET') {
      const parsedBody = parseBody(input.body)
      if (parsedBody) {
        const safeBody: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(parsedBody)) {
          if (isSensitiveBodyKey(k)) continue
          if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            safeBody[k] = v
          }
        }
        entry.body = safeBody
      }
    }
    log.push(entry)

    if (method !== 'GET') {
      // 仅 enableApprove 开启时绑定 POST /api/orders/{id}/approve；其余写一律不假报成功。
      const approveMatch = APPROVE_PATH_RE.exec(path)
      if (enableApprove && approveMatch && method === 'POST') {
        return handleApprove(approveMatch[1], input, role, path)
      }
      if (path === '/api/orders' || path === '/api/admin-report' || path === '/api/order-center/menu' || (enableApprove && approveMatch)) {
        return jsonReply(405, {
          status: 405,
          msg: en(locale) ? 'Method not allowed for this endpoint' : '该接口不支持此写方法',
        }, path)
      }
      return jsonReply(404, { status: 404, msg: en(locale) ? 'Not found in isolated mock' : '模拟环境未绑定该接口' }, path)
    }

    if (path === '/api/order-center/menu') {
      return jsonReply(200, {
        status: 0,
        msg: '',
        data: { pages: orderCenterMenuPages(locale, role, enableApprove) },
      }, path)
    }

    if (path === '/api/orders') {
      if (scenario === 'fail500') {
        return reply(500, 'text/html; charset=utf-8', '<html><body>Vamis isolated mock error</body></html>', path)
      }
      if (scenario === 'unauthorized401') {
        return reply(401, 'application/json; charset=utf-8', '', path)
      }
      if (scenario === 'forbidden403') {
        return jsonReply(403, { status: 403, msg: en(locale) ? 'Forbidden' : '无权访问' }, path)
      }
      if (scenario === 'unmappedCode') {
        return jsonReply(200, { code: 200, data: { items: [], total: 0 } }, path)
      }
      if (scenario === 'businessError') {
        return jsonReply(200, { status: 7, msg: en(locale) ? 'Mock business rejected' : '模拟业务处理失败' }, path)
      }
      if (scenario === 'empty') {
        return jsonReply(200, { status: 0, msg: '', data: { items: [], total: 0 } }, path)
      }

      const keyword = query.orderNo || ''
      const statusFilter = query.status || ''
      const filtered = rows.filter((row) =>
        (!keyword || row.orderNo.includes(keyword)) && (!statusFilter || row.status === statusFilter))
      const perPage = Math.max(1, Number(query.perPage || 2) || 2)
      const total = filtered.length
      const page = Math.max(1, Number(query.page || 1) || 1)
      const start = (page - 1) * perPage
      // 越界页如实返回空 items 与真实 total（不静默钳页码），由列表侧在 total>0 且 page>1 时回退一页。
      const items = filtered.slice(start, start + perPage).map((row) => ({ ...row }))
      return jsonReply(200, { status: 0, msg: '', data: { items, total } }, path)
    }

    if (path === '/api/admin-report') {
      if ((role !== 'admin' && input.canViewReport !== true) || scenario === 'forbidden403') {
        return jsonReply(403, { status: 403, msg: en(locale) ? 'Forbidden' : '无权访问管理报表' }, path)
      }
      return jsonReply(200, {
        status: 0,
        msg: '',
        data: { items: [{ metric: 'GROSS_REVENUE', value: 886600 }], total: 1 },
      }, path)
    }

    return jsonReply(404, { status: 404, msg: en(locale) ? 'Not found in isolated mock' : '模拟环境未绑定该接口' }, path)
  }

  return {
    handle,
    /** 纯读当前 URL 配置的延时（不执行请求处理或写入副作用）。 */
    delayFor(url: string): number {
      return delayFor(String(url || '/'))
    },
    setScenario(next: OrderCenterScenario) {
      scenario = next
    },
    setDelay(ms: number, urlPrefix?: string) {
      const safeMs = Math.max(0, Number(ms) || 0)
      if (!urlPrefix) {
        defaultDelayMs = safeMs
        return
      }
      const existing = prefixDelays.findIndex((item) => item.prefix === urlPrefix)
      if (existing >= 0) prefixDelays[existing] = { prefix: urlPrefix, ms: safeMs }
      else prefixDelays.push({ prefix: urlPrefix, ms: safeMs })
    },
    clearDelays() {
      defaultDelayMs = 0
      prefixDelays.length = 0
    },
    snapshotRequests(): OrderCenterMockRequestRecord[] {
      return JSON.parse(JSON.stringify(log)) as OrderCenterMockRequestRecord[]
    },
    clearRequests() {
      log = []
    },
    getOrderFixtures(): OrderFixtureRow[] {
      return rows.map((row) => ({ ...row }))
    },
    /** 模拟他人并发修改：更新行字段并递增乐观锁 version。 */
    mutateOrderExternally(id: number, patch: Partial<OrderFixtureRow>) {
      const row = rows.find((item) => item.id === id)
      if (!row) return
      if (patch.status !== undefined) row.status = String(patch.status)
      if (patch.amount !== undefined) row.amount = Number(patch.amount)
      row.version = (Number(row.version) || 0) + 1
    },
  }
}
