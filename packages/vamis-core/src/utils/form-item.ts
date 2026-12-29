/** FormItem 通用契约：必填表达式、默认值、隐藏清值、改值校验。 */

import { evalExpression, filterTpl, isVisible, resolveValue } from '../formula'
import { publicScopeData } from '../scope'
import type { Payload, SchemaApi, SchemaObject } from '../types'
import type { PlainObject } from '../types'
import { dataMapping } from './data-mapping'
import {
  getSelectedOptions,
  normalizeOptions,
  optionsLabelField,
  optionsMultiple,
  optionsValueConfig,
  optionsValueField,
} from './options'
import { deletePathValue, getPathValue, setPathValue } from './path-value'

/** Amis StaticHoc：这些 type 静态展示走 `type: tags`（WordsField + inTag）。 */
export const FORM_ITEM_STATIC_TAGS_TYPES = new Set(['input-tag'])

/** Amis StaticHoc：这些 type 静态展示走 `type: words`。 */
export const FORM_ITEM_STATIC_WORDS_TYPES = new Set([
  'select',
  'checkboxes',
  'button-group-select',
  'input-tree',
  'tree-select',
  'nested-select',
  'cascader-select',
  'radios',
  'multi-select',
  'transfer',
  'transfer-picker',
  'tabs-transfer',
  'tabs-transfer-picker',
  'picker',
])

/** Amis wrapControl `lazyEmitChange`：trailing 250ms，输入框 tmp 即时、表单数据域去抖。 */
export const FORM_ITEM_LAZY_CHANGE_MS = 250

export function isFormValueExpr(value: unknown): boolean {
  // resolveValue 自行区分表达式与 `\\${...}` 转义字面量，统一交给它处理避免转义值原样残留反斜杠。
  return typeof value === 'string' && value.includes('${')
}

export function formItemRequired(schema: SchemaObject, data: PlainObject = {}): boolean {
  if (schema.required === true) return true
  if (typeof schema.requiredOn === 'string' && schema.requiredOn) {
    return evalExpression(schema.requiredOn, data)
  }
  return false
}

/**
 * 静态展示。动作覆盖（`statusStore`）最高；否则 `static: true` 钉死；
 * `static: false` 为输入态；`staticOn`；再跟随表单级。
 */
export function formItemStatic(
  schema: SchemaObject,
  data: PlainObject = {},
  formStatic = false,
  override?: boolean,
): boolean {
  if (typeof override === 'boolean') return override
  if (schema.static === false) return false
  if (schema.static === true) return true
  if (typeof schema.staticOn === 'string' && schema.staticOn) {
    return evalExpression(schema.staticOn, data)
  }
  return formStatic
}

export function formItemSubmitOnChange(item: SchemaObject, form: SchemaObject): boolean {
  if (item.submitOnChange === true) return true
  if (item.submitOnChange === false) return false
  return form.submitOnChange === true
}

export function formTrackExpressionValue(expression: unknown, data: PlainObject): string {
  if (typeof expression !== 'string' || !expression || expression === 'none') return ''
  return filterTpl(expression, data)
}

export function syncFormItemsOnTrack(
  items: SchemaObject[],
  target: PlainObject,
  expression: unknown,
  prevData: PlainObject,
  nextData: PlainObject,
): boolean {
  const prev = formTrackExpressionValue(expression, prevData)
  const next = formTrackExpressionValue(expression, nextData)
  if (!next || prev === next) return false
  for (const item of items) {
    if (!item.name) continue
    const name = String(item.name)
    const value = getPathValue(nextData, name)
    if (value !== undefined && getPathValue(target, name) !== value) {
      setPathValue(target, name, value)
    }
  }
  return true
}

/**
 * 水平表单里标签列：只有 `label: false` 才去掉。
 * 未写 label / 空字符串仍占位，对齐 Amis `label !== false`。
 */
export function formItemHideLabel(schema: SchemaObject): boolean {
  return schema.label === false
}

/**
 * Amis `render('description')`：字符串走 Tpl innerHTML（含 `text-danger` 这类 helper），
 * 不要当纯文本插值。对象 / 数组当 SchemaNode。
 */
