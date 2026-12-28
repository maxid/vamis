import type { SchemaObject } from './types'
import { applySchemaPatch } from './schema-patch'
import { makeTranslator, registerLocalePack, type TranslateFn } from './locale'
import {
  cloneJsonValue,
  collectJsonSchemaErrorPointers,
  deepEqualJson,
  escapeJsonPointerToken,
  hasJsonPointer,
  isPlainJsonObject,
  joinJsonPointer,
  parseJsonPointer,
  readJsonPointer,
} from './utils/json-schema-subset'

export const TEMPLATE_API_VERSION = 'vamis.template/v1'
export const TEMPLATE_KIND = 'UiTemplate'

export const TEMPLATE_TRANSFORMS = ['literal', 'operationApi', 'urlApi', 'text', 'columns'] as const
export type TemplateTransform = (typeof TEMPLATE_TRANSFORMS)[number]

export const TEMPLATE_SLOT_MODES = ['set', 'merge', 'appendItems', 'replaceItems'] as const
export type TemplateSlotMode = (typeof TEMPLATE_SLOT_MODES)[number]

export interface TemplateBinding {
  from: string
  to: string
  transform: TemplateTransform
}

export interface TemplateSlot {
  name: string
  path: string
  mode: TemplateSlotMode
  acceptTypes?: string[]
  minItems?: number
  maxItems?: number
}

export interface UiTemplateMetadata {
  name: string
  version: string
  title?: string
  category?: string
  tags?: string[]
  [key: string]: unknown
}

export interface UiTemplateSpec {
  params: Record<string, unknown>
  bindings?: TemplateBinding[]
  slots?: TemplateSlot[]
  schema: SchemaObject
  requirements?: {
    renderers?: string[]
    operationsFromParams?: string[]
  }
}

export interface UiTemplate {
  apiVersion: string
  kind: string
  metadata: UiTemplateMetadata
  spec: UiTemplateSpec
}

export interface TemplateDiagnostic {
  code: string
  severity: 'error' | 'warning'
  jsonPointer: string
  message: string
}

export interface TemplateValidationResult {
  valid: boolean
  diagnostics: TemplateDiagnostic[]
}

export interface TemplateRequirements {
  renderers: string[]
  missingOperations: string[]
}

export interface InstantiateTemplateOptions {
  slotValues?: Record<string, unknown>
  locale?: string
}

export type InstantiateTemplateResult =
  | {
      ok: true
      schema: SchemaObject
      sourceMap: Record<string, string>
      requirements: TemplateRequirements
      pendingBindings: string[]
    }
  | {
      ok: false
      code: string
      jsonPointer: string
      message: string
      diagnostics: TemplateDiagnostic[]
    }

export interface TemplateDraftSelection {
  path: string
  name: string
  title?: string
  transform?: TemplateTransform
  type?: string
  required?: boolean
}

export interface CreateTemplateDraftOptions {
  name: string
  selections: TemplateDraftSelection[]
  slots?: TemplateSlot[]
  version?: string
  title?: string
  category?: string
  tags?: string[]
}

export type CreateTemplateDraftResult =
  | { ok: true; template: UiTemplate }
  | { ok: false; code: string; jsonPointer: string; message: string; diagnostics: TemplateDiagnostic[] }

export interface ParamsToFormSchemaOptions {
  title?: string
  labelWidth?: string | number
  showSubmit?: boolean
  submitLabel?: string
  locale?: string
}

export interface TemplateOverwriteCheck {
  modifiedByHuman: boolean
  canApply: boolean
  baseSchemaHash: string
  currentSchemaHash: string
  nextSchemaHash: string
  changedPaths: string[]
}

