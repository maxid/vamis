import { ProCompileError, type ProErrorCode } from '../error'
import { compileProApiBinding, compileProDict, type ProApiMethod, type ProDictSpec } from './dict'
import { validateProActionShape, validateProDetailConfigShape } from './compile-crud'
import { compileProFields, type ProFieldCompileMode, type ProResourceField } from './fields'
import { isProFormFieldType } from './field-types'
import { assertSafeData, isPlainRecord, withResourceActionOverrides } from './overrides'

export interface ProCrudSpecDiagnostic {
  /** 指向输入 `crudSpec` 的 RFC 6901 JSON Pointer（相对传入根对象；根对象为 `''`，属性如 `/fields/2/type`）。 */
  path: string
  code: ProErrorCode
  level: 'error' | 'warning'
  message: string
}

export interface ProValidateCrudSpecOptions {
  /** 宿主自定义表单控件 Block type（追加进 `field.type` 白名单，不覆盖内置集合）。 */
  customFieldTypes?: readonly string[]
  /** 与 `compileResourceCrud` 一致的纯数据动作覆写（先套用再校验动作，保持与编译实际输入一致）。 */
  actionOverrides?: Record<string, Record<string, unknown>>
  /** 诊断 `path` 的 JSON Pointer 前缀（默认 `''`，相对 `crudSpec` 根对象）。 */
  basePath?: string
}

const TOP_LEVEL_KEYS = new Set([
  'resource', 'name', 'label', 'primaryField', 'versionField', 'concurrency', 'presentation', 'detail',
  'columnsTogglable', 'filterTogglable', 'filterDefaultVisible', 'syncLocation', 'toolbar', 'headerToolbar',
  'dicts', 'fields', 'actions', 'search', 'view', 'refresh', 'persistColumnsKey', 'unsavedGuard', 'pageChrome',
])

const ACTION_KEYS = new Set([
  'list', 'read', 'detail', 'create', 'update', 'remove', 'batchRemove', 'bulkRemove', 'batchUpdate', 'extra',
])

const FIELD_MODES: readonly ProFieldCompileMode[] = ['form', 'list', 'detail']

function escapeSeg(seg: string): string {
  return seg.replace(/~/g, '~0').replace(/\//g, '~1')
}

function ptrJoin(basePtr: string, ...segs: Array<string | number>): string {
  const tail = segs.map((s) => '/' + escapeSeg(String(s))).join('')
  return `${basePtr.replace(/\/+$/, '')}${tail}`
}

function suffixToSegments(rest: string): Array<string | number> {
  const segs: Array<string | number> = []
  const re = /\[(\d+)\]|\.([^.\[\]]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(rest)) !== null) {
    if (m[1] !== undefined) segs.push(Number(m[1]))
    else if (m[2] !== undefined) segs.push(m[2])
  }
  return segs
}

/**
 * `ProCrudSpec` 前置静态校验（纯函数、不抛错、收集全部可发现问题、不改入参）。
 *
 * 与 `compileResourceCrud` 的关系：
 * - 编译器已有的结构/接口/字典/字段/动作规则通过直接调用同一组纯函数在 `try/catch` 中复用，不维护第二份规则副本；
 * - 编译器静默放过的问题在本前置校验中显式报告：
 *   1. 字段 `type` 不在表单控件词表内（如拼错的 `input-selekt`、纯展示用的 `date`/`datetime`），可用 `options.customFieldTypes` 放行宿主 Block；
 *   2. `presentation` 非 `'dialog' | 'drawer'`（含 `'page'` / `'inline'` 及动作层会被忽略的值）；
 *   3. 字段 `accessOnDeny` 非 `'hide' | 'disable'`、顶层/选项布尔字段非布尔、`view.mode` 非合法枚举；
 *   4. 编译器忽略的未知顶层字段与未知 `actions` 键以 `level: 'warning'` 提示（不阻断）。
 * 本函数面向 CodeGen / AI 严格输入门禁，不改变 `compileResourceCrud` 运行期兼容行为。
 */
