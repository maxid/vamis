import { describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import {
  applySchemaPatch,
  validateSchema,
  resolveBlockProps,
  type ApplySchemaPatchResult,
  type BlockContract,
  type SchemaPatchOperation,
  type SchemaValidationContext,
} from '@maxid-open/vamis-core/schema-ops'
import type { PlainObject, SchemaObject } from '../src/types'

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v)
  }
  return value
}

function patchOk(res: ApplySchemaPatchResult): SchemaObject {
  if (!res.ok) throw new Error(`expected patch ok, got ${res.code}: ${res.message}`)
  return res.schema
}

function patchFail(res: ApplySchemaPatchResult, code: string) {
  if (res.ok) throw new Error(`expected patch failure ${code}, got ok`)
  expect(res.code).toBe(code)
  return res
}

describe('[vamis-extension] applySchemaPatch 原子 JSON 补丁（M5.3）', () => {
  it('支持 RFC 6902 add/replace/remove/move/copy、数组 - 追加与指针转义', () => {
    const input: SchemaObject = {
      type: 'page',
      title: 'T',
      'a/b': { 'c~d': 1 },
      body: [{ type: 'tpl', tpl: 'A' }, { type: 'tpl', tpl: 'B' }, { type: 'tpl', tpl: 'C' }, { type: 'tpl', tpl: 'D' }],
      extra: ['x'],
    }
    deepFreeze(input)
    const ops: SchemaPatchOperation[] = [
      { op: 'add', path: '/subtitle', value: 'S' },
      { op: 'add', path: '/body/-', value: { type: 'tpl', tpl: 'E' } },
      { op: 'replace', path: '/body/0/tpl', value: 'A2' },
      { op: 'remove', path: '/body/1' },
      { op: 'move', from: '/body/1', path: '/body/2' },
      { op: 'copy', from: '/extra/0', path: '/extra/1' },
      { op: 'replace', path: '/a~1b/c~0d', value: 99 },
    ]
    const out = patchOk(applySchemaPatch(input, { operations: ops }))
    expect(out.subtitle).toBe('S')
    // RFC 6902：先 add E → [A,B,C,D,E]；replace A2；remove index1(B) → [A2,C,D,E]；move from 1(C) to 2 → [A2,D,C,E]
    expect((out.body as PlainObject[]).map((n) => n.tpl)).toEqual(['A2', 'D', 'C', 'E'])
    expect(out.extra).toEqual(['x', 'x'])
    expect((out['a/b'] as PlainObject)['c~d']).toBe(99)
    // 原输入冻结且未被修改
    expect((input.body as PlainObject[]).length).toBe(4)
    expect(input.subtitle).toBeUndefined()
  })

  it('插入/替换的 value 深拷贝隔离，不与操作参数或原 schema 共享引用', () => {
    const input: SchemaObject = { type: 'page', body: [] }
    const sharedValue = { type: 'tpl', tpl: 'v', nested: { n: 1 } }
    const out1 = patchOk(applySchemaPatch(input, { operations: [{ op: 'add', path: '/body/-', value: sharedValue }] }))
    const out2 = patchOk(applySchemaPatch(input, { operations: [{ op: 'add', path: '/body/-', value: sharedValue }] }))
    ;((out1.body as PlainObject[])[0].nested as PlainObject).n = 99
    expect((sharedValue.nested as PlainObject).n).toBe(1)
    expect(((out2.body as PlainObject[])[0].nested as PlainObject).n).toBe(1)
  })

  it('整批原子性：中间任一操作失败时整批不生效且返回原引用', () => {
    const input: SchemaObject = { type: 'page', title: 'old', body: [{ type: 'tpl' }] }
    deepFreeze(input)
    const res = applySchemaPatch(input, {
      operations: [
        { op: 'replace', path: '/title', value: 'new' },
        { op: 'replace', path: '/notExist', value: 1 },
      ],
    })
    const fail = patchFail(res, 'PATCH_PATH_NOT_FOUND')
    expect(fail.schema).toBe(input)
    expect(input.title).toBe('old')
  })

  it('拒绝非法指针、move 进自身子树、根删除与原型污染键', () => {
    const input: SchemaObject = { type: 'page', a: { b: 1 } }
    patchFail(applySchemaPatch(input, { operations: [{ op: 'replace', path: 'a', value: 2 }] }), 'PATCH_INVALID_POINTER')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'replace', path: '/a~2b', value: 2 }] }), 'PATCH_INVALID_POINTER')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'move', from: '/a', path: '/a/b/c' }] }), 'PATCH_MOVE_INTO_SELF')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'remove', path: '' }] }), 'PATCH_INVALID_ROOT')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'add', path: '/__proto__/polluted', value: true }] }), 'PATCH_FORBIDDEN_KEY')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'add', path: '/constructor/prototype/x', value: 1 }] }), 'PATCH_FORBIDDEN_KEY')
    patchFail(applySchemaPatch(input, { operations: [{ op: 'add', path: '/a/prototype', value: 1 }] }), 'PATCH_FORBIDDEN_KEY')
    expect(({} as PlainObject).polluted).toBeUndefined()
  })

  it('根替换支持但要求纯对象根，未知 op 拒绝', () => {
    const out = patchOk(applySchemaPatch({ type: 'page' }, { operations: [{ op: 'replace', path: '', value: { type: 'form', body: [] } }] }))
    expect(out.type).toBe('form')
    patchFail(applySchemaPatch({ type: 'page' }, { operations: [{ op: 'replace', path: '', value: 123 }] }), 'PATCH_INVALID_ROOT')
    const badOp = [{ op: 'weird', path: '/a', value: 1 }] as unknown as SchemaPatchOperation[]
    patchFail(applySchemaPatch({ type: 'page' }, { operations: badOp }), 'PATCH_INVALID_OP')
  })

  it('baseRevision 与 currentRevision 不一致时整批拒绝并标 conflict', () => {
    const input: SchemaObject = { type: 'page', title: 'keep' }
    const res = applySchemaPatch(input, {
      baseRevision: 'r1',
      currentRevision: 'r2',
      operations: [{ op: 'replace', path: '/title', value: 'no' }],
    })
    const fail = patchFail(res, 'REVISION_CONFLICT')
    expect(fail.conflict).toBe(true)
    expect(fail.schema).toBe(input)
    expect(patchOk(applySchemaPatch(input, {
      baseRevision: 'r1',
      currentRevision: 'r1',
      operations: [{ op: 'replace', path: '/title', value: 'yes' }],
    })).title).toBe('yes')
  })
})

