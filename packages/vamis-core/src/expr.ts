/**
 * D2 统一表达式层：表达式 / 模板 / 过滤器 / 整值取值共用同一套 parser + evaluator。
 *
 * - 只把 schema 里的字符串交给 `@maxid-open/vamis-formula`，不执行任意 JS（JS 函数体只在受信任的
 *   动作 / 接口 / matchFunc 入口走 `env.trusted`）。
 * - 模板默认转义：`evalTemplate(..., { asHtml: true })` 对 `${x}` 补 `|html`，只有 `|raw`
 *   才允许 HTML 字符串；纯文本模板不返回 `html` 字段。
 * - 错误统一分类为 parse（语法错误）与 runtime（求值异常），结构化写入
 *   `env.onDiagnostic`（type: 'expression'），debug 开关打开时再由 reportDiagnostic 输出到控制台。
 */
import { evaluate, getFilters, parse, type ASTNode, type EvaluatorOptions, type ParserOptions } from '@maxid-open/vamis-formula'
import type { PlainObject, RendererEnv } from './types'
import { reportDiagnostic } from './diagnostic'
import './filters'

export interface TemplateResult {
  text: string
  html?: string
  usedFilters: string[]
}

export type ExprErrorPhase = 'parse' | 'runtime'

export interface ExprError {
  phase: ExprErrorPhase
  message: string
  expression: string
  error: unknown
}

export type ExprOutcome =
  | { ok: true; value: unknown }
  | { ok: false; value: undefined; error: ExprError }

export interface ExprEvalOptions extends ParserOptions {
  /** 求值默认补的过滤器；模板模式 `evalTemplate` 会按 asHtml / |raw 传 html 或 raw。 */
  defaultFilter?: string
  /** 过滤器 / 函数覆盖，对齐 `@maxid-open/vamis-formula` EvaluatorOptions。 */
  filters?: EvaluatorOptions['filters']
  functions?: EvaluatorOptions['functions']
  /** 宿主 env；未传时从 data.__env 继承（SchemaRenderer 注入的公开数据域）。 */
  env?: RendererEnv
  /** 诊断里的 schema 路径 / 组件定位。 */
  path?: string
  /** false 时只返回结果不写诊断（用于内部回退尝试，避免重复报告）。 */
  report?: boolean
}

export interface ExprApi {
  /** 纯表达式（${...} 或 evalMode 裸表达式），返回原类型。 */
  eval(expression: string, data?: PlainObject, options?: ExprEvalOptions): unknown
  /** 整值：整串 ${...} 返回原类型；混合模板返回字符串；普通字符串 / 转义原样。 */
  evalValue(value: unknown, data?: PlainObject, options?: ExprEvalOptions): unknown
  /** 模板：默认转义插值，|raw 才输出 HTML。 */
  evalTemplate(tpl: unknown, data?: PlainObject, options?: TemplateOptions): TemplateResult
  /** 条件：结果转 boolean；语法 / 运行时异常返回 false 并记诊断。 */
  evalCondition(expression: unknown, data?: PlainObject, options?: ExprEvalOptions): boolean
}

export interface TemplateOptions extends ExprEvalOptions {
  asHtml?: boolean
}

function resolveEnv(data: unknown, options?: ExprEvalOptions): RendererEnv | undefined {
  if (options?.env) return options.env
  if (data && typeof data === 'object') return (data as PlainObject).__env
  return undefined
}

function parserOptions(options: ExprEvalOptions, env?: RendererEnv): ParserOptions {
  const base: ParserOptions & { isFilter?: (name: string) => boolean } = {
    evalMode: options.evalMode,
    allowFilter: options.allowFilter,
    variableNamespaces: options.variableNamespaces,
  }
  const extraFilterKeys = new Set([
    ...Object.keys(env?.formulaFilters || {}),
    ...Object.keys(options.filters || {}),
  ])
  // 无实例/按次过滤器时不传 isFilter，保持 lexer 原有全局过滤器识别路径完全一致。
  if (extraFilterKeys.size) {
    const globalFilters = getFilters()
    base.isFilter = (name: string) =>
      extraFilterKeys.has(name) || Object.prototype.hasOwnProperty.call(globalFilters, name)
  }
  return base
}

