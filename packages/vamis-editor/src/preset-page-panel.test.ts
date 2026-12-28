import { beforeAll, describe, expect, it } from 'vitest'
import { evalExpression, registerRenderer, type SchemaCollection, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody } from './panel-metadata'
import { EditorManager } from './manager'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import { matchesPaletteScope } from './palette'
import { PRESET_SCAFFOLD_ITEMS } from './presets'
import { resolveRendererIconSvg } from './renderer-icons'
import './builtins'

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
  }
  return out
}

function pageGroups(schema: SchemaObject): Record<string, SchemaObject[]> {
  const body = buildPanelBody('page', { schema })!
  const tabs = (body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[])
  const propertyTab = tabs.find((tab) => tab.__editorId === 'properties')!
  const groups = propertyTab.body as SchemaObject[]
  return Object.fromEntries(groups.map((item) => [String(item.title), item.body as SchemaObject[]]))
}

function schemaItems(body: SchemaCollection | undefined): SchemaObject[] {
  if (!Array.isArray(body)) throw new Error('expected schema array')
  return body.filter((item): item is SchemaObject => Boolean(item) && typeof item === 'object')
}

function byName(items: SchemaObject[], name: string): SchemaObject {
  const found = items.find((item) => item.name === name)
  if (!found) throw new Error(`Missing panel control ${name}`)
  return found
}

describe('preset scaffold and palette scope', () => {
  it('exposes 14 unique preset items with resolvable SVG icons', () => {
    expect(PRESET_SCAFFOLD_ITEMS).toHaveLength(14)
    expect(PRESET_SCAFFOLD_ITEMS.filter((item) => item.tags.includes('常见布局'))).toHaveLength(12)
    expect(PRESET_SCAFFOLD_ITEMS.filter((item) => item.tags.includes('布局容器'))).toHaveLength(2)
    expect(new Set(PRESET_SCAFFOLD_ITEMS.map((item) => item.name)).size).toBe(14)
    for (const item of PRESET_SCAFFOLD_ITEMS) {
      expect(resolveRendererIconSvg(item.icon), item.icon).toContain('<svg')
    }
  })

  it('filters palette renderers by base or custom scope', () => {
    expect(matchesPaletteScope({ isBaseComponent: false }, 'base')).toBe(false)
    expect(matchesPaletteScope({ isBaseComponent: true }, 'base')).toBe(true)
    expect(matchesPaletteScope({}, 'base')).toBe(false)

    expect(matchesPaletteScope({ isBaseComponent: false }, 'custom')).toBe(true)
    expect(matchesPaletteScope({}, 'custom')).toBe(true)
    expect(matchesPaletteScope({ isBaseComponent: true }, 'custom')).toBe(false)
  })

  it('registers preset renderers with stable ids and inserts preset scaffolds', () => {
    const manager = new EditorManager({}, { type: 'page', title: 't', body: [] })
    const presetNames = PRESET_SCAFFOLD_ITEMS.map((item) => item.name)
    const nonBaseNames = manager.state.availableRenderers
      .filter((item) => item.isBaseComponent === false)
      .map((item) => item.name)
    for (const name of presetNames) {
      expect(nonBaseNames).toContain(name)
    }

    const idsBefore = manager.state.availableRenderers.map((item) => item.id)
    manager.rebuild()
    manager.rebuild()
    expect(manager.state.availableRenderers.map((item) => item.id)).toEqual(idsBefore)

    const presetRenderer = manager.state.availableRenderers.find((item) => item.name === '左右均分')!
    const clone = JSON.parse(JSON.stringify(presetRenderer.scaffold)) as SchemaObject
    const rootId = String(manager.schema.$$id)
    const inserted = manager.addChild(rootId, 'body', clone, undefined, presetRenderer)
    expect(inserted).not.toBeNull()
    const body = manager.value.body as SchemaObject[]
    const flexNode = body.find((item) => item.type === 'flex')!
    expect(flexNode).toBeTruthy()
    expect(flexNode.items).toHaveLength(2)
  })
})

