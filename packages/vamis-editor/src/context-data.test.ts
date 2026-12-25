import { describe, expect, it } from 'vitest'
import { findContextDataFromElement, safeStringifyContextData } from './context-data'

describe('findContextDataFromElement', () => {
  it('walks up the component parent chain and prefers props.schema + props.data', () => {
    const rendererData = { username: 'vamis', nested: { count: 2 } }
    const outerData = { username: 'outer' }
    const rendererVm = {
      props: { schema: { type: 'input-text' }, data: rendererData },
      parent: {
        props: { data: outerData },
        parent: null,
      },
    }
    const el = {
      __vueParentComponent: {
        props: { type: 'div' },
        parent: rendererVm,
      },
    }

    const found = findContextDataFromElement(el)
    expect(found).toBe(rendererData)
  })

  it('falls back to the closest ancestor props.data object when no renderer instance matches', () => {
    const containerData = { list: [1, 2, 3] }
    const el = {
      __vueParentComponent: {
        props: { schema: { type: 'wrapper' } },
        parent: {
          props: { data: containerData },
          parent: { props: { data: { far: true } } },
        },
      },
    }

    expect(findContextDataFromElement(el)).toBe(containerData)
  })

  it('finds the wrapped renderer child data domain under a SchemaRenderer component instance', () => {
    const ownData = { field: 'own-value' }
    const schemaRendererVm = {
      props: { schema: { type: 'input-text' } },
      subTree: {
        children: [
          { type: Symbol('div'), children: [{ type: 'button' }, { component: { props: { schema: { type: 'input-text' }, data: ownData } } }] },
        ],
      },
      parent: { props: { data: { field: 'parent-value' } } },
    }

    expect(findContextDataFromElement({ __vueParentComponent: schemaRendererVm })).toBe(ownData)
  })

  it('returns undefined when there is no element, no component, or only non-plain-object data', () => {
    expect(findContextDataFromElement(undefined)).toBeUndefined()
    expect(findContextDataFromElement(null)).toBeUndefined()
    expect(findContextDataFromElement({})).toBeUndefined()
    expect(
      findContextDataFromElement({
        __vueParentComponent: { props: { data: [1, 2] }, parent: { props: { data: 'text' } } },
      }),
    ).toBeUndefined()
  })
})

describe('safeStringifyContextData', () => {
  it('formats nested data as 2-space JSON while stripping $$ keys and functions', () => {
    const data = {
      name: 'vamis',
      '$$id': 'u:123',
      onChange: () => 'nope',
      profile: {
        age: 18,
        '$$meta': 'hidden',
        tags: ['a', 'b'],
        format: (v: string) => v,
      },
    }

    const json = safeStringifyContextData(data)
    expect(json).toBe(
      JSON.stringify({ name: 'vamis', profile: { age: 18, tags: ['a', 'b'] } }, null, 2),
    )
    expect(json).not.toContain('$$')
    expect(json).not.toContain('function')
    expect(json).toContain('\n  "profile": {\n    "age": 18')
  })

  it('handles circular references without throwing', () => {
    const data: Record<string, unknown> = { a: 1 }
    const child: Record<string, unknown> = { b: 2, root: data }
    data.child = child
    child.self = child

    const json = safeStringifyContextData(data)
    const parsed = JSON.parse(json)
    expect(parsed.a).toBe(1)
    expect(parsed.child.b).toBe(2)
    expect(parsed.child.self).toBe('[Circular]')
    expect(json).toContain('"root": "[Circular]"')
  })

  it('returns String(err) when serialization throws', () => {
    const broken = {
      get boom() {
        throw new Error('boom')
      },
    }
    expect(safeStringifyContextData(broken)).toBe('Error: boom')
  })
})

import {
  buildContextDataChain,
  findContextDataChainFromElement,
  sanitizeContextLayer,
} from './context-data'

describe('context data layers', () => {
  it('builds 当前/上层/上2层 from real __super chain without flattening parent keys into current layer', () => {
    const grand = { rootVar: 'r-val', shared: 'fromRoot' }
    const parent = { ...grand, pageVar: 'p-val', shared: 'fromPage', __super: grand }
    const current = {
      ...parent,
      formVar: 'f-val',
      shared: 'fromForm',
      $$id: 'u:node',
      __prev: { a: 1 },
      __changeReason: { type: 'input' },
      __scoped: { components: [1] },
      __env: { fetcher: () => {} },
      onChange: () => 1,
      __super: parent,
    }

    const chain = buildContextDataChain(current)
    expect(chain.map((l) => l.label)).toEqual(['当前', '上层', '上2层'])
    expect(chain[0].data.formVar).toBe('f-val')
    expect(chain[0].data.shared).toBe('fromForm')
    expect('pageVar' in chain[0].data).toBe(false)
    expect('$$id' in chain[0].data).toBe(false)
    expect(chain[1].data.pageVar).toBe('p-val')
    expect('formVar' in chain[1].data).toBe(false)
    expect(chain[2].data.rootVar).toBe('r-val')

    const serialized = JSON.stringify(chain)
    expect(serialized).not.toContain('__super')
    expect(serialized).not.toContain('__prev')
    expect(serialized).not.toContain('__changeReason')
    expect(serialized).not.toContain('__scoped')
  })

  it('supports prototype-chain parents and never loops on circular references', () => {
    const protoObj = { protoKey: 'yes', pageVar: 'p' }
    const child = Object.create(protoObj) as Record<string, unknown>
    child.ownKey = 'own'
    child.self = child

    const clean = sanitizeContextLayer(child)
    expect(clean.ownKey).toBe('own')
    expect('protoKey' in clean).toBe(false)
    expect(JSON.stringify(clean)).not.toContain('protoKey')

    const chain = buildContextDataChain(child)
    expect(chain[0].label).toBe('当前')
    expect(chain[1].data.protoKey).toBe('yes')
  })

  it('reads real Vue Scope chain from provides (Symbol vamis-scope) without mixing own keys', () => {
    const scopeSym = Symbol('vamis-scope')
    const rootScope = { data: { pageVar: 'p-val', rootOnly: 1 }, resolved: () => ({}), parent: undefined }
    const formScope = {
      data: { formVar: 'f-val' },
      resolved: () => ({}),
      parent: rootScope,
    }
    const refScope = { __v_isRef: true, value: formScope }
    const vm = {
      props: { schema: { type: 'form' }, data: { formVar: 'f-val', pageVar: 'p-val' } },
      provides: { [scopeSym]: refScope },
      parent: null,
    }
    const chain = findContextDataChainFromElement({ __vueParentComponent: vm })
    expect(chain).toHaveLength(2)
    expect(chain[0]).toEqual({ label: '当前', data: { formVar: 'f-val' } })
    expect(chain[1].data.pageVar).toBe('p-val')
    expect('formVar' in chain[1].data).toBe(false)
  })

  it('returns only 当前 when a flat single-layer object has no parent', () => {
    const chain = buildContextDataChain({ only: 1, $$internal: 'x' })
    expect(chain).toEqual([{ label: '当前', data: { only: 1 } }])
  })
})
