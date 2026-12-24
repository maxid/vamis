import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '@maxid-open/vamis'
import ExcelJS from 'exceljs'
import { embed } from '../src/embed'
import { buildTableExcel } from '../../vamis/src/renderers/table/exportExcel'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const originalCreateObjectURL = URL.createObjectURL

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  URL.createObjectURL = originalCreateObjectURL
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, { notify: () => {} })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 4) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

async function waitFor(check: () => boolean, timeout = 8000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

describe('Table reUseRow', () => {
  const items = [{ id: 1, name: 'A', enabled: false }]

  function switchSchema(reUseRow?: unknown) {
    return {
      type: 'table',
      reUseRow,
      columns: [
        { name: 'name', label: 'Name' },
        { name: 'enabled', label: 'Enabled', type: 'switch' },
      ],
    }
  }

  it('默认：数据深比较一致时 API 刷新不重置行内 switch 状态（Amis syncRows updateRows=false）', async () => {
    const { host, scoped } = mount(switchSchema(), { items })
    await flush()
    const input = host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement
    expect(input.checked).toBe(false)
    input.checked = true
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(input.checked).toBe(true)

    // 新对象、深比较相同
    scoped.updateProps({ data: { items: [{ id: 1, name: 'A', enabled: false }] } })
    await flush()
    const after = host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement
    expect(after.checked).toBe(true)
  })

  it('reUseRow:false 强制刷新：同一份数据也重置行内 switch 状态（Amis CRUD test 21）', async () => {
    const { host, scoped } = mount(switchSchema(false), { items })
    await flush()
    const input = host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement
    input.checked = true
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(input.checked).toBe(true)

    scoped.updateProps({ data: { items: [{ id: 1, name: 'A', enabled: false }] } })
    await flush()
    const after = host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement
    expect(after.checked).toBe(false)
  })

  it("reUseRow:'match' 按 __id 复用行：重排后展开状态跟着原行走", async () => {
    const tree = [
      { __id: 'a', name: 'A', children: [{ __id: 'a1', name: 'A1' }] },
      { __id: 'b', name: 'B', children: [{ __id: 'b1', name: 'B1' }] },
    ]
    const schema = {
      type: 'table',
      reUseRow: 'match',
      columns: [{ name: 'name', label: 'Name' }],
    }
    const { host, scoped } = mount(schema, { items: tree })
    await flush()
    const expand = host.querySelector('tbody .vamis-table__expand-btn') as HTMLElement
    expect(expand.getAttribute('aria-expanded')).toBe('false')
    expand.click()
    await flush()
    expect(host.querySelector('tbody .vamis-table__expand-btn')?.getAttribute('aria-expanded')).toBe('true')
    expect(host.textContent).toContain('A1')

    // 换顺序 + 新对象，__id 不变
    scoped.updateProps({
      data: {
        items: [
          { __id: 'b', name: 'B', children: [{ __id: 'b1', name: 'B1' }] },
          { __id: 'a', name: 'A', children: [{ __id: 'a1', name: 'A1' }] },
        ],
      },
    })
    await flush()
    const rows = [...host.querySelectorAll('tbody tr')]
    const firstRow = rows[0]
    expect(firstRow.textContent).toContain('B')
    expect(firstRow.textContent).not.toContain('B1')
    const secondRow = rows.find((row) => row.textContent?.includes('A') && !row.textContent.includes('A1'))
    expect(secondRow?.querySelector('.vamis-table__expand-btn')?.getAttribute('aria-expanded')).toBe('true')
    expect(host.textContent).toContain('A1')
  })

  it('数据变化后按 Amis initRows 清空选中', async () => {
    const schema = {
      type: 'table',
      selectable: true,
      columns: [{ name: 'name', label: 'Name' }],
    }
    const { host, scoped } = mount(schema, { items: [{ name: 'A' }] })
    await flush()
    const input = host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement
    input.click()
    await flush()
    expect(input.checked).toBe(true)
    scoped.updateProps({ data: { items: [{ name: 'A' }, { name: 'B' }] } })
    await flush()
    expect((host.querySelector('tbody input[type="checkbox"]') as HTMLInputElement).checked).toBe(false)
  })
})

describe('Table export-excel toolbar', () => {
  function exportSchema(toolbar: unknown = 'export-excel') {
    return {
      type: 'table',
      columns: [
        { name: 'name', label: '名称' },
        { name: 'op', label: '操作', type: 'operation' },
      ],
      headerToolbar: [toolbar],
    }
  }

  it('渲染「导出 Excel」按钮，点击后下载 xlsx（默认文件名 data.xlsx）', async () => {
    const downloads: string[] = []
    URL.createObjectURL = vi.fn(() => 'blob:mock') as any
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })
    const { host } = mount(exportSchema(), { items: [{ name: 'A' }, { name: 'B' }] })
    await flush()
    const button = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes('导出 Excel'))
    expect(button).toBeTruthy()
    button!.click()
    await waitFor(() => downloads.length > 0)
    expect(downloads).toEqual(['data.xlsx'])
  })

  it('支持自定义 label / filename 与 export-excel-template 模板按钮', async () => {
    const { host } = mount(
      {
        ...exportSchema({ type: 'export-excel-template', label: '下载模板' }),
        headerToolbar: [
          { type: 'export-excel-template', label: '下载模板' },
          { type: 'export-excel', label: '导出报表', filename: 'report-${name}' },
        ],
      },
      { items: [{ name: 'A' }] },
    )
    await flush()
    expect(host.textContent).toContain('下载模板')
    expect(host.textContent).toContain('导出报表')
  })
})

