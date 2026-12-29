import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'
const mounts: Array<{ app: VamisScoped; host: HTMLElement }> = []
const initialUrl = window.location.href
const initialWidth = window.innerWidth

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

async function settleInitialMotion() {
  await nextTick()
  await nextFrame()
  await nextFrame()
  await nextFrame()
}

function mount(schema: Record<string, unknown>, width = 1440, path = '/dashboard') {
  window.innerWidth = width
  window.dispatchEvent(new Event('resize'))
  window.history.replaceState({}, '', `/index.html#${path}`)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = embed(host, {
    type: 'app',
    viewport: true,
    collapsibleSidebar: true,
    brandName: '企业工作台',
    ...schema,
  }, undefined, { notify: () => {} })
  mounts.push({ app, host })
  return host
}

function defaultPages() {
  return [
    {
      label: '业务中心',
      icon: 'fa fa-folder',
      children: [
        { label: '工作台', icon: 'fa fa-home', url: '/dashboard', schema: { type: 'page', body: 'DASH_BODY' } },
        { label: '订单', icon: 'fa fa-list', url: '/orders', schema: { type: 'page', body: 'ORDERS_BODY' } },
      ],
    },
    { label: '关于', url: '/about', schema: { type: 'page', body: 'ABOUT_BODY' } },
  ]
}

