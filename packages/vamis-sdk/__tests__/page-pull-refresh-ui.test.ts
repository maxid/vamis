import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const originalIO = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver

beforeEach(() => {
  class VisibleIntersectionObserver {
    constructor(private callback: (entries: Array<{ isIntersecting: boolean }>) => void) {}
    observe(el: Element) {
      this.callback([{ isIntersecting: true, target: el } as never])
    }
    disconnect() {}
  }
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
    VisibleIntersectionObserver
})

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  if (originalIO === undefined) {
    delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
  } else {
    ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = originalIO
  }
  vi.useRealTimers()
})

function mount(
  schema: unknown,
  env?: Parameters<typeof embed>[3],
  props?: Parameters<typeof embed>[2],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, env)
  mounts.push(scoped)
  return { host, scoped }
}

function touch(target: Element, type: 'touchstart' | 'touchmove' | 'touchend', x = 100, y = 100) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
  })
  target.dispatchEvent(event)
  return event
}

async function drag(target: Element, toY: number, startY = 100) {
  touch(target, 'touchstart', 100, startY)
  await nextTick()
  touch(target, 'touchmove', 100, toY)
  await nextTick()
}

function pageSchema(pullRefresh?: unknown, initApi?: string) {
  return {
    type: 'page',
    ...(initApi ? { initApi } : {}),
    ...(pullRefresh === undefined ? {} : { pullRefresh }),
    body: [{ type: 'tpl', tpl: '当前时间是：${date}' }],
  }
}

describe('Page pullRefresh gating and DOM', () => {
  it('does not render the wrapper on desktop, when disabled, or without config', async () => {
    const desktop = mount(pageSchema({ disabled: false }), { notify: vi.fn() })
    await nextTick()
    expect(desktop.host.querySelector('.vamis-pull-refresh')).toBeNull()
    expect(desktop.host.querySelector('.vamis-page__content')).not.toBeNull()

    const disabled = mount(pageSchema({ disabled: true }), { mobileUI: true, notify: vi.fn() })
    await nextTick()
    expect(disabled.host.querySelector('.vamis-pull-refresh')).toBeNull()

    const omitted = mount(pageSchema(undefined), { mobileUI: true, notify: vi.fn() })
    await nextTick()
    expect(omitted.host.querySelector('.vamis-pull-refresh')).toBeNull()

    const useMobileOff = mount(
      { ...pageSchema({ disabled: false }), useMobileUI: false },
      { mobileUI: true, notify: vi.fn() },
    )
    await nextTick()
    expect(useMobileOff.host.querySelector('.vamis-pull-refresh')).toBeNull()
  })

  it('wraps the Page content on mobile and mirrors the Amis header / wrap structure', async () => {
    const { host } = mount(pageSchema({ disabled: false }), { mobileUI: true, notify: vi.fn() })
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')
    const header = host.querySelector<HTMLElement>('.vamis-pull-refresh__header')
    expect(root).not.toBeNull()
    expect(root?.querySelector('.vamis-pull-refresh__wrap > .vamis-page__content')).not.toBeNull()
    expect(wrap?.style.transform).toBe('translate3d(0, 0px, 0)')
    expect(wrap?.style.touchAction).toBe('none')
    expect(header?.textContent).toBe('')
    expect(host.querySelector('.vamis-pull-refresh__footer')).toBeNull()
    expect(root?.parentElement?.classList.contains('vamis-page')).toBe(true)
  })

  it('honors schema.mobileUI over env and renders the footer for direction up', async () => {
    const explicit = mount(
      { ...pageSchema({ disabled: false }), mobileUI: true },
      { notify: vi.fn() },
    )
    await nextTick()
    expect(explicit.host.querySelector('.vamis-pull-refresh')).not.toBeNull()

    const up = mount(
      pageSchema({ disabled: false, direction: 'up', showIcon: false }),
      { mobileUI: true, notify: vi.fn() },
    )
    await nextTick()
    expect(up.host.querySelector('.vamis-pull-refresh__header')).toBeNull()
    expect(up.host.querySelector('.vamis-pull-refresh__footer')).not.toBeNull()
    const wrap = up.host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')
    expect(wrap?.style.touchAction).toBe('')
    await drag(up.host.querySelector('.vamis-pull-refresh')!, 40)
    expect(wrap?.style.transform).toBe('translate3d(0, -43px, 0)')
    expect(up.host.querySelector('.vamis-pull-refresh__footer')?.textContent).toBe('释放即可刷新...')
  })
})

