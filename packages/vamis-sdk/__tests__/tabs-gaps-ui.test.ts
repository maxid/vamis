import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  delete (globalThis as Record<string, unknown>).__vamisTabsPicked
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify: () => {}, ...(env || {}) } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
}

function tabLinks(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>('.vamis-tabs__links > .vamis-tabs__link:not(.vamis-tabs__more-host)')]
}

function activeLinkText(host: HTMLElement) {
  return host.querySelector<HTMLElement>('.vamis-tabs__link.is-active .vamis-tabs__text')?.textContent?.trim()
}

function paneTexts(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>('.vamis-tabs__pane')].map((pane) => pane.textContent?.trim())
}

function activePane(host: HTMLElement) {
  const pane = host.querySelector<HTMLElement>('.vamis-tabs__pane.is-active')
  if (!pane) throw new Error('missing active tabs pane')
  return pane
}

function fireTouch(el: Element, type: 'touchstart' | 'touchmove' | 'touchend', x: number) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: [{ clientX: x, clientY: 0 }] })
  Object.defineProperty(event, 'changedTouches', { value: [{ clientX: x, clientY: 0 }] })
  el.dispatchEvent(event)
}

describe('Tabs chrome ears, per-tab unmount/reload, onSelect and swipeable', () => {
  it('renders Amis chrome ear SVG pair on every chrome link and leaves other modes untouched', async () => {
    const chrome = mount({
      type: 'tabs',
      tabsMode: 'chrome',
      tabs: [
        { title: 'A', body: 'A1' },
        { title: 'B', body: 'B1' },
      ],
    })
    await flush()
    const ears = [...chrome.host.querySelectorAll<HTMLElement>('.vamis-tabs__link > .chrome-tab-background')]
    expect(ears).toHaveLength(2)
    for (const ear of ears) {
      expect(ear.parentElement?.classList.contains('vamis-tabs__link')).toBe(true)
      const right = ear.querySelector('svg.chrome-tab-background--right path')
      const left = ear.querySelector('svg.chrome-tab-background--left path')
      expect(ear.querySelectorAll('svg')).toHaveLength(2)
      expect(right?.getAttribute('d')).toBe(
        'M0,0 C0,68.483309 55.516691,124 124,124 L0,124 L0,-1 C0.00132103964,-0.667821298 0,-0.334064922 0,0 Z',
      )
      expect(left?.getAttribute('d')).toBe(
        'M124,0 L124,125 L0,125 L0,125 C68.483309,125 124,69.483309 124,1 L123.992,0 L124,0 Z',
      )
    }
    const line = mount({ type: 'tabs', tabs: [{ title: 'A', body: 'A1' }] })
    await flush()
    expect(line.host.querySelector('.chrome-tab-background')).toBeNull()
  })

  it('applies tab.reload > tab.unmountOnExit > component unmountOnExit and prunes panes on switch', async () => {
    const { host } = mount({
      type: 'tabs',
      unmountOnExit: true,
      tabs: [
        { title: 'A', body: 'Body A', reload: false },
        { title: 'B', body: 'Body B', unmountOnExit: true },
        { title: 'C', body: 'Body C', reload: true },
        { title: 'D', body: 'Body D' },
      ],
    })
    await flush()
    expect(paneTexts(host)).toEqual(['Body A'])

    const click = async (n: number) => {
      tabLinks(host)[n]?.click()
      await flush()
    }

    await click(1)
    expect(paneTexts(host)).toEqual(['Body A', 'Body B'])
    await click(2)
    // B: unmountOnExit=true 卸载；A: reload=false 覆盖组件级卸载保留
    expect(paneTexts(host)).toEqual(['Body A', 'Body C'])
    await click(3)
    // C: reload=true 卸载；A 仍保留
    expect(paneTexts(host)).toEqual(['Body A', 'Body D'])
    await click(0)
    // D 走组件级 unmountOnExit=true 卸载
    expect(paneTexts(host)).toEqual(['Body A'])
    await click(1)
    expect(paneTexts(host)).toEqual(['Body A', 'Body B'])
  })

  it('keeps tab.unmountOnExit / reload overrides when component unmountOnExit is false', async () => {
    const { host } = mount({
      type: 'tabs',
      tabs: [
        { title: 'A', body: 'A1' },
        { title: 'B', body: 'B1', reload: true },
        { title: 'C', body: 'C1' },
        { title: 'D', body: 'D1', unmountOnExit: true },
      ],
    })
    await flush()
    const click = async (n: number) => {
      tabLinks(host)[n]?.click()
      await flush()
    }
    await click(2)
    expect(paneTexts(host)).toEqual(['A1', 'C1'])
    await click(1)
    expect(paneTexts(host)).toEqual(['A1', 'B1', 'C1'])
    await click(3)
    expect(paneTexts(host)).toEqual(['A1', 'C1', 'D1'])
    await click(0)
    expect(paneTexts(host)).toEqual(['A1', 'C1'])
  })

  it('pre-mounts non-unmounting tabs when mountOnEnter=false and still unmounts per-tab exits', async () => {
    const { host } = mount({
      type: 'tabs',
      mountOnEnter: false,
      activeKey: 'c',
      tabs: [
        { title: 'A', hash: 'a', body: 'A1' },
        { title: 'B', hash: 'b', body: 'B1' },
        { title: 'C', hash: 'c', body: 'C1', unmountOnExit: true },
        { title: 'D', hash: 'd', body: 'D1' },
      ],
    })
    await flush()
    expect(activeLinkText(host)).toBe('C')
    expect(paneTexts(host)).toEqual(['A1', 'B1', 'C1', 'D1'])
    tabLinks(host)[0]?.click()
    await flush()
    expect(activeLinkText(host)).toBe('A')
    expect(paneTexts(host)).toEqual(['A1', 'B1', 'D1'])
    tabLinks(host)[2]?.click()
    await flush()
    expect(paneTexts(host)).toEqual(['A1', 'B1', 'C1', 'D1'])
  })

  it('keeps the parent data scope when a per-tab unmounted pane mounts again', async () => {
    const { host } = mount({
      type: 'page',
      data: { title: 'Scope', count: 2 },
      body: {
        type: 'tabs',
        unmountOnExit: true,
        tabs: [
          { title: 'A', body: { type: 'tpl', tpl: 'A ${title} ${count}' } },
          { title: 'B', body: { type: 'tpl', tpl: 'B ${title} ${count}' } },
        ],
      },
    })
    await flush()
    expect(paneTexts(host)).toEqual(['A Scope 2'])
    tabLinks(host)[1]?.click()
    await flush()
    expect(paneTexts(host)).toEqual(['B Scope 2'])
    tabLinks(host)[1]?.click()
    await flush()
    expect(paneTexts(host)).toEqual(['B Scope 2'])
    tabLinks(host)[0]?.click()
    await flush()
    expect(paneTexts(host)).toEqual(['A Scope 2'])
    tabLinks(host)[1]?.click()
    await flush()
    expect(paneTexts(host)).toEqual(['B Scope 2'])
  })

  it('runs onSelect string only under env.trusted with key and props, including active tab clicks', async () => {
    const picked: string[] = []
    ;(globalThis as Record<string, unknown>).__vamisTabsPicked = picked
    const schema = {
      type: 'tabs',
      activeKey: 'tab1',
      onSelect: 'globalThis.__vamisTabsPicked.push(key)',
      tabs: [
        { title: 'Tab 1', hash: 'tab1', body: 'C1' },
        { title: 'Tab 2', hash: 'tab2', body: 'C2' },
      ],
    }

    const untrusted = mount(schema)
    await flush()
    tabLinks(untrusted.host)[1]?.click()
    await flush()
    expect(picked).toEqual([])
    untrusted.scoped.unmount()
    mounts.splice(mounts.indexOf(untrusted.scoped), 1)
    document.body.innerHTML = ''

    const trusted = mount(schema, undefined, { trusted: true })
    await flush()
    tabLinks(trusted.host)[1]?.click()
    await vi.waitFor(() => expect(picked).toEqual(['tab2']))
    await flush()
    expect(activeLinkText(trusted.host)).toBe('Tab 2')
    // 与 Amis handleSelect 一致：点当前激活项也会执行 onSelect
    tabLinks(trusted.host)[1]?.click()
    await vi.waitFor(() => expect(picked).toEqual(['tab2', 'tab2']))
  })

  it('swipes to adjacent panes only when swipeable and env.mobileUI, honoring the Amis speed threshold', async () => {
    const schema = {
      type: 'tabs',
      swipeable: true,
      tabs: [
        { title: 'A', body: 'A1' },
        { title: 'B', body: 'B1' },
        { title: 'C', body: 'C1' },
      ],
    }
    let now = 1000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const swipe = (host: HTMLElement, fromX: number, toX: number, duration: number) => {
      const pane = activePane(host)
      fireTouch(pane, 'touchstart', fromX)
      fireTouch(pane, 'touchmove', toX)
      now += duration
      fireTouch(pane, 'touchend', toX)
    }

    // 非 mobileUI 不响应手势
    const desktop = mount(schema)
    await flush()
    swipe(desktop.host, 200, 100, 100)
    await flush()
    expect(activeLinkText(desktop.host)).toBe('A')
    expect(paneTexts(desktop.host)).toEqual(['A1'])
    desktop.scoped.unmount()
    mounts.splice(mounts.indexOf(desktop.scoped), 1)
    document.body.innerHTML = ''

    const mobile = mount(schema, undefined, { mobileUI: true })
    await flush()
    swipe(mobile.host, 200, 100, 100) // speed -1 → next
    await flush()
    expect(activeLinkText(mobile.host)).toBe('B')
    expect(paneTexts(mobile.host)).toEqual(['A1', 'B1'])

    swipe(mobile.host, 100, 200, 100) // speed 1 → prev
    await flush()
    expect(activeLinkText(mobile.host)).toBe('A')

    swipe(mobile.host, 200, 100, 1000) // speed -0.1 → below 0.25 threshold
    await flush()
    expect(activeLinkText(mobile.host)).toBe('A')

    // swipeable: false 时不切换
    const off = mount({ ...schema, swipeable: false }, undefined, { mobileUI: true })
    await flush()
    swipe(off.host, 200, 100, 100)
    await flush()
    expect(activeLinkText(off.host)).toBe('A')
  })

  it('clamps swipe at the first / last pane like Amis prevKey / nextKey', async () => {
    const picked: string[] = []
    ;(globalThis as Record<string, unknown>).__vamisTabsPicked = picked
    let now = 2000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const { host } = mount(
      {
        type: 'tabs',
        swipeable: true,
        activeKey: 'a',
        onSelect: 'globalThis.__vamisTabsPicked.push(key)',
        tabs: [
          { title: 'A', hash: 'a', body: 'A1' },
          { title: 'B', hash: 'b', body: 'B1' },
        ],
      },
      undefined,
      { mobileUI: true, trusted: true },
    )
    await flush()
    const swipe = (fromX: number, toX: number) => {
      const pane = activePane(host)
      fireTouch(pane, 'touchstart', fromX)
      fireTouch(pane, 'touchmove', toX)
      now += 100
      fireTouch(pane, 'touchend', toX)
    }
    swipe(100, 200) // 首项右滑：Amis prevKey 回落 0（当前项）
    await vi.waitFor(() => expect(picked).toEqual(['a']))
    expect(activeLinkText(host)).toBe('A')
    swipe(200, 100)
    await vi.waitFor(() => expect(picked).toEqual(['a', 'b']))
    await flush()
    expect(activeLinkText(host)).toBe('B')
    swipe(200, 100) // 末项左滑：Amis nextKey 回落末项（当前项）
    await vi.waitFor(() => expect(picked).toEqual(['a', 'b', 'b']))
    expect(activeLinkText(host)).toBe('B')
  })
})
