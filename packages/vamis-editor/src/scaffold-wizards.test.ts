import { beforeEach, describe, expect, it } from 'vitest'
import '@maxid-open/vamis'
import { resetToasts, type SchemaObject } from '@maxid-open/vamis-core'
import './builtins'
import { EditorManager } from './manager'
import {
  extractRowsFromApiResponse,
  normalizeScaffoldFetchApi,
  rowsToScaffoldColumns,
} from './scaffold-api'
import {
  CRUD_FEATURE_OPTIONS,
  FORM_FIELD_TYPE_OPTIONS,
  scaffoldFormForType,
} from './scaffold-forms'
import {
  cleanScaffoldSubmitValues,
  createScaffoldWizardState,
  goToNextScaffoldStep,
  goToPrevScaffoldStep,
  scaffoldFooterActions,
  validateScaffoldStep,
} from './scaffold-steps'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'

function arr(value: unknown): SchemaObject[] {
  return (Array.isArray(value) ? value : []) as SchemaObject[]
}

function findMenu(menus: ContextMenuEntry[], id: string): ContextMenuItem {
  for (const entry of menus) {
    if (entry !== '|' && entry.id === id) return entry
  }
  throw new Error(`menu ${id} not found`)
}

function assertNoKeys(schema: SchemaObject, keys: string[]) {
  const json = JSON.stringify(schema)
  for (const key of keys) {
    expect(json.includes(`"${key}"`), `unexpected leaked key ${key}`).toBe(false)
  }
}

beforeEach(() => resetToasts())

