import { beforeAll, describe, expect, it } from 'vitest'
import { evalExpression, registerRenderer, type SchemaCollection, type SchemaObject } from '@maxid-open/vamis-core'
import { PagePlugin } from './builtins'
import { EditorManager } from './manager'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import { matchesPaletteScope } from './palette'
import { PRESET_SCAFFOLD_ITEMS } from './presets'
import { resolveRendererIconSvg } from './renderer-icons'

function pageGroups(manager: EditorManager): Record<string, SchemaObject[]> {
  const pagePlugin = new PagePlugin(manager)
  const tabsRoot = pagePlugin.panelBody![0] as SchemaObject
  const tabs = tabsRoot.tabs as SchemaObject[]
  const propertyTab = tabs.find((tab) => tab.title === '属性')!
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
  const manager = new EditorManager({}, { type: 'page', title: 't', body: [] })
  const groups = pageGroups(manager)
  const basic = groups['基本']
  const mobile = groups['移动端']

  it('configures remark and aside width labels, pipes and visibility expressions', () => {
    expect(byName(basic, 'remark').label).toBe('控件提示')
    const minWidth = byName(basic, 'asideMinWidth')
    const maxWidth = byName(basic, 'asideMaxWidth')
    expect(minWidth.label).toBe('最小宽度')
    expect(maxWidth.label).toBe('最大宽度')
    expect(String(minWidth.hiddenOn)).toContain('!asideResizor')
    expect(String(maxWidth.hiddenOn)).toContain('!asideResizor')
    expect(minWidth.pipeIn!(undefined)).toBe(160)
    expect(maxWidth.pipeIn!(undefined)).toBe(350)
    expect(minWidth.pipeOut!('0')).toBe(0)
    expect(minWidth.pipeOut!('220')).toBe(220)

    expect(
      evalExpression(minWidth.hiddenOn as string, { regions: ['aside'], asideResizor: false }),
    ).toBe(true)
    expect(
      evalExpression(minWidth.hiddenOn as string, { regions: ['aside'], asideResizor: true }),
    ).toBe(false)
    expect(evalExpression(minWidth.hiddenOn as string, { regions: ['body'] })).toBe(true)

    const asidePosition = byName(basic, 'asidePosition')
    expect(asidePosition.size).toBe('sm')
    expect(asidePosition.pipeIn!(undefined)).toBe('left')
  })

  it('maps pullRefresh switch state and visibility for pull texts via trueValue/falseValue without pipeIn', async () => {
    const { checkboxIsChecked, checkboxWriteValue } = await import('@maxid-open/vamis-core')
    const { buildPanelData, collectPanelFields, convertPanelWriteValue } = await import('./SchemaControls.vue')
    const pullSwitch = byName(mobile, 'pullRefresh.disabled')
    expect(pullSwitch.label).toBe('下拉刷新')
    expect(pullSwitch.value).toBeUndefined()
    expect(pullSwitch.trueValue).toBe(false)
    expect(pullSwitch.falseValue).toBe(true)
    expect(pullSwitch.pipeIn).toBeUndefined()
    expect(pullSwitch.pipeOut).toBeUndefined()

    const fields = collectPanelFields(mobile)
    const pullingText = byName(mobile, 'pullRefresh.pullingText')
    const loosingText = byName(mobile, 'pullRefresh.loosingText')
    expect(pullingText.label).toBe('下拉文案')
    expect(loosingText.label).toBe('释放文案')

    const initialData = buildPanelData(fields, {})
    expect(checkboxIsChecked(initialData.pullRefresh?.disabled, pullSwitch)).toBe(false)
    for (const control of [pullingText, loosingText]) {
      expect(evalExpression(control.hiddenOn as string, initialData)).toBe(true)
    }

    const onWrite = convertPanelWriteValue(pullSwitch, checkboxWriteValue(true, pullSwitch), {})
    expect(onWrite).toEqual({ ok: true, value: false })
    const onData = buildPanelData(fields, { pullRefresh: { disabled: onWrite.value } })
    expect(checkboxIsChecked(onData.pullRefresh?.disabled, pullSwitch)).toBe(true)
    for (const control of [pullingText, loosingText]) {
      expect(evalExpression(control.hiddenOn as string, onData)).toBe(false)
    }

    const offWrite = convertPanelWriteValue(pullSwitch, checkboxWriteValue(false, pullSwitch), {})
    expect(offWrite).toEqual({ ok: true, value: true })
    const offData = buildPanelData(fields, { pullRefresh: { disabled: offWrite.value } })
    expect(checkboxIsChecked(offData.pullRefresh?.disabled, pullSwitch)).toBe(false)
    for (const control of [pullingText, loosingText]) {
      expect(evalExpression(control.hiddenOn as string, offData)).toBe(true)
    }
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