describe('pagePanel Amis-aligned controls', () => {
  const groups = pageGroups({ type: 'page', title: 't', body: [] })
  const basic = groups['基本']
  const sidebar = groups['边栏']
  const mobile = groups['移动端']

  it('composes Page basic and sidebar controls from the contract with labels, defaults and visibility expressions', () => {
    const remark = byName(basic, 'remark')
    expect(remark.label).toBe('控件提示')
    expect(remark.type).toBe('remark-switch-control')
    expect(String(remark.hiddenOn)).toContain("!ARRAYINCLUDES(regions, 'header')")

    const regions = byName(basic, 'regions')
    expect(regions.type).toBe('checkboxes')
    expect(regions.label).toBe('区域展示')
    expect(regions.pipeIn!(undefined)).toEqual(['body', 'toolbar', 'aside', 'header'])
    expect(regions.pipeOut!(['body'])).toEqual(['body'])
    expect(regions.pipeOut!([])).toEqual(['body', 'toolbar', 'aside', 'header'])
    expect((regions.options as SchemaObject[]).map((option) => option.label)).toEqual(['内容区', '标题栏', '工具栏', '边栏'])

    const minWidth = byName(sidebar, 'asideMinWidth')
    const maxWidth = byName(sidebar, 'asideMaxWidth')
    expect(minWidth.label).toBe('边栏最小宽度')
    expect(maxWidth.label).toBe('边栏最大宽度')
    expect(minWidth.type).toBe('input-number')
    expect(maxWidth.type).toBe('input-number')
    expect(minWidth.value).toBe(160)
    expect(maxWidth.value).toBe(350)
    expect(String(minWidth.hiddenOn)).toContain('!asideResizor')
    expect(String(maxWidth.hiddenOn)).toContain('!asideResizor')

    expect(
      evalExpression(minWidth.hiddenOn as string, { regions: ['aside'], asideResizor: false }),
    ).toBe(true)
    expect(
      evalExpression(minWidth.hiddenOn as string, { regions: ['aside'], asideResizor: true }),
    ).toBe(false)
    expect(evalExpression(minWidth.hiddenOn as string, { regions: ['body'] })).toBe(true)

    const asidePosition = byName(sidebar, 'asidePosition')
    expect(asidePosition.type).toBe('button-group-select')
    expect(asidePosition.size).toBe('sm')
    expect((asidePosition.options as SchemaObject[]).map((option) => option.label)).toEqual(['左侧', '右侧'])
  })

  it('edits pullRefresh as one contract JSON object without resurrecting handwritten nested fields', () => {
    const pullRefresh = byName(mobile, 'pullRefresh')
    expect(pullRefresh.label).toBe('下拉刷新配置')
    expect(pullRefresh.type).toBe('json')
    expect(allNodes(Object.values(groups)).some((node) => node.name === 'pullRefresh.disabled')).toBe(false)
    expect(allNodes(Object.values(groups)).some((node) => node.name === 'pullRefresh.pullingText')).toBe(false)
    expect(allNodes(Object.values(groups)).some((node) => node.name === 'pullRefresh.loosingText')).toBe(false)
  })
})