const TEMPLATE_LOCALES = {
  'zh-CN': {
    'Template.apiVersion': '模板 apiVersion 必须为 {{expected}}',
    'Template.kind': '模板 kind 必须为 {{expected}}',
    'Template.format': '模板必须是普通 JSON 对象',
    'Template.metadata': 'metadata 必须包含非空 name 与 version',
    'Template.paramsSchema': 'spec.params 必须是 type 为 object 的 JSON Schema 对象',
    'Template.paramDefault': '参数默认值不符合自身 JSON Schema 声明',
    'Template.skeleton': 'spec.schema 必须是普通 Schema 对象骨架',
    'Template.transform': '不支持的 transform（仅允许 literal / operationApi / urlApi / text / columns）',
    'Template.bindingFrom': 'binding.from 顶层参数未在 spec.params.properties 中声明',
    'Template.bindingTo': 'binding.to 不是合法的 JSON Pointer（或包含禁止键）',
    'Template.bindingDup': '多个 binding 写入同一个 to 目标路径',
    'Template.bindingInvalid': '参数绑定值不满足 transform 输入约束',
    'Template.slotMode': '不支持的 slot.mode（仅允许 set / merge / appendItems / replaceItems）',
    'Template.slotName': '槽位 name 非法或重复',
    'Template.slotPath': '槽位 path 必须是合法非根 JSON Pointer',
    'Template.slotInvalid': '槽位配置或槽值不符合约束（mode / acceptTypes / minItems / maxItems / 目标存在性）',
    'Template.cardinality': '槽位 minItems / maxItems 基数约束非法',
    'Template.exprParam': '禁止在运行时 ${} 公式中使用 $param 参数占位，请改用 bindings 或 {{ $param.x }}',
    'Template.unknownParam': '文本占位引用了未声明的参数',
    'Template.placeholderSyntax': '模板 {{ }} 占位语法非法（仅支持 {{ $param.<name> }}）',
    'Template.placeholderUnresolved': '模板参数占位未能解析（对应参数未提供且无默认值）',
    'Template.paramsInvalid': '模板参数不符合 spec.params JSON Schema 约束',
    'Template.requirementInvalid': 'spec.requirements 结构非法',
    'Template.requirementParam': 'operationsFromParams 引用了未声明的参数',
    'Template.draftSelections': 'createTemplateDraft 需要至少一项圈选字段 selections',
    'Template.draftName': '草稿参数 name 必须是合法标识符（字母或下划线开头）',
    'Template.draftDup': '草稿 selections 存在重复的参数名或路径',
    'Template.draftPath': '草稿圈选的 JSON Pointer 在骨架中不存在或非法',
    'Template.draftInvalid': '生成的模板草稿未通过 validateTemplate 校验',
    'Template.submitLabel': '提交',
  },
  'en-US': {
    'Template.apiVersion': 'Template apiVersion must be {{expected}}',
    'Template.kind': 'Template kind must be {{expected}}',
    'Template.format': 'Template must be a plain JSON object',
    'Template.metadata': 'metadata must include non-empty name and version',
    'Template.paramsSchema': 'spec.params must be a JSON Schema object with type object',
    'Template.paramDefault': 'Parameter default value does not satisfy its JSON Schema',
    'Template.skeleton': 'spec.schema must be a plain Schema object skeleton',
    'Template.transform': 'Unsupported transform (allowed: literal, operationApi, urlApi, text, columns)',
    'Template.bindingFrom': 'Top-level parameter of binding.from is not declared in spec.params.properties',
    'Template.bindingTo': 'binding.to is not a valid JSON Pointer (or contains a forbidden key)',
    'Template.bindingDup': 'Multiple bindings write to the same to target',
    'Template.bindingInvalid': 'Parameter value does not satisfy transform input constraints',
    'Template.slotMode': 'Unsupported slot.mode (allowed: set, merge, appendItems, replaceItems)',
    'Template.slotName': 'Slot name is invalid or duplicated',
    'Template.slotPath': 'Slot path must be a non-root valid JSON Pointer',
    'Template.slotInvalid': 'Slot config or slot value violates constraints',
    'Template.cardinality': 'Slot minItems / maxItems cardinality constraint is invalid',
    'Template.exprParam': 'Using $param inside runtime ${} expressions is forbidden; use bindings or {{ $param.x }}',
    'Template.unknownParam': 'Text placeholder references an undeclared parameter',
    'Template.placeholderSyntax': 'Invalid {{ }} placeholder syntax (only {{ $param.<name> }} supported)',
    'Template.placeholderUnresolved': 'Template placeholder is unresolved (parameter missing and no default)',
    'Template.paramsInvalid': 'Template parameters fail spec.params JSON Schema validation',
    'Template.requirementInvalid': 'spec.requirements has invalid structure',
    'Template.requirementParam': 'operationsFromParams references an undeclared parameter',
    'Template.draftSelections': 'createTemplateDraft requires a non-empty selections array',
    'Template.draftName': 'Draft parameter name must be a valid identifier',
    'Template.draftDup': 'Draft selections contain duplicate parameter names or paths',
    'Template.draftPath': 'Selected JSON Pointer does not exist in schema or is invalid',
    'Template.draftInvalid': 'Generated template draft failed validateTemplate',
    'Template.submitLabel': 'Submit',
  },
}

let templateLocaleReady = false
function tTemplate(locale?: string): TranslateFn {
  if (!templateLocaleReady) {
    registerLocalePack(TEMPLATE_LOCALES)
    templateLocaleReady = true
  }
  return makeTranslator(locale)
}

const PARAM_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const PLACEHOLDER_EXPR_RE = /^\$param\.[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/
const PLACEHOLDER_GLOBAL_RE = /\{\{\s*(\$param(?:\.[A-Za-z_$][\w$]*)+)\s*\}\}/g

function paramTopKey(from: string): string {
  const idx = from.indexOf('.')
  return idx < 0 ? from : from.slice(0, idx)
}

function getByDottedPath(root: unknown, dotted: string): unknown {
  const parts = dotted.split('.')
  let cur: unknown = root
  for (const part of parts) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(part) || Number(part) >= cur.length) return undefined
      cur = cur[Number(part)]
    } else if (isPlainJsonObject(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, part)) return undefined
      cur = cur[part]
    } else {
      return undefined
    }
  }
  return cur
}

function paramPropsOf(paramsSpec: Record<string, unknown>): Record<string, unknown> {
  return isPlainJsonObject(paramsSpec.properties) ? paramsSpec.properties : {}
}

function scanSkeletonMarkers(value: unknown, pointer: string, props: Record<string, unknown>, push: (code: string, ptr: string, key: string, data?: Record<string, unknown>) => void): void {
  if (typeof value === 'string') {
    if (value.includes('${')) {
      if (/\$\{[^{}]*\$param\b[^{}]*\}/.test(value) || /\$\{\s*param\.[A-Za-z_$]/.test(value)) {
        push('TEMPLATE_PARAM_IN_EXPR_FORBIDDEN', pointer, 'Template.exprParam')
      }
    }
    if (value.includes('{{') || value.includes('}}')) {
      const matches = [...value.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)]
      for (const m of matches) {
        const expr = m[1].trim()
        if (!PLACEHOLDER_EXPR_RE.test(expr)) {
          push('TEMPLATE_PLACEHOLDER_SYNTAX_INVALID', pointer, 'Template.placeholderSyntax')
          continue
        }
        const top = expr.slice('$param.'.length).split('.')[0]
        if (!Object.prototype.hasOwnProperty.call(props, top)) {
          push('TEMPLATE_PLACEHOLDER_UNKNOWN_PARAM', pointer, 'Template.unknownParam')
        }
      }
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => scanSkeletonMarkers(item, joinJsonPointer(pointer, i), props, push))
    return
  }
  if (isPlainJsonObject(value)) {
    for (const k of Object.keys(value)) {
      scanSkeletonMarkers(value[k], joinJsonPointer(pointer, k), props, push)
    }
  }
}

