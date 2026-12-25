import { describe, expect, it } from 'vitest'
import { getRenderers, resolveRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import './builtins'
import { paletteGroups } from './palette'
import { EditorManager } from './manager'
import { resolveRendererIconSvg } from './renderer-icons'
import type { SubRendererInfo } from './plugin'

const ORIGINAL_49_TYPES = [
  'container', 'panel', 'wrapper', 'flex', 'tabs', 'collapse-group', 'form', 'crud',
  'input-text', 'textarea', 'input-number', 'select', 'checkbox', 'switch', 'input-date',
  'input-date-range', 'combo', 'input-table', 'transfer', 'tree-select', 'nested-select',
  'input-tree', 'input-file', 'input-image', 'search-box', 'input-rating', 'button-group-select',
  'input-city', 'uuid', 'list-select', 'button-toolbar', 'dropdown-button', 'alert', 'wizard',
  'nav', 'button', 'button-group', 'each', 'property', 'tpl', 'divider', 'image', 'breadcrumb',
  'progress', 'status', 'mapping', 'steps', 'chart', 'remark',
]

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function collectSchemaTypes(node: unknown, ownerType: string, found: Set<string>) {
  if (Array.isArray(node)) {
    for (const entry of node) collectSchemaTypes(entry, ownerType, found)
    return
  }
  if (!node || typeof node !== 'object') return
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === 'config' && ownerType === 'chart') continue
    if (key === 'fields' && ownerType === 'condition-builder') continue
    if (key === 'type' && typeof value === 'string') found.add(value.toLowerCase())
    collectSchemaTypes(value, ownerType, found)
  }
}

function basePaletteRenderers(manager: EditorManager): SubRendererInfo[] {
  return manager.state.availableRenderers.filter((item) => item.isBaseComponent === true)
}

