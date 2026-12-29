import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { ProDisplayText } from '../locale'
import { compileProDict, type CompiledProDict, type ProDictOption, type ProDictSpec } from './dict'
import { assertSafeAccessExprText, assertSafeData, clonePlainData, isPlainRecord } from './overrides'

type Rec = Record<string, unknown>

export interface ProAccessRule {
  codes?: string[]
  roles?: string[]
  mode?: 'all' | 'any'
}

export type ProFieldView = 'list' | 'search' | 'create' | 'edit' | 'detail'

/**
 * 字段元数据：
 * - `type` 是表单编辑控件 type（默认 `input-text`），绝不直接当列表列展示 type。
 * - `filterable` 显式声明是否进筛选表单（默认按 `views` 含 `search` 判定；`sensitive: true` 强制不进筛选与 URL 同步键）。
 * - `formProps` 纯 JSON 业务参数铺底后透传到表单项 Schema 顶层，标准字段属性后写覆盖同名键；
 *   `columnProps` 同理铺到列顶层（`columnProps.type` 为显式列展示 type，仅次于 `display.list`）。
 */
export interface ProResourceField {
  name: string
  label?: ProDisplayText
  type?: string
  options?: ProDictOption[]
  dict?: string | ProDictSpec
  filterable?: boolean
  sensitive?: boolean
  required?: boolean
  validations?: Record<string, unknown>
  validationErrors?: Record<string, string>
  requiredOn?: string
  disabledOn?: string
  visibleOn?: string
  hiddenOn?: string
  static?: boolean
  placeholder?: string
  editable?: boolean
  formProps?: Record<string, unknown>
  columnProps?: Record<string, unknown>
  display?: { list?: SchemaObject; detail?: SchemaObject }
  views?: ProFieldView[]
  colSpan?: number
  access?: ProAccessRule | string
  accessOnDeny?: 'hide' | 'disable'
}

export type ProFieldCompileMode =
  | 'filter' | 'search'
  | 'form' | 'create' | 'edit'
  | 'list' | 'column'
  | 'detail' | 'read' | 'view'

export interface ProCompileFieldsOptions {
  dicts?: Record<string, ProDictSpec>
  primaryField?: string
  path?: string
}

const VIEWS = new Set<ProFieldView>(['list', 'search', 'create', 'edit', 'detail'])
const CODE_RE = /^[A-Za-z0-9_.:-]+$/
const STRING_PROPS = ['requiredOn', 'disabledOn', 'visibleOn', 'hiddenOn', 'placeholder'] as const

function fail(path: string): never {
  throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
}

export function compileProAccessRuleExpr(rule: ProAccessRule | string, path: string): string {
  if (typeof rule === 'string') {
    assertSafeAccessExprText(rule, path)
    return rule.trim()
  }
  if (!isPlainRecord(rule)) throw new ProCompileError('INVALID_ACCESS_RULE', path)
  for (const list of [rule.codes, rule.roles]) {
    if (list === undefined) continue
    if (!Array.isArray(list) || list.some((v) => typeof v !== 'string' || !CODE_RE.test(v))) {
      throw new ProCompileError('INVALID_ACCESS_RULE', path)
    }
  }
  const mode = rule.mode ?? 'any'
  if (mode !== 'all' && mode !== 'any') throw new ProCompileError('INVALID_ACCESS_RULE', path)
  const groups: string[] = []
  if (Array.isArray(rule.codes) && rule.codes.length) {
    groups.push(rule.codes.map((c) => `ARRAYINCLUDES(accessSubject.codes, '${c}')`).join(' || '))
  }
  if (Array.isArray(rule.roles) && rule.roles.length) {
    groups.push(rule.roles.map((r) => `ARRAYINCLUDES(accessSubject.roles, '${r}')`).join(' || '))
  }
  if (!groups.length) throw new ProCompileError('INVALID_ACCESS_RULE', path)
  const joiner = mode === 'all' ? ' && ' : ' || '
  return groups.length === 1 ? groups[0] : `(${groups.map((g) => `(${g})`).join(joiner)})`
}