type FormulaFunctionTable = NonNullable<EvaluatorOptions['functions']>

function mergeFormulaFunctions(
  envTable?: Record<string, (...args: any[]) => any>,
  optionTable?: EvaluatorOptions['functions'],
): EvaluatorOptions['functions'] {
  const out: FormulaFunctionTable = {}
  const add = (table?: Record<string, unknown>) => {
    if (!table) return
    for (const [key, fn] of Object.entries(table)) {
      if (typeof fn !== 'function') continue
      const typed = fn as (...args: any[]) => any
      out[key] = typed
      if (!key.startsWith('fn')) out[`fn${key}`] = typed
    }
  }
  add(envTable)
  add(optionTable as Record<string, unknown> | undefined)
  return Object.keys(out).length ? out : undefined
}

function mergeFormulaFilters(
  envTable?: Record<string, (input: any, ...args: any[]) => any>,
  optionTable?: EvaluatorOptions['filters'],
): EvaluatorOptions['filters'] {
  const out: Record<string, (input: any, ...args: any[]) => any> = {
    ...(envTable || {}),
    ...(optionTable || {}),
  }
  return Object.keys(out).length ? out : undefined
}

function evaluatorOptions(options: ExprEvalOptions, env?: RendererEnv): EvaluatorOptions {
  return {
    defaultFilter: options.defaultFilter,
    filters: mergeFormulaFilters(env?.formulaFilters, options.filters),
    functions: mergeFormulaFunctions(env?.formulaFunctions, options.functions),
  }
}

/** Amis 表达式里 `this.xxx` 指向当前数据域。 */
export function formulaData(data: PlainObject = {}): PlainObject {
  if (!data || typeof data !== 'object') return { this: data }
  return { ...data, this: data }
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  if (typeof error === 'string') return error
  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

function reportExprFailure(
  data: unknown,
  options: ExprEvalOptions | undefined,
  failure: ExprError,
): void {
  if (options?.report === false) return
  const env = resolveEnv(data, options)
  if (!env) return
  reportDiagnostic(env, {
    type: 'expression',
    message: failure.phase === 'parse' ? '表达式语法错误' : '表达式求值失败',
    ...(options?.path ? { path: options.path } : {}),
    detail: {
      expression: failure.expression,
      phase: failure.phase,
      reason: failure.message,
    },
    error: failure.error,
  })
}

function failure(
  expression: string,
  phase: ExprErrorPhase,
  error: unknown,
): ExprOutcome {
  return {
    ok: false,
    value: undefined,
    error: { phase, message: errorText(error), expression, error },
  }
}

/** 解析 + 求值一次，不在内部抛异常；失败按阶段分类。 */
function evaluateSource(
  expression: string,
  data: PlainObject,
  options: ExprEvalOptions,
): ExprOutcome {
  let ast: ASTNode
  try {
    ast = parse(expression, parserOptions(options, resolveEnv(data, options)))
  } catch (error) {
    return failure(expression, 'parse', error)
  }
  try {
    return { ok: true, value: evaluate(ast, formulaData(data), evaluatorOptions(options, resolveEnv(data, options))) }
  } catch (error) {
    return failure(expression, 'runtime', error)
  }
}

function evaluateWithReport(
  expression: string,
  data: PlainObject,
  options: ExprEvalOptions,
): ExprOutcome {
  const outcome = evaluateSource(expression, data, options)
  if (!outcome.ok) reportExprFailure(data, options, outcome.error)
  return outcome
}

function resolveDollarName(expr: string, data: PlainObject): unknown | undefined {
  if (!/^\$[A-Za-z_]\w*$/.test(expr)) return undefined
  const key = expr.slice(1)
  if (!Object.prototype.hasOwnProperty.call(data, key)) return undefined
  return data[key]
}

function interpolateDollarNames(tpl: string, data: PlainObject): string {
  return tpl.replace(/\$([A-Za-z_]\w*)/g, (token, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(data, key)) return token
    const value = data[key]
    return value == null ? '' : String(value)
  })
}

