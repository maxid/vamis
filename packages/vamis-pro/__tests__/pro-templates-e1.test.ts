// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  TEMPLATE_API_VERSION,
  TEMPLATE_KIND,
  instantiateSchemaTemplate,
  paramsToFormSchema,
  validateTemplate,
  type UiTemplate,
} from '../../vamis-core/src/template'
import {
  PRO_CRUD_RESOURCE_TEMPLATE,
  PRO_DETAIL_TEMPLATE,
  PRO_PREFERENCES_FORM_TEMPLATE,
} from '../src'

type Rec = Record<string, any>

const TEMPLATES: Array<{ label: string; template: UiTemplate }> = [
  { label: 'CRUD', template: PRO_CRUD_RESOURCE_TEMPLATE },
  { label: '详情', template: PRO_DETAIL_TEMPLATE },
  { label: '偏好设置', template: PRO_PREFERENCES_FORM_TEMPLATE },
]

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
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
    for (const value of Object.values(root)) collectRefs(value, into)
  }
  return into
}

function collectTypes(root: unknown, into = new Set<string>()): Set<string> {
  if (!root || typeof root !== 'object') return into
  if (Array.isArray(root)) {
    for (const item of root) collectTypes(item, into)
  } else {
    const node = root as Rec
    if (typeof node.type === 'string') into.add(node.type)
    for (const value of Object.values(node)) collectTypes(value, into)
  }
  return into
}

function assertPureNativeTree(root: unknown) {
  const stack: unknown[] = [root]
  while (stack.length) {
    const cur = stack.pop()
    if (cur === undefined) throw new Error('tree contains undefined value')
    expect(typeof cur).not.toBe('function')
    if (cur === null || typeof cur !== 'object') continue
    const proto = Object.getPrototypeOf(cur)
    expect(proto === Object.prototype || proto === Array.prototype || proto === null).toBe(true)
    if (Array.isArray(cur)) {
      for (const item of cur) stack.push(item)
    } else {
      const rec = cur as Rec
      if (typeof rec.type === 'string') expect(rec.type.startsWith('pro-')).toBe(false)
      for (const value of Object.values(rec)) stack.push(value)
    }
  }
  expect([...collectTypes(root)].some((t) => t.startsWith('pro-'))).toBe(false)
}

function mustInstantiate(template: UiTemplate, params?: Record<string, unknown>) {
  const res = instantiateSchemaTemplate(template, params)
  if (!res.ok) throw new Error(`实例化失败: ${res.code} ${res.jsonPointer} ${res.message}`)
  return res
}

function crudNodeOf(schema: Rec): Rec {
  return (schema.body as Rec[])[0]!
}

function createFormOf(schema: Rec): Rec {
  const crud = crudNodeOf(schema)
  return (crud.headerToolbar as Rec[])[0]!.dialog.body
}

