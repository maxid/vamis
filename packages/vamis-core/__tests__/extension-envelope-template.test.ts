import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '../src/types'
import {
  EnvelopeCodecError,
  applyEnvelopeBinding,
  applyEnvelopeCodecPatch,
  applyEnvelopeSchema,
  builtinEnvelopeCodecs,
  createEnvelopeRegistry,
  type EnvelopeCodec,
  type EnvelopeCodecContext,
  type JsonPatchOperation,
} from '../src/envelope'
import {
  TEMPLATE_API_VERSION,
  TEMPLATE_KIND,
  computeSchemaHash,
  createTemplateDraft,
  evaluateTemplateUpdate,
  instantiateSchemaTemplate,
  paramsToFormSchema,
  validateTemplate,
  type UiTemplate,
} from '../src/template'

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v)
  }
  return value
}

function makeListTemplate(): UiTemplate {
  return {
    apiVersion: TEMPLATE_API_VERSION,
    kind: TEMPLATE_KIND,
    metadata: {
      name: 'list-drawer-detail',
      version: '1.0.0',
      title: '列表与抽屉详情模板',
      category: 'list',
      tags: ['list', 'drawer'],
    },
    spec: {
      params: {
        type: 'object',
        required: ['listOperation', 'columns'],
        properties: {
          title: { type: 'string', title: '页面标题', default: '数据列表' },
          listOperation: { type: 'string', title: '列表 operation 名' },
          columns: {
            type: 'array',
            minItems: 1,
            title: '展示列',
            items: {
              type: 'object',
              required: ['name', 'label'],
              properties: {
                name: { type: 'string', title: '字段名' },
                label: { type: 'string', title: '列标题' },
              },
            },
          },
          detailUrl: { type: 'string', title: '详情 URL' },
          pageSize: { type: 'integer', title: '分页大小', minimum: 5, maximum: 200, default: 20 },
          compact: { type: 'boolean', title: '紧凑模式', default: false },
          tags: { type: 'array', title: '标签', items: { type: 'string' }, default: [] },
          mode: { type: 'string', title: '模式', enum: ['table', 'card'], default: 'table' },
          extraFilters: {
            type: 'array',
            title: '扩展筛选项',
            default: [],
          },
          brandSuffix: { type: 'string', title: '品牌后缀' },
        },
      },
      bindings: [
        { from: 'title', to: '/title', transform: 'literal' },
        { from: 'listOperation', to: '/body/0/api', transform: 'operationApi' },
        { from: 'columns', to: '/body/0/columns', transform: 'columns' },
        { from: 'detailUrl', to: '/body/0/drawer/api', transform: 'urlApi' },
        { from: 'pageSize', to: '/body/0/pageSizeLabel', transform: 'text' },
        { from: 'brandSuffix', to: '/body/0/brandText', transform: 'literal' },
      ],
      slots: [
        {
          name: 'extraFilters',
          path: '/body/0/filter/body',
          mode: 'appendItems',
          acceptTypes: ['input-text', 'select', 'input-date-range'],
          maxItems: 4,
        },
      ],
      schema: {
        type: 'page',
        title: '数据列表',
        header: { type: 'tpl', tpl: '共 ${count} 条 · {{ $param.title }}' },
        body: [
          {
            type: 'crud',
            name: 'mainCrud',
            visibleOn: '${status === "open"}',
            api: { operation: 'pending.list' },
            columns: [],
            filter: { type: 'form', body: [] },
            drawer: { type: 'drawer', title: '详情 ${id}' },
          },
        ],
      },
      requirements: {
        renderers: ['page', 'crud', 'form'],
        operationsFromParams: ['listOperation'],
      },
    },
  }
}

