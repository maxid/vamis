import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleMockApi, isMockRaw } from '../../../playground/src/mock/handler'
import { mockApiPlugin } from '../../../playground/src/mock/plugin'
import { installMockFetch } from '../../../playground/src/mock/install'
import {
  handleProMock,
  proMockDelayMsFor,
  proMockRequestLog,
  resetProMock,
} from '../../../playground/src/pro/server/handler'

const proSources = import.meta.glob('../../vamis-pro/src/**/*.{ts,vue}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

interface ChannelReply {
  httpStatus: number
  contentType: string
  bodyText: string
  nextCalled?: boolean
}

async function viaDevMiddleware(pathWithQuery: string, method = 'GET', bodyObj?: unknown): Promise<ChannelReply> {
  const plugin = mockApiPlugin() as unknown as { configureServer: (s: unknown) => void }
  let mw: ((req: unknown, res: unknown, next: () => void) => Promise<void>) | undefined
  plugin.configureServer({
    middlewares: {
      use(fn: (req: unknown, res: unknown, next: () => void) => Promise<void>) {
        mw = fn
      },
    },
    ssrLoadModule(id: string) {
      expect(id).toBe('/src/pro/server/handler.ts')
      return import('../../../playground/src/pro/server/handler')
    },
  })
  expect(mw).toBeTruthy()
  const bodyText = bodyObj !== undefined ? JSON.stringify(bodyObj) : ''
  const req = {
    method,
    url: pathWithQuery,
    async *[Symbol.asyncIterator]() {
      if (bodyText) yield Buffer.from(bodyText, 'utf8')
    },
  }
  const headers: Record<string, string> = {}
  let statusCode = 200
  let out = ''
  const next = vi.fn()
  const res = {
    statusCode: 200,
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = String(v)
    },
    end(chunk?: string) {
      out = chunk ?? ''
    },
  }
  // statusCode 赋值在普通对象属性上
  await mw!(req, res as never, next)
  statusCode = res.statusCode
  return { httpStatus: statusCode, contentType: headers['content-type'] || '', bodyText: out, nextCalled: next.mock.calls.length > 0 }
}

const origWindowFetch = window.fetch

async function viaInstallFetch(pathWithQuery: string, init?: RequestInit): Promise<{ reply: ChannelReply; origCalls: number }> {
  const origSpy = vi.fn(async () => new Response('SHOULD_NOT_HIT_REAL_NETWORK', { status: 200 }))
  window.fetch = origSpy as unknown as typeof window.fetch
  try {
    installMockFetch()
    const res = await window.fetch(pathWithQuery, init)
    const headers: Record<string, string> = {}
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v
    })
    return {
      reply: {
        httpStatus: res.status,
        contentType: headers['content-type'] || '',
        bodyText: await res.text(),
      },
      origCalls: origSpy.mock.calls.length,
    }
  } finally {
    window.fetch = origWindowFetch
  }
}

