// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import { createPinia } from 'pinia'
import { catalogFor, extendLocale, resolveRenderer } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'

const origFetch = globalThis.fetch
const apps: Array<{ app: App; host: HTMLElement }> = []

beforeEach(() => {
  registerProRenderers()
  sessionStorage.clear()
  const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (String(raw).includes('/api/devices')) {
      return new Response(
        JSON.stringify({ status: 0, msg: '', data: { items: [{ serial: 'SN-1001' }], count: 1, total: 1 } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ status: 0, msg: '', data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  globalThis.fetch = mockFetch as unknown as typeof fetch
  window.fetch = mockFetch as unknown as typeof fetch
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  vi.restoreAllMocks()
})

async function mountNode(schema: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp({
    render: () => h(VamisRoot, { schema: schema as never }),
  }).use(createPinia())
  app.mount(host)
  apps.push({ app, host })
  for (let i = 0; i < 10; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 20))
  }
  return host
}

describe('四个 Pro Schema Type 注册与直接挂载渲染', () => {
  it('registerProRenderers 注册四个 pro-* 渲染器且支持 intellisense 元数据', () => {
    for (const type of ['pro-admin', 'pro-login', 'pro-page', 'pro-resource']) {
      const def = resolveRenderer(type)
      expect(def, `renderer ${type} missing`).toBeTruthy()
      expect(def!.wrap).toBe(false)
      expect(def!.component).toBeTruthy()
    }
  })

  it('pro-resource 直接作为独立 Schema type 挂载并拉取列表数据', async () => {
    const host = await mountNode({
      type: 'pro-resource',
      mode: 'resource',
      resource: 'Device',
      title: '设备列表',
      list: { columns: ['serial'], url: '/api/devices' },
    })
    await vi.waitFor(() => expect(host.textContent).toContain('SN-1001'), { timeout: 8000 })
    expect(host.textContent).toContain('设备列表')
    expect(host.textContent).toContain('serial')
  })

  it('pro-page 用 dashboard 布局挂载并渲染指标卡', async () => {
    const host = await mountNode({
      type: 'pro-page',
      layout: 'dashboard',
      title: '运营概览',
      metrics: [
        { body: { type: 'tpl', tpl: '成交额 1,200' } },
        { body: { type: 'tpl', tpl: '订单数 36' } },
      ],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('成交额 1,200'), { timeout: 5000 })
    expect(host.textContent).toContain('订单数 36')
    expect(host.textContent).toContain('运营概览')
  })

  it('同置 schema 自述经 registerRenderer 进入 TYPE_CATALOGS（字段声明单一来源）', () => {
    for (const [type, sampleProps] of [
      ['pro-admin', ['brandName', 'schemaUrl', 'pages']],
      ['pro-login', ['variant', 'panel', 'mode']],
      ['pro-page', ['layout', 'title', 'body']],
      ['pro-resource', ['resource', 'list', 'binding']],
    ] as const) {
      const catalog = catalogFor(type)
      expect(catalog, `catalog ${type}`).toBeTruthy()
      for (const prop of sampleProps) {
        expect(catalog.properties?.[prop], `${type}.${prop} in TYPE_CATALOGS`).toBeTruthy()
      }
    }
  })

  it('pro-admin 加载占位文案走 Pro.runtime.loading 双语与 env.translate，保留宿主 extendLocale 覆盖且响应切语言', async () => {
    const pendingFetch = vi.fn(() => new Promise<Response>(() => {}))
    globalThis.fetch = pendingFetch as unknown as typeof fetch
    window.fetch = pendingFetch as unknown as typeof fetch

    const locale = ref('zh-CN')
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(VamisRoot, {
          locale: locale.value,
          schema: { type: 'pro-admin', schemaUrl: '/api/never-resolves' } as never,
        }),
    }).use(createPinia())
    app.mount(host)
    apps.push({ app, host })

    await vi.waitFor(() => expect(host.querySelector('[data-pro-admin-loading]')?.textContent).toBe('加载中…'), { timeout: 5000 })

    locale.value = 'en-US'
    await nextTick()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-admin-loading]')?.textContent).toBe('Loading…'), { timeout: 3000 })

    // 宿主后续 extendLocale 覆盖内建词包不被重复注册复活
    extendLocale('zh-CN', { 'Pro.runtime.loading': '宿主自定义加载中' })
    locale.value = 'zh-CN'
    await nextTick()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-admin-loading]')?.textContent).toBe('宿主自定义加载中'), { timeout: 3000 })

    // 再触发一次 pro-admin 重新挂载注册词包，宿主覆盖仍不丢失
    extendLocale('zh-CN', { 'Pro.runtime.loading': '宿主再次覆盖' })
    app.unmount()
    apps.splice(apps.findIndex((a) => a.app === app), 1)
    const host2 = document.createElement('div')
    document.body.appendChild(host2)
    const app2 = createApp({
      render: () => h(VamisRoot, { locale: 'zh-CN', schema: { type: 'pro-admin', schemaUrl: '/api/never-resolves-2' } as never }),
    }).use(createPinia())
    app2.mount(host2)
    apps.push({ app: app2, host: host2 })
    await vi.waitFor(() => expect(host2.querySelector('[data-pro-admin-loading]')?.textContent).toBe('宿主再次覆盖'), { timeout: 3000 })

    // 还原默认词包避免污染同 worker 其它测试
    extendLocale('zh-CN', { 'Pro.runtime.loading': '加载中…' })
  })
})
