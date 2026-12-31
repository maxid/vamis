// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { AppCurrentPageSnapshot, SchemaObject } from '@maxid-open/vamis-core'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'

registerProRenderers()

const SESSION_KEY = 'pro-schema-viewer-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch

async function flushUi(rounds = 4, waitMs = 20): Promise<void> {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, waitMs))
  for (let i = 0; i < 2; i++) await nextTick()
}

function adminSchema(schemaViewer?: unknown, extra: SchemaObject = {}): SchemaObject {
  return {
    type: 'pro-admin',
    storageKey: SESSION_KEY,
    home: '/home',
    loginRoutes: ['/login'],
    pages: [
      {
        label: '首页',
        url: '/home',
        schema: {
          type: 'page',
          title: '首页标题',
          body: [
            { type: 'tpl', tpl: '字面量${rawExpr}保留' },
            { type: 'tpl', tpl: '<img src=x onerror="window.__xssFired=1">' },
          ],
        },
      },
      {
        label: '第二页',
        url: '/second',
        schema: { type: 'page', title: '第二页标题', body: 'SECOND_PAGE_MARKER' },
      },
      { label: '登录', url: '/login', bare: true, visible: false, schema: { type: 'page', body: 'BARE_LOGIN_BODY' } },
      { label: '远程页', url: '/remote', schemaApi: '/api/pro-mock/viewer-remote-schema' },
    ],
    ...(schemaViewer !== undefined ? { schemaViewer } : {}),
    ...extra,
  }
}

async function mountAdmin(
  schema: SchemaObject,
  opts: { path?: string; onSnapshot?: (s: AppCurrentPageSnapshot | null) => void } = {},
) {
  window.history.replaceState(window.history.state, '', opts.path || '/home')
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'tok-viewer', role: 'user', name: 'u1' }))
  const outerEnv = { ...(opts.onSnapshot ? { onAppCurrentPageChange: opts.onSnapshot } : {}) }

  const Root = defineComponent({
    setup() {
      return () => h(VamisRoot, { schema: schema as never, locale: 'zh-CN', env: outerEnv as never })
    },
  })

  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  mounted.push({ app, host })
  await flushUi(5)
  return { app, host }
}

function headerEntry(host: HTMLElement): HTMLButtonElement | null {
  return host.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-entry]')
}

function drawerEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-pro-schema-viewer-drawer]')
}

function codeBox(): HTMLElement | null {
  return drawerEl()?.querySelector<HTMLElement>('[data-pro-schema-viewer-code]') || null
}

function codeText(): string {
  const box = codeBox()
  if (!box) return ''
  return [...box.querySelectorAll('.pro-schema-viewer-code__content')].map((el) => el.textContent || '').join('\n')
}