export function validateTemplate(template: unknown, options?: { locale?: string }): TemplateValidationResult {
  const t = tTemplate(options?.locale)
  const diagnostics: TemplateDiagnostic[] = []
  const push = (code: string, jsonPointer: string, key: string, data?: Record<string, unknown>) => {
    diagnostics.push({ code, severity: 'error', jsonPointer, message: t(key, data) })
  }

  if (!isPlainJsonObject(template)) {
    push('TEMPLATE_FORMAT_INVALID', '', 'Template.format')
    return { valid: false, diagnostics }
  }
  if (template.apiVersion !== TEMPLATE_API_VERSION) push('TEMPLATE_API_VERSION_INVALID', '/apiVersion', 'Template.apiVersion', { expected: TEMPLATE_API_VERSION })
  if (template.kind !== TEMPLATE_KIND) push('TEMPLATE_KIND_INVALID', '/kind', 'Template.kind', { expected: TEMPLATE_KIND })

  const meta = template.metadata
  if (!isPlainJsonObject(meta) || typeof meta.name !== 'string' || !meta.name.trim() || typeof meta.version !== 'string' || !meta.version.trim()) {
    push('TEMPLATE_METADATA_INVALID', '/metadata', 'Template.metadata')
  }

  const spec = template.spec
  if (!isPlainJsonObject(spec)) {
    push('TEMPLATE_PARAMS_SCHEMA_INVALID', '/spec', 'Template.paramsSchema')
    return { valid: false, diagnostics: sortTemplateDiagnostics(diagnostics) }
  }

  const paramsSpec = spec.params
  if (!isPlainJsonObject(paramsSpec) || (paramsSpec.type !== undefined && paramsSpec.type !== 'object') || (paramsSpec.properties !== undefined && !isPlainJsonObject(paramsSpec.properties))) {
    push('TEMPLATE_PARAMS_SCHEMA_INVALID', '/spec/params', 'Template.paramsSchema')
  }
  const props = isPlainJsonObject(paramsSpec) ? paramPropsOf(paramsSpec) : {}
  for (const key of Object.keys(props)) {
    const def = props[key]
    const pPtr = joinJsonPointer('/spec/params/properties', key)
    if (!isPlainJsonObject(def)) {
      push('TEMPLATE_PARAMS_SCHEMA_INVALID', pPtr, 'Template.paramsSchema')
      continue
    }
    if (def.default !== undefined) {
      try {
        const errs = collectJsonSchemaErrorPointers(def.default, def)
        if (errs.length) push('TEMPLATE_PARAM_DEFAULT_INVALID', joinJsonPointer(pPtr, 'default'), 'Template.paramDefault')
      } catch {
        push('TEMPLATE_PARAM_DEFAULT_INVALID', joinJsonPointer(pPtr, 'default'), 'Template.paramDefault')
      }
    }
  }
  if (isPlainJsonObject(paramsSpec) && paramsSpec.required !== undefined) {
    if (!Array.isArray(paramsSpec.required) || paramsSpec.required.some((r) => typeof r !== 'string')) {
      push('TEMPLATE_PARAMS_SCHEMA_INVALID', '/spec/params/required', 'Template.paramsSchema')
    }
  }

  if (!isPlainJsonObject(spec.schema)) {
    push('TEMPLATE_SKELETON_INVALID', '/spec/schema', 'Template.skeleton')
  }

  const seenTargets = new Set<string>()
  if (spec.bindings !== undefined) {
    if (!Array.isArray(spec.bindings)) {
      push('TEMPLATE_BINDING_TARGET_INVALID', '/spec/bindings', 'Template.bindingTo')
    } else {
      spec.bindings.forEach((b, i) => {
        const base = `/spec/bindings/${i}`
        if (!isPlainJsonObject(b)) {
          push('TEMPLATE_BINDING_TARGET_INVALID', base, 'Template.bindingTo')
          return
        }
        const from = b.from
        if (typeof from !== 'string' || !from || !Object.prototype.hasOwnProperty.call(props, paramTopKey(from))) {
          push('TEMPLATE_BINDING_FROM_UNKNOWN', `${base}/from`, 'Template.bindingFrom')
        }
        const to = b.to
        if (typeof to !== 'string' || parseJsonPointer(to) === null) {
          push('TEMPLATE_BINDING_TARGET_INVALID', `${base}/to`, 'Template.bindingTo')
        } else if (seenTargets.has(to)) {
          push('TEMPLATE_BINDING_TARGET_DUPLICATE', `${base}/to`, 'Template.bindingDup')
        } else {
          seenTargets.add(to)
        }
        if (typeof b.transform !== 'string' || !(TEMPLATE_TRANSFORMS as readonly string[]).includes(b.transform)) {
          push('TEMPLATE_TRANSFORM_UNSUPPORTED', `${base}/transform`, 'Template.transform')
        }
      })
    }
  }

  const seenSlots = new Set<string>()
  if (spec.slots !== undefined) {
    if (!Array.isArray(spec.slots)) {
      push('TEMPLATE_SLOT_INVALID', '/spec/slots', 'Template.slotInvalid')
    } else {
      spec.slots.forEach((s, i) => {
        const base = `/spec/slots/${i}`
        if (!isPlainJsonObject(s)) {
          push('TEMPLATE_SLOT_INVALID', base, 'Template.slotInvalid')
          return
        }
        if (typeof s.name !== 'string' || !s.name || seenSlots.has(s.name)) {
          push('TEMPLATE_SLOT_NAME_INVALID', `${base}/name`, 'Template.slotName')
        } else {
          seenSlots.add(s.name)
        }
        if (typeof s.path !== 'string' || !s.path || parseJsonPointer(s.path) === null) {
          push('TEMPLATE_SLOT_PATH_INVALID', `${base}/path`, 'Template.slotPath')
        }
        if (typeof s.mode !== 'string' || !(TEMPLATE_SLOT_MODES as readonly string[]).includes(s.mode)) {
          push('TEMPLATE_SLOT_MODE_UNSUPPORTED', `${base}/mode`, 'Template.slotMode')
        }
        if (s.acceptTypes !== undefined && (!Array.isArray(s.acceptTypes) || s.acceptTypes.some((a) => typeof a !== 'string' || !a))) {
          push('TEMPLATE_SLOT_INVALID', `${base}/acceptTypes`, 'Template.slotInvalid')
        }
        const minOk = s.minItems === undefined || (typeof s.minItems === 'number' && Number.isInteger(s.minItems) && s.minItems >= 0)
        const maxOk = s.maxItems === undefined || (typeof s.maxItems === 'number' && Number.isInteger(s.maxItems) && s.maxItems >= 0)
        if (!minOk || !maxOk || (typeof s.minItems === 'number' && typeof s.maxItems === 'number' && s.minItems > s.maxItems)) {
          push('TEMPLATE_SLOT_CARDINALITY_INVALID', base, 'Template.cardinality')
        }
      })
    }
  }

  if (spec.requirements !== undefined) {
    const req = spec.requirements
    if (!isPlainJsonObject(req)) {
      push('TEMPLATE_REQUIREMENT_INVALID', '/spec/requirements', 'Template.requirementInvalid')
    } else {
      if (req.renderers !== undefined && (!Array.isArray(req.renderers) || req.renderers.some((r) => typeof r !== 'string'))) {
        push('TEMPLATE_REQUIREMENT_INVALID', '/spec/requirements/renderers', 'Template.requirementInvalid')
      }
      if (req.operationsFromParams !== undefined) {
        if (!Array.isArray(req.operationsFromParams) || req.operationsFromParams.some((r) => typeof r !== 'string')) {
          push('TEMPLATE_REQUIREMENT_INVALID', '/spec/requirements/operationsFromParams', 'Template.requirementInvalid')
        } else {
          for (const pName of req.operationsFromParams) {
            if (!Object.prototype.hasOwnProperty.call(props, pName)) {
              push('TEMPLATE_REQUIREMENT_PARAM_UNKNOWN', '/spec/requirements/operationsFromParams', 'Template.requirementParam')
            }
          }
        }
      }
    }
  }

  if (isPlainJsonObject(spec.schema)) {
    scanSkeletonMarkers(spec.schema, '', props, push)
  }

  return { valid: diagnostics.every((d) => d.severity !== 'error'), diagnostics: sortTemplateDiagnostics(diagnostics) }
}

