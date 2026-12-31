import { describe, expect, it } from 'vitest'
import { FORM_ITEM_TYPES } from '../../vamis-core/src/schema-type-catalog'
import {
  compileResourceCrud,
  isProFormFieldType,
  PRO_CRUD_SPEC_JSON_SCHEMA,
  PRO_FORM_FIELD_TYPES,
  validateProCrudSpec,
  type ProCrudSpec,
  type ProCrudSpecDiagnostic,
} from '../src'

type Rec = Record<string, unknown>

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}

function richSpec(): ProCrudSpec {
  return {
    resource: 'asset',
    name: 'AssetList',
    label: '资产管理',
    primaryField: 'assetId',
    versionField: 'ver',
    concurrency: { versionField: 'ver' },
    presentation: 'drawer',
    detail: { enabled: true, label: '详情', presentation: 'dialog' },
    columnsTogglable: true,
    filterTogglable: true,
    filterDefaultVisible: true,
    syncLocation: true,
    unsavedGuard: true,
    persistColumnsKey: 'asset-cols',
    dicts: {
      status: { options: [{ label: '启用', value: 'on' }, { label: '停用', value: 'off' }] },
      dept: { source: { url: '/api/depts', method: 'get' }, labelField: 'deptName', valueField: 'deptId' },
    },
    fields: [
      { name: 'code', label: '编码', type: 'input-text', required: true, filterable: true, views: ['list', 'search', 'create', 'edit', 'detail'] },
      { name: 'status', label: '状态', type: 'select', dict: 'status' },
      { name: 'deptId', label: '部门', type: 'tree-select', dict: 'dept' },
      { name: 'amount', label: '金额', type: 'input-number', display: { list: { type: 'mapping', map: { a: 'A' } } } },
      { name: 'secretToken', label: '密钥', type: 'input-password', sensitive: true, formProps: { clearable: true } },
      {
        name: 'ownerId',
        label: '负责人',
        type: 'input-text',
        access: { codes: ['asset:owner'] },
        accessOnDeny: 'disable',
      },
    ],
    view: { mode: 'table', pageSize: 20, syncLocation: true },
    search: { togglable: true, defaultVisible: true },
    refresh: { mode: 'interval', intervalMs: 3000, silent: true, stopWhenModalOpen: true },
    headerToolbar: ['bulkActions', { type: 'button', label: '导出' }],
    toolbar: ['reload'],
    actions: {
      list: { url: '/api/assets', method: 'get' },
      read: { url: '/api/assets/${id}', method: 'get', presentation: 'dialog' },
      create: { url: '/api/assets', method: 'post', presentation: 'drawer', access: 'ARRAYINCLUDES(accessSubject.codes, "asset:create")' },
      update: { api: { url: '/api/assets/${id}', method: 'put' }, presentation: 'dialog', dataFields: ['code'] },
      remove: { url: '/api/assets/${id}', method: 'delete', confirmText: '确认删除？' },
      batchRemove: { url: '/api/assets/batch-delete', method: 'post' },
      extra: [{ type: 'button', label: '审批', actionType: 'dialog', dialog: { title: '审批', body: [] } }],
    },
  } as ProCrudSpec
}

function errorPaths(diags: ProCrudSpecDiagnostic[]): string[] {
  return diags.filter((d) => d.level === 'error').map((d) => d.path)
}

// ---- 测试专用 JSON Schema 子集求值器（仅覆盖 PRO_CRUD_SPEC_JSON_SCHEMA 用到的关键字）----
const KNOWN_SCHEMA_KEYWORDS = new Set([
  '$schema', '$defs', '$ref', 'title', 'type', 'required', 'properties', 'additionalProperties',
  'enum', 'minLength', 'minimum', 'pattern', 'anyOf', 'oneOf', 'allOf', 'not', 'items',
])

function assertOnlyKnownKeywords(node: unknown): void {
  if (Array.isArray(node)) {
    for (const item of node) assertOnlyKnownKeywords(item)
    return
  }
  if (!node || typeof node !== 'object') return
  for (const [k, v] of Object.entries(node as Rec)) {
    expect(KNOWN_SCHEMA_KEYWORDS.has(k), `unsupported schema keyword in test evaluator: ${k}`).toBe(true)
    if (k === 'properties' || k === '$defs') {
      for (const sub of Object.values(v as Rec)) assertOnlyKnownKeywords(sub)
    } else if (k === 'type' || k === 'enum' || k === 'required') {
      continue
    } else {
      assertOnlyKnownKeywords(v)
    }
  }
}

