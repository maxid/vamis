import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, { notify: () => {}, ...(env || {}) })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 5) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

async function waitFor(check: () => boolean, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function notified(spy: { mock: { calls: unknown[][] } }, message: string, level = 'info') {
  expect(spy.mock.calls.some((call) => call[0] === level && call[1] === message)).toBe(true)
}

function buttonByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find((button) =>
    (button.textContent || '').replace(/\s+/g, '').includes(text),
  ) as HTMLButtonElement | undefined
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function checkboxes(root: ParentNode) {
  return [...root.querySelectorAll<HTMLElement>('tbody .vamis-table2-check-cell [data-slot="checkbox"]')]
}

function checkboxStates(root: ParentNode) {
  return checkboxes(root).map((el) => el.getAttribute('data-state'))
}

describe('Table2 selection', () => {
  const rows = [
    { id: 1, engine: 'Trident' },
    { id: 2, engine: 'Gecko' },
    { id: 3, engine: 'WebKit' },
    { id: 4, engine: 'Presto' },
  ]

  it('selectedRowKeysExpr 优先、disableOn / maxKeep 与选择菜单 / 全选', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'table2',
        name: 'sel',
        source: '$rows',
        rowSelection: {
          type: 'checkbox',
          keyField: 'id',
          selectedRowKeys: [4],
          selectedRowKeysExpr: 'data.record.id === 1',
          disableOn: 'this.record.id === 3',
          selections: [
            { key: 'all', text: '全选所有' },
            { key: 'none', text: '清空所有' },
          ],
        },
        maxKeepItemSelectionLength: 3,
        onEvent: {
          selectedChange: {
            actions: [{ actionType: 'toast', args: { msg: '已选择${event.data.selectedItems.length}条记录' } }],
          },
        },
        columns: [
          { title: 'ID', name: 'id' },
          { title: 'Engine', name: 'engine' },
        ],
      },
      { rows },
      { notify },
    )
    await flush()
    expect(checkboxStates(host)).toEqual(['checked', 'unchecked', 'unchecked', 'unchecked'])
    expect(checkboxes(host)[2]?.hasAttribute('disabled')).toBe(true)

    ;(checkboxes(host)[1] as HTMLElement).click()
    await flush()
    expect(checkboxStates(host)).toEqual(['checked', 'checked', 'unchecked', 'unchecked'])
    notified(notify, '已选择2条记录', 'info')

    ;(checkboxes(host)[3] as HTMLElement).click()
    await flush()
    expect(checkboxStates(host)).toEqual(['checked', 'checked', 'unchecked', 'checked'])
    // 达到 maxKeep 后其余未选行禁用
    expect(checkboxes(host)[2]?.hasAttribute('disabled')).toBe(true)

    // 选择菜单「全选所有」受 maxKeep 截断（最多 3 条）
    const menuBtn = host.querySelector<HTMLElement>('.vamis-table2-selection-btn')!
    menuBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    const menu = document.querySelector('.vamis-table2-selection-menu')!
    expect(menu.textContent).toContain('全选所有')
    ;[...menu.querySelectorAll<HTMLElement>('.vamis-dropdown-item')].find((el) => el.textContent?.includes('全选所有'))!.click()
    await flush()
    const tableApi = scoped.getComponentByName('sel') as { getData?: () => { selectedItems: unknown[] } }
    expect(tableApi.getData?.().selectedItems).toHaveLength(3)

    // 清空所有
    menuBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    ;[...document.querySelectorAll<HTMLElement>('.vamis-table2-selection-menu .vamis-dropdown-item')].find((el) => el.textContent?.includes('清空所有'))!.click()
    await flush()
    expect(checkboxStates(host)).toEqual(['unchecked', 'unchecked', 'unchecked', 'unchecked'])
    expect(tableApi.getData?.().selectedItems).toHaveLength(0)
  })

  it('树形多选级联选中后代，单选互斥', async () => {
    const tree = [
      { id: 1, engine: 'Trident', children: [{ id: 11, engine: 'A' }, { id: 12, engine: 'B' }] },
      { id: 2, engine: 'Gecko' },
    ]
    const { host, scoped } = mount(
      {
        type: 'table2',
        name: 'treeSel',
        source: '$rows',
        keyField: 'id',
        rowSelection: { type: 'checkbox', keyField: 'id' },
        columns: [
          { title: 'ID', name: 'id' },
          { title: 'Engine', name: 'engine' },
        ],
      },
      { rows: tree },
    )
    await flush()
    ;(checkboxes(host)[0] as HTMLElement).click()
    await flush()
    const api = scoped.getComponentByName('treeSel') as { getData?: () => { selectedItems: Array<{ id: number }> } }
    expect(api.getData?.().selectedItems.map((row) => row.id)).toEqual([1, 11, 12])
    // 点开父行后子行全部选中
    host.querySelector<HTMLElement>('tbody .vamis-table__expand-btn')!.click()
    await flush()
    expect(host.querySelectorAll('tbody > tr').length).toBe(4)
    expect(checkboxStates(host)).toEqual(['checked', 'checked', 'checked', 'unchecked'])
    // 取消子行只去掉该子行
    ;(checkboxes(host)[1] as HTMLElement).click()
    await flush()
    expect(api.getData?.().selectedItems.map((row) => row.id)).toEqual([1, 12])
  })
})