export function formItemDescriptionHtml(schema: SchemaObject, data: PlainObject = {}): string {
  const raw = schema.description ?? schema.desc
  if (typeof raw !== 'string' || raw === '') return ''
  return filterTpl(raw, data)
}

export function formItemDescriptionNode(schema: SchemaObject): SchemaObject | null {
  const raw = schema.description ?? schema.desc
  if (raw == null || typeof raw !== 'object') return null
  if (Array.isArray(raw)) return { type: 'wrapper', body: raw }
  const rec = raw as SchemaObject
  if (rec.type) return rec
  if (typeof rec.tpl === 'string' || typeof rec.html === 'string') {
    return { type: 'tpl', ...rec }
  }
  return rec
}

/** 有 type / 数组 / 字符串才当自定义静态 schema；`{ limit }` 留给选择器自己读。 */
export function formItemStaticSchema(schema: SchemaObject): SchemaObject[] | null {
  const raw = schema.staticSchema
  if (raw == null) return null
  const wrap = (item: unknown): SchemaObject => {
    if (typeof item === 'string' || typeof item === 'number') {
      return { type: 'tpl', tpl: String(item), inline: true }
    }
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const rec = item as SchemaObject
      return rec.type ? rec : { type: 'tpl', tpl: String(rec.tpl ?? ''), inline: true }
    }
    return { type: 'tpl', tpl: String(item ?? ''), inline: true }
  }
  if (typeof raw === 'string' || typeof raw === 'number') return [wrap(raw)]
  if (Array.isArray(raw)) return raw.map(wrap)
  if (typeof raw === 'object' && (raw as SchemaObject).type) return [raw as SchemaObject]
  return null
}

function formItemStaticSelectorKind(type: string): 'tags' | 'words' | null {
  if (FORM_ITEM_STATIC_TAGS_TYPES.has(type)) return 'tags'
  if (FORM_ITEM_STATIC_WORDS_TYPES.has(type)) return 'words'
  return null
}

function formItemStaticSelectorMultiple(schema: SchemaObject): boolean {
  const type = String(schema.type ?? '')
  if (type === 'input-tag' || type === 'checkboxes' || type === 'multi-select') return true
  if (
    type === 'transfer' ||
    type === 'transfer-picker' ||
    type === 'tabs-transfer' ||
    type === 'tabs-transfer-picker'
  ) {
    return true
  }
  if (type === 'picker') return schema.multiple !== false
  return optionsMultiple(schema)
}

/** 选择器静态展示用的词条（优先 option.label）。 */
export function formItemStaticWords(schema: SchemaObject, value: unknown): string[] {
  const labelField = optionsLabelField(schema)
  return formItemStaticSelectorItems(schema, value)
    .map((item) => String(item[labelField] ?? item.label ?? item.value ?? ''))
    .filter((item) => item !== '')
}

export function formItemStaticSelectorItems(schema: SchemaObject, value: unknown): PlainObject[] {
  const labelField = optionsLabelField(schema)
  const valueField = optionsValueField(schema)
  const options = normalizeOptions(schema.options, labelField, valueField)
  return getSelectedOptions(value, options, {
    ...optionsValueConfig(schema),
    multiple: formItemStaticSelectorMultiple(schema),
  }) as PlainObject[]
}

/**
 * `{ limit }` 这类无 type 的 staticSchema 不是自定义节点。
 * 对齐 Amis StaticHoc：input-tag → tags，select 家族 → words，limit 当展示条数。
 */
export function formItemStaticSelectorNode(schema: SchemaObject, value: unknown): SchemaObject | null {
  const kind = formItemStaticSelectorKind(String(schema.type ?? ''))
  if (!kind) return null
  const items = formItemStaticSelectorItems(schema, value)
  if (!items.length) return null
  const labelField = optionsLabelField(schema)
  const words = items
    .map((item) => String(item[labelField] ?? item.label ?? item.value ?? ''))
    .filter((item) => item !== '')
  const node: SchemaObject = {
    type: kind,
    words,
  }
  if (schema.onEvent) {
    node.staticItems = items
    node.onEvent = schema.onEvent
  }
  const extra = schema.staticSchema
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
    const rec = extra as SchemaObject
    if (!rec.type) {
      Object.assign(node, rec)
      node.type = kind
      node.words = words
    }
  }
  return node
}