describe('ED-NP1-04 Form 表单创建向导', () => {
  const baseForm = (): SchemaObject => ({
    type: 'form',
    id: 'keep-form-id',
    title: '资料表单',
    name: 'profileForm',
    api: '/api/mock/save',
    body: [
      { type: 'input-text', name: 'a', label: 'A', required: true },
      { type: 'input-text', name: 'b', label: 'B' },
      { type: 'input-email', name: 'c', label: 'C' },
    ],
  })

  it('配置对齐 Amis：标题、700 宽、无 stepsBody、5 个核心字段', () => {
    const form = scaffoldFormForType('form')!
    expect(form.title).toBe('表单创建向导')
    expect(form.modalWidth).toBe(700)
    expect(form.stepsBody).not.toBe(true)
    expect(form.canSkip).toBe(false)
    const names = form.body.map((node) => node.name)
    expect(names).toEqual(['scenePreset', 'dsTypeDraft', 'api', 'body', 'operatorsDraft'])
    expect(form.body[2].type).toBe('api-config-control')
    expect(FORM_FIELD_TYPE_OPTIONS.map((o) => o.label)).toContain('下拉框')
    expect(CRUD_FEATURE_OPTIONS).toHaveLength(7)
  })

  it('预填 3 项字段，新增 select 字段与勾选操作映射为真实运行时字段且不泄露草稿键', () => {
    const form = scaffoldFormForType('form')!
    const values = form.pipeIn!(baseForm())
    expect(values.body).toHaveLength(3)
    expect(values.dsTypeDraft).toBe('api')
    expect(values.operatorsDraft).toEqual(['submit'])

    const rows = values.body as SchemaObject[]
    rows.push({ type: 'select', name: 'city', label: '城市' })
    values.operatorsDraft = ['submit', 'reset']
    const out = form.pipeOut!(values)

    expect(out.type).toBe('form')
    expect(out.id).toBe('keep-form-id')
    expect(out.title).toBe('资料表单')
    expect(out.name).toBe('profileForm')
    expect(out.api).toBe('/api/mock/save')
    expect(out.body).toHaveLength(4)
    expect(arr(out.body)[0]).toMatchObject({ type: 'input-text', name: 'a', required: true })
    expect(arr(out.body)[3]).toMatchObject({ type: 'select', name: 'city', label: '城市' })
    expect(Array.isArray(arr(out.body)[3].options)).toBe(true)

    const actionTypes = (out.actions as SchemaObject[]).map((a) => a.actionType)
    expect(actionTypes).toEqual(['submit', 'reset'])
    expect((out.actions as SchemaObject[]).find((a) => a.actionType === 'submit')?.level).toBe('primary')
    assertNoKeys(out, ['feat', 'dsType', 'scenePreset', 'dsTypeDraft', 'operatorsDraft', '__step'])
  })

  it('操作只勾重置时 actions 只含 reset，静态数据来源删除 api，全部不勾时隐藏默认提交', () => {
    const form = scaffoldFormForType('form')!
    const v1 = form.pipeIn!(baseForm())
    v1.operatorsDraft = ['reset']
    const o1 = form.pipeOut!(v1)
    expect((o1.actions as SchemaObject[]).map((a) => a.actionType)).toEqual(['reset'])
    expect((o1.actions as SchemaObject[])[0].label).toBe('重置')

    v1.dsTypeDraft = 'static'
    const o2 = form.pipeOut!(v1)
    expect('api' in o2).toBe(false)

    v1.operatorsDraft = []
    const o3 = form.pipeOut!(v1)
    expect(o3.actions).toEqual([])
    expect(o3.submitText).toBe('')
  })

  it('使用场景切换不写入 feat，仅作为草稿状态；manager 确认与撤销/重做闭环', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [baseForm()] },
    )
    const node = manager.getNodeByPath('body.0')!
    const originalValue = JSON.stringify(manager.value)
    manager.reScaffold(node.id)
    const req = manager.state.scaffoldRequest!
    expect(req.form.title).toBe('表单创建向导')

    const draft = req.form.pipeIn!(req.value)
    draft.scenePreset = 'edit'
    ;(draft.body as SchemaObject[]).push({ type: 'select', name: 'city', label: '城市' })
    draft.operatorsDraft = ['submit', 'reset']
    manager.completeScaffold(draft)

    const built = arr(manager.value.body)[0] as SchemaObject
    expect(built.body).toHaveLength(4)
    expect(built.actions).toHaveLength(2)
    assertNoKeys(manager.value, ['scenePreset', 'dsTypeDraft', 'operatorsDraft', '__step'])

    manager.undo()
    expect(JSON.stringify(manager.value)).toBe(originalValue)
    manager.redo()
    expect((arr(manager.value.body)[0] as SchemaObject).body).toHaveLength(4)

    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    const req2 = manager.state.scaffoldRequest!
    expect(req2.form.title).toBe('表单创建向导')
    manager.cancelScaffold()
    expect(manager.state.scaffoldRequest).toBeNull()
  })
})

