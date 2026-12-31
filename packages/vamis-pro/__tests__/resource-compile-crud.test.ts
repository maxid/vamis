import { describe, expect, it } from 'vitest'
import { makeTranslator, registerLocalePack } from '../../vamis-core/src/locale'
import { translateSchemaText } from '../../vamis-core/src/utils/schema-locale'
import { ProCompileError, compileResourceCrud, proLocalePack, validateProBindings } from '../src'
import type { ProCrudSpec, ProResourceField } from '../src'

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

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Record<string, unknown>)) deepFreeze((value as Record<string, unknown>)[key])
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
    for (const value of Object.values(root as Rec)) collectRefs(value, into)
  }
  return into
}

function walkAll(root: unknown, fn: (node: unknown) => void): void {
  fn(root)
  if (Array.isArray(root)) {
    for (const item of root) walkAll(item, fn)
  } else if (root && typeof root === 'object') {
    for (const v of Object.values(root as Rec)) walkAll(v, fn)
  }
}

function findByLabel(root: unknown, label: string): Rec | undefined {
  let found: Rec | undefined
  walkAll(root, (node) => {
    if (found || !node || typeof node !== 'object' || Array.isArray(node)) return
    const rec = node as Rec
    if (rec.type === 'button' && rec.label === label) found = rec
  })
  return found
}

function operationButtons(crud: Rec): Rec[] {
  const cols = crud.columns as Rec[]
  const opCol = cols.find((c) => c.type === 'operation')
  return (opCol?.buttons as Rec[] | undefined) ?? []
}

function richSpec(): ProCrudSpec {
  return {
    resource: 'orders',
    primaryField: 'code',
    versionField: 'version',
    dicts: {
      status: { options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] },
    },
    fields: [
      { name: 'title', label: '标题', type: 'input-text', filterable: true, required: true, formProps: { maxLength: 50 } },
      { name: 'status', label: '状态', type: 'select', dict: 'status', filterable: true, columnProps: { width: 140 } },
      { name: 'score', label: '评分', type: 'biz-score', views: ['list', 'create', 'edit', 'detail'], formProps: { max: 10, prefix: '¥' } },
      { name: 'phone', label: '手机号', type: 'input-text', sensitive: true, filterable: true, views: ['list', 'detail'] },
    ],
    search: { togglable: true, defaultVisible: true },
    columnsTogglable: true,
    detail: true,
    refresh: { mode: 'interval', intervalMs: 300, silent: true, stopWhenModalOpen: true },
    actions: {
      list: { api: { url: '/api/orders', method: 'get' } },
      create: { url: '/api/orders', method: 'post' },
      update: { url: '/api/orders/${code}', method: 'put', presentation: 'drawer', access: { codes: ['order:edit'] } },
      remove: { url: '/api/orders/${code}', method: 'delete', confirmText: '确认删除该订单吗？' },
      batchRemove: { url: '/api/orders/batch-delete', method: 'post' },
      extra: [{ type: 'button', label: '自定义动作', actionType: 'ajax', api: { url: '/api/orders/flag', method: 'post' } }],
    },
  }
}