describe('sub renderer picker requests and context menus', () => {
  beforeAll(() => {
    for (const type of ['page', 'form', 'panel', 'container', 'tpl', 'input-text']) {
      registerRenderer({ type, component: { render: () => null } })
    }
  })

  function menuItem(menus: ContextMenuEntry[], id: string): ContextMenuItem {
    const found = menus.find((entry) => entry !== '|' && entry.id === id)
    if (!found || found === '|') throw new Error(`Missing context menu item ${id}`)
    return found
  }

  it('keeps insert and sub-renderer panel drawers mutually exclusive and closes context menu', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const rootId = String(manager.schema.$$id)

    manager.openContextMenu(rootId, '', { x: 1, y: 1 })
    manager.openSubRendererPanel({ mode: 'replace', targetId: rootId, originId: 'x', region: 'body' })
    expect(manager.state.contextMenu).toBeNull()
    expect(manager.state.insertPanelRequest).toBeNull()
    expect(manager.state.subRendererPanelRequest).toMatchObject({ mode: 'replace', targetId: rootId, originId: 'x' })

    manager.openContextMenu(rootId, '', { x: 1, y: 1 })
    manager.openInsertPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    expect(manager.state.contextMenu).toBeNull()
    expect(manager.state.subRendererPanelRequest).toBeNull()
    expect(manager.state.insertPanelRequest).toMatchObject({ mode: 'insert', targetId: rootId })

    manager.openContextMenu(rootId, '', { x: 1, y: 1 })
    manager.openSubRendererPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    expect(manager.state.contextMenu).toBeNull()
    expect(manager.state.insertPanelRequest).toBeNull()

    manager.closeSubRendererPanel()
    expect(manager.state.subRendererPanelRequest).toBeNull()

    manager.openSubRendererPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    manager.openInsertPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    manager.closeInsertPanel()
    manager.openSubRendererPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    manager.setSchema({ type: 'page', body: [] })
    expect(manager.state.subRendererPanelRequest).toBeNull()
    expect(manager.state.insertPanelRequest).toBeNull()
  })

  it('exposes Form and Panel regions without overwriting labels and opens replace sub panel', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          { type: 'form', body: [{ type: 'input-text', name: 'field' }] },
          { type: 'panel', title: '面板', body: [] },
        ],
      },
    )
    const formNode = manager.getNodeByPath('body.0')!
    const panelNode = manager.getNodeByPath('body.1')!
    expect(formNode.info?.regions).toEqual([
      { key: 'body', label: '表单集合', preferTag: '表单项' },
      { key: 'actions', label: '操作区', preferTag: '按钮' },
    ])
    expect(panelNode.info?.regions).toEqual([
      { key: 'body', label: '内容区' },
      { key: 'actions', label: '按钮组' },
    ])

    manager.openContextMenu(formNode.id, '', { x: 10, y: 10 })
    const insert = menuItem(manager.state.contextMenu!.menus, 'insert')
    expect(insert.children?.map((entry) => (entry === '|' ? '|' : entry.label))).toEqual([
      '表单集合',
      '操作区',
    ])
    const actionsRegion = insert.children![1] as ContextMenuItem
    actionsRegion.onSelect?.()
    expect(manager.state.insertPanelRequest).toMatchObject({
      mode: 'insert',
      targetId: formNode.id,
      region: 'actions',
    })

    const child = manager.getNodeByPath('body.0.body.0')!
    manager.openContextMenu(child.id, '', { x: 10, y: 10 })
    const replace = menuItem(manager.state.contextMenu!.menus, 'replace')
    expect(replace.disabled).toBe(false)
    replace.onSelect?.()
    expect(manager.state.subRendererPanelRequest).toMatchObject({
      mode: 'replace',
      originId: child.id,
      targetId: formNode.id,
    })
    expect(manager.state.insertPanelRequest).toBeNull()
  })

  it('places 清空容器 between 插入组件 and 替换组件 only for container type', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          { type: 'container', body: [{ type: 'tpl', tpl: '内容' }] },
          { type: 'form', body: [] },
        ],
      },
    )
    const containerNode = manager.getNodeByPath('body.0')!
    const formNode = manager.getNodeByPath('body.1')!

    manager.openContextMenu(containerNode.id, '', { x: 10, y: 10 })
    const menus = manager.state.contextMenu!.menus
    const ids = menus.filter((entry) => entry !== '|').map((entry) => entry.id)
    expect(ids.indexOf('clear')).toBe(ids.indexOf('insert') + 1)
    expect(ids.indexOf('clear')).toBe(ids.indexOf('replace') - 1)

    const clear = menuItem(menus, 'clear')
    expect(clear.label).toBe('清空容器')
    expect(clear.disabled).toBe(false)
    clear.onSelect?.()
    expect(schemaItems(manager.value.body)[0]?.body).toEqual([])

    manager.openContextMenu(containerNode.id, '', { x: 10, y: 10 })
    expect(menuItem(manager.state.contextMenu!.menus, 'clear').disabled).toBe(true)

    manager.openContextMenu(formNode.id, '', { x: 10, y: 10 })
    expect(manager.state.contextMenu!.menus.some((entry) => entry !== '|' && entry.id === 'clear')).toBe(false)
  })

  it('hides unchecked Page regions from insert menu and falls back to single-region insert', () => {
    const singleManager = new EditorManager({}, { type: 'page', regions: ['body'], body: [] })
    const rootId = String(singleManager.schema.$$id)
    singleManager.openContextMenu(rootId, '', { x: 1, y: 2 })
    const insert = menuItem(singleManager.state.contextMenu!.menus, 'insert')
    expect(insert.children).toBeUndefined()
    expect(insert.onSelect).toBeTypeOf('function')
    insert.onSelect?.()
    expect(singleManager.state.insertPanelRequest).toMatchObject({
      mode: 'insert',
      targetId: rootId,
      region: 'body',
    })

    const multiManager = new EditorManager({}, { type: 'page', regions: ['body', 'toolbar'], body: [] })
    multiManager.openContextMenu(String(multiManager.schema.$$id), '', { x: 1, y: 2 })
    const multiInsert = menuItem(multiManager.state.contextMenu!.menus, 'insert')
    const labels = multiInsert.children?.map((entry) => (entry === '|' ? '|' : entry.label))
    expect(labels).toContain('工具栏')
    expect(labels).toContain('内容区')
    expect(labels).not.toContain('边栏')
  })

  it('builds region placeholder context menu with 插入组件 / 清空 / 粘贴', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const rootId = String(manager.schema.$$id)

    manager.openContextMenu(rootId, 'toolbar', { x: 1, y: 2 })
    const menus = manager.state.contextMenu!.menus
    expect(menus.map((entry) => (entry === '|' ? '|' : entry.label))).toEqual([
      '插入组件',
      '清空',
      '粘贴',
    ])
    expect(menuItem(menus, 'paste').disabled).toBeFalsy()

    menuItem(menus, 'insert').onSelect?.()
    expect(manager.state.contextMenu).toBeNull()
    expect(manager.state.insertPanelRequest).toMatchObject({
      mode: 'insert',
      targetId: rootId,
      region: 'toolbar',
    })

    const tplRenderer = manager.state.availableRenderers.find((item) => item.rendererName === 'tpl')!
    manager.addChild(rootId, 'body', { type: 'tpl', tpl: '正文' }, undefined, tplRenderer)
    manager.copy(String(manager.getNodeByPath('body.0')!.id))
    manager.openContextMenu(rootId, 'toolbar', { x: 1, y: 2 })
    const paste = menuItem(manager.state.contextMenu!.menus, 'paste')
    expect(paste.disabled).toBe(false)
    paste.onSelect?.()
    expect(manager.value.toolbar).toHaveLength(1)
  })
})


