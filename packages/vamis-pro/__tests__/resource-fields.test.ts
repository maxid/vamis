import { describe, expect, it } from 'vitest'
import { ProCompileError, compileProFields } from '../src'
import type { ProResourceField } from '../src'

function catchPro(fn: () => unknown): ProCompileError {
  try {
    fn()
  } catch (err) {
    expect(err).toBeInstanceOf(ProCompileError)
    return err as ProCompileError
  }
  throw new Error('expected ProCompileError')
}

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

describe('resource fields: compileProFields 表单项与列优先级', () => {
  it('form 模式默认 type input-text、保留标准校验字段并展开安全 formProps（标准属性优先）', () => {
    const fields: ProResourceField[] = [
      {
        name: 'score',
        label: '评分',
        type: 'biz-score',
        required: true,
        validations: { max: 10 },
        disabledOn: 'locked === true',
        placeholder: '0-10',
        formProps: { max: 10, prefix: '¥', label: '被覆盖标签', name: 'hacked', type: 'input-number', extra: { arr: [1, 2] } },
      },
      { name: 'plain', label: '普通' },
    ]
    const frozen = deepFreeze(fields)
    const before = JSON.stringify(frozen)
    const out = compileProFields(frozen, 'form')
    expect(JSON.stringify(frozen)).toBe(before)
    expect(out[0]).toMatchObject({
      type: 'biz-score',
      name: 'score',
      label: '评分',
      required: true,
      validations: { max: 10 },
      disabledOn: 'locked === true',
      placeholder: '0-10',
      max: 10,
      prefix: '¥',
      extra: { arr: [1, 2] },
    })
    expect(out[1]).toEqual({ type: 'input-text', name: 'plain', label: '普通' })
    for (const item of out) {
      expect(JSON.parse(JSON.stringify(item))).toEqual(item)
    }
  })

  it('formProps 深拷贝不共享引用，输入输出引用交集为 0', () => {
    const fields: ProResourceField[] = [{ name: 'n', label: 'N', formProps: { max: 5, nested: { list: [1, 2, 3] } } }]
    const outA = compileProFields(fields, 'form')
    const outB = compileProFields(fields, 'form')
    const inRefs = collectRefs(fields)
    for (const r of collectRefs(outA)) {
      expect(inRefs.has(r)).toBe(false)
      expect(collectRefs(outB).has(r)).toBe(false)
    }
    ;((outA[0] as Record<string, unknown>).nested as Record<string, unknown>).list = [99]
    expect(JSON.stringify(fields)).toContain('1,2,3')
  })

  it('formProps 危险键、onEvent、函数（含嵌套）、js: 字符串与原型污染键一律抛 INVALID_RESOURCE_SPEC 精确 path', () => {
    const badCases: Array<[Record<string, unknown>, string]> = [
      [{ adaptor: 'return payload' }, 'fields[0].formProps.adaptor'],
      [{ onClick: 'console.log(1)' }, 'fields[0].formProps.onClick'],
      [{ onEvent: { click: { actions: [] } } }, 'fields[0].formProps.onEvent'],
      [{ cb: () => 1 }, 'fields[0].formProps.cb'],
      [{ nested: { list: [{ deepFn: () => 2 }] } }, 'fields[0].formProps.nested.list[0].deepFn'],
      [{ handler: 'js:alert(1)' }, 'fields[0].formProps.handler'],
      [JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>, 'fields[0].formProps.__proto__'],
      [{ constructor: { name: 'x' } }, 'fields[0].formProps.constructor'],
      [{ prototype: {} }, 'fields[0].formProps.prototype'],
    ]
    for (const [formProps, expectedPath] of badCases) {
      const err = catchPro(() => compileProFields([{ name: 'x', formProps }], 'form'))
      expect(err.code).toBe('INVALID_RESOURCE_SPEC')
      expect(err.path).toBe(expectedPath)
    }
  })

  it('字段 name/type 与 fields 数组非法时报 INVALID_RESOURCE_SPEC 精确 path', () => {
    const e1 = catchPro(() => compileProFields([{ name: '', label: '空' } as ProResourceField], 'form'))
    expect(e1.code).toBe('INVALID_RESOURCE_SPEC')
    expect(e1.path).toBe('fields[0].name')

    const e2 = catchPro(() => compileProFields([{ name: 'a', label: 'A' }, { label: '缺名' }] as ProResourceField[], 'form'))
    expect(e2.path).toBe('fields[1].name')

    const e3 = catchPro(() => compileProFields([{ name: 'a', type: 123 as unknown as string }], 'form'))
    expect(e3.path).toBe('fields[0].type')

    expect(catchPro(() => compileProFields(null as unknown as ProResourceField[], 'form')).path).toBe('fields')
  })

  it('列展示 type 优先级链：display.list > columnProps > dict/options mapping > 安全只读映射 > 纯文本兜底', () => {
    const dicts = {
      status: { options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] },
      remote: { source: '/api/dicts/remote', labelField: 'name', valueField: 'code' },
    }
    const fields: ProResourceField[] = [
      { name: 'f0', label: 'L0', type: 'select', options: [{ label: 'A', value: 'a' }], columnProps: { type: 'tag' }, display: { list: { type: 'status' } } },
      { name: 'f1', label: 'L1', type: 'select', dict: 'status', columnProps: { type: 'tag', width: 120 } },
      { name: 'f2', label: 'L2', type: 'select', dict: 'status' },
      { name: 'f3', label: 'L3', type: 'select', dict: 'remote' },
      { name: 'f4', label: 'L4', type: 'input-number' },
      { name: 'f5', label: 'L5', type: 'input-date' },
      { name: 'f6', label: 'L6', type: 'input-datetime' },
      { name: 'biz', label: '评分', type: 'biz-score' },
      { name: 'textField', label: '文本', type: 'input-text' },
    ]
    const cols = compileProFields(fields, 'list', { dicts })
    expect(cols[0]).toEqual({ name: 'f0', label: 'L0', type: 'status' })
    expect(cols[1]).toEqual({ name: 'f1', label: 'L1', type: 'tag', width: 120 })
    expect(cols[2]).toEqual({ name: 'f2', label: 'L2', type: 'mapping', map: { pending: '待处理', done: '已完成' } })
    expect(cols[3]).toEqual({
      name: 'f3',
      label: 'L3',
      type: 'mapping',
      source: { method: 'get', url: '/api/dicts/remote' },
      labelField: 'name',
      valueField: 'code',
    })
    expect(cols[4]).toEqual({ name: 'f4', label: 'L4', type: 'number' })
    expect(cols[5]).toEqual({ name: 'f5', label: 'L5', type: 'date' })
    expect(cols[6]).toEqual({ name: 'f6', label: 'L6', type: 'datetime' })
    expect(cols[7]).toEqual({ name: 'biz', label: '评分' })
    expect('type' in cols[7]!).toBe(false)
    expect(cols[8]).toEqual({ name: 'textField', label: '文本' })
    expect('type' in cols[8]!).toBe(false)
  })

  it('columnProps 危险键拒绝 path 精确到 fields[i].columnProps.<key>', () => {
    const err = catchPro(() => compileProFields([
      { name: 'a' },
      { name: 'b', columnProps: { adaptor: 'return {}' } },
    ], 'list'))
    expect(err.code).toBe('INVALID_RESOURCE_SPEC')
    expect(err.path).toBe('fields[1].columnProps.adaptor')

    const fnErr = catchPro(() => compileProFields([
      { name: 'b', columnProps: { custom: () => 1 } },
    ], 'list'))
    expect(fnErr.path).toBe('fields[0].columnProps.custom')
  })

  it('form 模式 dict 同源编译为 options/source 且不篡改字段控件 type；悬空 dict 抛 fields[i].dict', () => {
    const dicts = {
      status: { options: [{ label: '待处理', value: 'pending' }] },
      remote: { source: { operation: 'dict.remote' } },
    }
    const items = compileProFields([
      { name: 'st', label: '状态', type: 'select', dict: 'status' },
      { name: 'numDict', label: '数字字典', type: 'input-number', options: [{ label: '一', value: 1 }] },
      { name: 'rm', label: '远字', type: 'select', dict: 'remote' },
    ], 'form', { dicts })
    expect(items[0]).toMatchObject({ type: 'select', options: [{ label: '待处理', value: 'pending' }] })
    expect(items[1]).toMatchObject({ type: 'input-number', options: [{ label: '一', value: 1 }] })
    expect(items[2]).toMatchObject({ type: 'select', source: { method: 'get', operation: 'dict.remote' } })
    expect('url' in (items[2]!.source as Record<string, unknown>)).toBe(false)

    const err = catchPro(() => compileProFields([
      { name: 'a' },
      { name: 'b', dict: 'missingDict' },
    ], 'form', { dicts }))
    expect(err.code).toBe('INVALID_RESOURCE_SPEC')
    expect(err.path).toBe('fields[1].dict')
  })

  it('filter 模式强制剔除 sensitive（即使 filterable: true）与非 filterable 字段', () => {
    const items = compileProFields([
      { name: 'title', label: '标题', filterable: true },
      { name: 'phone', label: '手机号', filterable: true, sensitive: true },
      { name: 'optOut', label: '不筛', filterable: false },
      { name: 'listOnly', label: '仅列表', views: ['list'] },
    ], 'filter')
    expect(items.map((i) => i.name)).toEqual(['title'])
  })

  it('detail 模式生成 property items，access 规则生成原生表达式并校验危险码', () => {
    const items = compileProFields([
      { name: 'status', label: '状态', dict: { options: [{ label: '完成', value: 'done' }] } },
      { name: 'remark', label: '备注' },
    ], 'detail')
    expect(items[0]).toEqual({
      label: '状态',
      span: 1,
      content: { type: 'mapping', name: 'status', map: { done: '完成' } },
    })
    expect(items[1]).toEqual({ label: '备注', span: 1, content: '${remark}' })

    const withAccess = compileProFields([
      { name: 'code', label: '编码', access: { codes: ['order:view'] }, visibleOn: 'active === true' },
    ], 'form')
    expect(String(withAccess[0]!.visibleOn)).toContain('active === true')
    expect(String(withAccess[0]!.visibleOn)).toContain("ARRAYINCLUDES(accessSubject.codes, 'order:view')")

    const badCode = catchPro(() => compileProFields([
      { name: 'code', access: { codes: ["a');alert(1)//"] } },
    ], 'form'))
    expect(badCode.code).toBe('INVALID_ACCESS_RULE')
  })
})