afterEach(() => {
  vi.useRealTimers()
  while (mounts.length) {
    const item = mounts.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', initialUrl)
  window.innerWidth = initialWidth
  window.dispatchEvent(new Event('resize'))
})

describe('App motion / menuStyle / submenu 过渡底座', () => {
  it('默认零漂移：无 motion/menuStyle/progressBar 类与属性，子菜单保持原 v-if 行为', async () => {
    const host = mount({ pages: defaultPages() })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.classList.contains('vamis-app--motion')).toBe(false)
    expect(root.classList.contains('vamis-app--motion-sidebar')).toBe(false)
    expect(root.classList.contains('is-expanding')).toBe(false)
    expect(root.classList.contains('is-without-motion')).toBe(false)
    expect(root.hasAttribute('data-menu-style')).toBe(false)
    expect(root.style.getPropertyValue('--pro-motion-duration')).toBe('')
    expect(root.style.getPropertyValue('--app-folded-width')).toBe('')
    expect(root.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)
    expect(root.querySelectorAll('.vamis-app__submenu-wrap')).toHaveLength(0)

    const parent = root.querySelector<HTMLButtonElement>('[data-app-submenu="业务中心"]')!
    expect(parent.getAttribute('aria-expanded')).toBe('true')
    expect(root.querySelector('.vamis-app__submenu-children')).toBeTruthy()
    parent.click()
    await nextTick()
    expect(parent.getAttribute('aria-expanded')).toBe('false')
    expect(root.querySelector('.vamis-app__submenu-children')).toBeNull()
    parent.click()
    await nextTick()
    expect(root.querySelector('.vamis-app__submenu-children')).toBeTruthy()
  })

  it('motion: true 开启根类与时长变量，自定义时长/折叠宽度生效，越界夹紧', async () => {
    const host = mount({ motion: true, pages: defaultPages() })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.classList.contains('vamis-app--motion')).toBe(true)
    expect(root.classList.contains('vamis-app--motion-sidebar')).toBe(true)
    expect(root.style.getPropertyValue('--pro-motion-duration')).toBe('280ms')
    expect(root.style.getPropertyValue('--app-folded-width')).toBe('')

    const custom = mount({ motion: { durationMs: 320, collapseWidth: 80 }, pages: defaultPages() })
    await vi.waitFor(() => expect(custom.textContent).toContain('DASH_BODY'))
    const customRoot = custom.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(customRoot.style.getPropertyValue('--pro-motion-duration')).toBe('320ms')
    expect(customRoot.style.getPropertyValue('--app-folded-width')).toBe('80px')

    const clamped = mount({ motion: { durationMs: 999, collapseWidth: 10, sidebar: false }, pages: defaultPages() })
    await vi.waitFor(() => expect(clamped.textContent).toContain('DASH_BODY'))
    const clampedRoot = clamped.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(clampedRoot.style.getPropertyValue('--pro-motion-duration')).toBe('500ms')
    expect(clampedRoot.style.getPropertyValue('--app-folded-width')).toBe('48px')
    expect(clampedRoot.classList.contains('vamis-app--motion-sidebar')).toBe(false)
  })

  it('is-expanding 编排：展开期间带类、durationMs 后移除，连续点击无残留', async () => {
    const host = mount({ motion: { durationMs: 280 }, pages: defaultPages() })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    await settleInitialMotion()
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    await vi.waitFor(() => expect(root.classList.contains('is-without-motion')).toBe(false))

    const toggle = root.querySelector<HTMLButtonElement>('.vamis-app__desktop-fold')!
    vi.useFakeTimers()
    try {
      toggle.click() // fold
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(false)
      toggle.click() // expand
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(true)
      vi.advanceTimersByTime(279)
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(true)
      vi.advanceTimersByTime(2)
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(false)

      toggle.click()
      await nextTick()
      toggle.click()
      await nextTick()
      toggle.click()
      await nextTick()
      toggle.click() // final expand
      await nextTick()
      expect(toggle.getAttribute('aria-expanded')).toBe('true')
      expect(root.classList.contains('is-expanding')).toBe(true)
      vi.advanceTimersByTime(280)
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(false)
      vi.advanceTimersByTime(10000)
      await nextTick()
      expect(root.classList.contains('is-expanding')).toBe(false)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('is-without-motion：首帧抑制并恢复，跨窄屏断点变化时重新抑制并恢复', async () => {
    const host = mount({ motion: true, pages: defaultPages() }, 1440)
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.classList.contains('is-without-motion')).toBe(true)
    await vi.waitFor(() => expect(root.classList.contains('is-without-motion')).toBe(false))

    window.innerWidth = 800
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(root.classList.contains('is-without-motion')).toBe(true)
    await vi.waitFor(() => expect(root.classList.contains('is-without-motion')).toBe(false))

    window.innerWidth = 1280
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(root.classList.contains('is-without-motion')).toBe(true)
    await vi.waitFor(() => expect(root.classList.contains('is-without-motion')).toBe(false))
  })

  it('motion.submenu 子菜单 aria-expanded / inert / 延迟卸载与键盘 Tab 隔离', async () => {
    const host = mount({
      motion: { sidebar: true, submenu: true, durationMs: 280 },
      pages: defaultPages(),
    })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    const parent = root.querySelector<HTMLButtonElement>('[data-app-submenu="业务中心"]')!
    const wrap = root.querySelector<HTMLElement>('.vamis-app__submenu-wrap')!
    expect(wrap).toBeTruthy()
    expect(parent.getAttribute('aria-expanded')).toBe('true')
    expect(wrap.classList.contains('is-closed')).toBe(false)
    expect(wrap.hasAttribute('inert')).toBe(false)

    parent.click() // close
    await nextTick()
    expect(parent.getAttribute('aria-expanded')).toBe('false')
    expect(wrap.classList.contains('is-closed')).toBe(true)
    expect(wrap.hasAttribute('inert')).toBe(true)
    expect(wrap.getAttribute('aria-hidden')).toBe('true')

    const tabbablesWhileClosing = [...document.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.closest('[inert]'))
    expect(tabbablesWhileClosing.some((el) => wrap.contains(el))).toBe(false)

    await vi.waitFor(() => expect(wrap.querySelector('.vamis-app__submenu-children')).toBeNull(), { timeout: 1000 })
    expect(wrap.querySelectorAll('button')).toHaveLength(0)
    const tabbablesAfterClose = [...document.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.closest('[inert]'))
    expect(tabbablesAfterClose.some((el) => wrap.contains(el))).toBe(false)

    parent.click() // reopen
    await nextTick()
    expect(parent.getAttribute('aria-expanded')).toBe('true')
    expect(wrap.classList.contains('is-closed')).toBe(false)
    expect(wrap.hasAttribute('inert')).toBe(false)
    expect(wrap.querySelector('.vamis-app__submenu-children')).toBeTruthy()
    expect(wrap.querySelector<HTMLButtonElement>('[data-app-path="/orders"]')?.tabIndex).toBe(0)
  })

  it('menuStyle: indicator 单独开启也生效，激活项带 is-active，不触发 motion 类', async () => {
    const host = mount({ menuStyle: 'indicator', pages: defaultPages() })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    const root = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(root.getAttribute('data-menu-style')).toBe('indicator')
    expect(root.classList.contains('vamis-app--motion')).toBe(false)
    const active = root.querySelector<HTMLElement>('.vamis-app__nav.is-active')!
    expect(active).toBeTruthy()
  })

  it('motion.page fade：key 不含 query，仅改 query 不重建输入 DOM 且草稿保留，改 path 正常切换', async () => {
    const host = mount(
      {
        motion: { page: 'fade' },
        pages: [
          {
            label: '表单页',
            url: '/work',
            schema: {
              type: 'page',
              body: { type: 'form', body: [{ type: 'input-text', name: 'draft', label: '草稿' }] },
            },
          },
          { label: '其它页', url: '/other', schema: { type: 'page', body: 'OTHER_ROUTE_BODY' } },
        ],
      },
      1440,
      '/work?tab=a',
    )
    await vi.waitFor(() => expect(host.querySelector('.vamis-form input, input')).toBeTruthy())
    expect(host.querySelector('.vamis-app__page-transition')).toBeTruthy()
    const input = host.querySelector<HTMLInputElement>('.vamis-form input, input')!
    input.value = 'keep-me'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    window.history.replaceState({}, '', '/index.html#/work?tab=b')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await sleep(300)
    await nextTick()
    expect(host.querySelector<HTMLInputElement>('.vamis-form input, input')).toBe(input)
    expect(input.value).toBe('keep-me')

    window.history.replaceState({}, '', '/index.html#/other')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.waitFor(() => expect(host.textContent).toContain('OTHER_ROUTE_BODY'), { timeout: 2000 })
    expect(host.querySelector('.vamis-app__page-transition input')).toBeNull()
  })
})
