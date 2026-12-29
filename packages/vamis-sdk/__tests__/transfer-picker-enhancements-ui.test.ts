// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface ProbeEvent {
  tag: string
  value: unknown
  store: unknown
}

const events: ProbeEvent[] = []
registerAction('tpEnhanceProbe', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  events.push({
    tag,
    value: c.event?.data?.value,
    store: c.form?.getData?.()?.tpVal,
  })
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
    { type: 'form', name: 'tpf', actions: [], body },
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
  return (scoped.getComponentByName('tpf') as { getData?: () => Record<string, unknown> } | undefined)
    ?.getData?.()?.tpVal
}

function visibleTagLabels(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>(
    '.vamis-transfer-picker__control .vamis-picker__value-wrap > .vamis-picker__tag:not(.vamis-transfer-picker__more) .vamis-picker__tag-label',
  )].map((el) => el.textContent?.trim())
}

describe('TransferPicker source preload / tag close / overflow popover', () => {
  it('preloads variable source and renders selected labels before opening; API source is fetched once and tag close commits directly', async () => {
    const { host, scoped } = mount({
      type: 'transfer-picker',
      id: 'tpVar',
      name: 'tpVal',
      value: 'zhugeliang',
      source: '${opts}',
    }, {
      data: {
        opts: [
          { label: '诸葛亮', value: 'zhugeliang' },
          { label: '曹操', value: 'caocao' },
        ],
      },
    })
    await flush()
    expect(visibleTagLabels(host)).toEqual(['诸葛亮'])
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(6)
    expect(document.querySelectorAll('.vamis-transfer-picker__dialog .vamis-transfer__item')).toHaveLength(2)
    ;(document.querySelector('.vamis-transfer-picker__dialog-footer button:last-child') as HTMLButtonElement).click()
    await flush(4)
    scoped.unmount()
    document.body.innerHTML = ''

    const fetcher = vi.fn(async () => ({
      status: 0,
      data: [
        { label: 'Alpha', value: 'a' },
        { label: 'Beta', value: 'b' },
        { label: 'Gamma', value: 'c' },
      ],
    }))
    const api = mount({
      type: 'transfer-picker',
      id: 'tpApi',
      name: 'tpVal',
      value: 'a,b',
      source: '/api/transfer-picker-options',
      onEvent: { change: { actions: [{ actionType: 'tpEnhanceProbe', tag: 'change' }] } },
    }, { env: { fetcher } })
    await flush(10)
    expect(fetcher).toHaveBeenCalled()
    expect(visibleTagLabels(api.host)).toEqual(['Alpha', 'Beta'])
    const callsBeforeOpen = fetcher.mock.calls.length
    ;(api.host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    expect(document.querySelectorAll('.vamis-transfer-picker__dialog .vamis-transfer__item')).toHaveLength(3)
    expect(fetcher.mock.calls.length).toBe(callsBeforeOpen)

    // 点击结果标签的关闭按钮：直接提交新值并派发 change（无需打开弹层）
    ;(api.host.querySelector('.vamis-transfer-picker__control .vamis-picker__tag-remove') as HTMLButtonElement).click()
    await flush(5)
    expect(formVal(api.scoped)).toBe('b')
    expect(visibleTagLabels(api.host)).toEqual(['Beta'])
    const change = events.find((e) => e.tag === 'change')
    expect(change?.value).toBe('b')
    expect(change?.store).toBe('a,b')
  })

  it('folds desktop tags with maxTagCount, shows titled overflowTagPopover and removes tags from the popover', async () => {
    const { host, scoped } = mount({
      type: 'transfer-picker',
      name: 'tpVal',
      value: 'a,b,c,d',
      maxTagCount: 2,
      overflowTagPopover: { title: '已选项', tooltipClassName: 'tp-overflow-test' },
      options: [
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c' },
        { label: 'D', value: 'd' },
      ],
    })
    await flush()
    expect(visibleTagLabels(host)).toEqual(['A', 'B'])
    const more = host.querySelector('.vamis-transfer-picker__more') as HTMLElement
    expect(more.textContent?.trim()).toBe('+ 2 ...')
    more.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() =>
      expect(document.querySelector('.tp-overflow-test .vamis-tooltip__title')?.textContent?.trim()).toBe('已选项'),
    )
    const tip = document.querySelector('.vamis-transfer-picker-overflow') as HTMLElement
    expect(tip.textContent).toContain('C')
    expect(tip.textContent).toContain('D')
    const removeC = [...tip.querySelectorAll<HTMLElement>('.vamis-picker__tag')]
      .find((tag) => tag.textContent?.includes('C'))
      ?.querySelector<HTMLButtonElement>('.vamis-picker__tag-remove')
    removeC!.click()
    await flush(5)
    expect(formVal(scoped)).toBe('a,b,d')
    expect(visibleTagLabels(host)).toEqual(['A', 'B'])
    expect(host.querySelector('.vamis-transfer-picker__more')?.textContent?.trim()).toBe('+ 1 ...')

    // 删除可见标签 B 后，折叠重排为 A + overflow D
    const removeB = [...host.querySelectorAll<HTMLElement>(
      '.vamis-transfer-picker__control .vamis-picker__value-wrap > .vamis-picker__tag:not(.vamis-transfer-picker__more)',
    )].find((tag) => tag.textContent?.includes('B'))
      ?.querySelector<HTMLButtonElement>('.vamis-picker__tag-remove')
    removeB!.click()
    await flush(5)
    expect(formVal(scoped)).toBe('a,d')
    expect(visibleTagLabels(host)).toEqual(['A', 'D'])
    expect(host.querySelector('.vamis-picker__value-wrap .vamis-transfer-picker__more')).toBeNull()
  })
})