function evalJsonSchema(schema: unknown, value: unknown, root: Rec): boolean {
  if (schema === true) return true
  if (schema === false || !schema || typeof schema !== 'object') return false
  const s = schema as Rec
  if (typeof s.$ref === 'string') {
    const name = s.$ref.replace('#/$defs/', '')
    return evalJsonSchema((root.$defs as Rec)[name], value, root)
  }
  if (Array.isArray(s.allOf) && !s.allOf.every((sub) => evalJsonSchema(sub, value, root))) return false
  if (Array.isArray(s.anyOf) && !s.anyOf.some((sub) => evalJsonSchema(sub, value, root))) return false
  if (Array.isArray(s.oneOf) && s.oneOf.filter((sub) => evalJsonSchema(sub, value, root)).length !== 1) return false
  if (s.not !== undefined && evalJsonSchema(s.not, value, root)) return false

  if (s.enum !== undefined && !(s.enum as unknown[]).some((v) => v === value)) return false

  if (typeof s.type === 'string') {
    const t = s.type
    if (t === 'object' && (!value || typeof value !== 'object' || Array.isArray(value))) return false
    if (t === 'array' && !Array.isArray(value)) return false
    if (t === 'string' && typeof value !== 'string') return false
    if (t === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return false
    if (t === 'integer' && (typeof value !== 'number' || !Number.isInteger(value))) return false
    if (t === 'boolean' && typeof value !== 'boolean') return false
  }

  if (typeof value === 'string') {
    if (typeof s.minLength === 'number' && value.length < s.minLength) return false
    if (typeof s.pattern === 'string' && !new RegExp(s.pattern).test(value)) return false
  }
  if (typeof value === 'number' && typeof s.minimum === 'number' && value < s.minimum) return false

  if (Array.isArray(value) && s.items !== undefined) {
    if (!value.every((item) => evalJsonSchema(s.items, item, root))) return false
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Rec
    if (Array.isArray(s.required)) {
      for (const req of s.required as string[]) {
        if (!Object.prototype.hasOwnProperty.call(obj, req)) return false
      }
    }
    const props = (s.properties as Rec | undefined) || {}
    for (const key of Object.keys(obj)) {
      if (key in props) {
        if (!evalJsonSchema(props[key], obj[key], root)) return false
      } else if (s.additionalProperties === false) {
        return false
      } else if (s.additionalProperties && typeof s.additionalProperties === 'object') {
        if (!evalJsonSchema(s.additionalProperties, obj[key], root)) return false
      }
    }
  }
  return true
}

describe('validateProCrudSpec（ProCrudSpec 前置静态校验）', () => {
  it('PRO_FORM_FIELD_TYPES 与 core 静态 FORM_ITEM_TYPES 集合严格相等（防两份词表漂移）', () => {
    expect(new Set(PRO_FORM_FIELD_TYPES)).toEqual(new Set(FORM_ITEM_TYPES))
    expect(PRO_FORM_FIELD_TYPES.length).toBe(FORM_ITEM_TYPES.size)
    for (const t of PRO_FORM_FIELD_TYPES) expect(isProFormFieldType(t)).toBe(true)
    for (const bad of ['date', 'datetime', 'input-selekt', 'crud', 'page', 'number']) {
      expect(isProFormFieldType(bad), bad).toBe(false)
    }
  })

  it('丰富合法 crudSpec 零诊断；编译器正常通过；冻结入参不被修改', () => {
    const spec = deepFreeze(richSpec())
    const diags = validateProCrudSpec(spec)
    expect(diags).toEqual([])
    expect(() => compileResourceCrud(spec)).not.toThrow()
  })

  it('编译器会静默放过的错误字段 type 被前置校验拦截并精确指到 /fields/i/type，且支持 customFieldTypes 放行 Block', () => {
    const bad = richSpec()
    bad.fields[2] = { name: 'deptId', label: '部门', type: 'input-selekt' }
    // 金丝雀：现状 compileResourceCrud 确实静默放过该 type（前置校验填补的真实缺口）
    expect(() => compileResourceCrud(bad)).not.toThrow()

    const diags = validateProCrudSpec(bad)
    const typeDiag = diags.find((d) => d.path === '/fields/2/type')
    expect(typeDiag).toBeTruthy()
    expect(typeDiag!.level).toBe('error')
    expect(typeDiag!.code).toBe('INVALID_RESOURCE_SPEC')

    // 纯展示 StaticValue type 'date' 同样拦截并提示改用 input-date
    const displayType = richSpec()
    displayType.fields[0] = { name: 'code', label: '日期', type: 'date' }
    const displayDiag = validateProCrudSpec(displayType).find((d) => d.path === '/fields/0/type')
    expect(displayDiag?.message).toContain('input-date')

    // 宿主自定义表单 Block type 默认报错，声明 customFieldTypes 后放行
    const custom = richSpec()
    custom.fields[0] = { name: 'code', label: '编码', type: 'pro-custom-field' }
    expect(errorPaths(validateProCrudSpec(custom))).toContain('/fields/0/type')
    expect(validateProCrudSpec(custom, { customFieldTypes: ['pro-custom-field'] })).toEqual([])
  })

  it('presentation 在顶层与所有动作/detail/read 位置都只允许 dialog/drawer，不被静默忽略', () => {
    const spec = richSpec()
    ;(spec as unknown as Rec).presentation = 'page'
    ;(spec.actions as unknown as Rec).remove = { url: '/r', presentation: 'inline' }
    ;(spec.actions as unknown as Rec).update = { url: '/u', presentation: 'page' }
    spec.detail = { presentation: 'modal' as never }
    ;(spec.actions as unknown as Rec).detail = { presentation: 'page' }
    ;(spec.actions as unknown as Rec).read = { url: '/r', presentation: 'inline' }

    const paths = errorPaths(validateProCrudSpec(spec))
    expect(paths).toContain('/presentation')
    expect(paths).toContain('/actions/remove/presentation')
    expect(paths).toContain('/actions/update/presentation')
    expect(paths).toContain('/detail/presentation')
    expect(paths).toContain('/actions/detail/presentation')
    expect(paths).toContain('/actions/read/presentation')

    const codes = validateProCrudSpec(spec).filter((d) => d.path === '/actions/update/presentation').map((d) => d.code)
    expect(codes).toEqual(['UNSUPPORTED_PATTERN'])
  })

  it('编译器内部错误路径精确转换为输入 RFC 6901 JSON Pointer（含子键、数组索引与特殊字符转义）', () => {
    const spec = richSpec()
    spec.fields[0] = { name: '', label: '无名字', type: 'input-text' }
    spec.fields[1] = { name: 'status', type: 'select', dict: 'notExistDict' }
    spec.fields[3] = { name: 'amount', type: 'input-text', formProps: { onEvent: { click: {} } } }
    spec.dicts = { ...(spec.dicts || {}), 'dept~list': { labelField: 'onlyLabel' } as never }
    spec.actions.list = { url: '/a', method: 'teleport' as never }

    const paths = errorPaths(validateProCrudSpec(spec))
    expect(paths).toContain('/fields/0/name')
    expect(paths).toContain('/fields/1/dict')
    expect(paths).toContain('/fields/3/formProps/onEvent')
    expect(paths).toContain('/dicts/dept~0list')
    expect(paths).toContain('/actions/list')

    const prefixed = validateProCrudSpec(spec, { basePath: '/crudSpec' })
    expect(errorPaths(prefixed).every((p) => p.startsWith('/crudSpec/'))).toBe(true)
  })

  it('编译前一次性收集多个独立错误（不因首个错误中断而漏报后面的字段/动作/refresh 问题）', () => {
    const spec = richSpec()
    spec.resource = '  '
    spec.fields[0] = { name: 'code', type: 'bogus-type' }
    ;(spec.actions as unknown as Rec).create = { url: '/c', method: 'hack' }
    ;(spec as unknown as Rec).refresh = { mode: 'unknown-mode' }

    const paths = errorPaths(validateProCrudSpec(spec))
    expect(paths).toEqual(expect.arrayContaining(['/resource', '/fields/0/type', '/actions/create', '/refresh/mode']))
  })

  it('编译器忽略的内容给出 warning 而非 error；重复字段名给 warning；enabled:false 的动作不强行要求接口参数', () => {
    const spec = richSpec()
    ;(spec as unknown as Rec).primarykey = 'id'
    ;(spec.actions as unknown as Rec).createe = { url: '/typo' }
    spec.fields[1] = { name: 'code', label: '重复名', type: 'input-text' }
    spec.actions.create = { enabled: false }

    const diags = validateProCrudSpec(spec)
    expect(diags.filter((d) => d.level === 'error')).toEqual([])
    const warnings = diags.filter((d) => d.level === 'warning').map((d) => d.path)
    expect(warnings).toEqual(expect.arrayContaining(['/primarykey', '/actions/createe', '/fields/1/name']))
  })

  it('actionOverrides 先套用再校验，错误坐标指向合并后的动作位置；非对象根输入安全返回单条根诊断', () => {
    const spec = richSpec()
    const diags = validateProCrudSpec(spec, {
      actionOverrides: { update: { presentation: 'inline' } },
    })
    expect(errorPaths(diags)).toContain('/actions/update/presentation')
    expect(errorPaths(validateProCrudSpec(null))).toEqual([''])
    expect(errorPaths(validateProCrudSpec([1, 2]))).toEqual([''])
  })

  it('PRO_CRUD_SPEC_JSON_SCHEMA 为纯 JSON、$ref 闭合，子集求值与 validateProCrudSpec 在正反例上结论一致', () => {
    const roundTripped = JSON.parse(JSON.stringify(PRO_CRUD_SPEC_JSON_SCHEMA))
    expect(roundTripped).toEqual(PRO_CRUD_SPEC_JSON_SCHEMA)
    assertOnlyKnownKeywords(PRO_CRUD_SPEC_JSON_SCHEMA)

    const defKeys = new Set(Object.keys(PRO_CRUD_SPEC_JSON_SCHEMA.$defs as Rec))
    const refs = JSON.stringify(PRO_CRUD_SPEC_JSON_SCHEMA).match(/#\/\$defs\/[A-Za-z]+/g) || []
    for (const ref of refs) expect(defKeys.has(ref.replace('#/$defs/', '')), ref).toBe(true)

    const fieldEnum = (((PRO_CRUD_SPEC_JSON_SCHEMA.$defs as Rec).field as Rec).properties as Rec).type as Rec
    expect(new Set(fieldEnum.enum as string[])).toEqual(new Set(PRO_FORM_FIELD_TYPES))

    const validCases: ProCrudSpec[] = [
      richSpec(),
      {
        // 运行时 compileProApiBinding 支持字符串简写（TS ProApiBinding 类型为对象，这里测运行时契约）
        resource: 'order',
        fields: [{ name: 'id', label: 'ID' }],
        actions: { list: '/api/orders' },
      } as unknown as ProCrudSpec,
      {
        resource: 'order',
        presentation: 'dialog',
        detail: true,
        fields: [],
        actions: { list: { operation: 'order.list', method: 'post' }, detail: true, create: { enabled: false } },
      },
    ]
    for (const item of validCases) {
      expect(validateProCrudSpec(item), 'validateProCrudSpec valid').toEqual([])
      expect(evalJsonSchema(PRO_CRUD_SPEC_JSON_SCHEMA, item, PRO_CRUD_SPEC_JSON_SCHEMA), 'JSON Schema valid').toBe(true)
    }

    const invalidCases: unknown[] = [
      { ...structuredClone(richSpec()), presentation: 'inline' },
      (() => {
        const s = structuredClone(richSpec())
        s.fields[0]!.type = 'input-selekt'
        return s
      })(),
      { fields: [], actions: { list: '/a' } },
      { resource: 'r', fields: [], actions: {} },
      { resource: 'r', fields: [], actions: { list: { url: '/a', operation: 'both' } } },
      { resource: 'r', fields: [], actions: { list: {} } },
    ]
    for (const item of invalidCases) {
      expect(errorPaths(validateProCrudSpec(item)).length, 'validateProCrudSpec should reject').toBeGreaterThan(0)
      expect(evalJsonSchema(PRO_CRUD_SPEC_JSON_SCHEMA, item, PRO_CRUD_SPEC_JSON_SCHEMA), 'JSON Schema should reject').toBe(false)
    }

    // 策略差异显式断言：未知键在 validateProCrudSpec 中为 warning（不阻断编译），在 JSON Schema additionalProperties:false 下为不通过
    const withUnknown = structuredClone(richSpec()) as unknown as Rec
    withUnknown.unknownTopKey = 1
    ;(withUnknown.actions as Rec).unknownAction = { url: '/x' }
    const unknownDiags = validateProCrudSpec(withUnknown)
    expect(errorPaths(unknownDiags)).toEqual([])
    const warnPaths = unknownDiags.filter((d) => d.level === 'warning').map((d) => d.path)
    expect(warnPaths).toEqual(expect.arrayContaining(['/unknownTopKey', '/actions/unknownAction']))
    expect(evalJsonSchema(PRO_CRUD_SPEC_JSON_SCHEMA, withUnknown, PRO_CRUD_SPEC_JSON_SCHEMA)).toBe(false)
  })
})