describe('G-E E-1：预编译 vamis.template/v1 纯数据模板契约', () => {
  it('三个模板 apiVersion/kind/metadata 合法且互不相同，validateTemplate 零 error，params 非空', () => {
    const names = new Set<string>()
    for (const { template } of TEMPLATES) {
      expect(template.apiVersion).toBe(TEMPLATE_API_VERSION)
      expect(template.apiVersion).toBe('vamis.template/v1')
      expect(template.kind).toBe(TEMPLATE_KIND)
      expect(template.kind).toBe('UiTemplate')
      expect(template.metadata.version).toBe('1.0.0')
      expect(template.metadata.name.startsWith('vamis-pro.preset.')).toBe(true)
      names.add(template.metadata.name)
      const props = (template.spec.params as Rec).properties as Rec
      expect(Object.keys(props).length).toBeGreaterThanOrEqual(4)
      const vt = validateTemplate(template)
      expect(vt.diagnostics.filter((d) => d.severity === 'error')).toEqual([])
      expect(vt.valid).toBe(true)
    }
    expect(names.size).toBe(3)
    expect(names.has('vamis-pro.preset.crud-resource')).toBe(true)
    expect(names.has('vamis-pro.preset.detail-basic')).toBe(true)
    expect(names.has('vamis-pro.preset.preferences-form')).toBe(true)
  })

  it('纯 JSON 可序列化、深冻结后实例化不抛错、两次序列化字节一致、产物与输入及跨实例零引用共享', () => {
    for (const { template } of TEMPLATES) {
      deepFreeze(template)
      const t1 = JSON.stringify(template)
      const t2 = JSON.stringify(template)
      expect(t1).toBe(t2)
      expect(JSON.parse(t1)).toEqual(template)

      const defaultInst1 = mustInstantiate(template, {})
      const defaultInst2 = mustInstantiate(template, {})
      expect(defaultInst1.schema).toEqual(defaultInst2.schema)
      expect(JSON.stringify(defaultInst1.schema)).toBe(JSON.stringify(defaultInst2.schema))
      expect(JSON.parse(JSON.stringify(defaultInst1.schema))).toEqual(defaultInst1.schema)

      const customParams: Record<string, unknown> =
        template.metadata.name === 'vamis-pro.preset.crud-resource'
          ? { pageTitle: '冻结实例化页', listUrl: '/api/frozen-list', crudName: 'FrozenCrud', perPage: 15 }
          : template.metadata.name === 'vamis-pro.preset.detail-basic'
            ? { detailTitle: '冻结详情标题', detailUrl: '/api/frozen-detail' }
            : { formTitle: '冻结偏好页', defaultDarkMode: true, defaultTheme: 'dark' }
      const inst = mustInstantiate(template, customParams)
      expect(inst.ok).toBe(true)
      const out = inst.schema as Rec
      assertPureNativeTree(template.spec.schema)
      assertPureNativeTree(out)

      const tplRefs = collectRefs(template)
      const outRefs = collectRefs(out)
      const shared = [...outRefs].filter((r) => tplRefs.has(r))
      expect(shared).toEqual([])
      const refs1 = collectRefs(defaultInst1.schema)
      const refs2 = collectRefs(defaultInst2.schema)
      expect([...refs2].filter((r) => refs1.has(r))).toEqual([])
    }
  })

  it('CRUD 参数经 bindings 精确写入目标指针，crudName 同步 name 与 submitSucc reload target，原生 ${id} 不被吞', () => {
    const params = {
      crudName: 'CustomCrudX',
      pageTitle: '自定义资源页X',
      listUrl: '/api/custom-x',
      createUrl: '/api/custom-x/create',
      createButtonLabel: '新增X按钮',
      titleColumnLabel: '自定义标题列',
      perPage: 35,
    }
    const inst = mustInstantiate(PRO_CRUD_RESOURCE_TEMPLATE, params)
    expect(inst.pendingBindings).toEqual([])
    const out = inst.schema as Rec
    const crud = crudNodeOf(out)
    const form = createFormOf(out)

    expect(out.title).toBe('自定义资源页X')
    expect(crud.name).toBe('CustomCrudX')
    expect(crud.api).toEqual({ url: '/api/custom-x' })
    expect(crud.perPage).toBe(35)
    expect(crud.columns[0].tpl).toBe('${id}')
    expect(crud.columns[1].label).toBe('自定义标题列')
    expect(crud.headerToolbar[0].label).toBe('新增X按钮')
    expect(form.api).toEqual({ url: '/api/custom-x/create', method: 'post' })
    expect('reload' in form).toBe(false)
    expect(form.onEvent.submitSucc.actions).toEqual([{ actionType: 'reload', target: 'CustomCrudX' }])
    expect('data' in form.onEvent.submitSucc.actions[0]).toBe(false)

    const outA = mustInstantiate(PRO_CRUD_RESOURCE_TEMPLATE, { crudName: 'CrudNameA' }).schema as Rec
    const outB = mustInstantiate(PRO_CRUD_RESOURCE_TEMPLATE, { crudName: 'CrudNameB' }).schema as Rec
    expect(crudNodeOf(outA).name).toBe('CrudNameA')
    expect(crudNodeOf(outB).name).toBe('CrudNameB')
    expect(createFormOf(outA).onEvent.submitSucc.actions[0].target).toBe('CrudNameA')
    expect(createFormOf(outB).onEvent.submitSucc.actions[0].target).toBe('CrudNameB')
  })

  it('urlApi 输入约束拒绝 javascript: 协议；参数 schema 校验拒绝空必填值；text/literal 转换符合源码规则', () => {
    const badUrl = instantiateSchemaTemplate(PRO_CRUD_RESOURCE_TEMPLATE, { listUrl: 'javascript:alert(1)' })
    expect(badUrl.ok).toBe(false)
    if (!badUrl.ok) {
      expect(badUrl.code).toBe('TEMPLATE_BINDING_INVALID')
      expect(badUrl.jsonPointer).toBe('/params/listUrl')
    }

    const emptyRequired = instantiateSchemaTemplate(PRO_CRUD_RESOURCE_TEMPLATE, { createUrl: '' })
    expect(emptyRequired.ok).toBe(false)
    if (!emptyRequired.ok) expect(emptyRequired.code).toBe('TEMPLATE_PARAMS_INVALID')

    const badCrudName = instantiateSchemaTemplate(PRO_CRUD_RESOURCE_TEMPLATE, { crudName: '1-bad-name' })
    expect(badCrudName.ok).toBe(false)

    const badNumber = instantiateSchemaTemplate(PRO_CRUD_RESOURCE_TEMPLATE, { perPage: 0 })
    expect(badNumber.ok).toBe(false)
  })

  it('详情与偏好设置可选 URL 参数省略时进入 pendingBindings 且保留无接口骨架，传入时生成 urlApi api', () => {
    const detailDefault = mustInstantiate(PRO_DETAIL_TEMPLATE, { detailTitle: '静态详情' })
    expect(detailDefault.pendingBindings).toContain('detailUrl')
    expect('initApi' in (detailDefault.schema as Rec)).toBe(false)
    expect((detailDefault.schema as Rec).title).toBe('静态详情')
    expect(((detailDefault.schema as Rec).body as Rec[])[0].items.map((i: Rec) => i.label)).toEqual(['名称', '状态', '负责人'])

    const detailWithUrl = mustInstantiate(PRO_DETAIL_TEMPLATE, {
      detailTitle: '远程详情',
      detailUrl: '/api/detail-99',
      nameLabel: '资源名',
      backLabel: '返回列表',
    })
    expect(detailWithUrl.pendingBindings).toEqual([])
    expect((detailWithUrl.schema as Rec).initApi).toEqual({ url: '/api/detail-99' })
    expect(((detailWithUrl.schema as Rec).body as Rec[])[0].items[0].label).toBe('资源名')
    expect(((detailWithUrl.schema as Rec).body as Rec[])[1].label).toBe('返回列表')

    const prefDefault = mustInstantiate(PRO_PREFERENCES_FORM_TEMPLATE, {})
    expect(prefDefault.pendingBindings).toContain('saveUrl')
    const prefDefaultForm = ((prefDefault.schema as Rec).body as Rec[])[0]
    expect('api' in prefDefaultForm).toBe(false)
    expect(prefDefaultForm.data).toEqual({ displayName: '', darkMode: false, theme: 'light' })

    const prefCustom = mustInstantiate(PRO_PREFERENCES_FORM_TEMPLATE, {
      formTitle: '我的偏好',
      defaultDarkMode: true,
      defaultTheme: 'dark',
      defaultDisplayName: '云杉',
      saveUrl: '/api/prefs/save',
      submitLabel: '立即保存',
    })
    const prefForm = ((prefCustom.schema as Rec).body as Rec[])[0]
    expect((prefCustom.schema as Rec).title).toBe('我的偏好')
    expect(prefForm.api).toEqual({ url: '/api/prefs/save' })
    expect(prefForm.data).toEqual({ displayName: '云杉', darkMode: true, theme: 'dark' })
    expect(prefForm.actions[0].label).toBe('立即保存')
  })

  it('paramsToFormSchema 产出合法 form Schema：字段 name/label/类型/默认值/required 与参数声明一致', () => {
    for (const { template } of TEMPLATES) {
      const props = (template.spec.params as Rec).properties as Rec
      const form = paramsToFormSchema(template) as Rec
      expect(form.type).toBe('form')
      expect(Array.isArray(form.body)).toBe(true)
      expect(form.body).toHaveLength(Object.keys(props).length)
      expect(form.actions).toEqual([])
      const names = form.body.map((f: Rec) => f.name)
      expect(new Set(names)).toEqual(new Set(Object.keys(props)))
      for (const field of form.body as Rec[]) {
        expect(field.label).toBe(props[field.name].title)
        if (props[field.name].default !== undefined) {
          expect(form.data[field.name]).toEqual(props[field.name].default)
        }
      }
      const withSubmit = paramsToFormSchema(template, { title: '模板参数', showSubmit: true, submitLabel: '应用参数' }) as Rec
      expect(withSubmit.title).toBe('模板参数')
      expect(withSubmit.actions).toEqual([{ type: 'submit', label: '应用参数', primary: true }])
    }

    const crudForm = paramsToFormSchema(PRO_CRUD_RESOURCE_TEMPLATE) as Rec
    const crudFields = Object.fromEntries(crudForm.body.map((f: Rec) => [f.name, f])) as Record<string, Rec>
    expect(crudFields.listUrl).toMatchObject({ type: 'input-text', label: '列表接口地址', required: true })
    expect(crudFields.createUrl.required).toBe(true)
    expect(crudFields.perPage).toMatchObject({ type: 'input-number', min: 1, max: 200, precision: 0 })

    const detailForm = paramsToFormSchema(PRO_DETAIL_TEMPLATE) as Rec
    const detailFields = Object.fromEntries(detailForm.body.map((f: Rec) => [f.name, f])) as Record<string, Rec>
    expect(detailFields.detailTitle).toMatchObject({ type: 'input-text', required: true })
    expect(detailFields.detailUrl.type).toBe('input-text')
    expect(detailFields.detailUrl.required).toBeUndefined()

    const prefForm = paramsToFormSchema(PRO_PREFERENCES_FORM_TEMPLATE) as Rec
    const prefFields = Object.fromEntries(prefForm.body.map((f: Rec) => [f.name, f])) as Record<string, Rec>
    expect(prefFields.defaultDarkMode.type).toBe('switch')
    expect(prefFields.defaultTheme.type).toBe('select')
    expect(prefFields.defaultTheme.options.map((o: Rec) => o.value)).toEqual(['light', 'dark', 'system'])
  })
})
