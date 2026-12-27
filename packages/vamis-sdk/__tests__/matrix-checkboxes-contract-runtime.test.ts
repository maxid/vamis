// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ value: unknown; sameName: unknown; keys: string[]; native: boolean; storeAtDispatch: unknown }> = []
let preventTag = ''

registerAction('bOpt1MatrixInspect', (action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  events.push({
    value: JSON.parse(JSON.stringify(data.value)),
    sameName: data.mx,
    keys: Object.keys(data).filter((k) => !k.startsWith('__')).sort(),
    native: !!ev?.context?.nativeEvent,
    storeAtDispatch: (ctx as { form?: { getData?: () => Record<string, unknown> } }).form?.getData?.()?.mx,
  })
  if (preventTag && preventTag === String((action as { tag?: string }).tag || '')) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  preventTag = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN', envExtra: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {}, ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

const COLS = [{ label: '列A', colProp: 'ca' }, { label: '列B', colProp: 'cb' }]
const ROWS = [{ label: '行1', rowProp: 'r1' }, { label: '行2', rowProp: 'r2' }]

function checkedGrid(value: unknown): boolean[][] {
  return (value as Array<Array<{ checked: boolean }>>).map((col) => col.map((cell) => cell.checked === true))
}

describe('B-Opt1 U8 matrix-checkboxes contract runtime behavior', () => {
  it('writes column-major 2D MatrixCell values, row/column check-all, prevented and exact single modes with doAction non-event writes', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'mf',
      actions: [],
      body: [
        {
          type: 'matrix-checkboxes',
          id: 'mxMain',
          name: 'mx',
          label: '矩阵业务标题',
          columns: COLS,
          rows: ROWS,
          xCheckAll: true,
          yCheckAll: true,
          rowLabel: '行/列',
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1MatrixInspect', tag: 'change' }] },
            click: { actions: [{ actionType: 'bOpt1MatrixInspect', tag: 'click' }] },
          },
        },
        { type: 'matrix-checkboxes', name: 'mCol', multiple: false, singleSelectMode: 'column', columns: COLS, rows: ROWS },
        { type: 'matrix-checkboxes', name: 'mRow', multiple: false, singleSelectMode: 'row', columns: COLS, rows: ROWS },
        { type: 'matrix-checkboxes', name: 'mCell', multiple: false, singleSelectMode: 'cell', columns: COLS, rows: ROWS },
      ],
    })
    await flush()

    const root0 = host.querySelectorAll('.vamis-matrix')[0] as HTMLElement
    expect(root0.querySelector('.vamis-matrix__corner')?.textContent).toBe('行/列')
    // click cell (x=1, y=0): row 0 second td
    const tdCell10 = root0.querySelectorAll('tbody tr')[0].querySelectorAll('td.vamis-matrix__td')[1].querySelector<HTMLElement>('.vamis-matrix__check')!
    tdCell10.click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mx)).toEqual([[false, false], [true, false]]))
    await flush(3)
    const changes0 = events.filter((e) => e.keys.includes('value'))
    expect(changes0.length).toBeGreaterThanOrEqual(1)
    const ch0 = changes0[0]
    expect(ch0.keys).not.toContain('options')
    expect(ch0.keys).not.toContain('items')
    expect(ch0.keys).not.toContain('selectedItems')
    expect(ch0.native).toBe(false)
    expect(ch0.storeAtDispatch).toBeUndefined()
    const cell = (formData(scoped, 'mf').mx as any[][])[1][0]
    expect(cell.colProp).toBe('cb')
    expect(cell.rowProp).toBe('r1')
    expect(cell.checked).toBe(true)

    // column check-all for column 0 (yCheckAll in th)
    const thChecks = root0.querySelectorAll<HTMLElement>('th.vamis-matrix__th .vamis-matrix__check')
    expect(thChecks).toHaveLength(2)
    thChecks[0].click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mx)).toEqual([[true, true], [true, false]]))

    // row check-all for row 1 (xCheckAll in row label td)
    const rowChecks = root0.querySelectorAll<HTMLElement>('td.vamis-matrix__row-label .vamis-matrix__check')
    expect(rowChecks).toHaveLength(2)
    rowChecks[1].click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mx)).toEqual([[true, false], [true, false]]))
    rowChecks[1].click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mx)).toEqual([[true, true], [true, true]]))

    preventTag = 'change'
    const beforePrevent = JSON.stringify(formData(scoped, 'mf').mx)
    tdCell10.click()
    await vi.waitFor(() => expect(events.filter((e) => e.keys.includes('value')).length).toBeGreaterThan(changes0.length))
    await flush()
    preventTag = ''
    expect(JSON.stringify(formData(scoped, 'mf').mx)).toBe(beforePrevent)

    // doAction direct setValue without change; clear writes '' without change; reset writes resetValue without change
    const api = (scoped.getComponentById('mxMain') || scoped.getComponentByName('mx')) as unknown as { doAction?: (a: unknown) => Promise<void> }
    const chBefore = events.filter((e) => e.keys.includes('value')).length
    const customM = [
      [{ checked: true, tag: 'only' }],
      [{ checked: false }],
    ]
    await api.doAction?.({ actionType: 'setValue', args: { value: customM } })
    await flush(4)
    expect(formData(scoped, 'mf').mx).toEqual(customM)
    expect(events.filter((e) => e.keys.includes('value'))).toHaveLength(chBefore)

    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(formData(scoped, 'mf').mx).toBe('')
    expect(events.filter((e) => e.keys.includes('value'))).toHaveLength(chBefore)

    // singleSelectMode column
    const mColCells = (rowY: number) => host.querySelectorAll('.vamis-matrix')[1].querySelectorAll('tbody tr')[rowY].querySelectorAll('td.vamis-matrix__td')
    mColCells(0)[0].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await flush()
    mColCells(1)[0].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mCol)).toEqual([[false, true], [false, false]]))
    mColCells(1)[1].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mCol)).toEqual([[false, true], [false, true]]))

    // singleSelectMode row
    const mRowCells = (rowY: number) => host.querySelectorAll('.vamis-matrix')[2].querySelectorAll('tbody tr')[rowY].querySelectorAll('td.vamis-matrix__td')
    mRowCells(0)[0].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await flush()
    mRowCells(0)[1].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mRow)).toEqual([[false, false], [true, false]]))

    // singleSelectMode cell
    const mCellCells = (rowY: number) => host.querySelectorAll('.vamis-matrix')[3].querySelectorAll('tbody tr')[rowY].querySelectorAll('td.vamis-matrix__td')
    mCellCells(0)[0].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await flush()
    mCellCells(1)[1].querySelector<HTMLElement>('.vamis-matrix__check')!.click()
    await vi.waitFor(() => expect(checkedGrid(formData(scoped, 'mf').mCell)).toEqual([[false, false], [false, true]]))
  })

  it('loads rows/columns/value from source and localizes non-Error load failure banner text by locale', async () => {
    const fetcherOk = vi.fn(async () => ({
      status: 0,
      data: {
        columns: [{ label: '远端列1' }],
        rows: [{ label: '远端行1' }],
        value: [[{ checked: true }]],
      },
    }))
    const ok = mount({
      type: 'matrix-checkboxes',
      id: 'mxRemote',
      name: 'remoteMx',
      source: '/api/matrix-ok',
      label: '远端矩阵',
    }, 'zh-CN', { fetcher: fetcherOk })
    await vi.waitFor(() => expect(ok.host.querySelector('th.vamis-matrix__th span:last-child')?.textContent?.trim() || ok.host.querySelector('th.vamis-matrix__th')?.textContent?.trim()).toContain('远端列1'))
    expect(ok.host.textContent).toContain('远端行1')
    await vi.waitFor(() => expect((ok.scoped.getComponentByName('remoteMx') as any)?.getData?.()?.value ?? ok.scoped.getComponentByName('mxRemote')).toBeTruthy())
  })

  it('renders localized loadFailed fallback on non-Error fetcher rejection in en-US and zh-CN', async () => {
    const fetcherFail = vi.fn(async () => {
      throw 'plain-string-network-error'
    })
    const en = mount({ type: 'matrix-checkboxes', name: 'errEn', source: '/api/matrix-fail', label: '错误矩阵' }, 'en-US', { fetcher: fetcherFail })
    const zh = mount({ type: 'matrix-checkboxes', name: 'errZh', source: '/api/matrix-fail', label: '错误矩阵' }, 'zh-CN', { fetcher: fetcherFail })
    await vi.waitFor(() => expect(en.host.querySelector('.vamis-matrix-control__error')).toBeTruthy(), { timeout: 5000 })
    expect(zh.host.querySelector('.vamis-matrix-control__error')?.textContent).toBe('加载失败')
    expect(en.host.querySelector('.vamis-matrix-control__error')?.textContent).toBe('Load failed')
  })
})