describe('buildTableExcel', () => {
  function env() {
    return createDefaultEnv({ notify: () => {} })
  }

  it('表头取 label、默认跳过 operation；mapping / date / link / tpl / 合并行都写入 workbook', async () => {
    const data = { title: '报表', items: [] }
    const columns = [
      { name: 'name', label: '名称' },
      { name: 'state', label: '状态', type: 'mapping', map: { 1: '启用', 0: '停用' } },
      { name: 'time', label: '时间', type: 'date', valueFormat: 'YYYY-MM-DD', format: 'YYYY/MM/DD' },
      { name: 'link', label: '链接', type: 'link', href: 'https://example.com/${name}', body: '${name}' },
      { name: 'html', label: '模板', type: 'tpl', tpl: '<b>${name}</b>' },
      { name: 'op', label: '操作', type: 'operation' },
    ]
    const rows = [
      { data: { name: 'A', state: 1, time: '2023-11-15', link: 'A', html: '', op: '' }, rowSpans: { name: 2 } },
      { data: { name: 'B', state: 0, time: '2023-11-15', link: 'B', html: '', op: '' }, rowSpans: { name: 0 } },
    ]
    const result = await buildTableExcel(ExcelJS, {
      data,
      columns,
      rows,
      schema: {
        prefixRow: [{ text: '前缀' }],
        affixRow: [{ tpl: '${title}' }],
      },
      toolbar: { type: 'export-excel', filename: '导出-${title}' },
      env: env(),
    })
    expect(result?.filename).toBe('导出-报表')
    expect(result?.buffer).toBeTruthy()

    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(result!.buffer)
    const sheet = workbook.getWorksheet('sheet')!
    expect(sheet.getRow(1).values).toEqual([undefined, '名称', '状态', '时间', '链接', '模板'])
    expect(sheet.getCell('A2').value).toBe('前缀')
    expect(sheet.getCell('A3').value).toBe('A')
    expect(sheet.getCell('B3').value).toBe('启用')
    expect(sheet.getCell('C3').value).toBe('2023/11/15')
    expect(sheet.getCell('D3').value).toMatchObject({
      text: 'A',
      hyperlink: 'https://example.com/A',
    })
    // 合并单元格：name 两行合并（ExcelJS 读回时从格共享主格的值）
    expect(sheet.getCell('A4').isMerged).toBe(true)
    expect(sheet.getCell('A3').isMerged).toBe(true)
    expect(sheet.getCell('E4').value).toBe('B')
    const last = sheet.lastRow!.number
    expect(sheet.getCell(`A${last}`).value).toBe('报表')
  })

  it('columns 过滤 / exportColumns 自定义 / rowSlice / 无数据提示', async () => {
    const notify = vi.fn()
    const schema = { childrenColumnName: 'children' }
    const columns = [
      { name: 'a', label: 'A' },
      { name: 'b', label: 'B' },
      { name: 'c', label: 'C', type: 'operation' },
    ]
    const rows = [{ data: { a: 1, b: 2 } }, { data: { a: 3, b: 4 } }, { data: { a: 5, b: 6 } }]
    const viaColumns = await buildTableExcel(ExcelJS, {
      data: {},
      columns,
      rows,
      schema,
      toolbar: { type: 'export-excel', columns: ['b'] },
      env: createDefaultEnv({ notify }),
    })
    let wb = new ExcelJS.Workbook()
    await wb.xlsx.load(viaColumns!.buffer)
    expect(wb.getWorksheet('sheet')!.getRow(1).values).toEqual([undefined, 'B'])

    const viaExportColumns = await buildTableExcel(ExcelJS, {
      data: {},
      columns,
      rows,
      schema,
      toolbar: { type: 'export-excel', exportColumns: [{ name: 'a', label: '自定义' }] },
      env: createDefaultEnv({ notify }),
    })
    wb = new ExcelJS.Workbook()
    await wb.xlsx.load(viaExportColumns!.buffer)
    expect(wb.getWorksheet('sheet')!.getRow(1).values).toEqual([undefined, '自定义'])

    const sliced = await buildTableExcel(ExcelJS, {
      data: {},
      columns,
      rows,
      schema,
      toolbar: { type: 'export-excel', rowSlice: '0,2' },
      env: createDefaultEnv({ notify }),
    })
    wb = new ExcelJS.Workbook()
    await wb.xlsx.load(sliced!.buffer)
    expect(wb.getWorksheet('sheet')!.getRow(2).getCell(1).value).toBe(1)
    expect(wb.getWorksheet('sheet')!.getRow(3).getCell(1).value).toBe(5)

    const empty = await buildTableExcel(ExcelJS, {
      data: {},
      columns,
      rows: [],
      schema,
      toolbar: { type: 'export-excel' },
      env: createDefaultEnv({ notify }),
    })
    expect(empty).toBeNull()
    expect(notify).toHaveBeenCalledWith('warning', '暂无数据')
  })

  it('export-excel-template 只写表头，mapping 列带下拉校验', async () => {
    const columns = [
      { name: 'name', label: '名称' },
      { name: 'state', label: '状态', type: 'mapping', map: { a: '甲', b: '乙' } },
    ]
    const result = await buildTableExcel(ExcelJS, {
      data: {},
      columns,
      rows: [{ data: { name: 'A', state: 'a' } }],
      schema: {},
      toolbar: { type: 'export-excel-template' },
      env: env(),
      withoutData: true,
    })
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(result!.buffer)
    const sheet = workbook.getWorksheet('sheet')!
    expect(sheet.getRow(1).values).toEqual([undefined, '名称', '状态'])
    expect(sheet.getRow(2).values).toEqual([])
    expect(sheet.getCell('B2').dataValidation).toMatchObject({
      type: 'list',
      allowBlank: true,
      formulae: ['"a,b"'],
    })
  })
})
