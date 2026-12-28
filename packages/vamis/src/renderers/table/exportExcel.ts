/**
 * Table / CRUD 工具栏 `export-excel` / `export-excel-template`。
 * 移植 Amis 6.13.0 `packages/amis/src/renderers/Table/exportExcel.ts`：
 * 表头用列 label、默认不导出 operation 列，支持 columns / exportColumns / rowSlice / api /
 * filename / prefixRow / affixRow / mapping / date / link / image / tpl / 合并单元格。
 */
import {
  dayjs,
  filterTpl,
  getByPath,
  isEffectiveApi,
  parseDate,
  requestApi,
  resolveClassName,
  resolveValue,
  tableExportSlice,
  tableSummaryRows,
  type PlainObject,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../component-runtime-locale'

export interface TableExcelRow {
  data: PlainObject
  rowSpans?: Record<string, number>
}

export interface TableExcelOptions {
  /** 当前数据域：表达式、filename、api 的上下文。 */
  data: PlainObject
  /** 可导出的列（已按列显示开关 / visible 过滤），按显示顺序。 */
  columns: SchemaObject[]
  /** 按导出顺序展开好的行；子行由调用方展开后带上。 */
  rows: TableExcelRow[]
  schema: SchemaObject
  toolbar: SchemaObject
  env: RendererEnv
  /** CRUD 的 page / perPage 等查询上下文（Amis `props.query`）。 */
  query?: PlainObject
  /** `export-excel-template`：只导出表头与 mapping 下拉校验。 */
  withoutData?: boolean
  /** 测试 / 宿主自定义下载；不传则走浏览器 anchor 下载。 */
  download?: (blob: Blob, filename: string) => void
}

export interface TableExcelBuildResult {
  filename: string
  buffer: any
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, any>) : {}
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isPureVariable(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (/^\$\{[^{}]+\}$/.test(value.trim()) || /^\$[A-Za-z_][\w.]*$/.test(value.trim()))
  )
}

/** Amis `removeHTMLTag`：不去空白、只剥标签。 */
function removeHtmlTag(value: unknown): any {
  if (typeof value !== 'string') return value
  return value.replace(/<\/?[^>]+(>|$)/g, '')
}

/** Amis `decodeEntity`：textarea 解 HTML 实体。 */
function decodeEntity(text: string): string {
  if (typeof document === 'undefined') return text
  const area = document.createElement('textarea')
  area.innerHTML = text
  return area.value
}

function cellText(value: unknown): any {
  if (typeof value !== 'string') return value
  return removeHtmlTag(decodeEntity(value))
}

const argbCache = new Map<string, string>()
function rgba2argb(rgba: string): string {
  const cached = argbCache.get(rgba)
  if (cached) return cached
  const match = rgba.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/)
  if (!match) return ''
  const color = [match[1], match[2], match[3], match[4]]
    .map((part, i) => {
      if (part == null) return ''
      const n = i === 3 ? Math.round(parseFloat(part) * 255) : parseFloat(part)
      return n.toString(16).padStart(2, '0').replace('NaN', '')
    })
    .join('')
  const argb = color.length === 6 ? `FF${color}` : color
  argbCache.set(rgba, argb)
  return argb
}

function getAbsoluteUrl(url: unknown): string {
  if (typeof document === 'undefined') return String(url ?? '')
  const link = document.createElement('a')
  link.href = String(url ?? '')
  return link.href
}

interface CellStyle {
  font?: Record<string, unknown>
  fill?: Record<string, unknown>
}

