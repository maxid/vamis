import { describe, expect, it } from 'vitest'
import { compileResourceCrud, validateProBindings, type ProCrudSpec } from '../src'

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Record<string, unknown>)) deepFreeze((value as Record<string, unknown>)[key])
    Object.freeze(value)
  }
  return value
}

describe('C10 validateProBindings 静态类型预检', () => {
  it('compileResourceCrud 原生 CRUD 产物返回 []；自定义 Block type 未声明时给精确 path，customTypes/knownTypes 声明后归零', () => {
    const base: ProCrudSpec = {
      resource: 'scores',
      fields: [
        { name: 'title', label: '标题', type: 'input-text' },
        { name: 'score', label: '评分', type: 'biz-score' },
      ],
      actions: {
        list: { url: '/api/scores' },
        create: { url: '/api/scores', method: 'post' },
      },
    }
    const nativeOut = compileResourceCrud({
      ...base,
      fields: [base.fields[0]!],
    })
    expect(validateProBindings(nativeOut)).toEqual([])

    const customOut = compileResourceCrud(base)
    const without = validateProBindings(customOut)
    expect(without.length).toBeGreaterThan(0)
    expect(without.every((d) => d.type === 'biz-score' && d.level === 'error')).toBe(true)
    expect(without.every((d) => d.path.startsWith('$.') && d.message.includes('biz-score'))).toBe(true)

    expect(validateProBindings(customOut, { customTypes: ['biz-score'] })).toEqual([])
    expect(validateProBindings(customOut, { knownTypes: ['biz-score'] })).toEqual([])
  })

  it('单个未知 type 返回 1 条诊断，path 为 $.body[0]，结构与 level 精确', () => {
    const schema = { type: 'form', body: [{ type: 'biz-score', name: 'score', label: '评分' }] }
    const diags = validateProBindings(schema)
    expect(diags).toHaveLength(1)
    expect(diags[0]).toEqual({
      path: '$.body[0]',
      type: 'biz-score',
      level: 'error',
      message: expect.stringContaining('biz-score'),
    })
  })

  it('嵌套 dialog/drawer/columns/buttons/bulkActions/filter/property.content 内未知 type 路径精确', () => {
    const schema = {
      type: 'page',
      body: [
        {
          type: 'crud',
          columns: [
            {
              type: 'operation',
              buttons: [{ type: 'button' }, { type: 'unknown-row-btn' }],
            },
            { type: 'unknown-col' },
          ],
          bulkActions: [{ type: 'unknown-bulk' }],
        },
        {
          type: 'button',
          actionType: 'dialog',
          dialog: { title: 'D', body: [{ type: 'unknown-dialog-input', name: 'x' }] },
        },
      ],
      drawer: { title: 'W', body: [{ type: 'unknown-drawer-input' }] },
      filter: { type: 'form', body: [{ type: 'unknown-filter-input' }] },
      items: [{ label: '字段', content: { type: 'unknown-mapping-like' } }],
    }
    deepFreeze(schema)
    const paths = validateProBindings(schema).map((d) => `${d.path}:${d.type}`).sort()
    expect(paths).toEqual([
      '$.body[0].bulkActions[0]:unknown-bulk',
      '$.body[0].columns[0].buttons[1]:unknown-row-btn',
      '$.body[0].columns[1]:unknown-col',
      '$.body[1].dialog.body[0]:unknown-dialog-input',
      '$.drawer.body[0]:unknown-drawer-input',
      '$.filter.body[0]:unknown-filter-input',
      '$.items[0].content:unknown-mapping-like',
    ].sort())
  })

  it('props/config/data/map/api/headers/options 内的业务 type 字段不误报；onEvent 内部不误报', () => {
    const schema = {
      type: 'biz-custom-panel',
      props: {
        type: 'not-a-schema',
        nested: { type: 'also-not' },
        items: [{ type: 'array-item-fake' }],
      },
      config: { type: 'config-fake' },
      data: { type: 'data-fake' },
      map: { type: 'map-fake' },
      api: { type: 'api-fake', url: '/x' },
      headers: { type: 'header-fake' },
      options: [{ label: 'A', value: 'a', type: 'option-fake' }],
      onEvent: { click: { actions: [{ type: 'action-fake', actionType: 'ajax' }] } },
      body: [{ type: 'input-text', name: 'real' }],
    }
    expect(validateProBindings(schema, { customTypes: ['biz-custom-panel'] })).toEqual([])
  })

  it('knownTypes 与内置集合合并而非替换；空/非对象输入安全返回 []，深冻结输入不变', () => {
    const schema = { type: 'page', body: [{ type: 'custom-x' }, { type: 'crud' }] }
    const before = JSON.stringify(schema)
    expect(validateProBindings(schema, { knownTypes: ['custom-x'] })).toEqual([])
    expect(JSON.stringify(schema)).toBe(before)

    for (const empty of [null, undefined, '', 0, 123, true, {}, []]) {
      expect(validateProBindings(empty)).toEqual([])
    }

    const arrRoot = [{ type: 'page', body: [{ type: 'bad-in-arr' }] }]
    expect(validateProBindings(arrRoot).map((d) => d.path)).toEqual(['$[0].body[0]'])

    const freshA = validateProBindings({ type: 'nope' })
    freshA.length = 0
    expect(validateProBindings({ type: 'nope' })).toHaveLength(1)
  })
})
