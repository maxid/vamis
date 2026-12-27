// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ tag: string; data: Record<string, unknown>; hasNative: boolean; nativeType: string | null; store: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt3TtInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  rows.push({
    tag,
    data: { ...((ev?.data || {}) as Record<string, unknown>) },
    hasNative: !!(ev?.context && Object.prototype.hasOwnProperty.call(ev.context, 'nativeEvent')),
    nativeType: (ev?.context?.nativeEvent as { type?: string } | undefined)?.type || null,
    store: c.form?.getData?.()?.ttVal,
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

function mount(body: Record<string, unknown>, opts: { locale?: string; env?: Record<string, unknown> } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const locale = opts.locale || 'zh-CN'
  const scoped = embed(host, { type: 'form', name: 'ttf', actions: [], body }, { locale }, { locale, notify: () => {}, ...(opts.env || {}) } as never)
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
  return (scoped.getComponentByName('ttf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.ttVal
}

const TABS = [
  { label: '页一', children: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] },
  { label: '页二', children: [{ label: 'C', value: 'c' }] },
]

describe('B-Opt3 U3 tabs-transfer contract runtime', () => {
  it('emits tab-change with numeric key and host click, ignores current tab and honors preventDefault on switch', async () => {
    const { host } = mount({
      type: 'tabs-transfer', name: 'ttVal', options: TABS,
      onEvent: {
        'tab-change': { actions: [{ actionType: 'bOpt3TtInspect', tag: 'tab-change' }] },
        click: { actions: [{ actionType: 'bOpt3TtInspect', tag: 'hostClick' }] },
      },
    })
    await flush()
    const tabs = host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')
    expect(tabs).toHaveLength(2)
    tabs[1].click()
    await flush(6)
    expect(rows.map((r) => r.tag)).toEqual(['tab-change', 'hostClick'])
    expect(rows[0].data.key).toBe(1)
    expect(rows[0].hasNative).toBe(false)
    expect(rows[1].nativeType).toBe('click')
    expect(host.querySelector('.vamis-tabs-transfer__tab.is-active')?.textContent?.trim()).toBe('页二')

    // current tab click -> 0 tab-change, still 1 host click
    rows.length = 0
    ;(host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[1]).click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['hostClick'])

    // prevented tab-change keeps active tab 1
    preventTags.add('tab-change')
    rows.length = 0
    ;(host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[0]).click()
    await flush(5)
    expect(rows.map((r) => r.tag)).toEqual(['tab-change', 'hostClick'])
    expect(host.querySelector('.vamis-tabs-transfer__tab.is-active')?.textContent?.trim()).toBe('页二')
    preventTags.clear()
  })

  it('emits inner change with cross-tab selectable items and merges values across tabs; change preventDefault blocks write', async () => {
    const { host, scoped } = mount({
      type: 'tabs-transfer', name: 'ttVal', options: TABS,
      onEvent: { change: { actions: [{ actionType: 'bOpt3TtInspect', tag: 'change' }] } },
    })
    await flush()
    const clickLeaf = (label: string) => {
      const item = [...host.querySelectorAll<HTMLElement>('.vamis-transfer__item')].find((el) => el.textContent?.trim() === label)
      expect(item, `inner item ${label}`).toBeTruthy()
      item!.click()
    }
    clickLeaf('A')
    await flush(5)
    expect(formVal(scoped)).toBe('a')
    expect(rows[0].data.value).toBe('a')
    expect((rows[0].data.items as unknown[]).length).toBe(3)
    expect((rows[0].data.options as unknown[]).length).toBe(3)
    expect(rows[0].hasNative).toBe(false)

    host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[1].click()
    await flush(6)
    clickLeaf('C')
    await flush(5)
    expect(formVal(scoped)).toBe('a,c')
    const lastChange = rows.filter((r) => r.tag === 'change').pop()!
    expect(lastChange.data.value).toBe('a,c')
    expect((lastChange.data.selectedItems as Array<{ label: string }>).map((x) => x.label)).toEqual(['A', 'C'])

    preventTags.add('change')
    host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[0].click()
    await flush(6)
    clickLeaf('B')
    await flush(5)
    expect(formVal(scoped)).toBe('a,c')
    preventTags.clear()
  })

  it('applies per-tab option overrides over outer fields, does not fetch top-level source, and routes scoped actions to inner Transfer', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { options: [] } }))
    const { host, scoped } = mount({
      type: 'tabs-transfer', name: 'ttVal', source: '/api/tt-top-source', searchable: true, statistics: true, selectMode: 'list',
      options: [
        { label: '列表页', children: [{ label: 'A', value: 'a' }] },
        { label: '表格页', searchable: false, selectMode: 'table', children: [{ label: 'C', value: 'c' }] },
      ],
      onEvent: { change: { actions: [{ actionType: 'bOpt3TtInspect', tag: 'change' }] } },
    }, { env: { fetcher } })
    await flush(10)
    expect(fetcher).not.toHaveBeenCalled()
    expect(host.querySelector('.vamis-tabs-transfer__select, .vamis-transfer__select > .vamis-transfer__title')).toBeNull()
    expect(host.querySelector('.vamis-transfer__search')).toBeTruthy()

    host.querySelectorAll<HTMLElement>('.vamis-tabs-transfer__tab')[1].click()
    await flush(8)
    expect(host.querySelector('.vamis-transfer__search')).toBeNull() // tab searchable:false override
    expect(host.querySelector('.vamis-transfer__table-selection')).toBeTruthy() // tab selectMode:'table' override

    const api = scoped.getComponentById('ttVal') as { doAction?: (a: unknown) => Promise<void> } | undefined
    expect(api?.doAction).toBeTruthy()
    await api!.doAction!({ actionType: 'setValue', args: { value: 'c' } })
    await flush(5)
    expect(formVal(scoped)).toBe('c')
    expect(rows.filter((r) => r.tag === 'change').length).toBeGreaterThan(0)
  })

  it('localizes flat-options fallback tab label to All in en-US and keeps 全部 in zh-CN', async () => {
    const en = mount({ type: 'tabs-transfer', name: 'ttVal', label: false, options: [{ label: 'X', value: 'x' }] }, { locale: 'en-US' })
    await flush()
    expect(en.host.querySelector('.vamis-tabs-transfer__tab')?.textContent?.trim()).toBe('All')

    const zh = mount({ type: 'tabs-transfer', name: 'ttVal', label: false, options: [{ label: 'X', value: 'x' }] }, { locale: 'zh-CN' })
    await flush()
    expect(zh.host.querySelector('.vamis-tabs-transfer__tab')?.textContent?.trim()).toBe('全部')
  })
})
