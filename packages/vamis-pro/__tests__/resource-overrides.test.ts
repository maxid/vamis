import { describe, expect, it } from 'vitest'
import { ProCompileError, mapSchemaNodes, withResourceActionOverrides } from '../src'

function collectRefs(root: unknown, into = new Set<object>()): Set<object> {
  if (!root || typeof root !== 'object') return into
  if (into.has(root)) return into
  into.add(root)
  if (Array.isArray(root)) {
    for (const item of root) collectRefs(item, into)
  } else {
    for (const value of Object.values(root as Record<string, unknown>)) collectRefs(value, into)
  }
  return into
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Record<string, unknown>)) deepFreeze((value as Record<string, unknown>)[key])
    Object.freeze(value)
  }
  return value
}

describe('resource overrides: mapSchemaNodes 与 withResourceActionOverrides', () => {
  it('mapSchemaNodes 按 predicate 定点改按钮 label、增删属性，返回全新深拷贝且不改入参', () => {
    const schema = {
      type: 'crud',
      body: [
        { type: 'button', name: 'keep', label: 'Old', legacy: true, body: [{ type: 'button', name: 'deepBtn', label: 'Old' }] },
      ],
      columns: [
        { type: 'operation', buttons: [{ type: 'button', name: 'rowBtn', label: 'Old' }] },
      ],
    }
    const frozen = deepFreeze(schema)
    const before = JSON.stringify(frozen)
    const out = mapSchemaNodes(
      frozen,
      (node) => node.type === 'button' && node.label === 'Old',
      (node) => {
        const { legacy: _drop, ...rest } = node as Record<string, unknown>
        return { ...rest, label: 'New', level: 'primary' } as never
      },
    )
    expect(JSON.stringify(frozen)).toBe(before)
    expect(JSON.parse(JSON.stringify(out))).toEqual(out)
    const row = out.columns[0] as Record<string, unknown>
    expect((row.buttons as Record<string, unknown>[])[0]).toMatchObject({ label: 'New', level: 'primary' })
    const outerBtn = (out.body as Record<string, unknown>[])[0]!
    expect(outerBtn.label).toBe('New')
    expect('legacy' in outerBtn).toBe(false)
    expect((outerBtn.body as Record<string, unknown>[])[0]!.label).toBe('New')

    const inRefs = collectRefs(frozen)
    for (const r of collectRefs(out)) expect(inRefs.has(r)).toBe(false)
  })

  it('mapSchemaNodes updater 可整体替换节点且不共享闭包引用，重复调用结果一致', () => {
    const sharedReplacement = { type: 'button', label: '替换' }
    const schema = { type: 'page', body: [{ type: 'tpl', tpl: 'a' }, { type: 'alert', typeName: 'x' }] }
    const out = mapSchemaNodes(schema, (n) => n.type === 'alert', () => sharedReplacement)
    expect(out.body).toEqual([{ type: 'tpl', tpl: 'a' }, { type: 'button', label: '替换' }])
    expect(collectRefs(out).has(sharedReplacement)).toBe(false)
    expect(out.body[1]).not.toBe(sharedReplacement)
  })

  it('withResourceActionOverrides 只覆盖显式动作键，api.data 等普通对象逐键合并，数组整体替换，零共享引用', () => {
    const base = {
      create: { url: '/api/a', method: 'post', data: { x: '1', y: '2' }, dataFields: ['a', 'b'] },
      update: { url: '/api/u', method: 'put', data: { keep: '1' } },
    }
    const overrides = {
      create: { url: '/api/a2', data: { y: '20', z: '30' }, dataFields: ['c'] },
      customAction: { operation: 'custom.run' },
    }
    const frozenBase = deepFreeze(structuredClone(base))
    const frozenOverrides = deepFreeze(structuredClone(overrides))
    const before = JSON.stringify(frozenBase)

    const out = withResourceActionOverrides(frozenBase, frozenOverrides)
    expect(out.create).toEqual({
      url: '/api/a2',
      method: 'post',
      data: { x: '1', y: '20', z: '30' },
      dataFields: ['c'],
    })
    expect(out.update).toEqual(base.update)
    expect((out as Record<string, unknown>).customAction).toEqual({ operation: 'custom.run' })
    expect(JSON.stringify(frozenBase)).toBe(before)
    expect(JSON.parse(JSON.stringify(out))).toEqual(out)
    expect(JSON.stringify(withResourceActionOverrides(frozenBase, frozenOverrides))).toBe(JSON.stringify(out))

    const inRefs = collectRefs(frozenBase)
    for (const r of collectRefs(overrides)) inRefs.add(r)
    for (const r of collectRefs(out)) expect(inRefs.has(r)).toBe(false)
  })

  it('withResourceActionOverrides 拒绝函数、adaptor/onClick、原型污染键与非普通对象 patch', () => {
    const base = { create: { url: '/a' } }
    const badList: Array<Record<string, unknown>> = [
      { create: { apiFn: () => 1 } },
      { create: { adaptor: 'return data' } },
      { create: { onClick: 'alert(1)' } },
      { create: JSON.parse('{"__proto__":{"x":1}}') },
      { create: 'bad-patch' as unknown as Record<string, unknown> },
    ]
    for (const overrides of badList) {
      let caught: unknown
      try {
        withResourceActionOverrides(base, overrides as Record<string, Record<string, unknown>>)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ProCompileError)
      expect((caught as ProCompileError).code).toBe('INVALID_RESOURCE_SPEC')
    }
  })
})