describe('compileResourceCrud 形态快照与原生契约', () => {
  it('规划 §7.2 orders 示例：根 type=crud、确定性 name、mapping 列、纯文本 title 列、原生 filter（非 filterSchema）', () => {
    const out = compileResourceCrud({
      resource: 'orders',
      dicts: { status: { options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] } },
      fields: [
        { name: 'title', label: '标题', type: 'input-text' },
        { name: 'status', label: '状态', type: 'select', dict: 'status' },
      ],
      actions: { list: { api: { url: '/api/orders', method: 'get' } } },
    })
    expect(out).toMatchObject({
      type: 'crud',
      name: 'ordersCrud',
      primaryField: 'id',
      api: { url: '/api/orders', method: 'get' },
      syncLocation: true,
    })
    expect(out.columns).toEqual([
      { name: 'title', label: '标题' },
      { name: 'status', label: '状态', type: 'mapping', map: { pending: '待处理', done: '已完成' } },
    ])
    const filter = out.filter as Rec
    expect(filter).toEqual({
      type: 'form',
      mode: 'inline',
      wrapWithPanel: true,
      body: [
        { type: 'input-text', name: 'title', label: '标题' },
        { type: 'select', name: 'status', label: '状态', options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] },
      ],
      actions: [{ type: 'submit', label: 'Pro.resource.search' }],
    })
    expect('filterSchema' in out).toBe(false)
    expect('persistColumnsKey' in out).toBe(false)
    expect(out.headerToolbar).toContain('bulkActions')
    expect(validateProBindings(out)).toEqual([])
  })

  it('list 使用 operation 绑定时 CRUD api 为 { method, operation } 且绝无 url 键', () => {
    const out = compileResourceCrud({
      resource: 'ops',
      fields: [{ name: 'a', label: 'A' }],
      actions: { list: { operation: 'ops.list' } },
    })
    expect(out.api).toEqual({ method: 'get', operation: 'ops.list' })
    expect('url' in (out.api as Rec)).toBe(false)
  })

  it('sensitive 字段即使 filterable:true 也绝不进入 filter 树（不进 URL 同步键），普通可筛字段正常进入', () => {
    const out = compileResourceCrud(richSpec())
    const filter = out.filter as Rec
    const names: string[] = []
    walkAll(filter, (node) => {
      if (node && typeof node === 'object' && typeof (node as Rec).name === 'string') names.push((node as Rec).name as string)
    })
    expect(names).not.toContain('phone')
    expect(names).toContain('title')
    expect(names).toContain('status')
    expect(names).not.toContain('score')
    expect((out.filter as Rec).mode).toBe('inline')
    expect(out.filterTogglable).toBe(true)
    expect(out.headerToolbar).toContain('filter-toggler')
  })

  it('未声明 remove/create/update 时全树无对应按钮、无 bulkActions、无操作列；enabled:false 同效且不校验空 api', () => {
    const out = compileResourceCrud({
      resource: 'readonly',
      fields: [{ name: 'title', label: '标题' }],
      actions: {
        list: { url: '/api/readonly' },
        create: { enabled: false },
        remove: { enabled: false },
      },
    })
    const json = JSON.stringify(out)
    for (const marker of ['Pro.resource.create', 'Pro.resource.edit', 'Pro.resource.remove', 'Pro.resource.removeConfirm', 'Pro.resource.batchRemove']) {
      expect(json).not.toContain(marker)
    }
    expect('bulkActions' in out).toBe(false)
    expect((out.columns as Rec[]).some((c) => c.type === 'operation')).toBe(false)
  })

  it('CREATE 弹层 WRITE-01 结构：Form 无 reload/closeDialogOnSubmit，submitSucc 定点 reload 不带 data，api.data 白名单', () => {
    const spec = richSpec()
    const out = compileResourceCrud(spec)
    const createBtn = findByLabel(out, 'Pro.resource.create')!
    expect(createBtn.actionType).toBe('dialog')
    const dialog = createBtn.dialog as Rec
    const form = dialog.body as Rec
    expect(form.type).toBe('form')
    expect(form.wrapWithPanel).toBe(false)
    expect('reload' in form).toBe(false)
    expect('closeDialogOnSubmit' in form).toBe(false)
    expect(form.onEvent).toEqual({ submitSucc: { actions: [{ actionType: 'reload', target: 'ordersCrud' }] } })
    expect((form.api as Rec).method).toBe('post')
    expect((form.api as Rec).url).toBe('/api/orders')
    expect((form.api as Rec).dataType).toBe('json')
    const apiData = (form.api as Rec).data as Rec
    expect(Object.keys(apiData).sort()).toEqual(['score', 'status', 'title'].sort())
    expect(apiData.score).toBe('${score}')
    const scoreItem = (form.body as Rec[]).find((i) => i.name === 'score')!
    expect(scoreItem.max).toBe(10)
    expect(scoreItem.prefix).toBe('¥')
    expect(scoreItem.type).toBe('biz-score')
    const dialogActions = dialog.actions as Rec[]
    expect(dialogActions[0]).toMatchObject({ actionType: 'cancel', label: 'Pro.form.cancel' })
    expect(dialogActions[1]).toMatchObject({ actionType: 'confirm', primary: true, level: 'primary' })
  })

  it('UPDATE 弹窗：URL 模板 /api/orders/${code} 与 form.data 钉住主键/版本、versionField 进 api.data、主键 static 只读', () => {
    const out = compileResourceCrud({
      ...richSpec(),
      actions: {
        list: { url: '/api/orders' },
        update: { url: '/api/orders/${code}', method: 'put' },
      },
    })
    const btn = findByLabel(out, 'Pro.resource.edit')!
    expect(btn.data).toEqual({ code: '${code}', version: '${version}' })
    const form = (btn.dialog as Rec).body as Rec
    expect(form.data).toEqual({ code: '${code}', version: '${version}' })
    const api = form.api as Rec
    expect(api.url).toBe('/api/orders/${code}')
    expect((api.data as Rec).version).toBe('${version}')
    expect('code' in (api.data as Rec)).toBe(false)
    const out2 = compileResourceCrud({
      resource: 'orders',
      primaryField: 'code',
      fields: [{ name: 'code', label: '编号' }, { name: 'title', label: '标题' }],
      actions: { list: { url: '/api/orders' }, update: { url: '/api/orders/${code}', method: 'put' } },
    })
    const f2 = ((findByLabel(out2, 'Pro.resource.edit')!).dialog as Rec).body as Rec
    const pkItem = (f2.body as Rec[]).find((i) => i.name === 'code')!
    expect(pkItem.static).toBe(true)
    expect(((f2.api as Rec).data as Rec).code).toBe('${code}')
  })

  it('UPDATE 无模板 URL 与 operation 形态：api.data 强制带主键与版本，operation 形态不带 url 键', () => {
    const spec = richSpec()
    spec.actions.update = { url: '/api/orders/update', method: 'put', dataFields: ['title'] }
    const out = compileResourceCrud(spec)
    const form = ((findByLabel(out, 'Pro.resource.edit')!).dialog as Rec).body as Rec
    const data = (form.api as Rec).data as Rec
    expect(data.title).toBe('${title}')
    expect(data.code).toBe('${code}')
    expect(data.version).toBe('${version}')
    expect('score' in data).toBe(false)

    spec.actions.update = { operation: 'orders.update', method: 'post' }
    const out2 = compileResourceCrud(spec)
    const api2 = ((findByLabel(out2, 'Pro.resource.edit')!).dialog as Rec).body as Rec
    const a2 = api2.api as Rec
    expect(a2.operation).toBe('orders.update')
    expect('url' in a2).toBe(false)
    expect((a2.data as Rec).code).toBe('${code}')
  })

  it('UPDATE drawer 形态：底部 actionType:submit target 指 form.name，submitSucc 带 closeDrawer + reload，cancel 关抽屉', () => {
    const out = compileResourceCrud(richSpec())
    const btn = findByLabel(out, 'Pro.resource.edit')!
    expect(btn.actionType).toBe('drawer')
    const drawer = btn.drawer as Rec
    const form = drawer.body as Rec
    expect(typeof form.name).toBe('string')
    const acts = drawer.actions as Rec[]
    expect(acts[0]).toMatchObject({ actionType: 'cancel' })
    expect(acts[1]).toMatchObject({ actionType: 'submit', target: form.name })
    const succ = ((form.onEvent as Rec).submitSucc as Rec).actions as Rec[]
    expect(succ).toEqual([
      { actionType: 'reload', target: 'ordersCrud' },
      { actionType: 'closeDrawer' },
    ])
  })

  it('DELETE 二次确认 dialog form：提示 tpl、api.data 版本/主键、取消 0 请求按钮、成功定点 reload；bulkRemove 用 ids 数组', () => {
    const out = compileResourceCrud(richSpec())
    const del = findByLabel(out, 'Pro.resource.remove')!
    expect(del.actionType).toBe('dialog')
    expect(del.data).toEqual({ code: '${code}', version: '${version}' })
    const form = (del.dialog as Rec).body as Rec
    expect(form.body).toEqual([{ type: 'tpl', tpl: '确认删除该订单吗？' }])
    expect((form.api as Rec).method).toBe('delete')
    expect((form.api as Rec).url).toBe('/api/orders/${code}')
    expect((form.api as Rec).data).toEqual({ version: '${version}' })
    expect(form.onEvent).toEqual({ submitSucc: { actions: [{ actionType: 'reload', target: 'ordersCrud' }] } })

    const bulk = (out.bulkActions as Rec[])[0]!
    const bForm = (bulk.dialog as Rec).body as Rec
    expect(((bForm.api as Rec).data as Rec).ids).toBe('$ids')
    expect(bulk.data).toEqual({ ids: '$ids' })
    expect(bulk.label).toBe('Pro.resource.batchRemove')
  })

  it('操作列按钮顺序与自定义 extra、可见性表达式合并；refresh 轮询映射原生字段并夹紧 >=1000ms', () => {
    const spec = richSpec()
    const out = compileResourceCrud(spec)
    const btns = operationButtons(out)
    expect(btns.map((b) => b.label)).toEqual([
      'Pro.resource.detail',
      'Pro.resource.edit',
      'Pro.resource.remove',
      '自定义动作',
    ])
    const editBtn = btns[1]!
    expect(String(editBtn.visibleOn)).toContain("ARRAYINCLUDES(accessSubject.codes, 'order:edit')")

    expect(out.interval).toBe(1000)
    expect(out.silentPolling).toBe(true)
    expect(out.stopAutoRefreshWhenModalIsOpen).toBe(true)

    const out2 = compileResourceCrud({
      resource: 'r',
      fields: [{ name: 'a' }],
      refresh: { mode: 'interval', intervalMs: 2500, silent: false },
      actions: { list: { url: '/api/r' } },
    })
    expect(out2.interval).toBe(2500)
    expect(out2.silentPolling).toBe(false)

    const manual = compileResourceCrud({ resource: 'r', fields: [{ name: 'a' }], refresh: { mode: 'manual' }, actions: { list: { url: '/api/r' } } })
    expect(manual.headerToolbar).toContain('reload')
  })

  it('名称确定性与 idPrefix、显式 name 优先、filterTogglable 无筛选字段时不输出 toggler', () => {
    expect(compileResourceCrud({ resource: 'order-items', fields: [{ name: 'a' }], actions: { list: { url: '/a' } } }).name)
      .toBe('orderItemsCrud')
    expect(compileResourceCrud({ resource: 'order-items', fields: [{ name: 'a' }], actions: { list: { url: '/a' } } }, { idPrefix: 'east' }).name)
      .toBe('eastOrderItemsCrud')
    expect(compileResourceCrud({ name: 'customCrud', resource: 'orders', fields: [{ name: 'a' }], actions: { list: { url: '/a' } } }).name)
      .toBe('customCrud')

    const noFilter = compileResourceCrud({
      resource: 'nf',
      fields: [{ name: 'secret', label: '密', sensitive: true, filterable: true }],
      search: { togglable: true },
      actions: { list: { url: '/a' } },
    })
    expect('filter' in noFilter).toBe(false)
    expect(noFilter.headerToolbar).not.toContain('filter-toggler')
  })

  it('columnProps 透传到列并支持显式展示 type；formProps 与 columnProps 危险键经 compileResourceCrud 同样拒绝', () => {
    const out = compileResourceCrud({
      resource: 't',
      fields: [{ name: 'st', label: '状态', type: 'input-text', columnProps: { type: 'tag', fixed: 'left', align: 'center' } }],
      actions: { list: { url: '/a' } },
    })
    expect(out.columns).toEqual([{ type: 'tag', fixed: 'left', align: 'center', name: 'st', label: '状态' }])

    const e1 = catchPro(() => compileResourceCrud({
      resource: 't',
      fields: [{ name: 'a', formProps: { onClick: 'run()' } }],
      actions: { list: { url: '/a' }, create: { url: '/c' } },
    }))
    expect(e1.code).toBe('INVALID_RESOURCE_SPEC')
    expect(e1.path).toBe('fields[0].formProps.onClick')

    const e2 = catchPro(() => compileResourceCrud({
      resource: 't',
      fields: [{ name: 'a', columnProps: { adaptor: 'x' } }],
      actions: { list: { url: '/a' } },
    }))
    expect(e2.path).toBe('fields[0].columnProps.adaptor')
  })

  it('actionOverrides 在生成 Schema 前局部覆写动作绑定且不污染原 spec', () => {
    const spec = richSpec()
    const before = JSON.stringify(spec)
    const frozen = deepFreeze(spec)
    const out = compileResourceCrud(frozen, {
      actionOverrides: { create: { url: '/api/orders/custom-new', method: 'put', data: { source: 'pro' } } },
    })
    expect(JSON.stringify(frozen)).toBe(before)
    const form = ((findByLabel(out, 'Pro.resource.create')!).dialog as Rec).body as Rec
    expect((form.api as Rec).url).toBe('/api/orders/custom-new')
    expect((form.api as Rec).method).toBe('put')
    expect((form.api as Rec).data).toMatchObject({ source: 'pro' })
  })
})

