// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'
import { proDemoLocaleZhCN } from '../../../playground/src/pro/locales/zh-CN'
import { proDemoLocaleEnUS } from '../../../playground/src/pro/locales/en-US'
import '../../../playground/src/register-pro-locales'
import { resetChartRuntimeLoader, setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const BASE = '/api/pro-mock/benchmark'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

function seedSession(role: 'admin' | 'viewer' = 'admin') {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      token: role === 'admin' ? 'test-seed-token' : 'test-viewer-token',
      role,
      name: role === 'admin' ? '系统管理员' : '访客用户',
    }),
  )
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  seedSession('admin')
  resetProMock()
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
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
  await unmountAll()
  resetChartRuntimeLoader()
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  resetProMock()
  vi.restoreAllMocks()
})

async function unmountAll() {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
}

async function mountShellAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router: Router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({ render() { return h(AppShell) } })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  const entry = { app, host, router }
  apps.push(entry)
  await flushUi(5)
  return entry
}

async function flushUi(rounds = 4) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

async function apiJson(path: string, method = 'GET', body?: Record<string, unknown>) {
  const res = await window.fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let parsed: Record<string, any> = {}
  try {
    parsed = JSON.parse(text) as Record<string, any>
  } catch {
    parsed = { raw: text }
  }
  return { httpStatus: res.status, body: parsed }
}

async function benchmarkWriteLog(pathIncludes?: string): Promise<Array<Record<string, any>>> {
  const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
  const items = payload.data?.items || []
  return pathIncludes ? items.filter((it) => String(it.path).includes(pathIncludes)) : items
}

async function setGlobalScenario(scenario: string) {
  const r = await apiJson('/api/pro-mock/control/scenario', 'POST', { scenario })
  expect(r.body.status).toBe(0)
}