export function tryEvalFormula(
  expression: string,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): ExprOutcome {
  return evaluateWithReport(expression, data, {
    ...options,
    evalMode: options.evalMode ?? true,
    defaultFilter: options.defaultFilter ?? 'raw',
  })
}

export function evalFormula(
  expression: string,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): unknown {
  const outcome = tryEvalFormula(expression, data, options)
  return outcome.ok ? outcome.value : undefined
}

/** 裸表达式 / ${...} 条件统一入口；异常返回 false 并记诊断。 */
export function evalExpression(
  expression: string | undefined,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): boolean {
  if (!expression || typeof expression !== 'string') return false
  const wrapped = expression.startsWith('${') && expression.endsWith('}')
  const source = wrapped ? expression.slice(2, -1) : expression
  // Amis 纯 JS 表达式（visibleOn: "data.excel"）以 with(data) 执行，data 指向当前数据域；
  // `${...}` 公式保持原数据域，不额外注入 data 别名（对齐 Amis 公式语义）。
  const context =
    !wrapped && data && typeof data === 'object' && !Array.isArray(data) && !Object.prototype.hasOwnProperty.call(data, 'data')
      ? { ...data, data }
      : data
  const outcome = tryEvalFormula(source, context, options)
  return outcome.ok ? !!outcome.value : false
}

function templateOutcome(
  tpl: unknown,
  data: PlainObject,
  defaultFilter: string,
  options: ExprEvalOptions,
): { outcome: ExprOutcome; source: string } {
  if (tpl == null) return { outcome: { ok: true, value: '' }, source: '' }
  if (typeof tpl !== 'string') return { outcome: { ok: true, value: String(tpl) }, source: String(tpl) }
  const dollar = resolveDollarName(tpl, data)
  if (dollar !== undefined) {
    return { outcome: { ok: true, value: dollar == null ? '' : String(dollar) }, source: tpl }
  }
  const source = interpolateDollarNames(tpl, data)
  if (!source.includes('${')) return { outcome: { ok: true, value: source }, source }
  const outcome = evaluateWithReport(source, data, {
    ...options,
    evalMode: false,
    defaultFilter,
  })
  if (!outcome.ok) return { outcome, source }
  return {
    outcome: { ok: true, value: outcome.value == null ? '' : String(outcome.value) },
    source,
  }
}

export function tryFilterTpl(
  tpl: unknown,
  data: PlainObject = {},
  defaultFilter = 'raw',
  options: ExprEvalOptions = {},
): ExprOutcome {
  return templateOutcome(tpl, data, defaultFilter, options).outcome
}

export function filterTpl(
  tpl: unknown,
  data: PlainObject = {},
  defaultFilter = 'raw',
  options: ExprEvalOptions = {},
): string {
  const { outcome, source } = templateOutcome(tpl, data, defaultFilter, options)
  if (!outcome.ok) return source
  return outcome.value == null ? '' : String(outcome.value)
}

function collectTplFilters(tpl: string): string[] {
  const names: string[] = []
  const chunks = tpl.match(/\$\{[\s\S]*?\}/g) || []
  for (const chunk of chunks) {
    const re = /\|([A-Za-z_]\w*)/g
    let match: RegExpExecArray | null
    while ((match = re.exec(chunk))) names.push(match[1])
  }
  return names
}

/**
 * D2：插值默认 `|html` 转义；`asHtml` 时保留模板里的静态标签（对齐 Amis Tpl innerHTML）。
 * `text` 场景不输出 HTML，除非显式写了 `|raw`。
 */
export function evalTemplate(
  tpl: unknown,
  data: PlainObject = {},
  options: TemplateOptions = {},
): TemplateResult {
  if (tpl == null) return { text: '', usedFilters: [] }
  const source = typeof tpl === 'string' ? tpl : String(tpl)
  const usedFilters = collectTplFilters(source)
  const asHtml = Boolean(options.asHtml) || usedFilters.includes('raw')
  const text = filterTpl(source, data, asHtml ? 'html' : 'raw', options)
  return asHtml ? { text, html: text, usedFilters } : { text, usedFilters }
}