const classStyleCache = new Map<string, CellStyle>()
/** Amis `getCellStyleByClassName`：按页面同名类的计算样式取字体色 / 粗体 / 背景色。 */
function getCellStyleByClassName(className: string): CellStyle {
  if (!className || typeof document === 'undefined') return {}
  const cached = classStyleCache.get(className)
  if (cached) return cached
  const element = document.getElementsByClassName(className).item(0)
  if (!element) return {}
  const style = getComputedStyle(element)
  const font: Record<string, unknown> = {}
  let fill: Record<string, unknown> | undefined
  if (style.color && style.color.indexOf('rgb') !== -1) {
    const color = rgba2argb(style.color)
    if (color && !color.startsWith('00')) font.color = { argb: color }
  }
  if (style.fontWeight && parseInt(style.fontWeight, 10) >= 700) font.bold = true
  if (style.backgroundColor && style.backgroundColor.indexOf('rgb') !== -1) {
    const color = rgba2argb(style.backgroundColor)
    if (color && !color.startsWith('00')) {
      fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } }
    }
  }
  const result: CellStyle = {}
  if (Object.keys(font).length) result.font = font
  if (fill) result.fill = fill
  classStyleCache.set(className, result)
  return result
}

/** Amis `applyCellStyle`：className + classNameExpr 的样式映射到 Excel 单元格。 */
function applyCellStyle(sheetRow: any, columnIndex: number, schema: Record<string, any>, data: PlainObject) {
  const classNames: string[] = []
  if (typeof schema.className === 'string') classNames.push(...schema.className.split(/\s+/))
  if (schema.classNameExpr) {
    const expr = resolveClassName(schema.classNameExpr, data)
    if (expr) classNames.push(...String(expr).split(/\s+/))
  }
  let font: Record<string, unknown> = {}
  let fill: Record<string, unknown> = {}
  for (const name of classNames) {
    if (!name) continue
    const style = getCellStyleByClassName(name)
    if (style.font) font = { ...font, ...style.font }
    if (style.fill) fill = { ...fill, ...style.fill }
  }
  if (Object.keys(font).length) sheetRow.getCell(columnIndex).font = font
  if (Object.keys(fill).length) sheetRow.getCell(columnIndex).fill = fill
}

/** Amis `renderSummary`：总结行只支持 text / tpl / colSpan。 */
function renderSummary(
  worksheet: any,
  data: PlainObject,
  summarySchema: unknown,
  rowIndex: number,
): number {
  for (const affix of tableSummaryRows(summarySchema)) {
    rowIndex += 1
    const sheetRow = worksheet.getRow(rowIndex)
    let columnIndex = 0
    for (const raw of affix) {
      const cell = asRecord(raw)
      columnIndex += 1
      if (cell.text != null) sheetRow.getCell(columnIndex).value = cell.text
      if (cell.tpl != null) {
        sheetRow.getCell(columnIndex).value = removeHtmlTag(decodeEntity(filterTpl(cell.tpl, data))) as string
      }
      if (cell.colSpan) {
        worksheet.mergeCells(rowIndex, columnIndex, rowIndex, columnIndex + Number(cell.colSpan) - 1)
        columnIndex += Number(cell.colSpan) - 1
      }
    }
  }
  return rowIndex
}

/** Amis `getMap`：mapping 的 map 或 source（变量 / API）。 */
async function getMap(
  remoteMappingCache: Record<string, any>,
  env: RendererEnv,
  column: Record<string, any>,
  data: PlainObject,
  rowData: PlainObject,
): Promise<any> {
  let map = column.map
  const source = column.source
  if (source) {
    if (isPureVariable(source)) {
      map = resolveValue(source, rowData)
    } else if (isEffectiveApi(source, data)) {
      const key = JSON.stringify(source)
      if (key in remoteMappingCache) {
        map = remoteMappingCache[key]
      } else {
        const result = await requestApi(source, { env, data: rowData, reason: 'action' })
        if (result.data) {
          remoteMappingCache[key] = result.data
          map = result.data
        }
      }
    }
  }
  return map
}

function normalizeMap(map: any, valueField = 'value'): Record<string, any> | null {
  if (!map) return null
  if (Array.isArray(map)) {
    return map.reduce((out: Record<string, any>, item: any) => {
      if (item == null) return out
      if (isPlainObject(item)) {
        let keys = Object.keys(item)
        if (keys.length === 1 || (keys.length === 2 && keys.includes('$$id'))) {
          keys = keys.filter((key) => key !== '$$id')
          out[keys[0]] = item[keys[0]]
        } else if (keys.length > 1) {
          out[item[valueField]] = item
        }
      }
      return out
    }, {})
  }
  return isPlainObject(map) ? map : null
}

