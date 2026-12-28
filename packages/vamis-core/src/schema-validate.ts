import { getFilters, parse, Evaluator as FormulaEvaluator } from '@maxid-open/vamis-formula'
import type { PlainObject, RendererEnv, SchemaObject } from './types'
import type { BlockContract } from './block-types'
import { registerLocalePack, makeTranslator, type TranslateFn } from './locale'
import { getAction, listActionTypes } from './actions/registry'
import { resolveLocalActionHandler } from './actions/invoke'
import './actions/run'

export interface ValidationDiagnostic {
  code: string
  severity: 'error' | 'warning'
  jsonPointer: string
  message: string
  suggestions?: string[]
}

export interface SchemaValidationResult {
  valid: boolean
  diagnostics: ValidationDiagnostic[]
}

export type SchemaValidationRule = (schema: SchemaObject, context: SchemaValidationContext) => ValidationDiagnostic[]

export interface SchemaValidationContext {
  availableTypes: Iterable<string>
  contracts?: Record<string, BlockContract | Record<string, unknown>>
  availableOperations?: Iterable<string>
  customActionTypes?: Iterable<string>
  availableEnvCapabilities?: string[]
  availableEvents?: Record<string, Iterable<string>>
  checkExpressions?: 'syntax' | 'strict'
  strictFunctions?: boolean
  trusted?: boolean
  locale?: string
  env?: RendererEnv
  extraRules?: SchemaValidationRule[]
}

const SCHEMA_OPS_LOCALES = {
  'zh-CN': {
    'SchemaValidate.unknownType': '未注册的渲染器类型 {{type}}',
    'SchemaValidate.blockProps': '字段配置不符合 propsSchema 约束',
    'SchemaValidate.slotType': '插槽 {{slot}} 不接受组件类型 {{type}}',
    'SchemaValidate.slotCount': '插槽 {{slot}} 子节点数量超出基数限制',
    'SchemaValidate.mixedApi': '同一接口配置不能同时声明 url 与 operation',
    'SchemaValidate.unknownOperation': '宿主未登记的 operation：{{operation}}',
    'SchemaValidate.unknownEvent': '组件类型 {{type}} 未声明事件 {{event}}',
    'SchemaValidate.unknownActionType': '未识别的 actionType：{{actionType}}',
    'SchemaValidate.missingComponentId': '动作 componentId 在文档内找不到对应组件：{{id}}',
    'SchemaValidate.missingTarget': '动作 target 在文档内未匹配到同名组件（若为动态名可忽略）：{{target}}',
    'SchemaValidate.envCapability': '当前环境缺少区块所需能力：{{capability}}',
    'SchemaValidate.unsafeUrl': '不允许的 URL 协议（javascript:/data:）',
    'SchemaValidate.unsafeScript': '非受信模式下禁止字符串脚本配置（trusted 未开启）',
    'SchemaValidate.exprSyntax': '表达式语法错误：{{reason}}',
    'SchemaValidate.exprUnclosed': '模板中存在未闭合的 ${ 插值',
    'SchemaValidate.unknownFormulaFn': '未识别的公式函数（可能由运行时扩展）：{{fn}}',
    'SchemaValidate.extraRuleError': '宿主自定义校验规则执行异常：{{reason}}',
  },
  'en-US': {
    'SchemaValidate.unknownType': 'Unknown renderer type {{type}}',
    'SchemaValidate.blockProps': 'Block props do not satisfy propsSchema',
    'SchemaValidate.slotType': 'Slot {{slot}} does not accept component type {{type}}',
    'SchemaValidate.slotCount': 'Slot {{slot}} item count violates cardinality limit',
    'SchemaValidate.mixedApi': 'API config cannot declare both url and operation',
    'SchemaValidate.unknownOperation': 'Operation is not registered in host: {{operation}}',
    'SchemaValidate.unknownEvent': 'Component type {{type}} does not declare event {{event}}',
    'SchemaValidate.unknownActionType': 'Unknown actionType: {{actionType}}',
    'SchemaValidate.missingComponentId': 'componentId not found in document: {{id}}',
    'SchemaValidate.missingTarget': 'target does not match a component name in document (ignore if dynamic): {{target}}',
    'SchemaValidate.envCapability': 'Required environment capability is missing: {{capability}}',
    'SchemaValidate.unsafeUrl': 'Unsafe URL scheme (javascript:/data:) is not allowed',
    'SchemaValidate.unsafeScript': 'String script config is forbidden when trusted is not enabled',
    'SchemaValidate.exprSyntax': 'Expression syntax error: {{reason}}',
    'SchemaValidate.exprUnclosed': 'Unclosed ${ interpolation in template',
    'SchemaValidate.unknownFormulaFn': 'Unknown formula function (may be provided at runtime): {{fn}}',
    'SchemaValidate.extraRuleError': 'Host extra validation rule threw an error: {{reason}}',
  },
}

