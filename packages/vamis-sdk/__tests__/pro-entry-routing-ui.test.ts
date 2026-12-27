// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { playgroundRoutes, router as singletonRouter } from '../../../playground/src/router'

type Router = typeof singletonRouter
import staticPagesRaw from '../../../playground/static-pages.ts?raw'

type MountedApp = { app: App; host: HTMLElement; router: Router }

const apps: MountedApp[] = []

beforeEach(() => {
  sessionStorage.clear()
  sessionStorage.setItem('vamis-pro-demo-session', JSON.stringify({ token: 'test-seed-token', role: 'admin', name: '系统管理员' }))
  const realFetch = globalThis.fetch
  vi.stubGlobal('fetch', (input: unknown, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : ((input as { url?: string } | undefined)?.url || '')
    if (String(url).includes('/preview-frame.html')) {
      return Promise.resolve(new Response('<!doctype html>', { status: 200 }))
    }
    return realFetch(input as never, init)
  })
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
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
  await flushUi()
  return entry
}

async function flushUi(rounds = 8) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  for (let i = 0; i < 4; i++) await nextTick()
}

function topNavLinks(host: HTMLElement): HTMLAnchorElement[] {
  const nav = host.querySelector('header nav')
  expect(nav, 'top navigation must exist').toBeTruthy()
  return [...nav!.querySelectorAll<HTMLAnchorElement>('a')]
}

function linkByText(host: HTMLElement, label: string): HTMLAnchorElement {
  const found = topNavLinks(host).find((a) => a.textContent?.trim() === label)
  expect(found, `nav link ${label} must exist`).toBeTruthy()
  return found!
}

function isActiveNav(link: HTMLAnchorElement): boolean {
  return (link.getAttribute('class') || '').includes('bg-primary')
}

describe('§9.4.1 第 1 项：/pro 与 /pro/demo 深链路由与顶部 Pro 导航高亮', () => {
  it('路由表包含 /pro 与 /pro/demo（含子路径通配）且深链解析到专属视图而非 DocView；静态页路由表收录入口', () => {
    expect(playgroundRoutes.length).toBeGreaterThan(0)
    expect(singletonRouter.resolve('/pro').name).toBe('pro')

    const demoExact = singletonRouter.resolve('/pro/demo')
    expect(['pro-demo', 'pro-demo-sub']).toContain(demoExact.name)

    for (const sub of ['/pro/demo/dashboard', '/pro/demo/orders']) {
      const resolved = singletonRouter.resolve(sub)
      expect(['pro-demo', 'pro-demo-sub']).toContain(resolved.name)
      expect(resolved.matched.length).toBeGreaterThan(0)
      // 命中的是 ProDemoView 而非 DocView（组件路径不含 DocView.vue）
      const lastRecord = resolved.matched[resolved.matched.length - 1]!
      expect(String(lastRecord.components?.default)).not.toContain('DocView')
    }

    const landingRecord = singletonRouter.resolve('/pro').matched.at(-1)!
    expect(String(landingRecord.components?.default)).not.toContain('DocView')

    // GitHub Pages 纯静态构建为 /pro 与 /pro/demo 生成目录 index.html（其余子路径由 404.html 回退）
    expect(staticPagesRaw).toContain("'/pro'")
    expect(staticPagesRaw).toContain("'/pro/demo'")
  })

  it.each(['/pro', '/pro/demo', '/pro/demo/dashboard', '/pro/demo/orders'])(
    '深链 %s 初始挂载：宣传页高亮 Pro，全屏后台不带文档导航',
    async (path) => {
      const { host } = await mountShellAt(path)
      if (path === '/pro') {
        const proLink = linkByText(host, 'Pro')
        expect(proLink.getAttribute('href')).toBe('/pro')
        expect(isActiveNav(proLink)).toBe(true)
        for (const other of ['文档', '组件', '样式', '示例', '编辑器']) {
          expect(isActiveNav(linkByText(host, other))).toBe(false)
        }
        expect(host.querySelector('[data-pro-landing]')).toBeTruthy()
        expect(host.querySelector('[data-pro-demo]')).toBeNull()
      } else {
        expect(host.querySelector('[data-site-nav="pro"]')).toBeNull()
        expect(host.querySelector('[data-pro-demo]')!.closest('main')).toBeNull()
        expect(host.querySelector('[data-pro-demo]')).toBeTruthy()
        expect(host.querySelector('[data-pro-landing]')).toBeNull()
        const expectedSub = path === '/pro/demo' ? '' : path.slice('/pro/demo/'.length)
        expect(host.querySelector('[data-pro-demo]')!.getAttribute('data-pro-demo-path')).toBe(expectedSub)
      }
    },
    { timeout: 20000 },
  )

  it('从组件页点击顶部「Pro」导航跳转到 /pro 并切换高亮；原有导航高亮规则无回归', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/components')
    expect(isActiveNav(linkByText(host, '组件'))).toBe(true)
    expect(isActiveNav(linkByText(host, 'Pro'))).toBe(false)
    expect(isActiveNav(linkByText(host, '文档'))).toBe(false)

    linkByText(host, 'Pro').click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro'), { timeout: 10000 })
    await flushUi(4)
    expect(isActiveNav(linkByText(host, 'Pro'))).toBe(true)
    expect(isActiveNav(linkByText(host, '组件'))).toBe(false)
    expect(host.querySelector('[data-pro-landing]')).toBeTruthy()

    // 回常规文档/样式/示例路由核对原有高亮规则
    await router.push('/style')
    await flushUi(4)
    expect(isActiveNav(linkByText(host, '样式'))).toBe(true)
    expect(isActiveNav(linkByText(host, 'Pro'))).toBe(false)
    expect(isActiveNav(linkByText(host, '文档'))).toBe(false)

    await router.push('/')
    await flushUi(4)
    expect(isActiveNav(linkByText(host, '文档'))).toBe(true)
    expect(isActiveNav(linkByText(host, 'Pro'))).toBe(false)
  })
})
