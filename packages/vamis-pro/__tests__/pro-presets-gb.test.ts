import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  ProCompileError,
  compileProDescriptions,
  compileProStatFilterCards,
  validateProBindings,
  type ProResourceField,
} from '../src'

type Rec = Record<string, unknown>
type BuildFn = (...args: never[]) => unknown

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}

function collectRefs(root: unknown, into = new Set<object>()): Set<object> {
  if (!root || typeof root !== 'object') return into
  if (into.has(root)) return into
  into.add(root)
  if (Array.isArray(root)) {
    for (const item of root) collectRefs(item, into)
  } else {
    for (const key of Object.keys(root)) collectRefs((root as Rec)[key], into)
  }
  return into
}

function expectPure(fn: BuildFn, args: unknown[]) {
  const frozen = deepFreeze(structuredClone(args))
  const outA = fn(...(frozen as never[])) as SchemaObject
  const outB = fn(...(frozen as never[])) as SchemaObject
  expect(JSON.stringify(outA)).toBe(JSON.stringify(outB))
  expect(JSON.parse(JSON.stringify(outA))).toEqual(outA)

  const inputRefs = collectRefs(frozen)
  const refsA = collectRefs(outA)
  for (const r of collectRefs(outB)) expect(refsA.has(r)).toBe(false)
  for (const r of refsA) expect(inputRefs.has(r)).toBe(false)

  const stack: unknown[] = [outA]
  while (stack.length) {
    const cur = stack.pop()
    if (cur === null || typeof cur !== 'object') {
      expect(['function', 'symbol', 'bigint', 'undefined']).not.toContain(typeof cur)
      continue
    }
    if (Array.isArray(cur)) {
      stack.push(...cur)
      continue
    }
    expect(Object.getPrototypeOf(cur)).toBe(Object.prototype)
    for (const k of Object.keys(cur)) {
      expect((cur as Rec)[k]).not.toBeUndefined()
      stack.push((cur as Rec)[k])
    }
  }
  expect(JSON.stringify(outA)).not.toContain('<script')
  expect(JSON.stringify(outA)).not.toContain('javascript:')
  expect(validateProBindings(outA)).toEqual([])
  return outA
}

const fields: ProResourceField[] = [
  { name: 'code', label: '编号', colSpan: 2 },
  { name: 'status', label: '状态', dict: 'status', colSpan: 1 },
  { name: 'owner', label: '负责人', visibleOn: 'showOwner === true' },
]

const dicts = {
  status: { options: [{ label: '启用中', value: 'enabled' }, { label: '停用', value: 'disabled' }] },
}

describe('compileProDescriptions 预置纯函数', () => {
  it('options 与数组重载产出原生 property（含字典 mapping、span、visibleOn、column、title），满足纯度与零共享引用', () => {
    const out = expectPure(compileProDescriptions as unknown as BuildFn, [{ fields, dicts, column: 2, title: '基础信息', mode: 'simple' }]) as SchemaObject
    expect(out).toMatchObject({ type: 'property', column: 2, title: '基础信息', mode: 'simple' })
    const items = out.items as SchemaObject[]
    expect(items).toHaveLength(3)
    expect(items[0]).toMatchObject({ label: '编号', content: '${code}', span: 2 })
    expect(items[1]).toMatchObject({
      label: '状态',
      span: 1,
      content: { type: 'mapping', name: 'status', map: { enabled: '启用中', disabled: '停用' } },
    })
    expect(items[2]!.visibleOn).toBe('showOwner === true')

    const arrOver = compileProDescriptions([{ name: 'code', label: '编号' }]) as SchemaObject
    expect(arrOver.column).toBe(3)
    expect((arrOver.items as SchemaObject[])[0]!.label).toBe('编号')

    const itemsAlias = compileProDescriptions({ items: fields, dicts, column: 1 }) as SchemaObject
    expect(itemsAlias.column).toBe(1)
  })

  it('非法 column / 缺 fields / 非法 mode 抛 ProCompileError', () => {
    expect(() => compileProDescriptions({ fields, column: 0 })).toThrow(ProCompileError)
    expect(() => compileProDescriptions({} as never)).toThrow(ProCompileError)
    expect(() => compileProDescriptions({ fields, mode: 'grid' as never })).toThrow(ProCompileError)
  })
})

describe('compileProStatFilterCards 预置纯函数', () => {
  it('产出原生 grid+card 指标卡，每卡 itemAction reload 目标 CRUD 且 data 只含对应 filterField/filterValue', () => {
    const cards = [
      { label: '全部', value: 128, filterField: 'status', filterValue: '' },
      { label: '待审核', value: 12, filterField: 'status', filterValue: 'pending', icon: 'fa fa-clock', theme: 'warning' },
      { label: '已通过', valueExpr: '${approvedTotal}', filterField: 'status', filterValue: 'approved' },
    ]
    const out = expectPure(compileProStatFilterCards as unknown as BuildFn, [{ cards, target: 'orderCrud' }]) as SchemaObject
    expect(out.type).toBe('grid')
    const cols = out.columns as SchemaObject[]
    expect(cols).toHaveLength(3)
    const c0 = cols[0]!.body as SchemaObject
    const c1 = cols[1]!.body as SchemaObject
    const c2 = cols[2]!.body as SchemaObject
    expect(c0).toMatchObject({
      type: 'card',
      title: '全部',
      body: 128,
      itemAction: { actionType: 'reload', target: 'orderCrud', data: { status: '' } },
    })
    expect(c1).toMatchObject({ title: '待审核', icon: 'fa fa-clock', theme: 'warning', itemAction: { target: 'orderCrud', data: { status: 'pending' } } })
    expect(c2.body).toBe('${approvedTotal}')

    const alias = compileProStatFilterCards({ items: [{ label: 'L', value: '5', filterField: 'kind', filterValue: 9 }], targetName: 'kindCrud' }) as SchemaObject
    const aliasCard = (alias.columns as SchemaObject[])[0]!.body as SchemaObject
    expect(aliasCard.itemAction).toEqual({ actionType: 'reload', target: 'kindCrud', data: { kind: 9 } })
  })

  it('空卡片、缺 target、缺 filterField、非纯 filterValue 抛 ProCompileError', () => {
    expect(() => compileProStatFilterCards({ cards: [], target: 't' })).toThrow(ProCompileError)
    expect(() => compileProStatFilterCards({ cards: [{ label: 'L', value: 1, filterField: 'f', filterValue: 1 }] })).toThrow(ProCompileError)
    expect(() => compileProStatFilterCards({ cards: [{ label: 'L', value: 1, filterField: '', filterValue: 1 }], target: 't' })).toThrow(ProCompileError)
    expect(() => compileProStatFilterCards({ cards: [{ label: 'L', value: 1, filterField: 'f', filterValue: () => 1 }], target: 't' })).toThrow(ProCompileError)
  })
})
