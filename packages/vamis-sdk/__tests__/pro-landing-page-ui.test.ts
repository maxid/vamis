// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { createProtocolFetcher, type ApiObject } from '@maxid-open/vamis-core'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import {
  APP_SCHEMA_API_SNIPPET,
  PROTOCOL_FETCHER_SNIPPET,
  createQuickstartFetcher,
  buildQuickstartAppSchema,
} from '../../../playground/src/pro-demo/quickstart-snippets'
import { PRO_CAPABILITY_MANIFEST } from '../../../packages/vamis-pro/src/capabilities'
import { resetProMock, handleProMock } from '../../../playground/src/mock/pro/handler'
import { buildSiteLogoFaviconHref } from '../../../playground/src/docs/site-chrome'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const apps: MountedApp[] = []

beforeEach(() => {
  resetProMock()
  sessionStorage.clear()
  document.documentElement.lang = 'zh-CN'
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
    if (String(url).startsWith('/api/pro-mock/')) {
      const u = new URL(String(url), 'http://localhost')
      const method = String(init?.method || 'GET').toUpperCase()
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      const payload = handleProMock({
        method,
        pathname: u.pathname,
        query: Object.fromEntries(u.searchParams),
        body,
      }) as { status?: number; msg?: string }
      return Promise.resolve(new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    }
    return Promise.reject(new Error(`unexpected external request in pro landing test: ${url}`))
  })
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await flushUi(2)
  vi.unstubAllGlobals()
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  vi.restoreAllMocks()
})

async function mountLandingAt(path = '/pro') {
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
  await flushUi(6)
  return entry
}

async function flushUi(rounds = 6) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