function sortTemplateDiagnostics(list: TemplateDiagnostic[]): TemplateDiagnostic[] {
  return [...list].sort((a, b) => {
    if (a.jsonPointer !== b.jsonPointer) return a.jsonPointer < b.jsonPointer ? -1 : 1
    if (a.code !== b.code) return a.code < b.code ? -1 : 1
    return 0
  })
}

type TransformOutcome = { ok: true; value: unknown } | { ok: false }

function applyTransformValue(transform: TemplateTransform, value: unknown): TransformOutcome {
  try {
    switch (transform) {
      case 'literal':
        return { ok: true, value: cloneJsonValue(value) }
      case 'text':
        return {
          ok: true,
          value: typeof value === 'string' ? value : isPlainJsonObject(value) || Array.isArray(value) ? JSON.stringify(value) : String(value),
        }
      case 'operationApi': {
        if (typeof value !== 'string') return { ok: false }
        const v = value.trim()
        if (!v || /\s/.test(v) || /[{}]/.test(v)) return { ok: false }
        return { ok: true, value: { operation: v } }
      }
      case 'urlApi': {
        if (typeof value !== 'string') return { ok: false }
        const v = value.trim()
        if (!v || /^(?:javascript|data)\s*:/i.test(v)) return { ok: false }
        return { ok: true, value: { url: value } }
      }
      case 'columns': {
        if (!Array.isArray(value)) return { ok: false }
        const out: unknown[] = []
        for (const item of value) {
          if (typeof item === 'string' && item) out.push({ name: item, label: item })
          else if (isPlainJsonObject(item)) out.push(cloneJsonValue(item))
          else return { ok: false }
        }
        return { ok: true, value: out }
      }
      default:
        return { ok: false }
    }
  } catch {
    return { ok: false }
  }
}

function failure(code: string, jsonPointer: string, message: string, diagnostics: TemplateDiagnostic[]): InstantiateTemplateResult {
  return { ok: false, code, jsonPointer, message, diagnostics }
}

function singleDiagnostic(code: string, jsonPointer: string, message: string): TemplateDiagnostic[] {
  return [{ code, severity: 'error', jsonPointer, message }]
}

function checkSlotItemsTypes(items: unknown[], acceptTypes: string[] | undefined): boolean {
  if (!acceptTypes) return true
  const allowed = acceptTypes.map((a) => a.toLowerCase())
  return items.every((item) => isPlainJsonObject(item) && typeof item.type === 'string' && allowed.includes(item.type.toLowerCase()))
}

function writeExistingOrAdd(doc: SchemaObject, path: string, value: unknown): { ok: true; schema: SchemaObject } | { ok: false; code: string; message: string; jsonPointer: string } {
  const op = hasJsonPointer(doc, path) ? 'replace' : 'add'
  const res = applySchemaPatch(doc, { operations: [{ op, path, value }] })
  if (!res.ok) return { ok: false, code: res.code, message: res.message, jsonPointer: res.jsonPointer }
  return { ok: true, schema: res.schema }
}

function collectSchemaTypes(schema: unknown): string[] {
  const types = new Set<string>()
  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (isPlainJsonObject(node)) {
      if (typeof node.type === 'string' && node.type) types.add(node.type)
      for (const k of Object.keys(node)) walk(node[k])
    }
  }
  walk(schema)
  return [...types].sort()
}

