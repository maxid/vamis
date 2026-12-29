/** `/api/pro-mock/` 专用前缀路由分发器：文档站 Pro 后端模拟提供，未命中直接 404/405，绝不 fallthrough。 */

import { jsonRaw, type MockRaw } from '../../mock/raw-response'
import type { MockPayload } from '../../mock/handler'
import { buildProDemoBootstrapConfig } from './bootstrap-schema'
import { annotatePagesWithMenuAccess, buildMenuAccessSubject, isMenuCodeGranted, normalizeMenuRbacRole } from './menu-rbac'
import { handleSceneMock, resetSceneMock } from './scene-transition-mock'
import { parseLoginLayout } from './login-schema'
import {
  createOrderCenterMock,
  type OrderCenterMockHandleInput,
  type OrderCenterMockReply,
  type OrderCenterMockRequestRecord,
  type OrderCenterScenario,
} from './order-center'
import { handleProAuth, proAuthLogSnapshot, resetProAuthLog, resetProFirstLogin } from './auth'
import { benchmarkLogSnapshotForGlobal, handleBenchmarkMock, resetBenchmarkMock } from './benchmark-mock'

export interface ProMockHandleInput {
  method: string
  pathname: string
  query?: Record<string, string>
  body?: Record<string, unknown>
  /** 请求头透传（小写键）：供按 Authorization Bearer 鉴权的生产级菜单 Mock 识别会话角色，可选不影响旧调用方。 */
  headers?: Record<string, string>
}

export type ProMockPayload = MockPayload | MockRaw

