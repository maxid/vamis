// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'
import { embed, type EmbedEnv, type VamisScoped } from '../src/embed'

registerProRenderers()

const STORAGE_KEY = 'route-nav-progress-session'
const mounts: Array<{ unmount: () => void; host: HTMLElement }> = []
const initialUrl = window.location.href
const origFetch = globalThis.fetch

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mountEmbed(schema: Record<string, unknown>, env?: EmbedEnv, path = '/home') {
  window.history.replaceState({}, '', `/index.html#${path}`)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: VamisScoped = embed(host, { type: 'app', viewport: true, ...schema }, undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push({ unmount: () => app.unmount(), host })
  return host
}

async function mountProAdmin(schema: SchemaObject, path = '/home') {
  window.history.replaceState(window.history.state, '', path)
  sessionStorage.clear()
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'tok-nav', role: 'user', name: 'u1' }))

  const Root = defineComponent({
    setup() {
      return () => h(VamisRoot, { schema: schema as never, locale: 'zh-CN' })
    },
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  mounts.push({ unmount: () => app.unmount(), host })
  for (let i = 0; i < 6; i++) {
    await nextTick()
    await sleep(20)
  }
  return host
}

function barState(host: HTMLElement): string | null | undefined {
  return host.querySelector('.vamis-pro-progress')?.getAttribute('data-progress-state')
}

function navButton(host: HTMLElement, path: string): HTMLButtonElement {
  const btn = host.querySelector<HTMLButtonElement>(`[data-app-path="${path}"]`)
  expect(btn, `nav button ${path}`).toBeTruthy()
  return btn!
}

beforeEach(() => {
  globalThis.fetch = vi.fn(async () => jsonResponse({ status: 0, data: { items: [], total: 0 } })) as unknown as typeof fetch
  window.fetch = globalThis.fetch
})

afterEach(() => {
  while (mounts.length) {
    const m = mounts.pop()!
    m.unmount()
    m.host.remove()
  }
  document.body.innerHTML = ''
  globalThis.fetch = origFetch
  window.fetch = origFetch
  window.history.replaceState({}, '', initialUrl)
  sessionStorage.clear()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('内联路由切换顶部进度条（route-nav）', () => {
  it('独立 app：内联页面 path 切换跳过 delayMs 立即 active 并收束 idle，仅 query 变化不触发', async () => {
    const events: Array<{ loading: boolean; kind?: string }> = []
    const host = mountEmbed(
      {
        progressBar: { delayMs: 5000, minVisibleMs: 120 },
        pages: [
          {
            label: '列表',
            url: '/list',
            schema: {
              type: 'page',
              body: [
                {
                  type: 'button',
                  label: '仅改查询参数',
                  actionType: 'url',
                  args: { url: '#?kw=abc' },
                },
                { type: 'tpl', tpl: '列表内容' },
              ],
            },
          },
          { label: '详情', url: '/detail', schema: { type: 'page', body: '详情内容' } },
        ],
      },
      {
        onAppSchemaLoadingChange: (loading, info) => {
          if (info?.kind === 'route-nav') events.push({ loading, kind: info.kind })
        },
      },
      '/list',
    )

    await vi.waitFor(() => expect(host.textContent).toContain('列表内容'), { timeout: 3000 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
    expect(barState(host)).toBe('idle')

    navButton(host, '/detail').click()
    await nextTick()
    await nextTick()
    expect(barState(host)).toBe('active')
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 3000 })
    expect(events.some((e) => e.loading)).toBe(true)
    expect(events.filter((e) => e.loading).length).toBe(events.filter((e) => !e.loading).length)
    expect(host.textContent).toContain('详情内容')

    // 同 path 仅改 query（CRUD 筛选/翻页同通道）：不触发 route-nav
    events.length = 0
    navButton(host, '/detail').click()
    window.history.replaceState({}, '', '/index.html#/detail?page=2&kw=x')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await sleep(80)
    expect(barState(host)).toBe('idle')
    expect(events.filter((e) => e.loading)).toHaveLength(0)
  })

  it('pro-admin 壳进度条：内联菜单点击立即 active 且全程 DOM 节点唯一，CRUD 翻页保持 idle', async () => {
    const host = await mountProAdmin({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: { enabled: true, delayMs: 5000, minVisibleMs: 120 },
      pages: [
        { label: '工作台', url: '/home', schema: { type: 'page', body: '工作台正文NAV1' } },
        {
          label: '订单列表',
          url: '/orders',
          schema: {
            type: 'page',
            body: [
              { type: 'crud', name: 'ordersCrud', api: '/api/orders', perPage: 1, columns: [{ name: 'id', label: '编号' }] },
            ],
          },
        },
      ],
    }, '/home')

    await vi.waitFor(() => expect(host.textContent).toContain('工作台正文NAV1'), { timeout: 5000 })
    const bars = host.querySelectorAll('.vamis-pro-progress')
    expect(bars).toHaveLength(1)

    navButton(host, '/orders').click()
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 500 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
    await vi.waitFor(() => expect(host.textContent).toContain('订单列表'), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 3000 })
  })
})
