// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { createProtocolFetcher, type ApiObject } from '@maxid-open/vamis-core'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { playgroundHref } from '../../../playground/src/docs/base'
import { resolveDoc } from '../../../playground/src/docs/pages'
import { parseDoc } from '../../../playground/src/docs/render'
import { componentGroups, docsGroups, groupsForPath, proGroups } from '../../../playground/src/docs/sidebar'
import * as siteNav from '../../../website/nav.mjs'
import navDtsRaw from '../../../website/nav.d.mts?raw'
import {
  compileResourcePage,
  createAdminApp,
  createCredentialSmsPanelTemplate,
  createLoginShellTemplate,
} from '../../vamis-pro/src/index'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const apps: MountedApp[] = []

const GUIDE_SLUGS = ['getting-started', 'configuration', 'style-design', 'access-control', 'menu-transition', 'protocol-integration', 'auth-templates'] as const
const GUIDE_TITLES: Record<(typeof GUIDE_SLUGS)[number], string> = {
  'getting-started': 'Vamis Pro 接入指南',
  configuration: 'Pro 配置说明与目录边界',
  'style-design': 'Vamis Pro 样式设计规范',
  'access-control': '权限管理与访问控制',
  'menu-transition': '异步菜单与场景转场',
  'protocol-integration': '企业后端协议接入',
  'auth-templates': '认证模板与密码保护说明',
}

const proNav = (siteNav as unknown as { proNav?: { text: string; link: string }[] }).proNav