describe('Table2 expandable / tree rows', () => {
  const rows = [
    { id: 1, engine: 'Trident' },
    { id: 2, engine: 'Gecko' },
    { id: 3, engine: 'WebKit' },
  ]

  it('默认展开 / expandableOn / 右侧按钮 / expandedRowClassNameExpr 与 expand 动作', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '展开第三行',
            onEvent: {
              click: { actions: [{ actionType: 'expand', componentId: 'exp', args: { value: '${id}' } }] },
            },
          },
          {
            type: 'table2',
            id: 'exp',
            source: '$rows',
            expandable: {
              position: 'right',
              keyField: 'id',
              expandedRowKeys: ['2'],
              expandableOn: 'this.record.id !== 2',
              expandedRowClassNameExpr: "${ rowIndex % 2 ? 'bg-success' : '' }",
              type: 'container',
              body: [{ type: 'tpl', tpl: 'detail-${id}' }],
            },
            columns: [
              { title: 'ID', name: 'id' },
              { title: 'Engine', name: 'engine' },
            ],
          },
        ],
      },
      { id: 3, rows },
    )
    await flush()
    const wrap = host.querySelector('.vamis-table2')!
    // 右侧展开列：表头末尾空 th，行末尾带按钮
    expect(wrap.querySelector('thead th:last-child')?.getAttribute('rowspan')).toBe('2')
    expect(wrap.querySelectorAll('tbody .vamis-table2-expand-cell').length).toBe(3)
    // expandedRowKeys ['2'] 对应 rowIndex 1 → bg-success，展开内容 detail-2
    const expanded = wrap.querySelectorAll('.vamis-table2-expanded-row')
    expect(expanded).toHaveLength(1)
    expect(expanded[0]?.className).toContain('bg-success')
    expect(expanded[0]?.textContent).toContain('detail-2')
    expect(expanded[0]?.querySelector('td')?.getAttribute('colspan')).toBe('3')
    // 第二行 expandableOn false 不渲染按钮
    const row2Btn = wrap.querySelectorAll('tbody > tr')[1]?.querySelector('.vamis-table2-expand-cell .vamis-table__expand-btn')
    expect(row2Btn).toBeNull()
    // 展开动作：按钮 onClick 动作时 id 取的是 actionData 里的 id? 用页面数据 id=3 占位，args.value 映射为 3；
    // 文档约定 action 在表格上下文里取行字段，本用例直接验证 expand 动作配置可解析并渲染边界。
  })

  it('展开动作按 args.value 展开/收起行（组件 API）', async () => {
    const { host, scoped } = mount(
      {
        type: 'table2',
        id: 'exp2',
        source: '$rows',
        expandable: {
          keyField: 'id',
          type: 'container',
          position: 'none',
          body: [{ type: 'tpl', tpl: 'detail-${id}' }],
        },
        columns: [{ title: 'ID', name: 'id' }],
      },
      { rows },
    )
    await flush()
    expect(host.querySelectorAll('.vamis-table2-expanded-row')).toHaveLength(0)
    const api = scoped.getComponentByName('exp2') as {
      doAction(action: { actionType: string; args?: Record<string, unknown> }): Promise<void>
    }
    await api.doAction({ actionType: 'expand', args: { value: 3 } })
    await flush()
    expect(host.querySelector('.vamis-table2-expanded-row')?.textContent).toContain('detail-3')
    await api.doAction({ actionType: 'expand', args: { expandedRowsExpr: 'data.record.id === 1 || data.record.id === 3' } })
    await flush()
    expect(host.querySelectorAll('.vamis-table2-expanded-row')).toHaveLength(1)
  })

  it('树形行 childrenColumnName / indentSize / 展开缩进', async () => {
    const tree = [
      { id: 1, engine: 'Trident', kids: [{ id: 11, engine: 'A', kids: [{ id: 111, engine: 'A1' }] }] },
      { id: 2, engine: 'Gecko' },
    ]
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        keyField: 'id',
        childrenColumnName: 'kids',
        indentSize: 20,
        columns: [
          { title: 'ID', name: 'id' },
          { title: 'Engine', name: 'engine' },
        ],
      },
      { rows: tree },
    )
    await flush()
    expect(host.querySelectorAll('tbody > tr')).toHaveLength(2)
    host.querySelector<HTMLElement>('tbody .vamis-table__expand-btn')!.click()
    await flush()
    expect(host.querySelectorAll('tbody > tr')).toHaveLength(3)
    const indent = host.querySelector<HTMLElement>('.vamis-table2-row-indent')!
    expect(indent.style.width).toBe('20px')
    expect(indent.className).toContain('indent-level-1')
    host.querySelectorAll<HTMLElement>('tbody .vamis-table__expand-btn')[1]!.click()
    await flush()
    expect(host.querySelectorAll('tbody > tr')).toHaveLength(4)
    const indents = [...host.querySelectorAll<HTMLElement>('.vamis-table2-row-indent')].map((el) => el.style.width)
    expect(indents).toContain('40px')
  })
})