describe('ED-NP1-05 CRUD 增删改查快速开始', () => {
  it('工具条与右键入口文案为「快速构建「增删改查」」', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud', api: '/api/mock/list', columns: [{ label: 'ID', name: 'id' }] }] },
    )
    const crud = manager.getNodeByPath('body.0')!
    manager.setActiveId(crud.id)
    const buildToolbar = manager.buildToolbars().find((t) => t.id === 'build')
    expect(buildToolbar?.tooltip).toBe('快速构建「增删改查」')
    manager.openContextMenu(crud.id, '', { x: 10, y: 10 })
    expect(findMenu(manager.state.contextMenu!.menus, 'build').label).toBe('快速构建「增删改查」')
  })

  it('7 项功能勾选映射真实 filter/bulkActions/headerToolbar/操作列，不强写 perPage 也不泄露 __features', () => {
    const crud = scaffoldFormForType('crud')!
    expect(crud.title).toBe('增删改查快速开始-CRUD')
    expect(crud.modalWidth).toBe(800)
    const featuresNode = crud.body.find((n) => n.name === 'crudFeaturesDraft')!
    expect((featuresNode.options as Array<{ label: string }>).map((o) => o.label)).toEqual([
      '新增', '查询', '批量删除', '批量修改', '操作栏-编辑', '操作栏-查看详情', '操作栏-删除',
    ])
    const colsNode = crud.body.find((n) => n.type === 'list-items-editor')!
    expect((colsNode.fields as Array<{ key: string }>).map((f) => f.key)).toEqual(['label', 'name', 'type'])

    const original: SchemaObject = {
      type: 'crud',
      title: '任务CRUD',
      api: '/api/mock/tasks',
      columns: [{ label: 'ID', name: 'id' }, { label: '标题', name: 'title' }],
    }
    const values = crud.pipeIn!(original)
    expect(values.crudFeaturesDraft).toHaveLength(7)
    ;(values.columns as SchemaObject[]).push({ label: '金额', name: 'amount', type: 'text' })
    values.crudFeaturesDraft = ['create', 'filter', 'update', 'delete']
    const out = crud.pipeOut!(values)

    expect(out.type).toBe('crud')
    expect(out.title).toBe('任务CRUD')
    expect('perPage' in out).toBe(false)
    expect('crudFeaturesDraft' in out).toBe(false)
    expect(JSON.stringify(out)).not.toContain('__features')

    expect(out.filter).toMatchObject({ type: 'form' })
    expect(out.headerToolbar).toHaveLength(1)
    expect(out.headerToolbar[0]).toMatchObject({ label: '新增', type: 'button' })
    expect(out.bulkActions).toEqual([])
    expect(out.columns).toHaveLength(4)
    const opCol = out.columns[3] as SchemaObject
    expect(opCol.type).toBe('operation')
    expect((opCol.buttons as SchemaObject[]).map((b) => b.label)).toEqual(['编辑', '删除'])

    const values2 = crud.pipeIn!({ ...original, perPage: 25 })
    values2.crudFeaturesDraft = ['filter', 'bulkDelete', 'bulkUpdate', 'view']
    const out2 = crud.pipeOut!(values2)
    expect(out2.perPage).toBe(25)
    expect(out2.headerToolbar).toEqual(['bulkActions'])
    expect((out2.bulkActions as SchemaObject[]).map((b) => b.label)).toEqual(['批量删除', '批量修改'])
    const opCol2 = (out2.columns as SchemaObject[]).find((c) => c.type === 'operation')!
    expect((opCol2.buttons as SchemaObject[]).map((b) => b.label)).toEqual(['查看'])
  })

  it('接口返回解析支持多种结构，且列生成先于确认不直接改画布', async () => {
    expect(extractRowsFromApiResponse([{ a: 1 }])).toEqual([{ a: 1 }])
    expect(extractRowsFromApiResponse({ data: { items: [{ id: 1, title: '任务A', amount: 12 }] } })).toEqual([
      { id: 1, title: '任务A', amount: 12 },
    ])
    expect(extractRowsFromApiResponse({ items: [{ x: 1 }] })).toEqual([{ x: 1 }])
    expect(extractRowsFromApiResponse({ data: [{ x: 1 }] })).toEqual([{ x: 1 }])
    expect(extractRowsFromApiResponse({ data: { rows: [{ x: 1 }] } })).toEqual([{ x: 1 }])
    expect(extractRowsFromApiResponse({ data: { total: 0 } })).toBeNull()
    expect(normalizeScaffoldFetchApi('/api/mock/list')).toEqual({ url: '/api/mock/list', method: 'get' })
    expect(normalizeScaffoldFetchApi('')).toBeNull()
    expect(rowsToScaffoldColumns([{ id: 1, title: 'a' }])).toEqual([
      { label: 'id', name: 'id', type: 'text' },
      { label: 'title', name: 'title', type: 'text' },
    ])

    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud', api: '/api/mock/tasks', columns: [{ label: '旧列', name: 'old' }] }] },
    )
    const crudNode = manager.getNodeByPath('body.0')!
    manager.reScaffold(crudNode.id)
    const req = manager.state.scaffoldRequest!
    const draft = req.form.pipeIn!(req.value)
    const parsed = rowsToScaffoldColumns(extractRowsFromApiResponse({ data: { items: [{ id: 1, title: '任务A', amount: 12 }] } })!)
    draft.columns = parsed
    expect(arr(manager.value.body)[0].columns).toEqual([{ label: '旧列', name: 'old' }])
    manager.completeScaffold(draft)
    expect((arr(manager.value.body)[0].columns as SchemaObject[]).filter((c) => c.type !== 'operation').map((c) => c.name)).toEqual(['id', 'title', 'amount'])
  })
})