async function toDataUrl(url: string): Promise<string> {
  const response = await fetch(url, { mode: 'cors' })
  if (!response.ok) throw new Error(`image fetch failed: ${response.status}`)
  const blob = await response.blob()
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error || new Error('image read failed'))
    reader.readAsDataURL(blob)
  })
}

function getImageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height })
    image.onerror = () => reject(new Error('image decode failed'))
    image.src = src
  })
}

function numberToLetters(num: number): string {
  let letters = ''
  while (num >= 0) {
    letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[num % 26] + letters
    num = Math.floor(num / 26) - 1
  }
  return letters
}

function exportColumnNamesOf(columns: unknown, data: PlainObject): string[] | null {
  let names = columns
  if (isPureVariable(names)) names = resolveValue(names, data)
  return Array.isArray(names) ? names.map(String) : null
}

function flattenApiRows(rows: PlainObject[], childrenField: string): PlainObject[] {
  const out: PlainObject[] = []
  const walk = (list: PlainObject[]) => {
    for (const row of list) {
      if (!row || typeof row !== 'object') continue
      out.push(row)
      const kids = row[childrenField]
      if (Array.isArray(kids)) walk(kids as PlainObject[])
    }
  }
  walk(rows)
  return out
}

function rowsFromApiResult(result: any): PlainObject[] {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.rows)) return result.rows
  if (Array.isArray(result?.items)) return result.items
  if (result && typeof result === 'object') {
    for (const key of Object.keys(result)) {
      if (Array.isArray(result[key])) return result[key]
    }
  }
  return []
}