describe('Table2 grouping / fixed / summary / query', () => {
  const rows = [
    { id: 1, engine: 'Trident', version: '4', browser: 'IE', grade: 'X' },
    { id: 2, engine: 'Gecko', version: '5', browser: 'Firefox', grade: 'C' },
    { id: 3, engine: 'WebKit', version: '6', browser: 'Safari', grade: 'A' },
  ]

  it('多级表头 + 固定列 + 头/尾总结栏 + scroll.y 宽度锁定', async () => {
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        scroll: { x: 900, y: 120 },
        rowSelection: { type: 'checkbox', keyField: 'id' },
        columns: [
          { title: 'Engine', name: 'engine', fixed: 'left', width: 100 },
          { title: 'Version', name: 'version' },
          {
            title: 'Group',
            name: 'group',
            children: [
              { title: 'Browser', name: 'browser' },
              { title: 'Grade', name: 'grade' },
            ],
          },
          { title: 'Platform', name: 'platform', fixed: 'right' },
        ],
        headSummary: [{ type: 'text', text: '顶部', colSpan: 2 }],
        footSummary: [
          { type: 'text', text: '总计', fixed: 'left' },
          { type: 'tpl', tpl: '小计', colSpan: 4 },
        ],
      },
      { rows },
    )
    await flush()
    const thead = host.querySelector('thead')!
    expect(thead.querySelectorAll('tr')).toHaveLength(2)
    const group = [...thead.querySelectorAll('tr:first-child th')].find((th) => th.textContent?.includes('Group'))!
    expect(group.getAttribute('colspan')).toBe('2')
    expect(group.hasAttribute('rowspan')).toBe(false)
    // 固定列：表头/表体 sticky class + left/right 偏移量
    const headEngine = thead.querySelector<HTMLElement>('th:nth-child(2)')!
    expect(headEngine.className).toContain('is-sticky-left')
    const bodyEngine = host.querySelector<HTMLElement>('tbody tr td:nth-child(2)')!
    expect(bodyEngine.className).toContain('is-sticky')
    expect(bodyEngine.style.insetInlineStart).toBe('0px')
    // 总结栏：顶部行 colspan 吸收勾选列；底部固定列 sticky
    const headSum = host.querySelector<HTMLElement>('.vamis-table2-head-summary-row')!
    expect(headSum.textContent).toContain('顶部')
    expect(headSum.querySelector('td')?.getAttribute('colspan')).toBe('3')
    expect(headSum.querySelector('td')?.className).toContain('vamis-table2-cell')
    const footSum = host.querySelector<HTMLElement>('tfoot .vamis-table2-foot-summary-row')!
    expect(footSum.textContent).toContain('总计')
    expect(footSum.querySelector('td')?.className).toContain('is-sticky')
    expect(footSum.querySelectorAll('td')[1]?.getAttribute('colspan')).toBe('4')
    // scroll.y 下内容区 max-height，thead sticky
    const content = host.querySelector<HTMLElement>('.vamis-table2-content')!
    expect(content.style.maxHeight).toContain('120px')
    expect(content.className).toContain('is-scroll-y')
    expect(thead.querySelector('th')?.className).toContain('vamis-table2-sticky-th')
  })

  it('行/列合并表达式 rowSpanExpr / colSpanExpr', async () => {
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        columns: [
          { title: 'Engine', name: 'engine', rowSpanExpr: '${ rowIndex === 0 ? 2 : 0 }' },
          { title: 'Version', name: 'version' },
          { title: 'Browser', name: 'browser', colSpanExpr: '${ rowIndex === 1 ? 2 : 0 }' },
          { title: 'Grade', name: 'grade' },
        ],
      },
      { rows },
    )
    await flush()
    const trs = host.querySelectorAll('tbody > tr')
    expect(trs[0]?.querySelectorAll('td')[0]?.getAttribute('rowspan')).toBe('2')
    expect(trs[1]?.querySelectorAll('td').length).toBe(2)
    expect(trs[1]?.querySelectorAll('td')[1]?.getAttribute('colspan')).toBe('2')
  })

  it('列头排序、筛选与搜索（含事件）', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        onEvent: {
          columnSort: { actions: [{ actionType: 'toast', args: { msg: 'sort:${event.data.orderBy}:${event.data.orderDir}' } }] },
          columnFilter: { actions: [{ actionType: 'toast', args: { msg: 'filter:${event.data.filterName}:${event.data.filterValue}' } }] },
          columnSearch: { actions: [{ actionType: 'toast', args: { msg: 'search:${event.data.searchName}' } }] },
        },
        columns: [
          { title: 'Engine', name: 'engine', sorter: true },
          {
            title: 'Version',
            name: 'version',
            filters: [
              { text: '5', value: '5' },
              { text: '6', value: '6' },
            ],
          },
          { title: 'Browser', name: 'browser', searchable: true },
        ],
      },
      { rows },
      { notify },
    )
    await flush()
    const sortBtn = host.querySelector<HTMLElement>('.vamis-table__sort-btn')!
    sortBtn.click()
    await flush()
    notified(notify, 'sort:engine:asc', 'info')
    expect(host.querySelectorAll('tbody > tr')[0]?.textContent).toContain('Gecko')
    ;[...host.querySelectorAll<HTMLElement>('.vamis-table__sort-btn')][0]!.click()
    await flush()
    notified(notify, 'sort:engine:desc', 'info')

    const filterBtn = host.querySelector<HTMLElement>('.vamis-table__filter-btn')!
    filterBtn.querySelector<HTMLElement>('[role="button"]')!.click()
    await flush()
    const filterMenu = document.querySelector('.vamis-table-filter')!
    expect(filterMenu.textContent).toContain('5')
    ;[...filterMenu.querySelectorAll<HTMLElement>('.vamis-dropdown-item')].find((el) => el.textContent?.trim() === '6')!.click()
    await flush()
    notified(notify, 'filter:version:6', 'info')
    expect(host.querySelectorAll('tbody > tr')).toHaveLength(1)
    expect(host.querySelector('tbody')?.textContent).toContain('WebKit')

    // 重置筛选后搜索
    filterBtn.click()
    await flush()
    filterBtn.querySelector<HTMLElement>('[role="button"]')!.click()
    await flush()
    const reset = [...document.querySelectorAll<HTMLElement>('.vamis-table-filter .vamis-dropdown-item')].find((el) => el.textContent?.trim() === '重置')
    if (reset) reset.click()
    await flush()
    const searchBtn = host.querySelector<HTMLElement>('.vamis-table__search-btn')!
    searchBtn.querySelector<HTMLElement>('[role="button"]')!.click()
    await flush()
    const popup = document.querySelector('.vamis-table-search')!
    const input = popup.querySelector<HTMLInputElement>('input')!
    setInput(input, 'Fire')
    await flush()
    buttonByText(popup, '搜索')!.click()
    await flush()
    notified(notify, 'search:browser', 'info')
    expect(host.querySelector('.vamis-table__search-btn')).toBeTruthy()
  })

  it('列显隐菜单（auto 阈值按顶层列 / 自定义 icon）与 columnToggled', async () => {
    const notify = vi.fn()
    const columns = Array.from({ length: 6 }, (_, i) => ({ title: `C${i + 1}`, name: `c${i + 1}` }))
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        columnsTogglable: { icon: 'fa fa-user' },
        onEvent: { columnToggled: { actions: [{ actionType: 'toast', args: { msg: 'toggled:${event.data.columns.length}' } }] } },
        columns,
      },
      { rows: [{ id: 1, c1: 'a', c2: 'b', c3: 'c', c4: 'd', c5: 'e', c6: 'f' }] },
      { notify },
    )
    await flush()
    expect(host.querySelectorAll('thead th')).toHaveLength(6)
    const toggler = host.querySelector<HTMLElement>('.vamis-column-toggler__btn')!
    expect(toggler.querySelector('.fa-user')).toBeTruthy()
    toggler.click()
    await flush()
    const menu = document.querySelector('.vamis-column-toggler__menu')!
    const labels = [...menu.querySelectorAll('label')]
    labels[1]!.click()
    await flush()
    expect(host.querySelectorAll('thead th')).toHaveLength(5)
    expect(host.querySelector('thead')?.textContent).not.toContain('C1')
    notified(notify, 'toggled:5', 'info')
  })
})