describe('§9.4.2 宣传页内容（第 1～4 项）', () => {
  it('Hero 价值定位与三个 CTA 按钮：全站示例、接入指南、设计规范，点击分别跳对目标且可键盘聚焦', { timeout: 20000 }, async () => {
    const { host, router } = await mountLandingAt('/pro')
    const root = host.querySelector('[data-pro-landing]')!
    expect(root).toBeTruthy()
    const heroText = root.querySelector('[data-pro-hero]')?.textContent || ''
    expect(heroText).toContain('Vamis')
    expect(heroText).toMatch(/Schema|模板/)

    const demoCta = host.querySelector<HTMLAnchorElement>('[data-pro-cta-demo], [data-pro-demo-cta]')!
    expect(demoCta).toBeTruthy()
    expect(demoCta.tagName).toBe('A')
    expect(demoCta.getAttribute('href')).toBe('/pro/demo')

    const guideCta = host.querySelector<HTMLAnchorElement>('[data-pro-guide-cta]')!
    expect(guideCta).toBeTruthy()
    expect(guideCta.tagName).toBe('A')
    expect(guideCta.getAttribute('href')).toBe('/docs/pro/getting-started')

    const specCta = host.querySelector<HTMLAnchorElement>('[data-pro-cta-spec]')!
    expect(specCta).toBeTruthy()
    expect(specCta.tagName).toBe('A')
    expect(String(specCta.getAttribute('href'))).toContain('pro-design')
    for (const a of [demoCta, guideCta, specCta]) {
      expect(a.getAttribute('tabindex')).not.toBe('-1')
    }

    guideCta.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/docs/pro/getting-started'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.textContent).toContain('Vamis Pro 接入指南'), { timeout: 10000 })
  })

  it('核心能力矩阵与架构边界图：覆盖 6 大核心点并清楚表达纯 JSON 与零生成包依赖运行', { timeout: 20000 }, async () => {
    const { host } = await mountLandingAt('/pro')
    const matrix = host.querySelector('[data-pro-matrix]')!
    expect(matrix).toBeTruthy()
    expect(matrix.querySelectorAll('[data-pro-matrix-card]').length).toBeGreaterThanOrEqual(6)
    for (const kw of ['schemaApi', '协议', '权限', 'VamisRoot']) {
      expect(matrix.textContent).toContain(kw)
    }

    const arch = host.querySelector('[data-pro-arch]')!
    expect(arch).toBeTruthy()
    for (const kw of ['vamis-pro', '纯 JSON', 'VamisRoot', 'vamis.embed']) {
      expect(arch.textContent).toContain(kw)
    }
  })

  it('快速接入代码片段：展示真实片段与导出字符串一致，且同构调用可编译实调与 schemaApi 端到端拉取', { timeout: 20000 }, async () => {
    const { host } = await mountLandingAt('/pro')
    const qs = host.querySelector('[data-pro-quickstart]')!
    expect(qs).toBeTruthy()
    expect(qs.textContent).toContain(PROTOCOL_FETCHER_SNIPPET.slice(0, 40))
    expect(qs.textContent).toContain(APP_SCHEMA_API_SNIPPET.slice(0, 40))
    for (const field of ['createProtocolFetcher', 'headers', 'refreshSession', 'messages', 'schemaApi']) {
      expect(qs.textContent).toContain(field)
    }

    // 与 PROTOCOL_FETCHER_SNIPPET 同构的 createProtocolFetcher 配置（受 typecheck 与实调双重验证）
    let token = 'expired-token'
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'code-msg-data', codeField: 'code', successCode: 'OK', msgField: 'msg', dataField: 'data' },
      headers: () => ({ Authorization: `Bearer ${token}` }),
      refreshSession: async () => {
        token = 'fresh-token'
        return true
      },
      messages: { unauthorized: '请先登录' },
      transport: async (_url, init) => {
        const auth = (init.headers as Record<string, string>).Authorization
        if (auth !== 'Bearer fresh-token') {
          return new Response(JSON.stringify({ code: 'AUTH_EXPIRED', msg: 'expired' }), { status: 401 })
        }
        return new Response(JSON.stringify({ code: 'OK', msg: 'ok', data: { ok: true } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
    })
    const out = await fetcher({ method: 'get', url: '/api/pro-mock/ping' } as ApiObject, {})
    expect(out.status).toBe(0)

    // quickstart-snippets.ts 内同源工厂函数也可直接运行
    expect(typeof createQuickstartFetcher).toBe('function')
    const appSchema = buildQuickstartAppSchema()
    expect(appSchema).toEqual(expect.objectContaining({ type: 'app' }))
    expect(JSON.stringify(appSchema)).toContain('schemaApi')
  })

  it('诚实口径：页面标签与 PRO_CAPABILITY_MANIFEST 逐项一致，明确 private 未发 npm 与 OAuth2 规划中边界', { timeout: 20000 }, async () => {
    const { host } = await mountLandingAt('/pro')
    const capRoot = host.querySelector('[data-pro-capabilities]')!
    expect(capRoot).toBeTruthy()

    for (const item of PRO_CAPABILITY_MANIFEST) {
      const row = capRoot.querySelector<HTMLElement>(`[data-cap-id="${item.id}"]`)
      expect(row, `capability row ${item.id} must be rendered`).toBeTruthy()
      const badge = row!.querySelector<HTMLElement>('[data-cap-badge]')
      expect(badge, `badge for ${item.id}`).toBeTruthy()
      expect(badge!.textContent?.trim()).toBe(item.status === 'supported' ? '已支持' : '规划中')
    }

    // 区分「社交/SSO URL 跳转片段已支持」与「内置 OAuth2/OIDC 协议客户端规划中」
    const ssoItem = PRO_CAPABILITY_MANIFEST.find((i) => i.label.includes('SSO') || i.label.includes('社交') || i.id.includes('sso'))
    expect(ssoItem).toBeTruthy()
    const oauthItem = PRO_CAPABILITY_MANIFEST.find((i) => i.label.includes('OAuth2') || i.id.includes('oauth'))
    expect(oauthItem).toBeTruthy()
    expect(oauthItem!.status).toBe('planned')
    expect(capRoot.querySelector(`[data-cap-id="${oauthItem!.id}"] [data-cap-badge]`)?.textContent?.trim()).toBe('规划中')

    const npmNote = host.querySelector('[data-pro-npm-note]')!
    expect(npmNote).toBeTruthy()
    expect(npmNote.textContent).toContain('private')
    expect(npmNote.textContent).toContain('npm')
    expect(host.textContent).not.toContain('npm install @maxid-open/vamis-pro')
    expect(host.textContent).not.toContain('amis.example')
  })

  it('排版基础：全 token 色类与响应式网格，中英切换按钮切换 Hero 文案后仍完整可读（第 5 项浏览器实证后再勾）', { timeout: 20000 }, async () => {
    const { host } = await mountLandingAt('/pro')
    const landing = host.querySelector('[data-pro-landing]')!
    expect(landing.className).toMatch(/grid-cols-1|w-full|flex/)
    expect(landing.className).toContain('overflow-y-visible')
    expect(landing.innerHTML).not.toMatch(/bg-white|bg-black|text-black|text-white|bg-gray-|text-gray-/)
    // 有响应式网格类
    expect(landing.querySelector('[class*="grid-cols-1"]')).toBeTruthy()

    const toggle = host.querySelector<HTMLButtonElement>('[data-pro-lang-toggle]')
    expect(toggle).toBeTruthy()
    toggle!.click()
    await flushUi(3)
    expect(host.querySelector('[data-pro-hero]')?.textContent || '').toMatch(/Schema|Enterprise|runtime/i)
  })

  it('全宽窗口滚动与免费开源定位，站点顶栏在 /pro 默认收起、顶部热区滑入展开、移出收回且离开 /pro 恢复常规壳', { timeout: 20000 }, async () => {
    const faviconLink = document.createElement('link')
    faviconLink.rel = 'icon'
    faviconLink.href = '/favicon.svg'
    document.head.appendChild(faviconLink)
    const { host, router } = await mountLandingAt('/pro')
    const landing = host.querySelector('[data-pro-landing]')!
    expect(landing.textContent).toContain('免费开源企业级解决方案')
    expect(landing.textContent).toContain('免费开源')

    // /pro 金角标与 favicon 联动（纯函数默认不附带 PRO，传 proBadge 才附带）
    expect(buildSiteLogoFaviconHref('#2468f2')).not.toContain('PRO')
    expect(buildSiteLogoFaviconHref('#2468f2', true)).toContain('PRO')
    expect(landing.querySelector('[data-pro-logo-badge]')?.textContent?.trim()).toBe('PRO')
    const headerLogoHost = host.querySelector('header [data-site-brand-logo="01-facet-v"]')?.parentElement
    expect(headerLogoHost?.querySelector('[data-pro-logo-badge]')?.textContent?.trim()).toBe('PRO')
    expect(faviconLink.getAttribute('href')).toContain('PRO')

    // 100% 宽度窗口滚动：main 无 1800 限宽与内边距，根节点解锁窗口滚动
    const main = host.querySelector('main')!
    expect(main.className).toBe('w-full')
    expect(landing.className).toContain('w-full')
    expect(landing.className).toContain('overflow-y-visible')
    expect(document.documentElement.classList.contains('pro-landing-page')).toBe(true)

    // 顶栏默认收起但仍保留 DOM、Pro 高亮与链接契约
    const header = host.querySelector('header')!
    expect(header.getAttribute('data-pro-auto-hide')).toBe('closed')
    expect(header.className).toContain('transition-[top]')
    expect(header.className).not.toContain('will-change')
    expect(header.className).not.toContain('translate-y')
    expect(header.className).toContain('fixed')
    expect(header.style.top).not.toBe('0px')
    expect(header.firstElementChild?.className).toContain('xl:flex-nowrap')
    const proNavLink = header.querySelector('nav a[href="/pro"]') as HTMLAnchorElement
    expect(proNavLink).toBeTruthy()
    expect(proNavLink.className).toContain('bg-primary')

    // 鼠标滑到顶部热区 -> 展开
    const hotzone = host.querySelector<HTMLElement>('[data-pro-nav-hotzone]')!
    expect(hotzone).toBeTruthy()
    hotzone.dispatchEvent(new MouseEvent('mouseenter'))
    await nextTick()
    expect(header.getAttribute('data-pro-auto-hide')).toBe('open')
    expect(header.style.top).toBe('0px')
    expect(host.querySelector('[data-pro-nav-hotzone]')).toBeNull()

    // 移出顶栏 -> 收回并重新出现热区
    header.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.waitFor(() => expect(header.getAttribute('data-pro-auto-hide')).toBe('closed'), { timeout: 2000 })
    await nextTick()
    expect(host.querySelector('[data-pro-nav-hotzone]')).toBeTruthy()

    // 离开 /pro 恢复常规顶栏与全局栏内滚动
    await router.push('/docs/pro/getting-started')
    await flushUi(6)
    expect(document.documentElement.classList.contains('pro-landing-page')).toBe(false)
    const headerAfter = host.querySelector('header')!
    expect(headerAfter.getAttribute('data-pro-auto-hide')).toBeNull()
    expect(headerAfter.className).toBe('shrink-0 border-b bg-card')
    expect(headerAfter.firstElementChild?.className).not.toContain('xl:flex-nowrap')
    expect(headerAfter.querySelector('[data-pro-logo-badge]')).toBeNull()
    expect(faviconLink.getAttribute('href')).not.toContain('PRO')
    faviconLink.remove()
  })
})
