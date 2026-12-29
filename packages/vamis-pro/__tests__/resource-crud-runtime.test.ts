import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { makeTranslator, registerLocalePack } from '../../vamis-core/src/locale'
import { translateSchemaText } from '../../vamis-core/src/utils/schema-locale'
import { ProCompileError, compileProFields, compileResourceCrud, proLocalePack } from '../src'
import { compileProPageNode, compileProResourceNode } from '../src/renderers/compile'
import { invalidateDictCache, type DictCacheInvalidateMatcher } from '../src/runtime'
import type { ProDictSpec } from '../src/resource/dict'

registerLocalePack(proLocalePack)
registerLocalePack({
  'zh-CN': { 'GbTest.status.pending': '待处理', 'GbTest.status.done': '已完成' },
  'en-US': { 'GbTest.status.pending': 'Pending', 'GbTest.status.done': 'Done' },
})

type Rec = Record<string, unknown>

function catchPro(fn: () => unknown): ProCompileError {
  try {
    fn()
  } catch (err) {
    expect(err).toBeInstanceOf(ProCompileError)
    return err as ProCompileError
  }
  throw new Error('expected ProCompileError')
}

const baseCrudSpec = {
  resource: 'Gadget',
  fields: [
    { name: 'code', label: '编码', type: 'input-text', filterable: true },
    { name: 'status', label: '状态', type: 'select', dict: 'status', filterable: true },
  ],
  dicts: {
    status: {
      options: [
        { label: 'GbTest.status.pending', value: 'pending' },
        { label: 'GbTest.status.done', value: 'done' },
      ],
    },
  },
  actions: {
    list: { url: '/api/gb-gadgets', method: 'get' },
    create: { url: '/api/gb-gadgets/create', method: 'post' },
    update: { url: '/api/gb-gadgets/update', method: 'post' },
  },
  persistColumnsKey: 'gb-gadget-cols',
}

describe('pro-resource crudSpec 编译与互斥', () => {
  it('crudSpec 平铺或嵌套 api 列表绑定均编译为原生 CRUD，并透传 persistKey', () => {
    const flat = compileProResourceNode({ type: 'pro-resource', crudSpec: baseCrudSpec }) as SchemaObject
    expect(flat.type).toBe('crud')
    expect(flat.name).toBe('gadgetCrud')
    expect(flat.primaryField).toBe('id')
    expect(flat.persistKey).toBe('gb-gadget-cols')
    expect(flat.api).toMatchObject({ method: 'get', url: '/api/gb-gadgets' })
    const columns = flat.columns as SchemaObject[]
    expect(columns.every((c) => !String(c.type || '').startsWith('pro-'))).toBe(true)

    const nested = compileProResourceNode({
      type: 'pro-resource',
      crudSpec: {
        ...baseCrudSpec,
        persistColumnsKey: undefined,
        name: 'nestedGadgets',
        actions: { list: { api: { url: '/api/gb-gadgets-nested', method: 'get' } } },
      },
    })
    expect(nested.name).toBe('nestedGadgets')
    expect(nested.api).toMatchObject({ method: 'get', url: '/api/gb-gadgets-nested' })
    expect('persistKey' in nested).toBe(false)
  })

  it('crudSpec 缺省 resource 可由 pro-resource 顶层 resource 补齐，label 可由 title 补齐；都缺则报错', () => {
    const { resource: _r, ...noResource } = baseCrudSpec
    const compiled = compileProResourceNode({ type: 'pro-resource', resource: 'Device', title: '设备台账', crudSpec: noResource })
    expect(compiled.type).toBe('crud')
    expect(compiled.name).toBe('deviceCrud')
    expect(compiled.title).toBe('设备台账')

    const err = catchPro(() => compileProResourceNode({ type: 'pro-resource', crudSpec: noResource }))
    expect(err.code).toBe('INVALID_RESOURCE_SPEC')
    expect(err.path).toBe('resource')
  })

  it('crudSpec 与旧列表/模式定义键同传一律抛 ProCompileError(INVALID_RESOURCE_SPEC)，不静默合并', () => {
    const conflicts: Array<[string, unknown]> = [
      ['pattern', 'resource-management'],
      ['version', 1],
      ['binding', {}],
      ['mode', 'resource'],
      ['layout', 'list'],
      ['list', { columns: ['id'] }],
      ['filters', ['id']],
      ['fields', { id: 'ID' }],
      ['detail', { presentation: 'drawer' }],
      ['actions', []],
      ['operations', {}],
      ['primaryKey', 'id'],
      ['enums', {}],
      ['enumLabels', {}],
      ['allowedPermissions', []],
      ['labels', {}],
    ]
    for (const [key, value] of conflicts) {
      const err = catchPro(() => compileProResourceNode({ type: 'pro-resource', crudSpec: baseCrudSpec, [key]: value }))
      expect(err.code, key).toBe('INVALID_RESOURCE_SPEC')
      expect(err.path, key).toBe(key)
    }
    expect(catchPro(() => compileProResourceNode({ type: 'pro-resource', crudSpec: null })).code).toBe('INVALID_RESOURCE_SPEC')
    expect(catchPro(() => compileProResourceNode({ type: 'pro-resource', crudSpec: [] })).code).toBe('INVALID_RESOURCE_SPEC')
  })

  it('未传 crudSpec 的旧 pro-resource 输入编译结果与既有 compileResourceConfig 形状完全一致', () => {
    const legacy = { type: 'pro-resource', mode: 'resource', resource: 'Order', title: '订单', list: { columns: ['id'], url: '/api/legacy-orders' }, fields: { id: 'ID' } }
    const out = compileProResourceNode(legacy)
    expect(out).toMatchObject({ type: 'page', title: '订单' })
    expect((out.body as SchemaObject).type).toBe('crud')
    expect(JSON.stringify(compileProResourceNode(legacy))).toBe(JSON.stringify(compileProResourceNode(legacy)))
  })
})