export function instantiateSchemaTemplate(
  template: unknown,
  params?: Record<string, unknown>,
  options?: InstantiateTemplateOptions,
): InstantiateTemplateResult {
  const locale = options?.locale
  const t = tTemplate(locale)
  const vt = validateTemplate(template, { locale })
  if (!vt.valid) {
    const first = vt.diagnostics[0]
    return failure(first?.code ?? 'TEMPLATE_INVALID', first?.jsonPointer ?? '', first?.message ?? 'Template is invalid', vt.diagnostics)
  }
  const tpl = template as UiTemplate
  if (params !== undefined && params !== null && !isPlainJsonObject(params)) {
    const d = singleDiagnostic('TEMPLATE_PARAMS_INVALID', '/params', t('Template.paramsInvalid'))
    return failure('TEMPLATE_PARAMS_INVALID', '/params', d[0].message, d)
  }

  let resolvedParams: Record<string, unknown>
  try {
    resolvedParams = cloneJsonValue(isPlainJsonObject(params) ? params : {})
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    const d = singleDiagnostic('TEMPLATE_PARAMS_INVALID', '/params', msg)
    return failure('TEMPLATE_PARAMS_INVALID', '/params', msg, d)
  }
  const paramsSpec = tpl.spec.params
  const props = paramPropsOf(paramsSpec)
  for (const key of Object.keys(props)) {
    const def = props[key]
    if (resolvedParams[key] === undefined && isPlainJsonObject(def) && def.default !== undefined) {
      resolvedParams[key] = cloneJsonValue(def.default)
    }
  }
  const paramErrors = collectJsonSchemaErrorPointers(resolvedParams, paramsSpec, '', { requiredAtChild: true })
  if (paramErrors.length) {
    const diagnostics: TemplateDiagnostic[] = paramErrors.map((ptr) => {
      const jsonPointer = ptr === '' ? '/params' : `/params${ptr}`
      return { code: 'TEMPLATE_PARAMS_INVALID', severity: 'error', jsonPointer, message: `${t('Template.paramsInvalid')}: ${jsonPointer}` }
    })
    return failure('TEMPLATE_PARAMS_INVALID', diagnostics[0].jsonPointer, diagnostics[0].message, diagnostics)
  }

  let working = cloneJsonValue(tpl.spec.schema)
  const slots = tpl.spec.slots ?? []
  const appliedSlotPaths: string[] = []

  for (const slot of slots) {
    const slotPathPtr = `/slots/${escapeJsonPointerToken(slot.name)}`
    if (!hasJsonPointer(working, slot.path)) {
      const d = singleDiagnostic('TEMPLATE_SLOT_INVALID', slot.path, `${t('Template.slotInvalid')}: ${slot.name} target missing`)
      return failure('TEMPLATE_SLOT_INVALID', slot.path, d[0].message, d)
    }
    const slotValues = options?.slotValues && isPlainJsonObject(options.slotValues) ? options.slotValues : undefined
    const hasExplicitSlot = slotValues !== undefined && Object.prototype.hasOwnProperty.call(slotValues, slot.name)
    const rawSlotValue = hasExplicitSlot ? slotValues![slot.name] : resolvedParams[slot.name]
    if (rawSlotValue === undefined) continue

    let newValue: unknown
    let invalid = false
    if (slot.mode === 'appendItems' || slot.mode === 'replaceItems') {
      if (!Array.isArray(rawSlotValue)) invalid = true
      else {
        if (slot.minItems !== undefined && rawSlotValue.length < slot.minItems) invalid = true
        if (slot.maxItems !== undefined && rawSlotValue.length > slot.maxItems) invalid = true
        if (!checkSlotItemsTypes(rawSlotValue, slot.acceptTypes)) invalid = true
        if (!slot.acceptTypes && Object.prototype.hasOwnProperty.call(props, slot.name)) {
          const pDef = props[slot.name]
          if (isPlainJsonObject(pDef) && collectJsonSchemaErrorPointers(rawSlotValue, pDef).length) invalid = true
        }
        if (!invalid) {
          if (slot.mode === 'appendItems') {
            const cur = readJsonPointer(working, slot.path)
            if (!Array.isArray(cur)) invalid = true
            else newValue = cloneJsonValue([...cur, ...rawSlotValue])
          } else {
            newValue = cloneJsonValue(rawSlotValue)
          }
        }
      }
    } else if (slot.mode === 'set') {
      if (slot.acceptTypes) {
        const items = Array.isArray(rawSlotValue) ? rawSlotValue : [rawSlotValue]
        if (!checkSlotItemsTypes(items, slot.acceptTypes)) invalid = true
      }
      if (!invalid) newValue = cloneJsonValue(rawSlotValue)
    } else if (slot.mode === 'merge') {
      const cur = readJsonPointer(working, slot.path)
      if (!isPlainJsonObject(rawSlotValue) || !isPlainJsonObject(cur)) invalid = true
      else {
        const merged = { ...cloneJsonValue(cur), ...cloneJsonValue(rawSlotValue) } as Record<string, unknown>
        newValue = merged
      }
    }

    if (invalid) {
      const d = singleDiagnostic('TEMPLATE_SLOT_INVALID', slotPathPtr, `${t('Template.slotInvalid')}: ${slot.name}`)
      return failure('TEMPLATE_SLOT_INVALID', slotPathPtr, d[0].message, d)
    }
    const written = applySchemaPatch(working, { operations: [{ op: 'replace', path: slot.path, value: newValue }] })
    if (!written.ok) {
      const d = singleDiagnostic('TEMPLATE_SLOT_INVALID', slot.path, written.message)
      return failure('TEMPLATE_SLOT_INVALID', slot.path, written.message, d)
    }
    working = written.schema
    appliedSlotPaths.push(slot.path)
  }

  const bindings = tpl.spec.bindings ?? []
  const pendingBindings: string[] = []
  for (const binding of bindings) {
    const val = getByDottedPath(resolvedParams, binding.from)
    if (val === undefined) {
      pendingBindings.push(binding.from)
      continue
    }
    const transformed = applyTransformValue(binding.transform, val)
    if (!transformed.ok) {
      const jsonPointer = `/params/${escapeJsonPointerToken(paramTopKey(binding.from))}`
      const d = singleDiagnostic('TEMPLATE_BINDING_INVALID', jsonPointer, `${t('Template.bindingInvalid')}: ${binding.from}`)
      return failure('TEMPLATE_BINDING_INVALID', jsonPointer, d[0].message, d)
    }
    const written = writeExistingOrAdd(working, binding.to, transformed.value)
    if (!written.ok) {
      const jsonPointer = binding.to || `/${escapeJsonPointerToken(binding.to)}`
      const d = singleDiagnostic('TEMPLATE_BINDING_INVALID', jsonPointer, written.message)
      return failure('TEMPLATE_BINDING_INVALID', jsonPointer, written.message, d)
    }
    working = written.schema
  }

  const unresolvedPointers: string[] = []
  const walkPlaceholders = (node: unknown, pointer: string, parent: Record<string, unknown> | unknown[] | null, key: string | number | null): void => {
    if (typeof node === 'string') {
      if (!node.includes('{{') && !node.includes('}}')) return
      const replaced = node.replace(PLACEHOLDER_GLOBAL_RE, (whole, expr: string) => {
        const val = getByDottedPath(resolvedParams, expr.slice('$param.'.length))
        if (val === undefined || val === null) return whole
        if (typeof val === 'string') return val
        if (typeof val === 'number' || typeof val === 'boolean') return String(val)
        try {
          return JSON.stringify(val)
        } catch {
          return whole
        }
      })
      if (replaced.includes('{{') || replaced.includes('}}')) {
        unresolvedPointers.push(pointer || '/')
        return
      }
      if (parent && key !== null) {
        if (Array.isArray(parent)) (parent as unknown[])[key as number] = replaced
        else (parent as Record<string, unknown>)[key as string] = replaced
      } else if (!parent) {
        // 根字符串不会成为普通 Schema 根
      }
      return
    }
    if (Array.isArray(node)) {
      node.forEach((item, i) => walkPlaceholders(item, joinJsonPointer(pointer, i), node, i))
      return
    }
    if (isPlainJsonObject(node)) {
      for (const k of Object.keys(node)) {
        walkPlaceholders(node[k], joinJsonPointer(pointer, k), node, k)
      }
    }
  }
  walkPlaceholders(working, '', null, null)

  if (unresolvedPointers.length) {
    unresolvedPointers.sort()
    const jsonPointer = unresolvedPointers[0] === '/' ? '' : unresolvedPointers[0]
    const d = singleDiagnostic('TEMPLATE_PLACEHOLDER_UNRESOLVED', jsonPointer, t('Template.placeholderUnresolved'))
    return failure('TEMPLATE_PLACEHOLDER_UNRESOLVED', jsonPointer, d[0].message, d)
  }

  const reqCfg = tpl.spec.requirements
  const renderers = Array.isArray(reqCfg?.renderers) ? [...reqCfg.renderers] : collectSchemaTypes(working)
  const opsFromParams = Array.isArray(reqCfg?.operationsFromParams) ? reqCfg.operationsFromParams : []
  const missingOperations: string[] = []
  for (const name of opsFromParams) {
    const v = resolvedParams[name]
    if (!(typeof v === 'string' && v.trim().length > 0) && !missingOperations.includes(name)) missingOperations.push(name)
  }

  const rawSourceMap: Record<string, string> = { '': '' }
  for (const p of appliedSlotPaths) rawSourceMap[p] = p
  for (const b of bindings) rawSourceMap[b.to] = b.to

  return {
    ok: true,
    schema: cloneJsonValue(working),
    sourceMap: cloneJsonValue(rawSourceMap),
    requirements: { renderers: cloneJsonValue(renderers), missingOperations: cloneJsonValue(missingOperations) },
    pendingBindings: [...new Set(pendingBindings)].sort(),
  }
}

