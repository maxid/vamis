import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import { registerFunction } from '../src/formula'
import { evalFormula, filterTpl } from '../src/expr'
import { createVamisEvent, runAction, runActionWithOutcome, type ActionContext } from '../src/actions/run'
import { registerActionHandler, unregisterActionHandler } from '../src/actions/invoke'
import { registerAction, unregisterAction } from '../src/actions/registry'
import { brandScaleVars, normalizeAppearanceFields } from '../src/utils/app-appearance'
import type { PlainObject } from '../src/types'

function makeCtx(partial: Partial<ActionContext> = {}): ActionContext {
  const env = createDefaultEnv({
    notify: vi.fn(),
    actionHandlers: {},
  })
  const ctx: ActionContext = {
    env,
    data: {},
    ...partial,
  }
  if (!ctx.event) ctx.event = createVamisEvent('click', {})
  return ctx
}

afterEach(() => {
  unregisterActionHandler('e1.globalOnly')
  unregisterAction('e1BuiltinProbe')
  vi.restoreAllMocks()
})

describe('[vamis-extension] 实例级公式函数与过滤器（M1.2）', () => {
  it('env.formulaFunctions 优先于同名全局函数且不污染其它实例', () => {
    registerFunction('E1SHARED', () => 'from-global')
    const localEnv = createDefaultEnv({
      formulaFunctions: { E1SHARED: () => 'from-instance' },
    })
    const otherEnv = createDefaultEnv()

    expect(evalFormula('E1SHARED()', {}, { env: localEnv })).toBe('from-instance')
    expect(evalFormula('E1SHARED()', {}, { env: otherEnv })).toBe('from-global')
    expect(evalFormula('E1SHARED()', {}, { env: otherEnv })).toBe('from-global')
  })

  it('支持 fn 前缀键兼容与 options.functions 覆盖 env.formulaFunctions，并支持嵌套公式参数', () => {
    const env = createDefaultEnv({
      formulaFunctions: {
        DOUBLE: (n: number) => n * 2,
        fnPREFIXED: (n: number) => n + 100,
      },
    })
    expect(evalFormula('DOUBLE(5) + 1', {}, { env })).toBe(11)
    expect(evalFormula('PREFIXED(1)', {}, { env })).toBe(101)
    expect(evalFormula('DOUBLE(5)', {}, { env, functions: { fnDOUBLE: (n: number) => n * 3 } })).toBe(15)
  })

  it('env.formulaFilters 支持模板管道过滤器且不污染全局 filters', () => {
    const env = createDefaultEnv({
      formulaFilters: { e1shout: (input: unknown) => String(input ?? '').toUpperCase() },
    })
    const otherEnv = createDefaultEnv()

    expect(filterTpl('${name|e1shout}', { name: 'vamis' }, 'raw', { env })).toBe('VAMIS')
    // 另一实例未定义 e1shout：lexer 不把 |e1shout 识别为过滤器，按位或回退为 0，而不是串用前一实例的过滤器
    expect(filterTpl('${name|e1shout}', { name: 'vamis' }, 'raw', { env: otherEnv })).toBe('0')
  })
})