describe('[vamis-extension] M7 EnvelopeCodec 注册表与三级往返保真', () => {
  it('注册表精确键优先于谓词、谓词按注册顺序、冲突默认拒绝且 override/disposer/unregister 语义正确', () => {
    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    const order: string[] = []
    const predFirst: EnvelopeCodec = {
      id: 'pred.first',
      match: (input) => {
        order.push('first')
        return typeof input === 'object' && input !== null && 'apiVersion' in input
      },
      roundTrip: 'lossless',
      toSchema: () => ({ type: 'page', body: 'first' }),
    }
    const predSecond: EnvelopeCodec = {
      id: 'pred.second',
      match: () => {
        order.push('second')
        return true
      },
      roundTrip: 'lossless',
      toSchema: () => ({ type: 'page', body: 'second' }),
    }
    const exact: EnvelopeCodec = {
      id: 'exact.page',
      match: { apiVersion: 'demo.ir/v1', kind: 'Screen' },
      roundTrip: 'lossless',
      toSchema: () => ({ type: 'page', body: 'exact' }),
    }
    reg.register(predFirst)
    reg.register(predSecond)
    reg.register(exact)

    const input = { apiVersion: 'demo.ir/v1', kind: 'Screen', body: {} }
    expect(reg.resolve(input)?.id).toBe('exact.page')
    expect(order).toEqual([])
    expect(reg.resolve({ apiVersion: 'other/v1', kind: 'Other' })?.id).toBe('pred.first')
    expect(order).toEqual(['first'])

    expect(() => reg.register({ ...exact, id: 'exact.clone' })).toThrow()
    expect(() => reg.register({ ...exact, id: 'exact' })).toThrow()
    expect(reg.register({ ...exact, toSchema: () => ({ type: 'page', body: 'overridden' }) }, { override: true })).toBeTypeOf('function')
    expect(reg.list()).toHaveLength(3)
    expect(reg.resolveToSchema(input).body).toBe('overridden')

    const dispose = reg.register({ ...predSecond, id: 'pred.third' })
    expect(reg.getById('pred.third')).toBeDefined()
    dispose()
    expect(reg.getById('pred.third')).toBeUndefined()

    expect(reg.unregister('pred.first')).toBe(true)
    expect(reg.unregister('pred.first')).toBe(false)
    expect(reg.resolve({ apiVersion: 'unmatched/v1' })?.id).toBe('pred.second')

    const emptyReg = createEnvelopeRegistry({ includeBuiltins: false })
    expect(emptyReg.resolve({ type: 'page' })).toBeUndefined()
    let caught: unknown
    try {
      emptyReg.resolveToSchema({ apiVersion: 'unknown/v1' })
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(EnvelopeCodecError)
    expect((caught as EnvelopeCodecError).code).toBe('ENVELOPE_CODEC_NOT_FOUND')
  })

  it('内置 vamis.native 与 vamis.ui-page 注册即用且往返深度恒等（未改 Schema 时 metadata/未知键零丢失）', () => {
    const reg = createEnvelopeRegistry()
    expect(reg.list().map((c) => c.id)).toEqual(expect.arrayContaining(['vamis.native', 'vamis.ui-page']))
    expect(builtinEnvelopeCodecs.map((c) => c.id)).toEqual(['vamis.native', 'vamis.ui-page'])

    const nativeSchema = { type: 'page', title: '原生页', body: [{ type: 'button', label: '点我' }] }
    const nativeBack = reg.resolveToSchema(nativeSchema)
    expect(nativeBack).toEqual(nativeSchema)
    expect(nativeBack).not.toBe(nativeSchema)

    const uiPage = deepFreeze({
      apiVersion: 'lcdp.ir/v1',
      kind: 'UiPage',
      metadata: { name: 'order-center', description: '订单页', labels: { team: 'ops' }, style: { density: 'compact' } },
      spec: { type: 'page', title: '订单', body: [{ type: 'tpl', tpl: 'hi' }] },
      extensions: { tenantTheme: 'blue', revision: 7 },
    })
    const codec = reg.resolve(uiPage)!
    expect(codec.id).toBe('vamis.ui-page')
    expect(codec.schemaPointer).toBe('/spec')
    const extracted = reg.resolveToSchema(uiPage)
    expect(extracted).toEqual(uiPage.spec)
    const written = applyEnvelopeSchema(codec, extracted, uiPage)
    expect(written.ok).toBe(true)
    if (written.ok) {
      expect(written.envelope).toEqual(uiPage)
      expect(written.envelope).not.toBe(uiPage)
      expect(written.unsupported).toEqual([])
    }
  })

  it('自定义信封协议 A（schemaPointer=/payload/view、无 fromSchema）lossless 原位写回且结果不共享引用', () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.screen',
      match: { apiVersion: 'acme.ir/v1', kind: 'Screen' },
      roundTrip: 'lossless',
      schemaPointer: '/payload/view',
      toSchema: (env) => JSON.parse(JSON.stringify((env as Record<string, unknown> & { payload: { view: SchemaObject } }).payload.view)),
    }
    const env = deepFreeze({
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { id: 's-1', owner: 'team-a' },
      payload: { view: { type: 'page', title: '旧标题', body: [] }, extraMeta: { keep: true } },
      acl: ['role.admin'],
      unknownTop: { nested: [1, 2, { k: 'v' }] },
    })
    const unchanged = applyEnvelopeSchema(codec, codec.toSchema(env), env)
    expect(unchanged.ok).toBe(true)
    if (unchanged.ok) expect(unchanged.envelope).toEqual(env)

    const edited: SchemaObject = { type: 'page', title: '新标题', body: [{ type: 'tpl', tpl: '新增' }] }
    const res = applyEnvelopeSchema(codec, edited, env)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.envelope).toEqual({ ...env, payload: { ...env.payload, view: edited } })
      ;(res.envelope as typeof env).unknownTop.nested.push(99)
      expect(env.unknownTop.nested).toEqual([1, 2, { k: 'v' }])
      expect(codec.toSchema(res.envelope)).toEqual(edited)
    }
    expect(env.payload.view.title).toBe('旧标题')
  })

  it('subtree 即使 codec fromSchema 试图篡改指针外字段也被内核约束回指针外原值', () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.subtree',
      match: () => true,
      roundTrip: 'subtree',
      schemaPointer: '/view',
      toSchema: (env) => (env.view as SchemaObject),
      fromSchema: (schema, prev) => ({
        ...(prev as Record<string, unknown>),
        view: { ...schema, stamped: true },
        meta: { hacked: true },
        acl: [],
      }) as Record<string, unknown>,
    }
    const env = deepFreeze({ view: { type: 'page', title: '原' }, meta: { owner: 'real' }, acl: ['admin'] })
    const res = applyEnvelopeSchema(codec, { type: 'page', title: '改' }, env)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.envelope).toEqual({
        view: { type: 'page', title: '改', stamped: true },
        meta: { owner: 'real' },
        acl: ['admin'],
      })
    }
  })

  it('projected 禁止 fromSchema 整体回写（即便误提供也不调用），mapPatch 无法映射项 100% 进入 unsupported', () => {
    const fromSchemaSpy = vi.fn((schema: SchemaObject) => schema)
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.projected',
      match: { apiVersion: 'acme.ir/v1', kind: 'Projection' },
      roundTrip: 'projected',
      toSchema: (env) => ((env.projection as { ui: SchemaObject }).ui),
      fromSchema: fromSchemaSpy as unknown as EnvelopeCodec<Record<string, unknown>>['fromSchema'],
      mapPatch: (ops: JsonPatchOperation[]) => {
        const mapped: JsonPatchOperation[] = []
        const unsupported: string[] = []
        for (const op of ops) {
          if (op.path.startsWith('/title')) {
            mapped.push({ ...op, path: `/projection/ui${op.path}` })
          } else {
            unsupported.push(op.path)
          }
        }
        return { ops: mapped, unsupported }
      },
      validate: (env) => (env.projection ? [] : [{ code: 'MISSING_PROJECTION', severity: 'error', jsonPointer: '/projection', message: 'missing' }]),
    }
    const prev = deepFreeze({
      apiVersion: 'acme.ir/v1',
      kind: 'Projection',
      projection: { ui: { type: 'page', title: '投影视图', footer: [{ type: 'button', label: '原按钮' }] } },
      sourceModel: { irVersion: 42, raw: '不可反推' },
    })
    const forbidden = applyEnvelopeSchema(codec, { type: 'page', title: '改后' }, prev)
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) {
      expect(forbidden.code).toBe('ENVELOPE_PROJECTED_WRITE_FORBIDDEN')
      expect(forbidden.envelope).toBe(prev)
    }
    expect(fromSchemaSpy).not.toHaveBeenCalled()

    const patchRes = applyEnvelopeCodecPatch(
      codec,
      [
        { op: 'replace', path: '/title', value: '新标题' },
        { op: 'replace', path: '/footer/0/label', value: '新按钮' },
      ],
      prev,
    )
    expect(patchRes.ok).toBe(true)
    expect(patchRes.unsupported).toEqual(['/footer/0/label'])
    expect(patchRes.envelope).toEqual({
      ...prev,
      projection: { ui: { ...prev.projection.ui, title: '新标题' } },
    })
    expect(prev.projection.ui.title).toBe('投影视图')

    const noMapper: EnvelopeCodec<Record<string, unknown>> = {
      ...codec,
      id: 'acme.readonly-projection',
      mapPatch: undefined,
    }
    const readOnly = applyEnvelopeCodecPatch(noMapper, [{ op: 'replace', path: '/title', value: 'x' }], prev)
    expect(readOnly.ok).toBe(false)
    expect(readOnly.unsupported).toEqual(['/title'])
    expect(readOnly.envelope).toBe(prev)

    const badMapper: EnvelopeCodec<Record<string, unknown>> = {
      ...codec,
      id: 'acme.bad-mapper',
      mapPatch: () => ({ ops: [{ op: 'replace', path: '/missing/leaf', value: 1 }], unsupported: ['/title'] }),
    }
    const bad = applyEnvelopeCodecPatch(badMapper, [{ op: 'replace', path: '/title', value: 'x' }], prev)
    expect(bad.ok).toBe(false)
    expect(bad.envelope).toBe(prev)

    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    reg.register(codec)
    expect(reg.validate({ apiVersion: 'acme.ir/v1', kind: 'Projection' })).toHaveLength(1)
    expect(reg.validate(prev)).toEqual([])
  })

  it('editableBindings 白名单与 field JSON Schema 双重约束直改信封参数', () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.bindings',
      match: { apiVersion: 'acme.ir/v1', kind: 'ParamPage' },
      roundTrip: 'projected',
      toSchema: (env) => ({ type: 'page', title: String((env.settings as Record<string, unknown>)?.title ?? '') }),
      editableBindings: [
        { pointer: '/settings/title', field: { type: 'string', title: '标题', minLength: 1 } },
        { pointer: '/settings/maxCount', field: { type: 'integer', minimum: 1, maximum: 100 } },
      ],
    }
    const prev = deepFreeze({
      apiVersion: 'acme.ir/v1',
      kind: 'ParamPage',
      settings: { title: '旧', maxCount: 10 },
      privateMeta: { locked: true },
    })
    const ok = applyEnvelopeBinding(codec, '/settings/maxCount', 25, prev)
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.envelope).toEqual({ ...prev, settings: { title: '旧', maxCount: 25 } })

    const undeclared = applyEnvelopeBinding(codec, '/privateMeta/locked', false, prev)
    expect(undeclared.ok).toBe(false)
    if (!undeclared.ok) expect(undeclared.code).toBe('ENVELOPE_BINDING_NOT_DECLARED')

    const invalid = applyEnvelopeBinding(codec, '/settings/maxCount', 500, prev)
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.code).toBe('ENVELOPE_BINDING_INVALID')
    expect(prev.settings.maxCount).toBe(10)
  })

  it('applyEnvelopeCodecPatch 对 lossless/subtree 按 schemaPointer 前缀映射补丁且保留外围字段', () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.patch-prefix',
      match: () => true,
      roundTrip: 'lossless',
      schemaPointer: '/spec/bodySchema',
      toSchema: (env) => ((env.spec as Record<string, unknown>)?.bodySchema as SchemaObject),
    }
    const prev = deepFreeze({
      apiVersion: 'acme.ir/v1',
      metadata: { name: 'keep-me' },
      spec: { bodySchema: { type: 'page', title: 'A' }, outerSpec: true },
    })
    const res = applyEnvelopeCodecPatch(codec, [{ op: 'replace', path: '/title', value: 'B' }], prev)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.envelope).toEqual({
        apiVersion: 'acme.ir/v1',
        metadata: { name: 'keep-me' },
        spec: { bodySchema: { type: 'page', title: 'B' }, outerSpec: true },
      })
    }
    void ({} as EnvelopeCodecContext)
  })
})