describe('§9.4.4 文档站配套双通道 Mock（/api/pro-mock/ 前缀）', () => {
  beforeEach(() => {
    resetProMock()
  })

  afterEach(() => {
    window.fetch = origWindowFetch
    resetProMock()
  })

  it('Mock 业务实现集中于 playground/src/pro/server（不在 src/mock 与 vamis-pro），vamis-pro/src 无 Mock、不导出 Mock 且不反向 import playground', () => {
    const keys = Object.keys(proSources)
    expect(keys.length).toBeGreaterThan(5)
    for (const [file, src] of Object.entries(proSources)) {
      expect(file, `unexpected src/mock file: ${file}`).not.toMatch(/src\/mock/)
      expect(src, `${file} must not reference playground`).not.toContain('playground')
      expect(src, `${file} must not contain handleProMock`).not.toContain('handleProMock')
    }
  })

  it('handleProMock 直接调用：未命中返回 404、已注册路径错误方法返回 405，绝不 fallthrough 到 extras', async () => {
    const miss = handleProMock({ method: 'GET', pathname: '/api/pro-mock/no-such-endpoint', query: {}, body: {} })
    expect(isMockRaw(miss) ? miss.httpStatus : (miss as { status: number }).status).toBe(404)

    // extras 中存在 /api/mock2/options/matrix，拼到 pro-mock 下绝不命中 extras
    const underPrefix = await viaDevMiddleware('/api/pro-mock/options/matrix')
    expect(underPrefix.nextCalled).toBe(false)
    expect(underPrefix.httpStatus).toBe(404)

    const wrongMethod = handleProMock({ method: 'DELETE', pathname: '/api/pro-mock/orders', query: {}, body: {} })
    expect(isMockRaw(wrongMethod) && wrongMethod.httpStatus).toBe(405)

    // 原有非 pro-mock 路径 extras 与默认 mock 完全不受影响
    const orig = handleMockApi({ method: 'GET', pathname: '/api/mock2/options/matrix', query: {}, body: {} })
    expect(isMockRaw(orig)).toBe(false)
    expect((orig as { status: number }).status).toBe(0)
  })

  it('通道 A（dev 中间件 mock/plugin.ts）命中 /api/pro-mock/ 且不调用 next()，普通查询双页数据正确', async () => {
    const p1 = await viaDevMiddleware('/api/pro-mock/orders?role=admin&page=1&perPage=2')
    expect(p1.nextCalled).toBe(false)
    expect(p1.httpStatus).toBe(200)
    expect(p1.contentType).toContain('application/json')
    const j1 = JSON.parse(p1.bodyText)
    expect(j1.status).toBe(0)
    expect(j1.data.items).toHaveLength(2)
    expect(j1.data.total).toBeGreaterThanOrEqual(4)

    const p2 = await viaDevMiddleware('/api/pro-mock/orders?role=admin&page=2&perPage=2')
    const j2 = JSON.parse(p2.bodyText)
    expect(j2.data.items).toHaveLength(2)
    const nos1 = j1.data.items.map((r: { orderNo: string }) => r.orderNo)
    const nos2 = j2.data.items.map((r: { orderNo: string }) => r.orderNo)
    expect(nos1.some((n: string) => nos2.includes(n))).toBe(false)

    const miss = await viaDevMiddleware('/api/pro-mock/unknown-endpoint')
    expect(miss.nextCalled).toBe(false)
    expect(miss.httpStatus).toBe(404)

    // 非 pro-mock 的原有 mock 不受干扰
    const legacy = await viaDevMiddleware('/api/mock2/options/matrix')
    expect(legacy.nextCalled).toBe(false)
    expect(legacy.httpStatus).toBe(200)
    expect(JSON.parse(legacy.bodyText).status).toBe(0)
  })

  it('通道 B（生产 installMockFetch）命中 /api/pro-mock/ 且 0 次真实网络外发，纯静态部署可用', async () => {
    const res = await viaInstallFetch('/api/pro-mock/orders?role=viewer&page=1&perPage=2')
    expect(res.origCalls).toBe(0)
    expect(res.reply.httpStatus).toBe(200)
    expect(res.reply.contentType).toContain('application/json')
    const data = JSON.parse(res.reply.bodyText)
    expect(data.status).toBe(0)
    expect(data.data.items.length).toBe(2)
    expect(data.data.total).toBeGreaterThanOrEqual(4)

    const miss = await viaInstallFetch('/api/pro-mock/does-not-exist')
    expect(miss.origCalls).toBe(0)
    expect(miss.reply.httpStatus).toBe(404)
  })

  it('角色权限差异：admin 可见管理报表且可审核写，viewer 管理报表 403 且审核写 403（后端强制，非前端按钮隐藏）', async () => {
    const adminReport = await viaInstallFetch('/api/pro-mock/admin-report?role=admin')
    expect(adminReport.reply.httpStatus).toBe(200)
    expect(JSON.parse(adminReport.reply.bodyText).status).toBe(0)

    const viewerReport = await viaInstallFetch('/api/pro-mock/admin-report?role=viewer')
    expect(viewerReport.reply.httpStatus).toBe(403)

    const menuAdmin = JSON.parse((await viaInstallFetch('/api/pro-mock/menu?role=admin')).reply.bodyText)
    const menuViewer = JSON.parse((await viaInstallFetch('/api/pro-mock/menu?role=viewer')).reply.bodyText)
    expect(JSON.stringify(menuAdmin.data)).not.toEqual(JSON.stringify(menuViewer.data))

    // 取一条 pending 订单
    const list = JSON.parse((await viaInstallFetch('/api/pro-mock/orders?role=admin&status=pending&perPage=1')).reply.bodyText)
    const row = list.data.items[0]

    const viewerApprove = await viaInstallFetch(
      `/api/pro-mock/orders/${row.id}/approve?role=viewer`,
      { method: 'POST', body: JSON.stringify({ version: row.version }) },
    )
    expect(viewerApprove.reply.httpStatus).toBe(403)
    expect(viewerApprove.origCalls).toBe(0)

    const adminApprove = await viaInstallFetch(
      `/api/pro-mock/orders/${row.id}/approve?role=admin`,
      { method: 'POST', body: JSON.stringify({ version: row.version }) },
    )
    expect(adminApprove.reply.httpStatus).toBe(200)
    expect(JSON.parse(adminApprove.reply.bodyText).status).toBe(0)

    // 再次以旧 version 提交：版本/状态冲突
    const conflict = await viaInstallFetch(
      `/api/pro-mock/orders/${row.id}/approve?role=admin`,
      { method: 'POST', body: JSON.stringify({ version: row.version }) },
    )
    expect(JSON.parse(conflict.reply.bodyText).status).toBe(409)
  })

  it('setDelay 与延时查询参数在两个通道同时生效，reset 后恢复零延时', async () => {
    expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: { delayMs: '30' } })).toBe(30)
    expect(proMockDelayMsFor({ pathname: '/api/other', query: { delayMs: '999' } })).toBe(0)

    const start = Date.now()
    await viaInstallFetch('/api/pro-mock/orders?delayMs=30')
    expect(Date.now() - start).toBeGreaterThanOrEqual(25)

    // 控制端点设置全局延时
    const setRes = await viaInstallFetch('/api/pro-mock/control/delay', {
      method: 'POST',
      body: JSON.stringify({ delayMs: 40 }),
    })
    expect(JSON.parse(setRes.reply.bodyText).status).toBe(0)
    expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: {} })).toBe(40)
    const t2 = Date.now()
    await viaDevMiddleware('/api/pro-mock/orders')
    expect(Date.now() - t2).toBeGreaterThanOrEqual(35)

    await viaDevMiddleware('/api/pro-mock/control/reset', 'POST')
    expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: {} })).toBe(0)
  })

  it('业务失败 / 500 HTML / 401 / 403 / 版本冲突在 dev 中间件与生产 fetch 双通道返回一致的真实状态与内容类型', async () => {
    const cases: Array<{ scenario: string; method: string; path: string; body?: Record<string, unknown>; check: (r: ChannelReply) => void }> = [
      {
        scenario: 'businessError',
        method: 'GET',
        path: '/api/pro-mock/orders?role=admin',
        check: (r) => {
          expect(r.httpStatus).toBe(200)
          expect(JSON.parse(r.bodyText).status).not.toBe(0)
        },
      },
      {
        scenario: 'fail500',
        method: 'GET',
        path: '/api/pro-mock/orders?role=admin',
        check: (r) => {
          expect(r.httpStatus).toBe(500)
          expect(r.contentType).toContain('text/html')
          expect(r.bodyText).toContain('<html>')
        },
      },
      {
        scenario: 'unauthorized401',
        method: 'GET',
        path: '/api/pro-mock/orders?role=admin',
        check: (r) => {
          expect(r.httpStatus).toBe(401)
        },
      },
      {
        scenario: 'forbidden403',
        method: 'GET',
        path: '/api/pro-mock/orders?role=admin',
        check: (r) => {
          expect(r.httpStatus).toBe(403)
        },
      },
      {
        scenario: 'writeConflict',
        method: 'POST',
        path: '/api/pro-mock/orders/2/approve?role=admin',
        body: { version: 1 },
        check: (r) => {
          expect(JSON.parse(r.bodyText).status).toBe(409)
        },
      },
    ]

    for (const c of cases) {
      resetProMock()
      await viaInstallFetch('/api/pro-mock/control/scenario', {
        method: 'POST',
        body: JSON.stringify({ scenario: c.scenario }),
      })
      const prodRes = (await viaInstallFetch(c.path, {
        method: c.method,
        ...(c.body ? { body: JSON.stringify(c.body) } : {}),
      })).reply
      c.check(prodRes)

      // dev 中间件通道：直接设置 scenario（不经 reset）
      await viaDevMiddleware('/api/pro-mock/control/scenario', 'POST', { scenario: c.scenario })
      const devRes = await viaDevMiddleware(c.path, c.method, c.body)
      expect(devRes.nextCalled).toBe(false)
      c.check(devRes)
    }
  })

  it('请求日志脱敏不记凭据（password/token/secret 不出现），无 fex / amis.example 非 Vamis 自称', async () => {
    const PLAIN_PWD = 'PlainSecretPwd!7721'
    const PLAIN_TOKEN = 'tok_secret_99887766'
    await viaInstallFetch('/api/pro-mock/auth/password?role=admin', {
      method: 'POST',
      body: JSON.stringify({ oldPassword: PLAIN_PWD, newPassword: 'AnotherPass!1', token: PLAIN_TOKEN }),
    })
    await viaInstallFetch('/api/pro-mock/orders?role=admin&page=1&token=querySecretToken123')
    const logText = JSON.stringify(proMockRequestLog())
    expect(logText).not.toContain(PLAIN_PWD)
    expect(logText).not.toContain(PLAIN_TOKEN)
    expect(logText).not.toContain('querySecretToken123')
    expect(logText).not.toContain('AnotherPass!1')
    expect(logText).not.toContain('fex')
    expect(logText.toLowerCase()).not.toContain('amis.example')

    // 认证端点基本闭环：正确口令登录成功、错误口令业务失败、角色 profile 返回权限投影
    const loginOk = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'demo-admin-pwd' }),
    })).reply.bodyText)
    expect(loginOk.status).toBe(0)
    expect(loginOk.data.role).toBe('admin')
    expect(loginOk.data.token).toBeTruthy()
    expect(loginOk.data.firstLogin).toBe(true)

    const firstPasswordOk = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/first-password', {
      method: 'POST',
      body: JSON.stringify({ account: 'admin', newPassword: 'demo-new-pwd', confirmPassword: 'demo-new-pwd' }),
    })).reply.bodyText)
    expect(firstPasswordOk.status).toBe(0)
    expect(firstPasswordOk.data.ok).toBe(true)

    const loginAfter = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'demo-admin-pwd' }),
    })).reply.bodyText)
    expect(loginAfter.data.firstLogin).toBe(false)

    const firstPasswordAgain = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/first-password', {
      method: 'POST',
      body: JSON.stringify({ account: 'admin', newPassword: 'x', confirmPassword: 'x' }),
    })).reply.bodyText)
    expect(firstPasswordAgain.status).toBe(4007)

    const loginClientDone = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: 'viewer',
        password: 'demo-viewer-pwd',
        firstLoginCompletedViewer: true,
      }),
    })).reply.bodyText)
    expect(loginClientDone.data.firstLogin).toBe(false)

    const loginBad = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'wrong-pwd' }),
    })).reply.bodyText)
    expect(loginBad.status).not.toBe(0)

    const profileViewer = JSON.parse((await viaInstallFetch('/api/pro-mock/auth/profile?role=viewer')).reply.bodyText)
    expect(profileViewer.data.canApproveOrder).toBe(false)
    expect(profileViewer.data.canViewAdminReport).toBe(false)
  })

  it('Schema 下发接口 GET /api/pro-mock/bootstrap 返回纯 JSON 并携带菜单权限规则（运行期按角色权限码裁剪）；非 GET 返回 405', async () => {
    const adminRes = handleProMock({ method: 'GET', pathname: '/api/pro-mock/bootstrap', query: { role: 'admin', loginLayout: 'split' }, body: {} }) as { status: number; data: { schema: Record<string, unknown> } }
    expect(adminRes.status).toBe(0)
    const adminSchema = adminRes.data.schema as { type: string; pages: Array<Record<string, unknown>> }
    expect(adminSchema.type).toBe('pro-admin')
    expect(JSON.parse(JSON.stringify(adminSchema))).toEqual(adminSchema)
    const findReports = (items: Array<Record<string, unknown>>): Record<string, unknown> | undefined => {
      for (const it of items) {
        if (it.url === '/reports') return it
        if (Array.isArray(it.children)) {
          const hit = findReports(it.children as Array<Record<string, unknown>>)
          if (hit) return hit
        }
      }
      return undefined
    }
    // 生产级 RBAC：静态 pages 不再按角色写死 visible，而是携带菜单权限码规则 access.codes，由壳 ProAccess 按 subjectApi 运行期裁剪
    expect(findReports(adminSchema.pages)?.visible).toBe(true)
    expect((findReports(adminSchema.pages)?.access as { codes: string[] } | undefined)?.codes).toEqual(['menu:/reports'])

    const viewerRes = handleProMock({ method: 'GET', pathname: '/api/pro-mock/bootstrap', query: { role: 'viewer' }, body: {} }) as { data: { schema: { pages: Array<Record<string, unknown>> } } }
    expect(findReports(viewerRes.data.schema.pages)?.visible).toBe(true)
    expect((findReports(viewerRes.data.schema.pages)?.access as { codes: string[] } | undefined)?.codes).toEqual(['menu:/reports'])
    const viewerSubject = handleProMock({ method: 'GET', pathname: '/api/pro-mock/auth/subject', query: { role: 'viewer' }, body: {} }) as { status: number; data: { codes: string[] } }
    const adminSubject = handleProMock({ method: 'GET', pathname: '/api/pro-mock/auth/subject', query: { role: 'admin' }, body: {} }) as { status: number; data: { codes: string[] } }
    expect(viewerSubject.data.codes).not.toContain('menu:/reports')
    expect(adminSubject.data.codes).toContain('menu:/reports')

    // 三通道之 dev 中间件通道真实 HTTP 取到同一份 bootstrap（同源权限规则一致）
    const viaDev = await viaDevMiddleware('/api/pro-mock/bootstrap?role=viewer')
    expect(viaDev.nextCalled).toBe(false)
    const body = JSON.parse(viaDev.bodyText) as { status: number; data: { schema: { pages: Array<Record<string, unknown>> } } }
    expect(body.status).toBe(0)
    expect((findReports(body.data.schema.pages)?.access as { codes: string[] } | undefined)?.codes).toEqual(['menu:/reports'])

    const wrongMethod = handleProMock({ method: 'POST', pathname: '/api/pro-mock/bootstrap', query: {}, body: {} })
    expect(isMockRaw(wrongMethod) && wrongMethod.httpStatus).toBe(405)
  })
})
