import { describe, expect, it, vi } from 'vitest'
import {
  evalCondition,
  evalExpression,
  evalFormula,
  evalTemplate,
  evalValue,
  expr,
  filterTpl,
  resolveValue,
  tryEvalFormula,
  tryEvalValue,
  tryFilterTpl,
} from '../src/formula'
import type { RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

function env(partial: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: {} })),
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...partial,
  }
}

describe('D2 unified expression layer', () => {
  it('evaluates expression, value, template and condition through one ExprApi', () => {
    const data = { a: 0.1, b: 0.2, n: 2, name: 'Vamis' }
    expect(expr.eval('1 + 2', {})).toBe(3)
    expect(expr.eval('a + b', data)).toBeCloseTo(0.3)
    expect(expr.evalValue('${n * 2}', data)).toBe(4)
    expect(expr.evalValue('你好 ${name}', data)).toBe('你好 Vamis')
    expect(expr.evalCondition('${n > 1}', data)).toBe(true)
    expect(expr.evalCondition('n > 5', data)).toBe(false)
    expect(expr.evalTemplate('${name}', data)).toEqual({ text: 'Vamis', usedFilters: [] })
  })

  it('keeps literal escapes, $name variables and raw-typed whole expressions', () => {
    expect(evalValue('${a + b}', { a: 1, b: 2 })).toBe(3)
    expect(resolveValue('\\${rick}', { rick: 'nope' })).toBe('${rick}')
    expect(resolveValue('$title', { title: '公式' })).toBe('公式')
    expect(resolveValue('id=${id}', { id: 7 })).toBe('id=7')
  })

  it('keeps template default escaping and only allows HTML through |raw', () => {
    const html = evalTemplate('<h1>${name}</h1>', { name: '<b>Vamis</b>' }, { asHtml: true })
    expect(html.html).toBe('<h1>&lt;b&gt;Vamis&lt;&#x2F;b&gt;</h1>')
    const raw = evalTemplate('<h1>${name|raw}</h1>', { name: '<b>Vamis</b>' }, { asHtml: true })
    expect(raw.html).toBe('<h1><b>Vamis</b></h1>')
    expect(raw.usedFilters).toContain('raw')
    const plain = evalTemplate('${name}', { name: '<b>Vamis</b>' })
    expect(plain).toEqual({ text: '<b>Vamis</b>', usedFilters: [] })
    expect(filterTpl('${name}', { name: '<b>Vamis</b>' })).toBe('<b>Vamis</b>')
    expect(filterTpl('${name}', { name: '<b>Vamis</b>' }, 'html')).toBe('&lt;b&gt;Vamis&lt;&#x2F;b&gt;')
  })

  it('reports syntax errors as parse diagnostics with path and keeps safe fallbacks', () => {
    const onDiagnostic = vi.fn()
    const context = env({ onDiagnostic })
    const options = { env: context, path: 'formula.sum' }
    const outcome = tryEvalFormula('a +', { a: 1 }, options)
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.error.phase).toBe('parse')
    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({
      type: 'expression',
      message: '表达式语法错误',
      path: 'formula.sum',
      detail: expect.objectContaining({ expression: 'a +', phase: 'parse' }),
    }))
    expect(evalFormula('{', { __env: context })).toBeUndefined()
    expect(filterTpl('hello ${', {})).toBe('hello ${')
    expect(tryFilterTpl('hello ${', {}, 'raw', { env: context }).ok).toBe(false)
  })

  it('reports runtime exceptions separately from parse errors', () => {
    const onDiagnostic = vi.fn()
    const context = env({ onDiagnostic })
    const outcome = tryEvalFormula('NO_SUCH_FN(1)', {}, { env: context, path: 'formula.unknown' })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) {
      expect(outcome.error.phase).toBe('runtime')
      expect(outcome.error.message).toContain('NO_SUCH_FN')
    }
    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({
      type: 'expression',
      message: '表达式求值失败',
      path: 'formula.unknown',
      detail: expect.objectContaining({ expression: 'NO_SUCH_FN(1)', phase: 'runtime' }),
      // 诊断出口默认走 sanitizeDebugValue 脱敏副本：Error 以 { name, message } 摘要呈现
      error: expect.objectContaining({ name: 'FormulaEvalError', message: expect.stringContaining('NO_SUCH_FN') }),
    }))
    expect(evalExpression('${NO_SUCH_FN(1)}', { __env: context })).toBe(false)
    expect(tryFilterTpl('${NO_SUCH_FN(1)}', {}, 'raw', { env: context }).ok).toBe(false)
  })

  it('reports template value failures and preserves source fallback', () => {
    const onDiagnostic = vi.fn()
    const context = env({ onDiagnostic })
    const outcome = tryEvalValue('x: ${NO_SUCH_FN(1)}', {}, { env: context, path: 'formula.text' })
    expect(outcome.ok).toBe(false)
    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({
      type: 'expression',
      message: '表达式求值失败',
      path: 'formula.text',
    }))
    expect(resolveValue('x: ${NO_SUCH_FN(1)}', {}, { env: context })).toBe('x: ${NO_SUCH_FN(1)}')
  })

  it('does not emit diagnostics without env or when report is disabled', () => {
    const onDiagnostic = vi.fn()
    const context = env({ onDiagnostic })
    expect(tryEvalFormula('{', {}, { report: false, env: context }).ok).toBe(false)
    expect(evalCondition('{', {})).toBe(false)
    expect(onDiagnostic).not.toHaveBeenCalled()
  })
})
