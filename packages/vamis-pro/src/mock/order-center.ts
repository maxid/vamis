import { buildOrderCenterPages, type OrderCenterLocale, type OrderCenterRole } from '../templates/order-center'

export type OrderCenterScenario =
  | 'normal'
  | 'empty'
  | 'fail500'
  | 'businessError'
  | 'unmappedCode'
  | 'unauthorized401'
  | 'forbidden403'

export interface OrderCenterMockReply {
  httpStatus: number
  contentType: string
  bodyText: string
  /** 建议宿主在 transport 中等待的毫秒数（Mock 本身不启动定时器或网络）。 */
  delayMs: number
}

export interface OrderCenterMockRequestRecord {
  method: string
  path: string
  query: Record<string, string>
  role: OrderCenterRole
}

export interface OrderCenterMockHandleInput {
  method: string
  url: string
  role?: OrderCenterRole
}

interface OrderFixtureRow {
  id: number
  orderNo: string
  amount: number
  status: string
  customer: string
  channel: string
}

const ORDERS: OrderFixtureRow[] = [
  { id: 1, orderNo: 'V-001', amount: 1200, status: 'approved', customer: '云杉贸易', channel: 'online' },
  { id: 2, orderNo: 'V-002', amount: 2350, status: 'pending', customer: '青禾科技', channel: 'direct' },
  { id: 3, orderNo: 'V-003', amount: 890, status: 'pending', customer: '远山制造', channel: 'online' },
  { id: 4, orderNo: 'V-004', amount: 5600, status: 'pending', customer: '星河商贸', channel: 'direct' },
  { id: 5, orderNo: 'V-005', amount: 1780, status: 'approved', customer: '青禾科技', channel: 'online' },
  { id: 6, orderNo: 'V-006', amount: 3100, status: 'pending', customer: '长风物流', channel: 'partner' },
]

/** 请求日志只记录白名单查询键，绝不记录 token/lang/凭据或完整 header。 */
const LOG_QUERY_KEYS = new Set(['page', 'perPage', 'orderNo', 'status'])

const en = (locale: OrderCenterLocale) => locale === 'en-US'

/**
 * 纯内存、确定性的订单 Mock 网关（无网络、无 DOM、无定时器、无 Vue）。
 * 实例化后状态（场景/延时/请求日志）只属于当前实例；返回深拷贝快照。
 */
export function createOrderCenterMock(options: { locale?: OrderCenterLocale } = {}) {
  const locale: OrderCenterLocale = options.locale === 'en-US' ? 'en-US' : 'zh-CN'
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

  function handle(input: OrderCenterMockHandleInput): OrderCenterMockReply {
    const role: OrderCenterRole = input.role === 'admin' ? 'admin' : 'viewer'
    const method = String(input.method || 'get').toUpperCase()
    const parsed = new URL(String(input.url || '/'), 'http://localhost')
    const path = parsed.pathname || '/'
    const query: Record<string, string> = {}
    for (const [key, value] of parsed.searchParams.entries()) {
      if (LOG_QUERY_KEYS.has(key) && !Object.prototype.hasOwnProperty.call(query, key)) query[key] = value
    }
    log.push({ method, path, query: { ...query }, role })

    // 本 Mock 不区分方法拒绝写；S3 为只读阶段，非 GET 一律 405 拒绝（不假报成功）。
    if (method !== 'GET') {
      return jsonReply(405, { status: 405, msg: en(locale) ? 'Method not allowed in read-only mock' : '只读模拟环境不允许写操作' }, path)
    }

    if (path === '/api/order-center/menu') {
      return jsonReply(200, { status: 0, msg: '', data: { pages: buildOrderCenterPages(locale, role) } }, path)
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
      const filtered = ORDERS.filter((row) => !keyword || row.orderNo.includes(keyword))
      const perPage = Math.max(1, Number(query.perPage || 2) || 2)
      const total = filtered.length
      const maxPage = Math.max(1, Math.ceil(total / perPage))
      const page = Math.min(maxPage, Math.max(1, Number(query.page || 1) || 1))
      const start = (page - 1) * perPage
      const items = filtered.slice(start, start + perPage).map((row) => ({ ...row }))
      return jsonReply(200, { status: 0, msg: '', data: { items, total } }, path)
    }

    if (path === '/api/admin-report') {
      if (role !== 'admin' || scenario === 'forbidden403') {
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
      return ORDERS.map((row) => ({ ...row }))
    },
  }
}