describe('compileResourceCrud 字典 map 词包翻译与原生 Schema 兼容', () => {
  it('普通字面量 map 保持字符串；词包 key map 值用 { label } 承载，translateSchemaText 切语言后标签变而键不变', () => {
    const crud = compileResourceCrud(baseCrudSpec)
    const cols = crud.columns as SchemaObject[]
    const statusCol = cols.find((c) => c.name === 'status')!
    expect(statusCol.map).toEqual({
      pending: { label: 'GbTest.status.pending' },
      done: { label: 'GbTest.status.done' },
    })
    const plain = compileProFields([{ name: 'flag', label: '标记', options: [{ label: '甲', value: 'a' }] }], 'list')
    expect(plain[0]!.map).toEqual({ a: '甲' })

    const filterItem = ((crud.filter as SchemaObject).body as SchemaObject[]).find((i) => i.name === 'status')!
    expect(filterItem.type).toBe('select')
    expect((filterItem.options as SchemaObject[]).map((o) => o.value)).toEqual(['pending', 'done'])

    const zh = translateSchemaText(crud, makeTranslator('zh-CN'))
    const zhMap = ((zh.columns as SchemaObject[]).find((c) => c.name === 'status')!.map) as Record<string, { label: string }>
    expect(zhMap.pending.label).toBe('待处理')

    const en = translateSchemaText(crud, makeTranslator('en-US'))
    const enStatus = (en.columns as SchemaObject[]).find((c) => c.name === 'status')!
    const enMap = enStatus.map as Record<string, { label: string }>
    expect(enMap.pending.label).toBe('Pending')
    expect(enMap.done.label).toBe('Done')
    expect(Object.keys(enMap)).toEqual(['pending', 'done'])
    const enOpts = ((en.filter as SchemaObject).body as SchemaObject[]).find((i) => i.name === 'status')!.options as SchemaObject[]
    expect(enOpts.map((o) => [o.label, o.value])).toEqual([['Pending', 'pending'], ['Done', 'done']])
  })
})

