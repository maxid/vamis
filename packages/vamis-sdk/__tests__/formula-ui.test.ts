import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, {
    notify: () => {},
    ...env,
  } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

describe('Formula target action', () => {
  it('applies when a button targets the formula id', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'formulaForm',
      actions: [],
      data: { a: 3, b: 4 },
      body: [
        {
          type: 'formula',
          name: 'sum',
          id: 'theFormula',
          value: 0,
          formula: 'a + b',
          initSet: false,
          autoSet: false,
        },
        { type: 'button', label: '计算', target: 'theFormula' },
      ],
    })

    await nextTick()
    expect(host.querySelectorAll('input')).toHaveLength(0)
    const form = scoped.getComponentByName('formulaForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form.getData?.()?.sum).not.toBe(7)

    const button = [...host.querySelectorAll('button')].find(
      (item) => (item.textContent || '').trim() === '计算',
    )
    button?.click()
    await vi.waitFor(() => {
      expect(form.getData?.()?.sum).toBe(7)
    })
  })
})

describe('Formula unified expression layer', () => {
  it('writes number results for the new ${} syntax and template formulas', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'formulaNewExpr',
      actions: [],
      data: { a: 0.1, b: 0.2, word: 'Vamis' },
      body: [
        { type: 'input-number', name: 'sum', label: '和', disabled: true },
        { type: 'formula', name: 'sum', formula: '${a + b}' },
        { type: 'input-text', name: 'greeting', label: '问候' },
        { type: 'formula', name: 'greeting', formula: '你好 ${word}' },
      ],
    })
    await nextTick()
    const form = scoped.getComponentByName('formulaNewExpr') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form.getData?.()?.sum).toBeCloseTo(0.3)
      expect(form.getData?.()?.greeting).toBe('你好 Vamis')
    })
    const sum = host.querySelector('input[name="sum"]') as HTMLInputElement
    expect(Number(sum.value)).toBeCloseTo(0.3)
  })

  it('reports syntax errors, keeps the initial value and renders no formula control', async () => {
    const onDiagnostic = vi.fn()
    const { host } = mount(
      {
        type: 'form',
        name: 'formulaSyntaxError',
        actions: [],
        data: { a: 2, b: 3, sum: 9 },
        body: [
          { type: 'input-number', name: 'a', label: 'A' },
          { type: 'input-number', name: 'b', label: 'B' },
          { type: 'input-number', name: 'sum', label: '和', disabled: true },
          { type: 'formula', name: 'sum', value: 0, formula: 'a +' },
        ],
      },
      { onDiagnostic },
    )
    await nextTick()
    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({
      type: 'expression',
      message: '表达式语法错误',
      path: 'sum',
      detail: expect.objectContaining({ expression: 'a +', phase: 'parse' }),
    }))
    const sum = host.querySelector('input[name="sum"]') as HTMLInputElement
    expect(sum.value).toBe('9')
    expect(host.querySelectorAll('input')).toHaveLength(3)
  })

  it('reports runtime exceptions with diagnostics without breaking the form', async () => {
    const onDiagnostic = vi.fn()
    const { host } = mount(
      {
        type: 'form',
        name: 'formulaRuntimeError',
        actions: [],
        data: { sum: 8 },
        body: [
          { type: 'input-number', name: 'sum', label: '和', disabled: true },
          { type: 'formula', name: 'sum', value: 0, formula: 'NO_SUCH_FN(1)' },
        ],
      },
      { onDiagnostic },
    )
    await nextTick()
    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({
      type: 'expression',
      message: '表达式求值失败',
      path: 'sum',
      detail: expect.objectContaining({ expression: 'NO_SUCH_FN(1)', phase: 'runtime' }),
      error: expect.objectContaining({ name: 'FormulaEvalError', message: expect.stringContaining('NO_SUCH_FN') }),
    }))
    const sum = host.querySelector('input[name="sum"]') as HTMLInputElement
    expect(sum.value).toBe('8')
  })

  it('keeps template interpolation escaped by default and renders |raw explicitly', async () => {
    const { host } = mount({
      type: 'page',
      data: { name: '<b>Vamis</b>' },
      body: [
        { type: 'tpl', tpl: '<span class="tpl-escaped">${name}</span>' },
        { type: 'tpl', tpl: '<span class="tpl-raw">${name|raw}</span>' },
      ],
    })
    await nextTick()
    const escaped = host.querySelector('.tpl-escaped')
    expect(escaped?.querySelector('b')).toBeNull()
    expect(escaped?.textContent).toBe('<b>Vamis</b>')
    const raw = host.querySelector('.tpl-raw')
    expect(raw?.querySelector('b')?.textContent).toBe('Vamis')
  })
})