let localePackReady = false
function ensureLocalePack(): void {
  if (localePackReady) return
  registerLocalePack(SCHEMA_OPS_LOCALES)
  localePackReady = true
}

/** 通用 JSON Pointer 转义（RFC 6901）。 */
function escapePointerToken(token: string | number): string {
  return String(token).replace(/~/g, '~0').replace(/\//g, '~1')
}

function joinPointer(base: string, token: string | number): string {
  return `${base}/${escapePointerToken(token)}`
}

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => deepEqual(item, b[i]))
  }
  if (isPlainRecord(a) && isPlainRecord(b)) {
    const ka = Object.keys(a), kb = Object.keys(b)
    return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]))
  }
  return false
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    const curr = [i]
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[n]
}

function suggest(input: string, candidates: Iterable<string>, limit = 3): string[] | undefined {
  const src = String(input || '').toLowerCase()
  if (!src) return undefined
  const scored: Array<{ name: string; dist: number }> = []
  const seen = new Set<string>()
  for (const c of candidates) {
    const name = String(c)
    if (!name || seen.has(name)) continue
    seen.add(name)
    const dist = levenshtein(src, name.toLowerCase())
    if (dist <= Math.max(2, Math.floor(src.length * 0.4))) scored.push({ name, dist })
  }
  scored.sort((a, b) => (a.dist - b.dist) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  if (scored.length) return scored.slice(0, limit).map((s) => s.name)
  // 距离过远（如模型幻觉出完全不同的事件名）时回退给出前几个合法候选，仍对模型有修正指引
  return [...seen].sort().slice(0, limit)
}

function isBlockContract(value: unknown): value is BlockContract {
  return isPlainRecord(value) && value.protocol === 1 && typeof value.type === 'string' && isPlainRecord(value.propsSchema)
}

function matchesJsonType(value: unknown, type: string): boolean {
  switch (type) {
    case 'object': return isPlainRecord(value)
    case 'array': return Array.isArray(value)
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'null': return value === null
    default: return true
  }
}

/** JSON Schema 2020-12 常用子集校验（与 instancePath 语义一致：required/minItems 报在容器，字段值错误报在字段）。 */
function validateJsonValue(
  value: unknown,
  schemaDef: Record<string, unknown>,
  pointer: string,
  onError: (pointer: string) => void,
): void {
  if (Array.isArray(schemaDef.enum) && !schemaDef.enum.some((item) => deepEqual(item, value))) {
    onError(pointer)
    return
  }
  if ('const' in schemaDef && !deepEqual(schemaDef.const, value)) {
    onError(pointer)
    return
  }
  const rawType = schemaDef.type
  if (rawType !== undefined) {
    const types = Array.isArray(rawType) ? rawType.map(String) : [String(rawType)]
    if (!types.some((t) => matchesJsonType(value, t))) {
      onError(pointer)
      return
    }
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (typeof schemaDef.minimum === 'number' && value < schemaDef.minimum) onError(pointer)
    if (typeof schemaDef.maximum === 'number' && value > schemaDef.maximum) onError(pointer)
  }
  if (typeof value === 'string') {
    if (typeof schemaDef.minLength === 'number' && value.length < schemaDef.minLength) onError(pointer)
    if (typeof schemaDef.maxLength === 'number' && value.length > schemaDef.maxLength) onError(pointer)
  }
  if (Array.isArray(value)) {
    if (typeof schemaDef.minItems === 'number' && value.length < schemaDef.minItems) onError(pointer)
    if (typeof schemaDef.maxItems === 'number' && value.length > schemaDef.maxItems) onError(pointer)
    if (isPlainRecord(schemaDef.items)) {
      value.forEach((item, i) => validateJsonValue(item, schemaDef.items as Record<string, unknown>, joinPointer(pointer, i), onError))
    }
  }
  if (isPlainRecord(value)) {
    if (Array.isArray(schemaDef.required)) {
      for (const req of schemaDef.required) {
        const key = String(req)
        if (!Object.prototype.hasOwnProperty.call(value, key) || value[key] === undefined) onError(pointer)
      }
    }
    const props = isPlainRecord(schemaDef.properties) ? schemaDef.properties : {}
    for (const [key, subSchema] of Object.entries(props)) {
      if (isPlainRecord(subSchema) && Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined) {
        validateJsonValue(value[key], subSchema, joinPointer(pointer, key), onError)
      }
    }
    if (schemaDef.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) onError(joinPointer(pointer, key))
      }
    }
  }
}