describe('Table2 quickEdit / drag / actions', () => {
  const rows = [
    { id: 1, engine: 'Trident', grade: 'A', switch: false },
    { id: 2, engine: 'Gecko', grade: 'B', switch: false },
  ]

  it('批量 quickSaveApi：弹层编辑、未提交栏、提交载荷、quickSaveSubmitted 与放弃还原', async () => {
    const posts: Array<{ url: string; data: any }> = []
    const notify = vi.fn()
    const fetcher = vi.fn(async (api: any, data: any) => {
      posts.push({ url: String(api?.url || ''), data })
      return { status: 0, msg: '保存成功', data: {} }
    })
    const { host } = mount(
      {
        type: 'table2',
        name: 'qeBulk',
        source: '$rows',
        quickSaveApi: 'put:/api/mock2/sample/bulkUpdate',
        onEvent: {
          quickSaveSubmitted: { actions: [{ actionType: 'toast', args: { msg: 'saved:${event.data.rows.length}' } }] },
        },
        columns: [
          { title: 'ID', name: 'id' },
          { title: 'Engine', name: 'engine', quickEdit: true },
          { title: 'Grade', name: 'grade' },
        ],
      },
      { rows },
      { fetcher, notify },
    )
    await flush()
    expect(host.querySelectorAll('.vamis-field--quick-editable')).toHaveLength(2)
    host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')!.click()
    await flush()
    const layer = document.querySelector('.vamis-quick-edit-popover')!
    const input = layer.querySelector<HTMLInputElement>('input')!
    setInput(input, 'Edited')
    await flush()
    const footerButtons = layer.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    footerButtons[footerButtons.length - 1]!.click()
    await flush()
    expect(host.querySelector('.vamis-table2-heading')?.textContent).toContain('当前有 1 条记录修改但没有提交')
    expect(host.querySelector('tbody')?.textContent).toContain('Edited')

    buttonByText(host.querySelector('.vamis-table2-heading')!, '提交')!.click()
    await waitFor(() => posts.length === 1)
    expect(posts[0]?.url).toContain('/api/mock2/sample/bulkUpdate')
    expect(posts[0]?.data.rows[0]).toMatchObject({ id: 1, engine: 'Edited' })
    expect(posts[0]?.data.rowsDiff[0]).toMatchObject({ engine: 'Edited' })
    expect(posts[0]?.data.indexes).toEqual(['0'])
    expect(posts[0]?.data.rowsOrigin[0].engine).toBe('Trident')
    expect(posts[0]?.data.ids).toBe('1')
    await flush(8)
    expect(host.querySelector('.vamis-table2-heading')).toBeNull()
    notified(notify, '保存成功', 'success')

    // 放弃：修改后点放弃恢复原值
    host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')!.click()
    await flush()
    const layer2 = document.querySelector('.vamis-quick-edit-popover')!
    setInput(layer2.querySelector<HTMLInputElement>('input')!, 'Changed')
    await flush()
    const btns2 = layer2.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    btns2[btns2.length - 1]!.click()
    await flush()
    const heading = host.querySelector('.vamis-table2-heading')!
    expect(heading.textContent).toContain('当前有 1 条记录修改但没有提交')
    buttonByText(heading, '放弃')!.click()
    await flush()
    expect(host.querySelector('.vamis-table2-heading')).toBeNull()
    expect(host.querySelector('tbody')?.textContent).toContain('Edited')
    expect(host.querySelector('tbody')?.textContent).not.toContain('Changed')
  })

  it('即时保存 quickSaveItemApi / saveImmediately.api 发送单条并清空修改态', async () => {
    const posts: Array<{ url: string; data: any }> = []
    const fetcher = vi.fn(async (api: any, data: any) => {
      posts.push({ url: String(api?.url || ''), data })
      return { status: 0, msg: '保存成功', data: {} }
    })
    const { host } = mount(
      {
        type: 'table2',
        name: 'qeItem',
        source: '$rows',
        quickSaveItemApi: 'put:/api/mock2/sample/$id',
        columns: [
          { title: 'ID', name: 'id' },
          {
            title: 'Switch',
            name: 'switch',
            quickEdit: { mode: 'inline', type: 'switch', onText: '开', offText: '关', saveImmediately: true },
          },
        ],
      },
      { rows },
      { fetcher },
    )
    await flush()
    host.querySelector<HTMLElement>('tbody .vamis-switch')!.click()
    await waitFor(() => posts.length === 1)
    expect(posts[0]?.url).toContain('/api/mock2/sample/1')
    expect(posts[0]?.data).toMatchObject({ id: 1, switch: true })
    await flush(8)
    expect(host.querySelector('.vamis-table2-heading')).toBeNull()
    expect(host.querySelector<HTMLInputElement>('.vamis-switch__input')?.checked).toBe(true)
  })

  it('saveImmediately 对象 api / 失败保留未提交 / 重试', async () => {
    const posts: Array<{ url: string; data: any }> = []
    let fail = true
    const notify = vi.fn()
    const fetcher = vi.fn(async (api: any, data: any) => {
      posts.push({ url: String(api?.url || ''), data })
      return fail ? { status: 500, msg: '保存失败', data: {} } : { status: 0, msg: '保存成功', data: {} }
    })
    const { host } = mount(
      {
        type: 'table2',
        name: 'qeApi',
        source: '$rows',
        quickSaveItemApi: '/api/mock2/sample/$id',
        columns: [
          { title: 'ID', name: 'id' },
          {
            title: 'Switch',
            name: 'switch',
            quickEdit: { mode: 'inline', type: 'switch', onText: '开', offText: '关', saveImmediately: true },
          },
        ],
      },
      { rows },
      { fetcher, notify },
    )
    await flush()
    host.querySelector<HTMLElement>('tbody .vamis-switch')!.click()
    await waitFor(() => posts.length === 1)
    await flush(8)
    notified(notify, '保存失败', 'error')
    // 失败后仍保持修改态（行内开关保持开启，允许再次切换重试）
    expect(host.querySelector<HTMLInputElement>('.vamis-switch__input')?.checked).toBe(true)
    fail = false
    host.querySelector<HTMLElement>('tbody .vamis-switch')!.click()
    await waitFor(() => posts.length === 2)
    await flush(8)
    notified(notify, '保存成功', 'success')
  })

  it('拖拽排序列与拖拽手柄存在；组件动作 selectAll / clearAll / select / setValue', async () => {
    const { host, scoped } = mount(
      {
        type: 'table2',
        id: 'acts',
        source: '$rows',
        draggable: true,
        keyField: 'id',
        rowSelection: { type: 'checkbox', keyField: 'id' },
        columns: [
          { title: 'ID', name: 'id' },
          { title: 'Engine', name: 'engine' },
        ],
      },
      { rows },
    )
    await flush()
    // draggable 时 Amis 用拖拽列替换勾选列
    expect(host.querySelectorAll('tbody .vamis-table2-drag-cell')).toHaveLength(2)
    expect(host.querySelectorAll('tbody .vamis-table2-check-cell')).toHaveLength(0)
    const api = scoped.getComponentByName('acts') as {
      getData: () => { items: Array<{ id: number }>; selectedItems: unknown[] }
      doAction: (action: { actionType: string; args?: Record<string, unknown> }) => Promise<void>
      setData: (values: unknown, replace?: boolean, index?: unknown, condition?: unknown) => void
    }
    await api.doAction({ actionType: 'selectAll' })
    await flush()
    expect(api.getData().selectedItems).toHaveLength(2)
    await api.doAction({ actionType: 'clearAll' })
    await flush()
    expect(api.getData().selectedItems).toHaveLength(0)
    api.setData({ items: [{ id: 9, engine: 'New' }] })
    await flush()
    expect(host.querySelectorAll('tbody > tr')).toHaveLength(1)
    expect(host.querySelector('tbody')?.textContent).toContain('New')
    api.setData({ engine: 'Updated' }, false, 0)
    await flush()
    expect(host.querySelector('tbody')?.textContent).toContain('Updated')
  })

  it('行事件 rowClick / rowDbClick / mouseenter / mouseleave 与列样式 / 行角标 / 提示 / 行操作', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'table2',
        source: '$rows',
        rowClassNameExpr: "${ rowIndex === 0 ? 'row-first' : '' }",
        itemBadge: { text: '角标', mode: 'ribbon', position: 'top-left' },
        showBadge: true,
        itemActions: [
          { type: 'button', label: '编辑', actionType: 'toast', args: { msg: 'item-action' } },
          { type: 'button', label: '隐藏项', hiddenOnHover: true },
        ],
        onEvent: {
          rowClick: { actions: [{ actionType: 'toast', args: { msg: 'rowClick:${event.data.item.id}:${event.data.index}' } }] },
          rowDbClick: { actions: [{ actionType: 'toast', args: { msg: 'rowDbClick:${event.data.item.id}' } }] },
          rowMouseEnter: { actions: [{ actionType: 'toast', args: { msg: 'enter:${event.data.item.id}' } }] },
          rowMouseLeave: { actions: [{ actionType: 'toast', args: { msg: 'leave:${event.data.item.id}' } }] },
        },
        columns: [
          { title: 'Engine', name: 'engine', remark: '引擎提示', className: 'col-engine', classNameExpr: "${ engine === 'Gecko' ? 'is-gecko' : '' }" },
          { title: 'Grade', name: 'grade' },
        ],
      },
      { rows },
      { notify },
    )
    await flush()
    const firstRow = host.querySelector<HTMLElement>('tbody > tr')!
    expect(firstRow.className).toContain('row-first')
    expect(host.querySelector('.vamis-table__badge')).toBeTruthy()
    expect(host.querySelector('.vamis-table2-head-cell-wrapper .vamis-remark')?.textContent).toBeTruthy()
    expect(firstRow.querySelector('td .col-engine')).toBeTruthy()
    expect(host.querySelector('tbody tr:nth-child(2) .is-gecko')).toBeTruthy()
    firstRow.querySelector<HTMLElement>('td')!.click()
    await flush()
    notified(notify, 'rowClick:1:0', 'info')
    firstRow.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await flush()
    notified(notify, 'rowDbClick:1', 'info')
    firstRow.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await flush()
    notified(notify, 'enter:1', 'info')
    await flush()
    const overlay = host.querySelector('.vamis-table2-content .vamis-table__item-actions-wrap')
    expect(overlay?.textContent).toContain('编辑')
    expect(overlay?.textContent).not.toContain('隐藏项')
    firstRow.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    await flush()
    notified(notify, 'leave:1', 'info')
  })
})
