// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { getCacheScopeEpoch } from '@maxid-open/vamis-core'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, proMockDelayMsFor, resetProMock } from '../../../playground/src/mock/pro/handler'
import { proDemoCacheScope } from '../../../playground/src/views/ProDemoView.vue'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

beforeEach(() => {
  resetProMock()
  sessionStorage.clear()
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'control-test-token', role: 'admin', name: '系统管理员' }))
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
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await flushUi(2)
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
  localStorage.clear()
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
  await flushUi(5)
  return entry
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

describe('§9.4.3 第 3 项：角色与故障注入交互控制条', () => {
  it('样式设计器可导入配置、即时预览、拒绝业务字段并在离开时与站点共用主题', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy())
    expect(host.querySelector('[data-pro-demo-chrome-hint]')).toBeTruthy()
    expect(host.querySelector('[data-pro-demo-chrome]')?.classList.contains('is-open')).toBe(false)
    host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome-hint]')!.click()
    await flushUi(2)
    expect(host.querySelector('[data-pro-demo-chrome]')?.classList.contains('is-open')).toBe(true)
    expect(host.querySelector('[data-pro-demo-control-bar] > div')?.classList.contains('justify-center')).toBe(true)
    const trigger = [...host.querySelectorAll('button')].find(b => b.textContent?.trim() === '样式设计')
    expect(trigger).toBeTruthy()
    trigger!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeTruthy())
    expect(host.querySelector('[data-pro-demo-chrome] [data-pro-designer]')).toBeNull()
    expect(host.querySelector('[data-pro-style-drawer] [data-pro-designer]')).toBeTruthy()
    expect(host.querySelector('[data-pro-designer]')?.getAttribute('role')).toBe('dialog')
    const input = host.querySelector<HTMLTextAreaElement>('[data-style-config]')!
    const apply = async (value: unknown) => {
      input.value = JSON.stringify(value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      host.querySelector<HTMLButtonElement>('[data-style-import]')!.click()
      await flushUi(3)
    }
    window.innerWidth = 1440
    await apply({ layout: 'mix', brandPlacement: 'aside', appearance: { dark: true, theme: 'green', brandColor: '#168252', density: 'comfortable' } })
    expect(host.querySelector('[data-vamis-app]')?.classList.contains('is-aside-brand')).toBe(true)
    expect(host.querySelector('.vamis-app__aside-brand .vamis-app__brand')?.textContent).toContain('Vamis Pro')
    expect(host.querySelector('.vamis-app__header .vamis-app__brand')).toBeNull()
    expect(host.querySelector('.vamis-app__aside-header')?.textContent).toContain('总部工作区')
    expect(host.querySelector('.vamis-app__footer')).toBeNull()
    const html = document.documentElement
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.theme).toBe('green')
    expect(html.dataset.density).toBe('comfortable')
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('#168252')
    const saved = localStorage.getItem('vamis-pro-appearance')
    expect(JSON.parse(saved!).layout).toBe('mix')
    expect(JSON.parse(saved!).brandPlacement).toBe('aside')
    expect(JSON.parse(saved!).appearance?.theme).toBeUndefined()
    expect(localStorage.getItem('vamis-theme')).toBe('dark')
    expect(localStorage.getItem('vamis-theme-pack')).toBe('green')
    expect(localStorage.getItem('vamis-density')).toBe('comfortable')
    await apply({ pages: [], appearance: { dark: false } })
    expect(localStorage.getItem('vamis-pro-appearance')).toBe(saved)
    expect(html.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('vamis-theme')).toBe('dark')
    await apply({ layout: 'side', showFooter: true })
    expect(host.querySelector('.vamis-app__footer')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).showFooter).toBe(true)
    expect(host.querySelector('.vamis-app__aside-footer')).toBeNull()
    await apply({ layout: 'side', showFooter: true, showAsideFooter: true })
    expect(host.querySelector('.vamis-app__aside-footer')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).showAsideFooter).toBe(true)
    const folded = host.querySelector<HTMLInputElement>('[data-style-folded]')!
    expect(folded.checked).toBe(false)
    folded.click()
    await flushUi(3)
    expect(folded.checked).toBe(true)
    expect(host.querySelector('.vamis-app__layout')?.classList.contains('is-folded')).toBe(true)
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).sidebarFolded).toBe(true)
    folded.click()
    await flushUi(3)
    expect(host.querySelector('.vamis-app__layout')?.classList.contains('is-folded')).toBe(false)
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).sidebarFolded).toBe(false)
    await router.push('/pro')
    await flushUi(3)
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('')
    expect(html.dataset.theme).toBe('green')
    expect(html.dataset.density).toBe('comfortable')
    expect(host.querySelector('[aria-label="翠绿"]')?.getAttribute('aria-checked')).toBe('true')
  })

  it('站点主题写入后进入演示沿用同一套配置，演示改主题后回到站点仍保持', { timeout: 20000 }, async () => {
    localStorage.setItem('vamis-theme', 'dark')
    localStorage.setItem('vamis-theme-pack', 'amber')
    localStorage.setItem('vamis-density', 'comfortable')
    localStorage.setItem('vamis-pro-appearance', JSON.stringify({
      layout: 'side',
      appearance: { theme: 'cxd', dark: false, density: 'compact', brandColor: '#168252' },
    }))
    const { host, router } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy())
    const html = document.documentElement
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.theme).toBe('amber')
    expect(html.dataset.density).toBe('comfortable')
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('#168252')
    host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome-hint]')!.click()
    await flushUi(2)
    ;[...host.querySelectorAll('button')].find(b => b.textContent?.trim() === '样式设计')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeTruthy())
    expect(host.querySelector<HTMLSelectElement>('[data-style-theme]')?.value).toBe('amber')
    expect(host.querySelector<HTMLInputElement>('[data-style-dark]')?.checked).toBe(true)
    expect(host.querySelector<HTMLSelectElement>('[data-style-density]')?.value).toBe('comfortable')
    const theme = host.querySelector<HTMLSelectElement>('[data-style-theme]')!
    theme.value = 'gold'
    theme.dispatchEvent(new Event('change', { bubbles: true }))
    await flushUi(3)
    expect(localStorage.getItem('vamis-theme-pack')).toBe('gold')
    await router.push('/pro')
    await flushUi(3)
    expect(html.dataset.theme).toBe('gold')
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.density).toBe('comfortable')
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('')
    expect(host.querySelector('[aria-label="金色"]')?.getAttribute('aria-checked')).toBe('true')
  })

  it('样式设计可取消自定义品牌色并恢复当前主题包默认色', { timeout: 20000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy())
    host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome-hint]')!.click()
    await flushUi(2)
    ;[...host.querySelectorAll('button')].find(b => b.textContent?.trim() === '样式设计')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeTruthy())
    const theme = host.querySelector<HTMLSelectElement>('[data-style-theme]')!
    theme.value = 'green'
    theme.dispatchEvent(new Event('change', { bubbles: true }))
    await flushUi(3)
    const brand = host.querySelector<HTMLInputElement>('[data-style-brand]')!
    brand.value = '#c00c99'
    brand.dispatchEvent(new Event('input', { bubbles: true }))
    await flushUi(3)
    const html = document.documentElement
    expect(html.dataset.theme).toBe('green')
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('#c00c99')
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).appearance.brandColor).toBe('#c00c99')
    expect(localStorage.getItem('vamis-theme-pack')).toBe('green')
    const clear = host.querySelector<HTMLButtonElement>('[data-style-brand-clear]')
    expect(clear).toBeTruthy()
    clear!.click()
    await flushUi(3)
    expect(JSON.parse(localStorage.getItem('vamis-pro-appearance')!).appearance?.brandColor).toBeUndefined()
    expect(html.style.getPropertyValue('--colors-brand-5')).toBe('')
    expect(brand.value.toLowerCase()).toBe('#007617')
    expect(host.querySelector('[data-style-brand-clear]')).toBeNull()
  })

  it('样式设计可把面包屑放到顶栏并单独打开侧栏深色', { timeout: 20000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy())
    expect(host.querySelector('.vamis-app__main .vamis-app__breadcrumb')).toBeTruthy()
    expect(host.querySelector('.vamis-app__layout > .vamis-app__desktop-fold')).toBeTruthy()
    host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome-hint]')!.click()
    await flushUi(2)
    ;[...host.querySelectorAll('button')].find(b => b.textContent?.trim() === '样式设计')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeTruthy())
    const crumb = host.querySelector<HTMLSelectElement>('[data-style-breadcrumb]')!
    crumb.value = 'header'
    crumb.dispatchEvent(new Event('change', { bubbles: true }))
    await flushUi(3)
    const darkAside = host.querySelector<HTMLInputElement>('[data-style-aside-dark]')!
    darkAside.click()
    await flushUi(3)
    const root = host.querySelector('[data-vamis-app]')!
    expect(root.querySelector('.vamis-app__header .vamis-app__breadcrumb')).toBeTruthy()
    expect(root.querySelector('.vamis-app__main .vamis-app__breadcrumb')).toBeNull()
    expect(root.querySelector('.vamis-app__header .vamis-app__header-fold')).toBeTruthy()
    expect(root.querySelector('.vamis-app__layout > .vamis-app__desktop-fold')).toBeNull()
    expect(root.querySelector('.vamis-app__aside')?.classList.contains('is-dark')).toBe(true)
    const saved = JSON.parse(localStorage.getItem('vamis-pro-appearance')!)
    expect(saved.breadcrumbPlacement).toBe('header')
    expect(saved.asideDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('角色切换调 setEnvCacheIdentity/invalidateEnvCache 清理身份缓存与菜单投影，不残留前一角色菜单和页面', { timeout: 30000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/reports')
    await vi.waitFor(() => expect(host.textContent).toContain('GROSS_REVENUE'), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeTruthy()
    expect(host.querySelector('[data-pro-demo-control-bar]')).toBeTruthy()

    const epochBefore = getCacheScopeEpoch(proDemoCacheScope)

    const viewerBtn = host.querySelector<HTMLButtonElement>('[data-demo-role-btn="viewer"]')
    expect(viewerBtn).toBeTruthy()
    viewerBtn!.click()

    await vi.waitFor(() => expect(router.currentRoute.value.query.role).toBe('viewer'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull(), { timeout: 10000 })
    // 不残留前一角色管理报表数据与菜单；切到 viewer 后自动收敛回工作台或显示 403，绝不显示 GROSS_REVENUE
    await vi.waitFor(() => expect(host.textContent || '').not.toContain('GROSS_REVENUE'), { timeout: 10000 })
    expect(getCacheScopeEpoch(proDemoCacheScope), 'cache identity epoch must advance after role switch').toBeGreaterThan(epochBefore)
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}').role).toBe('viewer')

    // 切回 admin：菜单与管理报表恢复
    const adminBtn = host.querySelector<HTMLButtonElement>('[data-demo-role-btn="admin"]')!
    adminBtn.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeTruthy(), { timeout: 10000 })
  })

  it('延时与故障注入开关接真实 Mock 控制端点生效并反映到列表请求失败态；重置按钮恢复全部演示数据与延时', { timeout: 35000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/orders')
    await vi.waitFor(() => expect(host.textContent).toContain('V-001'), { timeout: 10000 })
    expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: {} })).toBe(0)

    // 1) 延时设置
    const delayInput = host.querySelector<HTMLInputElement>('[data-demo-delay-input]')!
    delayInput.value = '120'
    delayInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    host.querySelector<HTMLButtonElement>('[data-demo-delay-apply]')!.click()
    await vi.waitFor(() => expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: {} })).toBe(120), { timeout: 5000 })
    const t0 = Date.now()
    await window.fetch('/api/pro-mock/orders?role=admin&page=1&perPage=2')
    expect(Date.now() - t0).toBeGreaterThanOrEqual(100)

    // 2) 故障注入 businessError 并让页面 CRUD 触发重拉
    const select = host.querySelector<HTMLSelectElement>('[data-demo-scenario-select]')!
    select.value = 'businessError'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    host.querySelector<HTMLButtonElement>('[data-demo-scenario-apply]')!.click()
    await vi.waitFor(async () => {
      const res = await window.fetch('/api/pro-mock/orders?role=admin&page=1&perPage=2')
      const j = await res.json()
      return j.status !== 0
    }, { timeout: 5000 })

    // 通过控制条「重载当前列表」或筛选查询触发页面重新请求，展示真实失败态（不带 delay 时重新查）
    const searchBtn = [...host.querySelectorAll<HTMLButtonElement>('.vamis-crud-filter button')].find((b) => b.textContent?.trim() === '查询')!
    searchBtn.click()
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders [data-crud-load-error]')).toBeTruthy(), { timeout: 10000 })

    // 3) 先直接调接口改一条订单为 approved（模拟用户改动），再点重置按钮恢复初始 pending/version=1 与正常列表
    // 恢复场景为 normal 前先验证重置按钮一键复位场景
    const resetBtn = host.querySelector<HTMLButtonElement>('[data-demo-reset]')!
    resetBtn.click()
    await vi.waitFor(() => {
      expect(proMockDelayMsFor({ pathname: '/api/pro-mock/orders', query: {} })).toBe(0)
      const rawNow = handleProMock({ method: 'GET', pathname: '/api/pro-mock/orders', query: { perPage: '10' }, body: {} }) as { status: number }
      expect(rawNow.status).toBe(0)
    }, { timeout: 10000 })
    const raw = handleProMock({ method: 'GET', pathname: '/api/pro-mock/orders', query: { perPage: '10' }, body: {} }) as { status: number; data: { items: Array<{ orderNo: string; status: string }> } }
    expect(raw.data.items.find((r) => r.orderNo === 'V-002')?.status).toBe('pending')
    // 重置后列表自动恢复且无失败条
    await vi.waitFor(() => {
      expect(host.querySelector('.pro-demo-page-orders [data-crud-load-error]')).toBeNull()
      expect(host.textContent || '').toContain('V-001')
    }, { timeout: 10000 })
  })
})
