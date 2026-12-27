// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ tag: string; value: unknown; data: Record<string, unknown>; hasNative: boolean; nativeType: string | null; store: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt3TransferInspect', (action: unknown, ctx: unknown) => {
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
    store: c.form?.getData?.()?.trVal,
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

function mount(schema: unknown, envExtra: Record<string, unknown> = {}, locale = 'zh-CN', data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale, ...(data ? { data } : {}) }, { locale, notify: vi.fn(), ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

function mountInForm(body: Record<string, unknown>, opts: { env?: Record<string, unknown>; locale?: string; data?: Record<string, unknown> } = {}) {
  return mount({ type: 'form', name: 'tf', actions: [], body }, opts.env || {}, opts.locale || 'zh-CN', opts.data)
}

async function flush(n = 8) {
  for (let i = 0; i < n; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('tf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.trVal
}

const OPTS = [
  { label: 'A', value: 'a' },
  { label: 'B', value: 'b' },
  { label: 'C', value: 'c' },
]

function clickTransferItem(host: HTMLElement, label: string) {
  const item = [...host.querySelectorAll<HTMLElement>('.vamis-transfer__item')].find((el) => (el.textContent || '').trim() === label)
  expect(item, `transfer item ${label}`).toBeTruthy()
  item!.click()
}

describe('B-Opt3 U1 transfer contract runtime', () => {
  it('serializes joinValues/extractValue/delimiter matrix and emits change before write with host click bubble boundaries', async () => {
    const a = mountInForm({
      type: 'transfer', id: 'trMain', name: 'trVal', delimiter: '|', showArrow: true, options: OPTS,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'change' }] },
        click: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'click' }] },
      },
    })
    await flush()
    clickTransferItem(a.host, 'A')
    await flush(4)
    expect(formVal(a.scoped)).toBe('a')
    const ch = rows.filter((r) => r.tag === 'change')
    expect(ch).toHaveLength(1)
    expect(ch[0].value).toBe('a')
    expect(ch[0].store).toBeUndefined()
    expect(ch[0].hasNative).toBe(false)
    expect((ch[0].data.selectedItems as unknown[]).length).toBe(1)
    expect((ch[0].data.item as { value: string }).value).toBe('a')
    expect(ch[0].data.options).toBeTruthy()
    expect(rows.filter((r) => r.tag === 'click')).toHaveLength(1)
    expect(rows.find((r) => r.tag === 'click')!.nativeType).toBe('click')

    // inner checkbox mark has @click.stop -> change without host click
    rows.length = 0
    const bItem = [...a.host.querySelectorAll<HTMLElement>('.vamis-transfer__item')].find((el) => el.textContent?.trim() === 'B')!
    ;(bItem.querySelector('button[role="checkbox"]') as HTMLElement).click()
    await flush(4)
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    expect(formVal(a.scoped)).toBe('a|b')

    preventTags.add('change')
    clickTransferItem(a.host, 'C')
    await flush(4)
    expect(formVal(a.scoped)).toBe('a|b')
    preventTags.clear()

    const b = mountInForm({ type: 'transfer', name: 'trVal', joinValues: false, extractValue: false, options: OPTS })
    await flush()
    clickTransferItem(b.host, 'A')
    await flush(4)
    expect(Array.isArray(formVal(b.scoped))).toBe(true)
    expect((formVal(b.scoped) as Array<{ value: string }>)[0].value).toBe('a')

    const c = mountInForm({ type: 'transfer', name: 'trVal', joinValues: false, extractValue: true, options: OPTS })
    await flush()
    clickTransferItem(c.host, 'A')
    await flush(4)
    expect(formVal(c.scoped)).toEqual(['a'])
  })

  it('selectAll event prevented is ignored (change still writes unless change prevented); doAction selectAll omits selectAll event', async () => {
    const { host, scoped } = mountInForm({
      type: 'transfer', id: 'trSel', name: 'trVal', options: OPTS,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'change' }] },
        selectAll: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'selectAll' }] },
      },
    })
    await flush()
    const titleCb = host.querySelector('.vamis-transfer__title button[role="checkbox"]') as HTMLElement
    expect(titleCb).toBeTruthy()

    preventTags.add('selectAll')
    titleCb.click()
    await flush(6)
    expect(rows.map((r) => r.tag)).toEqual(['selectAll', 'change'])
    expect(rows.every((r) => !r.hasNative)).toBe(true)
    expect(formVal(scoped)).toBe('a,b,c')

    preventTags.clear()
    preventTags.add('change')
    // now all selected -> click unselects via toggleAll (no selectAll event on unselect branch)
    rows.length = 0
    titleCb.click()
    await flush(6)
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    expect(formVal(scoped)).toBe('a,b,c')
    preventTags.clear()

    rows.length = 0
    const api = scoped.getComponentById('trSel') as { setData: (v: unknown) => void; doAction: (a: unknown) => Promise<void> }
    api.setData({ value: 'b' })
    await flush(4)
    expect(formVal(scoped)).toBe('b')
    expect(rows).toHaveLength(0)

    api.doAction({ actionType: 'selectAll' })
    await flush(4)
    expect(rows.map((r) => r.tag)).toEqual(['change'])
    expect(formVal(scoped)).toBe('a,b,c')
  })

  it('supports lazy deferLoadFinished via inner tree pane without nativeEvent and keeps merged nodes on preventDefault', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { options: [{ label: '懒子节点', value: 'lc1' }] } }))
    const { host } = mountInForm({
      type: 'transfer', name: 'trVal', selectMode: 'tree', deferApi: '/api/tr-lazy', deferField: 'defer',
      options: [{ label: '懒父节点', value: 'lz', defer: true }],
      onEvent: { deferLoadFinished: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'deferLoadFinished' }, { actionType: 'preventDefault' }] } },
    }, { env: { fetcher } })
    await flush(10)
    ;(host.querySelector('.vamis-tree__arrow') as HTMLElement).click()
    await vi.waitFor(() => expect(rows.filter((r) => r.tag === 'deferLoadFinished')).toHaveLength(1), { timeout: 5000 })
    await flush(4)
    const d = rows.find((r) => r.tag === 'deferLoadFinished')!
    expect(d.data.result).toBeTruthy()
    expect(JSON.stringify(d.data.items)).toContain('lc1')
    expect(d.hasNative).toBe(false)
    expect(host.textContent).toContain('懒子节点')
  })

  it('supports resultListModeFollowSelect table/tree result modes, sortable handles, virtual window and front/back pagination', async () => {
    const t = mountInForm({
      type: 'transfer', name: 'trVal', selectMode: 'table', resultListModeFollowSelect: true, value: 'a', options: OPTS,
    })
    await flush()
    expect(t.host.querySelector('[data-vamis-transfer-result-mode="table"]')).toBeTruthy()

    const t2 = mountInForm({
      type: 'transfer', name: 'trVal', selectMode: 'table', resultListModeFollowSelect: false, value: 'a', options: OPTS,
    })
    await flush()
    expect(t2.host.querySelector('[data-vamis-transfer-result-mode="list"]')).toBeTruthy()
    expect(t2.host.querySelector('[data-vamis-transfer-result-mode="table"]')).toBeNull()

    const tTree = mountInForm({
      type: 'transfer', name: 'trVal', selectMode: 'tree', resultListModeFollowSelect: true, value: 'a1',
      options: [{ label: 'P', value: 'p', children: [{ label: 'L', value: 'a1' }] }],
    })
    await flush()
    expect(tTree.host.querySelector('.vamis-transfer__result .vamis-transfer__tree-selection')).toBeTruthy()

    // sortable handles & virtual list
    const v = mountInForm({
      type: 'transfer', name: 'trVal', sortable: true, virtualThreshold: 2, itemHeight: 30, value: 'a,b,c',
      options: Array.from({ length: 20 }, (_, i) => ({ label: `项${i}`, value: `v${i}` })),
    })
    await flush(10)
    expect(v.host.querySelectorAll('.vamis-transfer__dragbar')).toHaveLength(3)
    const leftUl = v.host.querySelector('ul.vamis-transfer__list') as HTMLElement
    expect(leftUl.classList.contains('is-virtual')).toBe(true)
    expect(leftUl.querySelectorAll('.vamis-transfer__item').length).toBeLessThan(20)
    expect(leftUl.querySelectorAll('.vamis-transfer__virtual-pad').length).toBeGreaterThan(0)

    // front-end $var source pagination slices locally
    const fp = mountInForm({
      type: 'transfer', name: 'trVal', source: '$opts', pagination: { enable: true, perPage: 2 },
      options: [],
    }, { data: { opts: [{ label: 'I1', value: 'i1' }, { label: 'I2', value: 'i2' }, { label: 'I3', value: 'i3' }, { label: 'I4', value: 'i4' }] } })
    await flush(10)
    expect(fp.host.querySelector('.vamis-transfer__footer')).toBeTruthy()
    expect(fp.host.querySelectorAll('.vamis-transfer__item').length).toBe(2)

    // backend API pagination passes page/perPage and reload does not emit change
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { options: [{ label: 'R1', value: 'r1' }, { label: 'R2', value: 'r2' }], total: 6 } }))
    const bp = mountInForm({
      type: 'transfer', id: 'trPage', name: 'trVal', source: '/api/tr-paged', pagination: { enable: true, perPage: 2 },
      onEvent: { change: { actions: [{ actionType: 'bOpt3TransferInspect', tag: 'pageChange' }] } },
    }, { env: { fetcher } })
    await flush(12)
    expect(fetcher).toHaveBeenCalled()
    expect(bp.host.querySelector('.vamis-transfer__footer')).toBeTruthy()
    expect(rows.filter((r) => r.tag === 'pageChange')).toHaveLength(0)
  })

  it('localizes default result table column headers and clear-search aria in en-US while preserving business labels', async () => {
    const { host, scoped } = mountInForm({
      type: 'transfer', name: 'trVal', selectMode: 'table', resultListModeFollowSelect: true, resultSearchable: true, value: 'a',
      label: '业务穿梭标题',
      options: [{ label: '业务选项甲', value: 'a' }],
    }, { locale: 'en-US' })
    await flush(8)
    const headers = [...host.querySelectorAll('.vamis-transfer__result thead th')].map((el) => (el.textContent || '').trim()).filter(Boolean)
    expect(headers).toEqual(['Label', 'Value'])
    const search = host.querySelector('[data-vamis-transfer-result-search]') as HTMLInputElement
    expect(search).toBeTruthy()
    expect(search.getAttribute('placeholder')).toBe('Enter keyword')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'a')
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(4)
    const clearBtn = host.querySelector('[data-vamis-transfer-result-search-clear]') as HTMLElement
    expect(clearBtn).toBeTruthy()
    expect(clearBtn.getAttribute('aria-label')).toBe('Clear search results')
    expect(formVal(scoped)).toBe('a')
    expect(host.querySelector('.vamis-transfer__label, label')?.textContent).toBeTruthy()
  })
})