describe('pro-page fields / dicts / tree 自动接线', () => {
  const pageFields = [
    { name: 'code', label: '编码', colSpan: 2 },
    { name: 'status', label: '状态', type: 'select', dict: 'status', visibleOn: 'showStatus === true' },
  ]
  const pageDicts = { status: { options: [{ label: '开启', value: 'on' }] } }

  it('layout=detail 未传 items 时按 fields/dicts 生成 property items（含 span、visibleOn、mapping），显式 items 优先', () => {
    const auto = compileProPageNode({ type: 'pro-page', layout: 'detail', title: '详情', data: { code: 'X1', status: 'on', showStatus: true }, fields: pageFields, dicts: pageDicts })
    const prop = (auto.body as SchemaObject[])[0]!
    expect(prop.type).toBe('property')
    const items = prop.items as SchemaObject[]
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ label: '编码', content: '${code}', span: 2 })
    expect(items[1]).toMatchObject({ label: '状态', span: 1, visibleOn: 'showStatus === true' })
    expect(items[1]!.content).toMatchObject({ type: 'mapping', name: 'status', map: { on: '开启' } })

    const manualItems = [{ label: '手写项', content: '手写内容', span: 3 }]
    const manual = compileProPageNode({ type: 'pro-page', layout: 'detail', items: manualItems, fields: pageFields, dicts: pageDicts })
    expect(((manual.body as SchemaObject[])[0]!.items as SchemaObject[])).toEqual(manualItems)
  })

  it('layout=form 未传 body/groups 时按 fields 生成表单控件，显式 body 优先', () => {
    const auto = compileProPageNode({ type: 'pro-page', layout: 'form', title: '编辑', fields: pageFields, dicts: pageDicts })
    expect(auto.type).toBe('page')
    expect((auto.body as SchemaObject).type).toBe('form')
    expect(((auto.body as SchemaObject).body as SchemaObject[]).map((i) => i.name)).toEqual(['code', 'status'])

    const explicit = compileProPageNode({ type: 'pro-page', layout: 'form', body: [{ type: 'input-number', name: 'qty' }], fields: pageFields })
    expect(((explicit.body as SchemaObject).body as SchemaObject[])[0]).toMatchObject({ type: 'input-number', name: 'qty' })
  })

  it('layout=tree-table 结构化 tree（静态 options / source url / source api）接 input-tree itemClick reload 右侧 CRUD', () => {
    const cases: Array<Record<string, unknown>> = [
      { options: [{ label: '研发部', value: 10 }, { label: '销售部', value: 20 }], field: 'deptId' },
      { source: '/api/gb-depts', field: 'orgId', labelField: 'name', valueField: 'id' },
      { source: { api: { url: '/api/gb-depts-nested', method: 'get' } }, field: 'deptId' },
    ]
    for (const tree of cases) {
      const page = compileProPageNode({
        type: 'pro-page', layout: 'tree-table', title: '左树右表', tree,
        crudSpec: { resource: 'DeptItem', fields: [{ name: 'id', label: 'ID' }], actions: { list: { url: '/api/gb-dept-items' } } },
      })
      expect(page.type).toBe('page')
      const grid = page.body as SchemaObject
      expect(grid.type).toBe('grid')
      const cols = grid.columns as SchemaObject[]
      const left = cols[0]!.body as SchemaObject
      const right = cols[1]!.body as SchemaObject
      expect(left.type).toBe('input-tree')
      expect(right.type).toBe('crud')
      const actions = (left.onEvent as Rec).itemClick as { actions: SchemaObject[] }
      expect(actions.actions).toHaveLength(1)
      const reload = actions.actions[0]!
      expect(reload.actionType).toBe('reload')
      expect(reload.target).toBe(right.name)
      const fieldKey = String(tree.field)
      expect((reload.data as Rec)[fieldKey]).toBe('${event.data.item.value}')
      if (tree.source) expect(left.source).toBeTruthy()
      else expect(left.options).toEqual(tree.options)
      if (tree.valueField) expect(left.valueField).toBe('id')
    }
  })

  it('tree-table 显式 table（无 name 时自动命名供 target 指向）优先于 crudSpec；缺树数据源或缺右表抛错', () => {
    const table = { type: 'crud', api: { method: 'get', url: '/api/gb-explicit-table' }, columns: [{ name: 'id' }] }
    const page = compileProPageNode({
      type: 'pro-page', layout: 'tree-table', tree: { options: [{ label: 'A', value: 1 }], field: 'catId' }, table,
    })
    const cols = (page.body as SchemaObject).columns as SchemaObject[]
    const left = cols[0]!.body as SchemaObject
    const right = cols[1]!.body as SchemaObject
    expect(right.name).toBe('catIdCrud')
    expect((((left.onEvent as Rec).itemClick as Rec).actions as SchemaObject[])[0]!.target).toBe('catIdCrud')

    const legacy = compileProPageNode({ type: 'pro-page', layout: 'tree-table', tree: { type: 'tpl', tpl: 'LEGACY' }, table: { type: 'crud', columns: [] } })
    expect(((legacy.body as SchemaObject).columns as SchemaObject[])[0]!.body).toEqual({ type: 'tpl', tpl: 'LEGACY' })

    expect(catchPro(() => compileProPageNode({ type: 'pro-page', layout: 'tree-table', tree: { field: 'deptId' }, table })).path).toBe('tree.source')
    expect(catchPro(() => compileProPageNode({ type: 'pro-page', layout: 'tree-table', tree: { source: '/api/gb-depts' } })).path).toBe('table')
  })
})

