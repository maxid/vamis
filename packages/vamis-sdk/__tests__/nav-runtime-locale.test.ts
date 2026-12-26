import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
let roCallbacks: Array<() => void> = []

beforeEach(() => {
  roCallbacks = []
  roCallbacks = []
  vi.stubGlobal('ResizeObserver', class {
    cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb; roCallbacks.push(() => this.cb([], {} as ResizeObserver)) }
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mount(schema: Record<string, unknown>, locale = 'zh-CN', env: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, env as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function triggerOrderDropWithoutApi(host: HTMLElement) {
  const items = host.querySelectorAll<HTMLElement>('li.vamis-nav__item[data-nav-id]')
  const first = items[0]
  const second = items[1]
  const dt = { effectAllowed: '', setData() {}, setDragImage() {} }
  const start = new Event('dragstart', { bubbles: true, cancelable: true })
  Object.defineProperty(start, 'dataTransfer', { value: dt })
  first.dispatchEvent(start)
  await flush(4)
  const over = new MouseEvent('dragover', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 })
  second.dispatchEvent(over)
  await flush(4)
  second.dispatchEvent(new MouseEvent('drop', { bubbles: true, cancelable: true }))
  await flush(8)
}

describe('B-F01 Nav runtime i18n for fixed aria, drag title and save-order fallback', () => {
  it('localizes search/clear/cancel/scroll aria, drag sort title and saveOrderApi alert with core keys reused and host overrides', async () => {
    const sKey = 'Nav.clearSearch'
    try {
      registerLocale('zh-CN', { [sKey]: '宿主预置清搜' })
      registerLocale('en-US', { [sKey]: 'Host preset clear' })
      const searchNav = mount({
        type: 'nav',
        searchable: true,
        draggable: true,
        links: [{ label: '首页甲' }, { label: '文档乙' }],
      })
      await flush()
      const input = searchNav.host.querySelector<HTMLInputElement>('.vamis-searchbox__input')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '文档')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(4)

      const clearBtn = () => searchNav.host.querySelector<HTMLElement>('.vamis-searchbox__clear')!
      expect(clearBtn().getAttribute('aria-label')).toBe('宿主预置清搜')
      expect(searchNav.host.querySelector<HTMLElement>('.vamis-nav__drag')?.getAttribute('title')).toBe('拖拽排序')

      extendLocale('en-US', { [sKey]: 'Host extended clear' })
      searchNav.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(clearBtn().getAttribute('aria-label')).toBe('Host extended clear')
      expect(input.getAttribute('placeholder')).toBe('Enter')
      expect(searchNav.host.querySelector<HTMLElement>('.vamis-searchbox__btn')?.getAttribute('aria-label')).toBe('Search')
      expect(searchNav.host.querySelector<HTMLElement>('.vamis-nav__drag')?.getAttribute('title')).toBe('Drag to sort')
      clearBtn().click()
      await flush(4)
      expect(input.value).toBe('')

      registerLocale('zh-CN', { [sKey]: '清除搜索' })
      registerLocale('en-US', { [sKey]: 'Clear search' })
      const clean = mount({ type: 'nav', searchable: true, links: [{ label: '甲' }] })
      await flush()
      expect(clean.host.querySelector('.vamis-searchbox__btn')?.getAttribute('aria-label')).toBe('搜索')

      const mini = mount({ type: 'nav', searchable: true, searchConfig: { mini: true }, links: [{ label: '甲' }] })
      await flush()
      mini.host.querySelector<HTMLElement>('.vamis-searchbox__btn')!.click()
      await flush(4)
      const miniCancel = mini.host.querySelectorAll<HTMLElement>('.vamis-searchbox__btn')
      const cancelBtn = [...miniCancel].find((b) => b.getAttribute('aria-label') === '取消搜索')!
      expect(cancelBtn).toBeTruthy()
      mini.scoped.updateProps({ locale: 'en-US' })
      await flush()
      const cancelEn = [...mini.host.querySelectorAll<HTMLElement>('.vamis-searchbox__btn')].find((b) => b.getAttribute('aria-label') === 'Cancel search')
      expect(cancelEn, 'cancel search aria should localize to en').toBeTruthy()

      const swipe = mount({
        type: 'nav',
        stacked: false,
        mode: 'horizontal',
        links: [{ label: '宽项一' }, { label: '宽项二' }],
        overflow: { enable: true, mode: 'swipe' },
      })
      await flush()
      const main = swipe.host.querySelector<HTMLElement>('.vamis-nav__menu-main')!
      Object.defineProperty(main, 'clientWidth', { value: 80, configurable: true })
      Object.defineProperty(main, 'scrollWidth', { value: 400, configurable: true })
      // Trigger ResizeObserver callback captured by component.
      const roInstances = (globalThis as unknown as { ResizeObserver: unknown })
      void roInstances
      // Call ResizeObserver callbacks by re-running instances via spy on constructor list: stub stored below.
      for (const fn of roCallbacks) fn()
      // Direct window resize does not run updateSwipeMetrics; trigger scroll listener path is arrow-only, so invoke via registered ResizeObserver callbacks from constructor mock:
      await flush(6)
      const leftArrow = swipe.host.querySelector<HTMLElement>('.vamis-nav__scroll-arrow--left')
      if (leftArrow) {
        expect(leftArrow.getAttribute('aria-label')).toBe('向左滚动')
        swipe.scoped.updateProps({ locale: 'en-US' })
        await flush()
        expect(swipe.host.querySelector<HTMLElement>('.vamis-nav__scroll-arrow--left')?.getAttribute('aria-label')).toBe('Scroll left')
        expect(swipe.host.querySelector<HTMLElement>('.vamis-nav__scroll-arrow--right')?.getAttribute('aria-label')).toBe('Scroll right')
      } else {
        throw new Error('Expected swipe overflow arrows to render after ResizeObserver metrics update')
      }

      const alertSpy = vi.fn()
      const orderNav = mount({ type: 'nav', draggable: true, links: [{ label: '一' }, { label: '二' }] }, 'zh-CN', { alert: alertSpy })
      await flush()
      await triggerOrderDropWithoutApi(orderNav.host)
      expect(alertSpy).toHaveBeenCalledTimes(1)
      expect(alertSpy.mock.calls[0][0]).toBe('NAV saveOrderApi is required!')

      orderNav.scoped.updateProps({ locale: 'en-US' })
      await flush()
      await triggerOrderDropWithoutApi(orderNav.host)
      expect(alertSpy).toHaveBeenCalledTimes(2)
      expect(alertSpy.mock.calls[1][0]).toBe('saveOrderApi is required to save menu order')
    } finally {
      registerLocale('zh-CN', { [sKey]: '清除搜索' })
      registerLocale('en-US', { [sKey]: 'Clear search' })
    }
  }, 20000)
})