const SCENARIOS: readonly OrderCenterScenario[] = [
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

let orderMock = createOrderCenterMock({ enableApprove: true })
let defaultDelayMs = 0
let currentScenario: OrderCenterScenario = 'normal'
let customControlLog: Array<{ method: string; path: string; role: 'admin' | 'viewer' }> = []

function recordControl(input: ProMockHandleInput, role: 'admin' | 'viewer'): void {
  customControlLog.push({ method: String(input.method || 'GET').toUpperCase(), path: input.pathname, role })
  if (customControlLog.length > 500) customControlLog = customControlLog.slice(-500)
}

function roleOf(input: ProMockHandleInput): 'admin' | 'viewer' {
  const bodyRole = input.body && typeof input.body.role === 'string' ? input.body.role : ''
  return (input.query?.role || bodyRole) === 'viewer' ? 'viewer' : 'admin'
}

function clampDelay(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(10000, Math.floor(n))
}

function toMockPayload(reply: OrderCenterMockReply): ProMockPayload {
  const ct = String(reply.contentType || 'application/json')
  if (reply.httpStatus === 200 && ct.toLowerCase().startsWith('application/json')) {
    if (!reply.bodyText) return { status: 0, msg: '', data: {} }
    try {
      return JSON.parse(reply.bodyText) as MockPayload
    } catch {
      return { __raw: true, httpStatus: reply.httpStatus, contentType: ct, body: reply.bodyText }
    }
  }
  return { __raw: true, httpStatus: reply.httpStatus, contentType: ct, body: reply.bodyText }
}

function callOrderGateway(method: string, gatewayPath: string, input: ProMockHandleInput, role: 'admin' | 'viewer', canViewReport?: boolean): ProMockPayload {
  const url = new URL(gatewayPath, 'http://pro-mock.local')
  for (const [k, v] of Object.entries(input.query || {})) {
    url.searchParams.set(k, String(v))
  }
  const req: OrderCenterMockHandleInput = {
    method,
    url: `${url.pathname}${url.search}`,
    role,
    body: input.body,
    ...(canViewReport !== undefined ? { canViewReport } : {}),
  }
  const override = String(input.query?.mockScenario || '') as OrderCenterScenario
  const prevScenario = currentScenario
  if (override && SCENARIOS.includes(override) && override !== prevScenario) {
    orderMock.setScenario(override)
  }
  try {
    return toMockPayload(orderMock.handle(req))
  } finally {
    if (override && override !== prevScenario) orderMock.setScenario(prevScenario)
  }
}

/**
 * `/api/pro-mock/` 同步纯处理入口。返回标准 Vamis `{ status, msg, data }` JSON 或需要真实 HTTP 状态/HTML 的 `MockRaw`。
 */
export function handleProMock(rawInput: ProMockHandleInput): ProMockPayload {
  const method = String(rawInput.method || 'GET').toUpperCase()
  const pathname = String(rawInput.pathname || '').split('?')[0].replace(/\/+$/, '') || '/api/pro-mock'
  const input: ProMockHandleInput = {
    method,
    pathname,
    query: rawInput.query || {},
    body: rawInput.body || {},
    ...(rawInput.headers ? { headers: rawInput.headers } : {}),
  }

  if (pathname !== '/api/pro-mock' && !pathname.startsWith('/api/pro-mock/')) {
    return jsonRaw(404, { status: 404, msg: '非 Pro Mock 前缀' })
  }

  const sub = pathname === '/api/pro-mock' ? '' : pathname.slice('/api/pro-mock'.length)
  const role = roleOf(input)
  const query = input.query || {}
  const body = input.body || {}

  // 控制端点（演示控制条 / 故障注入 / 延时设置）
  if (sub.startsWith('/control/')) {
    recordControl(input, role)
    if (sub === '/control/delay') {
      if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
      defaultDelayMs = clampDelay(body.delayMs ?? query.delayMs ?? query.setDelay)
      return { status: 0, msg: 'ok', data: { delayMs: defaultDelayMs } }
    }
    if (sub === '/control/scenario') {
      if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
      const next = String(body.scenario || '') as OrderCenterScenario
      if (!SCENARIOS.includes(next)) {
        return { status: 4004, msg: '不支持的 Mock 场景' }
      }
      orderMock.setScenario(next)
      currentScenario = next
      return { status: 0, msg: 'ok', data: { scenario: next } }
    }
    if (sub === '/control/reset') {
      if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
      resetProMock()
      return { status: 0, msg: 'ok', data: { reset: true } }
    }
    if (sub === '/control/requests') {
      if (method !== 'GET') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
      return { status: 0, msg: 'ok', data: { items: proMockRequestLog() } }
    }
    return jsonRaw(404, { status: 404, msg: '未注册的 Pro Mock 控制端点' })
  }

  // 演示对标基准资源网关（/api/pro-mock/benchmark/*，同享 currentScenario 全局场景与单次 mockScenario 覆盖）
  if (sub === '/scene' || sub.startsWith('/scene/')) {
    return handleSceneMock({ method, subPath: sub, query, body, headers: input.headers }) || jsonRaw(404, { code: 404, message: '未实现的场景 Mock 接口', success: false })
  }

  if (sub === '/benchmark' || sub.startsWith('/benchmark/')) {
    return handleBenchmarkMock({ method, pathname, query, body }, { globalScenario: currentScenario })
  }

  // 后台壳与菜单 Schema 下发（模拟 LCDP 服务端按角色/外观配置下发纯 JSON Schema，前端只需 schemaUrl 拉取）
  if (sub === '/bootstrap') {
    if (method !== 'GET') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    const bootstrapRole = query.role === 'viewer' ? 'viewer' : 'admin'
    const cfg = buildProDemoBootstrapConfig({
      role: bootstrapRole,
      loginLayout: parseLoginLayout(query.loginLayout),
    })
    return {
      status: 0,
      msg: 'ok',
      data: {
        schema: {
          ...cfg,
          pages: annotatePagesWithMenuAccess(cfg.pages),
        },
      },
    }
  }

  // 认证端点
  if (sub.startsWith('/auth/')) {
    if (sub === '/auth/subject') {
      if (method !== 'GET') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
      const sessionRole = normalizeMenuRbacRole(query.role || body.role)
      const rawPages = buildProDemoBootstrapConfig({ role: sessionRole === 'viewer' ? 'viewer' : 'admin' }).pages
      return {
        status: 0,
        msg: 'ok',
        data: buildMenuAccessSubject(rawPages, sessionRole),
      }
    }
    const reply = handleProAuth({ method, subPath: sub, query, body })
    if (reply) return reply
    return jsonRaw(404, { status: 404, msg: '未注册的 Pro Mock 认证端点' })
  }

  // 菜单 / 订单 / 管理报表网关（复用已迁入文档站的订单中心 Mock 引擎）
  if (sub === '/menu' || sub === '/order-center/menu') {
    if (method !== 'GET') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    return callOrderGateway(method, '/api/order-center/menu', input, role)
  }

  if (sub === '/orders' || sub === '/admin-report') {
    if (method !== 'GET') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    if (sub === '/admin-report') {
      const rawPages = buildProDemoBootstrapConfig({ role: 'admin' }).pages
      const reportRole = normalizeMenuRbacRole(query.role)
      return callOrderGateway(method, '/api/admin-report', input, reportRole === 'viewer' ? 'viewer' : 'admin', isMenuCodeGranted(rawPages, reportRole, 'menu:/reports'))
    }
    return callOrderGateway(method, `/api${sub}`, input, role)
  }

  const approveMatch = /^\/orders\/([^/]+)\/approve$/.exec(sub)
  if (approveMatch) {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    return callOrderGateway(method, `/api${sub}`, input, role)
  }

  // 未命中直接 404：绝不 fallthrough 到 extras.ts 或其它 mock 兜底
  return jsonRaw(404, { status: 404, msg: `未实现的 Pro Mock：${method} ${pathname}` })
}

/** 计算 `/api/pro-mock/` 本次请求应等待的毫秒数（不含原有 `waitMockDelay` 已处理的 `waitSeconds`/`delay`）。 */
export function proMockDelayMsFor(input: { pathname: string; query?: Record<string, string | undefined> }): number {
  const pathname = String(input.pathname || '')
  if (pathname !== '/api/pro-mock' && !pathname.startsWith('/api/pro-mock/')) return 0
  const query = input.query || {}
  if (query.delayMs !== undefined) return clampDelay(query.delayMs)
  if (query.setDelay !== undefined) return clampDelay(query.setDelay)
  // 低码平台页面 Schema 按需接口模拟真实网络耗时（便于稳定呈现顶部加载进度条，可用 delayMs 覆盖）
  if (pathname.startsWith('/api/pro-mock/scene/page-schema')) return 180
  return defaultDelayMs
}

export async function waitProMockDelay(input: { pathname: string; query?: Record<string, string | undefined> }): Promise<void> {
  const ms = proMockDelayMsFor(input)
  if (ms > 0) {
    await new Promise((resolve) => setTimeout(resolve, ms))
  }
}

export function resetProMock(): void {
  orderMock = createOrderCenterMock({ enableApprove: true })
  defaultDelayMs = 0
  currentScenario = 'normal'
  customControlLog = []
  resetProAuthLog()
  resetProFirstLogin()
  resetBenchmarkMock()
  resetSceneMock()
}

/** 脱敏请求日志汇总（白名单 query 与去敏 body 字段，绝不包含 password/token 值）。 */
export function proMockRequestLog(): Array<OrderCenterMockRequestRecord | Record<string, unknown>> {
  const items: Array<OrderCenterMockRequestRecord | Record<string, unknown>> = [
    ...orderMock.snapshotRequests(),
    ...proAuthLogSnapshot().map((r) => ({ method: r.method, path: r.path, role: r.role, bodyFields: r.bodyFields })),
    ...benchmarkLogSnapshotForGlobal(),
    ...customControlLog.map((r) => ({ ...r })),
  ]
  return items
}