describe('compileResourceCrud 负向校验精确 path', () => {
  const minimalFields = [{ name: 'title', label: '标题' }]

  it('list 缺失或非法、create/update/remove/bulkRemove 未绑定或互斥或 url 类型错误，path 精确到动作', () => {
    const baseActions = { list: { url: '/api/orders' } }
    const cases: Array<[unknown, string]> = [
      [{ resource: 'orders', fields: minimalFields }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: {} }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: { list: {} } }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: { list: { url: '' } } }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: { list: { url: 123 } } }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: { list: { url: '/api/x', operation: 'x.list' } } }, 'actions.list'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, create: { enabled: true } } }, 'actions.create'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, create: { url: '/c', operation: 'c.new' } } }, 'actions.create'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, update: {} } }, 'actions.update'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, remove: { url: 1 as unknown as string } } }, 'actions.remove'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, batchRemove: { enabled: true } } }, 'actions.batchRemove'],
      [{ resource: 'orders', fields: minimalFields, actions: { ...baseActions, bulkRemove: { url: '' } } }, 'actions.bulkRemove'],
    ]
    for (const [input, expectedPath] of cases) {
      const err = catchPro(() => compileResourceCrud(input as ProCrudSpec))
      expect(err.code).toBe('INVALID_RESOURCE_SPEC')
      expect(err.path).toBe(expectedPath)
    }
  })

  it('dict 悬空引用、字段缺 name、presentation 不支持路径精确', () => {
    const errDict = catchPro(() => compileResourceCrud({
      resource: 'r',
      fields: [{ name: 'a' }, { name: 'b' }, { name: 'c', type: 'select', dict: 'notExist' }],
      actions: { list: { url: '/a' } },
    }))
    expect(errDict.code).toBe('INVALID_RESOURCE_SPEC')
    expect(errDict.path).toBe('fields[2].dict')

    const errName = catchPro(() => compileResourceCrud({
      resource: 'r',
      fields: [{ name: 'a' }, { name: 'b' }, { label: '无名字' } as ProResourceField],
      actions: { list: { url: '/a' } },
    }))
    expect(errName.path).toBe('fields[2].name')

    const errPres = catchPro(() => compileResourceCrud({
      resource: 'r',
      fields: [{ name: 'a' }],
      actions: { list: { url: '/a' }, create: { url: '/c', presentation: 'inline' as never } },
    }))
    expect(errPres.code).toBe('UNSUPPORTED_PATTERN')
    expect(errPres.path).toBe('actions.create.presentation')
  })
})

