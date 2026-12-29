import { describe, expect, it } from 'vitest'
import { ProCompileError, compileProApiBinding, compileProDict } from '../src'

function catchPro(fn: () => unknown): ProCompileError {
  try {
    fn()
  } catch (err) {
    expect(err).toBeInstanceOf(ProCompileError)
    return err as ProCompileError
  }
  throw new Error('expected ProCompileError')
}

describe('resource dict: ProDictSpec 校验与同源性', () => {
  it('静态 options 派生 options 深拷贝与 map（含数字/布尔 value）', () => {
    const spec = {
      options: [
        { label: '启用', value: true },
        { label: '停用', value: false },
        { label: '高', value: 2 },
        { label: '甲', value: 'a' },
      ],
    }
    const compiled = compileProDict(spec, 'dicts.flag')
    expect(compiled.kind).toBe('static')
    expect(compiled.map).toEqual({ true: '启用', false: '停用', '2': '高', a: '甲' })
    compiled.options![0]!.label = '改了'
    expect(spec.options[0]!.label).toBe('启用')
  })

  it('远程 source 支持字符串 URL、url ApiObject 与 operation 绑定（operation 不带 url 键）', () => {
    const byStr = compileProDict({ source: '/api/dicts/city' }, 'dicts.city')
    expect(byStr.kind).toBe('remote')
    expect(byStr.source).toEqual({ method: 'get', url: '/api/dicts/city' })

    const byOp = compileProDict({ source: { operation: 'dict.city', method: 'post' } }, 'dicts.city')
    expect(byOp.source).toEqual({ method: 'post', operation: 'dict.city' })
    expect('url' in byOp.source!).toBe(false)

    const byApi = compileProDict({ api: { url: '/api/dicts/city2' }, labelField: 'name', valueField: 'code' }, 'dicts.city2')
    expect(byApi.source).toEqual({ method: 'get', url: '/api/dicts/city2' })
    expect(byApi.labelField).toBe('name')
    expect(byApi.valueField).toBe('code')
  })

  it('非法字典一律抛 INVALID_DICT 且 path 等于调用方传入路径', () => {
    const bad: unknown[] = [
      { options: [{ label: 'A', value: 'a' }], source: '/api/dict' },
      {},
      { options: 'not-array' },
      { options: [{ label: 'A' }] },
      { options: [{ label: 'A', value: { bad: 1 } }] },
      { source: '' },
      { source: '   ' },
      { source: {} },
      { source: '/a', api: { url: '/b' } },
      { source: 'javascript:alert(1)' },
      null,
    ]
    for (const d of bad) {
      const err = catchPro(() => compileProDict(d as never, 'dicts.custom'))
      expect(err.code).toBe('INVALID_DICT')
      expect(err.path).toBe('dicts.custom')
    }
  })

  it('compileProApiBinding 互斥校验、方法归一与 HTTP data/query 透传', () => {
    expect(compileProApiBinding({ url: '/api/x', method: 'POST', data: { a: 1 }, dataType: 'json' }, 'actions.create'))
      .toEqual({ method: 'post', url: '/api/x', data: { a: 1 }, dataType: 'json' })

    const both = catchPro(() => compileProApiBinding({ url: '/api/x', operation: 'op.x' }, 'actions.create'))
    expect(both.code).toBe('INVALID_RESOURCE_SPEC')
    expect(both.path).toBe('actions.create')

    const urlNum = catchPro(() => compileProApiBinding({ url: 42 as unknown as string }, 'actions.list'))
    expect(urlNum.path).toBe('actions.list')

    const rel = compileProApiBinding({ url: 'api/items/${id}' }, 'actions.update')
    expect(rel.url).toBe('api/items/${id}')
  })
})
