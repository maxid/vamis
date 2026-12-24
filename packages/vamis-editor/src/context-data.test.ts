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
