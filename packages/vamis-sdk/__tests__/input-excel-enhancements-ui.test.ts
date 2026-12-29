// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExcelJS from 'exceljs'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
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

function mount(schema: Record<string, unknown>, env: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, undefined, { notify: () => {}, ...env } as never)
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

function selectFiles(host: HTMLElement, files: File[]) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('file input missing')
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

async function xlsxFile(
  name: string,
  build: (workbook: any) => void,
): Promise<{ file: File; pngBase64?: string }> {
  const workbook = new ExcelJS.Workbook()
  build(workbook)
  const out = await workbook.xlsx.writeBuffer()
  const bytes = new Uint8Array(out as ArrayBuffer)
  const file = new File([bytes], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes.buffer })
  }
  return { file }
}

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l8Q2AAAAAElFTkSuQmCC'

function buildImageWorkbook(workbook: any) {
  const sheet = workbook.addWorksheet('Sheet1')
  sheet.addRow(['名称', '说明'])
  sheet.addRow(['图1', '示例'])
  const imageId = workbook.addImage({ base64: PNG_BASE64, extension: 'png' })
  sheet.addImage(imageId, { tl: { col: 1, row: 1 }, ext: { width: 40, height: 40 } })
}

describe('InputExcel parseImage / multiple / autoFill enhancements', () => {
  it('keeps single-file parseImage as {data, images}, supports imageDataURI false and allSheets per-sheet images', async () => {
    const { file } = await xlsxFile('image.xlsx', buildImageWorkbook)
    const { host, scoped } = mount({
      type: 'form',
      id: 'excel-img-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel', parseImage: true }],
    })
    await flush()
    selectFiles(host, [file])
    await waitFor(() => 'excel' in formData(scoped, 'excel-img-form'))
    await flush(4)
    const value = formData(scoped, 'excel-img-form').excel
    expect(value.data).toEqual([{ 名称: '图1', 说明: '示例' }])
    expect(value.images).toEqual([`data:image/png;base64,${PNG_BASE64}`])
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain('已解析 image.xlsx')
    scoped.unmount()
    host.remove()

    const raw = mount({
      type: 'form',
      id: 'excel-img-raw-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel', parseImage: true, imageDataURI: false }],
    })
    await flush()
    selectFiles(raw.host, [file])
    await waitFor(() => 'excel' in formData(raw.scoped, 'excel-img-raw-form'))
    await flush(4)
    const rawValue = formData(raw.scoped, 'excel-img-raw-form').excel
    expect(rawValue.data).toEqual([{ 名称: '图1', 说明: '示例' }])
    expect(rawValue.images).toEqual([PNG_BASE64])
    raw.scoped.unmount()
    raw.host.remove()

    const sheets = mount({
      type: 'form',
      id: 'excel-img-sheets-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel', parseImage: true, allSheets: true }],
    })
    await flush()
    selectFiles(sheets.host, [file])
    await waitFor(() => 'excel' in formData(sheets.scoped, 'excel-img-sheets-form'))
    await flush(4)
    const sheetsValue = formData(sheets.scoped, 'excel-img-sheets-form').excel
    expect(Array.isArray(sheetsValue)).toBe(true)
    expect(sheetsValue[0].sheetName).toBe('Sheet1')
    expect(sheetsValue[0].data).toEqual([{ 名称: '图1', 说明: '示例' }])
    expect(sheetsValue[0].images).toEqual([`data:image/png;base64,${PNG_BASE64}`])
  })

  it('parses multiple files up to maxLength, writes {fileName, data} list and removes entries with change', async () => {
    const basic = await xlsxFile('basic.xlsx', (wb) => {
      const s = wb.addWorksheet('Sheet1')
      s.addRow(['名称', '数量'])
      s.addRow(['苹果', 2])
      const s2 = wb.addWorksheet('Sheet2')
      s2.addRow(['键', '值'])
      s2.addRow(['alpha', 'one'])
    })
    const second = await xlsxFile('second.xlsx', (wb) => {
      const s = wb.addWorksheet('SheetA')
      s.addRow(['列', '值'])
      s.addRow(['k1', 'v1'])
    })
    const third = await xlsxFile('third.xlsx', (wb) => {
      const s = wb.addWorksheet('SheetB')
      s.addRow(['列', '值'])
      s.addRow(['k2', 'v2'])
    })
    const { host, scoped } = mount({
      type: 'form',
      id: 'excel-multi-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel', multiple: true, maxLength: 2, allSheets: true }],
    })
    await flush()
    selectFiles(host, [basic.file, second.file, third.file])
    await waitFor(() => {
      const value = formData(scoped, 'excel-multi-form').excel
      return Array.isArray(value) && value.length === 2
    })
    await flush(4)
    const value = formData(scoped, 'excel-multi-form').excel
    expect(value.map((item: any) => item.fileName)).toEqual(['basic.xlsx', 'second.xlsx'])
    expect(value[0].data).toEqual([
      {
        sheetName: 'Sheet1',
        data: [{ 名称: '苹果', 数量: 2 }],
      },
      {
        sheetName: 'Sheet2',
        data: [{ 键: 'alpha', 值: 'one' }],
      },
    ])
    expect(host.querySelectorAll('.vamis-excel-control__item-info')).toHaveLength(2)
    ;(host.querySelector('.vamis-excel-control__clear') as HTMLButtonElement).click()
    await waitFor(() => {
      const next = formData(scoped, 'excel-multi-form').excel
      return Array.isArray(next) && next.length === 1
    })
    await flush(4)
    expect(formData(scoped, 'excel-multi-form').excel.map((item: any) => item.fileName)).toEqual(['second.xlsx'])
    expect(host.querySelectorAll('.vamis-excel-control__item-info')).toHaveLength(1)
  })

  it('autoFills form fields from filename, converts rich cells to plain text, and respects includeEmpty', async () => {
    const rich = await xlsxFile('rich.xlsx', (wb) => {
      const s = wb.addWorksheet('Sheet1')
      s.addRow(['富文本', '公式', '链接', '错误', '数字'])
      s.addRow([
        { richText: [{ font: { italic: true }, text: '斜体' }, { text: '文本' }] },
        { formula: '1+6', result: 7 },
        { text: 'www.mylink.com', hyperlink: 'https://www.mylink.com', tooltip: 'www.mylink.com' },
        { error: '#N/A' },
        42,
      ])
    })
    const { host, scoped } = mount({
      type: 'form',
      id: 'excel-autofill-form',
      actions: [],
      body: [
        {
          type: 'input-excel',
          name: 'excel',
          autoFill: { operator: 'vamis', fileName: '${filename}' },
        },
      ],
    })
    await flush()
    selectFiles(host, [rich.file])
    await waitFor(() => 'excel' in formData(scoped, 'excel-autofill-form'))
    await flush(4)
    const data = formData(scoped, 'excel-autofill-form')
    expect(data.excel).toEqual([
      { 富文本: '斜体文本', 公式: 7, 链接: 'https://www.mylink.com', 错误: '', 数字: 42 },
    ])
    expect(data.operator).toBe('vamis')
    expect(data.fileName).toBe('rich.xlsx')
    scoped.unmount()
    host.remove()

    const empty = await xlsxFile('empty.xlsx', (wb) => {
      const s = wb.addWorksheet('Sheet1')
      s.addRow(['A', 'B', 'C'])
      s.addRow([1, null, 3])
      s.addRow([2])
    })
    const incl = mount({
      type: 'form',
      id: 'excel-empty-incl-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel' }],
    })
    await flush()
    selectFiles(incl.host, [empty.file])
    await waitFor(() => 'excel' in formData(incl.scoped, 'excel-empty-incl-form'))
    await flush(4)
    expect(formData(incl.scoped, 'excel-empty-incl-form').excel).toEqual([
      { A: 1, B: '', C: 3 },
      { A: 2, B: '', C: '' },
    ])
    incl.scoped.unmount()
    incl.host.remove()

    const excl = mount({
      type: 'form',
      id: 'excel-empty-excl-form',
      actions: [],
      body: [{ type: 'input-excel', name: 'excel', includeEmpty: false }],
    })
    await flush()
    selectFiles(excl.host, [empty.file])
    await waitFor(() => 'excel' in formData(excl.scoped, 'excel-empty-excl-form'))
    await flush(4)
    expect(formData(excl.scoped, 'excel-empty-excl-form').excel).toEqual([
      { A: 1, C: 3 },
      { A: 2 },
    ])
  })

  it('runs autoFill.api through the shared form pipeline after parsing', async () => {
    const basic = await xlsxFile('basic.xlsx', (wb) => {
      const s = wb.addWorksheet('Sheet1')
      s.addRow(['名称'])
      s.addRow(['苹果'])
    })
    const fetcher = vi.fn(async () => ({ status: 0, data: { operator: 'api-vamis' } }))
    const { host, scoped } = mount({
      type: 'form',
      id: 'excel-autofill-api-form',
      actions: [],
      body: [
        {
          type: 'input-excel',
          name: 'excel',
          autoFill: { api: '/api/excel-autofill', fillMapping: { operator: '${operator}' } },
        },
      ],
    }, { fetcher })
    await flush()
    selectFiles(host, [basic.file])
    await waitFor(() => 'excel' in formData(scoped, 'excel-autofill-api-form'))
    await waitFor(() => formData(scoped, 'excel-autofill-api-form').operator === 'api-vamis')
    expect(fetcher).toHaveBeenCalled()
  })
})