describe('[vamis-extension] 非内置 actionType 经 env.actionHandlers 兜底（M1.3 / D2）', () => {
  it('支持 Record 与 Map 形式的 actionHandlers，args 按数据域求值，结果按统一信封写 outputVar', async () => {
    const recFn = vi.fn(async (input: PlainObject) => ({ ok: true, value: Number(input.n) * 3, msg: '' }))
    const c1 = makeCtx()
    c1.data = { n: 4 }
    c1.env.actionHandlers = { 'biz.triple': recFn }

    const r1 = await runActionWithOutcome(
      { actionType: 'biz.triple', args: { n: '${n}' }, outputVar: 'res' },
      c1,
    )
    expect(r1.outcome).toBe('ok')
    expect(recFn).toHaveBeenCalledTimes(1)
    expect(recFn.mock.calls[0][0]).toEqual({ n: 4 })
    expect(c1.event?.data.res).toEqual({ ok: true, value: 12, msg: '' })

    const mapFn = vi.fn(async (input: PlainObject) => ({ ok: true, value: `v-${input.s}`, msg: '' }))
    const c2 = makeCtx()
    c2.env.actionHandlers = new Map([['biz.map', mapFn]])
    const ok = await runAction({ actionType: 'biz.map', args: { s: 'ok' }, outputVar: 'res' }, c2)
    expect(ok).toBe(true)
    expect(mapFn).toHaveBeenCalledTimes(1)
    expect(c2.event?.data.res).toEqual({ ok: true, value: 'v-ok', msg: '' })
  })

  it('非标准信封返回值原样作为 value 成功写入', async () => {
    const c = makeCtx()
    c.env.actionHandlers = { 'biz.raw': async () => 'plain-result' }
    const r = await runActionWithOutcome({ actionType: 'biz.raw', outputVar: 'rawOut' }, c)
    expect(r.outcome).toBe('ok')
    expect(c.event?.data.rawOut).toEqual({ ok: true, value: 'plain-result', msg: '' })
  })

  it('失败信封置 outcome=failed、停止 sequence 后续动作并遵守 ignoreError', async () => {
    const later = vi.fn(async () => ({ ok: true }))
    const notify = vi.fn()
    const c = makeCtx()
    c.env.notify = notify
    c.env.actionHandlers = {
      'biz.fail': async () => ({ ok: false, msg: 'biz denied', errorInfo: { message: 'biz denied', businessCode: 'E9' } }),
      'biz.later': later,
    }

    const r = await runActionWithOutcome(
      {
        actionType: 'sequence',
        children: [
          { actionType: 'biz.fail' },
          { actionType: 'biz.later' },
        ],
      },
      c,
    )
    expect(r.outcome).toBe('failed')
    expect(later).not.toHaveBeenCalled()

    const c2 = makeCtx()
    c2.env.actionHandlers = { 'biz.fail': async () => ({ ok: false, msg: 'ignored error' }) }
    const ok = await runAction({ actionType: 'biz.fail', ignoreError: true }, c2)
    expect(ok).toBe(false)
  })

  it('handler 抛异常按失败收口且不抛出页面', async () => {
    const c = makeCtx()
    c.env.actionHandlers = {
      'biz.boom': async () => {
        throw new Error('boom happened')
      },
    }
    const r = await runActionWithOutcome({ actionType: 'biz.boom' }, c)
    expect(r.outcome).toBe('failed')
    expect(r.errorInfo?.message).toBeTruthy()
  })

  it('内置与已注册 actionType 永远优先，env.actionHandlers 不能劫持内置动作', async () => {
    const builtinFn = vi.fn(async () => true)
    const hijack = vi.fn(async () => ({ ok: true }))
    registerAction('e1BuiltinProbe', builtinFn)
    const c = makeCtx()
    c.env.actionHandlers = { e1BuiltinProbe: hijack }

    const ok = await runAction({ actionType: 'e1BuiltinProbe' }, c)
    expect(ok).toBe(true)
    expect(builtinFn).toHaveBeenCalledTimes(1)
    expect(hijack).not.toHaveBeenCalled()

    // 真实内置动作也不可被同名 env.actionHandlers 覆盖
    const realBuiltinHijack = vi.fn(async () => ({ ok: true }))
    const c2 = makeCtx()
    c2.env.actionHandlers = { toast: realBuiltinHijack }
    await runAction({ actionType: 'toast', msg: 'hello builtin' }, c2)
    expect(realBuiltinHijack).not.toHaveBeenCalled()
  })

  it('invoke 的全局 handler 不会被当成普通 actionType 兜底，未命中本地时仍走原有组件动作/未处理诊断', async () => {
    registerActionHandler('e1.globalOnly', async () => ({ ok: true }))
    const onDiagnostic = vi.fn()
    const c = makeCtx()
    c.env.onDiagnostic = onDiagnostic

    await runAction({ actionType: 'e1.globalOnly' }, c)
    expect(onDiagnostic).toHaveBeenCalledTimes(1)
    expect(onDiagnostic.mock.calls[0][0].message).toContain('未处理的动作')
  })
})

describe('[vamis-extension] 外观局部作用域纯函数（M1.4）', () => {
  it('brandScaleVars 品牌 5 为原色并按明暗模式向两端插值', () => {
    const light = brandScaleVars('#ff5500', false)
    expect(light['--colors-brand-5']).toBe('#ff5500')
    expect(Object.keys(light)).toHaveLength(10)
    expect(light['--colors-brand-1']).not.toBe(light['--colors-brand-10'])

    const dark = brandScaleVars('#ff5500', true)
    expect(dark['--colors-brand-5']).toBe('#ff5500')
  })

  it('normalizeAppearanceFields 与 appAppearance 白名单规则一致', () => {
    expect(
      normalizeAppearanceFields({
        theme: 'antd',
        dark: true,
        density: 'compact',
        chromeRadius: 'round',
        brandColor: '#123456',
      }),
    ).toEqual({
      theme: 'antd',
      dark: true,
      density: 'compact',
      chromeRadius: 'round',
      brandColor: '#123456',
    })
    expect(normalizeAppearanceFields({ theme: 'not-a-pack', brandColor: 'red', dark: 'yes' })).toEqual({})
    expect(normalizeAppearanceFields(null)).toBeUndefined()
  })
})