function mergeExpr(left: string | undefined, right: string): string {
  if (!left || !left.trim()) return right
  return `(${left}) && (${right})`
}

function validateField(field: unknown, index: number, basePath: string): ProResourceField {
  const fp = `${basePath}[${index}]`
  if (!isPlainRecord(field)) fail(fp)
  const f = field as unknown as ProResourceField
  if (typeof f.name !== 'string' || f.name.trim() === '') fail(`${fp}.name`)
  if (f.type !== undefined && (typeof f.type !== 'string' || f.type.trim() === '')) fail(`${fp}.type`)
  if (f.label !== undefined && typeof f.label !== 'string') fail(`${fp}.label`)
  if (f.dict !== undefined && f.options !== undefined) fail(`${fp}.dict`)
  if (f.views !== undefined) {
    if (!Array.isArray(f.views) || f.views.some((v) => !VIEWS.has(v))) fail(`${fp}.views`)
  }
  for (const key of ['filterable', 'sensitive', 'required', 'static', 'editable'] as const) {
    if (f[key] !== undefined && typeof f[key] !== 'boolean') fail(`${fp}.${key}`)
  }
  for (const key of STRING_PROPS) {
    if (f[key] !== undefined && typeof f[key] !== 'string') fail(`${fp}.${key}`)
  }
  if (f.validations !== undefined && !isPlainRecord(f.validations)) fail(`${fp}.validations`)
  if (f.validationErrors !== undefined && !isPlainRecord(f.validationErrors)) fail(`${fp}.validationErrors`)
  if (f.colSpan !== undefined && (typeof f.colSpan !== 'number' || !Number.isInteger(f.colSpan) || f.colSpan < 1)) {
    fail(`${fp}.colSpan`)
  }
  if (f.formProps !== undefined && !isPlainRecord(f.formProps)) fail(`${fp}.formProps`)
  if (f.columnProps !== undefined && !isPlainRecord(f.columnProps)) fail(`${fp}.columnProps`)
  if (f.display !== undefined) {
    if (!isPlainRecord(f.display)) fail(`${fp}.display`)
    if (f.display.list !== undefined && !isPlainRecord(f.display.list)) fail(`${fp}.display.list`)
    if (f.display.detail !== undefined && !isPlainRecord(f.display.detail)) fail(`${fp}.display.detail`)
  }
  return f
}

function resolveFieldDict(field: ProResourceField, fp: string, dicts?: Record<string, ProDictSpec>): CompiledProDict | undefined {
  if (field.dict !== undefined) {
    if (typeof field.dict === 'string') {
      if (!dicts || !Object.prototype.hasOwnProperty.call(dicts, field.dict) || !dicts[field.dict]) {
        fail(`${fp}.dict`)
      }
      return compileProDict(dicts[field.dict]!, `${fp}.dict`)
    }
    return compileProDict(field.dict, `${fp}.dict`)
  }
  if (field.options !== undefined) {
    try {
      return compileProDict({ options: field.options }, `${fp}.options`)
    } catch (err) {
      if (err instanceof ProCompileError && err.code === 'INVALID_DICT') fail(`${fp}.options`)
      throw err
    }
  }
  return undefined
}

function applyFieldAccess(item: Rec, field: ProResourceField, fp: string): void {
  if (field.access !== undefined) {
    const expr = compileProAccessRuleExpr(field.access, `${fp}.access`)
    if (field.accessOnDeny === 'disable') {
      item.disabledOn = mergeExpr(typeof item.disabledOn === 'string' ? item.disabledOn : undefined, `!(${expr})`)
    } else {
      item.visibleOn = mergeExpr(typeof item.visibleOn === 'string' ? item.visibleOn : undefined, expr)
    }
  }
}