function codeLang(): string | null {
  return codeBox()?.getAttribute('data-lang') || null
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  delete (window as unknown as Record<string, unknown>).__xssFired
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/pro-mock/viewer-remote-schema')) {
      return new Response(JSON.stringify({
        status: 0,
        data: { type: 'page', title: '远程异步标题', body: 'REMOTE_SCHEMA_${keepMe}' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    return new Response(JSON.stringify({ status: 0, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  globalThis.fetch = fn as unknown as typeof fetch
  window.fetch = fn as unknown as typeof fetch
  document.documentElement.classList.remove('dark')
})

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.querySelectorAll('[data-pro-schema-viewer-drawer], [data-pro-schema-viewer-floating], .vamis-popup').forEach((el) => el.remove())
  await flushUi(2)
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  vi.restoreAllMocks()
})

describe('pro-admin schemaViewer 当前页 Schema 查看器', () => {
  it('默认关闭 / false 时零入口零抽屉', async () => {
    const plain = await mountAdmin(adminSchema())
    expect(plain.host.querySelectorAll('.pro-schema-viewer-entry, [data-pro-schema-viewer-entry]').length).toBe(0)
    expect(document.querySelectorAll('[data-pro-schema-viewer-floating]').length).toBe(0)
    expect(drawerEl()).toBeNull()

    const off = await mountAdmin(adminSchema(false))
    expect(off.host.querySelectorAll('.pro-schema-viewer-entry, [data-pro-schema-viewer-entry]').length).toBe(0)
    expect(drawerEl()).toBeNull()
  })

  it('开启后顶栏入口展示当前页 YAML/JSON 高亮与行号，${} 原样保留、HTML 不注入执行，切「应用壳」无 schemaViewer 泄漏', async () => {
    const { host } = await mountAdmin(adminSchema(true))
    await vi.waitFor(() => expect(headerEntry(host)).toBeTruthy())
    expect(headerEntry(host)!.textContent).toContain('查看 Schema')
    expect(document.querySelectorAll('[data-pro-schema-viewer-floating]').length).toBe(0)
    expect(drawerEl()).toBeNull()

    headerEntry(host)!.click()
    await vi.waitFor(() => expect(codeBox() && codeText().includes('首页标题')).toBe(true))

    const drawer = drawerEl()!
    expect(drawer.querySelector('[role="dialog"]')).toBeTruthy()
    expect(drawer.querySelector('[data-pro-schema-viewer-path]')?.textContent).toBe('/home')
    expect(codeLang()).toBe('yaml')
    expect(codeText()).toContain('${rawExpr}')
    expect(codeText()).toContain('<img src=x onerror="window.__xssFired=1">')
    expect(codeBox()!.querySelector('img')).toBeNull()
    expect((window as unknown as Record<string, unknown>).__xssFired).toBeUndefined()

    const lineNums = [...codeBox()!.querySelectorAll('.pro-schema-viewer-code__num')].map((el) => el.textContent)
    expect(lineNums[0]).toBe('1')
    expect(Number(lineNums.at(-1))).toBe(lineNums.length)
    expect(codeText().split('\n').length).toBe(lineNums.length)
    expect(codeBox()!.querySelectorAll('.pro-schema-viewer-code__tok--key').length).toBeGreaterThan(0)

    drawer.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-format="json"]')!.click()
    await vi.waitFor(() => expect(codeLang() === 'json' && codeText().includes('首页标题')).toBe(true))
    const parsed = JSON.parse(codeText()) as Record<string, unknown>
    expect(parsed.type).toBe('page')
    expect(codeText()).toContain('${rawExpr}')

    drawer.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-scope="shell"]')!.click()
    await vi.waitFor(() => expect(codeText().includes('"type": "app"')).toBe(true))
    const shellJson = JSON.parse(codeText()) as Record<string, unknown>
    expect(shellJson.type).toBe('app')
    expect('schemaViewer' in shellJson).toBe(false)

    drawer.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-close]')!.click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
  })

  it('打开抽屉期间切换路由实时跟随当前页，且父组件重渲染不引发自激循环', async () => {
    const snapshots: Array<AppCurrentPageSnapshot | null> = []
    const { host } = await mountAdmin(adminSchema(true), { onSnapshot: (s) => snapshots.push(s) })
    await vi.waitFor(() => expect(headerEntry(host)).toBeTruthy())
    const baselineCount = snapshots.length

    headerEntry(host)!.click()
    await vi.waitFor(() => expect(drawerEl() && codeText().includes('首页标题')).toBe(true))

    window.history.pushState({}, '', '/second')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await vi.waitFor(() => expect(drawerEl()?.querySelector('[data-pro-schema-viewer-path]')?.textContent).toBe('/second'))
    await vi.waitFor(() => expect(codeText().includes('SECOND_PAGE_MARKER')).toBe(true))
    expect(codeText()).toContain('第二页标题')
    expect(codeText()).not.toContain('首页标题')

    const afterNavCount = snapshots.length
    await flushUi(10, 120)
    expect(snapshots.length - afterNavCount).toBeLessThanOrEqual(3)
    expect(snapshots.length - baselineCount).toBeLessThan(20)
  })

  it('bare 登录页无顶栏入口但提供右下角浮动入口；卸载后 Teleport 节点零残留', async () => {
    const { host, app } = await mountAdmin(adminSchema(true), { path: '/login' })
    await vi.waitFor(() => expect(document.querySelector('button[data-pro-schema-viewer-floating]')).toBeTruthy())
    expect(headerEntry(host)).toBeNull()

    document.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-floating]')!.click()
    await vi.waitFor(() => expect(drawerEl() && codeText().includes('BARE_LOGIN_BODY')).toBe(true))
    expect(document.querySelectorAll('button[data-pro-schema-viewer-floating]').length).toBe(0)

    drawerEl()!.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-close]')!.click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
    expect(document.querySelector('button[data-pro-schema-viewer-floating]')).toBeTruthy()

    app.unmount()
    mounted.splice(mounted.findIndex((m) => m.app === app), 1)
    await flushUi(2)
    expect(document.querySelectorAll('[data-pro-schema-viewer-drawer], [data-pro-schema-viewer-floating]').length).toBe(0)
  })

  it('schemaApi 异步远程页展示拉取后的实际 Schema，meta 标注 schemaApi 来源', async () => {
    const { host } = await mountAdmin(adminSchema(true), { path: '/remote' })
    await vi.waitFor(() => expect(headerEntry(host)).toBeTruthy())
    await flushUi(6, 60)

    headerEntry(host)!.click()
    await vi.waitFor(() => expect(codeText().includes('远程异步标题')).toBe(true), { timeout: 8000 })
    expect(codeText()).toContain('REMOTE_SCHEMA_${keepMe}')
    expect(drawerEl()?.querySelector('[data-pro-schema-viewer-meta]')?.textContent).toContain('schemaApi: /api/pro-mock/viewer-remote-schema')
  })

  it('entry: none 不自动塞顶栏入口，页面内纯 JSON actionType: proViewSchema 可直接指定 format/scope 打开', async () => {
    const { host } = await mountAdmin(adminSchema({ entry: 'none' }, {
      pages: [
        {
          label: '工具页',
          url: '/home',
          schema: {
            type: 'page',
            title: '工具页',
            body: [
              { type: 'button', label: '内嵌打开Schema', actionType: 'proViewSchema', args: { format: 'json', scope: 'shell' } },
            ],
          },
        },
      ],
    }))
    await flushUi(4)
    expect(headerEntry(host)).toBeNull()
    expect(host.querySelector('.pro-schema-viewer-entry')).toBeNull()

    const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '内嵌打开Schema')
    expect(btn).toBeTruthy()
    btn!.click()
    await vi.waitFor(() => expect(drawerEl() && codeLang() === 'json' && codeText().includes('"type": "app"')).toBe(true))
    expect(drawerEl()?.querySelector('button[data-pro-schema-viewer-format="json"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(drawerEl()?.querySelector('button[data-pro-schema-viewer-scope="shell"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('复制按钮写入剪贴板并给出「已复制」反馈；自定义 entryLabel 生效', async () => {
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    const { host } = await mountAdmin(adminSchema({ enabled: true, entryLabel: '查看页面源码' }))
    await vi.waitFor(() => expect(headerEntry(host)?.textContent?.includes('查看页面源码')).toBe(true))
    headerEntry(host)!.click()
    await vi.waitFor(() => expect(drawerEl() && codeText().includes('首页标题')).toBe(true))

    const copyBtn = drawerEl()!.querySelector<HTMLButtonElement>('button[data-pro-schema-viewer-copy]')!
    copyBtn.click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(writeText.mock.calls[0][0].replace(/\n$/, '')).toBe(codeText())
    await vi.waitFor(() => expect(drawerEl()?.querySelector('button[data-pro-schema-viewer-copy]')?.textContent).toBe('已复制'))
  })
})