describe('ED-NP1-06 stepsBody 状态机与 crud2 两步向导', () => {
  it('通用 steps 状态机步数切换、必填校验、上一步/下一步草稿保留与临时键清理', () => {
    const form = scaffoldFormForType('crud2')!
    expect(form.title).toBe('表格2.0创建向导')
    expect(form.stepsBody).toBe(true)
    expect(form.canSkip).toBe(true)
    expect(scaffoldFooterActions(form, 0)).toEqual(['skip', 'next', 'cancel'])
    expect(scaffoldFooterActions(form, 1)).toEqual(['prev', 'confirm', 'cancel'])

    let state = createScaffoldWizardState(form, { type: 'crud2', columns: [] })
    expect(state.values.primaryField).toBe('id')
    state.values.api = '/api/mock/crud2-list'
    state.values.columns = [{ name: 'sku', label: '货号', type: 'input-text' }]
    state.values.primaryField = ''
    const bad = goToNextScaffoldStep(form, state)
    expect(bad.validation.ok).toBe(false)
    expect(bad.state.step).toBe(0)

    state.values.primaryField = 'id'
    expect(validateScaffoldStep(form, 0, state.values).ok).toBe(true)
    const next = goToNextScaffoldStep(form, state)
    expect(next.state.step).toBe(1)
    next.state.values.operatorsDraft = ['update']
    const prev = goToPrevScaffoldStep(form, next.state)
    expect(prev.step).toBe(0)
    expect(prev.values.api).toBe('/api/mock/crud2-list')
    expect(prev.values.columns).toEqual([{ name: 'sku', label: '货号', type: 'input-text' }])
    expect(prev.values.operatorsDraft).toEqual(['update'])
    expect(cleanScaffoldSubmitValues({ ...prev.values, __step: 1 })).not.toHaveProperty('__step')
  })

  it('crud2 入口锤子存在、确认生成真实 Schema、跳过向导与撤销重做生效', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud2', mode: 'table2', columns: [{ name: 'id', label: 'ID' }] }] },
    )
    const node = manager.getNodeByPath('body.0')!
    manager.setActiveId(node.id)
    const build = manager.buildToolbars().find((t) => t.id === 'build')
    expect(build).toBeTruthy()
    expect(build?.tooltip).toBe('快速构建「表格2.0」')

    manager.reScaffold(node.id)
    const req = manager.state.scaffoldRequest!
    const before = JSON.stringify(manager.value)
    const state = createScaffoldWizardState(req.form, req.value)
    state.values.api = '/api/mock/crud2-list'
    state.values.columns = [...(state.values.columns as SchemaObject[]), { name: 'sku', label: '货号', type: 'input-text' }]
    const step1 = goToNextScaffoldStep(req.form, state).state
    step1.values.toolbarDraft = ['create', 'reload']
    step1.values.operatorsDraft = ['update', 'delete']
    step1.values.filtersDraft = ['filter']
    manager.completeScaffold(cleanScaffoldSubmitValues(step1.values))

    const out = arr(manager.value.body)[0] as SchemaObject
    expect(out.type).toBe('crud2')
    expect(out.mode).toBe('table2')
    expect(out.api).toBe('/api/mock/crud2-list')
    expect(out.primaryField).toBe('id')
    expect((out.columns as SchemaObject[]).some((c) => c.name === 'sku' && c.label === '货号')).toBe(true)
    expect((out.columns as SchemaObject[]).some((c) => c.type === 'operation')).toBe(true)
    expect(out.filter).toBeTruthy()
    expect(out.headerToolbar).toHaveLength(2)
    assertNoKeys(manager.value, ['__step', 'dsType', 'feat', 'toolbarDraft', 'filtersDraft', 'operatorsDraft', 'dsTypeDraft'])

    manager.undo()
    expect(JSON.stringify(manager.value)).toBe(before)
    manager.redo()
    expect((arr(manager.value.body)[0] as SchemaObject).api).toBe('/api/mock/crud2-list')

    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    const req2 = manager.state.scaffoldRequest!
    const skipDraft = req2.form.pipeIn!(req2.value)
    skipDraft.api = '/api/mock/skip-wizard'
    manager.completeScaffold(cleanScaffoldSubmitValues(skipDraft))
    const skipped = arr(manager.value.body)[0] as SchemaObject
    expect(skipped.api).toBe('/api/mock/skip-wizard')
    expect((skipped.columns as SchemaObject[]).some((c) => c.name === 'id')).toBe(true)
    assertNoKeys(skipped, ['__step', 'dsType', 'feat', 'toolbarDraft', 'filtersDraft', 'operatorsDraft'])
  })
})

