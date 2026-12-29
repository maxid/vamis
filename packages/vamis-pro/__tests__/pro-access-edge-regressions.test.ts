import { describe, expect, it } from 'vitest'
import { evalExpression } from '../../vamis-core/src/expr'
import { compileAccessExpr, compileNodeAccessInSchema, evaluateAccess } from '../src/access/rule'
import { mergeMixedAdminPages } from '../src/layouts/admin-menu'
import { ProCompileError } from '../src/error'

describe('G-C 边界回归：命名 accessExpr 解包与 mixed 分组/URL 合并保留规则', () => {
  it('命名规则引用 { accessExpr }（无 codes/roles）经 compileAccessExpr / projectAccessOnNode / compileNodeAccessInSchema 正常编译', () => {
    const rules = {
      ownRow: { accessExpr: 'ownerId == accessSubject.userId' },
      ownAndAdmin: { accessExpr: 'ownerId == accessSubject.userId', roles: { any: ['admin'] } },
    }
    const expr = compileAccessExpr('ownRow', 'accessSubject', { rules })
    expect(evalExpression(expr, { ownerId: 'u-1', accessSubject: { userId: 'u-1' } })).toBe(true)
    expect(evalExpression(expr, { ownerId: 'u-2', accessSubject: { userId: 'u-1' } })).toBe(false)

    const out = compileNodeAccessInSchema(
      {
        type: 'page',
        body: [
          { type: 'button', label: '命名表达式禁用', access: 'ownRow', accessOnDeny: 'disable' },
          { type: 'button', label: '内联对象表达式', access: { accessExpr: 'ownerId == accessSubject.userId' }, accessOnDeny: 'disable' },
        ],
      },
      { rules, defaultOnDeny: 'disable' },
    ) as { body: Array<Record<string, unknown>> }

    expect(out.body[0].disabledOn).toBeDefined()
    expect(evalExpression(String(out.body[0].disabledOn), { ownerId: 'u-2', accessSubject: { userId: 'u-1' } })).toBe(true)
    expect(evalExpression(String(out.body[0].disabledOn), { ownerId: 'u-1', accessSubject: { userId: 'u-1' } })).toBe(false)
    expect(evalExpression(String(out.body[1].disabledOn), { ownerId: 'u-1', accessSubject: { userId: 'u-1' } })).toBe(false)
  })

  it('危险命名 accessExpr 仍拒绝编译抛 INVALID_ACCESS_RULE', () => {
    expect(() =>
      compileAccessExpr('badExpr', 'accessSubject', { rules: { badExpr: { accessExpr: 'constructor.constructor("return 1")()' } } }),
    ).toThrowError(ProCompileError)
  })

  it('mixed 合并：本地分组 label 已翻译、后端分组 label 为词包 key 时仍能按位置合并分组且本地 access 不被去重顶掉', () => {
    const local = [
      {
        label: '业务管理',
        children: [
          { url: '/orders', label: '订单', access: { codes: { all: ['order:view'] } }, onDeny: 'forbidden' },
          { url: '/reports', label: '报表' },
        ],
      },
    ]
    const backend = [
      {
        label: 'ProDemo.nav.business',
        children: [
          { url: '/orders', label: '订单' },
          { url: '/reports', label: '报表' },
          { url: '/extra', label: '后端额外' },
        ],
      },
    ]
    const merged = mergeMixedAdminPages(local, backend) as Array<Record<string, unknown>>
    const groups = merged.filter((m) => Array.isArray(m.children))
    expect(groups).toHaveLength(1)
    const children = groups[0].children as Array<Record<string, unknown>>
    const orders = children.filter((c) => c.url === '/orders')
    expect(orders).toHaveLength(1)
    expect(orders[0].access).toEqual({ codes: { all: ['order:view'] } })
    expect(orders[0].onDeny).toBe('forbidden')
    expect(children.map((c) => c.url)).toContain('/extra')
  })

  it('mixed 合并：不同分组容器下相同解析后 URL 的本地规则不被去重丢弃；冲突 access 仍抛 INVALID_ACCESS_RULE', () => {
    const local = [
      {
        label: '本地组',
        children: [{ url: '/items', label: '本地条目', access: { codes: { all: ['item:view'] } } }],
      },
    ]
    const backend = [
      { url: '/items', label: '后端条目' },
    ]
    const merged = mergeMixedAdminPages(local, backend) as Array<Record<string, unknown>>
    const found: Array<Record<string, unknown>> = []
    const walk = (list: Array<Record<string, unknown>>) => {
      for (const node of list) {
        if (node.url === '/items') found.push(node)
        if (Array.isArray(node.children)) walk(node.children as Array<Record<string, unknown>>)
      }
    }
    walk(merged)
    expect(found.length).toBeGreaterThanOrEqual(1)
    expect(found.some((n) => JSON.stringify(n.access).includes('item:view'))).toBe(true)

    expect(() =>
      mergeMixedAdminPages(
        [{ label: '组', url: '/grp-a', children: [{ url: 'sub', access: { codes: ['a'] } }] }],
        [{ label: '组二', children: [{ url: '/grp-a/sub', access: { codes: ['b'] } }] }],
      ),
    ).toThrowError(ProCompileError)
  })

  it('evaluateAccess 对命名 codes 规则保持正确判权', () => {
    expect(evaluateAccess('canEdit', { roles: [], codes: ['asset:edit'] }, { rules: { canEdit: { codes: { all: ['asset:edit'] } } } })).toBe(true)
    expect(evaluateAccess('canEdit', { roles: [], codes: [] }, { rules: { canEdit: { codes: { all: ['asset:edit'] } } } })).toBe(false)
  })
})