describe('compileResourceCrud 纯度与确定性 DoD', () => {
  it('新增 Pro.* 词包键 zh/en 键集严格相等，默认按钮/提示经统一 translateSchemaText 切换语言而字段名与枚举值不变', () => {
    registerLocalePack(proLocalePack)
    const zhPack = proLocalePack['zh-CN']
    const enPack = proLocalePack['en-US']
    expect(Object.keys(zhPack).sort()).toEqual(Object.keys(enPack).sort())

    const out = compileResourceCrud(richSpec())
    const zh = translateSchemaText(out, makeTranslator('zh-CN')) as Rec
    const en = translateSchemaText(out, makeTranslator('en-US')) as Rec
    expect(JSON.stringify(findByLabel(zh, '新建'))).toBeTruthy()
    expect(JSON.stringify(findByLabel(en, 'Create'))).toBeTruthy()
    expect(JSON.stringify(findByLabel(en, 'Edit'))).toBeTruthy()
    expect(JSON.stringify(findByLabel(en, 'Delete'))).toBeTruthy()
    expect(JSON.stringify(findByLabel(en, 'Delete selected'))).toBeTruthy()
    expect(findByLabel(en, '新建')).toBeUndefined()
    // 业务字段 label 与枚举原值不翻译
    expect((zh.columns as Rec[])[0]).toMatchObject({ name: 'title', label: '标题' })
    const zhStatusOpt = (zh.filter as Rec).body as Rec[]
    const stItem = zhStatusOpt.find((i) => i.name === 'status')!
    expect((stItem.options as Rec[]).map((o) => o.value)).toEqual(['pending', 'done'])
  })

  it('深冻结入参两次编译字节一致、JSON 往返恒等、无 undefined/函数/adaptor/onClick、输入输出与两次输出引用交集均为 0', () => {
    const input = deepFreeze(structuredClone(richSpec()))
    const beforeJson = JSON.stringify(input)
    const outA = compileResourceCrud(input)
    const outB = compileResourceCrud(input)

    expect(JSON.stringify(outA)).toBe(JSON.stringify(outB))
    expect(JSON.stringify(input)).toBe(beforeJson)

    const roundTrip = JSON.parse(JSON.stringify(outA)) as Rec
    expect(roundTrip).toEqual(outA)
    expect(JSON.stringify(roundTrip)).toBe(JSON.stringify(outA))

    const inRefs = collectRefs(input)
    const refsA = collectRefs(outA)
    const refsB = collectRefs(outB)
    for (const r of refsA) {
      expect(inRefs.has(r)).toBe(false)
      expect(refsB.has(r)).toBe(false)
    }

    walkAll(outA, (node) => {
      expect(typeof node).not.toBe('function')
      if (node && typeof node === 'object' && !Array.isArray(node)) {
        const proto = Object.getPrototypeOf(node)
        expect(proto === Object.prototype || proto === null).toBe(true)
        for (const k of Object.keys(node as Rec)) {
          expect(k).not.toBe('adaptor')
          expect(k).not.toBe('onClick')
          expect((node as Rec)[k]).not.toBeUndefined()
        }
      }
    })

    // 深度篡改 outA 字符串后 outB 与第三次调用结果不受影响
    const mutate = (node: unknown): void => {
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          if (typeof node[i] === 'string') node[i] = '__MUTATED__'
          else mutate(node[i])
        }
      } else if (node && typeof node === 'object') {
        const rec = node as Rec
        for (const k of Object.keys(rec)) {
          if (typeof rec[k] === 'string') rec[k] = '__MUTATED__'
          else mutate(rec[k])
        }
      }
    }
    const bBefore = JSON.stringify(outB)
    mutate(outA)
    expect(JSON.stringify(outB)).toBe(bBefore)
    expect(JSON.stringify(compileResourceCrud(input))).toBe(bBefore)
  })
})
