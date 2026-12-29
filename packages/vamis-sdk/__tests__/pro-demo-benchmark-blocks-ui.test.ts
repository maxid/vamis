// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, resolveRenderer, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import {
  thresholdMatrixBlock,
  THRESHOLD_DEFAULT_ROWS,
} from '../../../playground/src/pro/blocks'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const BASE = '/api/pro-mock/benchmark'
const THRESHOLD_SAVE = `${BASE}/blocks/thresholds`
const PIPELINE_URL = `${BASE}/blocks/pipeline`
const PIPELINE_MOVE_URL = `${BASE}/blocks/pipeline/move`

const apps: MountedApp[] = []
const cleanups: Array<() => void> = []
const origWindowFetch = window.fetch
const fetchCalls: Array<{ url: string; method: string }> = []

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.lang = 'zh-CN'
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'test-seed-token', role: 'admin', name: '系统管理员' }))
  resetProMock()
  fetchCalls.length = 0
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
  const mockedApiFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (String(url).includes('/preview-frame.html')) {
      return new Response('<!doctype html>', { status: 200 })
    }
    fetchCalls.push({ url: String(url), method: String(init?.method || 'GET').toUpperCase() })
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
  while (cleanups.length) cleanups.pop()?.()
  document.body.querySelectorAll('[data-vamis-overlay], .vamis-overlay-host, .vamis-toast-host').forEach((el) => el.remove())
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
  const app = createApp({ render() { return h(AppShell) } })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  const entry = { app, host, router }
  apps.push(entry)
  await flushUi(5)
  return entry
}

function mountRootView(options: { schema: unknown; data?: PlainObject; renderers?: Record<string, unknown>; env?: Record<string, unknown> }) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp({
    setup() {
      return () =>
        h(VamisRoot as Component, {
          schema: options.schema,
          data: options.data || {},
          renderers: options.renderers,
          env: options.env,
        })
    },
  })
  app.use(createPinia())
  app.mount(host)
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    app.unmount()
    host.remove()
    const idx = cleanups.indexOf(dispose)
    if (idx >= 0) cleanups.splice(idx, 1)
  }
  cleanups.push(dispose)
  return { host, unmount: dispose }
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)
}

async function clickBtnByText(root: ParentNode, text: string) {
  const btn = btnByText(root, text)
  expect(btn, `button "${text}" must exist`).toBeTruthy()
  btn!.click()
  await flushUi(3)
}

async function setInputValue(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await flushUi(2)
}

function thresholdWriteRequests() {
  const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { pathPrefix: THRESHOLD_SAVE }, body: {} }) as {
    data?: { items?: Array<{ method: string; body: Record<string, unknown> }> }
  }
  return (payload.data?.items || []).filter((r) => r.method !== 'GET')
}