const COMMON_SLOT_KEYS = new Set([
  'body', 'columns', 'items', 'tabs', 'steps', 'actions', 'controls', 'buttons', 'links', 'filter',
  'toolbar', 'header', 'footer', 'panel', 'form', 'dialog', 'drawer', 'aside', 'headerToolbar', 'footerToolbar',
  'left', 'right', 'tree', 'table', 'query', 'groups', 'related', 'back', 'charts',
])
const SKIP_ON_KEYS = new Set(['addOn'])
const SCRIPT_FIELDS = ['requestAdaptor', 'responseAdaptor', 'adaptor', 'onClick', 'adaptorBody']

function isUnsafeUrl(value: unknown): boolean {
  return typeof value === 'string' && /^\s*(?:javascript|data)\s*:/i.test(value)
}

function extractDollarBlocks(text: string): Array<{ source: string; unclosed: boolean }> {
  const out: Array<{ source: string; unclosed: boolean }> = []
  let i = 0
  while (i < text.length - 1) {
    if (text[i] !== '$' || text[i + 1] !== '{' || (i > 0 && text[i - 1] === '\\')) {
      i += 1
      continue
    }
    let depth = 1
    let quote = ''
    let escaped = false
    let j = i + 2
    for (; j < text.length && depth > 0; j++) {
      const ch = text[j]
      if (escaped) { escaped = false; continue }
      if (ch === '\\') { escaped = true; continue }
      if (quote) {
        if (ch === quote) quote = ''
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue }
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
    }
    if (depth !== 0) {
      out.push({ source: text.slice(i + 2), unclosed: true })
      break
    }
    out.push({ source: text.slice(i + 2, j - 1), unclosed: false })
    i = j
  }
  return out
}

/** 从 parse 后的 AST 收集 funcCall 的 identifier（只读遍历 AST 节点字段）。 */
function collectFunctionIdentifiers(ast: unknown, out: Set<string>): void {
  if (Array.isArray(ast)) {
    for (const item of ast) collectFunctionIdentifiers(item, out)
    return
  }
  if (!isPlainRecord(ast)) return
  if (typeof ast.type === 'string' && (ast.type === 'func_call' || ast.type === 'funcCall') && typeof ast.identifier === 'string') {
    out.add(ast.identifier)
  }
  for (const [key, value] of Object.entries(ast)) {
    if (key === 'start' || key === 'end' || key === 'loc') continue
    if (value && typeof value === 'object') collectFunctionIdentifiers(value, out)
  }
}