beforeEach(() => {
  sessionStorage.clear()
  sessionStorage.setItem('vamis-pro-demo-session', JSON.stringify({ token: 'guide-test-token', role: 'admin', name: '系统管理员' }))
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

async function flushUi(rounds = 6) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  for (let i = 0; i < 4; i++) await nextTick()
}

function findLink(host: HTMLElement, selectorOrText: string): HTMLAnchorElement {
  if (selectorOrText.startsWith('[')) {
    const el = host.querySelector<HTMLAnchorElement>(selectorOrText)
    expect(el, `anchor matching ${selectorOrText} must exist`).toBeTruthy()
    return el!
  }
  const el = [...host.querySelectorAll<HTMLAnchorElement>('a')].find(
    (a) => a.textContent?.trim() === selectorOrText,
  )
  expect(el, `anchor with text "${selectorOrText}" must exist`).toBeTruthy()
  return el!
}

describe('§9.4.1 第 2 项：website/src/pro 指南、proNav 侧栏挂载与 /pro 跳转', () => {
  it('website/nav.mjs 导出 proNav 并同步 nav.d.mts 与 sidebar()，链接经 playgroundHref 映射正确', () => {
    expect(Array.isArray(proNav)).toBe(true)
    expect(proNav!.length).toBeGreaterThanOrEqual(5)
    expect(navDtsRaw).toContain('proNav')

    const links = proNav!.map((i) => playgroundHref(i.link))
    for (const slug of GUIDE_SLUGS) {
      expect(links).toContain(`/docs/pro/${slug}`)
    }
    expect(links).toContain('/pro')
    expect(links).toContain('/pro/demo')
    expect(links).toContain('/pro/scene-demo')

    const map = (siteNav as unknown as { sidebar: () => Record<string, unknown[]> }).sidebar()
    const proEntry = map['/pro/'] as Array<{ items?: unknown[] }>
    expect(Array.isArray(proEntry)).toBe(true)
    expect(proEntry[0]?.items).toBe(proNav)
  })

  it('playgroundHref 精确放行 /pro 与 /pro/demo（含子路径），其余指南与原有文档映射保持 /docs 前缀规则', () => {
    expect(playgroundHref('/pro')).toBe('/pro')
    expect(playgroundHref('/pro/')).toBe('/pro')
    expect(playgroundHref('/pro#top')).toBe('/pro#top')
    expect(playgroundHref('/pro/demo')).toBe('/pro/demo')
    expect(playgroundHref('/pro/demo/dashboard')).toBe('/pro/demo/dashboard')
    expect(playgroundHref('/pro/demo/orders#list')).toBe('/pro/demo/orders#list')
    expect(playgroundHref('/pro/scene-demo')).toBe('/pro/scene-demo')
    expect(playgroundHref('/pro/scene-demo/iot/project?projectName=x')).toBe('/pro/scene-demo/iot/project?projectName=x')

    for (const slug of GUIDE_SLUGS) {
      expect(playgroundHref(`/pro/${slug}`)).toBe(`/docs/pro/${slug}`)
    }
    // 原规则零回归
    expect(playgroundHref('/components/crud')).toBe('/components/crud')
    expect(playgroundHref('/style/css-vars')).toBe('/style/css-vars')
    expect(playgroundHref('/editor')).toBe('/editor')
    expect(playgroundHref('/examples')).toBe('/examples')
    expect(playgroundHref('/concepts/schema')).toBe('/docs/concepts/schema')
    expect(playgroundHref('/start/getting-started')).toBe('/docs/start/getting-started')
  })

  it('sidebar.ts 导出 proGroups 并在 groupsForPath 对 /docs/pro 前缀返回 Pro 分组，其余分组无回归', () => {
    expect(Array.isArray(proGroups)).toBe(true)
    expect(proGroups.length).toBeGreaterThan(0)
    const flatLinks = proGroups.flatMap((g) => (g.items ? g.items.map((i) => i.link) : g.link ? [g.link] : []))
    for (const slug of GUIDE_SLUGS) {
      expect(flatLinks).toContain(`/docs/pro/${slug}`)
    }
    expect(flatLinks).toContain('/pro')
    expect(flatLinks).toContain('/pro/demo')

    expect(groupsForPath('/docs/pro')).toBe(proGroups)
    expect(groupsForPath('/docs/pro/getting-started')).toBe(proGroups)
    expect(groupsForPath('/docs/pro/auth-templates')).toBe(proGroups)

    expect(groupsForPath('/docs/concepts/schema')).toBe(docsGroups)
    expect(groupsForPath('/start/getting-started')).toBe(docsGroups)
    expect(groupsForPath('/components/crud')).toBe(componentGroups)
  })

  it('7 篇指南均可经 resolveDoc 解析并渲染，标题匹配、内链 href 指向正确目标且不含禁词', async () => {
    for (const slug of GUIDE_SLUGS) {
      const path = `/docs/pro/${slug}`
      const doc = await resolveDoc(path)
      expect(doc, `resolveDoc(${path}) must find website/src/pro/${slug}.md`).toBeTruthy()
      expect(doc!.rel).toBe(`/pro/${slug}.md`)
      expect(doc!.raw.split('\n', 1)[0]).toBe(`# ${GUIDE_TITLES[slug]}`)
      expect(doc!.raw.length).toBeGreaterThan(700)

      for (const banned of ['fex', 'amis.example', '/passport', 'ckey']) {
        expect(doc!.raw.toLowerCase()).not.toContain(banned.toLowerCase())
      }

      const parsed = parseDoc(doc!.raw, doc!.rel)
      expect(parsed.title.length).toBeGreaterThan(0)
      expect(parsed.toc.length).toBeGreaterThan(0)
      const html = parsed.blocks
        .filter((b): b is Extract<typeof b, { kind: 'html' }> => b.kind === 'html')
        .map((b) => b.html)
        .join('\n')
      expect(html).toContain('href="/pro/demo"')
      expect(html).not.toContain('href="/docs/pro/demo"')
    }
  })

  it('指南中的接入代码片段与真实导出签名一致并可实调产出有效 Schema / fetcher', async () => {
    // 与 configuration.md / getting-started.md 中示例完全同构的实调
    const resourceSchema = compileResourcePage(
      {
        pattern: 'resource-management',
        version: 1,
        resource: 'orders',
        list: { columns: ['orderNo', 'status', 'amount'], filters: ['orderNo', 'status'] },
        detail: { presentation: 'drawer', source: 'currentRow' },
        actions: [{ operation: 'approve', placement: 'row' }],
      },
      {
        resource: 'orders',
        title: '订单中心',
        fields: { orderNo: '订单号', status: '状态', amount: '金额' },
        operations: {
          list: { method: 'get', url: '/api/pro-mock/orders' },
          approve: {
            method: 'post',
            url: '/api/pro-mock/orders/{id}/approve',
            permission: 'order.approve',
            permissionFlag: 'canApproveOrder',
            when: { field: 'status', from: ['pending'] },
            versionField: 'version',
            confirm: {
              title: '审核确认',
              confirmText: '确认通过',
              cancelText: '取消',
              notice: '后端将重新校验权限与单据状态',
            },
          },
        },
        labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询', approve: '审核' },
      },
    )
    expect(resourceSchema.type).toBe('page')
    const appSchema = createAdminApp('订单示例', [
      { label: '订单中心', url: '/orders', schema: resourceSchema },
    ])
    expect(appSchema.type).toBe('app')

    const panel = createCredentialSmsPanelTemplate({
      urls: { password: '/api/pro-mock/auth/pair', sms: '/api/pro-mock/auth/otp', sendCode: '/api/pro-mock/auth/sms/send' },
      countDownVar: 'cooldown',
      agreement: { show: true, required: true },
    })
    const loginSchema = createLoginShellTemplate({ variant: 'split', panel })
    expect(JSON.parse(JSON.stringify(loginSchema))).toEqual(loginSchema)

    // 与 protocol-integration.md 示例同构的 createProtocolFetcher
    let accessToken = 'token-initial'
    const fetcher = createProtocolFetcher({
      defaultService: {
        format: 'code-msg-data',
        codeField: 'code',
        successCode: 'OK',
        msgField: 'msg',
        dataField: 'data',
      },
      headers: () => ({ Authorization: `Bearer ${accessToken}` }),
      refreshSession: async () => {
        accessToken = 'token-refreshed'
        return true
      },
      messages: {
        timeout: '请求超时，请稍后重试',
        httpError: '服务异常（HTTP {status}）',
      },
      transport: async (_url, init) => {
        const auth = (init.headers as Record<string, string>).Authorization
        if (auth === 'Bearer token-initial') {
          return new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', msg: '登录过期' }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ code: 'OK', msg: 'ok', data: { hello: 'world' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
    })
    const res = await fetcher({ method: 'get', url: '/api/pro-mock/ping' } as ApiObject, {})
    expect(res.status).toBe(0)
    expect((res.data as Record<string, unknown>).hello).toBe('world')
    expect(accessToken).toBe('token-refreshed')
  })

  it('/pro 专属营销布局不渲染文档侧栏（互不遮挡），一键点击「接入指南」进入指南且左侧显示 Pro 分组', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro')
    expect(host.querySelector('[data-pro-landing]')).toBeTruthy()
    expect(host.querySelector('aside'), '/pro marketing layout must not render DocView sidebar aside').toBeNull()

    const guideCta = findLink(host, '[data-pro-guide-cta]')
    expect(guideCta.getAttribute('href')).toBe('/docs/pro/getting-started')
    const demoCta = findLink(host, '[data-pro-demo-cta]')
    expect(demoCta.getAttribute('href')).toBe('/pro/demo')

    guideCta.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/docs/pro/getting-started'), { timeout: 10000 })
    await flushUi()

    expect(host.textContent).not.toContain('没有这份文档')
    const asides = host.querySelectorAll('aside')
    expect(asides.length).toBeGreaterThan(0)
    const sidebarText = asides[0]!.textContent || ''
    for (const item of proNav!) {
      expect(sidebarText, `sidebar must contain proNav item ${item.text}`).toContain(item.text)
    }
    // 指南页不显示通用开始/概念组（已切到 proGroups）
    expect(sidebarText).not.toContain('数据域与数据链')
    expect(host.querySelector('[data-pro-landing]')).toBeNull()
  })

  it('指南正文与侧栏可一键跳回 /pro/demo 与 /pro，/pro/demo 不会被改写成 /docs/pro/demo', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/docs/pro/auth-templates')
    await vi.waitFor(() => expect(host.textContent).not.toContain('加载文档'), { timeout: 10000 })
    await flushUi()

    const demoAnchor = [...host.querySelectorAll<HTMLAnchorElement>('article a')].find(
      (a) => a.getAttribute('href') === '/pro/demo',
    )
    expect(demoAnchor, 'markdown body should render /pro/demo link verbatim').toBeTruthy()
    demoAnchor!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo'), { timeout: 10000 })
    await flushUi(4)
    expect(host.querySelector('[data-pro-demo]')).toBeTruthy()

    // 再经 /pro 验证回跳宣传页（不串文档侧栏）
    await router.push('/pro')
    await flushUi(4)
    expect(host.querySelector('[data-pro-landing]')).toBeTruthy()
    expect(host.querySelector('aside')).toBeNull()
  })
})