function inferJsonType(value: unknown): string {
  if (typeof value === 'string') return 'string'
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  if (Array.isArray(value)) return 'array'
  return 'object'
}

function slugifyName(input: string): string {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9一-龥]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'ui-template'
}

function draftFail(code: string, jsonPointer: string, message: string, locale?: string): CreateTemplateDraftResult {
  return { ok: false, code, jsonPointer, message, diagnostics: singleDiagnostic(code, jsonPointer, message || tTemplate(locale)('Template.draftInvalid')) }
}

export function createTemplateDraft(
  schema: SchemaObject,
  optionsOrSelections: CreateTemplateDraftOptions | TemplateDraftSelection[],
): CreateTemplateDraftResult {
  const t = tTemplate()
  if (!isPlainJsonObject(schema)) return draftFail('TEMPLATE_DRAFT_SCHEMA_INVALID', '', t('Template.skeleton'))

  const options: CreateTemplateDraftOptions = Array.isArray(optionsOrSelections)
    ? {
        name: typeof schema.name === 'string' && schema.name ? slugifyName(schema.name) : typeof schema.title === 'string' ? slugifyName(schema.title) : 'ui-template',
        selections: optionsOrSelections,
      }
    : (optionsOrSelections || ({ name: 'ui-template', selections: [] } as CreateTemplateDraftOptions))

  if (!Array.isArray(options.selections) || !options.selections.length) {
    return draftFail('TEMPLATE_DRAFT_SELECTIONS_INVALID', '/selections', t('Template.draftSelections'))
  }
  if (typeof options.name !== 'string' || !options.name.trim()) {
    return draftFail('TEMPLATE_DRAFT_INVALID', '/metadata/name', t('Template.metadata'))
  }

  let working = cloneJsonValue(schema)
  const properties: Record<string, unknown> = {}
  const required: string[] = []
  const bindings: TemplateBinding[] = []
  const seenNames = new Set<string>()
  const seenPaths = new Set<string>()

  for (let i = 0; i < options.selections.length; i++) {
    const sel = options.selections[i]
    const basePtr = `/selections/${i}`
    if (!sel || typeof sel !== 'object' || typeof sel.name !== 'string' || !PARAM_IDENT_RE.test(sel.name)) {
      return draftFail('TEMPLATE_DRAFT_NAME_INVALID', `${basePtr}/name`, t('Template.draftName'))
    }
    if (seenNames.has(sel.name) || seenPaths.has(sel.path)) {
      return draftFail('TEMPLATE_DRAFT_SELECTION_DUPLICATE', basePtr, t('Template.draftDup'))
    }
    if (typeof sel.path !== 'string' || parseJsonPointer(sel.path) === null || !hasJsonPointer(schema, sel.path)) {
      return draftFail('TEMPLATE_DRAFT_PATH_NOT_FOUND', sel.path || `${basePtr}/path`, t('Template.draftPath'))
    }
    const transform = sel.transform ?? 'literal'
    if (!(TEMPLATE_TRANSFORMS as readonly string[]).includes(transform)) {
      return draftFail('TEMPLATE_TRANSFORM_UNSUPPORTED', `${basePtr}/transform`, t('Template.transform'))
    }
    const original = readJsonPointer(schema, sel.path)
    let paramDefault: unknown = original
    if (transform === 'operationApi' && isPlainJsonObject(original) && typeof original.operation === 'string') {
      paramDefault = original.operation
    } else if (transform === 'urlApi' && isPlainJsonObject(original) && typeof original.url === 'string') {
      paramDefault = original.url
    } else if (transform === 'text') {
      paramDefault = typeof original === 'string' ? original : JSON.stringify(original) ?? String(original)
    }
    let clonedDefault: unknown
    try {
      clonedDefault = cloneJsonValue(paramDefault)
    } catch (error) {
      return draftFail('TEMPLATE_DRAFT_INVALID', `${basePtr}/path`, error instanceof Error ? error.message : String(error))
    }
    const paramType = sel.type ?? inferJsonType(clonedDefault)
    const paramDef: Record<string, unknown> = { type: paramType, default: clonedDefault }
    if (typeof sel.title === 'string' && sel.title) paramDef.title = sel.title
    properties[sel.name] = paramDef
    if (sel.required !== false) required.push(sel.name)

    const skeletonVal = applyTransformValue(transform, clonedDefault)
    if (!skeletonVal.ok) {
      return draftFail('TEMPLATE_DRAFT_INVALID', sel.path || basePtr, t('Template.bindingInvalid'))
    }
    const written = writeExistingOrAdd(working, sel.path, skeletonVal.value)
    if (!written.ok) return draftFail('TEMPLATE_DRAFT_INVALID', sel.path || basePtr, written.message)

    seenNames.add(sel.name)
    seenPaths.add(sel.path)
    bindings.push({ from: sel.name, to: sel.path, transform })
  }

  const paramsSpec: Record<string, unknown> = { type: 'object', properties }
  if (required.length) paramsSpec.required = [...new Set(required)]

  const slots = options.slots ? cloneJsonValue(options.slots) : undefined
  if (slots) {
    for (const s of slots) {
      if (!s || typeof s.path !== 'string' || !hasJsonPointer(working, s.path)) {
        return draftFail('TEMPLATE_DRAFT_PATH_NOT_FOUND', s?.path || '/slots', t('Template.draftPath'))
      }
    }
  }

  const metadata: Record<string, unknown> = { name: options.name, version: options.version ?? '1.0.0' }
  if (options.title !== undefined) metadata.title = options.title
  if (options.category !== undefined) metadata.category = options.category
  if (options.tags !== undefined) metadata.tags = cloneJsonValue(options.tags)

  const rawSpec: Record<string, unknown> = {
    params: paramsSpec,
    bindings,
    schema: working,
    requirements: { renderers: collectSchemaTypes(working) },
  }
  if (slots) rawSpec.slots = slots

  const candidate = cloneJsonValue({
    apiVersion: TEMPLATE_API_VERSION,
    kind: TEMPLATE_KIND,
    metadata,
    spec: rawSpec,
  }) as unknown as UiTemplate
  const vt = validateTemplate(candidate)
  if (!vt.valid) {
    const first = vt.diagnostics[0]
    return {
      ok: false,
      code: 'TEMPLATE_DRAFT_INVALID',
      jsonPointer: first?.jsonPointer ?? '',
      message: first?.message ?? t('Template.draftInvalid'),
      diagnostics: vt.diagnostics,
    }
  }
  return { ok: true, template: candidate }
}

