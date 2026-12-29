// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface ProbeEvent {
  tag: string
  value: unknown
}

const events: ProbeEvent[] = []
registerAction('ttpEnhanceProbe', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent }
  events.push({ tag, value: c.event?.data?.value })
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(
  body: unknown,
  options: { env?: Record<string, unknown>; data?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    { type: 'form', name: 'ttppf', actions: [], body },
    { data: options.data },
    { notify: () => {}, ...options.env } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 6) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('ttppf') as { getData?: () => Record<string, unknown> } | undefined)
    ?.getData?.()?.ttpVal
}

function visibleTagLabels(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>(
    '.vamis-transfer-picker__control .vamis-picker__value-wrap > .vamis-picker__tag:not(.vamis-transfer-picker__more) .vamis-picker__tag-label',
  )].map((el) => el.textContent?.trim())
}

const TABS = [
  {
    label: '页A',
    children: [
      { label: 'A', value: 'a' },
      { label: 'A2', value: 'a2' },
    ],
  },
  {
    label: '页B',
    children: [
      { label: 'B', value: 'b' },
      { label: 'B2', value: 'b2' },
    ],
  },
]

describe('TabsTransferPicker source preload / overflow / pickerSize', () => {
  it('preloads variable and API tab source before opening, shows tab dialog with pickerSize md and does not refetch in dialog', async () => {
    const { host, scoped } = mount({
      type: 'tabs-transfer-picker',
      id: 'ttpVar',
      name: 'ttpVal',
      value: 'a,b2',
      pickerSize: 'md',
      source: '${tabs}',
    }, { data: { tabs: TABS } })
    await flush()
    expect(visibleTagLabels(host)).toEqual(['A', 'B2'])
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    const dialog = document.querySelector('.vamis-transfer-picker__dialog') as HTMLElement
    expect(dialog).toBeTruthy()
    expect(dialog.className).toContain('vamis-dialog--md')
    expect(dialog.querySelectorAll('.vamis-tabs-transfer__tab')).toHaveLength(2)
    ;(dialog.querySelector('.vamis-transfer-picker__dialog-footer button:last-child') as HTMLButtonElement).click()
    await flush(5)
    scoped.unmount()
    document.body.innerHTML = ''

    const fetcher = vi.fn(async () => ({ status: 0, data: TABS }))
    const api = mount({
      type: 'tabs-transfer-picker',
      id: 'ttpApi',
      name: 'ttpVal',
      value: 'b,a2',
      maxTagCount: 1,
      overflowTagPopover: { title: '已选项' },
      source: '/api/tabs-transfer-picker-options',
      onEvent: { change: { actions: [{ actionType: 'ttpEnhanceProbe', tag: 'change' }] } },
    }, { env: { fetcher } })
    await flush(10)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(visibleTagLabels(api.host)).toEqual(['B'])
    expect(api.host.querySelector('.vamis-transfer-picker__more')?.textContent?.trim()).toBe('+ 1 ...')
    const callsBeforeOpen = fetcher.mock.calls.length
    ;(api.host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    expect(fetcher.mock.calls.length).toBe(callsBeforeOpen)
    const dialogTabs = document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-tabs-transfer__tab')
    expect(dialogTabs).toHaveLength(2)
    dialogTabs[1].click()
    await flush(6)
    const items = [...document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')]
    expect(items.map((el) => el.textContent?.trim())).toEqual(['B', 'B2'])
    ;(document.querySelector('.vamis-transfer-picker__dialog-footer button:last-child') as HTMLButtonElement).click()
    await flush(6)
    expect(formVal(api.scoped)).toBe('b,a2')

    // 溢出浮层（tabs 模式共享）：hover 更多 chip 显示标题 + 剩余标签
    const more = api.host.querySelector('.vamis-picker__value-wrap .vamis-transfer-picker__more') as HTMLElement
    expect(more).toBeTruthy()
    expect(more.textContent?.trim()).toBe('+ 1 ...')
    more.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-transfer-picker-overflow .vamis-tooltip__title')?.textContent?.trim()).toBe('已选项')
      expect(document.querySelector('.vamis-transfer-picker-overflow')?.textContent).toContain('A2')
    })

    // 标签 close 直接写值并派发 change
    ;(api.host.querySelector('.vamis-transfer-picker__control .vamis-picker__tag-remove') as HTMLButtonElement).click()
    await flush(6)
    expect(formVal(api.scoped)).toBe('a2')
    expect(visibleTagLabels(api.host)).toEqual(['A2'])
    expect(events.at(-1)).toEqual({ tag: 'change', value: 'a2' })
  })
})

describe('TabsTransferPicker mobile PopUp parity', () => {
  it('renders borderless mobile trigger with arrow, edits across tabs in bottom PopUp, confirms and cancels draft', async () => {
    const { host, scoped } = mount({
      type: 'tabs-transfer-picker',
      id: 'ttpMobile',
      name: 'ttpVal',
      value: 'a',
      options: TABS,
      onEvent: {
        change: { actions: [{ actionType: 'ttpEnhanceProbe', tag: 'change' }] },
        focus: { actions: [{ actionType: 'ttpEnhanceProbe', tag: 'focus' }] },
        blur: { actions: [{ actionType: 'ttpEnhanceProbe', tag: 'blur' }] },
      },
    }, { env: { mobileUI: true } })
    await flush()
    const control = host.querySelector('.vamis-transfer-picker__control') as HTMLElement
    expect(control.classList.contains('is-mobile')).toBe(true)
    expect(host.querySelector('.vamis-transfer-picker__icon')).toBeNull()
    expect(host.querySelector('.vamis-transfer-picker__arrow')).toBeTruthy()
    expect(visibleTagLabels(host)).toEqual(['A'])

    control.click()
    await flush(8)
    expect(document.querySelector('.vamis-transfer-picker__dialog')).toBeNull()
    const popup = document.querySelector('.vamis-transfer-picker__popup') as HTMLElement
    expect(popup).toBeTruthy()
    expect(popup.style.height).toBe('400px')
    expect(popup.querySelector('.vamis-popup__bar')?.textContent).toContain('取消')
    expect(popup.querySelector('.vamis-popup__bar')?.textContent).toContain('确认')
    const tabs = popup.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')
    expect(tabs.length).toBe(2)
    tabs[1].click()
    await flush(6)
    const rowB2 = [...popup.querySelectorAll<HTMLElement>('.vamis-transfer__item')]
      .find((row) => row.textContent?.trim() === 'B2')
    expect(rowB2).toBeTruthy()
    rowB2!.click()
    await flush(4)
    expect(formVal(scoped)).toBe('a')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(0)

    ;(popup.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a,b2')
    expect(events.map((e) => e.tag)).toEqual(['focus', 'change', 'blur'])
    expect(visibleTagLabels(host)).toEqual(['A', 'B2'])
    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(document.querySelector('.vamis-transfer-picker__popup')).toBeNull()

    // 重开切换页签勾选 A2 后取消：值保持 a,b2
    events.length = 0
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    const popup2 = document.querySelector('.vamis-transfer-picker__popup') as HTMLElement
    popup2.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[0].click()
    await flush(5)
    const rowA2 = [...popup2.querySelectorAll<HTMLElement>('.vamis-transfer__item')]
      .find((row) => row.textContent?.trim() === 'A2')
    rowA2!.click()
    await flush(4)
    ;(popup2.querySelector('.vamis-popup__cancel') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a,b2')
    expect(events.map((e) => e.tag)).toEqual(['focus', 'blur'])
    expect(visibleTagLabels(host)).toEqual(['A', 'B2'])
  })
})
