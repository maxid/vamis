// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import {
  demoRouteTargetFromInternalTo,
  internalLocationForDemoRoute,
} from '../../../playground/src/pro-demo/host-location'
import { buildProDemoShellSchema } from '../../../playground/src/pro-demo/demo-shell-schema'

type Router = typeof singletonRouter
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

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  for (let i = 0; i < 4; i++) await nextTick()
}

describe('§9.4.1 第 3 项：ProDemoView 挂载 App 并通过宿主位置接口接 vue-router 子路径', () => {
  it('纯函数：/pro/demo 子路径 ↔ App 内部 location 映射正确（非 hash 模式，query 规范为 search）', () => {
    expect(internalLocationForDemoRoute('/pro/demo', '')).toEqual({
      pathname: '/dashboard',
      search: '',
      hash: '',
    })
    expect(internalLocationForDemoRoute('/pro/demo/', '')).toEqual({
      pathname: '/dashboard',
      search: '',
      hash: '',
    })
    expect(internalLocationForDemoRoute('/pro/demo/orders', 'status=pending&page=2')).toEqual({
      pathname: '/orders',
      search: '?status=pending&page=2',
      hash: '',
    })
    expect(internalLocationForDemoRoute('/pro/demo/orders', '?page=3')).toEqual({
      pathname: '/orders',
      search: '?page=3',
      hash: '',
    })

    expect(demoRouteTargetFromInternalTo('/orders?page=2')).toBe('/pro/demo/orders?page=2')
    expect(demoRouteTargetFromInternalTo('dashboard')).toBe('/pro/demo/dashboard')
    expect(demoRouteTargetFromInternalTo('#/orders')).toBe('/pro/demo/orders')
  })

  it('内嵌壳 Schema：type=app、pages 均为内嵌 schema 且路径在 /pro/demo 内部域内', () => {
    const schema = buildProDemoShellSchema()
    expect(schema.type).toBe('app')
    expect(Array.isArray(schema.pages)).toBe(true)
    const urls: string[] = []; const collectUrls = (nodes: Array<Record<string, unknown>>) => { for (const n of nodes) { if (typeof n.url === 'string') urls.push(n.url); if (Array.isArray(n.children)) collectUrls(n.children as Array<Record<string, unknown>>) } }; collectUrls(schema.pages)
    for (const u of urls) {
      expect(u.startsWith('/')).toBe(true)
    }
    expect(urls).toContain('/dashboard')
    expect(urls).toContain('/orders')
    expect(schema.pages.every((p) => Boolean(p.schema) || Array.isArray(p.children))).toBe(true)
  })

  it('/pro/demo 默认渲染内部 dashboard 首页，不渲染骨架占位文案，绝不写全局 #/', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-dashboard')).toBeTruthy(), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/pro/demo')
    expect(window.location.hash).toBe('')
    expect(host.querySelector('[data-vamis-app]')).toBeTruthy()
    expect(host.textContent).not.toContain('内部应用外壳、宿主路由接口与演示 Mock 将按后续切片接入')
  })

  it('深链刷新恢复 /pro/demo/orders：初始直接命中订单占位页与对应菜单高亮', { timeout: 20000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/orders')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.pro-demo-page-dashboard')).toBeNull()
    const activeNav = host.querySelector('.vamis-app__nav[data-app-path="/orders"]')
    expect(activeNav?.getAttribute('aria-current')).toBe('page')
    expect(window.location.hash).toBe('')
  })

  it('双向同步：点击内部菜单更新 vue-router 子路径；宿主外部 push 路由同步切换内部 App 页且不产生 #/', { timeout: 25000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-dashboard')).toBeTruthy(), { timeout: 10000 })

    const ordersBtn = host.querySelector<HTMLButtonElement>('.vamis-app__nav[data-app-path="/orders"]')
    expect(ordersBtn).toBeTruthy()
    ordersBtn!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/orders'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy(), { timeout: 10000 })
    expect(window.location.hash).toBe('')

    // 宿主侧外部导航（等价浏览器前进/后退或外部链接跳转）
    await router.push('/pro/demo/profile')
    await flushUi(4)
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-profile')).toBeTruthy(), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/pro/demo/profile')
    expect(window.location.hash).toBe('')

    await router.push('/pro/demo/reports')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-reports')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.pro-demo-page-profile')).toBeNull()
    expect(window.location.hash).toBe('')
  })

  it('未知宿主子路径显示 404，地址保持原样', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/this-route-does-not-exist')
    await vi.waitFor(() => expect(host.textContent).toContain('页面不存在'), { timeout: 10000 })
    expect(host.querySelector('.pro-demo-page-dashboard')).toBeNull()
    expect(router.currentRoute.value.path).toBe('/pro/demo/this-route-does-not-exist')
    expect(window.location.hash).toBe('')
  })
})