function valueOutcome(
  value: unknown,
  data: PlainObject,
  options: ExprEvalOptions,
): { outcome: ExprOutcome; fallback: unknown } {
  if (value == null || typeof value !== 'string') {
    return { outcome: { ok: true, value }, fallback: value }
  }
  // Amis：`"\\${xxx}"` 转义后是字面 `${xxx}`，不当表达式。
  if (value.includes('\\${')) {
    const literal = value.replace(/\\\$\{/g, '${')
    return { outcome: { ok: true, value: literal }, fallback: literal }
  }
  const dollar = resolveDollarName(value, data)
  if (dollar !== undefined) return { outcome: { ok: true, value: dollar }, fallback: dollar }
  if (value.startsWith('${') && value.endsWith('}') && value.indexOf('${', 1) === -1) {
    const template = evaluateSource(value, data, {
      ...options,
      evalMode: false,
      defaultFilter: options.defaultFilter ?? 'raw',
      report: false,
    })
    if (template.ok) return { outcome: template, fallback: undefined }
    // 旧入口对整串 ${...} 曾回退到裸表达式求值；保留兼容，但只报告最后一次失败。
    const inner = evaluateWithReport(value.slice(2, -1), data, {
      ...options,
      evalMode: true,
      defaultFilter: options.defaultFilter ?? 'raw',
    })
    if (inner.ok) return { outcome: inner, fallback: undefined }
    return { outcome: inner, fallback: undefined }
  }
  if (value.includes('${') || /\$[A-Za-z_]\w*/.test(value)) {
    const { outcome, source } = templateOutcome(value, data, options.defaultFilter ?? 'raw', options)
    return { outcome, fallback: source }
  }
  if (Object.prototype.hasOwnProperty.call(data, value)) {
    return { outcome: { ok: true, value: data[value] }, fallback: data[value] }
  }
  return { outcome: { ok: true, value }, fallback: value }
}

export function tryEvalValue(
  value: unknown,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): ExprOutcome {
  return valueOutcome(value, data, options).outcome
}

export function evalValue(
  value: unknown,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): unknown {
  const outcome = tryEvalValue(value, data, options)
  return outcome.ok ? outcome.value : undefined
}

/** 整值解析：整串 `${...}` 返回原类型，混合模板 / `$name` 返回字符串，`\\${...}` 脱敏成字面量。 */
export function resolveValue(
  expr: unknown,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): unknown {
  const { outcome, fallback } = valueOutcome(expr, data, options)
  if (outcome.ok) return outcome.value
  // 兼容旧 resolveValue：混合模板失败时保留原文，整串表达式失败返回 undefined。
  return fallback
}

export function isVisible(
  schema: PlainObject,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): boolean {
  if (schema.hidden === true) return false
  if (schema.visible === false) return false
  if (typeof schema.hiddenOn === 'string' && evalExpression(schema.hiddenOn, data, options)) {
    return false
  }
  if (typeof schema.visibleOn === 'string') {
    return evalExpression(schema.visibleOn, data, options)
  }
  return true
}

export function isDisabled(
  schema: PlainObject,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): boolean {
  if (schema.disabled === true) return true
  if (typeof schema.disabledOn === 'string') {
    return evalExpression(schema.disabledOn, data, options)
  }
  return false
}

/** 条件求值别名（ExprApi / 设计文档口径）：异常返回 false 并记诊断。 */
export function evalCondition(
  expression: unknown,
  data: PlainObject = {},
  options: ExprEvalOptions = {},
): boolean {
  if (typeof expression !== 'string') return false
  return evalExpression(expression, data, options)
}

export const expr: ExprApi = {
  eval: (expression, data, options) => evalFormula(expression, data ?? {}, options),
  evalValue: (value, data, options) => evalValue(value, data ?? {}, options),
  evalTemplate: (tpl, data, options) => evalTemplate(tpl, data ?? {}, options),
  evalCondition: (expression, data, options) =>
    typeof expression === 'string' ? evalExpression(expression, data ?? {}, options) : false,
}