function mapParamField(name: string, def: Record<string, unknown>, required: boolean, pathPrefix = ''): SchemaObject {
  const label = typeof def.title === 'string' && def.title ? def.title : name
  const fullName = pathPrefix ? `${pathPrefix}.${name}` : name
  const item: SchemaObject = { type: 'input-text', name: fullName, label }
  if (required) item.required = true
  if (typeof def.placeholder === 'string' && def.placeholder) item.placeholder = def.placeholder

  if (Array.isArray(def.enum) && def.enum.length) {
    item.type = 'select'
    item.options = def.enum.map((v) => ({ label: typeof v === 'string' ? v : JSON.stringify(v), value: cloneJsonValue(v) }))
    return item
  }
  switch (def.type) {
    case 'boolean':
      item.type = 'switch'
      return item
    case 'number':
    case 'integer':
      item.type = 'input-number'
      if (typeof def.minimum === 'number') item.min = def.minimum
      if (typeof def.maximum === 'number') item.max = def.maximum
      if (def.type === 'integer') item.precision = 0
      return item
    case 'string':
      item.type = def.format === 'textarea' ? 'textarea' : 'input-text'
      return item
    case 'array': {
      const itemsDef = isPlainJsonObject(def.items) ? def.items : {}
      if (Array.isArray(itemsDef.enum) && itemsDef.enum.length) {
        item.type = 'select'
        item.multiple = true
        item.options = itemsDef.enum.map((v) => ({ label: typeof v === 'string' ? v : JSON.stringify(v), value: cloneJsonValue(v) }))
        return item
      }
      if (itemsDef.type === 'string') {
        item.type = 'input-tag'
        return item
      }
      item.type = 'input-array'
      const subRequired = new Set(Array.isArray(itemsDef.required) ? itemsDef.required.map(String) : [])
      const subProps = isPlainJsonObject(itemsDef.properties) ? itemsDef.properties : {}
      const subFields = Object.entries(subProps)
        .filter((entry): entry is [string, Record<string, unknown>] => isPlainJsonObject(entry[1]))
        .map(([subKey, subDef]) => {
          const f = mapParamField(subKey, subDef, subRequired.has(subKey))
          delete f.required
          return f
        })
      item.items = subFields.length ? subFields : [mapParamField('value', itemsDef, false)]
      return item
    }
    case 'object': {
      if (isPlainJsonObject(def.properties)) {
        const subRequired = new Set(Array.isArray(def.required) ? def.required.map(String) : [])
        const body = Object.entries(def.properties)
          .filter((entry): entry is [string, Record<string, unknown>] => isPlainJsonObject(entry[1]))
          .map(([subKey, subDef]) => mapParamField(subKey, subDef, subRequired.has(subKey), fullName))
        const fieldset: SchemaObject = { type: 'fieldset', name: fullName, title: label, body }
        return fieldset
      }
      item.type = 'textarea'
      item.rows = 3
      return item
    }
    default:
      item.type = 'input-text'
      return item
  }
}