describe('ED-NP1-07 普通 table 快速构建表格', () => {
  it('table 工具条与右键出现构建入口，标题/宽度/列配置对齐 Amis，写回真实列类型', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          {
            type: 'table',
            api: '/api/mock/table-data',
            columns: [{ label: '旧列', name: 'old' }],
          },
        ],
      },
    )
    const node = manager.getNodeByPath('body.0')!
    manager.setActiveId(node.id)
    const build = manager.buildToolbars().find((t) => t.id === 'build')
    expect(build).toBeTruthy()
    expect(build?.tooltip).toBe('快速构建「原子表格」')
    manager.openContextMenu(node.id, '', { x: 1, y: 2 })
    expect(findMenu(manager.state.contextMenu!.menus, 'build').label).toBe('快速构建「原子表格」')

    const form = scaffoldFormForType('table')!
    expect(form.title).toBe('快速构建表格')
    expect(form.modalWidth).toBe(800)
    expect(form.body).toHaveLength(1)
    const list = form.body[0]
    expect(list.label).toBe(false)
    expect(list.addText).toBe('新增一列')
    expect(list.addPrefix).toBe('')
    const fields = list.fields as Array<{ key: string; placeholder?: string; type?: string }>
    expect(fields[0]).toMatchObject({ key: 'label', placeholder: '标题' })
    expect(fields[1]).toMatchObject({ key: 'name', placeholder: '绑定字段名' })
    expect(fields[2]).toMatchObject({ key: 'type', type: 'select' })

    const draft = form.pipeIn!({ type: 'table', api: '/api/mock/table-data', columns: [{ label: '旧列', name: 'old' }] })
    draft.columns = [
      { label: '编号', name: 'id', type: 'text' },
      { label: '头像', name: 'avatar', type: 'image' },
      { label: '说明', name: 'desc', type: 'tpl' },
    ]
    const out = form.pipeOut!(draft)
    expect(out.type).toBe('table')
    expect(out.api).toBe('/api/mock/table-data')
    expect(out.columns).toHaveLength(3)
    expect(out.columns[0]).toMatchObject({ label: '编号', name: 'id', type: 'text' })
    expect(out.columns[1]).toMatchObject({ label: '头像', name: 'avatar', type: 'image' })
    expect(out.columns[1].src).toBe('${avatar}')
    expect(out.columns[2]).toMatchObject({ label: '说明', name: 'desc', type: 'tpl' })
    expect(out.columns[2].tpl).toBe('${desc}')
    expect(JSON.stringify(out)).not.toContain('crudFeatureDraft')
  })

  it('input-table 保留自身通用快速构建入口不被普通 table 覆盖', () => {
    const inputTable = scaffoldFormForType('input-table')!
    expect(inputTable.title).toBe('快速构建「表格编辑框」')
    const out = inputTable.pipeOut!(inputTable.pipeIn!({ type: 'input-table', columns: [{ name: 'x', label: 'X' }] }))
    expect(out.type).toBe('input-table')
    expect(out.columns).toEqual([{ name: 'x', label: 'X', type: 'input-text' }])
  })
})