function buildFormItem(field: ProResourceField, mode: ProFieldCompileMode, fp: string, dicts?: Record<string, ProDictSpec>, primaryField = 'id'): SchemaObject {
  if (field.formProps !== undefined) {
    assertSafeData(field.formProps, `${fp}.formProps`, 'INVALID_RESOURCE_SPEC', true)
  }
  const item: Rec = field.formProps ? clonePlainData(field.formProps) : {}
  item.type = field.type ?? 'input-text'
  item.name = field.name
  item.label = field.label ?? field.name
  if (field.required !== undefined && mode !== 'filter') item.required = field.required
  if (field.validations !== undefined) {
    assertSafeData(field.validations, `${fp}.validations`, 'INVALID_RESOURCE_SPEC')
    item.validations = clonePlainData(field.validations)
  }
  if (field.validationErrors !== undefined) {
    assertSafeData(field.validationErrors, `${fp}.validationErrors`, 'INVALID_RESOURCE_SPEC')
    item.validationErrors = clonePlainData(field.validationErrors)
  }
  for (const key of STRING_PROPS) {
    if (field[key] !== undefined) item[key] = field[key]
  }
  if (field.static !== undefined) item.static = field.static

  const dict = resolveFieldDict(field, fp, dicts)
  if (dict?.kind === 'static' && dict.options) {
    item.options = clonePlainData(dict.options)
  } else if (dict?.kind === 'remote' && dict.source) {
    item.source = clonePlainData(dict.source)
    if (dict.labelField !== undefined) item.labelField = dict.labelField
    if (dict.valueField !== undefined) item.valueField = dict.valueField
  }

  if (field.editable === false && (mode === 'form' || mode === 'edit' || mode === 'create')) item.static = true
  if (mode === 'edit' && field.name === primaryField && field.editable !== true) item.static = true
  applyFieldAccess(item, field, fp)
  return item as SchemaObject
}

const SAFE_COLUMN_TYPE_MAP: Record<string, string> = {
  'input-number': 'number',
  'input-color': 'color',
  'input-date': 'date',
  date: 'date',
  'native-date': 'date',
  'input-datetime': 'datetime',
  datetime: 'datetime',
}

/**
 * 静态字典 map 用于原生 mapping：普通字面量保持字符串（快照兼容）；
 * 含 `.` 的词包 key 包成 `{ label }` 对象，使标准 `translateSchemaText`（只翻译 `label` 等白名单键）能命中翻译，
 * 且 Mapping 的 labelOf 同样支持 `{ label }` 对象。
 */