describe('Page pullRefresh gesture, loading and reload', () => {
  it('updates text and offset through pulling / loosing and resets below the threshold', async () => {
    const notify = vi.fn()
    const { host } = mount(pageSchema({ disabled: false }), { mobileUI: true, notify })
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')!
    const header = host.querySelector<HTMLElement>('.vamis-pull-refresh__header')!

    await drag(root, 120, 100)
    expect(wrap.style.transform).toBe('translate3d(0, 20px, 0)')
    expect(header.textContent).toBe('下拉即可刷新...')

    touch(root, 'touchmove', 100, 160)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 43px, 0)')
    expect(header.textContent).toBe('释放即可刷新...')

    touch(root, 'touchmove', 100, 118)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 18px, 0)')
    expect(header.textContent).toBe('下拉即可刷新...')

    touch(root, 'touchend')
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')
    expect(header.textContent).toBe('')
    expect(notify).not.toHaveBeenCalled()
  })

  it('ignores horizontal gestures and top-level pullingText like Amis 6.13.0', async () => {
    const { host } = mount(
      pageSchema({
        disabled: false,
        pullingText: '顶层文案不生效',
        loosingText: '顶层释放不生效',
        contentText: { pullingText: '继续下拉', loosingText: '可以释放了' },
      }),
      { mobileUI: true, notify: vi.fn() },
    )
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')!
    const header = host.querySelector<HTMLElement>('.vamis-pull-refresh__header')!

    touch(root, 'touchstart', 100, 100)
    touch(root, 'touchmove', 140, 102)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')
    // 方向一旦锁成 horizontal，同一次手势的后续纵向移动也忽略（对齐 Amis use-touch）。
    touch(root, 'touchmove', 104, 130)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')

    touch(root, 'touchstart', 100, 100)
    touch(root, 'touchmove', 104, 120)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 20px, 0)')
    expect(header.textContent).toBe('继续下拉')
    touch(root, 'touchmove', 104, 130)
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 29px, 0)')
    expect(header.textContent).toBe('可以释放了')
  })

  it('dispatches pullRefresh, reloads initApi, shows the Page overlay and updates data', async () => {
    const notify = vi.fn()
    let resolveSecond!: (value: unknown) => void
    let call = 0
    const fetcher = vi.fn(() => {
      call += 1
      if (call === 1) {
        return Promise.resolve({ status: 0, msg: '', data: { date: '2026-12-22' } })
      }
      return new Promise((resolve) => {
        resolveSecond = resolve
      })
    })
    const { host } = mount(
      {
        ...pageSchema({ disabled: false }, '/api/mock2/page/initData'),
        onEvent: {
          pullRefresh: {
            actions: [{ actionType: 'toast', args: { msg: 'refresh:${date}' } }],
          },
        },
      },
      { mobileUI: true, notify, fetcher },
    )
    await nextTick()
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(host.textContent).toContain('2026-12-22'))
    expect(host.querySelector('.vamis-page__body .vamis-spinner--overlay')).toBeNull()

    const root = host.querySelector('.vamis-pull-refresh')!
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')!
    await drag(root, 180, 100)
    expect(wrap.style.transform).toBe('translate3d(0, 48px, 0)')
    touch(root, 'touchend')
    await nextTick()

    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(notify).toHaveBeenCalled())
    expect(notify.mock.calls.some((c) => c[1] === 'refresh:2026-12-22')).toBe(true)
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-page__body .vamis-spinner--overlay')).not.toBeNull()
    })
    resolveSecond({ status: 0, msg: '', data: { date: '2026-12-23' } })
    await vi.waitFor(() => expect(host.textContent).toContain('2026-12-23'))
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-page__body .vamis-spinner--overlay')).toBeNull()
    })
  })

  it('does not reload when pullRefresh is prevented', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { date: '2026-12-22' } }))
    const { host } = mount(
      {
        ...pageSchema({ disabled: false }, '/api/mock2/page/initData'),
        onEvent: { pullRefresh: { actions: [{ actionType: 'preventDefault' }] } },
      },
      { mobileUI: true, notify: vi.fn(), fetcher },
    )
    await nextTick()
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    await drag(root, 190, 100)
    touch(root, 'touchend')
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')?.style.transform).toBe(
      'translate3d(0, 0px, 0)',
    )
  })

  it('supports contentText, loadingDuration, loading spinner/color and successDuration', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { date: '2026-12-22' } }))
    const schema = {
      ...pageSchema(
        {
          disabled: false,
          loading: true,
          loadingDuration: 5000,
          successDuration: 40,
          color: 'rgb(1, 2, 3)',
          contentText: {
            normalText: '正常',
            pullingText: '继续下拉',
            loosingText: '可以释放了',
            loadingText: '加载中...',
            successText: '加载成功',
            completedText: '没有更多了',
          },
        },
        '/api/mock2/page/initData',
      ),
    }
    const { host, scoped } = mount(schema, { mobileUI: true, notify: vi.fn(), fetcher })
    await nextTick()
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')!
    const header = host.querySelector<HTMLElement>('.vamis-pull-refresh__header')!

    await drag(root, 160, 100)
    expect(wrap.style.transform).toBe('translate3d(0, 43px, 0)')
    expect(header.textContent).toBe('加载中...')
    // loading: true 时只有 props.loading 控制 Spinner（Amis PullRefresh 源码）
    expect(host.querySelector('.vamis-pull-refresh__spinner svg')).not.toBeNull()
    expect(header.style.color).toBe('rgb(1, 2, 3)')
    expect(header.style.getPropertyValue('--Spinner-color')).toBe('rgb(1, 2, 3)')

    touch(root, 'touchend')
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 28px, 0)')
    expect(header.textContent).toBe('加载中...')
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))

    scoped.updateSchema({
      ...schema,
      pullRefresh: { ...(schema.pullRefresh as Record<string, unknown>), loading: false },
    })
    await nextTick()
    expect(header.textContent).toBe('加载成功')
    expect(wrap.style.transform).toBe('translate3d(0, 28px, 0)')

    await new Promise((resolve) => setTimeout(resolve, 80))
    await nextTick()
    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')
    expect(header.textContent).toBe('正常')
  })

  it('renders custom contentText pulling / loosing / completed text and hides the spinner', async () => {
    const { host } = mount(
      pageSchema({
        disabled: false,
        completed: true,
        contentText: { completedText: '没有更多了' },
      }),
      { mobileUI: true, notify: vi.fn() },
    )
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    const header = host.querySelector<HTMLElement>('.vamis-pull-refresh__header')!
    expect(header.textContent).toBe('没有更多了')
    await drag(root, 200, 100)
    expect(host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')?.style.transform).toBe(
      'translate3d(0, 0px, 0)',
    )
    expect(host.querySelector('.vamis-pull-refresh__spinner')).toBeNull()
  })

  it('guards gestures until the PullRefresh root intersects the viewport', async () => {
    const callbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = []
    class FakeIntersectionObserver {
      constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
        callbacks.push(callback)
      }
      observe() {}
      disconnect() {}
    }
    ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
      FakeIntersectionObserver
    const { host } = mount(pageSchema({ disabled: false }), {
      mobileUI: true,
      notify: vi.fn(),
    })
    await nextTick()
    const root = host.querySelector('.vamis-pull-refresh')!
    const wrap = host.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')!
    expect(callbacks).toHaveLength(1)
    callbacks[0]([{ isIntersecting: false }])
    await nextTick()
    await drag(root, 180, 100)
    expect(wrap.style.transform).toBe('translate3d(0, 0px, 0)')
    touch(root, 'touchend')
    await nextTick()

    callbacks[0]([{ isIntersecting: true }])
    await nextTick()
    await drag(root, 180, 100)
    expect(wrap.style.transform).toBe('translate3d(0, 48px, 0)')
  })
})
