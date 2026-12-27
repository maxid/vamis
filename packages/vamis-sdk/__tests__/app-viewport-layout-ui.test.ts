import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import '@maxid-open/vamis'
import { embed } from '../src/embed'

const initialWidth = window.innerWidth
const initialUrl = window.location.href
const mounts: ReturnType<typeof embed>[] = []

function resize(width: number) {
  window.innerWidth = width
  window.dispatchEvent(new Event('resize'))
}

function mount(options: Record<string, unknown>, path = '', width = 1440) {
  resize(width)
  window.history.replaceState({}, '', `/index.html${path ? `#${path}` : ''}`)
  const host = document.createElement('div')
  document.body.appendChild(host)
  mounts.push(embed(host, {
    type: 'app',
    viewport: true,
    brandName: '企业后台',
    logo: '/logo.svg',
    header: [{ type: 'button', label: '用户中心' }],
    pages: [
      { label: '登录', url: '/login', visible: false, bare: true, schema: 'LOGIN' },
      { label: '业务', children: [
        { label: '工作台', icon: 'fa fa-home', url: '/dashboard', schema: 'DASHBOARD' },
        { label: '订单', url: '/orders', schema: 'ORDERS' },
      ] },
      { label: '系统', url: '/system', children: [
        { label: '设置', url: 'settings', schema: 'SETTINGS' },
        { label: '成员', url: 'members', schema: 'MEMBERS' },
        { label: '详情', url: 'members/:id', schema: 'MEMBER ${params.id}' },
      ] },
      { label: '关于', url: '/about', schema: 'ABOUT' },
    ],
    ...options,
  }))
  return host
}

afterEach(() => {
  while (mounts.length) mounts.pop()!.unmount()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', initialUrl)
  resize(initialWidth)
})

describe('App 视口外壳', () => {
  it('viewport 默认侧栏：顶栏品牌与用户区、可配置宽高、初始折叠与可访问的边界开关', async () => {
    const host = mount({ sidebarWidth: 268, headerHeight: 62, sidebarFolded: true, collapsibleSidebar: true })
    await vi.waitFor(() => expect(host.textContent).toContain('DASHBOARD'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.dataset.appLayout).toBe('side')
    expect(root.classList.contains('vamis-app--viewport')).toBe(true)
    expect(root.style.getPropertyValue('--app-sidebar-width')).toBe('268px')
    expect(root.style.getPropertyValue('--app-header-height')).toBe('62px')
    expect(root.querySelector('.vamis-app__header img')?.getAttribute('src')).toBe('/logo.svg')
    expect(root.querySelector('.vamis-app__header .vamis-app__brand')?.textContent).toBe('企业后台')
    expect(root.querySelector('.vamis-app__tools button')?.textContent).toContain('用户中心')
    expect(root.querySelector('.vamis-app__main .vamis-app__breadcrumb')?.textContent).toContain('工作台')
    const layout = root.querySelector('.vamis-app__layout')!
    const toggle = layout.querySelector<HTMLButtonElement>(':scope > .vamis-app__desktop-fold')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.querySelector('svg')).toBeTruthy()
    expect(layout.classList.contains('is-folded')).toBe(true)
    expect(layout.querySelector('.vamis-app__aside [aria-current="page"]')?.getAttribute('aria-label')).toBe('工作台')
    toggle.click()
    await nextTick()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(layout.classList.contains('is-folded')).toBe(false)
  })

  it('top 顶栏直接访问各组可见页面，不保留侧栏或把纯路径前缀当作可点击页面', async () => {
    const host = mount({ layout: 'top', collapsibleSidebar: true }, '/orders')
    await vi.waitFor(() => expect(host.textContent).toContain('ORDERS'))
    const menu = host.querySelector('.vamis-app__header .vamis-app__top-nav')
    expect(menu).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside, .vamis-app__desktop-fold')).toBeNull()
    expect([...menu!.querySelectorAll('button')].map(item => item.getAttribute('data-app-path'))).toEqual([
      '/dashboard', '/orders', '/system/settings', '/system/members', '/about',
    ])
    menu!.querySelector<HTMLButtonElement>('[data-app-path="/system/settings"]')!.click()
    await vi.waitFor(() => expect(host.textContent).toContain('SETTINGS'))
    expect(window.location.hash).toBe('#/system/settings')
    expect(menu!.querySelector('[aria-current="page"]')?.textContent).toContain('设置')
  })

  it('mix 由已提交的路由决定一级高亮和二级菜单；切组进入首个可见子页，独立页不留空列', async () => {
    const host = mount({ layout: 'mix', collapsibleSidebar: true }, '/system/members/42')
    await vi.waitFor(() => expect(host.textContent).toContain('MEMBER 42'))
    const primary = [...host.querySelectorAll<HTMLButtonElement>('.vamis-app__top-nav button')]
    const secondary = () => [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map(el => el.textContent?.trim())
    expect(primary.map(item => item.textContent?.trim())).toEqual(['业务', '系统', '关于'])
    expect(primary[1].classList.contains('is-active')).toBe(true)
    expect(secondary()).toEqual(['设置', '成员'])
    primary[0].click()
    await vi.waitFor(() => expect(host.textContent).toContain('DASHBOARD'))
    expect(secondary()).toEqual(['工作台', '订单'])
    expect(primary[0].classList.contains('is-active')).toBe(true)
    primary[1].click()
    await vi.waitFor(() => expect(host.textContent).toContain('SETTINGS'))
    expect(window.location.hash).toBe('#/system/settings')
    primary[2].click()
    await vi.waitFor(() => expect(host.textContent).toContain('ABOUT'))
    expect(host.querySelector('.vamis-app__aside, .vamis-app__desktop-fold')).toBeNull()
  })

  it.each(['side', 'top', 'mix'])('375px %s 统一抽屉，关闭折叠不禁用移动导航，焦点可回到触发器', async layout => {
    const host = mount({ layout, collapsibleSidebar: false, sidebarFolded: true }, '/dashboard', 375)
    await vi.waitFor(() => expect(host.textContent).toContain('DASHBOARD'))
    expect(host.querySelector('.vamis-app__top-nav, .vamis-app__desktop-fold')).toBeNull()
    const trigger = host.querySelector<HTMLButtonElement>('.vamis-app__header .vamis-app__mobile-trigger')!
    expect(trigger?.getAttribute('aria-expanded')).toBe('false')
    const drawer = host.querySelector<HTMLElement>('.vamis-app__aside')!
    expect(drawer.hasAttribute('inert')).toBe(true)
    trigger.click()
    await nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(drawer.getAttribute('aria-modal')).toBe('true')
    expect(drawer.hasAttribute('inert')).toBe(false)
    expect(host.querySelector('.vamis-app__main')!.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(drawer.querySelector('[data-app-path="/dashboard"]'))
    const close = drawer.querySelector<HTMLButtonElement>('.vamis-app__mobile-close')!
    close.focus()
    close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }))
    expect(document.activeElement).toBe(drawer.querySelector('[data-app-path="/about"]'))
    drawer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.activeElement).toBe(trigger)
    trigger.click()
    await nextTick()
    host.querySelector<HTMLElement>('.vamis-app__backdrop')!.click()
    await nextTick()
    expect(document.activeElement).toBe(trigger)
    trigger.click()
    await nextTick()
    drawer.querySelector<HTMLButtonElement>('[data-app-path="/system/members"]')!.click()
    await vi.waitFor(() => expect(host.textContent).toContain('MEMBERS'))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
    trigger.click()
    await nextTick()
    resize(1440)
    await nextTick()
    expect(host.querySelector('.vamis-app__backdrop, .vamis-app__mobile-trigger, .vamis-app__desktop-fold')).toBeNull()
    expect(host.querySelector('.vamis-app__main')!.hasAttribute('inert')).toBe(false)
    expect(host.querySelector('.vamis-app__top-nav') !== null).toBe(layout !== 'side')
    expect(host.querySelector('.vamis-app__aside') !== null).toBe(layout !== 'top')
  })

  it('无 hash 时跳过隐藏登录页，bare 登录不渲染后台壳', async () => {
    const host = mount({ layout: 'side' })
    await vi.waitFor(() => expect(host.textContent).toContain('DASHBOARD'))
    expect(host.textContent).not.toContain('LOGIN')
    expect(host.querySelector('.vamis-app__header')).toBeTruthy()
    window.history.replaceState({}, '', '/index.html#/login')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.waitFor(() => expect(host.textContent).toContain('LOGIN'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.classList.contains('vamis-app--shell')).toBe(false)
    expect(root.dataset.appLayout).toBeUndefined()
    expect(host.querySelector('.vamis-app__header, .vamis-app__aside, .vamis-app__brand')).toBeNull()
    expect(host.textContent).not.toContain('DASHBOARD')
  })

  it('未声明 layout/viewport 的旧 App 保持原壳，不挂显式布局类', async () => {
    resize(1440)
    window.history.replaceState({}, '', '/index.html')
    const host = document.createElement('div')
    document.body.appendChild(host)
    mounts.push(embed(host, {
      type: 'app',
      brandName: '旧后台',
      pages: [{ label: '首页', url: '/home', schema: 'LEGACY_HOME' }],
    }))
    await vi.waitFor(() => expect(host.textContent).toContain('LEGACY_HOME'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.dataset.appLayout).toBeUndefined()
    expect(root.classList.contains('vamis-app--shell')).toBe(false)
    expect(root.classList.contains('vamis-app--viewport')).toBe(false)
    expect(root.classList.contains('rounded-lg')).toBe(true)
    expect(host.querySelector('.vamis-app__header, .vamis-app__desktop-fold, .vamis-app__mobile-trigger')).toBeNull()
    expect(host.querySelector('.vamis-app__brand')?.textContent).toBe('旧后台')
    expect(host.querySelector('[data-app-path="/home"]')).toBeTruthy()
  })
})
