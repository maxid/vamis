import { describe, expect, it } from 'vitest'
import { evalExpression, isDisabled, isVisible } from '../../vamis-core/src/expr'
import {
  ProCompileError,
  compileAccessExpr,
  compileNodeAccessInSchema,
  evaluateAccess,
  evaluateAccessDetail,
  projectAccessOnNode,
  type ProAccessRule,
  type ProAccessSubject,
} from '../src'

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key])
    }
    Object.freeze(value)
  }
  return value
}

const subject = (roles: string[], codes: string[], userId?: string): ProAccessSubject => ({
  ...(userId ? { userId } : {}),
  roles,
  codes,
})

function both(rule: ProAccessRule, subj: ProAccessSubject): { direct: boolean; compiled: boolean } {
  const expr = compileAccessExpr(rule)
  return {
    direct: evaluateAccess(rule, subj),
    compiled: evalExpression(expr, { accessSubject: { ...subj } }),
  }
}

describe('ProAccess 规则判权与表达式编译', () => {
  it('codes/roles 数组简写（等价 any）、{all,any} 与 mode 真值表与公式引擎求值完全一致', () => {
    const rules: ProAccessRule[] = [
      { codes: ['c1', 'c2'] },
      { codes: { any: ['c1', 'c2'] } },
      { codes: { all: ['c1', 'c2'] } },
      { codes: { all: ['c1'], any: ['c2', 'c3'] } },
      { roles: ['admin', 'ops'] },
      { roles: { all: ['admin'], any: ['ops', 'auditor'] } },
      { codes: ['c1'], roles: ['admin'], mode: 'any' },
      { codes: ['c1'], roles: ['admin'], mode: 'all' },
    ]
    const subjects = [
      subject([], []),
      subject(['admin'], []),
      subject(['ops'], []),
      subject(['admin', 'ops'], []),
      subject([], ['c1']),
      subject([], ['c2']),
      subject([], ['c1', 'c2']),
      subject([], ['c1', 'c3']),
      subject(['admin'], ['c1']),
      subject(['ops'], ['c1']),
    ]

    for (const rule of rules) {
      for (const subj of subjects) {
        const r = both(rule, subj)
        expect(r.compiled, `expr mismatch for ${JSON.stringify(rule)} / ${JSON.stringify(subj)}`).toBe(r.direct)
        expect(isVisible({ visibleOn: compileAccessExpr(rule) }, { accessSubject: subj })).toBe(r.direct)
      }
    }

    expect(evaluateAccess({ codes: ['c1', 'c2'] }, subject([], ['c2']))).toBe(true)
    expect(evaluateAccess({ codes: { all: ['c1', 'c2'] } }, subject([], ['c2']))).toBe(false)
    expect(evaluateAccess({ codes: { all: ['c1', 'c2'] } }, subject([], ['c1', 'c2']))).toBe(true)
    expect(evaluateAccess({ codes: { all: ['c1'], any: ['c2', 'c3'] } }, subject([], ['c1', 'c2']))).toBe(true)
    expect(evaluateAccess({ codes: { all: ['c1'], any: ['c2', 'c3'] } }, subject([], ['c1']))).toBe(false)
    expect(evaluateAccess({ codes: { all: ['c1'], any: ['c2', 'c3'] } }, subject([], ['c1', 'c3']))).toBe(true)
    expect(evaluateAccess({ codes: ['c1'], roles: ['admin'], mode: 'all' }, subject(['admin'], []))).toBe(false)
    expect(evaluateAccess({ codes: ['c1'], roles: ['admin'], mode: 'all' }, subject(['admin'], ['c1']))).toBe(true)
    expect(evaluateAccess({ codes: ['c1'], roles: ['admin'] }, subject(['admin'], []))).toBe(true)

    const detail = evaluateAccessDetail({ codes: ['c1'] }, subject([], []))
    expect(detail.allowed).toBe(false)
    expect(typeof detail.reason).toBe('string')
  })

  it('权限码/角色非法字符（引号、空格、括号、分号等）抛 INVALID_ACCESS_RULE 且 path 精确', () => {
    const badTokens = ["a');alert(1)//", 'has space', 'paren(1)', 'double"quote', "single'quote", 'dollar$', 'cur{}ly', 'back\\slash', 'semi;colon', '']
    for (const token of badTokens) {
      for (const field of ['codes', 'roles'] as const) {
        let caught: unknown
        try {
          compileAccessExpr({ [field]: [token] } as ProAccessRule, 'accessSubject', { path: 'pages[2].access' })
        } catch (err) {
          caught = err
        }
        expect(caught).toBeInstanceOf(ProCompileError)
        expect((caught as ProCompileError).code).toBe('INVALID_ACCESS_RULE')
        expect((caught as ProCompileError).path).toBe(`pages[2].access.${field}[0]`)
      }
    }
    expect(() => evaluateAccess({ codes: ['bad code'] }, subject([], []))).toThrow(ProCompileError)
  })

  it('accessExpr 拒绝 eval/Function/import/constructor/proto 与分号、赋值、反引号，放行比较表达式', () => {
    const badExprs = [
      'eval("1")',
      'window.EVAL (1)',
      'new Function("return 1")()',
      'Function("x")',
      'import("x")',
      'foo.constructor',
      '__proto__',
      'obj.prototype',
      'a; b',
      '`template`',
      'x = 1',
      'x=1',
    ]
    for (const expr of badExprs) {
      expect(() => projectAccessOnNode({ type: 'button', label: 'x' }, { accessExpr: expr }), expr).toThrow(ProCompileError)
    }

    const okExpr = 'ownerId == accessSubject.userId && level >= 2 && flag != 0'
    const compiled = compileAccessExpr(okExpr, 'accessSubject')
    expect(evalExpression(compiled, { ownerId: 'u1', level: 3, flag: 1, accessSubject: { userId: 'u1' } })).toBe(true)
    expect(evalExpression(compiled, { ownerId: 'u2', level: 3, flag: 1, accessSubject: { userId: 'u1' } })).toBe(false)
    expect(compileAccessExpr({ codes: { all: ['doc:edit'] } })).toContain("ARRAYINCLUDES(accessSubject.codes, 'doc:edit')")
  })

  it('accessExpr 通过 compileNodeAccessInSchema 参与 visibleOn/disabledOn 并在公式引擎真实求值', () => {
    const schema = {
      type: 'page',
      body: [
        {
          type: 'button',
          label: '行编辑',
          access: { codes: ['doc:edit'] },
          accessExpr: 'ownerId == accessSubject.userId',
          accessOnDeny: 'disable',
        },
      ],
    }
    // access 规则与节点级 accessExpr 同时存在时 && 组合
    const out = compileNodeAccessInSchema(schema) as typeof schema
    const btn = out.body[0] as Record<string, unknown>
    expect(btn.disabledOn).toBeTypeOf('string')
    expect('access' in btn).toBe(false)
    expect('accessExpr' in btn).toBe(false)
    expect('accessOnDeny' in btn).toBe(false)

    const allowedData = { ownerId: 'u1', accessSubject: { userId: 'u1', roles: [], codes: ['doc:edit'] } }
    const wrongOwner = { ownerId: 'u2', accessSubject: { userId: 'u1', roles: [], codes: ['doc:edit'] } }
    const noCode = { ownerId: 'u1', accessSubject: { userId: 'u1', roles: [], codes: [] } }
    expect(isDisabled(btn, allowedData)).toBe(false)
    expect(isDisabled(btn, wrongOwner)).toBe(true)
    expect(isDisabled(btn, noCode)).toBe(true)
  })

  it('菜单 onDeny:disable 明确抛 INVALID_ACCESS_RULE 提示改用 forbidden', () => {
    let err: unknown
    try {
      projectAccessOnNode(
        { label: '受限菜单', url: '/restricted', access: { codes: ['m:view'] } },
        { position: 'menu', subject: subject([], []), onDeny: 'disable', path: 'pages[1]' },
      )
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(ProCompileError)
    expect((err as ProCompileError).code).toBe('INVALID_ACCESS_RULE')
    expect((err as ProCompileError).path).toContain('pages[1]')
    expect((err as Error).message).toContain('forbidden')
  })

  it('按钮四态映射：disable 禁用并 0 放行条件、hide 合并 visibleOn、fallback 兄弟互斥且恰好一个可见', () => {
    const original = { type: 'button', label: '保存', visibleOn: 'canRender', disabledOn: 'legacyDisabled' }
    deepFreeze(original)

    const disabled = projectAccessOnNode(original, { access: { codes: ['x:save'] }, onDeny: 'disable' }) as Record<string, unknown>
    expect(disabled.disabledOn).toBeTypeOf('string')
    expect('access' in disabled).toBe(false)
    expect('accessOnDeny' in disabled).toBe(false)
    expect(isDisabled(disabled, { canRender: true, legacyDisabled: false, accessSubject: subject([], ['x:save']) })).toBe(false)
    expect(isDisabled(disabled, { canRender: true, legacyDisabled: false, accessSubject: subject([], []) })).toBe(true)
    expect(isDisabled(disabled, { canRender: true, legacyDisabled: true, accessSubject: subject([], ['x:save']) })).toBe(true)

    const nodeForbidden = projectAccessOnNode(original, { access: { roles: ['admin'] }, onDeny: 'forbidden' }) as Record<string, unknown>
    expect(nodeForbidden.disabledOn).toBeTypeOf('string')
    expect(isDisabled(nodeForbidden, { legacyDisabled: false, accessSubject: subject([], []) })).toBe(true)

    const hidden = projectAccessOnNode(original, { access: { codes: ['x:save'] }, onDeny: 'hide' }) as Record<string, unknown>
    expect(isVisible(hidden, { canRender: true, accessSubject: subject([], ['x:save']) })).toBe(true)
    expect(isVisible(hidden, { canRender: true, accessSubject: subject([], []) })).toBe(false)
    expect(isVisible(hidden, { canRender: false, accessSubject: subject([], ['x:save']) })).toBe(false)

    const fallbackSchema = { type: 'alert', title: '降级提示', data: { keep: 1 } }
    const pair = projectAccessOnNode(original, {
      access: { codes: ['x:save'] },
      onDeny: 'fallback',
      fallback: fallbackSchema,
    }) as Array<Record<string, unknown>>
    expect(Array.isArray(pair)).toBe(true)
    expect(pair).toHaveLength(2)

    for (const canRender of [true, false]) {
      for (const codes of [['x:save'], []] as string[][]) {
        const data = { canRender, accessSubject: subject([], codes) }
        const visCount = pair.filter((n) => isVisible(n, data)).length
        expect(visCount).toBe(canRender ? 1 : 0)
      }
    }
    ;(pair[1].data as { keep: number }).keep = 99
    expect(fallbackSchema.data.keep).toBe(1)

    const pureExprAllowed = projectAccessOnNode({ type: 'button', label: '纯行级' }, {
      accessExpr: 'ownerId == accessSubject.userId',
      onDeny: 'fallback',
      fallback: { type: 'tpl', tpl: '只读' },
    }) as Array<Record<string, unknown>>
    const allowedRow = { ownerId: 'u1', accessSubject: { userId: 'u1', roles: [], codes: [] } }
    const otherRow = { ownerId: 'u2', accessSubject: { userId: 'u1', roles: [], codes: [] } }
    expect(isVisible(pureExprAllowed[0], allowedRow)).toBe(true)
    expect(isVisible(pureExprAllowed[1], allowedRow)).toBe(false)
    expect(isVisible(pureExprAllowed[0], otherRow)).toBe(false)
    expect(isVisible(pureExprAllowed[1], otherRow)).toBe(true)
  })

  it('compileNodeAccessInSchema 展平兄弟数组、支持 rules 字典与 accessExpr 字段且跳过 data/props 纯数据键', () => {
    const input = {
      type: 'page',
      data: { access: { codes: ['do-not-touch'] } },
      props: { accessExpr: 'keepMe' },
      body: [
        { type: 'button', name: 'b1', access: 'ruleEdit', accessOnDeny: 'fallback', fallback: { type: 'tpl', tpl: '无权限降级' } },
        {
          type: 'operation',
          buttons: [
            { type: 'button', name: 'b2', access: { roles: ['owner'] }, accessOnDeny: 'disable' },
            { type: 'button', name: 'b3', accessExpr: 'row.ownerId == accessSubject.userId' },
          ],
        },
      ],
    }
    deepFreeze(input)
    const out = compileNodeAccessInSchema(input, { rules: { ruleEdit: { codes: ['entry:edit'] } } }) as Record<string, any>
    expect(out.data.access).toEqual({ codes: ['do-not-touch'] })
    expect(out.props.accessExpr).toBe('keepMe')
    expect(Array.isArray(out.body[0])).toBe(false)
    expect(out.body).toHaveLength(3)
    expect(out.body[0].visibleOn).toContain("ARRAYINCLUDES(accessSubject.codes, 'entry:edit')")
    expect(out.body[1].visibleOn).toContain('!')
    expect(out.body[0]['access']).toBeUndefined()
    const opButtons = out.body[2].buttons
    expect(opButtons).toHaveLength(2)
    expect(opButtons[0].disabledOn).toContain('accessSubject.roles')
    expect(opButtons[1].visibleOn).toContain('accessSubject.userId')
  })
})
