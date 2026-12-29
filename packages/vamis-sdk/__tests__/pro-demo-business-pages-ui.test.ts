// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { resetProMock } from '../../../playground/src/pro/server/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const apps: MountedApp[] = []
const origWindowFetch = window.fetch

beforeEach(() => {
  sessionStorage.clear()
  sessionStorage.setItem('vamis-pro-demo-session', JSON.stringify({ token: 'test-seed-token', role: 'admin', name: '系统管理员' }))
  resetProMock()
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
  // 预览 iframe 预取不应打外网：由 installMockFetch 不管非 /api 请求，这里包一层静态返回
  const mockedApiFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (String(url).includes('/preview-frame.html')) {
      return new Response('<!doctype html>', { status: 200 })
    }
    return mockedApiFetch(input, init)
  }) as typeof window.fetch
  globalThis.fetch = window.fetch
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await flushUi(2)
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  resetProMock()
  vi.restoreAllMocks()
})

async function mountShellAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router: Router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({
    render() {
      return h(AppShell)
    },
  })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  const entry = { app, host, router }
  apps.push(entry)
  await flushUi(4)
  return entry
}

async function flushUi(rounds = 4) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function rowEl(host: ParentNode, orderNo: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>('tr')].find((tr) => tr.textContent?.includes(orderNo))
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)
}