describe('线 C 宿主自定义 Block：线内编辑 / 动作 / 悲观写看板 / C10 局部隔离 / 宣传页深链', () => {
  it('C10 局部作用域隔离、双实例互不串染、卸载零残留、状态透传、JSON 往返与 onEvent.change', { timeout: 30000 }, async () => {
    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
    expect(resolveRenderer('demo-pipeline-board')).toBeNull()

    const changeSpy = vi.fn(async (_args: PlainObject) => ({ ok: true }))
    const schemaA: SchemaObject = {
      type: 'form',
      name: 'formA',
      data: { thresholds: THRESHOLD_DEFAULT_ROWS.map((r) => ({ ...r })) },
      body: [
        {
          type: 'demo-threshold-matrix',
          id: 'thresholdMatrix',
          name: 'thresholds',
          required: true,
          maxItems: 5,
          props: { max: 100, unit: '%' },
          onEvent: {
            change: {
              actions: [{ actionType: 'benchThresholdChanged', args: { v: '${value}' } }],
            },
          },
        },
        { type: 'tpl', className: 'sum-a', tpl: 'count=${thresholds.length};max=${thresholds[0].max}' },
      ],
    }
    const StubOther = defineComponent({
      setup() {
        return () => h('div', { class: 'stub-other' }, 'OTHER')
      },
    })

    const rootA = mountRootView({
      schema: schemaA,
      renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer },
      env: { actionHandlers: { benchThresholdChanged: changeSpy }, notify: vi.fn() },
    })
    const rootB = mountRootView({
      schema: { type: 'form', data: { thresholds: [{ id: 'x', label: 'X', min: 0, max: 10 }] }, body: [{ type: 'demo-threshold-matrix', name: 'thresholds' }] },
      renderers: { 'demo-threshold-matrix': { type: 'demo-threshold-matrix', component: StubOther } },
    })
    const hostA = rootA.host
    const hostB = rootB.host
    await flushUi(5)

    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
    expect(resolveRenderer('demo-pipeline-board')).toBeNull()
    expect(hostA.querySelectorAll('.threshold-row')).toHaveLength(2)
    expect(hostA.querySelector('[data-block="demo-threshold-matrix"]')).toBeTruthy()
    expect(hostA.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
    expect(hostB.querySelector('.stub-other')?.textContent).toBe('OTHER')
    expect(hostB.querySelector('.threshold-row')).toBeNull()

    const firstInput = hostA.querySelector<HTMLInputElement>('.threshold-max-input')!
    await setInputValue(firstInput, '88')
    await vi.waitFor(() => expect(hostA.querySelector('.sum-a')?.textContent).toBe('count=2;max=88'))
    expect(changeSpy).toHaveBeenCalledTimes(1)
    const firstPayload = changeSpy.mock.calls[0]![0] as unknown as { v: Array<{ max: number }> }
    expect(Array.isArray(firstPayload.v)).toBe(true)
    expect(firstPayload.v[0]!.max).toBe(88)
    expect(hostB.querySelector('.stub-other')?.textContent).toBe('OTHER')

    // 先卸载 A：B 不受影响继续正常渲染，全局注册仍为 null
    rootA.unmount()
    await flushUi(2)
    expect(hostB.querySelector('.stub-other')?.textContent).toBe('OTHER')
    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
    expect(resolveRenderer('demo-pipeline-board')).toBeNull()
    rootB.unmount()

    // 外部按钮 setValue（scoped setData）与 resetThresholds（scoped doAction）
    const setBtnHost = mountRootView({
      schema: {
        type: 'page',
        body: [
          {
            type: 'form',
            data: { thresholds: THRESHOLD_DEFAULT_ROWS.map((r) => ({ ...r })) },
            body: [
              { type: 'demo-threshold-matrix', id: 'thresholdMatrix', name: 'thresholds', props: { max: 100 } },
              { type: 'button', label: '设高阈值', actionType: 'setValue', target: 'thresholdMatrix', args: { value: [{ id: 'ext1', label: '外部阈值', min: 10, max: 95 }] } },
              { type: 'button', label: '重置阈值', actionType: 'resetThresholds', target: 'thresholdMatrix' },
            ],
          },
        ],
      },
      renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer },
      env: { notify: vi.fn() },
    })
    await flushUi(5)
    await clickBtnByText(setBtnHost.host, '设高阈值')
    await vi.waitFor(() => expect(setBtnHost.host.querySelectorAll('.threshold-row')).toHaveLength(1))
    expect(setBtnHost.host.querySelector<HTMLInputElement>('.threshold-max-input')!.value).toBe('95')
    await clickBtnByText(setBtnHost.host, '重置阈值')
    await vi.waitFor(() => expect(setBtnHost.host.querySelectorAll('.threshold-row')).toHaveLength(2))
    expect(setBtnHost.host.querySelector<HTMLInputElement>('.threshold-max-input')!.value).toBe('80')

    // disabled / readOnly / static 状态与 JSON 往返序列化
    const stateSchema = (extra: Record<string, unknown>) =>
      JSON.parse(
        JSON.stringify({
          type: 'form',
          data: { thresholds: THRESHOLD_DEFAULT_ROWS.map((r) => ({ ...r })) },
          body: [{ type: 'demo-threshold-matrix', name: 'thresholds', ...extra }],
        }),
      ) as SchemaObject
    const hDisabled = mountRootView({ schema: stateSchema({ disabled: true }), renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer } }).host
    const hStatic = mountRootView({ schema: stateSchema({ static: true }), renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer } }).host
    const hReadonly = mountRootView({ schema: stateSchema({ readOnly: true }), renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer } }).host
    const hRoundTrip = mountRootView({ schema: stateSchema({ props: { max: 100, unit: '%' } }), renderers: { 'demo-threshold-matrix': thresholdMatrixBlock.renderer } }).host
    await flushUi(5)

    expect((hDisabled.querySelector('.threshold-max-input') as HTMLInputElement).disabled).toBe(true)
    expect((hDisabled.querySelector('.threshold-add-btn') as HTMLButtonElement).disabled).toBe(true)
    expect((hDisabled.querySelector('.threshold-remove-btn') as HTMLButtonElement).disabled).toBe(true)
    expect(hStatic.querySelector('.threshold-static')).toBeTruthy()
    expect(hStatic.querySelector('.threshold-max-input')).toBeNull()
    expect((hReadonly.querySelector('.threshold-max-input') as HTMLInputElement).disabled).toBe(true)
    expect(hRoundTrip.querySelectorAll('.threshold-row')).toHaveLength(2)
    expect(hRoundTrip.querySelectorAll('.threshold-max-input')[1] && (hRoundTrip.querySelectorAll('.threshold-max-input')[1] as HTMLInputElement).value).toBe('85')
  })

  it('/blocks-lab 壳内集成：阈值编辑联动、外部按钮、保存成功、后端失败保留值、required 空数组拦截', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/blocks-lab')
    await vi.waitFor(() => expect(host.querySelector('[data-block="demo-threshold-matrix"]')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('[data-block="demo-pipeline-board"]')).toBeTruthy()
    expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
    expect(resolveRenderer('demo-pipeline-board')).toBeNull()

    const matrix = host.querySelector<HTMLElement>('[data-block="demo-threshold-matrix"]')!
    const inputs = () => [...matrix.querySelectorAll<HTMLInputElement>('.threshold-max-input')]
    expect(inputs().map((i) => i.value)).toEqual(['80', '85'])

    await setInputValue(inputs()[0]!, '88')
    await vi.waitFor(() => expect(host.querySelector('.threshold-summary')?.textContent).toContain('88'))
    expect(host.querySelector('.threshold-summary')?.textContent).toContain('当前阈值条数：2')

    await clickBtnByText(host, '外部设为高阈值')
    await vi.waitFor(() => expect(host.querySelector('.threshold-summary')?.textContent).toContain('当前阈值条数：1；首条上限：95'))
    expect(inputs()).toHaveLength(1)

    await clickBtnByText(host, '外部重置阈值')
    await vi.waitFor(() => expect(host.querySelector('.threshold-summary')?.textContent).toContain('当前阈值条数：2；首条上限：80'))
    expect(inputs().map((i) => i.value)).toEqual(['80', '85'])

    // 保存成功：POST body.thresholds 为数组且长度 2
    await clickBtnByText(host, '保存阈值配置')
    await vi.waitFor(() => expect(thresholdWriteRequests().length).toBe(1), { timeout: 8000 })
    expect(Array.isArray(thresholdWriteRequests()[0]!.body.thresholds)).toBe(true)
    expect((thresholdWriteRequests()[0]!.body.thresholds as unknown[]).length).toBe(2)

    // 业务失败（writeBusinessError）：保存失败提示出现且 Block 值保留未重置
    const scenarioRes = await window.fetch('/api/pro-mock/control/scenario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: 'writeBusinessError' }),
    })
    expect(scenarioRes.status).toBe(200)
    await setInputValue(inputs()[1]!, '91')
    await vi.waitFor(() => expect(inputs().map((i) => i.value)).toEqual(['80', '91']))
    await clickBtnByText(host, '保存阈值配置')
    await vi.waitFor(() => expect(document.body.textContent || '').toContain('模拟写入被业务规则拒绝'), { timeout: 8000 })
    expect(inputs().map((i) => i.value)).toEqual(['80', '91'])
    expect(thresholdWriteRequests().length).toBe(2)

    await window.fetch('/api/pro-mock/control/scenario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: 'normal' }),
    })

    // 清空两行 → required 错误态 role=alert 且空数组保存 0 新增请求
    await clickBtnByText(matrix, '删除')
    await clickBtnByText(matrix, '删除')
    expect(matrix.querySelectorAll('.threshold-row')).toHaveLength(0)
    const err = matrix.querySelector('.threshold-error')
    expect(err).toBeTruthy()
    expect(err!.getAttribute('role')).toBe('alert')
    expect((err!.textContent || '').length).toBeGreaterThan(0)
    const beforeEmptySubmit = thresholdWriteRequests().length
    await clickBtnByText(host, '保存阈值配置')
    await flushUi(6)
    expect(thresholdWriteRequests().length).toBe(beforeEmptySubmit)
    expect(matrix.querySelector('.threshold-error')).toBeTruthy()
  })

  it('/blocks-lab 管道看板：按钮移动成功、reload 外部动作、锁定与 500 悲观回滚、拖拽 drop 成功', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/blocks-lab')
    const board = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('[data-block="demo-pipeline-board"]')
      expect(el?.querySelector('[data-card-id="pipe-1"]')).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    const cardInStage = (stage: string, cardId: string) =>
      host.querySelector(`[data-stage-key="${stage}"] [data-card-id="${cardId}"]`)

    expect(cardInStage('lead', 'pipe-1')).toBeTruthy()
    expect(cardInStage('negotiate', 'pipe-4')).toBeTruthy()
    expect(board.querySelector('[data-card-id="pipe-4"]')?.textContent).toContain('已锁定')

    // 按钮移动成功：pipe-1 lead -> negotiate
    board.querySelector<HTMLButtonElement>('[data-card-id="pipe-1"] .pipeline-move-next')!.click()
    await vi.waitFor(() => expect(cardInStage('negotiate', 'pipe-1')).toBeTruthy(), { timeout: 8000 })
    expect(cardInStage('lead', 'pipe-1')).toBeNull()

    // 外部刷新按钮触发重新 GET sourceUrl
    const getCountBefore = fetchCalls.filter((c) => c.method === 'GET' && c.url.split('?')[0].endsWith('/blocks/pipeline')).length
    const reloadEl = host.querySelector<HTMLElement>('.pipeline-reload-btn')!
    const reloadBtn = (reloadEl.tagName === 'BUTTON' ? reloadEl : reloadEl.querySelector('button')) || btnByText(host, '刷新管道看板')!
    reloadBtn.click()
    await vi.waitFor(() => {
      const n = fetchCalls.filter((c) => c.method === 'GET' && c.url.split('?')[0].endsWith('/blocks/pipeline')).length
      expect(n).toBeGreaterThan(getCountBefore)
    }, { timeout: 8000 })

    // 锁定卡 pipe-4 移动失败：仍在 negotiate，错误提示含服务端 msg
    board.querySelector<HTMLButtonElement>('[data-card-id="pipe-4"] .pipeline-move-next')!.click()
    await vi.waitFor(() => {
      const err = board.querySelector<HTMLElement>('.pipeline-error')
      expect(err?.getAttribute('role')).toBe('alert')
      expect(err?.textContent).toContain('已锁定，禁止移动')
    }, { timeout: 8000 })
    expect(cardInStage('negotiate', 'pipe-4')).toBeTruthy()

    // writeFail500 单次失败拦截：pipe-3 negotiate -> won 失败回滚，撤销拦截后再移动成功
    const curFetch = window.fetch
    let failMove = true
    window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (failMove && raw.includes('/blocks/pipeline/move')) {
        const u = new URL(raw, window.location.origin)
        u.searchParams.set('mockScenario', 'writeFail500')
        return curFetch(u.toString(), init)
      }
      return curFetch(input, init)
    }) as typeof window.fetch
    globalThis.fetch = window.fetch
    try {
      board.querySelector<HTMLButtonElement>('[data-card-id="pipe-3"] .pipeline-move-next')!.click()
      await vi.waitFor(() => {
        const err = board.querySelector<HTMLElement>('.pipeline-error')
        expect(err).toBeTruthy()
        expect(err!.textContent).toContain('500')
      }, { timeout: 8000 })
      expect(cardInStage('negotiate', 'pipe-3')).toBeTruthy()
      expect(cardInStage('won', 'pipe-3')).toBeNull()
    } finally {
      failMove = false
      window.fetch = curFetch
      globalThis.fetch = curFetch
    }

    board.querySelector<HTMLButtonElement>('[data-card-id="pipe-3"] .pipeline-move-next')!.click()
    await vi.waitFor(() => expect(cardInStage('won', 'pipe-3')).toBeTruthy(), { timeout: 8000 })
    expect(board.querySelector('.pipeline-error')).toBeNull()

    // HTML5 拖拽：pipe-2 dragstart -> lead 之外 negotiate 列 drop
    const pipe2 = board.querySelector<HTMLElement>('[data-card-id="pipe-2"]')!
    pipe2.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    await nextTick()
    const negotiateCol = board.querySelector<HTMLElement>('[data-stage-key="negotiate"]')!
    negotiateCol.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(cardInStage('negotiate', 'pipe-2')).toBeTruthy(), { timeout: 8000 })
    expect(cardInStage('lead', 'pipe-2')).toBeNull()
  })

  it('宣传页 /pro 能力卡与场景卡在线验证深链、诚实来源角标、对标验证台与 SPA 跳转', { timeout: 40000 }, async () => {
    const { host, router } = await mountShellAt('/pro')
    const landing = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('[data-pro-landing]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    expect(landing.innerHTML).not.toMatch(/bg-white|bg-black|text-black|text-white|bg-gray-|text-gray-/)
    expect(landing.textContent).not.toContain('npm install @maxid-open/vamis-pro')

    const allowedOrigin = new Set(['pro-* 内聚', '原生能力', '宿主扩展示范', '规划内聚中（当前为宿主组装演示）', '规划中（未内聚）'])
    const cards = [...landing.querySelectorAll<HTMLElement>('[data-pro-matrix-card]')]
    expect(cards.length).toBeGreaterThanOrEqual(6)
    for (const card of cards) {
      const badge = card.querySelector<HTMLElement>('[data-pro-origin-badge]')
      expect(badge).toBeTruthy()
      expect(allowedOrigin.has(badge!.textContent?.trim() || '')).toBe(true)
      const link = card.querySelector<HTMLAnchorElement>('a[data-pro-verify-link]')
      expect(link).toBeTruthy()
      expect(link!.getAttribute('href') || '').toMatch(/^\/pro\/demo\//)
      expect(link!.textContent).toContain('在线验证')
    }

    const scenarios = [...landing.querySelectorAll<HTMLElement>('#pro-scenarios article')]
    expect(scenarios.length).toBeGreaterThanOrEqual(3)
    for (const sc of scenarios) {
      const badge = sc.querySelector<HTMLElement>('[data-scenario-origin-badge]')
      expect(badge).toBeTruthy()
      expect(['已内聚', '原生能力', '宿主扩展示范', '规划内聚中（当前为宿主组装演示）']).toContain(badge!.textContent?.trim())
      const link = sc.querySelector<HTMLAnchorElement>('a[data-pro-scenario-verify]')
      expect(link).toBeTruthy()
      expect(link!.getAttribute('href') || '').toMatch(/^\/pro\/demo\//)
    }

    const plannedRoadmap = landing.querySelector('[data-cap-id="pro-02-03-04-roadmap"]')!
    expect(plannedRoadmap.querySelector('[data-cap-badge]')?.textContent?.trim()).toBe('规划中')
    expect(plannedRoadmap.querySelector('[data-cap-origin-badge]')?.textContent?.trim()).toBe('规划内聚中（当前为宿主组装演示）')

    const lab = landing.querySelector('[data-pro-benchmark-lab]')!
    const labLinks = [...lab.querySelectorAll<HTMLAnchorElement>('a[data-pro-benchmark-link]')]
    const labHrefs = labLinks.map((a) => a.getAttribute('href'))
    for (const target of [
      '/pro/demo/crud-general',
      '/pro/demo/access-lab',
      '/pro/demo/menu-visibility',
      '/pro/demo/system/dict',
      '/pro/demo/blocks-lab',
      '/pro/demo/form-validation',
    ]) {
      expect(labHrefs).toContain(target)
    }

    // 真实点击一个 RouterLink「在线验证」链接进入目标演示页
    const crudCard = cards.find((c) => c.querySelector('a[data-pro-verify-link]')?.getAttribute('href') === '/pro/demo/crud-general') ||
      landing.querySelector<HTMLElement>('a[data-pro-benchmark-link="crud-general"]')!.parentElement!
    const link = crudCard.querySelector<HTMLAnchorElement>('a[href="/pro/demo/crud-general"]')!
    link.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/crud-general'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.benchmark-general-crud')).toBeTruthy(), { timeout: 10000 })
  })
})