function schemaMappingMap(map: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(map)) {
    const value = map[key]
    Object.defineProperty(out, key, {
      value: typeof value === 'string' && value.includes('.') ? { label: value } : value,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return out
}

function buildColumn(field: ProResourceField, fp: string, dicts?: Record<string, ProDictSpec>): SchemaObject {
  const label = field.label ?? field.name
  if (field.display?.list !== undefined) {
    assertSafeData(field.display.list, `${fp}.display.list`, 'INVALID_RESOURCE_SPEC', true)
    return { name: field.name, label, ...clonePlainData(field.display.list) } as SchemaObject
  }
  if (field.columnProps !== undefined) {
    assertSafeData(field.columnProps, `${fp}.columnProps`, 'INVALID_RESOURCE_SPEC', true)
    if (field.columnProps.type !== undefined && (typeof field.columnProps.type !== 'string' || field.columnProps.type.trim() === '')) {
      fail(`${fp}.columnProps.type`)
    }
    const col: Rec = clonePlainData(field.columnProps)
    col.name = field.name
    col.label = label
    return col as SchemaObject
  }
  const dict = resolveFieldDict(field, fp, dicts)
  if (dict?.kind === 'static' && dict.map) {
    return { name: field.name, label, type: 'mapping', map: schemaMappingMap(clonePlainData(dict.map)) }
  }
  if (dict?.kind === 'remote' && dict.source) {
    const col: Rec = { name: field.name, label, type: 'mapping', source: clonePlainData(dict.source) }
    if (dict.labelField !== undefined) col.labelField = dict.labelField
    if (dict.valueField !== undefined) col.valueField = dict.valueField
    return col as SchemaObject
  }
  const safeType = SAFE_COLUMN_TYPE_MAP[field.type ?? 'input-text']
  if (safeType) return { name: field.name, label, type: safeType }
  return { name: field.name, label }
}

/** 详情 property item：`{ label, content, span }`，有 dict/options 用原生 mapping 子节点，无则 `${name}` 模板。 */
export function compileProDetailItem(field: ProResourceField, options: ProCompileFieldsOptions = {}, index = 0): SchemaObject {
  const fp = `${options.path ?? 'fields'}[${index}]`
  validateField(field, index, options.path ?? 'fields')
  const label = field.label ?? field.name
  const span = field.colSpan ?? 1
  const dict = resolveFieldDict(field, fp, options.dicts)
  let content: unknown = `\${${field.name}}`
  if (dict?.kind === 'static' && dict.map) {
    content = { type: 'mapping', name: field.name, map: schemaMappingMap(clonePlainData(dict.map)) }
  } else if (dict?.kind === 'remote' && dict.source) {
    const m: Rec = { type: 'mapping', name: field.name, source: clonePlainData(dict.source) }
    if (dict.labelField !== undefined) m.labelField = dict.labelField
    if (dict.valueField !== undefined) m.valueField = dict.valueField
    content = m
  }

  const item: Rec = { label, content, span }
  if (field.display?.detail !== undefined) {
    assertSafeData(field.display.detail, `${fp}.display.detail`, 'INVALID_RESOURCE_SPEC', true)
    const frag = clonePlainData(field.display.detail)
    if (!frag.type && ('content' in frag || 'label' in frag || 'span' in frag)) {
      return { ...item, ...frag } as SchemaObject
    }
    item.content = frag
  }
  if (field.visibleOn !== undefined) item.visibleOn = field.visibleOn
  applyFieldAccess(item, field, fp)
  return item as SchemaObject
}

/** 判断字段是否进入筛选表单（与 URL query 同步白名单同源）：sensitive 与密码类字段强制排除。 */
export function isProFilterField(field: ProResourceField): boolean {
  if (field.sensitive === true) return false
  if (field.type === 'input-password' || /password|passwd|token|secret/i.test(field.name)) return false
  if (field.views !== undefined && !field.views.includes('search')) return false
  return field.filterable !== false
}

/**
 * 字段数组 → 原生 Schema 列表纯函数：
 * - `filter`/`search` → 筛选表单项（自动剔除 sensitive 与非 filterable 字段）
 * - `form`/`create`/`edit` → 编辑表单项
 * - `list`/`column` → 表格展示列（display.list > columnProps > dict/options mapping > 安全只读映射 > 纯文本）
 * - `detail`/`read`/`view` → 原生 property items
 */
export function compileProFields(
  fields: readonly ProResourceField[],
  mode: ProFieldCompileMode = 'form',
  options: ProCompileFieldsOptions = {},
): SchemaObject[] {
  if (!Array.isArray(fields)) fail(options.path ?? 'fields')
  const basePath = options.path ?? 'fields'
  const primaryField = options.primaryField ?? 'id'
  const out: SchemaObject[] = []
  for (let i = 0; i < fields.length; i++) {
    const field = validateField(fields[i], i, basePath)
    const fp = `${basePath}[${i}]`
    const views = field.views
    if (mode === 'filter' || mode === 'search') {
      if (!isProFilterField(field)) continue
      out.push(buildFormItem(field, 'filter', fp, options.dicts, primaryField))
    } else if (mode === 'list' || mode === 'column') {
      if (views !== undefined && !views.includes('list')) continue
      out.push(buildColumn(field, fp, options.dicts))
    } else if (mode === 'detail' || mode === 'read' || mode === 'view') {
      if (views !== undefined && !views.includes('detail')) continue
      out.push(compileProDetailItem(field, options, i))
    } else if (mode === 'create') {
      if (views !== undefined && !views.includes('create')) continue
      out.push(buildFormItem(field, 'create', fp, options.dicts, primaryField))
    } else if (mode === 'edit') {
      if (views !== undefined && !views.includes('edit')) continue
      out.push(buildFormItem(field, 'edit', fp, options.dicts, primaryField))
    } else {
      if (views !== undefined && !views.includes('create') && !views.includes('edit')) continue
      out.push(buildFormItem(field, 'form', fp, options.dicts, primaryField))
    }
  }
  return out
}
