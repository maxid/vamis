// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ tag: string; value: unknown; data: Record<string, unknown>; hasNative: boolean; nativeType: string | null; store: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt3TtpInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  rows.push({
    tag,
    value: ev?.data?.value,
    data: { ...((ev?.data || {}) as Record<string, unknown>) },
    hasNative: !!(ev?.context && Object.prototype.hasOwnProperty.call(ev.context, 'nativeEvent')),
    nativeType: (ev?.context?.nativeEvent as { type?: string } | undefined)?.type || null,
    store: c.form?.getData?.()?.ttpVal,
  })
  if (preventTags.has(tag)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(body: Record<string, unknown>, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'form', name: 'ttpf', actions: [], body }, { locale }, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 8) {
  for (let i = 0; i < n; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('ttpf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.ttpVal
}

function footerBtn(label: string): HTMLElement {
  const btn = [...document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog-footer button')].find((b) => b.textContent?.trim() === label)
  expect(btn, `footer btn ${label}`).toBeTruthy()
  return btn!
}

const TABS = [
  { label: '页A', children: [{ label: 'A', value: 'a' }] },
  { label: '页B', children: [{ label: 'B', value: 'b' }, { label: 'B2', value: 'b2' }] },
]

describe('B-Opt3 U4 tabs-transfer-picker contract runtime', () => {
  it('suppresses inner tab-change/change inside dialog draft, commits cross-tab labels on confirm with change->blur and keeps tags folded by outer maxTagCount', async () => {
    const { host, scoped } = mount({
      type: 'tabs-transfer-picker', id: 'ttpMain', name: 'ttpVal', value: 'a', maxTagCount: 1, options: TABS,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'change' }] },
        focus: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'focus' }] },
        blur: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'blur' }] },
        click: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'hostClick' }] },
        'tab-change': { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'innerTabChange' }] },
      },
    })
    await flush()
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    expect(rows.map((r) => r.tag)).toEqual(['focus', 'hostClick'])
    expect(rows[0].value).toBe('a')

    const dialogTabs = document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-tabs-transfer__tab')
    expect(dialogTabs.length).toBe(2)
    dialogTabs[1].click()
    await flush(8)
    expect(document.querySelector('.vamis-transfer-picker__dialog .vamis-tabs-transfer__tab.is-active')?.textContent?.trim()).toBe('页B')

    const innerB = [...document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')].find((el) => el.textContent?.trim() === 'B')!
    expect(innerB).toBeTruthy()
    innerB.click()
    await flush(5)
    // inner tab switch and inner item click emit ZERO outer contract events and ZERO host clicks
    expect(rows.map((r) => r.tag)).toEqual(['focus', 'hostClick'])
    expect(formVal(scoped)).toBe('a')

    footerBtn('确认').click()
    await flush(8)
    expect(rows.map((r) => r.tag)).toEqual(['focus', 'hostClick', 'change', 'blur'])
    const ch = rows.find((r) => r.tag === 'change')!
    expect(ch.value).toBe('a,b')
    expect(ch.hasNative).toBe(false)
    expect((ch.data.selectedItems as Array<{ label: string }>).map((x) => x.label)).toEqual(['A', 'B'])
    expect((ch.data.options as unknown[]).length).toBe(3) // 3 flat leaf candidates across tabs
    expect((ch.data.items as unknown[]).length).toBe(3)
    expect(formVal(scoped)).toBe('a,b')

    // outer trigger tags folded by outer maxTagCount=1 -> 1 visible tag + more badge
    const tagsWrap = host.querySelector('.vamis-picker__value-wrap') as HTMLElement
    expect(tagsWrap.querySelectorAll('.vamis-picker__tag:not(.vamis-transfer-picker__more)')).toHaveLength(1)
    expect(tagsWrap.querySelector('.vamis-transfer-picker__more')?.textContent?.trim()).toBe('+ 1 ...')
    expect(tagsWrap.textContent).toContain('A')
  })

  it('supports cancel without write, setData direct vs doAction change, and prevented change keeps confirm open', async () => {
    const { host, scoped } = mount({
      type: 'tabs-transfer-picker', id: 'ttpApi', name: 'ttpVal', value: 'a', options: TABS,
      onEvent: { change: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'change' }] }, blur: { actions: [{ actionType: 'bOpt3TtpInspect', tag: 'blur' }] } },
    })
    await flush()
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(5)
    rows.length = 0
    ;(document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')[0]).click()
    await flush(3)
    footerBtn('取消').click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['blur'])
    expect(formVal(scoped)).toBe('a')

    const api = scoped.getComponentById('ttpApi') as { setData: (v: unknown) => void; doAction: (a: unknown) => Promise<void> }
    rows.length = 0
    api.setData({ value: 'b' })
    await flush(4)
    expect(formVal(scoped)).toBe('b')
    expect(rows).toHaveLength(0)

    api.doAction({ actionType: 'setValue', args: { value: 'b2' } })
    await flush(4)
    expect(formVal(scoped)).toBe('b2')
    expect(rows.map((r) => r.tag)).toEqual(['change'])

    // confirm prevented keeps dialog open and no blur
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(5)
    rows.length = 0
    preventTags.add('change')
    footerBtn('确认').click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    expect(document.querySelector('.vamis-transfer-picker__dialog')).toBeTruthy()
    expect(formVal(scoped)).toBe('b2')
    preventTags.clear()
    footerBtn('取消').click()
    await flush(4)
  })

  it('shares TabsTransfer fallback tab All locale inside dialog in en-US and locks trigger on readOnly', async () => {
    const en = mount({ type: 'tabs-transfer-picker', name: 'ttpVal', options: [{ label: 'X', value: 'x' }] }, 'en-US')
    await flush()
    expect(en.host.querySelector('.vamis-picker__placeholder')?.textContent).toBe('Select')
    ;(en.host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    expect(document.querySelector('.vamis-transfer-picker__dialog .vamis-tabs-transfer__tab')?.textContent?.trim()).toBe('All')
    expect(document.querySelector('.vamis-transfer-picker__dialog-footer')?.textContent).toContain('Cancel')
    expect(document.querySelector('.vamis-transfer-picker__dialog-footer')?.textContent).toContain('Confirm')
    footerBtn('Cancel').click()
    await flush(4)

    const ro = mount({ type: 'tabs-transfer-picker', name: 'ttpVal', value: 'x', readOnly: true, options: [{ label: 'X', value: 'x' }] })
    await flush()
    ;(ro.host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(4)
    expect(document.querySelectorAll('.vamis-transfer-picker__dialog').length).toBe(0)
  })
})