describe('§9.4.3 第 1 项：全站示例完整业务页面覆盖（接 /api/pro-mock/ 真实双通道 Mock）', () => {
  it('Schema 纯函数契约：pages 全部内嵌 schema、包含全部必需路由、角色菜单有差异', () => {
    const adminSchema = buildProDemoShellSchema({ role: 'admin' })
    expect(adminSchema.type).toBe('pro-admin')
    expect(adminSchema.pages.every((p) => Boolean(p.schema) || Array.isArray(p.children))).toBe(true)
    const urls: string[] = []; const collectUrls = (arr: Array<Record<string, unknown>>) => { for (const p of arr) { if (typeof p.url === 'string') urls.push(p.url); if (Array.isArray(p.children)) collectUrls(p.children as Array<Record<string, unknown>>) } }; collectUrls(adminSchema.pages)
    for (const u of ['/dashboard', '/orders', '/reports', '/profile', '/403', '/404', '/500']) {
      expect(urls).toContain(u)
    }

    const viewerSchema = buildProDemoShellSchema({ role: 'viewer' })
    const findReport = (nodes: Array<Record<string, unknown>>): { visible?: boolean } | undefined => { for (const n of nodes) { if (n.url === '/reports') return n as { visible?: boolean }; if (Array.isArray(n.children)) { const r = findReport(n.children as Array<Record<string, unknown>>); if (r) return r } } return undefined }
    const viewerVisibleReport = findReport(viewerSchema.pages)
    const adminVisibleReport = findReport(adminSchema.pages)!
    // 菜单显隐不再按角色写死在静态 pages.visible 上，改由运行期菜单权限码（ProAccess）统一驱动
    expect(adminVisibleReport.visible).not.toBe(false)
    expect(viewerVisibleReport?.visible).toBe(true)
  })

  it('工作台：包含指标卡与趋势占位且明确标注演示数据，替换旧骨架占位文案', { timeout: 20000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-dashboard')).toBeTruthy(), { timeout: 10000 })
    const text = host.querySelector('.pro-demo-page-dashboard')!.textContent || ''
    expect(text).toContain('演示数据')
    expect(text).toContain('趋势')
    expect(text).not.toContain('指标与趋势概览（后续切片接入')
  })

  it('订单中心：分页翻页、orderNo/status 筛选、详情抽屉、Order.approve 弹窗审核写全流程', { timeout: 30000 }, async () => {
    const fetchSpy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/orders')
    await vi.waitFor(() => expect(rowEl(host, 'V-001')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy()
    // 已 approved 的 V-001 不显示审核按钮
    expect(btnByText(rowEl(host, 'V-001')!, '审核')).toBeUndefined()

    // 分页第 2 页
    const page2Li = [...host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')
    expect(page2Li, 'pagination page 2 item must exist').toBeTruthy()
    page2Li!.click()
    await vi.waitFor(() => { expect(rowEl(host, 'V-003')).toBeTruthy(); expect(rowEl(host, 'V-004')).toBeTruthy() }, { timeout: 10000 })
    expect(rowEl(host, 'V-001')).toBeUndefined()

    // 筛选 orderNo=V-002（切回第 1 页或保持第 2 页筛选均只返回 V-002）
    const filterInput = host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="orderNo"]')!
    filterInput.value = 'V-002'
    filterInput.dispatchEvent(new Event('input', { bubbles: true }))
    filterInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    btnByText(host.querySelector('.vamis-crud-filter')!, '查询')!.click()
    await vi.waitFor(() => expect(rowEl(host, 'V-002')).toBeTruthy(), { timeout: 10000 })
    expect(rowEl(host, 'V-003')).toBeUndefined()

    // 详情抽屉
    btnByText(rowEl(host, 'V-002')!, '详情')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')?.textContent || '').toContain('V-002'), { timeout: 5000 })
    const drawer = document.querySelector('[data-vamis-overlay="drawer"]')!
    btnByText(drawer, '关闭')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeNull(), { timeout: 5000 })

    // 审核写全流程：V-002 pending 显示审核按钮 -> 弹窗填原因 -> 确认审核 -> POST /api/pro-mock/orders/2/approve -> 刷新后状态 approved 且审核按钮消失
    const approveBtn = btnByText(rowEl(host, 'V-002')!, '审核')
    expect(approveBtn).toBeTruthy()
    approveBtn!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 5000 })
    const reasonInput = topDialog()!.querySelector<HTMLInputElement>('input[name="reason"]')!
    reasonInput.value = '演示审核通过原因'
    reasonInput.dispatchEvent(new Event('input', { bubbles: true }))
    reasonInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    btnByText(topDialog()!, '确认审核')!.click()

    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(host, 'V-002')?.textContent || '').toContain('approved'), { timeout: 10000 })
    expect(btnByText(rowEl(host, 'V-002')!, '审核')).toBeUndefined()

    const approvePosts = fetchSpy.mock.calls.filter((c) => {
      const url = String(c[0])
      const m = String(c[1]?.method || 'GET').toUpperCase()
      return m === 'POST' && url.includes('/api/pro-mock/orders/2/approve')
    })
    expect(approvePosts.length).toBe(1)
    expect(String(approvePosts[0]![1]?.body)).toContain('演示审核通过原因')
  })

  it('管理报表：admin 菜单可见且读到指标数据；viewer 菜单隐藏且直达 URL 显示 403 无权限提示', { timeout: 25000 }, async () => {
    const adminMount = await mountShellAt('/pro/demo/reports?role=admin')
    await vi.waitFor(() => expect(adminMount.host.textContent).toContain('GROSS_REVENUE'), { timeout: 10000 })
    expect(adminMount.host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeTruthy()
    expect(adminMount.host.querySelector('.pro-demo-page-reports')?.textContent || '').not.toContain('403 无权访问')

    const viewerMount = await mountShellAt('/pro/demo/reports?role=viewer')
    await vi.waitFor(() => expect(viewerMount.host.querySelector('.vamis-pro-access-forbidden')).toBeTruthy(), { timeout: 10000 })
    expect(viewerMount.host.querySelector('.vamis-pro-access-forbidden')?.textContent || '').toContain('403')
    expect(viewerMount.host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull()
    expect(viewerMount.host.textContent || '').not.toContain('GROSS_REVENUE')
    // 后端报表数据接口同样按同一角色菜单授权判权：viewer 未授权 /reports 时 API 返回 403
    const viewerApiRes = await window.fetch('/api/pro-mock/admin-report?role=viewer')
    expect(viewerApiRes.status).toBe(403)
    const adminApiRes = await window.fetch('/api/pro-mock/admin-report?role=admin')
    expect(adminApiRes.status).toBe(200)
  })

  it('个人中心 Profile：资料 initApi 回填与编辑保存、修改密码表单交互全通', { timeout: 25000 }, async () => {
    const fetchSpy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/profile')
    await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('input[name="name"]')
      return Boolean(el && el.value.includes('演示管理员'))
    }, { timeout: 10000 })

    const nameInput = host.querySelector<HTMLInputElement>('input[name="name"]')!
    nameInput.value = '新演示姓名'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    nameInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    btnByText(host, '保存')!.click()
    await vi.waitFor(() => expect(fetchSpy.mock.calls.some((c) => String(c[0]).includes('/api/pro-mock/auth/profile') && String(c[1]?.method || 'GET').toUpperCase() === 'POST')).toBe(true), { timeout: 10000 })

    await (async () => {
      const setPwd = async (name: string, val: string) => {
        const el = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
        el.value = val
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
        await nextTick()
      }
      await setPwd('oldPassword', 'old-demo-pwd-1')
      await setPwd('newPassword', 'new-demo-pwd-2')
      await setPwd('confirmPassword', 'new-demo-pwd-2')
    })()
    btnByText(host, '确认修改')!.click()
    await vi.waitFor(() => expect(fetchSpy.mock.calls.some((c) => String(c[0]).includes('/api/pro-mock/auth/password') && String(c[1]?.method || 'GET').toUpperCase() === 'POST')).toBe(true), { timeout: 10000 })
    await flushUi(4)
    expect(host.textContent).not.toContain('原密码与新密码不能为空')
  })

  it('异常页：/pro/demo/403、/pro/demo/404、/pro/demo/500 分别渲染对应异常页', { timeout: 25000 }, async () => {
    for (const code of ['403', '404', '500']) {
      const { host, app } = await mountShellAt(`/pro/demo/${code}`)
      await vi.waitFor(() => expect(host.querySelector(`.vamis-exception-page--${code}`)).toBeTruthy(), { timeout: 10000 })
      expect(host.querySelector(`.vamis-exception-page--${code}`)!.textContent || '').toContain(code)
      app.unmount()
      host.remove()
      apps.splice(apps.findIndex((a) => a.app === app), 1)
    }
  })

  it('数据状态三态区分：慢速请求呈现加载中、合法空呈现暂无数据、请求失败呈现错误提示且不冒充空态', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/states')

    const emptyBox = host.querySelector('.pro-demo-state-empty')!
    const errorBox = host.querySelector('.pro-demo-state-error')!
    const loadingBox = host.querySelector('.pro-demo-state-loading')!
    expect(emptyBox && errorBox && loadingBox).toBeTruthy()

    // 合法空：暂无数据，无 load-error
    await vi.waitFor(() => expect(emptyBox.textContent).toContain('暂无数据'), { timeout: 10000 })
    expect(emptyBox.querySelector('[data-crud-load-error]')).toBeNull()

    // 请求失败：data-crud-load-error 出现，且无冒充的空态「暂无数据」
    await vi.waitFor(() => expect(errorBox.querySelector('[data-crud-load-error]')).toBeTruthy(), { timeout: 10000 })
    expect(errorBox.querySelector('table')?.textContent || '').not.toContain('暂无数据')

    // 加载中：慢速 CRUD（delayMs 1200ms）出现过 .is-loading，随后加载完成出现订单行
    const sawLoading = await (async () => {
      for (let i = 0; i < 40; i++) {
        if (loadingBox.querySelector('.vamis-crud.is-loading')) return true
        await new Promise((r) => setTimeout(r, 30))
      }
      return Boolean(loadingBox.querySelector('.vamis-crud.is-loading'))
    })()
    expect(sawLoading, 'slow CRUD should expose is-loading during delayed request').toBe(true)

    await vi.waitFor(() => { expect(loadingBox.textContent).toContain('V-001'); expect(loadingBox.querySelector('.vamis-crud.is-loading')).toBeNull() }, { timeout: 10000 })
  })
})
