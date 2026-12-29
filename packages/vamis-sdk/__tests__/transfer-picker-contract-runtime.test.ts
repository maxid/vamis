// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ tag: string; value: unknown; data: Record<string, unknown>; hasNative: boolean; nativeType: string | null; store: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt3TpInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  const d = (ev?.data || {}) as Record<string, unknown>
  rows.push({
    tag,
    value: d.value,
    data: { ...d },
    hasNative: !!(ev?.context && Object.prototype.hasOwnProperty.call(ev.context, 'nativeEvent')),
    nativeType: (ev?.context?.nativeEvent as { type?: string } | undefined)?.type || null,
    store: c.form?.getData?.()?.tpVal,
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
  const scoped = embed(host, { type: 'form', name: 'tpf', actions: [], body }, { locale }, { locale, notify: () => {} } as never)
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
  return (scoped.getComponentByName('tpf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.tpVal
}

function dialogFooterBtn(label: string): HTMLElement {
  const btn = [...document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog-footer button')].find((b) => b.textContent?.trim() === label)
  expect(btn, `dialog button ${label}`).toBeTruthy()
  return btn!
}

const OPTS = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }, { label: 'C', value: 'c' }]

describe('B-Opt3 U2 transfer-picker contract runtime', () => {
  it('renders folded tags overflow, borderMode, placeholder and pickerSize dialog class', async () => {
    const { host } = mount({
      type: 'transfer-picker', name: 'tpVal', value: 'a,b,c', maxTagCount: 1, borderMode: 'half', pickerSize: 'lg', options: OPTS,
    })
    await flush()
    const ctrl = host.querySelector('.vamis-transfer-picker__control') as HTMLElement
    expect(ctrl.classList.contains('vamis-transfer-picker__control--border-half')).toBe(true)
    expect(ctrl.querySelectorAll('.vamis-picker__value-wrap .vamis-picker__tag').length).toBe(2) // 1 visible + 1 more
    const more = host.querySelector('.vamis-transfer-picker__more') as HTMLElement
    expect(more.textContent?.trim()).toBe('+ 2 ...')
    more.dispatchEvent(new MouseEvent('mouseenter'))
    await flush(2)
    const overflowTip = document.querySelector('.vamis-transfer-picker-overflow') as HTMLElement
    expect(overflowTip?.textContent).toContain('B')
    expect(overflowTip?.textContent).toContain('C')

    ctrl.click()
    await flush(4)
    expect(document.querySelector('.vamis-transfer-picker__dialog')?.classList.contains('vamis-dialog--lg')).toBe(true)

    const empty = mount({ type: 'transfer-picker', name: 'tpEmpty', placeholder: '业务占位提示', options: OPTS })
    await flush()
    expect(empty.host.querySelector('.vamis-picker__placeholder')?.textContent).toBe('业务占位提示')
  })

  it('emits focus before host click on open, isolates inner draft until confirm, orders change->blur on confirm and cancel blur only', async () => {
    const { host, scoped } = mount({
      type: 'transfer-picker', id: 'tpMain', name: 'tpVal', value: 'a', options: OPTS, searchable: true,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt3TpInspect', tag: 'change' }] },
        focus: { actions: [{ actionType: 'bOpt3TpInspect', tag: 'focus' }] },
        blur: { actions: [{ actionType: 'bOpt3TpInspect', tag: 'blur' }] },
        click: { actions: [{ actionType: 'bOpt3TpInspect', tag: 'hostClick' }] },
      },
    })
    await flush()
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(6)
    expect(rows.map((r) => r.tag)).toEqual(['focus', 'hostClick'])
    expect(rows[0].hasNative).toBe(false)
    expect(rows[0].value).toBe('a')
    expect(rows[1].nativeType).toBe('click')
    expect(document.querySelectorAll('.vamis-transfer-picker__dialog .vamis-transfer__item')).toHaveLength(3)
    expect(document.querySelector('.vamis-transfer-picker__dialog .vamis-transfer__search')).toBeTruthy()

    // inner item B toggles draft only (initial a already selected, clicking b adds b) -> 0 outer change
    ;(document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')[1]).click()
    await flush(4)
    expect(rows.filter((r) => r.tag === 'change')).toHaveLength(0)
    expect(formVal(scoped)).toBe('a')

    rows.length = 0
    dialogFooterBtn('取消').click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['blur'])
    expect(formVal(scoped)).toBe('a')
    expect(document.querySelector('.vamis-transfer-picker__dialog')).toBeNull()

    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(5)
    rows.length = 0
    ;(document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')[1]).click()
    await flush(3)
    dialogFooterBtn('确认').click()
    await flush(6)
    expect(rows.map((r) => r.tag)).toEqual(['change', 'blur'])
    const ch = rows.find((r) => r.tag === 'change')!
    expect(ch.value).toBe('a,b')
    expect(ch.store).toBe('a')
    expect(ch.hasNative).toBe(false)
    expect((ch.data.selectedItems as unknown[]).length).toBe(2)
    expect((ch.data.items as unknown[]).length).toBe(3)
    expect((ch.data.options as unknown[]).length).toBe(3)
    expect(rows.find((r) => r.tag === 'blur')!.value).toBe('a,b')
    expect(formVal(scoped)).toBe('a,b')

    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(5)
    rows.length = 0
    ;(document.querySelectorAll<HTMLElement>('.vamis-transfer-picker__dialog .vamis-transfer__item')[2]).click()
    await flush(3)
    preventTags.add('change')
    dialogFooterBtn('确认').click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    expect(formVal(scoped)).toBe('a,b')
    expect(document.querySelector('.vamis-transfer-picker__dialog')).toBeTruthy()
    preventTags.clear()
    dialogFooterBtn('取消').click()
    await flush(4)
  })

  it('distinguishes doAction clear/reset/setValue (emit change) from setData (direct write) and honors readOnly lock', async () => {
    const { scoped } = mount({
      type: 'transfer-picker', id: 'tpApi', name: 'tpVal', resetValue: 'b', options: OPTS,
      onEvent: { change: { actions: [{ actionType: 'bOpt3TpInspect', tag: 'change' }] } },
    })
    await flush()
    const api = scoped.getComponentById('tpApi') as { setData: (v: unknown) => void; doAction: (a: unknown) => Promise<void> }
    api.setData({ value: 'a' })
    await flush(4)
    expect(formVal(scoped)).toBe('a')
    expect(rows).toHaveLength(0)

    rows.length = 0
    api.doAction({ actionType: 'setValue', args: { value: 'c' } })
    await flush(4)
    expect(formVal(scoped)).toBe('c')
    expect(rows.map((r) => r.tag)).toEqual(['change'])

    rows.length = 0
    api.doAction({ actionType: 'clear' })
    await flush(4)
    expect(formVal(scoped)).toBe('')
    expect(rows.map((r) => r.tag)).toEqual(['change'])

    preventTags.add('change')
    rows.length = 0
    api.doAction({ actionType: 'reset' })
    await flush(4)
    expect(formVal(scoped)).toBe('')
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    preventTags.clear()

    rows.length = 0
    api.doAction({ actionType: 'reset' })
    await flush(4)
    expect(formVal(scoped)).toBe('b')
    expect(rows.map((r) => r.tag)).toEqual(['change'])

    const ro = mount({ type: 'transfer-picker', name: 'tpVal', value: 'a', readOnly: true, options: OPTS })
    await flush()
    const roCtrl = ro.host.querySelector('.vamis-transfer-picker__control') as HTMLElement
    expect(roCtrl.classList.contains('is-disabled')).toBe(true)
    roCtrl.click()
    await flush(4)
    expect(document.querySelectorAll('.vamis-transfer-picker__dialog').length).toBe(0)
  })

  it('shares Transfer inner runtime locales for default table result headers inside dialog in en-US', async () => {
    const { host } = mount({
      type: 'transfer-picker', name: 'tpVal', value: 'a', selectMode: 'table', resultListModeFollowSelect: true, options: OPTS,
    }, 'en-US')
    await flush()
    expect(host.querySelector('.vamis-picker__placeholder') || host.querySelector('.vamis-picker__tag')).toBeTruthy()
    ;(host.querySelector('.vamis-transfer-picker__control') as HTMLElement).click()
    await flush(8)
    const ths = [...document.querySelectorAll('.vamis-transfer-picker__dialog .vamis-transfer__result th')].map((el) => (el.textContent || '').trim()).filter(Boolean)
    expect(ths).toEqual(['Label', 'Value'])
    expect(document.querySelector('.vamis-transfer-picker__dialog-footer')?.textContent).toContain('Cancel')
    expect(document.querySelector('.vamis-transfer-picker__dialog-footer')?.textContent).toContain('Confirm')
  })
})