export function formItemValidateOnChange(item: SchemaObject, form: SchemaObject): boolean {
  if (item.validateOnChange === true) return true
  if (item.validateOnChange === false) return false
  return form.validateOnChange === true
}

const NESTED_ISOLATE_FORM_TYPES = new Set(['each', 'combo', 'input-array', 'input-table'])

function nestedFormNodes(item: SchemaObject): unknown[] {
  // Each / Combo / InputArray / InputTable 的 items 是子域，不能收成父表单字段。
  if (NESTED_ISOLATE_FORM_TYPES.has(String(item.type || '').toLowerCase())) return []
  const out: unknown[] = []
  for (const key of ['body', 'controls', 'columns', 'items'] as const) {
    const raw = item[key]
    if (raw == null) continue
    out.push(...(Array.isArray(raw) ? raw : [raw]))
  }
  return out
}

export function collectFormItems(nodes: unknown[]): SchemaObject[] {
  const out: SchemaObject[] = []
  for (const node of nodes) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) continue
    const item = node as SchemaObject
    if (item.name) out.push(item)
    const nested = nestedFormNodes(item)
    if (nested.length) out.push(...collectFormItems(nested))
  }
  return out
}

/** Amis：value 表达式优先；否则已有 name 映射；再否则用普通 value 当默认。lookup 给表达式读父域，写入仍只打 data。 */
export function applyFormItemDefaults(
  items: SchemaObject[],
  data: PlainObject,
  lookup: PlainObject = data,
): PlainObject {
  for (const item of items) {
    const name = String(item.name || '')
    if (!name) continue
    const raw = item.value
    if (isFormValueExpr(raw)) {
      setPathValue(data, name, resolveValue(raw, lookup))
    } else if (getPathValue(data, name) === undefined && raw != null && raw !== '') {
      setPathValue(data, name, raw)
    }
  }
  return data
}

function asOwnObject(value: unknown): PlainObject {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...(value as PlainObject) }
  return {}
}

/**
 * Amis FormStore：默认本域 = schema.data（经 dataMapping）+ 表单项默认值。
 * 父域不摊进 store（debug / persist / 提交只见本域）。
 * `canAccessSuperData` 默认 true：只把**同名**表单项从父域拷进来；Each 的 `${arr}` 仍走 SchemaRenderer 父域 overlay。
 * `inheritData: false` 对齐 WithStore `extendsData === false`：上层公开字段摊进本域，提交/debug 带上。
 */
export function initFormStoreData(
  items: SchemaObject[],
  parentData: PlainObject = {},
  schemaData?: unknown,
  canAccessSuperData = true,
  inheritData = true,
): PlainObject {
  const mapped = asOwnObject(dataMapping(schemaData || {}, parentData))
  const own = inheritData === false ? { ...publicScopeData(parentData), ...mapped } : mapped
  if (inheritData !== false && canAccessSuperData) {
    for (const item of items) {
      const name = String(item.name || '')
      if (!name) continue
      if (getPathValue(own, name) !== undefined) continue
      const fromParent = getPathValue(parentData, name)
      if (fromParent !== undefined) setPathValue(own, name, fromParent)
    }
  }
  const lookup = inheritData === false || canAccessSuperData ? { ...parentData, ...own } : own
  return applyFormItemDefaults(items, own, lookup)
}

/** Amis WithStore inheritData false：父域更新时公开字段盖进本域，表单自有字段留下。 */
export function syncInheritedParentData(
  target: PlainObject,
  parentData: PlainObject,
  ownNames: string[] = [],
): boolean {
  const pub = publicScopeData(parentData)
  const own = ownNames.filter(Boolean)
  let changed = false
  for (const [key, value] of Object.entries(pub)) {
    // 表单自有字段归 store 管：父域同名字段变化不能把正在编辑的值盖回去。
    if (own.includes(key)) continue
    if (own.some((name) => name.startsWith(`${key}.`) || name.startsWith(`${key}[`))) continue
    if (target[key] !== value) {
      target[key] = value
      changed = true
    }
  }
  return changed
}