describe('expanded system palette', () => {
  it('uses the 5 Amis groups, Amis group order and keeps all 49 original core types', () => {
    expect(paletteGroups.map((group) => group.title)).toEqual([
      '布局容器',
      '数据容器',
      '表单项',
      '功能',
      '展示',
    ])
    const items = paletteGroups.flatMap((group) => group.items)
    expect(items).toHaveLength(113)
    expect(items.every((item) => item.type === item.snippet.type)).toBe(true)

    const types = new Set(items.map((item) => item.type))
    for (const type of ORIGINAL_49_TYPES) expect(types.has(type), type).toBe(true)
    expect(types.has('my-renderer')).toBe(false)

    const layoutLabels = paletteGroups[0].items.map((item) => item.label)
    expect(layoutLabels.slice(0, 10)).toEqual([
      'Flex 布局', '分栏', '容器', '自由容器', '状态容器', '吸附容器', '悬浮容器', '折叠面板', '面板', '选项卡',
    ])
    expect(paletteGroups[1].items.map((item) => item.label)).toEqual([
      '表格2.0', '表单', '服务Service', '增删改查',
    ])
    expect(paletteGroups[2].items.slice(0, 11).map((item) => item.label)).toEqual([
      '文本框', '多行文本框', '数字框', '下拉框', '级联选择器', '链式下拉框', '下拉按钮', '复选框', '单选框', '勾选框', '日期',
    ])
    expect(layoutLabels.at(-1)).toBe('包裹')

    const containerTypes = items.filter((item) => item.type === 'container').map((item) => item.label)
    expect(containerTypes).toEqual(['容器', '自由容器', '悬浮容器'])
    const flexTypes = items.filter((item) => item.type === 'flex').map((item) => item.label)
    expect(flexTypes).toEqual(['Flex 布局', '吸附容器'])
  })

  it('registers every top-level and nested snippet type in Vamis getRenderers()', () => {
    const renderers = getRenderers()
    expect(renderers.length).toBeGreaterThanOrEqual(160)
    const registered = new Set<string>()
    for (const renderer of renderers) {
      registered.add(renderer.type.toLowerCase())
      for (const alias of renderer.alias || []) registered.add(alias.toLowerCase())
    }
    expect(registered.has('crud2')).toBe(true)
    expect(registered.has('button')).toBe(true)

    for (const group of paletteGroups) {
      for (const item of group.items) {
        const found = new Set<string>([item.type.toLowerCase()])
        collectSchemaTypes(item.snippet, item.type, found)
        for (const type of found) {
          expect(registered.has(type), `${item.label} (${item.type}) -> ${type}`).toBe(true)
          expect(resolveRenderer(type), `resolveRenderer(${type})`).toBeTruthy()
        }
        expect(resolveRenderer('list-items-editor')).toBeTruthy()
      }
    }
  })

  it('resolves SVG icons for every palette item without missing-glyph placeholders', () => {
    for (const group of paletteGroups) {
      for (const item of group.items) {
        const svg = resolveRendererIconSvg(item.icon)
        expect(svg, `${item.label} -> ${item.icon}`).toContain('<svg')
        expect(svg).not.toContain('▣')
      }
    }
  })

  it('registers unique PalettePlugin ids and exposes base renderers in palette order', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const base = basePaletteRenderers(manager)
    const expectedItems = paletteGroups.flatMap((group) => group.items)
    expect(base).toHaveLength(expectedItems.length)

    const classIds = base.map((item) => String((item.plugin.constructor as { id?: string }).id))
    expect(new Set(classIds).size).toBe(base.length)
    expect(new Set(base.map((item) => item.id)).size).toBe(base.length)
    expect(classIds).toContain('VamisContainerPlugin')
    expect(classIds).toContain('VamisFormPlugin')

    for (const group of paletteGroups) {
      const groupRenderers = base.filter((item) => item.tags?.[0] === group.title)
      expect(groupRenderers.map((item) => item.name)).toEqual(group.items.map((item) => item.label))
    }

    const tagSequence = base.map((item) => item.tags?.[0])
    const groupTransitions = tagSequence.filter((tag, index) => index === 0 || tag !== tagSequence[index - 1])
    expect(groupTransitions).toEqual(['布局容器', '数据容器', '表单项', '功能', '展示'])

    const textRenderer = base.find((item) => item.name === '文本框')!
    expect(textRenderer.searchKeywords).toContain('input-email')
    expect(textRenderer.searchKeywords).toContain('email')
  })

  it('sets non-placeholder descriptions and local Vamis docLinks without Amis URLs', () => {
    const items = paletteGroups.flatMap((group) => group.items)
    let docCount = 0
    for (const item of items) {
      expect(item.description, item.label).toBeTruthy()
      expect(item.description).not.toBe(`${item.label}（${item.type}）`)
      expect(item.description).not.toMatch(/<code>|<\/code>/)
      if (item.docLink) {
        docCount += 1
        expect(item.docLink.startsWith('/')).toBe(true)
        expect(item.docLink.toLowerCase()).not.toContain('amis')
      }
    }
    expect(docCount).toBeGreaterThanOrEqual(100)
    const textItem = items.find((item) => item.label === '文本框')!
    expect(textItem.description).toContain('文本输入框')
    expect(textItem.docLink).toBe('/components/form/input-text')

    const manager = new EditorManager({}, { type: 'page', body: [] })
    const base = basePaletteRenderers(manager)
    for (const renderer of base) {
      expect(renderer.description).toBeTruthy()
      expect(renderer.description).not.toMatch(/（[a-z-]+）$/)
    }
    expect(base.find((item) => item.name === '文本框')?.docLink).toBe('/components/form/input-text')
  })

  it('inserts distinct variant scaffolds and resolves canvas node info', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const base = basePaletteRenderers(manager)
    const rootId = String(manager.schema.$$id)

    for (const [label, predicate] of [
      ['自由容器', (schema: SchemaObject) => schema.type === 'container' && schema.isFreeContainer === true],
      ['悬浮容器', (schema: SchemaObject) => schema.type === 'container' && (schema.style as SchemaObject)?.position === 'fixed'],
      ['吸附容器', (schema: SchemaObject) => schema.type === 'flex' && schema.isSorptionContainer === true],
      ['表格2.0', (schema: SchemaObject) => schema.type === 'crud2'],
    ] as Array<[string, (schema: SchemaObject) => boolean]>) {
      const sub = base.find((item) => item.name === label)!
      const inserted = manager.addChild(rootId, 'body', clone(sub.scaffold!), undefined, sub)
      expect(inserted, label).not.toBeNull()
      expect(predicate(inserted!.schema), label).toBe(true)
      expect(inserted!.info, label).toBeTruthy()
    }
  })
})