describe('TransferPicker mobile PopUp parity', () => {
  it('renders borderless mobile trigger with arrow, edits in bottom PopUp, confirms and cancels without leaking draft', async () => {
    const { host, scoped } = mount({
      type: 'transfer-picker',
      id: 'tpMobile',
      name: 'tpVal',
      value: 'a',
      options: [
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c' },
      ],
      onEvent: {
        change: { actions: [{ actionType: 'tpEnhanceProbe', tag: 'change' }] },
        focus: { actions: [{ actionType: 'tpEnhanceProbe', tag: 'focus' }] },
        blur: { actions: [{ actionType: 'tpEnhanceProbe', tag: 'blur' }] },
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
    expect(events.map((e) => e.tag)).toEqual(['focus'])

    // 弹层内勾选 B/C 只改草稿
    const clickItem = async (label: string) => {
      const row = [...popup.querySelectorAll<HTMLElement>('.vamis-transfer__item')]
        .find((item) => item.textContent?.trim() === label)
      expect(row, `item ${label}`).toBeTruthy()
      row!.click()
      await flush(3)
    }
    expect(popup.querySelectorAll('.vamis-transfer__item')).toHaveLength(3)
    await clickItem('B')
    await clickItem('C')
    expect(formVal(scoped)).toBe('a')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(0)

    ;(popup.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a,b,c')
    expect(events.map((e) => e.tag)).toEqual(['focus', 'change', 'blur'])
    expect(events.find((e) => e.tag === 'change')?.value).toBe('a,b,c')
    expect(visibleTagLabels(host)).toEqual(['A', 'B', 'C'])

    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(document.querySelector('.vamis-transfer-picker__popup')).toBeNull()

    // 重开改选后取消：不写版
    events.length = 0
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    const popup2 = document.querySelector('.vamis-transfer-picker__popup') as HTMLElement
    const rows2 = [...popup2.querySelectorAll<HTMLElement>('.vamis-transfer__item')]
    rows2.find((row) => row.textContent?.trim() === 'A')!.click()
    await flush(3)
    ;(popup2.querySelector('.vamis-popup__cancel') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a,b,c')
    expect(events.map((e) => e.tag)).toEqual(['focus', 'blur'])
    expect(visibleTagLabels(host)).toEqual(['A', 'B', 'C'])
  })

  it('keeps mobile PopUp open when change is prevented and closes via mask without commit', async () => {
    const { host, scoped } = mount({
      type: 'transfer-picker',
      id: 'tpPrevent',
      name: 'tpVal',
      value: 'a',
      options: [
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
      ],
      onEvent: {
        change: {
          actions: [
            { actionType: 'tpEnhanceProbe', tag: 'change' },
            { actionType: 'tpEnhancePrevent', tag: 'prevent' },
          ],
        },
        blur: { actions: [{ actionType: 'tpEnhanceProbe', tag: 'blur' }] },
      },
    }, { env: { mobileUI: true } })
    registerAction('tpEnhancePrevent', (_action: unknown, ctx: unknown) => {
      ;(ctx as { event?: VamisEvent }).event?.preventDefault()
    })
    await flush()
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    const popup = document.querySelector('.vamis-transfer-picker__popup') as HTMLElement
    const rowB = [...popup.querySelectorAll<HTMLElement>('.vamis-transfer__item')].find(
      (row) => row.textContent?.trim() === 'B',
    )!
    rowB.click()
    await flush(3)
    ;(popup.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)
    expect(document.querySelector('.vamis-transfer-picker__popup')).toBeTruthy()

    ;(document.querySelector('.vamis-transfer-picker__popup .vamis-popup__mask') as HTMLElement).click()
    await flush(8)
    expect(formVal(scoped)).toBe('a')
    expect(events.filter((e) => e.tag === 'blur')).toHaveLength(1)
  })
})