export function hiddenFieldsToClear(items: SchemaObject[], data: PlainObject): string[] {
  const names: string[] = []
  for (const item of items) {
    if (!item.clearValueOnHidden || !item.name) continue
    if (isVisible(item, data)) continue
    if (getPathValue(data, String(item.name)) === undefined) continue
    names.push(String(item.name))
  }
  return names
}

export function clearHiddenFormValues(items: SchemaObject[], data: PlainObject): string[] {
  const names = hiddenFieldsToClear(items, data)
  for (const name of names) deletePathValue(data, name)
  return names
}

function errorText(value: unknown): string {
  if (Array.isArray(value)) return value.filter(Boolean).map(String).join('；')
  if (value == null) return ''
  return String(value)
}

/** 提交接口 `errors: { name: msg }` 写到表单项。字符串 errors 不当字段错误。 */
export function applyServerErrors(errors: unknown, target: PlainObject): boolean {
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) return false
  let applied = false
  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    const msg = errorText(value)
    if (!key || !msg) continue
    target[key] = msg
    applied = true
  }
  return applied
}

export function validateApiMessage(payload: Payload | undefined, fallback: string): string {
  const errors = payload?.errors
  if (typeof errors === 'string' && errors) return errors
  if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
    const first = errorText(Object.values(errors as Record<string, unknown>)[0])
    if (first) return first
  }
  return payload?.msg || fallback
}

/** Amis：rows/items 只有一项才当填充结果，否则退回 data 对象。 */
export function autoFillRow(data: unknown): PlainObject | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const rec = data as PlainObject
  const list = rec.items || rec.rows
  if (Array.isArray(list)) {
    if (list.length === 1 && list[0] && typeof list[0] === 'object' && !Array.isArray(list[0])) {
      return list[0] as PlainObject
    }
    return null
  }
  return rec
}

export function autoFillApi(schema: SchemaObject): SchemaApi | undefined {
  const raw = schema.autoFill
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const api = (raw as PlainObject).api
  return api == null ? undefined : (api as SchemaApi)
}

export type AutoFillMode = 'popOver' | 'dialog' | 'drawer'
export type AutoFillTrigger = 'change' | 'focus' | 'blur'

export interface FormAutoFillConfig {
  raw: PlainObject
  showSuggestion: boolean
  api?: SchemaApi
  /** 对齐 Amis `loadAutoUpdateData(api, ctx, silent)`：格式错误提示静默。 */
  silent: boolean
  fillMapping: PlainObject | null
  trigger: AutoFillTrigger
  mode: AutoFillMode
  multiple: boolean
  defaultSelection: unknown
  labelField?: string
  valueField?: string
  columns: SchemaObject[]
  filter?: SchemaObject
  size?: string
  position?: string
  placement?: string
  offset: [number, number]
  popOverContainerSelector?: string
  popOverClassName?: string
}

function autoFillObject(schema: SchemaObject): PlainObject | null {
  const raw = schema.autoFill
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return raw as PlainObject
}

/**
 * 解析 autoFill 家族配置。`autoFill.silent` 与 `autoFill.api.silent`
 * 任一为 true 都静默；都未写时对齐 Amis Item.tsx 会提示一次格式错误。
 */