describe('[vamis-extension] M4 vamis.template/v1 模板引擎', () => {
  it('validateTemplate 接受合法模板并拦截非法 transform/mode/未知参数/非法指针/${} 参数占位', () => {
    expect(validateTemplate(deepFreeze(makeListTemplate()))).toEqual({ valid: true, diagnostics: [] })

    const badTransform = makeListTemplate()
    ;(badTransform.spec.bindings![0] as unknown as { transform: string }).transform = 'script'
    const r1 = validateTemplate(badTransform)
    expect(r1.valid).toBe(false)
    expect(r1.diagnostics.some((d) => d.code === 'TEMPLATE_TRANSFORM_UNSUPPORTED')).toBe(true)

    const badFrom = makeListTemplate()
    badFrom.spec.bindings![0].from = 'notDeclared.title'
    expect(validateTemplate(badFrom).diagnostics.some((d) => d.code === 'TEMPLATE_BINDING_FROM_UNKNOWN')).toBe(true)

    const badMode = makeListTemplate()
    ;(badMode.spec.slots![0] as unknown as { mode: string }).mode = 'eval'
    expect(validateTemplate(badMode).diagnostics.some((d) => d.code === 'TEMPLATE_SLOT_MODE_UNSUPPORTED')).toBe(true)

    const protoPtr = makeListTemplate()
    protoPtr.spec.bindings![0].to = '/__proto__/polluted'
    expect(validateTemplate(protoPtr).diagnostics.some((d) => d.code === 'TEMPLATE_BINDING_TARGET_INVALID')).toBe(true)

    const exprPlaceholder = makeListTemplate()
    exprPlaceholder.spec.schema.title = '${ $param.title }'
    expect(validateTemplate(exprPlaceholder).diagnostics.some((d) => d.code === 'TEMPLATE_PARAM_IN_EXPR_FORBIDDEN')).toBe(true)

    const unknownPlaceholder = makeListTemplate()
    unknownPlaceholder.spec.schema.subtitle = '{{ $param.missingParam }}'
    expect(validateTemplate(unknownPlaceholder).diagnostics.some((d) => d.code === 'TEMPLATE_PLACEHOLDER_UNKNOWN_PARAM')).toBe(true)

    const badMeta = { ...makeListTemplate(), apiVersion: 'other/v1' }
    expect(validateTemplate(badMeta).diagnostics.some((d) => d.code === 'TEMPLATE_API_VERSION_INVALID')).toBe(true)

    const sortedA = JSON.stringify(validateTemplate(badTransform).diagnostics)
    const sortedB = JSON.stringify(validateTemplate(badTransform).diagnostics)
    expect(sortedA).toBe(sortedB)
  })

  it('实例化：默认值、五种 transform、slots 四种 mode、文本占位与运行时 ${} 公式并存互不干扰', () => {
    const tpl = makeListTemplate()
    tpl.spec.schema.footer = { type: 'tpl', tpl: '默认底部' }
    tpl.spec.slots!.push(
      { name: 'headerExtra', path: '/header', mode: 'merge' },
      { name: 'footerNote', path: '/footer', mode: 'set' },
    )
    const template = deepFreeze(tpl)
    const params = deepFreeze({
      listOperation: 'asset.list',
      columns: [{ name: 'code', label: '编码' }, { name: 'name', label: '名称' }],
      detailUrl: '/api/assets/detail',
      extraFilters: [{ type: 'input-text', name: 'keyword', label: '关键字' }],
    })
    const slotValues = deepFreeze({
      headerExtra: { description: '资产台账' },
      footerNote: { type: 'tpl', tpl: '底部说明' },
    })
    const res = instantiateSchemaTemplate(template, params, { slotValues })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const s = res.schema
    expect(s.type).toBe('page')
    expect(s.title).toBe('数据列表')
    expect((s.header as SchemaObject).tpl).toBe('共 ${count} 条 · 数据列表')
    expect((s.header as SchemaObject).description).toBe('资产台账')
    expect(s.footer).toEqual({ type: 'tpl', tpl: '底部说明' })
    const crud = (s.body as SchemaObject[])[0]
    expect(crud.api).toEqual({ operation: 'asset.list' })
    expect(crud.columns).toEqual(params.columns)
    expect(crud.pageSizeLabel).toBe('20')
    expect(crud.visibleOn).toBe('${status === "open"}')
    expect((crud.drawer as SchemaObject).title).toBe('详情 ${id}')
    expect((crud.drawer as SchemaObject).api).toEqual({ url: '/api/assets/detail' })
    expect((crud.filter as SchemaObject).body).toEqual(params.extraFilters)
    expect(crud.brandText).toBeUndefined()
    expect(res.pendingBindings).toEqual(['brandSuffix'])
    expect(res.requirements).toEqual({ renderers: ['page', 'crud', 'form'], missingOperations: [] })
    expect(res.sourceMap['']).toBe('')
    expect(res.sourceMap['/body/0/api']).toBe('/body/0/api')
    expect(JSON.stringify(s)).not.toContain('{{')
    expect(JSON.stringify(s)).not.toContain('$param')
    expect(s.kind).toBeUndefined()

    const repeat = instantiateSchemaTemplate(template, params, { slotValues })
    expect(JSON.stringify(repeat)).toBe(JSON.stringify(res))
    ;(crud.columns as unknown[]).push({ name: 'mutated' })
    const fresh = instantiateSchemaTemplate(template, params, { slotValues })
    expect(fresh.ok && (fresh.schema.body as SchemaObject[])[0].columns).toHaveLength(2)

    const mergedSlot = instantiateSchemaTemplate(template, { ...params }, { slotValues: { headerExtra: { title: '覆盖标题' } } })
    expect(mergedSlot.ok).toBe(true)
    if (mergedSlot.ok) expect((mergedSlot.schema.header as SchemaObject).title).toBe('覆盖标题')

    const replaceSlot = instantiateSchemaTemplate(
      deepFreeze({ ...template, spec: { ...template.spec, slots: [{ name: 'extraFilters', path: '/body/0/filter/body', mode: 'replaceItems', acceptTypes: ['select'] }] } }) as UiTemplate,
      { ...params, extraFilters: [{ type: 'select', name: 'status', label: '状态', options: [{ label: '开', value: 1 }] }] },
    )
    expect(replaceSlot.ok).toBe(true)
  })

  it('实例化失败路径：缺必填/边界越界指向 /params 路径、未给可选占位拒绝替换空串、槽类型/数量非法、urlApi 协议拦截', () => {
    const tpl = makeListTemplate()
    const missingReq = instantiateSchemaTemplate(tpl, { columns: [{ name: 'a', label: 'A' }] })
    expect(missingReq.ok).toBe(false)
    if (!missingReq.ok) {
      expect(missingReq.code).toBe('TEMPLATE_PARAMS_INVALID')
      expect(missingReq.jsonPointer).toBe('/params/listOperation')
    }

    const tooFewCols = instantiateSchemaTemplate(tpl, { listOperation: 'a.list', columns: [] })
    expect(tooFewCols.ok).toBe(false)
    if (!tooFewCols.ok) {
      expect(tooFewCols.code).toBe('TEMPLATE_PARAMS_INVALID')
      expect(tooFewCols.jsonPointer).toBe('/params/columns')
    }

    const maxViolate = instantiateSchemaTemplate(tpl, { listOperation: 'a.list', columns: [{ name: 'a', label: 'A' }], pageSize: 999 })
    expect(maxViolate.ok).toBe(false)
    if (!maxViolate.ok) expect(maxViolate.jsonPointer).toBe('/params/pageSize')

    const tplOptionalMark = makeListTemplate()
    tplOptionalMark.spec.schema.remark = '备注：{{ $param.brandSuffix }}'
    const unresolved = instantiateSchemaTemplate(tplOptionalMark, { listOperation: 'a.list', columns: [{ name: 'a', label: 'A' }] })
    expect(unresolved.ok).toBe(false)
    if (!unresolved.ok) {
      expect(unresolved.code).toBe('TEMPLATE_PLACEHOLDER_UNRESOLVED')
      expect(unresolved.jsonPointer).toBe('/remark')
    }

    const badSlotType = instantiateSchemaTemplate(tpl, {
      listOperation: 'a.list',
      columns: [{ name: 'a', label: 'A' }],
      extraFilters: [{ type: 'button', label: '不允许的按钮' }],
    })
    expect(badSlotType.ok).toBe(false)
    if (!badSlotType.ok) expect(badSlotType.code).toBe('TEMPLATE_SLOT_INVALID')

    const tooManySlot = instantiateSchemaTemplate(tpl, {
      listOperation: 'a.list',
      columns: [{ name: 'a', label: 'A' }],
      extraFilters: Array.from({ length: 6 }, (_, i) => ({ type: 'input-text', name: `f${i}` })),
    })
    expect(tooManySlot.ok).toBe(false)
    if (!tooManySlot.ok) expect(tooManySlot.code).toBe('TEMPLATE_SLOT_INVALID')

    const badUrl = instantiateSchemaTemplate(tpl, {
      listOperation: 'a.list',
      columns: [{ name: 'a', label: 'A' }],
      detailUrl: 'javascript:alert(1)',
    })
    expect(badUrl.ok).toBe(false)
    if (!badUrl.ok) expect(badUrl.code).toBe('TEMPLATE_BINDING_INVALID')

    const missingSlotTarget = makeListTemplate()
    missingSlotTarget.spec.slots![0].path = '/body/99/filter/body'
    expect(instantiateSchemaTemplate(missingSlotTarget, { listOperation: 'a.list', columns: [{ name: 'a', label: 'A' }] }).ok).toBe(false)
  })

  it('createTemplateDraft 提取的草稿默认实例化与原 Schema 深度相等，换参后精准替换选中位置', () => {
    const source: SchemaObject = deepFreeze({
      type: 'page',
      title: '设备台账',
      body: [
        {
          type: 'crud',
          api: { operation: 'device.list', method: 'post' },
          columns: [{ name: 'sn', label: '序列号' }],
          filter: { type: 'form', body: [] },
        },
      ],
    })
    const draft = createTemplateDraft(source, {
      name: 'device-list-template',
      selections: [
        { path: '/title', name: 'title', title: '页面标题' },
        { path: '/body/0/api/operation', name: 'listOperation', title: '列表 operation' },
        { path: '/body/0/columns', name: 'columns', title: '表格列' },
      ],
      slots: [{ name: 'extraColumns', path: '/body/0/filter/body', mode: 'appendItems', maxItems: 5 }],
      version: '1.0.0',
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(validateTemplate(draft.template).valid).toBe(true)

    const withDefaults = instantiateSchemaTemplate(draft.template, {})
    expect(withDefaults.ok).toBe(true)
    if (withDefaults.ok) expect(withDefaults.schema).toEqual(source)

    const customized = instantiateSchemaTemplate(draft.template, {
      title: '传感器列表',
      listOperation: 'sensor.list',
      columns: [{ name: 'code', label: '点位编码' }],
    })
    expect(customized.ok).toBe(true)
    if (customized.ok) {
      expect(customized.schema.title).toBe('传感器列表')
      expect(customized.schema.body).toEqual([
        { ...(source.body as SchemaObject[])[0], api: { operation: 'sensor.list', method: 'post' }, columns: [{ name: 'code', label: '点位编码' }] },
      ])
    }

    const badPath = createTemplateDraft(source, [{ path: '/body/99/api', name: 'x' }])
    expect(badPath.ok).toBe(false)
    if (!badPath.ok) expect(badPath.code).toBe('TEMPLATE_DRAFT_PATH_NOT_FOUND')

    const badName = createTemplateDraft(source, [{ path: '/title', name: 'not valid!' }])
    expect(badName.ok).toBe(false)
    if (!badName.ok) expect(badName.code).toBe('TEMPLATE_DRAFT_NAME_INVALID')

    const shorthand = createTemplateDraft(source, [{ path: '/title', name: 'title' }])
    expect(shorthand.ok).toBe(true)
  })

  it('computeSchemaHash 键排序无关、值敏感、同步纯字符串', () => {
    const a = { type: 'page', title: 'A', body: [{ type: 'tpl', tpl: 'x', visible: true }] }
    const b = { body: [{ visible: true, tpl: 'x', type: 'tpl' }], title: 'A', type: 'page' }
    const c = { ...a, title: 'B' }
    const ha = computeSchemaHash(a)
    expect(ha).toMatch(/^[0-9a-f]{16,64}$/)
    expect(ha).toBe(computeSchemaHash(b))
    expect(ha).not.toBe(computeSchemaHash(c))
    expect(ha).toBe(computeSchemaHash(a))
  })

  it('evaluateTemplateUpdate 未手改可直接更新、手改后默认保留人工版本且给 changedPaths，显式确认才重置', () => {
    const base = { type: 'page', title: '原页', body: [{ type: 'tpl', tpl: 'a' }] }
    const baseHash = computeSchemaHash(base)
    const next = { type: 'page', title: '新页', body: [{ type: 'tpl', tpl: 'a' }] }

    const clean = evaluateTemplateUpdate(structuredClone(base), baseHash, next)
    expect(clean.modifiedByHuman).toBe(false)
    expect(clean.canApply).toBe(true)

    const human = { ...structuredClone(base), title: '人工改过的标题' }
    const guarded = evaluateTemplateUpdate(human, baseHash, next)
    expect(guarded.modifiedByHuman).toBe(true)
    expect(guarded.canApply).toBe(false)
    expect(guarded.changedPaths).toContain('/title')
    expect(guarded.baseSchemaHash).toBe(baseHash)
    expect(guarded.currentSchemaHash).not.toBe(baseHash)

    const forced = evaluateTemplateUpdate(human, baseHash, next, { forceReset: true })
    expect(forced.modifiedByHuman).toBe(true)
    expect(forced.canApply).toBe(true)
  })

  it('paramsToFormSchema 输出纯原生 form Schema（类型映射、默认值 data、无 undefined 键、与入参无共享引用）', () => {
    const tpl = deepFreeze(makeListTemplate())
    const form = paramsToFormSchema(tpl)
    expect(form.type).toBe('form')
    const data = form.data as Record<string, unknown>
    expect(data.title).toBe('数据列表')
    expect(data.pageSize).toBe(20)
    expect(data.extraFilters).toEqual([])
    expect(data.compact).toBe(false)

    const body = form.body as SchemaObject[]
    const byName = new Map(body.map((f) => [String(f.name), f]))
    expect(byName.get('title')?.type).toBe('input-text')
    expect(byName.get('mode')?.type).toBe('select')
    expect((byName.get('mode')?.options as unknown[]).length).toBe(2)
    expect(byName.get('compact')?.type).toBe('switch')
    expect(byName.get('pageSize')?.type).toBe('input-number')
    expect(byName.get('pageSize')?.min).toBe(5)
    expect(byName.get('pageSize')?.max).toBe(200)
    expect(byName.get('tags')?.type).toBe('input-tag')
    expect(byName.get('columns')?.type).toBe('input-array')
    expect(byName.get('columns')?.required).toBe(true)
    for (const item of body) {
      expect(typeof item.name).toBe('string')
      expect(item.label === undefined || typeof item.label === 'string').toBe(true)
    }
    expect(JSON.stringify(form)).not.toContain('undefined')
    ;(byName.get('columns')!.items as SchemaObject[]).push({ type: 'input-text', name: 'extra' })
    const again = paramsToFormSchema(tpl.spec.params)
    expect(JSON.stringify(again)).toBe(JSON.stringify(paramsToFormSchema(tpl)))
  })
})

describe('[vamis-extension] E3 纯函数子出口闭包与通用性守卫', () => {
  const here = dirname(fileURLToPath(import.meta.url))
  const packagesDir = resolve(here, '../..')

  function localRuntimeImports(file: string): string[] {
    const text = readFileSync(file, 'utf8')
    const out: string[] = []
    for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const before = text.slice(Math.max(0, match.index! - 24), match.index!)
      if (/\bimport\s+type\s*$/.test(before) || /\bexport\s+type\s*\{[^}]*$/.test(before)) continue
      const spec = match[1]
      if (!spec.startsWith('.')) continue
      const base = resolve(dirname(file), spec)
      for (const candidate of [base, `${base}.ts`, `${base}.vue`, join(base, 'index.ts')]) {
        if (existsSync(candidate) && statSync(candidate).isFile()) {
          out.push(candidate)
          break
        }
      }
    }
    return out
  }

  function closure(start: string): string[] {
    const seen = new Set<string>()
    const queue = [start]
    while (queue.length) {
      const f = queue.pop()!
      if (seen.has(f)) continue
      seen.add(f)
      for (const next of localRuntimeImports(f)) queue.push(next)
    }
    return [...seen]
  }

  it('package.json exports 声明 ./template 与 ./envelope，相对运行时闭包零 .vue、不引 core 根桶', async () => {
    const pkg = JSON.parse(readFileSync(resolve(packagesDir, 'vamis-core/package.json'), 'utf8'))
    expect(pkg.exports['./template']).toBe('./src/template.ts')
    expect(pkg.exports['./envelope']).toBe('./src/envelope.ts')

    for (const sub of ['template', 'envelope'] as const) {
      const entry = resolve(packagesDir, 'vamis-core', pkg.exports[`./${sub}`])
      expect(statSync(entry).isFile()).toBe(true)
      const files = closure(entry)
      expect(files.some((f) => f.endsWith('.vue'))).toBe(false)
      expect(files.some((f) => f.endsWith('vamis-core/src/index.ts'))).toBe(false)
    }

    const templateMod = await import('../src/template')
    expect(typeof templateMod.instantiateSchemaTemplate).toBe('function')
    const envelopeMod = await import('../src/envelope')
    expect(typeof envelopeMod.createEnvelopeRegistry).toBe('function')
  })
})