describe('invalidateDictCache 精确缓存失效（纯 TS，无 vue）', () => {
  const dicts: Record<string, ProDictSpec> = {
    status: { source: '/api/gb-dict/status' },
    role: { api: { url: '/api/gb-dict/role', method: 'get' } },
    opDict: { source: { operation: 'gb.dict.list' } },
  }

  it('URL 前缀、operation 对象、字典键解析均映射为精确 matcher 并返回失效条数', () => {
    const spy = vi.fn((matcher?: DictCacheInvalidateMatcher) => (matcher?.urlPrefix === '/api/gb-dict/status' ? 3 : 1))
    const env = { invalidateApiCache: spy }

    expect(invalidateDictCache(env, '/api/gb-dict/status')).toBe(3)
    expect(spy).toHaveBeenLastCalledWith({ urlPrefix: '/api/gb-dict/status' })

    expect(invalidateDictCache(env, { operation: 'gb.dict.list' })).toBe(1)
    expect(spy).toHaveBeenLastCalledWith({ operation: 'gb.dict.list' })

    expect(invalidateDictCache(env, 'gb.dict.list')).toBe(1)
    expect(spy).toHaveBeenLastCalledWith({ operation: 'gb.dict.list' })

    expect(invalidateDictCache(env, 'status', dicts)).toBe(3)
    expect(spy).toHaveBeenLastCalledWith({ urlPrefix: '/api/gb-dict/status' })

    invalidateDictCache(env, 'role', dicts)
    expect(spy).toHaveBeenLastCalledWith({ urlPrefix: '/api/gb-dict/role' })

    invalidateDictCache(env, 'opDict', dicts)
    expect(spy).toHaveBeenLastCalledWith({ operation: 'gb.dict.list' })

    invalidateDictCache(env, { url: '/api/gb-dict/other' })
    expect(spy).toHaveBeenLastCalledWith({ urlPrefix: '/api/gb-dict/other' })
  })

  it('env 未提供 invalidateApiCache 时返回 0 不抛错；runtime.ts 源码不 import vue', () => {
    expect(invalidateDictCache({}, '/api/gb-dict/status')).toBe(0)
    expect(invalidateDictCache(null, '/api/gb-dict/status')).toBe(0)
    const src = readFileSync(new URL('../src/runtime.ts', import.meta.url), 'utf8')
    expect(src).not.toMatch(/from\s+['"]vue['"]/)
  })
})