describe('[vamis-extension] resolveBlockProps（M2.1）', () => {
  it('只解析 schema.props，保留原 key 名与值类型、剔除 undefined 且不改原对象', () => {
    const schema: SchemaObject = {
      type: 'demo-block',
      label: '外层不动 ${x}',
      props: {
        'a.b': '${count}',
        text: '前缀-${name}',
        list: ['${count}', 'plain'],
        nested: { ok: true },
        missing: '${notExistKey}',
      },
    }
    deepFreeze(schema)
    const data = createDefaultEnv({ formulaFunctions: {} }) && { count: 4, name: 'Vamis', __env: createDefaultEnv() } as PlainObject
    const out = resolveBlockProps(schema, data)
    expect(out).toEqual({
      'a.b': 4,
      text: '前缀-Vamis',
      list: [4, 'plain'],
      nested: { ok: true },
    })
    expect(schema.label).toBe('外层不动 ${x}')
  })

  it('支持使用实例级 env.formulaFunctions 求值 props 中的公式', () => {
    const env = createDefaultEnv({ formulaFunctions: { BLOCKFMT: (v: unknown) => `#${v}` } })
    const out = resolveBlockProps({ type: 'demo', props: { code: '${BLOCKFMT(code)}' } }, { code: 'A7', __env: env })
    expect(out.code).toBe('#A7')
  })
})