describe('host custom plugins in custom palette scope', () => {
  it('includes host plugins with isBaseComponent false or unset in custom scope and keeps them out of base scope', async () => {
    const { BasePlugin } = await import('./plugin')
    class HostRendererPlugin extends BasePlugin {
      name = '宿主自定义渲染器'
      description = '宿主通过 plugins 传入的自定义渲染器'
      rendererName = 'host-custom-x'
      scaffold = { type: 'host-custom-x', target: '233' }
      tags = ['自定义']
    }
    class ExplicitCustomPlugin extends BasePlugin {
      name = '显式自定义插件'
      description = '显式 isBaseComponent=false 的自定义插件'
      rendererName = 'host-explicit-x'
      isBaseComponent = false
      scaffold = { type: 'host-explicit-x' }
      tags = ['表单项']
    }
    const manager = new EditorManager(
      { plugins: [HostRendererPlugin, ExplicitCustomPlugin] },
      { type: 'page', body: [] },
    )
    const all = manager.state.availableRenderers
    const customScope = all.filter((item) => matchesPaletteScope(item, 'custom'))
    const baseScope = all.filter((item) => matchesPaletteScope(item, 'base'))
    expect(customScope.some((item) => item.name === '宿主自定义渲染器' && item.scaffold?.type === 'host-custom-x')).toBe(true)
    expect(customScope.some((item) => item.name === '显式自定义插件')).toBe(true)
    expect(customScope.some((item) => item.name === '左右均分')).toBe(true)
    expect(baseScope.some((item) => item.name === '宿主自定义渲染器')).toBe(false)
    expect(baseScope.some((item) => item.name === '显式自定义插件')).toBe(false)
    expect(baseScope.some((item) => item.name === '文本框')).toBe(true)
  })
})


describe('quick edit toolbar and leaf insert context menu', () => {
  it('shows 编辑 quick toolbar only for tpl with popOverBody and omits insert menu on leaves', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          { type: 'tpl', tpl: '文字' },
          { type: 'input-text', name: 'field', label: '字段' },
          { type: 'container', body: [] },
        ],
      },
    )
    const tplNode = manager.getNodeByPath('body.0')!
    const inputNode = manager.getNodeByPath('body.1')!
    const containerNode = manager.getNodeByPath('body.2')!

    manager.setActiveId(tplNode.id)
    const editItem = manager.state.toolbars.find((item) => item.id === 'edit')
    expect(editItem?.tooltip).toBe('编辑')
    editItem?.onClick?.(new Event('click') as unknown as MouseEvent)
    expect(manager.state.quickEditId).toBe(tplNode.id)
    manager.closeNodePopOverForm()
    expect(manager.state.quickEditId).toBe('')

    manager.setActiveId(inputNode.id)
    expect(manager.state.toolbars.some((item) => item.id === 'edit')).toBe(false)

    manager.openContextMenu(inputNode.id, '', { x: 1, y: 1 })
    const leafIds = manager.state.contextMenu!.menus
      .filter((entry) => entry !== '|')
      .map((entry) => entry.id)
    expect(leafIds).not.toContain('insert')

    manager.openContextMenu(containerNode.id, '', { x: 1, y: 1 })
    const containerIds = manager.state.contextMenu!.menus
      .filter((entry) => entry !== '|')
      .map((entry) => entry.id)
    expect(containerIds).toContain('insert')
    expect(containerIds).toContain('clear')
  })
})