function builtInFormulaFunctionNames(): Set<string> {
  const names = new Set<string>()
  const defaults = FormulaEvaluator.defaultFunctions || {}
  for (const key of Object.keys(defaults)) names.add(key.startsWith('fn') ? key.slice(2) : key)
  for (const method of Object.getOwnPropertyNames(FormulaEvaluator.prototype)) {
    if (method.startsWith('fn')) names.add(method.slice(2))
    else names.add(method)
  }
  return names
}

/**
 * 通用静态 Schema 校验（纯 TS、无浏览器、无 Vue SFC、不执行表达式，只 parse AST）：
 * - 严格拦截未声明组件类型、Block propsSchema 不符、url/operation 混用与未登记 operation、
 *   契约外事件、非法 actionType、缺失 componentId、环境能力缺失、不安全 URL 与非 trusted 脚本、表达式语法错误；
 * - 表达式默认只做语法检查（不绑定运行时动态变量，不误杀权限数组等注入变量）；
 * - 结果按 jsonPointer + code 确定性排序，不修改入参。
 */
export function validateSchema(
  schema: SchemaObject,
  context: SchemaValidationContext,
): SchemaValidationResult {
  ensureLocalePack()
  const t: TranslateFn = makeTranslator(context?.locale)
  const diagMap = new Map<string, ValidationDiagnostic>()
  const push = (code: string, severity: 'error' | 'warning', jsonPointer: string, messageKey: string, params?: PlainObject, suggestions?: string[]) => {
    const key = `${code}|${jsonPointer}|${severity}`
    if (diagMap.has(key)) return
    const item: ValidationDiagnostic = { code, severity, jsonPointer, message: t(messageKey, params || {}) }
    if (suggestions?.length) item.suggestions = suggestions
    diagMap.set(key, item)
  }

  if (!isPlainRecord(schema)) {
    push('UNKNOWN_RENDERER_TYPE', 'error', '', 'SchemaValidate.unknownType', { type: typeof schema })
    return { valid: false, diagnostics: [] }
  }

  const availableTypesLower = new Set<string>()
  const availableTypesOriginal: string[] = []
  for (const raw of context.availableTypes || []) {
    const s = String(raw || '')
    if (!s) continue
    availableTypesLower.add(s.toLowerCase())
    availableTypesOriginal.push(s)
  }

  const operationsProvided = context.availableOperations !== undefined || context.env?.operations !== undefined
  const operationSet = new Set<string>()
  if (context.availableOperations !== undefined) {
    for (const op of context.availableOperations) operationSet.add(String(op))
  } else if (context.env?.operations) {
    for (const op of Object.keys(context.env.operations)) operationSet.add(op)
  }

  const customActionTypes = new Set<string>()
  for (const a of context.customActionTypes || []) customActionTypes.add(String(a))
  if (context.env?.actionHandlers) {
    if (context.env.actionHandlers instanceof Map) {
      for (const key of context.env.actionHandlers.keys()) customActionTypes.add(String(key))
    } else {
      for (const key of Object.keys(context.env.actionHandlers)) customActionTypes.add(key)
    }
  }

  const envPartial: Partial<RendererEnv> | undefined = context.env
  const envCapabilities = context.availableEnvCapabilities !== undefined
    ? new Set(context.availableEnvCapabilities)
    : envPartial
      ? new Set<string>([
          ...(envPartial.fetcher ? ['fetcher'] : []),
          ...(envPartial.operations ? ['operations'] : []),
          ...(envPartial.confirm ? ['confirm'] : []),
          ...(envPartial.notify ? ['notify'] : []),
          ...(envPartial.wsFetcher ? ['wsFetcher'] : []),
        ])
      : undefined

  const knownFilterNames = new Set<string>(Object.keys(getFilters()))
  if (context.env?.formulaFilters) {
    for (const key of Object.keys(context.env.formulaFilters)) knownFilterNames.add(key)
  }
  const parseExpr = (source: string): { ok: true; ast: unknown } | { ok: false; reason: string } => {
    try {
      const parseOpts: Parameters<typeof parse>[1] & { isFilter?: (name: string) => boolean } = {
        evalMode: true,
        allowFilter: true,
        isFilter: (name: string) => knownFilterNames.has(name),
      }
      const ast = parse(source, parseOpts)
      return { ok: true, ast }
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : String(error) }
    }
  }

  const ids = new Set<string>()
  const names = new Set<string>()
  const contracts = context.contracts || {}
  const pendingTargetChecks: Array<{ kind: 'id' | 'target'; value: string; pointer: string }> = []

  const validateExpressionString = (raw: string, pointer: string) => {
    if (raw.startsWith('${') && raw.endsWith('}')) {
      // 整串 ${...} 先按括号扫描确认只包了一层
      const blocks = extractDollarBlocks(raw)
      if (blocks.length === 1 && blocks[0].source !== undefined && raw === '${' + blocks[0].source + '}') {
        const r = parseExpr(blocks[0].source)
        if (!r.ok) push('EXPR_SYNTAX_ERROR', 'error', pointer, 'SchemaValidate.exprSyntax', { reason: r.reason })
        else if (context.strictFunctions) checkFunctionNames(r.ast, pointer)
        return
      }
    }
    for (const block of extractDollarBlocks(raw)) {
      if (block.unclosed) {
        push('EXPR_SYNTAX_ERROR', 'error', pointer, 'SchemaValidate.exprUnclosed')
        continue
      }
      const r = parseExpr(block.source)
      if (!r.ok) push('EXPR_SYNTAX_ERROR', 'error', pointer, 'SchemaValidate.exprSyntax', { reason: r.reason })
      else if (context.strictFunctions) checkFunctionNames(r.ast, pointer)
    }
  }

  let builtInFnSet: Set<string> | undefined
  const checkFunctionNames = (ast: unknown, pointer: string) => {
    if (!builtInFnSet) {
      builtInFnSet = builtInFormulaFunctionNames()
      if (context.env?.formulaFunctions) {
        for (const key of Object.keys(context.env.formulaFunctions)) {
          builtInFnSet.add(key.startsWith('fn') ? key.slice(2) : key)
        }
      }
    }
    const idsFound = new Set<string>()
    collectFunctionIdentifiers(ast, idsFound)
    for (const fn of idsFound) {
      if (!builtInFnSet.has(fn)) {
        push('UNKNOWN_FORMULA_FUNCTION', 'warning', pointer, 'SchemaValidate.unknownFormulaFn', { fn })
      }
    }
  }

  const checkExprField = (value: string, pointer: string) => {
    const trimmed = value.trim()
    if (!trimmed) return
    const source = trimmed.startsWith('${') && trimmed.endsWith('}') ? trimmed.slice(2, -1) : trimmed
    const r = parseExpr(source)
    if (!r.ok) push('EXPR_SYNTAX_ERROR', 'error', pointer, 'SchemaValidate.exprSyntax', { reason: r.reason })
    else if (context.strictFunctions) checkFunctionNames(r.ast, pointer)
  }

  const checkUnsafeValue = (val: unknown, pointer: string, keyName: string) => {
    if (isUnsafeUrl(val)) push('UNSAFE_URL', 'error', pointer, 'SchemaValidate.unsafeUrl')
    if (!context.trusted && SCRIPT_FIELDS.includes(keyName) && typeof val === 'string' && val.trim()) {
      push('UNSAFE_SCRIPT', 'error', pointer, 'SchemaValidate.unsafeScript')
    }
  }

  const checkApiField = (apiVal: unknown, pointer: string) => {
    if (typeof apiVal === 'string') {
      checkUnsafeValue(apiVal, pointer, 'url')
      return
    }
    if (!isPlainRecord(apiVal)) return
    const hasUrl = typeof apiVal.url === 'string' && apiVal.url.trim() !== ''
    const hasOp = typeof apiVal.operation === 'string' && apiVal.operation.trim() !== ''
    if (hasUrl && hasOp) push('MIXED_API_BINDING', 'error', pointer, 'SchemaValidate.mixedApi')
    if (hasOp && operationsProvided && !operationSet.has(String(apiVal.operation))) {
      push('UNKNOWN_OPERATION', 'error', joinPointer(pointer, 'operation'), 'SchemaValidate.unknownOperation', { operation: apiVal.operation }, suggest(String(apiVal.operation), operationSet))
    }
    for (const k of Object.keys(apiVal)) checkUnsafeValue(apiVal[k], joinPointer(pointer, k), k)
  }

  const checkActionsInEvent = (val: unknown, pointer: string) => {
    if (Array.isArray(val)) {
      val.forEach((item, i) => checkActionsInEvent(item, joinPointer(pointer, i)))
      return
    }
    if (!isPlainRecord(val)) return
    if (typeof val.actionType === 'string' && val.actionType) {
      const type = val.actionType
      if (!getAction(type) && !customActionTypes.has(type) && !resolveLocalActionHandler(context.env, type)) {
        const candidates = [...listActionTypes(), ...customActionTypes]
        push('UNKNOWN_ACTION_TYPE', 'error', joinPointer(pointer, 'actionType'), 'SchemaValidate.unknownActionType', { actionType: type }, suggest(type, candidates))
      }
      if (typeof val.componentId === 'string' && val.componentId.trim()) {
        pendingTargetChecks.push({ kind: 'id', value: val.componentId, pointer: joinPointer(pointer, 'componentId') })
      }
      if (typeof val.target === 'string' && val.target.trim()) {
        pendingTargetChecks.push({ kind: 'target', value: val.target, pointer: joinPointer(pointer, 'target') })
      }
      if (val.actionType === 'custom' && !context.trusted && isPlainRecord(val.args) && typeof val.args.script === 'string' && val.args.script.trim()) {
        push('UNSAFE_SCRIPT', 'error', joinPointer(joinPointer(pointer, 'args'), 'script'), 'SchemaValidate.unsafeScript')
      }
    }
    if (typeof val.expression === 'string' && val.expression.trim()) {
      checkExprField(val.expression, joinPointer(pointer, 'expression'))
    }
    if (Array.isArray(val.children)) val.children.forEach((c, i) => checkActionsInEvent(c, joinPointer(joinPointer(pointer, 'children'), i)))
    if (val.actions !== undefined) checkActionsInEvent(val.actions, joinPointer(pointer, 'actions'))
    if (Array.isArray(val.cases)) {
      val.cases.forEach((c, i) => {
        if (isPlainRecord(c) && c.actions !== undefined) checkActionsInEvent(c.actions, joinPointer(joinPointer(joinPointer(pointer, 'cases'), i), 'actions'))
      })
    }
    if (val.onError !== undefined) checkActionsInEvent(val.onError, joinPointer(pointer, 'onError'))
    for (const k of ['url']) {
      if (val[k] !== undefined) checkUnsafeValue(val[k], joinPointer(pointer, k), k)
    }
  }

  const slotKeysFor = (extra?: Record<string, unknown>): Set<string> => {
    const set = new Set(COMMON_SLOT_KEYS)
    if (extra) for (const k of Object.keys(extra)) set.add(k)
    return set
  }

  const walkSlot = (val: unknown, pointer: string, extraSlots?: Record<string, unknown>) => {
    if (val == null) return
    if (Array.isArray(val)) {
      val.forEach((item, i) => walkSlotItem(item, joinPointer(pointer, i), extraSlots))
      return
    }
    walkSlotItem(val, pointer, extraSlots)
  }

  const walkSlotItem = (item: unknown, pointer: string, extraSlots?: Record<string, unknown>) => {
    if (!isPlainRecord(item)) return
    if (typeof item.type === 'string' && item.type) {
      walkNode(item, pointer)
      return
    }
    // 无 type 的包装项（如 steps[i] / groups[i] / columns[i]）：只递归其子插槽字段，不当渲染器节点
    for (const subKey of ['body', 'items', 'children']) {
      if (item[subKey] !== undefined) walkSlot(item[subKey], joinPointer(pointer, subKey), extraSlots)
    }
  }

  const walkNode = (node: SchemaObject, pointer: string) => {
    if (typeof node.type === 'string' && node.type) {
      const typeLower = node.type.toLowerCase()
      if (availableTypesLower.size && !availableTypesLower.has(typeLower)) {
        push('UNKNOWN_RENDERER_TYPE', 'error', joinPointer(pointer, 'type'), 'SchemaValidate.unknownType', { type: node.type }, suggest(node.type, availableTypesOriginal))
      }
      if (node.id != null && node.id !== '') ids.add(String(node.id))
      if (node.name != null && node.name !== '') names.add(String(node.name))
    }

    const contractEntry = node.type ? contracts[node.type] || contracts[String(node.type).toLowerCase()] : undefined
    const blockContract = isBlockContract(contractEntry) ? contractEntry : undefined
    const extraSlots = blockContract?.slots
    const slotSet = slotKeysFor(extraSlots)

    // 标量字段、API、脚本、URL、表达式检查
    for (const key of Object.keys(node)) {
      if (key === 'props' || key === 'onEvent') continue
      if (slotSet.has(key)) continue
      const val = node[key]
      checkUnsafeValue(val, joinPointer(pointer, key), key)
      if (key === 'api' || key === 'initApi' || key === 'source' || key === 'autoComplete' || key === 'deferApi' || key === 'initAsyncApi' || key === 'asyncApi') {
        checkApiField(val, joinPointer(pointer, key))
        continue
      }
      if (typeof val === 'string') {
        if (key.endsWith('On') && !SKIP_ON_KEYS.has(key)) checkExprField(val, joinPointer(pointer, key))
        else validateExpressionString(val, joinPointer(pointer, key))
      }
    }

    // Block propsSchema 校验（props 内部不当作渲染器节点遍历）
    if (blockContract) {
      validateJsonValue(
        node.props === undefined ? {} : node.props,
        blockContract.propsSchema,
        joinPointer(pointer, 'props'),
        (p) => push('BLOCK_PROPS_INVALID', 'error', p, 'SchemaValidate.blockProps'),
      )
      if (blockContract.requiredEnvCapabilities?.length && envCapabilities) {
        for (const cap of blockContract.requiredEnvCapabilities) {
          if (!envCapabilities.has(cap)) {
            push('ENV_CAPABILITY_MISSING', 'error', pointer, 'SchemaValidate.envCapability', { capability: cap })
          }
        }
      }
      if (blockContract.slots) {
        for (const [slotKey, slotCfg] of Object.entries(blockContract.slots)) {
          const slotVal = node[slotKey]
          if (slotVal === undefined || slotVal == null) continue
          const items = Array.isArray(slotVal) ? slotVal : [slotVal]
          if (slotCfg.maxItems !== undefined && items.length > slotCfg.maxItems) {
            push('SLOT_CARDINALITY_INVALID', 'error', joinPointer(pointer, slotKey), 'SchemaValidate.slotCount', { slot: slotKey })
          }
          if (slotCfg.minItems !== undefined && items.length < slotCfg.minItems) {
            push('SLOT_CARDINALITY_INVALID', 'error', joinPointer(pointer, slotKey), 'SchemaValidate.slotCount', { slot: slotKey })
          }
          if (Array.isArray(slotCfg.acceptTypes)) {
            for (let i = 0; i < items.length; i++) {
              const it = items[i]
              if (isPlainRecord(it) && typeof it.type === 'string' && it.type && !slotCfg.acceptTypes.some((t) => t.toLowerCase() === it.type.toLowerCase())) {
                const itemPtr = Array.isArray(slotVal) ? joinPointer(joinPointer(pointer, slotKey), i) : joinPointer(pointer, slotKey)
                push('SLOT_TYPE_NOT_ALLOWED', 'error', joinPointer(itemPtr, 'type'), 'SchemaValidate.slotType', { slot: slotKey, type: it.type }, slotCfg.acceptTypes)
              }
            }
          }
        }
      }
    }

    // 事件名检查与动作链检查
    if (isPlainRecord(node.onEvent)) {
      const evContract = blockContract?.events
      const hostEvents = context.availableEvents
        ? context.availableEvents[String(node.type || '').toLowerCase()]
        : undefined
      const availableEvents = contractEntry && !blockContract && isPlainRecord(contractEntry.events)
        ? Object.keys(contractEntry.events as PlainObject)
        : hostEvents !== undefined
          ? [...hostEvents].map(String)
          : undefined
      const allowedEvents = evContract ? Object.keys(evContract) : availableEvents
      for (const evName of Object.keys(node.onEvent)) {
        const evPtr = joinPointer(joinPointer(pointer, 'onEvent'), evName)
        if (allowedEvents && !allowedEvents.includes(evName)) {
          push('UNKNOWN_COMPONENT_EVENT', 'error', evPtr, 'SchemaValidate.unknownEvent', { type: node.type, event: evName }, suggest(evName, allowedEvents))
        }
        checkActionsInEvent(node.onEvent[evName], evPtr)
      }
    }

    // 插槽子节点遍历（普通插槽 + Block 自定义 slots）
    for (const key of slotSet) {
      if (node[key] !== undefined) walkSlot(node[key], joinPointer(pointer, key), extraSlots)
    }
  }

  walkNode(schema, '')

  for (const check of pendingTargetChecks) {
    if (check.kind === 'id') {
      if (!ids.has(check.value) && !names.has(check.value)) {
        push('MISSING_COMPONENT_ID', 'error', check.pointer, 'SchemaValidate.missingComponentId', { id: check.value })
      }
    } else {
      const raw = check.value.trim()
      // 只检查纯标识符 target（排除 .class、#id、[...]、空格、逗号多目标及动态 ${}），window 为浏览器保留字
      if (/^[\w-]+$/.test(raw) && raw !== 'window' && !ids.has(raw) && !names.has(raw)) {
        push('MISSING_ACTION_TARGET', 'warning', check.pointer, 'SchemaValidate.missingTarget', { target: raw })
      }
    }
  }

  for (const rule of context.extraRules || []) {
    try {
      const result = rule(schema, context)
      if (Array.isArray(result)) {
        for (const d of result) {
          if (!d || typeof d.code !== 'string') continue
          const severity = d.severity === 'warning' ? 'warning' : 'error'
          const jsonPointer = typeof d.jsonPointer === 'string' ? d.jsonPointer : ''
          const key = `${d.code}|${jsonPointer}|${severity}`
          if (!diagMap.has(key)) {
            const item: ValidationDiagnostic = { code: d.code, severity, jsonPointer, message: String(d.message || d.code) }
            if (Array.isArray(d.suggestions) && d.suggestions.length) item.suggestions = [...d.suggestions]
            diagMap.set(key, item)
          }
        }
      }
    } catch (error) {
      push('EXTRA_RULE_ERROR', 'error', '', 'SchemaValidate.extraRuleError', { reason: error instanceof Error ? error.message : String(error) })
    }
  }

  const finalDiagnostics = [...diagMap.values()].sort((a, b) => {
    if (a.jsonPointer !== b.jsonPointer) return a.jsonPointer < b.jsonPointer ? -1 : 1
    if (a.code !== b.code) return a.code < b.code ? -1 : 1
    return 0
  })
  return {
    valid: finalDiagnostics.every((d) => d.severity !== 'error'),
    diagnostics: finalDiagnostics,
  }
}