describe('scaffoldForm field and column builders', () => {
  function scaffoldFormFor(type: string) {
    const item = paletteGroups.flatMap((group) => group.items).find((entry) => entry.type === type)!
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const plugin = basePaletteRenderers(manager).find(
      (entry) => entry.scaffold?.type === type && entry.name === item.label,
    )?.plugin
    expect(plugin?.scaffoldForm, type).toBeTruthy()
    return plugin!.scaffoldForm!
  }

  it('Form pipeIn/pipeOut preserves extra item props, adds fields and leaves no draft keys', () => {
    const form = scaffoldFormFor('form')
    expect(form.title).toBe('表单创建向导')
    expect(form.modalWidth).toBe(700)
    expect(form.canSkip).toBe(false)
    expect(form.stepsBody).not.toBe(true)
    expect(form.body.some((node) => node.name === 'title')).toBe(false)
    expect(form.body.find((node) => node.name === 'scenePreset')?.type).toBe('radios')
    expect(form.body.find((node) => node.name === 'api')?.type).toBe('api-config-control')
    expect(form.body.find((node) => node.name === 'operatorsDraft')?.type).toBe('checkboxes')
    const listControl = form.body.find((node) => node.type === 'list-items-editor')!
    expect(listControl.name).toBe('body')
    expect((listControl.fields as Array<Record<string, unknown>>).some((f) => f.key === 'type' && f.type === 'select')).toBe(true)
    expect(listControl.panelCustomControl).toBe(true)
    for (const field of listControl.fields as Array<Record<string, unknown>>) {
      expect(field.key).toBeTruthy()
      expect('name' in field).toBe(false)
    }

    const original: SchemaObject = {
      type: 'form',
      title: '原表单',
      api: '/api/save',
      body: [
        { type: 'input-text', name: 'a', label: 'A', placeholder: '请输入', required: true },
        { type: 'input-email', name: 'b', label: '邮箱' },
        { type: 'switch', name: 'c', label: '开关' },
      ],
    }
    const values = form.pipeIn!(original)
    expect(values.body).toEqual(original.body)
    expect(values.body).not.toBe(original.body)

    values.title = '快速构建后的表单'
    const onlyTitleOut = form.pipeOut!(values)
    expect(onlyTitleOut.title).toBe('快速构建后的表单')
    expect((onlyTitleOut.body as SchemaObject[])).toHaveLength(3)

    const draftBody = values.body as SchemaObject[]
    draftBody.push({ ...(listControl.itemDefaults as Record<string, unknown>), label: '城市', name: 'city' })
    const out = form.pipeOut!(values)
    expect(out.type).toBe('form')
    expect(out.title).toBe('快速构建后的表单')
    expect(out.api).toBe('/api/save')
    expect('fields' in out).toBe(false)
    expect(Object.values(out).every((value) => value !== undefined)).toBe(true)
    const body = out.body as SchemaObject[]
    expect(body).toHaveLength(4)
    expect(body[0]).toMatchObject({ type: 'input-text', name: 'a', placeholder: '请输入', required: true })
    expect(body[3]).toMatchObject({ type: 'input-text', label: '城市', name: 'city' })

    const dirty = form.pipeOut!({ title: 'T', api: '', body: [null, 'bad', { label: '无名字' }] })
    expect('api' in dirty).toBe(false)
    expect(dirty.body).toEqual([{ type: 'input-text', name: 'field', label: '无名字' }])
  })

  it('works end-to-end through EditorManager reScaffold and completeScaffold', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          {
            type: 'form',
            title: '表单',
            body: [
              { type: 'input-text', name: 'a', label: 'A' },
              { type: 'input-email', name: 'b', label: 'B' },
              { type: 'switch', name: 'c', label: 'C' },
            ],
          },
        ],
      },
    )
    const formNode = manager.getNodeByPath('body.0')!
    manager.reScaffold(formNode.id)
    const request = manager.state.scaffoldRequest!
    const values = request.form.pipeIn!(request.value)
    values.title = '快速构建后的表单'
    ;(values.body as SchemaObject[]).push({ type: 'input-text', label: '新增', name: 'extra' })
    manager.completeScaffold(values)

    expect(manager.state.scaffoldRequest).toBeNull()
    const rebuilt = (manager.value.body as SchemaObject[])[0]
    expect(rebuilt.type).toBe('form')
    expect(rebuilt.title).toBe('快速构建后的表单')
    expect(rebuilt.body).toHaveLength(4)
    expect((rebuilt.body as SchemaObject[])[3]).toMatchObject({ label: '新增', name: 'extra' })
  })

  it('CRUD and input-table pipeIn/pipeOut rebuild columns arrays', () => {
    const crud = scaffoldFormFor('crud')
    const listControl = crud.body.find((node) => node.type === 'list-items-editor')!
    expect(listControl.name).toBe('columns')
    expect(crud.body.some((node) => node.name === 'perPage')).toBe(false)
    expect(crud.body.find((node) => node.name === 'api')?.type).toBe('api-config-control')

    const original: SchemaObject = {
      type: 'crud',
      title: 'CRUD',
      api: '/api/mock2/sample',
      columns: [
        { name: 'id', label: 'ID', sortable: true },
        { name: 'engine', label: '引擎' },
      ],
    }
    const values = crud.pipeIn!(original)
    values.title = '新表格'
    ;(values.columns as SchemaObject[]).push({ name: 'browser', label: '浏览器' })
    const out = crud.pipeOut!(values)
    expect(out.type).toBe('crud')
    expect(out.title).toBe('新表格')
    expect(out.columns).toHaveLength(4)
    expect((out.columns as SchemaObject[])[0]).toMatchObject({ name: 'id', label: 'ID', sortable: true })
    expect((out.columns as SchemaObject[])[3]).toMatchObject({ type: 'operation', label: '操作' })
    expect('perPage' in out).toBe(false)
    expect('crudFeaturesDraft' in out).toBe(false)
    expect(Object.values(out).every((value) => value !== undefined)).toBe(true)

    const inputTable = scaffoldFormFor('input-table')
    const tableListControl = inputTable.body.find((node) => node.type === 'list-items-editor')!
    expect((tableListControl.itemDefaults as SchemaObject).type).toBe('input-text')
    const tValues = inputTable.pipeIn!({ type: 'input-table', columns: [{ name: 'x', label: 'X' }] })
    ;(tValues.columns as SchemaObject[]).push({ name: 'y', label: 'Y' })
    const tOut = inputTable.pipeOut!(tValues)
    expect(tOut.type).toBe('input-table')
    expect(tOut.columns).toEqual([
      { name: 'x', label: 'X', type: 'input-text' },
      { name: 'y', label: 'Y', type: 'input-text' },
    ])
  })
})

describe('BasicToolbarPlugin context-data button', () => {
  it('registers context-data first with tooltip 上下文数据 and resolvable SVG icon', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'input-text', name: 'field', label: '字段' }] },
    )
    const child = manager.getNodeByPath('body.0')!
    manager.setActiveId(child.id)
    manager.buildToolbars()

    const toolbars = manager.state.toolbars
    const item = toolbars.find((entry) => entry.id === 'context-data')
    expect(item).toBeTruthy()
    expect(item?.tooltip).toBe('上下文数据')
    expect(item?.order).toBe(-1000)
    expect(resolveRendererIconSvg(item?.icon)).toContain('<svg')

    const iconToolbars = toolbars.filter((entry) => entry.icon || entry.iconSvg)
    expect(toolbars[0].id).toBe('context-data')
    expect(iconToolbars[0].id).toBe('context-data')
  })
})