export function paramsToFormSchema(
  paramsSchemaOrTemplate: Record<string, unknown> | UiTemplate,
  options?: ParamsToFormSchemaOptions,
): SchemaObject {
  let paramsDef: unknown = paramsSchemaOrTemplate
  if (isPlainJsonObject(paramsSchemaOrTemplate) && paramsSchemaOrTemplate.kind === TEMPLATE_KIND && isPlainJsonObject(paramsSchemaOrTemplate.spec)) {
    paramsDef = (paramsSchemaOrTemplate.spec as Record<string, unknown>).params
  }
  if (!isPlainJsonObject(paramsDef)) return cloneJsonValue({ type: 'form', body: [], actions: [] })

  const props = paramPropsOf(paramsDef)
  const requiredSet = new Set(Array.isArray(paramsDef.required) ? paramsDef.required.map(String) : [])
  const data: Record<string, unknown> = {}
  const body: SchemaObject[] = []

  for (const key of Object.keys(props)) {
    const def = props[key]
    if (!isPlainJsonObject(def)) continue
    if (def.default !== undefined) data[key] = cloneJsonValue(def.default)
    body.push(mapParamField(key, def, requiredSet.has(key)))
  }

  const form: Record<string, unknown> = { type: 'form', data, body }
  if (options?.title !== undefined) form.title = options.title
  if (options?.labelWidth !== undefined) form.labelWidth = options.labelWidth
  if (options?.showSubmit) {
    form.actions = [{ type: 'submit', label: options.submitLabel || tTemplate(options.locale)('Template.submitLabel'), primary: true }]
  } else {
    form.actions = []
  }
  return cloneJsonValue(form) as SchemaObject
}

function canonicalJson(value: unknown): string {
  if (value === null) return 'null'
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Non-finite number cannot be hashed as canonical JSON')
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined || typeof v === 'function' ? 'null' : canonicalJson(v))).join(',')}]`
  }
  if (isPlainJsonObject(value)) {
    const keys = Object.keys(value)
      .filter((k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && value[k] !== undefined && typeof value[k] !== 'function' && typeof value[k] !== 'symbol')
      .sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`
  }
  throw new Error('Unsupported value in canonical JSON')
}

function fnv1a32(text: string, seed: number): string {
  let h = seed >>> 0
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** 规范化 JSON（对象键按码元排序、剔除 undefined/函数）后的 64 位纯 JS 双 FNV-1a 十六进制摘要，浏览器与 Node 通用。 */
export function computeSchemaHash(schema: unknown): string {
  const canon = canonicalJson(schema)
  return `${fnv1a32(canon, 0x811c9dc5)}${fnv1a32(canon, 0x9e3779b9)}`
}

function diffJsonPointers(a: unknown, b: unknown, pointer: string, out: string[]): void {
  if (deepEqualJson(a, b)) return
  if (isPlainJsonObject(a) && isPlainJsonObject(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
    for (const k of keys) diffJsonPointers(a[k], b[k], joinJsonPointer(pointer, k), out)
    return
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const max = Math.max(a.length, b.length)
    for (let i = 0; i < max; i++) diffJsonPointers(a[i], b[i], joinJsonPointer(pointer, i), out)
    return
  }
  out.push(pointer || '')
}

/**
 * 模板实例化防覆盖判定：对比宿主记录的 `baseSchemaHash` 与当前页面 Schema 哈希。
 * 未被手工改动（哈希一致）或显式 `forceReset` 时 `canApply: true`；否则 `canApply: false` 并给出当前与新产物的变更指针。
 */
export function evaluateTemplateUpdate(
  currentSchema: SchemaObject,
  baseSchemaHash: string,
  nextSchema: SchemaObject,
  options?: { forceReset?: boolean },
): TemplateOverwriteCheck {
  const currentSchemaHash = computeSchemaHash(currentSchema)
  const nextSchemaHash = computeSchemaHash(nextSchema)
  const modifiedByHuman = currentSchemaHash !== baseSchemaHash
  const changedPaths: string[] = []
  diffJsonPointers(currentSchema, nextSchema, '', changedPaths)
  changedPaths.sort()
  return {
    modifiedByHuman,
    canApply: !modifiedByHuman || options?.forceReset === true,
    baseSchemaHash,
    currentSchemaHash,
    nextSchemaHash,
    changedPaths,
  }
}