/** 构建 workbook（不下载）。测试可以直接拿 buffer 解析校验内容。 */
export async function buildTableExcel(
  ExcelJS: any,
  options: TableExcelOptions,
): Promise<TableExcelBuildResult | null> {
  const { data, env, schema, toolbar } = options
  const childrenField = String(schema.childrenColumnName || 'children')
  let rows: TableExcelRow[] = options.rows
  let filename = 'data'

  if (toolbar.api) {
    const pageField = String(toolbar.pageField || 'page')
    const perPageField = String(toolbar.perPageField || 'perPage')
    const query = options.query || {}
    const page = query[pageField] ?? data[pageField] ?? data.page ?? 1
    const perPage = query[perPageField] ?? data[perPageField] ?? data.perPage ?? 10
    const apiData: PlainObject = {
      ...data,
      ...query,
      [pageField]: page,
      [perPageField]: perPage,
    }
    const result = await requestApi(toolbar.api, { env, data: apiData, reason: 'action' }, { autoAppend: true })
    if ((asRecord(toolbar.api) as any).responseType === 'blob') {
      if (result.ok && typeof Blob !== 'undefined' && result.data instanceof Blob) {
        saveExcelBlob(result.data, filename, options.download, false)
      }
      return null
    }
    if (!result.data) {
      env.notify('warning', translateComponentRuntime(env, 'placeholder.noData', { fallback: '暂无数据' }))
      return null
    }
    rows = flattenApiRows(rowsFromApiResult(result.data), childrenField).map((row) => ({ data: row }))
  }

  if (typeof toolbar.filename === 'string' && toolbar.filename) {
    filename = filterTpl(toolbar.filename, data)
  }

  if (rows.length === 0) {
    env.notify('warning', translateComponentRuntime(env, 'placeholder.noData', { fallback: '暂无数据' }))
    return null
  }

  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet('sheet', {
    properties: { defaultColWidth: 15 },
  })
  worksheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }]

  const exportColumnNames = exportColumnNamesOf(toolbar.columns, data)
  const hasCustomExportColumns = Array.isArray(toolbar.exportColumns)
  let columnSource: SchemaObject[] = hasCustomExportColumns
    ? (toolbar.exportColumns as SchemaObject[])
    : options.columns
  let columns = columnSource
    .filter((column) => !!column && typeof column === 'object')
    .map((column) => {
      const pristine = (column as any).pristine || column
      return { ...column, pristine } as SchemaObject
    })
    .filter((column) => !/^__/.test(String((column.pristine as any)?.type || '')))

  if (exportColumnNames) {
    columns = columns.filter((column) => {
      const name = column.name == null ? '' : String(column.name)
      if (name && exportColumnNames.includes(name)) {
        return hasCustomExportColumns ? true : String(column.type || '') !== 'operation'
      }
      return false
    })
  } else {
    columns = columns.filter((column) => String(column.type || '') !== 'operation')
  }

  const firstRowLabels = columns.map((column) => filterTpl((column.pristine as any)?.label, data))
  const firstRow = worksheet.getRow(1)
  firstRow.values = firstRowLabels
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: firstRowLabels.length },
  }

  if (options.withoutData) {
    const mapCache: Record<string, any> = {}
    let index = 0
    for (const column of columns) {
      index += 1
      const pristine = column.pristine as Record<string, any>
      if (String(pristine?.type || '') !== 'mapping') continue
      const map = normalizeMap(await getMap(mapCache, env, pristine, data, {}), String(pristine.valueField || 'value'))
      if (!map) continue
      const keys = Object.keys(map)
      for (let rowIndex = 1; rowIndex < 100; rowIndex++) {
        // Amis 6.13.0 这里从 1 起算 numberToLetters(index)，实际写到下一列（off-by-one）。
        // Vamis 写到 mapping 列自己（index - 1），差异写入 table.md「与 Amis 文档的差异」。
        worksheet.getCell(`${numberToLetters(index - 1)}${rowIndex}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${keys.join(',')}"`],
        }
      }
    }
    return { filename, buffer: await workbook.xlsx.writeBuffer() }
  }

  const remoteMappingCache: Record<string, any> = {}
  let rowIndex = 1
  if (toolbar.rowSlice) rows = tableExportSlice(rows, toolbar.rowSlice)
  rowIndex = renderSummary(worksheet, data, (schema as any).prefixRow, rowIndex)

  for (const excelRow of rows) {
    const rowData: PlainObject = { ...data, ...(excelRow.data || {}) }
    rowIndex += 1
    const sheetRow = worksheet.getRow(rowIndex)
    let columnIndex = 0
    const rowSpans = excelRow.rowSpans || {}

    for (const column of columns) {
      columnIndex += 1
      const pristine = (column.pristine || column) as Record<string, any>
      const name = column.name == null ? '' : String(column.name)
      const value = name ? getByPath(rowData, name) : undefined
      if (value === undefined && !pristine.tpl) continue

      if (name in rowSpans) {
        if (rowSpans[name] === 0) continue
        if (rowSpans[name] > 1) {
          worksheet.mergeCells(rowIndex, columnIndex, rowIndex + rowSpans[name] - 1, columnIndex)
        }
      }

      applyCellStyle(sheetRow, columnIndex, pristine, rowData)
      const type = String(pristine.type || 'plain')

      if ((type === 'image' || type === 'static-image') && value) {
        try {
          const imageData = await toDataUrl(String(value))
          const dimensions = await getImageDimensions(imageData)
          let imageWidth = dimensions.width
          let imageHeight = dimensions.height
          const imageMaxSize = 100
          if (imageWidth > imageHeight) {
            if (imageWidth > imageMaxSize) {
              imageHeight = (imageMaxSize * imageHeight) / imageWidth
              imageWidth = imageMaxSize
            }
          } else if (imageHeight > imageMaxSize) {
            imageWidth = (imageMaxSize * imageWidth) / imageHeight
            imageHeight = imageMaxSize
          }
          const imageMatch = imageData.match(/data:image\/(.*);/)
          let imageExt = 'png'
          if (imageMatch) imageExt = imageMatch[1]
          if (imageExt !== 'png' && imageExt !== 'jpeg' && imageExt !== 'gif') {
            sheetRow.getCell(columnIndex).value = value
            continue
          }
          const imageId = workbook.addImage({ base64: imageData, extension: imageExt })
          worksheet.addImage(imageId, {
            tl: { col: columnIndex - 1, row: rowIndex - 1 },
            ext: { width: imageWidth, height: imageHeight },
          })
        } catch (error) {
          console.warn(error)
        }
      } else if (type === 'link' || type === 'static-link') {
        const href = pristine.href
        const linkUrl =
          typeof href === 'string' && href ? filterTpl(href, rowData) : value == null ? '' : String(value)
        const body = pristine.body
        const text =
          typeof body === 'string' && body ? filterTpl(body, rowData) : undefined
        if (linkUrl) {
          const absoluteUrl = getAbsoluteUrl(linkUrl)
          sheetRow.getCell(columnIndex).value = {
            text: text || absoluteUrl,
            hyperlink: absoluteUrl,
          }
        } else {
          sheetRow.getCell(columnIndex).value = text ?? value
        }
      } else if (type === 'mapping' || type === 'static-mapping') {
        const map = normalizeMap(
          await getMap(remoteMappingCache, env, pristine, data, rowData),
          String(pristine.valueField || 'value'),
        )
        const labelField = pristine.labelField
        if (value != null && map && (map[String(value)] ?? map['*'])) {
          const viewValue =
            map[String(value)] ??
            (value === true && map['1']
              ? map['1']
              : value === false && map['0']
                ? map['0']
                : map['*'])
          let label = viewValue
          if (isPlainObject(viewValue)) {
            if (labelField === undefined || labelField === '') {
              if (!Object.prototype.hasOwnProperty.call(viewValue, 'type')) label = viewValue.label
            } else {
              label = viewValue[labelField || 'label']
            }
          }
          let text: any = removeHtmlTag(label)
          if (isPureVariable(text)) text = resolveValue(text, rowData)
          else text = typeof text === 'string' ? filterTpl(text, rowData) : text
          sheetRow.getCell(columnIndex).value = text
        } else {
          sheetRow.getCell(columnIndex).value = removeHtmlTag(value)
        }
      } else if (type === 'date' || type === 'static-date') {
        let viewValue = ''
        const { fromNow, format = 'YYYY-MM-DD', valueFormat = 'X' } = pristine
        if (value) {
          const iso = typeof value === 'string' ? dayjs(value) : null
          const normal = parseDate(value, valueFormat)
          const parsed = iso && iso.isValid() ? iso : normal.isValid() ? normal : null
          viewValue = parsed ? parsed.format(format) : ''
        }
        if (fromNow && value) viewValue = parseDate(value).fromNow()
        if (viewValue) sheetRow.getCell(columnIndex).value = viewValue
      } else if (pristine.tpl) {
        sheetRow.getCell(columnIndex).value = cellText(filterTpl(pristine.tpl, rowData))
      } else {
        sheetRow.getCell(columnIndex).value = value
      }

      const cellValue = sheetRow.getCell(columnIndex).value
      if (Number.isInteger(cellValue)) sheetRow.getCell(columnIndex).numFmt = '0'
    }
  }

  renderSummary(worksheet, data, (schema as any).affixRow, rowIndex)
  return { filename, buffer: await workbook.xlsx.writeBuffer() }
}

/** 触发浏览器下载；`buffer` 也可以是 Blob（`api.responseType: 'blob'`）。 */
export function saveExcelBlob(
  buffer: any,
  filename: string,
  download?: (blob: Blob, filename: string) => void,
  appendExtension = true,
): void {
  const blob =
    typeof Blob !== 'undefined' && buffer instanceof Blob
      ? buffer
      : new Blob([buffer], { type: XLSX_MIME })
  const finalName = appendExtension && !filename.endsWith('.xlsx') ? `${filename}.xlsx` : filename
  if (download) {
    download(blob, finalName)
    return
  }
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = finalName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

async function loadExcelJS(): Promise<any> {
  const module: any = await import('exceljs')
  return module?.default || module
}

/** 工具栏动作入口：动态加载 ExcelJS → 构建 → 下载。 */
export async function exportTableExcel(options: TableExcelOptions): Promise<boolean> {
  const ExcelJS = await loadExcelJS()
  const built = await buildTableExcel(ExcelJS, options)
  if (!built) return false
  saveExcelBlob(built.buffer, built.filename, options.download)
  return true
}