export function autoFillConfig(schema: SchemaObject): FormAutoFillConfig | null {
  const raw = autoFillObject(schema)
  if (!raw) return null
  const apiRaw = raw.api && typeof raw.api === 'object' && !Array.isArray(raw.api)
    ? (raw.api as PlainObject)
    : null
  const showSuggestion = raw.showSuggestion === true
  const silent = typeof raw.silent === 'boolean'
    ? raw.silent || apiRaw?.silent === true
    : apiRaw?.silent === true
  const triggerRaw = String(raw.trigger || 'change')
  const trigger: AutoFillTrigger = triggerRaw === 'focus' || triggerRaw === 'blur'
    ? triggerRaw
    : 'change'
  const modeRaw = String(raw.mode || 'popOver')
  const mode: AutoFillMode = modeRaw === 'dialog' || modeRaw === 'drawer' ? modeRaw : 'popOver'
  const columns = Array.isArray(raw.columns) ? (raw.columns as SchemaObject[]) : []
  const filter = raw.filter && typeof raw.filter === 'object' && !Array.isArray(raw.filter)
    ? (raw.filter as SchemaObject)
    : undefined
  const offsetRaw = Array.isArray(raw.offset)
    ? raw.offset
    : raw.offset && typeof raw.offset === 'object'
      ? [(raw.offset as PlainObject).x, (raw.offset as PlainObject).y]
      : [0, 0]
  const offset: [number, number] = [
    Number(offsetRaw[0]) || 0,
    Number(offsetRaw[1]) || 0,
  ]
  const fillMapping = raw.fillMapping && typeof raw.fillMapping === 'object' && !Array.isArray(raw.fillMapping)
    ? (raw.fillMapping as PlainObject)
    : null
  return {
    raw,
    showSuggestion,
    api: raw.api == null ? undefined : (raw.api as SchemaApi),
    silent,
    fillMapping,
    trigger,
    mode,
    multiple: raw.multiple === true,
    defaultSelection: raw.defaultSelection,
    labelField: typeof raw.labelField === 'string' && raw.labelField ? raw.labelField : undefined,
    valueField: typeof raw.valueField === 'string' && raw.valueField ? raw.valueField : undefined,
    columns,
    filter,
    size: typeof raw.size === 'string' && raw.size ? raw.size : undefined,
    position: typeof raw.position === 'string' && raw.position ? raw.position : undefined,
    placement: typeof raw.placement === 'string' && raw.placement ? raw.placement : undefined,
    offset,
    popOverContainerSelector:
      typeof raw.popOverContainerSelector === 'string' && raw.popOverContainerSelector
        ? raw.popOverContainerSelector
        : undefined,
    popOverClassName:
      typeof raw.popOverClassName === 'string' && raw.popOverClassName
        ? raw.popOverClassName
        : undefined,
  }
}

/** 有 api 用 fillMapping，否则整份当映射。showSuggestion 走参照录入，不走自动填充。 */
export function autoFillMapping(schema: SchemaObject): PlainObject | null {
  const raw = schema.autoFill
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as PlainObject
  if (rec.showSuggestion === true) return null
  if ('fillMapping' in rec) {
    return rec.fillMapping && typeof rec.fillMapping === 'object' && !Array.isArray(rec.fillMapping)
      ? (rec.fillMapping as PlainObject)
      : { '&': '$$' }
  }
  if ('api' in rec) return { '&': '$$' }
  return rec
}

/** Amis Form.buildActions：body 里已有这些 type 时不注入默认「提交」。 */
const FORM_BODY_ACTION_TYPES = new Set(['submit', 'button', 'button-group', 'reset', 'button-toolbar'])

function formBodyNodeType(node: unknown): string {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return ''
  const rec = node as PlainObject
  const body = rec.body
  if (Array.isArray(body) && body[0] && typeof body[0] === 'object' && !Array.isArray(body[0])) {
    const nested = (body[0] as PlainObject).type
    if (typeof nested === 'string' && nested) return nested
  }
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const nested = (body as PlainObject).type
    if (typeof nested === 'string' && nested) return nested
  }
  return typeof rec.type === 'string' ? rec.type : ''
}

/** 对齐 Amis `buildActions`：body 已有按钮时返回 true，调用方不要画默认底栏。 */
export function formBodyHidesDefaultActions(body: unknown): boolean {
  const items = Array.isArray(body) ? body : body != null ? [body] : []
  return items.some((item) => FORM_BODY_ACTION_TYPES.has(formBodyNodeType(item)))
}

/**
 * 对齐 Amis Dialog `handleChildFinished` / 底栏确认：
 * 未写或 true 时提交成功关层；`closeDialogOnSubmit: false` 保持打开。
 * Drawer 源码不读这个字段。`close` 动作旗标为 false 时一律不关。
 */
export function formClosesDialogOnSubmit(schema: PlainObject | undefined, close = true): boolean {
  if (!close) return false
  return schema?.closeDialogOnSubmit !== false
}
