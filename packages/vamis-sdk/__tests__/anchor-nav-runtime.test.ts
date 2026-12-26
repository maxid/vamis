import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
type ObserverRec = { cb: IntersectionObserverCallback; targets: Element[] }
let observers: ObserverRec[] = []
const scrollCalls: Array<{ key: string; opts: unknown }> = []

class FakeIntersectionObserver {
  cb: IntersectionObserverCallback
  rec: ObserverRec
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb
    this.rec = { cb, targets: [] }
    observers.push(this.rec)
  }
  observe(el: Element) { this.rec.targets.push(el) }
  unobserve() {}
  disconnect() { this.rec.targets = [] }
}

beforeEach(() => {
  observers = []
  scrollCalls.length = 0
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement, opts?: boolean | ScrollIntoViewOptions) {
    scrollCalls.push({ key: this.getAttribute('data-id') || '', opts })
  })
})

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mount(schema: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env as never)
  mounts.push(scoped)
  return host
}

function activeTexts(host: HTMLElement) {
  return [...host.querySelectorAll('.vamis-anchor-nav__link.is-active')].map((n) => n.textContent?.trim())
}

describe('B-F01 AnchorNav active number/string, IntersectionObserver and host mouse boundaries', () => {
  it('handles active:0 without href-0 match, string active initial scroll, click 300ms lock then observer update and once-only host events', async () => {
    const baseLinks = [
      { title: '甲区', href: 'sec-a', body: [{ type: 'tpl', tpl: '内容A' }] },
      { title: '乙区', href: 'sec-b', body: [{ type: 'tpl', tpl: '内容B' }] },
      { title: '无链接区', body: [{ type: 'tpl', tpl: '内容C' }] },
    ]
    const zeroHost = mount({ type: 'anchor-nav', links: baseLinks, active: 0 })
    await flush()
    expect(activeTexts(zeroHost)).toEqual([])
    expect(scrollCalls).toHaveLength(0)

    const notify = vi.fn()
    const host = mount(
      {
        type: 'anchor-nav',
        links: baseLinks,
        active: 'sec-b',
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'AN-CLICK|${event.context.nativeEvent.type}' }] },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'AN-ENTER|${event.context.nativeEvent.type}' }] },
        },
      },
      { notify },
    )
    await flush()
    expect(activeTexts(host)).toEqual(['乙区'])
    expect(scrollCalls.map((c) => c.key)).toContain('sec-b')

    scrollCalls.length = 0
    const firstLink = host.querySelector<HTMLElement>('.vamis-anchor-nav__link')!
    firstLink.click()
    await flush()
    expect(activeTexts(host)).toEqual(['甲区'])
    expect(scrollCalls.map((c) => c.key)).toEqual(['sec-a'])

    const latestObserver = observers[observers.length - 1]
    const targetB = host.querySelector('[data-id="sec-b"]')!
    latestObserver.cb([{ target: targetB, isIntersecting: true } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    await flush()
    expect(activeTexts(host)).toEqual(['甲区'])

    await new Promise((r) => setTimeout(r, 340))
    latestObserver.cb([{ target: targetB, isIntersecting: true } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    await flush()
    expect(activeTexts(host)).toEqual(['乙区'])

    notify.mockClear()
    firstLink.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('AN-CLICK|')).length).toBe(1), { timeout: 4000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'AN-CLICK|click')).toHaveLength(1)

    notify.mockClear()
    host.querySelector<HTMLElement>('.vamis-anchor-nav')!.parentElement!.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('AN-ENTER|')).length).toBe(1), { timeout: 4000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'AN-ENTER|mouseenter')).toHaveLength(1)
  }, 20000)
})