async function setNamedInput(root: ParentNode, name: string, value: string) {
  const input =
    root.querySelector<HTMLInputElement>(`input[name="${name}"]`) ||
    root.querySelector<HTMLInputElement>(`[data-name="${name}"] input:not([type="checkbox"]):not([type="radio"])`)
  expect(input, `input ${name} must exist`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  input!.dispatchEvent(new Event('change', { bubbles: true }))
  await flushUi(2)
}

function namedInputValue(root: ParentNode, name: string): string {
  const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`) ||
    root.querySelector<HTMLInputElement>(`[data-name="${name}"] input:not([type="checkbox"])`) ||
    root.querySelector<HTMLInputElement>(`[data-name="${name}"] textarea`)
  return input?.value ?? ''
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)
}

async function clickBtnByText(root: ParentNode, text: string) {
  const btn = btnByText(root, text)
  expect(btn, `button with exact text "${text}" must exist`).toBeTruthy()
  btn!.click()
  await flushUi(3)
}

async function clickButtonMatching(root: ParentNode, pattern: RegExp) {
  const btn = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => pattern.test((b.textContent || '').trim()))
  expect(btn, `button matching ${pattern} must exist`).toBeTruthy()
  btn!.click()
  await flushUi(3)
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

function rowEl(root: ParentNode, text: string): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>('tr')].find((tr) => tr.textContent?.includes(text))
}

async function chooseSelectOption(container: ParentNode, optionLabel: string) {
  const trigger = container.querySelector<HTMLElement>('.vamis-select__input')
  expect(trigger, 'select trigger must exist').toBeTruthy()
  trigger!.click()
  await vi.waitFor(() => {
    const items = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
    expect(items.some((el) => el.textContent?.trim() === optionLabel)).toBe(true)
  }, { timeout: 8000 })
  const item = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
    .find((el) => el.textContent?.trim() === optionLabel)!
  item.click()
  await flushUi(4)
}

async function chooseSelectField(root: ParentNode, fieldName: string, optionLabel: string) {
  const wrapper = root.querySelector<HTMLElement>(`[data-name="${fieldName}"]`)
  expect(wrapper, `field wrapper ${fieldName} must exist`).toBeTruthy()
  await chooseSelectOption(wrapper!, optionLabel)
}

async function clickTab(root: ParentNode, title: string) {
  const link = [...root.querySelectorAll<HTMLElement>('.vamis-tabs__link')].find((el) => (el.textContent || '').trim() === title)
  expect(link, `tab "${title}" must exist`).toBeTruthy()
  link!.click()
  await flushUi(4)
}

function requestUrlsMatching(spy: { mock: { calls: unknown[][] } }, part: string, method?: string): string[] {
  return (spy.mock.calls as Array<[unknown, RequestInit?]>).filter(([u, init]) => {
    if (!String(u).includes(part)) return false
    if (method && String(init?.method || 'GET').toUpperCase() !== method) return false
    return true
  }).map(([u]) => String(u))
}

function makeChartRuntime() {
  const instances: Array<Record<string, any>> = []
  const runtime = {
    init(el: HTMLElement) {
      const inst: Record<string, any> = {
        el,
        option: null as any,
        handlers: {} as Record<string, (p: unknown) => void>,
        setOption(opt: unknown) { inst.option = opt },
        dispose() { inst.disposed = true },
        resize() {},
        off() {},
        on(ev: string, fn: (p: unknown) => void) { inst.handlers[ev] = fn },
        dispatchAction() {},
        showLoading() {},
        hideLoading() {},
      }
      instances.push(inst)
      return inst
    },
    registerTheme() {},
    registerMap() {},
  }
  return { runtime, instances }
}

describe('D-B1 演示对标：Mock 网关、页面纯 Schema 配方、菜单与词包', () => {
  it('结构守卫：pages 纯 JSON 往返、新路由齐全、词包键集严格一致、Mock 信封与场景单次覆盖', () => {
    expect(Object.keys(proDemoLocaleZhCN).sort()).toEqual(Object.keys(proDemoLocaleEnUS).sort())
    for (const role of ['admin', 'viewer'] as const) {
      const shell = buildProDemoShellSchema({ role })
      expect(shell.pages.every((p) => Boolean(p.schema) || Array.isArray(p.children))).toBe(true)
      expect(JSON.parse(JSON.stringify(shell))).toEqual(shell)
      const urls: string[] = []
      const walk = (nodes: Array<Record<string, any>>) => {
        for (const n of nodes) {
          if (typeof n.url === 'string') urls.push(n.url)
          if (Array.isArray(n.children)) walk(n.children)
        }
      }
      walk(shell.pages)
      for (const u of [
        '/dashboard', '/orders', '/reports', '/profile', '/403', '/404', '/500',
        '/form-basic', '/form-step', '/form-advanced', '/form-validation',
        '/list-advanced', '/crud-general', '/list-cards', '/tree-master',
        '/detail-basic', '/detail-advanced/:orderNo', '/result-flow',
        '/access-lab', '/menu-visibility', '/restricted-demo',
        '/system/dict', '/system/role-menu', '/blocks-lab', '/calendar',
        '/register', '/register-result', '/hidden-direct', '/detail-param/:id',
      ]) {
        expect(urls, `${role} pages should include ${u}`).toContain(u)
      }
      const findByUrl = (arr: Array<Record<string, any>>, url: string): Record<string, any> | undefined => {
        for (const n of arr) {
          if (n.url === url) return n
          if (Array.isArray(n.children)) {
            const hit = findByUrl(n.children, url)
            if (hit) return hit
          }
        }
        return undefined
      }
      // /reports 菜单显隐由运行期 ProAccess 权限码决定，静态 pages.visible 默认 true
      expect(findByUrl(shell.pages, '/reports')!.visible).not.toBe(false)
      expect(findByUrl(shell.pages, '/restricted-demo')!.visible).not.toBe(false)
      expect(findByUrl(shell.pages, '/register')).toMatchObject({ bare: true, visible: false })
      expect(findByUrl(shell.pages, '/register-result')).toMatchObject({ bare: true, visible: false })
    }

    // 同步纯内存网关：乐观锁、非 id 主键、脱敏日志与场景单次覆盖自动恢复
    handleProMock({ method: 'GET', pathname: `${BASE}/items`, query: { page: '1', perPage: '5' }, body: {} })
    const detail = handleProMock({ method: 'GET', pathname: `${BASE}/items/item-1`, query: {}, body: {} }) as { data: Record<string, any> }
    expect(detail.data.version).toBe(1)
    const badVer = handleProMock({ method: 'POST', pathname: `${BASE}/items/item-1`, query: { role: 'admin' }, body: { version: 99, title: 'X' } }) as { status: number; msg: string }
    expect(badVer.status).toBe(409)
    const okUpd = handleProMock({ method: 'POST', pathname: `${BASE}/items/item-1`, query: { role: 'admin' }, body: { version: 1, title: 'Y' } }) as { status: number; data: Record<string, any> }
    expect(okUpd.status).toBe(0)
    expect(okUpd.data.version).toBe(2)
    const overrideFail = handleProMock({ method: 'GET', pathname: `${BASE}/items`, query: { mockScenario: 'fail500' }, body: {} }) as { __raw?: boolean; httpStatus?: number }
    expect(overrideFail.httpStatus).toBe(500)
    const afterOverride = handleProMock({ method: 'GET', pathname: `${BASE}/items`, query: { perPage: '2' }, body: {} }) as { status: number; data: { items: unknown[] } }
    expect(afterOverride.status).toBe(0)
    expect(afterOverride.data.items.length).toBe(2)
    handleProMock({ method: 'POST', pathname: `${BASE}/register`, query: {}, body: { username: 'logtest01', phone: '13900001111', password: 'SecretPwd99', confirmPassword: 'SecretPwd99', smsCode: '246810' } })
    const logRes = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: {}, body: {} }) as { data: { items: Array<Record<string, any>> } }
    expect(JSON.stringify(logRes)).not.toContain('SecretPwd99')
    const viewerWrite = handleProMock({ method: 'POST', pathname: `${BASE}/items`, query: { role: 'viewer' }, body: { title: 'viewer写入' } }) as { __raw?: boolean; httpStatus?: number }
    expect(viewerWrite.httpStatus).toBe(403)

    // Wave 2 Block 与登录过期探针契约（精确路径、body、响应结构与错误 msg 位置）
    const adminPages = buildProDemoShellSchema({ role: 'admin' }).pages as Array<Record<string, any>>
    const findNode = (nodes: Array<Record<string, any>>, pred: (n: Record<string, any>) => boolean): Record<string, any> | undefined => {
      for (const n of nodes) {
        if (pred(n)) return n
        if (Array.isArray(n.children)) {
          const hit = findNode(n.children, pred)
          if (hit) return hit
        }
      }
      return undefined
    }
    const blocksPage = findNode(adminPages, (n) => n.url === '/blocks-lab')!
    const collectTypes = (node: unknown, out: Array<Record<string, any>> = []): Array<Record<string, any>> => {
      if (Array.isArray(node)) {
        for (const item of node) collectTypes(item, out)
      } else if (node && typeof node === 'object') {
        const rec = node as Record<string, any>
        if (typeof rec.type === 'string' && rec.type.startsWith('demo-')) out.push(rec)
        for (const v of Object.values(rec)) collectTypes(v, out)
      }
      return out
    }
    const blockNodes = collectTypes(blocksPage.schema)
    const thresholdNode = blockNodes.find((n) => n.type === 'demo-threshold-matrix')!
    expect(thresholdNode).toMatchObject({ id: 'thresholdMatrix', name: 'thresholds', required: true, maxItems: 5, props: { max: 100, unit: '%' } })
    const pipelineNode = blockNodes.find((n) => n.type === 'demo-pipeline-board')!
    expect(pipelineNode.props).toEqual({
      sourceUrl: `${BASE}/blocks/pipeline`,
      moveUrl: `${BASE}/blocks/pipeline/move`,
    })

    const pipeOk = handleProMock({ method: 'POST', pathname: `${BASE}/blocks/pipeline/move`, query: { role: 'admin' }, body: { id: 'pipe-1', fromStage: 'lead', toStage: 'negotiate' } }) as { status: number; data: { card: { stage: string } } }
    expect(pipeOk.status).toBe(0)
    expect(pipeOk.data.card.stage).toBe('negotiate')
    const pipeViewer = handleProMock({ method: 'POST', pathname: `${BASE}/blocks/pipeline/move`, query: { role: 'viewer' }, body: { id: 'pipe-2', fromStage: 'lead', toStage: 'won' } }) as { status: number; msg: string }
    expect(pipeViewer.status).toBe(403)
    expect(pipeViewer.msg).toContain('无权移动')
    const pipeLocked = handleProMock({ method: 'POST', pathname: `${BASE}/blocks/pipeline/move`, query: { role: 'admin' }, body: { id: 'pipe-4', fromStage: 'negotiate', toStage: 'won' } }) as { status: number; msg: string }
    expect(pipeLocked.status).toBe(403)
    const pipeForce = handleProMock({ method: 'POST', pathname: `${BASE}/blocks/pipeline/move`, query: { role: 'admin' }, body: { id: 'pipe-3', fromStage: 'negotiate', toStage: 'won', forceFail: true } }) as { status: number; msg: string }
    expect(pipeForce.status).toBe(7)

    const probeNormal = handleProMock({ method: 'GET', pathname: `${BASE}/expired-probe`, query: {}, body: {} }) as { status: number; data: { ok: boolean } }
    expect(probeNormal.status).toBe(0)
    expect(probeNormal.data.ok).toBe(true)
    const probe401 = handleProMock({ method: 'GET', pathname: `${BASE}/expired-probe`, query: { mockScenario: 'unauthorized401' }, body: {} }) as { httpStatus: number }
    expect(probe401.httpStatus).toBe(401)
    resetProMock()
  })

  it('未登录 /register 直达不被踢登录：密码不一致 0 请求、验证码倒计时禁用、成功跳 register-result 显示账号并返回登录', { timeout: 40000 }, async () => {
    sessionStorage.clear()
    const spy = vi.spyOn(window, 'fetch')
    const { host, router } = await mountShellAt('/pro/demo/register')
    await vi.waitFor(() => expect(host.querySelector('.pro-page-register')).toBeTruthy(), { timeout: 10000 })
    expect(window.location.pathname).toBe('/pro/demo/register')
    expect(router.currentRoute.value.path).toBe('/pro/demo/register')

    await setNamedInput(host, 'username', 'demo_new01')
    await setNamedInput(host, 'phone', '13912345678')
    await setNamedInput(host, 'password', 'DemoPass123')
    await setNamedInput(host, 'confirmPassword', 'DemoPass999')
    await setNamedInput(host, 'smsCode', '246810')
    await clickBtnByText(host, '提交注册')
    await flushUi(3)
    expect(requestUrlsMatching(spy, `${BASE}/register`, 'POST').length).toBe(0)
    expect(host.querySelector('.register-form')?.textContent || '').toContain('两次输入的密码不一致')

    await setNamedInput(host, 'confirmPassword', 'DemoPass123')
    const smsBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '获取验证码')!
    expect(smsBtn).toBeTruthy()
    smsBtn.click()
    await vi.waitFor(() => {
      const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => /后重发/.test(b.textContent || ''))
      expect(btn?.disabled).toBe(true)
    }, { timeout: 8000 })

    await clickBtnByText(host, '提交注册')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/register-result'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.pro-page-register-result')?.textContent || '').toContain('demo_new01'), { timeout: 10000 })
    expect(requestUrlsMatching(spy, `${BASE}/register`, 'POST').length).toBe(1)

    await clickBtnByText(host, '返回登录')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/login'), { timeout: 10000 })
    expect(host.textContent).not.toContain('ProDemo.')
  })

  it('/dashboard：保留类名、演示数据、趋势与角色 GROSS_REVENUE，原生折线/柱状/饼图渲染及饼图点击联动、切工作台', { timeout: 40000 }, async () => {
    const fake = makeChartRuntime()
    setChartRuntimeLoader(async () => fake.runtime as never)
    try {
      const { host } = await mountShellAt('/pro/demo/dashboard')
      await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-dashboard')).toBeTruthy(), { timeout: 10000 })
      await vi.waitFor(() => {
        const text = host.querySelector('.pro-demo-page-dashboard')!.textContent || ''
        expect(text).toContain('演示数据')
        expect(text).toContain('趋势')
        expect(text).toContain('GROSS_REVENUE')
      }, { timeout: 10000 })
      expect(host.querySelector('.pro-demo-page-dashboard')?.textContent || '').not.toContain('ProDemo.')

      await vi.waitFor(() => {
        const types = fake.instances.map((i) => i.option?.series?.[0]?.type)
        expect(types).toEqual(expect.arrayContaining(['line', 'bar', 'pie']))
      }, { timeout: 10000 })
      const pie = fake.instances.find((i) => i.option?.series?.[0]?.type === 'pie')!
      expect(Array.isArray(pie.option.series[0].data)).toBe(true)
      expect(pie.option.series[0].data.length).toBeGreaterThan(0)
      expect(typeof pie.handlers.click).toBe('function')
      pie.handlers.click({ name: '网络设备', value: 26, seriesType: 'pie', componentType: 'series' })
      await vi.waitFor(() => expect(host.querySelector('.pie-selected-tpl')?.textContent || '').toContain('网络设备'), { timeout: 5000 })

      const tabsRoot = host.querySelector('.dashboard-benchmark-tabs')!
      await clickTab(tabsRoot, '工作台')
      await vi.waitFor(() => {
        expect(tabsRoot.textContent || '').toContain('通用资产 CRUD')
        expect(tabsRoot.textContent || '').toContain('字典资产状态完成同步')
      }, { timeout: 10000 })

      await unmountAll()
      seedSession('admin')
      await mountShellAt('/pro/demo/dashboard?role=viewer')
      const viewerDash = await vi.waitFor(() => {
        const el = document.querySelector('.pro-demo-page-dashboard')
        expect(el).toBeTruthy()
        return el!
      }, { timeout: 10000 })
      expect(viewerDash.textContent || '').not.toContain('GROSS_REVENUE')
    } finally {
      resetChartRuntimeLoader()
    }
  })

  it('/crud-general 新建取消 0 请求、确认创建成功刷新且不污染列表 URL', { timeout: 40000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/crud-general')
    const crudEl = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.benchmark-general-crud')
      expect(el && rowEl(el, 'AST-1001')).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    await clickBtnByText(crudEl, '新建资产')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await setNamedInput(topDialog()!, 'title', '取消的新建设备')
    await clickBtnByText(topDialog()!, '取消')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })
    expect(await benchmarkWriteLog(BASE)).toHaveLength(0)

    await clickBtnByText(crudEl, '新建资产')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await setNamedInput(topDialog()!, 'code', 'AST-NEW-99')
    await setNamedInput(topDialog()!, 'title', '新建资产条目乙')
    await clickBtnByText(topDialog()!, '确认新建')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(crudEl, 'AST-NEW-99')?.textContent || '').toContain('新建资产条目乙'), { timeout: 10000 })

    const createLogs = await benchmarkWriteLog(`${BASE}/items`)
    expect(createLogs.some((r) => r.path === `${BASE}/items` && r.body.title === '新建资产条目乙')).toBe(true)
    const listUrls = requestUrlsMatching(spy, `${BASE}/items?`, 'GET')
    expect(listUrls.length).toBeGreaterThan(1)
    for (const u of listUrls) {
      expect(u).not.toContain('新建资产条目')
      expect(u).not.toContain('category=')
      expect(u).not.toContain('amount=')
    }
    expect(window.location.search).not.toContain('category=')
  })

  it('/crud-general 编辑行值回填、version 乐观锁 409 冲突保留输入、重开拿新版本保存成功', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-general')
    const crudEl = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.benchmark-general-crud')
      expect(el && rowEl(el, 'AST-1001')).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    const r1 = rowEl(crudEl, 'AST-1001')!
    const titleInputSel = 'input[name="title"]'
    await clickBtnByText(r1, '编辑')
    await vi.waitFor(() => expect(topDialog()?.querySelector(titleInputSel)).toBeTruthy(), { timeout: 8000 })
    const beforeInput = topDialog()!.querySelector<HTMLInputElement>(titleInputSel)!
    expect(beforeInput.value).toBe('边缘计算节点-01')

    // 弹窗打开期间直接调 mock 写接口把该行 version 推高到 2
    const bump = await apiJson(`${BASE}/items/item-1?role=admin`, 'POST', { version: 1, amount: 7777 })
    expect(bump.body.status).toBe(0)
    expect(bump.body.data.version).toBe(2)

    await setNamedInput(topDialog()!, 'title', '冲突下尝试保存的新标题')
    await clickBtnByText(topDialog()!, '保存修改')
    await flushUi(5)
    expect(topDialog()).toBeTruthy()
    expect(topDialog()!.querySelector<HTMLInputElement>(titleInputSel)!.value).toBe('冲突下尝试保存的新标题')
    await vi.waitFor(() => expect(document.body.textContent || '').toContain('数据已被他人修改'), { timeout: 8000 })

    await clickBtnByText(topDialog()!, '取消')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })

    await clickBtnByText(rowEl(crudEl, 'AST-1001')!, '编辑')
    await vi.waitFor(() => expect(topDialog()?.querySelector(titleInputSel)).toBeTruthy(), { timeout: 8000 })
    // 编辑弹窗 initApi 拉取最新行（含刚被推高到 2 的 version）回填
    await flushUi(8)
    expect(topDialog()!.querySelector<HTMLInputElement>(titleInputSel)!.value).toBe('边缘计算节点-01')
    await setNamedInput(topDialog()!, 'title', '并发冲突后成功保存')
    await clickBtnByText(topDialog()!, '保存修改')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(crudEl, 'AST-1001')?.textContent || '').toContain('并发冲突后成功保存'), { timeout: 10000 })
    const after = await apiJson(`${BASE}/items/item-1`)
    expect(after.body.data.version).toBe(3)
  })

  it('/crud-general 删除二次确认取消 0 请求与确认 1 请求、单飞连点与 writeFail500 保留输入、非 id 主键精确作用', { timeout: 45000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-general')
    const crudEl = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.benchmark-general-crud')
      expect(el && rowEl(el, 'AST-1003')).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    await clickBtnByText(rowEl(crudEl, 'AST-1003')!, '删除')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await clickBtnByText(topDialog()!, '取消')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })
    expect(await benchmarkWriteLog('/delete')).toHaveLength(0)
    expect(rowEl(crudEl, 'AST-1003')).toBeTruthy()

    await clickBtnByText(rowEl(crudEl, 'AST-1003')!, '删除')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await clickBtnByText(topDialog()!, '确认删除')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(crudEl, 'AST-1003')).toBeUndefined(), { timeout: 10000 })
    expect((await benchmarkWriteLog('/delete')).length).toBe(1)

    // 全局 writeFail500 注入：连点两次提交只发 1 个请求且输入保留，恢复后重试成功
    try {
      await setGlobalScenario('writeFail500')
      await clickBtnByText(rowEl(crudEl, 'AST-1005')!, '编辑')
      await vi.waitFor(() => expect(topDialog()?.querySelector('input[name="title"]')).toBeTruthy(), { timeout: 8000 })
      await setNamedInput(topDialog()!, 'title', '500失败仍保留的标题')
      const saveBtn = btnByText(topDialog()!, '保存修改')!
      saveBtn.click()
      saveBtn.click()
      await flushUi(8)
      await vi.waitFor(() => {
        const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
        const posts = (payload.data?.items || []).filter((p) => p.path === `${BASE}/items/item-5`)
        expect(posts.length).toBe(1)
      }, { timeout: 10000, interval: 50 })
      expect(topDialog()).toBeTruthy()
      expect(topDialog()!.querySelector<HTMLInputElement>('input[name="title"]')!.value).toBe('500失败仍保留的标题')
    } finally {
      await setGlobalScenario('normal')
    }
    await clickBtnByText(topDialog()!, '保存修改')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(crudEl, 'AST-1005')?.textContent || '').toContain('500失败仍保留的标题'), { timeout: 10000 })

    // 非 id 主键区：按 code 改名只动 AST-1001 不动同前缀 AST-1002
    const codeCrud = host.querySelector<HTMLElement>('.benchmark-code-crud')!
    await clickBtnByText(rowEl(codeCrud, 'AST-1001')!, '按code改名')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await setNamedInput(topDialog()!, 'title', '编码主键改名结果')
    await clickBtnByText(topDialog()!, '按编码保存')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(codeCrud, 'AST-1001')?.textContent || '').toContain('编码主键改名结果'), { timeout: 10000 })
    expect(rowEl(codeCrud, 'AST-1002')?.textContent || '').toContain('核心交换机-02')

    await clickBtnByText(rowEl(codeCrud, 'AST-1006')!, '按code删除')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await clickBtnByText(topDialog()!, '确认按编码删除')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(codeCrud, 'AST-1006')).toBeUndefined(), { timeout: 10000 })
    expect(rowEl(codeCrud, 'AST-1005')).toBeTruthy()
  })

  it('/tree-master 翻第 2 页后点部门树节点重置 page=1 并带 deptId，「全部部门」清空恢复', { timeout: 30000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/tree-master')
    const crudEl = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.benchmark-tree-master-crud')
      expect(el && rowEl(el, 'AST-1001')).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    const page2 = [...crudEl.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')
    expect(page2).toBeTruthy()
    page2!.click()
    await vi.waitFor(() => {
      expect(requestUrlsMatching(spy, `${BASE}/items?`, 'GET').some((u) => u.includes('page=2'))).toBe(true)
    }, { timeout: 10000 })

    const treeBox = host.querySelector('.tree-master-dept-input')!
    const label = [...treeBox.querySelectorAll<HTMLElement>('.vamis-tree__label')].find((el) => el.textContent?.includes('Vamis 研发中心'))!
    expect(label).toBeTruthy()
    label.querySelector<HTMLElement>('.vamis-tree__content')!.click()

    await vi.waitFor(() => {
      const urls = requestUrlsMatching(spy, `${BASE}/items?`, 'GET')
      expect(urls.some((u) => u.includes('deptId=d-dev') && u.includes('page=1'))).toBe(true)
    }, { timeout: 10000 })
    await flushUi(3)
    const crudRows = [...crudEl.querySelectorAll('tbody tr')]
    expect(crudRows.length).toBeGreaterThan(0)
    for (const tr of crudRows) {
      const t = tr.textContent || ''
      expect(t.includes('d-dev-web') || t.includes('d-dev-platform')).toBe(true)
    }

    await clickBtnByText(host.querySelector('.pro-page-tree-master')!, '全部部门')
    await vi.waitFor(() => {
      const urls = requestUrlsMatching(spy, `${BASE}/items?`, 'GET')
      const last = urls[urls.length - 1] || ''
      expect(last).toContain('page=1')
      expect(new URL(last, window.location.origin).searchParams.get('deptId') || '').toBe('')
    }, { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(crudEl, 'AST-1001')).toBeTruthy(), { timeout: 10000 })
  })

  it('/detail-advanced/:orderNo 深链直达、Tab 懒加载使初始日志 0 请求、切 Tab 拉日志 timeline 与关联明细 CRUD', { timeout: 30000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host, router } = await mountShellAt('/pro/demo/detail-advanced/PO-2026-0007')
    await vi.waitFor(() => expect(host.querySelector('.detail-summary-order-no')?.textContent || '').toContain('PO-2026-0007'), { timeout: 10000 })
    expect(window.location.pathname).toBe('/pro/demo/detail-advanced/PO-2026-0007')
    expect(router.currentRoute.value.path).toBe('/pro/demo/detail-advanced/PO-2026-0007')
    expect(requestUrlsMatching(spy, `${BASE}/audit-logs`).length).toBe(0)

    await clickTab(host.querySelector('.detail-advanced-tabs')!, '操作日志')
    await vi.waitFor(() => expect(requestUrlsMatching(spy, `${BASE}/audit-logs`).length).toBeGreaterThan(0), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.detail-audit-timeline')?.textContent || '').toContain('创建单据'), { timeout: 10000 })

    await clickTab(host.querySelector('.detail-advanced-tabs')!, '关联明细')
    await vi.waitFor(() => expect(host.querySelector('.detail-related-crud')?.textContent || '').toContain('AST-'), { timeout: 10000 })
  })

  it('/access-lab 行级 ownerId 与外层 simUserId 比较并随切换对调、角色与权限码控制显隐禁用', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/access-lab')
    await vi.waitFor(() => expect(rowEl(host.querySelector('.acl-row-table')!, 'DOC-MINE')).toBeTruthy(), { timeout: 10000 })

    const mineBtn = () => btnByText(rowEl(host.querySelector('.acl-row-table')!, 'DOC-MINE')!, '编辑单据')!
    const otherBtn = () => btnByText(rowEl(host.querySelector('.acl-row-table')!, 'DOC-OTHER')!, '编辑单据')!
    expect(mineBtn().disabled).toBe(false)
    expect(otherBtn().disabled).toBe(true)
    expect(rowEl(host.querySelector('.acl-row-table')!, 'DOC-MINE')!.textContent).toContain('本人单据可编辑')
    expect(rowEl(host.querySelector('.acl-row-table')!, 'DOC-OTHER')!.textContent).toContain('他人单据只读')

    await setNamedInput(host, 'simUserId', 'u-999')
    await vi.waitFor(() => {
      expect(mineBtn().disabled).toBe(true)
      expect(otherBtn().disabled).toBe(false)
    }, { timeout: 8000 })
    expect(rowEl(host.querySelector('.acl-row-table')!, 'DOC-MINE')!.textContent).toContain('他人单据只读')

    expect(btnByText(host, '仅 admin 可见按钮')).toBeTruthy()
    expect(btnByText(host, '角色控制禁用按钮')!.disabled).toBe(false)
    await chooseSelectField(host, 'simRole', 'viewer（访客）')
    await vi.waitFor(() => {
      expect(btnByText(host, '仅 admin 可见按钮')).toBeUndefined()
      expect(btnByText(host, '角色控制禁用按钮')!.disabled).toBe(true)
    }, { timeout: 8000 })

    expect(btnByText(host, '权限码控制编辑按钮')!.disabled).toBe(false)
    await chooseSelectField(host, 'simCodeOrderEdit', '无权限码（no）')
    await vi.waitFor(() => {
      expect(btnByText(host, '权限码控制编辑按钮')!.disabled).toBe(true)
      expect(host.querySelector('.acl-code-state')?.textContent || '').toContain('未授权')
    }, { timeout: 8000 })
  })

  it('/system/dict 字典编辑保存后同页下拉与 mapping 标签及跨页远程字典标签同步更新', { timeout: 45000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/system/dict')
    await vi.waitFor(() => {
      expect(rowEl(host.querySelector('.dict-items-crud')!, 'enabled')).toBeTruthy()
      expect(host.querySelector('.map-probe-enabled')?.textContent || '').toBe('启用')
    }, { timeout: 10000 })
    expect(host.querySelector('.dict-source-select')?.textContent || '').toContain('启用')
    expect(host.querySelector('.dict-version-tpl')?.textContent || '').toContain('v1')

    await clickBtnByText(rowEl(host.querySelector('.dict-items-crud')!, 'enabled')!, '编辑字典项')
    await vi.waitFor(() => expect(topDialog()?.querySelector('input[name="label"]')).toBeTruthy(), { timeout: 8000 })
    await setNamedInput(topDialog()!, 'label', '在用资产')
    await clickBtnByText(topDialog()!, '保存字典项修改')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })

    await vi.waitFor(() => {
      expect(host.querySelector('.map-probe-enabled')?.textContent || '').toBe('在用资产')
      expect(host.querySelector('.dict-version-tpl')?.textContent || '').toContain('v2')
    }, { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.dict-source-select')?.textContent || '').toContain('在用资产'), { timeout: 10000 })

    // 打开下拉验证 popover 选项 label 也是最新文案
    host.querySelector<HTMLElement>('.dict-source-select .vamis-select__input')!.click()
    await vi.waitFor(() => {
      const labels = [...document.querySelectorAll('.vamis-select__popover .vamis-select__item')].map((el) => el.textContent?.trim())
      expect(labels).toContain('在用资产')
    }, { timeout: 8000 })
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    expect(requestUrlsMatching(spy, `${BASE}/dict-options`).length).toBeGreaterThanOrEqual(2)

    // 跨页验证：跳到 /list-advanced，状态 mapping source 拉取同一字典接口显示新 label
    await clickBtnByText(host, '去高级列表验证远程字典标签')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/list-advanced'), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(document, 'AST-1001')?.textContent || '').toContain('在用资产'), { timeout: 10000 })
  })

  it('/system/role-menu 权限树与左侧导航同源：勾选保存当前角色后左侧导航实时隐藏并在恢复授权后重现', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/system/role-menu')
    await vi.waitFor(() => {
      const box = host.querySelector('.role-menu-input-tree')
      expect(box).toBeTruthy()
      expect(box!.querySelectorAll('[role="checkbox"]').length).toBeGreaterThan(5)
    }, { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.role-menu-preview-summary')?.textContent || '').toContain('通用增删改查'), { timeout: 10000 })

    // 权限树叶子与左侧导航菜单同源同名：真实左侧存在「管理报表」，权限树中也必须有同名节点
    expect(host.querySelector('.vamis-app__aside [data-app-path="/reports"]')).toBeTruthy()
    const findTreeLabel = (text: string) =>
      [...host.querySelectorAll<HTMLElement>('.role-menu-input-tree .vamis-tree__label')]
        .find((el) => el.querySelector('.vamis-tree__text')?.textContent?.trim() === text)
    expect(findTreeLabel('管理报表')).toBeTruthy()
    expect(findTreeLabel('通用增删改查')).toBeTruthy()
    // 旧假树的「系统管理」分组不再是写死节点，真实分组为「权限与系统」
    expect(findTreeLabel('权限与系统')).toBeTruthy()
    // 权限树节点体现与左侧导航同源的菜单图标（类名渲染 <i>，非 SVG 源码）
    expect(findTreeLabel('管理报表')?.querySelector('.vamis-tree__node-icon i.fa-chart-bar')).toBeTruthy()
    expect(findTreeLabel('通用增删改查')?.querySelector('.vamis-tree__node-icon i')).toBeTruthy()

    // 取消勾选「管理报表」并保存（默认编辑当前登录角色 admin）→ 左侧导航立即隐藏 /reports
    const reportLabel = findTreeLabel('管理报表')!
    reportLabel.querySelector<HTMLElement>('.vamis-tree__check')!.click()
    await flushUi(4)
    await clickBtnByText(host.querySelector('.role-menu-form')!, '保存角色菜单权限')


    await vi.waitFor(() => {
      const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
      const posts = (payload.data?.items || []).filter((p) => String(p.path).includes('/roles/admin/menus'))
      expect(posts.length).toBeGreaterThanOrEqual(1)
      expect(Array.isArray(posts[posts.length - 1]!.body.menuIds)).toBe(true)
      expect(posts[posts.length - 1]!.body.menuIds).not.toContain('menu:/reports')
    }, { timeout: 10000, interval: 60 })

    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/reports"]')).toBeNull(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.role-menu-preview-summary')?.textContent || '').not.toContain('管理报表'), { timeout: 10000 })

    // 恢复授权「管理报表」并保存 → 左侧导航重新出现 /reports
    const reportLabelAfter = findTreeLabel('管理报表')
    expect(reportLabelAfter).toBeTruthy()
    reportLabelAfter!.querySelector<HTMLElement>('.vamis-tree__check')!.click()
    await flushUi(4)
    await clickBtnByText(host.querySelector('.role-menu-form')!, '保存角色菜单权限')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/reports"]')).toBeTruthy(), { timeout: 10000 })
  })

  it('角色菜单授权隔离与跨角色预览：改 manager 不影响 admin，预览切换后左侧导航与 403 同步生效、切回恢复', { timeout: 40000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/system/role-menu')
    await vi.waitFor(() => expect(host.querySelector('.role-menu-preview-summary')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeTruthy(), { timeout: 10000 })

    // 后端直接把 manager 授权收敛为「工作台 + 通用增删改查」（父目录闭包由后端自动补齐）
    await window.fetch('/api/pro-mock/benchmark/roles/manager/menus?role=admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menuIds: ['menu:/dashboard', 'menu:/crud-general'] }),
    })

    // 角色隔离：当前会话是 admin，manager 授权变化不影响 admin 左侧导航
    await flushUi(4)
    expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside [data-app-path="/orders"]')).toBeTruthy()

    // 选择 manager 角色后点击「以所选角色预览左侧导航」
    const form = host.querySelector('.role-menu-form')!
    await chooseSelectField(form, 'role', '部门主管（manager）')
    await flushUi(5)
    const previewBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes('以所选角色预览左侧导航'))!
    expect(previewBtn).toBeTruthy()
    previewBtn.click()

    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/dashboard"]')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/crud-general"]')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeNull(), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path="/orders"]')).toBeNull()
    expect(host.querySelector('.vamis-app__aside [data-app-path="/system/role-menu"]')).toBeNull()
    // 当前仍停在未授权的 /system/role-menu URL，权限复核将其呈现为 403 禁止访问
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-access-forbidden')).toBeTruthy(), { timeout: 10000 })

    // 切回 admin 角色恢复全量菜单
    await router.push('/pro/demo/dashboard?role=admin')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path="/orders"]')).toBeTruthy()
  })

  it('/form-step 跨步校验与数据保持、第三步摘要显示第 1 步值、最终提交生成单号结果', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/form-step')
    await vi.waitFor(() => expect(host.querySelector('input[name="applyTitle"]')).toBeTruthy(), { timeout: 10000 })
    const wizard = host.querySelector('.benchmark-step-wizard')!

    // 空值下一步被第 1 步校验拦截
    await clickBtnByText(wizard.querySelector('.vamis-wizard__footer')!, '下一步')
    await flushUi(3)
    expect(host.querySelector('input[name="ruleName"]')).toBeNull()

    await setNamedInput(wizard, 'applyTitle', '车间设备采购申请')
    await setNamedInput(wizard, 'applicant', '张三')
    await clickBtnByText(wizard.querySelector('.vamis-wizard__footer')!, '下一步')
    await vi.waitFor(() => expect(wizard.querySelector('input[name="ruleName"]')).toBeTruthy(), { timeout: 8000 })

    await setNamedInput(wizard, 'ruleName', '温控阈值规则')
    await clickBtnByText(wizard.querySelector('.vamis-wizard__footer')!, '下一步')
    await vi.waitFor(() => expect(wizard.querySelector('.step-summary-tpl')).toBeTruthy(), { timeout: 8000 })
    const summary = wizard.querySelector('.step-summary-tpl')!.textContent || ''
    expect(summary).toContain('车间设备采购申请')
    expect(summary).toContain('温控阈值规则')

    await clickBtnByText(wizard.querySelector('.vamis-wizard__footer')!, '提交创建')
    await vi.waitFor(() => {
      const text = host.querySelector('.wizard-order-no')?.textContent || ''
      expect(text).toMatch(/WZ-2026-\d+/)
    }, { timeout: 10000 })
  })

  it('/form-advanced visibleOn/requiredOn 联动、明细行增改、writeBusinessError 保留主表与明细输入后重试成功', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/form-advanced')
    await vi.waitFor(() => expect(host.querySelector('input[name="bizTitle"]')).toBeTruthy(), { timeout: 10000 })
    const form = host.querySelector('.benchmark-advanced-form')!
    expect(form.querySelector('input[name="urgentReason"]')).toBeNull()

    await chooseSelectField(form, 'kind', '企业加急')
    await vi.waitFor(() => expect(form.querySelector('input[name="urgentReason"]')).toBeTruthy(), { timeout: 8000 })
    expect(form.querySelector('.urgent-reason-field.is-error, .urgent-reason-field')).toBeTruthy()

    await setNamedInput(form, 'bizTitle', '加急采购主单')
    await setNamedInput(form, 'urgentReason', '客户产线抢修需要加急')

    // 明细加一行并填值
    form.querySelector<HTMLElement>('.vamis-input-table-add')!.click()
    await flushUi(3)
    const rows = [...form.querySelectorAll('.vamis-input-table tbody tr')].filter((tr) => tr.querySelector('input'))
    expect(rows.length).toBeGreaterThanOrEqual(2)
    const lastRow = rows[rows.length - 1]!
    const rowInputs = lastRow.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])')
    rowInputs[0]!.value = '轴承组件B'
    rowInputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    rowInputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
    await flushUi(2)

    // staticOn 查看态切换开关
    const switchInput = form.querySelector<HTMLInputElement>('.vamis-switch__input')!
    switchInput.click()
    await vi.waitFor(() => expect(form.querySelector('input[name="bizTitle"]')).toBeNull(), { timeout: 8000 })
    switchInput.click()
    await vi.waitFor(() => expect(form.querySelector('input[name="bizTitle"]')).toBeTruthy(), { timeout: 8000 })

    try {
      await setGlobalScenario('writeBusinessError')
      await clickBtnByText(form, '保存主从单据')
      await flushUi(6)
      expect((await benchmarkWriteLog(`${BASE}/form-submit`)).length).toBe(1)
      expect(namedInputValue(form, 'bizTitle')).toBe('加急采购主单')
      expect(namedInputValue(form, 'urgentReason')).toBe('客户产线抢修需要加急')
      expect(form.querySelector('.vamis-input-table')).toBeTruthy()
      const lineInputs = [...form.querySelectorAll<HTMLInputElement>('.vamis-input-table tbody tr input')]
        .map((i) => i.value)
      expect(lineInputs).toContain('轴承组件B')
    } finally {
      await setGlobalScenario('normal')
    }

    await clickBtnByText(form, '保存主从单据')
    await vi.waitFor(() => {
      const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
      const posts = (payload.data?.items || []).filter((p) => String(p.path) === `${BASE}/form-submit`)
      expect(posts.length).toBe(2)
      const last = posts[posts.length - 1]!.body
      expect(last.bizTitle).toBe('加急采购主单')
      expect(Array.isArray(last.lines)).toBe(true)
      expect(JSON.stringify(last.lines)).toContain('轴承组件B')
    }, { timeout: 10000, interval: 60 })
  })

  it('/form-validation 底部必填项留空 0 提交且显示文案，填值后数组与格式化字段按真实结构提交', { timeout: 30000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/form-validation')
    await vi.waitFor(() => expect(host.querySelector('input[name="bottomRequired"]')).toBeTruthy(), { timeout: 10000 })
    const form = host.querySelector('.benchmark-validation-form')!

    await clickBtnByText(form, '校验并提交')
    await flushUi(4)
    expect(requestUrlsMatching(spy, `${BASE}/form-submit`, 'POST').length).toBe(0)
    expect(form.textContent || '').toContain('底部必填项不能为空')
    expect(form.querySelector('.vamis-form__error')).toBeTruthy()

    await setNamedInput(form, 'bottomRequired', 'OK88')
    await clickBtnByText(form, '校验并提交')
    await vi.waitFor(() => {
      const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
      const posts = (payload.data?.items || []).filter((p) => String(p.path) === `${BASE}/form-submit`)
      expect(posts.length).toBe(1)
      const body = posts[0]!.body
      expect(body.bottomRequired).toBe('OK88')
      expect(Array.isArray(body.tags)).toBe(true)
      expect(body.tags).toEqual(expect.arrayContaining(['vamis', 'pro']))
      expect(body.bizDate).toBe('2026-12-29')
      expect(body.codeText).toBe('BENCH-OK88')
    }, { timeout: 10000, interval: 60 })
  })

  it('/calendar 渲染月历日程、点日期更新选中提示、日程 chip 打开当日弹窗、新增日程 reload service 后出现在日历', { timeout: 35000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/calendar')
    await vi.waitFor(() => expect(host.querySelector('.benchmark-calendar')?.textContent || '').toContain('年终安全策略复盘'), { timeout: 10000 })

    const day15 = [...host.querySelectorAll<HTMLElement>('.benchmark-calendar td')].find((td) => td.querySelector('.vamis-cal-head')?.textContent?.trim() === '15')
    expect(day15).toBeTruthy()
    day15!.click()
    await vi.waitFor(() => expect(host.querySelector('.calendar-selected-day')?.textContent || '').toContain('2026-12-15'), { timeout: 8000 })

    const chip = [...host.querySelectorAll<HTMLElement>('.benchmark-calendar .vamis-cal-chip')].find((el) => el.textContent?.includes('年终安全策略复盘'))!
    expect(chip).toBeTruthy()
    chip.click()
    await vi.waitFor(() => expect(topDialog()?.textContent || '').toContain('年终安全策略复盘'), { timeout: 8000 })
    await clickBtnByText(topDialog()!, '关闭日程')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })

    await clickBtnByText(host.querySelector('.calendar-toolbar-row')!, '新增日程')
    await vi.waitFor(() => expect(topDialog()?.querySelector('input[name="content"]')).toBeTruthy(), { timeout: 8000 })
    await setNamedInput(topDialog()!, 'content', 'Q4 资产复盘专题会')
    await clickBtnByText(topDialog()!, '保存日程事项')
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.benchmark-calendar')?.textContent || '').toContain('Q4 资产复盘专题会'), { timeout: 10000 })
  })

  it('/menu-visibility viewer 下 /restricted-demo 菜单可见且直达显示 403，参数与隐藏 URL 可直达且不进菜单，页内按钮跳转', { timeout: 35000 }, async () => {
    seedSession('viewer')
    const { host } = await mountShellAt('/pro/demo/menu-visibility')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/restricted-demo"]')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path="/reports"]')).toBeNull()
    expect(host.querySelector('.vamis-app__aside [data-app-path*="/detail-param"]')).toBeNull()
    expect(host.querySelector('.vamis-app__aside [data-app-path="/hidden-direct"]')).toBeNull()

    await clickBtnByText(host, 'B：进入受限页面')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/restricted-demo'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-restricted-403')?.textContent || '').toContain('403'), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path="/restricted-demo"]')).toBeTruthy()

    await host.querySelector<HTMLElement>('.vamis-app__nav[data-app-path="/menu-visibility"]')?.click()
    await vi.waitFor(() => expect(host.querySelector('.pro-page-menu-visibility')).toBeTruthy(), { timeout: 10000 })
    await clickBtnByText(host, 'C：进入参数路由详情')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/detail-param/demo-42'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.textContent || '').toContain('demo-42'), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path*="/detail-param"]')).toBeNull()

    await unmountAll()
    await mountShellAt('/pro/demo/hidden-direct')
    await vi.waitFor(() => expect(document.querySelector('.hidden-direct-body')?.textContent || '').toContain('隐藏直达页'), { timeout: 10000 })

    await unmountAll()
    await mountShellAt('/pro/demo/menu-vis-hidden')
    await vi.waitFor(() => expect(document.querySelector('.menu-vis-hidden-body')?.textContent || '').toContain('隐藏'), { timeout: 10000 })
    expect(document.querySelector('.vamis-app__aside [data-app-path="/menu-vis-hidden"]')).toBeNull()
  })

  it('/list-cards 三 Tab 切换对应数据、卡片/列表视图显隐切换与收藏写动作', { timeout: 35000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/list-cards')
    await vi.waitFor(() => expect(host.textContent || '').toContain('低代码组件设计笔记 1'), { timeout: 10000 })
    expect(host.querySelector('.benchmark-article-table-crud')).toBeNull()

    await clickBtnByText(host.querySelector('.article-view-switcher')!, '列表视图')
    await vi.waitFor(() => {
      const tbl = host.querySelector('.benchmark-article-table-crud')
      expect(tbl).toBeTruthy()
      expect(tbl!.textContent || '').toContain('低代码组件设计笔记 1')
    }, { timeout: 10000 })

    await clickBtnByText(host.querySelector('.article-view-switcher')!, '卡片视图')
    await vi.waitFor(() => expect(host.querySelector('.benchmark-article-crud')).toBeTruthy(), { timeout: 8000 })

    await clickTab(host.querySelector('.article-list-tabs')!, '项目（projects）')
    await vi.waitFor(() => {
      expect(requestUrlsMatching(spy, `${BASE}/articles?`).some((u) => u.includes('tab=projects'))).toBe(true)
      expect(host.textContent || '').toContain('企业控制台标杆项目 1')
    }, { timeout: 10000 })

    await clickTab(host.querySelector('.article-list-tabs')!, '应用（applications）')
    await vi.waitFor(() => expect(host.textContent || '').toContain('Vamis 行业应用模板 1'), { timeout: 10000 })

    const favBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent?.trim() === '切换收藏')
    expect(favBtn.length).toBeGreaterThan(0)
    favBtn[favBtn.length - 1]!.click()
    await vi.waitFor(() => expect(requestUrlsMatching(spy, '/toggle-favorite', 'POST').length).toBe(1), { timeout: 10000 })
  })

  it('/list-advanced filter-toggler 收起展开筛选区、status 筛选请求参数与 URL 白名单同步', { timeout: 30000 }, async () => {
    const spy = vi.spyOn(window, 'fetch')
    const { host } = await mountShellAt('/pro/demo/list-advanced')
    await vi.waitFor(() => expect(rowEl(host.querySelector('.benchmark-advanced-crud')!, 'AST-1001')).toBeTruthy(), { timeout: 10000 })
    const crudEl = host.querySelector('.benchmark-advanced-crud')!
    expect(crudEl.querySelector('.vamis-crud-filter')).toBeTruthy()

    // 批量启用二次确认：选中首行 -> 打开批量启用弹窗 -> 确认 -> batch-status 写接口 1 次并 reload
    const firstRowCheck = rowEl(crudEl, 'AST-1001')!.querySelector<HTMLElement>('.vamis-crud-check [role="checkbox"], .vamis-crud-check button, .vamis-crud-check input')!
    expect(firstRowCheck).toBeTruthy()
    firstRowCheck.click()
    await flushUi(3)
    await clickBtnByText(crudEl, '批量启用')
    await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
    await clickBtnByText(topDialog()!, '确认批量启用')
    await vi.waitFor(async () => {
      expect((await benchmarkWriteLog('/batch-status')).length).toBe(1)
    }, { timeout: 10000 })
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })

    // filter-toggler 文本为「筛选」
    await clickBtnByText(crudEl, '筛选')
    await vi.waitFor(() => expect(crudEl.querySelector('.vamis-crud-filter')).toBeNull(), { timeout: 8000 })
    await clickBtnByText(crudEl, '筛选')
    await vi.waitFor(() => expect(crudEl.querySelector('.vamis-crud-filter')).toBeTruthy(), { timeout: 8000 })

    await chooseSelectField(crudEl, 'status', '启用')
    const filterBox = crudEl.querySelector<HTMLElement>('.vamis-crud-filter')!
    const submitBtn = filterBox.querySelector<HTMLButtonElement>('button[type="submit"]') ||
      [...filterBox.querySelectorAll<HTMLButtonElement>('button')].find((b) => /查询|搜索/.test(b.textContent || ''))
    expect(submitBtn).toBeTruthy()
    submitBtn!.click()

    await vi.waitFor(() => {
      const urls = requestUrlsMatching(spy, `${BASE}/items?`, 'GET')
      expect(urls.some((u) => new URL(u, window.location.origin).searchParams.get('status') === 'enabled')).toBe(true)
    }, { timeout: 10000 })
    await vi.waitFor(() => {
      const params = new URL(window.location.href).searchParams
      expect(params.get('status')).toBe('enabled')
      expect(params.get('token')).toBeNull()
      expect(params.get('amount')).toBeNull()
    }, { timeout: 8000 })
  })

  it('/result-flow 成功出现任务号、失败展示原因且输入保留、改参数重新提交成功', { timeout: 35000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/result-flow')
    await vi.waitFor(() => expect(host.querySelector('.benchmark-import-form')).toBeTruthy(), { timeout: 10000 })
    const form = host.querySelector('.benchmark-import-form')!

    await chooseSelectField(form, 'importResult', '模拟部分失败结果')
    await setNamedInput(form, 'fileName', 'batch-retry-demo.csv')
    await clickBtnByText(form, '提交导入')
    await vi.waitFor(() => expect(form.querySelector('.import-fail-result')?.textContent || '').toContain('第 3 行资产编码为空'), { timeout: 10000 })
    expect(namedInputValue(form, 'fileName')).toBe('batch-retry-demo.csv')
    expect(form.querySelector('.import-fail-file')?.textContent || '').toContain('batch-retry-demo.csv')

    await chooseSelectField(form, 'importResult', '模拟成功结果')
    await clickBtnByText(form, '提交导入')
    await vi.waitFor(() => expect(form.querySelector('.import-task-no')?.textContent || '').toMatch(/IMP-2026-\d+/), { timeout: 10000 })
    expect(form.querySelector('.import-task-no')?.textContent || '').toContain('IMP-2026-')
    expect((await benchmarkWriteLog(`${BASE}/import`)).length).toBe(2)

    await clickBtnByText(form, '继续导入')
    await flushUi(3)
    expect(form.querySelector('.import-success-result')).toBeNull()
  })

  it('/detail-basic、/form-basic、/detail-param 直达渲染与自检卡默认折叠无未翻译词包键残留', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/detail-basic')
    await vi.waitFor(() => expect(host.querySelector('.pro-page-detail-basic')?.textContent || '').toContain('PO-2026-0001'), { timeout: 10000 })
    expect(host.querySelector('.pro-page-detail-basic')?.textContent || '').toContain('明细')
    const selfCheck = host.querySelector('.pro-benchmark-self-check')!
    expect(selfCheck).toBeTruthy()
    expect(selfCheck.querySelector('.vamis-collapse__header')?.getAttribute('aria-expanded')).toBe('false')
    expect(selfCheck.querySelector('a.pro-benchmark-competitor-link, a[href^="https://"]')).toBeTruthy()

    await unmountAll()
    await mountShellAt('/pro/demo/form-basic')
    await vi.waitFor(() => expect(document.querySelector('input[name="projectName"]')).toBeTruthy(), { timeout: 10000 })
    await setNamedInput(document, 'projectName', '基础表单验证项目')
    await clickBtnByText(document.querySelector('.benchmark-basic-form')!, '提交保存')
    await vi.waitFor(() => {
      const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
      const posts = (payload.data?.items || []).filter((p) => String(p.path) === `${BASE}/form-submit`)
      expect(posts.some((p) => p.body.projectName === '基础表单验证项目')).toBe(true)
    }, { timeout: 10000, interval: 60 })
    expect(host.textContent || document.body.textContent || '').not.toContain('ProDemo.nav.formBasic')

    // 英文词包实挂：菜单与标题走 ProDemo.* 词包翻译，页面 DOM 无未翻译 key
    await unmountAll()
    await mountShellAt('/pro/demo/form-basic?locale=en-US')
    await vi.waitFor(() => expect(document.querySelector('.pro-page-form-basic')?.textContent || '').toContain('Basic Form Scenario'), { timeout: 10000 })
    const asideText = document.querySelector('.vamis-app__aside')?.textContent || ''
    expect(asideText).toContain('Form Scenarios')
    expect(document.querySelector('.pro-page-form-basic')?.textContent || '').not.toContain('ProDemo.')
  })
})