const ratingContract: BlockContract = {
  protocol: 1,
  type: 'demo-rating',
  name: '评分区块',
  formItem: true,
  propsSchema: {
    type: 'object',
    required: ['max'],
    additionalProperties: false,
    properties: {
      max: { type: 'number', minimum: 1, maximum: 10 },
      theme: { type: 'string', enum: ['star', 'heart'] },
      tags: { type: 'array', minItems: 1, items: { type: 'string' } },
      fieldSpec: { type: 'object' },
    },
  },
  slots: {
    footerTip: { acceptTypes: ['tpl'], maxItems: 1 },
  },
  events: {
    change: { description: '值变化' },
    finish: { description: '完成' },
  },
  requiredEnvCapabilities: ['operations'],
}

function baseCtx(overrides: Partial<SchemaValidationContext> = {}): SchemaValidationContext {
  return {
    availableTypes: ['page', 'container', 'form', 'input-text', 'select', 'button', 'tpl', 'demo-rating'],
    contracts: { 'demo-rating': ratingContract },
    availableOperations: ['demo.list', 'demo.save'],
    availableEnvCapabilities: ['operations'],
    ...overrides,
  }
}

function validBlockNode(): PlainObject {
  return {
    type: 'demo-rating',
    id: 'rate-1',
    name: 'ratingFormField',
    props: { max: 5, theme: 'star' },
    footerTip: { type: 'tpl', tpl: '提示' },
    onEvent: { change: { actions: [{ actionType: 'toast', msg: 'ok' }] } },
  }
}

function codes(schema: SchemaObject, ctx: SchemaValidationContext): string[] {
  return validateSchema(schema, ctx).diagnostics.map((d) => d.code)
}