export function validateProCrudSpec(
  spec: unknown,
  options: ProValidateCrudSpecOptions = {},
): ProCrudSpecDiagnostic[] {
  const base = typeof options.basePath === 'string' ? options.basePath.replace(/\/+$/, '') : ''
  const out: ProCrudSpecDiagnostic[] = []
  const seen = new Set<string>()
  const customFieldTypes = new Set<string>(
    Array.isArray(options.customFieldTypes)
      ? options.customFieldTypes.filter((t): t is string => typeof t === 'string' && t.trim() !== '')
      : [],
  )

  const push = (path: string, code: ProErrorCode, message: string, level: 'error' | 'warning' = 'error'): void => {
    const key = `${level}|${path}|${code}|${message}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ path, code, level, message })
  }

  const reportCompilerError = (err: unknown, baseTag: string, inputPtr: string): void => {
    if (err instanceof ProCompileError) {
      const rest = baseTag
        ? (err.path.startsWith(baseTag) ? err.path.slice(baseTag.length) : '')
        : err.path
      push(ptrJoin(inputPtr, ...suffixToSegments(rest)), err.code, err.message)
      return
    }
    push(inputPtr, 'INVALID_RESOURCE_SPEC', err instanceof Error ? err.message : String(err))
  }

  const checkNonEmptyStringOpt = (obj: Record<string, unknown>, key: string, parentPtr: string, label: string): void => {
    const v = obj[key]
    if (v === undefined) return
    if (typeof v !== 'string' || v.trim() === '') {
      push(ptrJoin(parentPtr, key), 'INVALID_RESOURCE_SPEC', `${label}.${key} 必须是非空字符串`)
    }
  }

  const checkBoolOpt = (obj: Record<string, unknown>, key: string, parentPtr: string, label: string): void => {
    const v = obj[key]
    if (v !== undefined && typeof v !== 'boolean') {
      push(ptrJoin(parentPtr, key), 'INVALID_RESOURCE_SPEC', `${label}.${key} 必须是布尔值`)
    }
  }

  const checkPresentation = (value: unknown, path: string): void => {
    if (value === undefined) return
    if (value === 'dialog' || value === 'drawer') return
    if (value === 'page' || value === 'inline') {
      push(path, 'UNSUPPORTED_PATTERN', `presentation '${value}' 不支持（仅支持 'dialog' / 'drawer'）`)
    } else {
      push(path, 'INVALID_RESOURCE_SPEC', `presentation 必须是 'dialog' 或 'drawer'，收到 ${JSON.stringify(value)}`)
    }
  }

  const validateBinding = (binding: unknown, path: string, defaultMethod: ProApiMethod): void => {
    try {
      compileProApiBinding(binding as never, '', defaultMethod)
    } catch (err) {
      reportCompilerError(err, '', path)
    }
  }

  const validateDetailLike = (value: unknown, path: string, label: string, allowBinding: boolean): void => {
    if (value === undefined) return
    if (value === true || value === false) return
    if (!isPlainRecord(value)) {
      push(path, 'INVALID_RESOURCE_SPEC', `${label} 必须是布尔值或配置对象`)
      return
    }
    try {
      validateProDetailConfigShape(value, 'detail')
    } catch (err) {
      reportCompilerError(err, 'detail', path)
    }
    checkPresentation(value.presentation, ptrJoin(path, 'presentation'))
    if (allowBinding && value.enabled !== false && (value.url !== undefined || value.operation !== undefined || value.api !== undefined)) {
      validateBinding(value, path, 'get')
    }
  }

  if (!isPlainRecord(spec)) {
    push(base, 'INVALID_RESOURCE_SPEC', 'crudSpec 必须是普通 JSON 对象')
    return out
  }

  for (const key of Object.keys(spec)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      push(ptrJoin(base, key), 'INVALID_RESOURCE_SPEC', `未知的 crudSpec 顶层字段 "${key}"（编译器会忽略该字段）`, 'warning')
    }
  }

  if (typeof spec.resource !== 'string' || spec.resource.trim() === '') {
    push(ptrJoin(base, 'resource'), 'INVALID_RESOURCE_SPEC', 'resource 必须是非空字符串')
  }
  checkNonEmptyStringOpt(spec, 'name', base, 'crudSpec')
  if (spec.label !== undefined && typeof spec.label !== 'string') {
    push(ptrJoin(base, 'label'), 'INVALID_RESOURCE_SPEC', 'crudSpec.label 必须是字符串')
  }
  checkNonEmptyStringOpt(spec, 'primaryField', base, 'crudSpec')
  checkNonEmptyStringOpt(spec, 'versionField', base, 'crudSpec')
  checkNonEmptyStringOpt(spec, 'persistColumnsKey', base, 'crudSpec')

  for (const key of ['columnsTogglable', 'filterTogglable', 'filterDefaultVisible', 'syncLocation', 'unsavedGuard'] as const) {
    checkBoolOpt(spec, key, base, 'crudSpec')
  }
  if (spec.pageChrome !== undefined && spec.pageChrome !== 'blocks' && spec.pageChrome !== 'flat' && spec.pageChrome !== false) {
    push(ptrJoin(base, 'pageChrome'), 'INVALID_RESOURCE_SPEC', 'crudSpec.pageChrome 必须是 "blocks" | "flat" | false')
  }

  checkPresentation(spec.presentation, ptrJoin(base, 'presentation'))
  validateDetailLike(spec.detail, ptrJoin(base, 'detail'), 'detail', false)

  if (spec.concurrency !== undefined) {
    if (!isPlainRecord(spec.concurrency)) {
      push(ptrJoin(base, 'concurrency'), 'INVALID_RESOURCE_SPEC', 'concurrency 必须是普通对象')
    } else {
      checkNonEmptyStringOpt(spec.concurrency, 'versionField', ptrJoin(base, 'concurrency'), 'concurrency')
    }
  }

  if (spec.dicts !== undefined) {
    if (!isPlainRecord(spec.dicts)) {
      push(ptrJoin(base, 'dicts'), 'INVALID_RESOURCE_SPEC', 'dicts 必须是普通对象')
    } else {
      for (const key of Object.keys(spec.dicts)) {
        try {
          compileProDict(spec.dicts[key] as ProDictSpec, 'dict')
        } catch (err) {
          reportCompilerError(err, 'dict', ptrJoin(base, 'dicts', key))
        }
      }
    }
  }

  const effectiveDicts = isPlainRecord(spec.dicts) ? (spec.dicts as Record<string, ProDictSpec>) : undefined
  const primaryField = typeof spec.primaryField === 'string' && spec.primaryField.trim() !== '' ? spec.primaryField : 'id'

  if (!Array.isArray(spec.fields)) {
    push(ptrJoin(base, 'fields'), 'INVALID_RESOURCE_SPEC', 'fields 必须是字段数组')
  } else {
    const seenFieldNames = new Set<string>()
    for (let i = 0; i < spec.fields.length; i++) {
      const field = spec.fields[i] as unknown
      const fieldPtr = ptrJoin(base, 'fields', i)
      for (const mode of FIELD_MODES) {
        try {
          compileProFields([field as ProResourceField], mode, { dicts: effectiveDicts, primaryField, path: 'fields' })
        } catch (err) {
          reportCompilerError(err, 'fields[0]', fieldPtr)
        }
      }
      if (!isPlainRecord(field)) continue
      if (typeof field.name === 'string' && field.name.trim() !== '') {
        if (seenFieldNames.has(field.name)) {
          push(ptrJoin(fieldPtr, 'name'), 'INVALID_RESOURCE_SPEC', `字段 name "${field.name}" 重复（筛选/表单/列 name 将冲突）`, 'warning')
        }
        seenFieldNames.add(field.name)
      }
      if (field.type !== undefined && typeof field.type === 'string' && field.type.trim() !== '') {
        if (!isProFormFieldType(field.type) && !customFieldTypes.has(field.type)) {
          const hint = field.type === 'date' || field.type === 'datetime'
            ? '（"date"/"datetime" 为列表只读展示类型，表单编辑控件请使用 input-date / input-datetime）'
            : '（自定义表单 Block 请通过 options.customFieldTypes 声明）'
          push(ptrJoin(fieldPtr, 'type'), 'INVALID_RESOURCE_SPEC', `字段 type "${field.type}" 不是受支持的表单编辑控件 ${hint}`)
        }
      }
      if (field.accessOnDeny !== undefined && field.accessOnDeny !== 'hide' && field.accessOnDeny !== 'disable') {
        push(ptrJoin(fieldPtr, 'accessOnDeny'), 'INVALID_RESOURCE_SPEC', '字段 accessOnDeny 仅支持 "hide" 或 "disable"')
      }
    }
  }

  if (!isPlainRecord(spec.actions)) {
    push(ptrJoin(base, 'actions'), 'INVALID_RESOURCE_SPEC', 'actions 必须是普通对象且包含 list 接口绑定')
  } else {
    let actionsInput: Record<string, unknown> = spec.actions
    if (options.actionOverrides !== undefined) {
      try {
        actionsInput = withResourceActionOverrides(spec.actions, options.actionOverrides)
      } catch (err) {
        reportCompilerError(err, '', ptrJoin(base, 'actions'))
        actionsInput = spec.actions
      }
    }

    for (const key of Object.keys(actionsInput)) {
      if (!ACTION_KEYS.has(key)) {
        push(ptrJoin(base, 'actions', key), 'INVALID_RESOURCE_SPEC', `未知的 actions 字段 "${key}"（编译器会忽略）`, 'warning')
      }
    }

    validateBinding(actionsInput.list, ptrJoin(base, 'actions', 'list'), 'get')

    const writeAndRemove: Array<[string, ProApiMethod]> = [
      ['create', 'post'],
      ['update', 'post'],
      ['remove', 'delete'],
      ['batchRemove', 'post'],
      ['bulkRemove', 'post'],
      ['batchUpdate', 'post'],
    ]
    for (const [key, defaultMethod] of writeAndRemove) {
      const binding = actionsInput[key]
      if (binding === undefined) continue
      const actionPtr = ptrJoin(base, 'actions', key)
      let shapeOk = false
      try {
        shapeOk = validateProActionShape(binding, 'action')
      } catch (err) {
        reportCompilerError(err, 'action', actionPtr)
        continue
      }
      if (!shapeOk) continue
      validateBinding(binding, actionPtr, defaultMethod)
      if (isPlainRecord(binding)) checkPresentation(binding.presentation, ptrJoin(actionPtr, 'presentation'))
    }

    validateDetailLike(actionsInput.detail, ptrJoin(base, 'actions', 'detail'), 'actions.detail', true)
    validateDetailLike(actionsInput.read, ptrJoin(base, 'actions', 'read'), 'actions.read', true)

    if (actionsInput.extra !== undefined) {
      const extraPtr = ptrJoin(base, 'actions', 'extra')
      if (!Array.isArray(actionsInput.extra)) {
        push(extraPtr, 'INVALID_RESOURCE_SPEC', 'actions.extra 必须是 Schema 对象数组（行操作列追加按钮）')
      } else {
        for (let i = 0; i < actionsInput.extra.length; i++) {
          const node = actionsInput.extra[i] as unknown
          const itemPtr = ptrJoin(extraPtr, i)
          if (!isPlainRecord(node) || typeof node.type !== 'string' || !node.type) {
            push(itemPtr, 'INVALID_RESOURCE_SPEC', 'actions.extra 每项必须是有非空 type 的 Schema 对象')
            continue
          }
          try {
            assertSafeData(node, 'extra', 'INVALID_RESOURCE_SPEC')
          } catch (err) {
            reportCompilerError(err, 'extra', itemPtr)
          }
        }
      }
    }
  }

  for (const key of ['toolbar', 'headerToolbar'] as const) {
    const toolbar = spec[key]
    if (toolbar === undefined) continue
    const tbPtr = ptrJoin(base, key)
    if (!Array.isArray(toolbar)) {
      push(tbPtr, 'INVALID_RESOURCE_SPEC', `${key} 必须是数组（内置工具项字符串或按钮 Schema 对象）`)
      continue
    }
    for (let i = 0; i < toolbar.length; i++) {
      const item = toolbar[i] as unknown
      if (typeof item === 'string' && item.trim()) continue
      const itemPtr = ptrJoin(tbPtr, i)
      if (!isPlainRecord(item)) {
        push(itemPtr, 'INVALID_RESOURCE_SPEC', `${key}[${i}] 必须是非空字符串或普通对象`)
        continue
      }
      try {
        assertSafeData(item, key, 'INVALID_RESOURCE_SPEC')
      } catch (err) {
        reportCompilerError(err, key, itemPtr)
      }
    }
  }

  if (spec.search !== undefined) {
    if (!isPlainRecord(spec.search)) {
      push(ptrJoin(base, 'search'), 'INVALID_RESOURCE_SPEC', 'search 必须是普通对象')
    } else {
      checkBoolOpt(spec.search, 'togglable', ptrJoin(base, 'search'), 'search')
      checkBoolOpt(spec.search, 'defaultVisible', ptrJoin(base, 'search'), 'search')
    }
  }

  if (spec.view !== undefined) {
    const viewPtr = ptrJoin(base, 'view')
    if (!isPlainRecord(spec.view)) {
      push(viewPtr, 'INVALID_RESOURCE_SPEC', 'view 必须是普通对象')
    } else {
      if (spec.view.mode !== undefined && !['table', 'list', 'cards'].includes(String(spec.view.mode))) {
        push(ptrJoin(viewPtr, 'mode'), 'INVALID_RESOURCE_SPEC', 'view.mode 仅支持 "table" / "list" / "cards"')
      }
      checkBoolOpt(spec.view, 'syncLocation', viewPtr, 'view')
      if (spec.view.pageSize !== undefined && (typeof spec.view.pageSize !== 'number' || !Number.isInteger(spec.view.pageSize) || spec.view.pageSize <= 0)) {
        push(ptrJoin(viewPtr, 'pageSize'), 'INVALID_RESOURCE_SPEC', 'view.pageSize 必须是正整数')
      }
    }
  }

  if (spec.refresh !== undefined) {
    const refreshPtr = ptrJoin(base, 'refresh')
    if (!isPlainRecord(spec.refresh) || !['manual', 'interval', 'event'].includes(String(spec.refresh.mode))) {
      push(ptrJoin(refreshPtr, 'mode'), 'INVALID_RESOURCE_SPEC', 'refresh.mode 必须是 "manual" / "interval" / "event"')
    } else if (spec.refresh.mode === 'interval') {
      if (spec.refresh.intervalMs !== undefined && (typeof spec.refresh.intervalMs !== 'number' || !Number.isFinite(spec.refresh.intervalMs))) {
        push(ptrJoin(refreshPtr, 'intervalMs'), 'INVALID_RESOURCE_SPEC', 'refresh.intervalMs 必须是有限数字')
      }
      checkBoolOpt(spec.refresh, 'silent', refreshPtr, 'refresh')
      checkBoolOpt(spec.refresh, 'stopWhenModalOpen', refreshPtr, 'refresh')
    }
  }

  return out
}