describe('[vamis-extension] validateSchema 通用静态门禁（M5.1–M5.2）', () => {
  it('合法 Block + operation + 已知事件通过且零诊断', () => {
    const schema: SchemaObject = { type: 'page', body: [validBlockNode()] }
    const res = validateSchema(schema, baseCtx())
    expect(res.diagnostics).toEqual([])
    expect(res.valid).toBe(true)
  })

  it('未知渲染器 type 报 UNKNOWN_RENDERER_TYPE（精确 jsonPointer + 相近建议），并兼容大小写类型名', () => {
    const schema: SchemaObject = { type: 'page', body: [{ type: 'input-txt' }] }
    const res = validateSchema(schema, baseCtx())
    expect(res.valid).toBe(false)
    const diag = res.diagnostics.find((d) => d.code === 'UNKNOWN_RENDERER_TYPE')
    expect(diag?.jsonPointer).toBe('/body/0/type')
    expect(diag?.suggestions).toContain('input-text')

    expect(codes({ type: 'PAGE' }, baseCtx()).includes('UNKNOWN_RENDERER_TYPE')).toBe(false)
  })

  it('Block props 按 propsSchema 校验（必填/类型/枚举/minItems/additionalProperties），精确指向 props 内字段', () => {
    const wrap = (props: PlainObject) => ({ type: 'page', body: [{ ...validBlockNode(), props }] })
    let res = validateSchema(wrap({ theme: 'star' }) as SchemaObject, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID' && d.jsonPointer === '/body/0/props')).toBe(true)

    res = validateSchema(wrap({ max: 'five' }) as SchemaObject, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID' && d.jsonPointer === '/body/0/props/max')).toBe(true)

    res = validateSchema(wrap({ max: 5, theme: 'moon' }) as SchemaObject, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID' && d.jsonPointer === '/body/0/props/theme')).toBe(true)

    res = validateSchema(wrap({ max: 5, tags: [] }) as SchemaObject, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID' && d.jsonPointer === '/body/0/props/tags')).toBe(true)

    // AI 幻觉多写的未声明参数被 additionalProperties:false 拦截
    res = validateSchema(wrap({ max: 5, hallucinatedProp: 123 }) as SchemaObject, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID' && d.jsonPointer === '/body/0/props/hallucinatedProp')).toBe(true)
  })

  it('Block 的 schema.props 内部业务 type 字段不被误当渲染器类型', () => {
    const schema: SchemaObject = {
      type: 'page',
      body: [{ ...validBlockNode(), props: { max: 5, fieldSpec: { type: 'inner-not-a-renderer' } } }],
    }
    expect(codes(schema, baseCtx())).not.toContain('UNKNOWN_RENDERER_TYPE')
  })

  it('Block slots 检查 acceptTypes 与基数 maxItems，且普通插槽内组件照常检查类型', () => {
    const badSlot: SchemaObject = {
      type: 'page',
      body: [{ ...validBlockNode(), footerTip: [{ type: 'button' }] }],
    }
    expect(codes(badSlot, baseCtx())).toContain('SLOT_TYPE_NOT_ALLOWED')

    const tooMany: SchemaObject = {
      type: 'page',
      body: [{ ...validBlockNode(), footerTip: [{ type: 'tpl', tpl: '1' }, { type: 'tpl', tpl: '2' }] }],
    }
    expect(codes(tooMany, baseCtx())).toContain('SLOT_CARDINALITY_INVALID')

    // footerTip 里的 tpl 若换未知类型也要报 UNKNOWN_RENDERER_TYPE
    const unknownInsideSlot: SchemaObject = {
      type: 'page',
      body: [{ ...validBlockNode(), footerTip: { type: 'totally-unknown-type' } }],
    }
    expect(codes(unknownInsideSlot, baseCtx())).toContain('UNKNOWN_RENDERER_TYPE')
  })

  it('api 绑定互斥与 operation 目录校验（支持显式 availableOperations 与从 env.operations 派生）', () => {
    const mixed = validateSchema(
      { type: 'crud' as string } as SchemaObject,
      baseCtx(),
    )
    expect(mixed).toBeTruthy()

    const mixedRes = validateSchema(
      { type: 'page', body: [{ type: 'container', api: { url: '/a', operation: 'demo.list' } }] },
      baseCtx(),
    )
    expect(mixedRes.diagnostics.some((d) => d.code === 'MIXED_API_BINDING')).toBe(true)

    const unknownRes = validateSchema(
      { type: 'page', body: [{ type: 'container', api: { operation: 'demo.lis' } }] },
      baseCtx(),
    )
    const uDiag = unknownRes.diagnostics.find((d) => d.code === 'UNKNOWN_OPERATION')
    expect(uDiag?.suggestions).toContain('demo.list')

    const env = createDefaultEnv({
      operations: { 'demo.list': async () => ({ status: 0, data: {} }) },
    })
    const ctxFromEnv = baseCtx({ availableOperations: undefined, env })
    expect(codes({ type: 'page', body: [{ type: 'container', api: { operation: 'demo.list' } }] }, ctxFromEnv)).not.toContain('UNKNOWN_OPERATION')
    expect(codes({ type: 'page', body: [{ type: 'container', api: { operation: 'demo.unknown' } }] }, ctxFromEnv)).toContain('UNKNOWN_OPERATION')

    // 既不传 availableOperations 也不传 env.operations 时不限制 operation 目录
    const openCtx = baseCtx({ availableOperations: undefined })
    expect(codes({ type: 'page', body: [{ type: 'container', api: { operation: 'any.host.op' } }] }, openCtx)).not.toContain('UNKNOWN_OPERATION')
  })

  it('事件校验：BlockContract.events 或 availableEvents 提供时严格检查，未提供时不误报', () => {
    const badBlockEvent: SchemaObject = {
      type: 'page',
      body: [{ ...validBlockNode(), onEvent: { quickEditSucc: { actions: [] } } }],
    }
    const res = validateSchema(badBlockEvent, baseCtx())
    const evDiag = res.diagnostics.find((d) => d.code === 'UNKNOWN_COMPONENT_EVENT')
    expect(evDiag?.jsonPointer).toBe('/body/0/onEvent/quickEditSucc')
    expect(evDiag?.suggestions?.length).toBeGreaterThan(0)

    // availableEvents 用于内置组件事件检查
    const builtInEv = validateSchema(
      { type: 'page', body: [{ type: 'button', onEvent: { badEv: { actions: [] } } }] },
      baseCtx({ availableEvents: { button: ['click'] } }),
    )
    expect(builtInEv.diagnostics.some((d) => d.code === 'UNKNOWN_COMPONENT_EVENT' && d.jsonPointer === '/body/0/onEvent/badEv')).toBe(true)

    // button 没传 availableEvents 时不报错
    expect(codes({ type: 'page', body: [{ type: 'button', onEvent: { customDomEv: { actions: [] } } }] }, baseCtx())).not.toContain('UNKNOWN_COMPONENT_EVENT')
  })

  it('动作校验：内置 actionType 默认识别，未知 actionType 需 customActionTypes 或 env.actionHandlers 放行', () => {
    const mk = (actionType: string) => ({
      type: 'page',
      body: [{ type: 'button', onEvent: { click: { actions: [{ actionType }] } } }],
    })
    expect(codes(mk('toast') as SchemaObject, baseCtx())).not.toContain('UNKNOWN_ACTION_TYPE')
    expect(codes(mk('setValue') as SchemaObject, baseCtx())).not.toContain('UNKNOWN_ACTION_TYPE')
    expect(codes(mk('biz.customNotListed') as SchemaObject, baseCtx())).toContain('UNKNOWN_ACTION_TYPE')
    expect(codes(mk('biz.customNotListed') as SchemaObject, baseCtx({ customActionTypes: ['biz.customNotListed'] }))).not.toContain('UNKNOWN_ACTION_TYPE')

    const env = createDefaultEnv({ actionHandlers: { 'biz.fromEnv': async () => ({ ok: true }) } })
    expect(codes(mk('biz.fromEnv') as SchemaObject, baseCtx({ env }))).not.toContain('UNKNOWN_ACTION_TYPE')
  })

  it('动作目标：componentId 严格匹配文档 id，简单 target 名称缺失只给 warning，CSS 选择器与 window 不误报', () => {
    const schema: SchemaObject = {
      type: 'page',
      body: [
        { type: 'input-text', id: 'field-1', name: 'realField' },
        { type: 'button', onEvent: { click: { actions: [
          { actionType: 'reload', componentId: 'field-1' },
          { actionType: 'reload', componentId: 'no-such-id' },
          { actionType: 'reload', target: 'noSuchTargetName' },
          { actionType: 'url', target: 'window', url: '/ok' },
          { actionType: 'reload', target: '.css-selector' },
        ] } } },
      ],
    }
    const res = validateSchema(schema, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'MISSING_COMPONENT_ID' && d.severity === 'error')).toBe(true)
    const targetDiags = res.diagnostics.filter((d) => d.code === 'MISSING_ACTION_TARGET')
    expect(targetDiags).toHaveLength(1)
    expect(targetDiags[0].severity).toBe('warning')
  })

  it('ENV_CAPABILITY_MISSING：按 availableEnvCapabilities 或 env 检查 Block 环境能力要求', () => {
    const schema: SchemaObject = { type: 'page', body: [validBlockNode()] }
    expect(codes(schema, baseCtx({ availableEnvCapabilities: [] }))).toContain('ENV_CAPABILITY_MISSING')

    const envWithoutOps = createDefaultEnv()
    const envWithOps = createDefaultEnv({ operations: { 'demo.list': async () => ({ status: 0, data: {} }) } })
    expect(codes(schema, baseCtx({ availableEnvCapabilities: undefined, env: envWithoutOps }))).toContain('ENV_CAPABILITY_MISSING')
    expect(codes(schema, baseCtx({ availableEnvCapabilities: undefined, env: envWithOps }))).not.toContain('ENV_CAPABILITY_MISSING')
  })

  it('不安全 URL 与字符串脚本：默认拦截，trusted: true 时放行脚本', () => {
    expect(codes({ type: 'page', body: [{ type: 'button', url: 'javascript:alert(1)' }] }, baseCtx())).toContain('UNSAFE_URL')
    expect(codes({ type: 'page', body: [{ type: 'container', api: { url: 'data:text/html,x' } }] }, baseCtx())).toContain('UNSAFE_URL')

    const scriptSchema: SchemaObject = {
      type: 'page',
      body: [{ type: 'container', api: { url: '/ok', adaptor: 'return response' } }],
    }
    expect(codes(scriptSchema, baseCtx())).toContain('UNSAFE_SCRIPT')
    expect(codes(scriptSchema, baseCtx({ trusted: true }))).not.toContain('UNSAFE_SCRIPT')
  })

  it('表达式只做语法检查不误杀动态变量：平衡提取 ${}、忽略 addOn、区分 string 内嵌 }', () => {
    const badExpr: SchemaObject = { type: 'page', body: [{ type: 'container', visibleOn: 'a ===' }] }
    const res = validateSchema(badExpr, baseCtx())
    expect(res.diagnostics.some((d) => d.code === 'EXPR_SYNTAX_ERROR' && d.jsonPointer === '/body/0/visibleOn')).toBe(true)

    const dynamicVars: SchemaObject = {
      type: 'page',
      body: [{
        type: 'container',
        visibleOn: "ARRAYINCLUDES(perms, 'admin')",
        tpl: 'label-${IF(flag, "}", COUNT(list))}',
        addOn: 'bad + expression [',
      }],
    }
    expect(codes(dynamicVars, baseCtx())).not.toContain('EXPR_SYNTAX_ERROR')
  })

  it('strictFunctions 下未知函数只给 warning 不阻断 valid，宿主 extraRules 异常不击垮校验器', () => {
    const schema: SchemaObject = { type: 'page', tpl: '${E1_UNKNOWN_FN_ABC(x)}' }
    const res = validateSchema(schema, baseCtx({ strictFunctions: true }))
    expect(res.valid).toBe(true)
    expect(res.diagnostics.some((d) => d.code === 'UNKNOWN_FORMULA_FUNCTION' && d.severity === 'warning')).toBe(true)

    const extraRes = validateSchema(schema, baseCtx({
      extraRules: [
        () => { throw new Error('host rule bug') },
        (s) => [{ code: 'CUSTOM_RULE_HIT', severity: 'warning', jsonPointer: '', message: `root:${s.type}` }],
      ],
    }))
    expect(extraRes.diagnostics.some((d) => d.code === 'CUSTOM_RULE_HIT')).toBe(true)
    expect(extraRes.diagnostics.some((d) => d.code === 'EXTRA_RULE_ERROR')).toBe(true)
  })

  it('输出确定性排序、不修改冻结输入，且 locale 影响 message 而不影响 code/jsonPointer', () => {
    const schema = deepFreeze<SchemaObject>({
      type: 'page',
      body: [{ type: 'unknown-z' }, { type: 'unknown-a' }],
    })
    const ctx = baseCtx({ locale: 'zh-CN' })
    const r1 = validateSchema(schema, ctx)
    const r2 = validateSchema(schema, ctx)
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2))
    const en = validateSchema(schema, { ...ctx, locale: 'en-US' })
    expect(en.diagnostics.map((d) => d.code)).toEqual(r1.diagnostics.map((d) => d.code))
    expect(en.diagnostics.map((d) => d.jsonPointer)).toEqual(r1.diagnostics.map((d) => d.jsonPointer))
    expect(en.diagnostics[0].message).not.toBe(r1.diagnostics[0].message)
    expect(r1.diagnostics[0].jsonPointer < r1.diagnostics[1].jsonPointer).toBe(true)
  })
})
