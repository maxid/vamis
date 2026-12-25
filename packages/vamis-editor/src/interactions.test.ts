import { beforeAll, describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaCollection, type SchemaObject } from '@maxid-open/vamis-core'
import { BasicToolbarPlugin } from './builtins'
import { EditorManager, type EditorNode } from './manager'
import { BasePlugin } from './plugin'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import {
  collectPointerChain,
  computeMenuPosition,
  computeToolbarPlacement,
  getMoveAvailability,
  hostPointFromMouseEvent,
  toolbarNodeLabel,
} from './interactions'

beforeAll(() => {
  registerRenderer({ type: 'test-box', component: { render: () => null } })
  registerRenderer({ type: 'tpl', component: { render: () => null } })
  registerRenderer({ type: 'form', component: { render: () => null } })
  registerRenderer({ type: 'input-email', component: { render: () => null } })
})

class BoxPlugin extends BasePlugin {
  name = '容器盒'
  description = '测试容器盒'
  rendererName = 'test-box'
  scaffold = { type: 'test-box', body: [] }
  tags = ['布局容器']
  regions = [
    { key: 'body', label: '内容区' },
    { key: 'footer', label: '底部区域' },
  ]
  scaffoldForm = { title: '快速构建', canRebuild: true, body: [] }
}

class LeafPlugin extends BasePlugin {
  name = '测试输入'
  description = '测试输入项'
  rendererName = 'tpl'
  icon = 'input-text-plugin'
  pluginIcon = 'input-text-plugin'
  scaffold = { type: 'tpl' }
  popOverBody = [{ type: 'input-text', name: 'tpl' }]
  tags = ['表单项']
}

function createMenuManager() {
  return new EditorManager(
    { disableBultinPlugin: true, plugins: [BasicToolbarPlugin, BoxPlugin, LeafPlugin] },
    {
      type: 'test-box',
      body: [
        { type: 'tpl', name: 'first' },
        { type: 'tpl', name: 'second' },
      ],
      footer: [],
    },
  )
}

function plainMenuItems(menus: ContextMenuEntry[]): ContextMenuItem[] {
  return menus.filter((item): item is ContextMenuItem => item !== '|')
}

function menuItem(menus: ContextMenuEntry[], id: string): ContextMenuItem {
  const found = plainMenuItems(menus).find((item) => item.id === id)
  if (!found) throw new Error(`Missing menu item ${id}`)
  return found
}

function schemaItems(body: SchemaCollection | undefined): SchemaObject[] {
  if (!Array.isArray(body)) throw new Error('expected schema array')
  return body.filter((item): item is SchemaObject => Boolean(item) && typeof item === 'object')
}

describe('editor interaction geometry', () => {
  it('computes sibling movement boundaries without relying on DOM geometry', () => {
    const manager = createMenuManager()
    const first = manager.getNodeByPath('body.0')!
    const last = manager.getNodeByPath('body.1')!
    const root = manager.getNodeByPath('')!

    expect(getMoveAvailability(first)).toEqual({ canMoveUp: false, canMoveDown: true })
    expect(getMoveAvailability(last)).toEqual({ canMoveUp: true, canMoveDown: false })
    expect(getMoveAvailability(root)).toEqual({ canMoveUp: false, canMoveDown: false })
    expect(manager.setActiveId(first.id) as unknown).toBeUndefined()
    expect(manager.moveUp()).toBe(false)
    expect(manager.canUndo).toBe(false)
    expect(manager.moveDown()).toBe(true)
  })

  it('places toolbar above selection, flips below when needed and clamps horizontally to canvas', () => {
    const bounds = { top: 100, right: 500, bottom: 600, left: 100 }
    const above = computeToolbarPlacement({
      rect: { top: 200, bottom: 280, left: 180, right: 380 },
      toolbar: { width: 220, height: 26 },
      bounds,
    })
    expect(above).toMatchObject({ visible: true, placement: 'top', left: 180 })
    expect(above.top).toBeLessThan(200)

    const flipped = computeToolbarPlacement({
      rect: { top: 106, bottom: 150, left: 470, right: 495 },
      toolbar: { width: 220, height: 26 },
      bounds,
    })
    expect(flipped).toMatchObject({ placement: 'bottom', left: 280, maxWidth: 400 })
    expect(flipped.top).toBeGreaterThanOrEqual(150)
    expect(flipped.left + 220).toBeLessThanOrEqual(bounds.right)
  })

  it('clamps context menus inside the host viewport', () => {
    expect(
      computeMenuPosition(
        { x: 990, y: 740 },
        { width: 210, height: 400 },
        { width: 1024, height: 768 },
      ),
    ).toEqual({ x: 806, y: 360 })
  })

  it('converts iframe-local contextmenu coordinates into host client coordinates', () => {
    const frameRect = { left: 500, top: 120, width: 187.5, height: 400 }
    const frameElement = { clientWidth: 375, clientHeight: 800, getBoundingClientRect: () => frameRect }
    const event = {
      clientX: 100,
      clientY: 200,
      target: { ownerDocument: { defaultView: { frameElement } } },
    } as unknown as MouseEvent
    expect(hostPointFromMouseEvent(event)).toEqual({ x: 550, y: 220 })
  })
})

describe('toolbar and context menu contracts', () => {
  it('passes icon metadata to RendererInfo and palette renderers and renders icon toolbar items', () => {
    const manager = createMenuManager()
    const leaf = manager.getNodeByPath('body.0')!
    expect(leaf.info).toMatchObject({ icon: 'input-text-plugin', pluginIcon: 'input-text-plugin' })
    const paletteItem = manager.state.availableRenderers.find((item) => item.rendererName === 'tpl')
    expect(paletteItem).toMatchObject({ icon: 'input-text-plugin', pluginIcon: 'input-text-plugin', tags: ['表单项'] })

    manager.setActiveId(leaf.id)
    const toolbarIds = manager.state.toolbars.map((item) => item.id)
    expect(toolbarIds).toEqual(['context-data', 'insert-before', 'insert-after', 'edit', 'delete'])
    expect(manager.state.toolbars).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'context-data', tooltip: '上下文数据' }),
        expect.objectContaining({ id: 'insert-before', icon: 'toolbar/left-arrow-to-left', tooltip: '向前插入组件', disabled: false }),
        expect.objectContaining({ id: 'insert-after', icon: 'toolbar/arrow-to-right', tooltip: '向后插入组件', disabled: false }),
        expect.objectContaining({ id: 'edit', icon: 'toolbar/edit' }),
        expect.objectContaining({ id: 'delete', icon: 'toolbar/delete-btn' }),
      ]),
    )
  })

  it('builds Amis-ordered context menus with selection, boundary, clipboard and disabled rules', () => {
    const manager = createMenuManager()
    const first = manager.getNodeByPath('body.0')!
    const last = manager.getNodeByPath('body.1')!

    manager.setActiveId(first.id)
    manager.openContextMenu(first.id, '', { x: 300, y: 200, clientX: 20, clientY: 20 })
    expect(manager.activeId).toBe(first.id)
    const firstMenus = manager.state.contextMenu!.menus
    const ids = plainMenuItems(firstMenus).map((item) => item.id)
    expect(ids).toEqual([
      'select',
      'select-level',
      'unselect',
      'move-up',
      'move-down',
      'copy',
      'copy-config',
      'cut-config',
      'paste-config',
      'delete',
      'undo',
      'redo',
      'replace',
    ])
    expect(menuItem(firstMenus, 'select').disabled).toBe(true)
    expect(menuItem(firstMenus, 'unselect').disabled).toBe(false)
    expect(menuItem(firstMenus, 'move-up').disabled).toBe(true)
    expect(menuItem(firstMenus, 'move-down').disabled).toBe(false)
    expect(menuItem(firstMenus, 'paste-config').disabled).toBe(false)
    expect(plainMenuItems(firstMenus).find((item) => item.id === 'insert')).toBeUndefined()
    expect(menuItem(firstMenus, 'replace').disabled).toBe(false)
    expect(menuItem(firstMenus, 'replace').children).toBeUndefined()

    const schemaBeforePaste = JSON.parse(JSON.stringify(manager.value))
    expect(() => menuItem(firstMenus, 'paste-config').onSelect?.()).not.toThrow()
    expect(manager.value).toEqual(schemaBeforePaste)

    manager.setActiveId(last.id)
    manager.openContextMenu(last.id, '', { x: 300, y: 200 })
    const lastMenus = manager.state.contextMenu!.menus
    expect(menuItem(lastMenus, 'select').disabled).toBe(true)
    expect(menuItem(lastMenus, 'move-up').disabled).toBe(false)
    expect(menuItem(lastMenus, 'move-down').disabled).toBe(true)

    menuItem(lastMenus, 'copy-config').onSelect?.()
    expect(manager.hasClipboard).toBe(true)
    manager.openContextMenu(first.id, '', { x: 300, y: 200 })
    const pasteConfig = menuItem(manager.state.contextMenu!.menus, 'paste-config')
    expect(pasteConfig.disabled).toBe(false)
    pasteConfig.onSelect?.()
    expect(schemaItems(manager.value.body).map((item) => item.name)).toEqual(['second', 'second'])

    manager.openContextMenu(String(manager.schema.$$id), '', { x: 300, y: 200 })
    const rootMenus = manager.state.contextMenu!.menus
    expect(menuItem(rootMenus, 'delete').disabled).toBe(true)
    expect(menuItem(rootMenus, 'cut-config').disabled).toBe(true)
    expect(menuItem(rootMenus, 'replace').disabled).toBe(true)
  })

  it('supports level selection chain, region insert drawer requests, replace and scaffold rebuild', () => {
    const manager = createMenuManager()
    const leaf = manager.getNodeByPath('body.0')!
    const rootId = String(manager.schema.$$id)

    manager.openContextMenu(leaf.id, '', { x: 10, y: 10 })
    const level = menuItem(manager.state.contextMenu!.menus, 'select-level')
    expect(level.children?.length).toBe(2)
    const firstLevel = level.children?.[0]
    if (!firstLevel || firstLevel === '|') throw new Error('missing level menu item')
    firstLevel.onSelect?.()
    expect(manager.activeId).toBe(leaf.id)

    manager.openContextMenu(rootId, '', { x: 10, y: 10 })
    const rootMenus = manager.state.contextMenu!.menus
    const insert = menuItem(rootMenus, 'insert')
    expect(insert.disabled).toBe(false)
    expect(insert.onSelect).toBeUndefined()
    expect(insert.children?.map((entry) => (entry === '|' ? '|' : entry.label))).toEqual([
      '内容区',
      '底部区域',
    ])
    const footerRegion = insert.children![1] as ContextMenuItem
    expect(footerRegion.children).toBeUndefined()
    footerRegion.onSelect?.()
    expect(manager.state.insertPanelRequest).toMatchObject({
      mode: 'insert',
      targetId: rootId,
      region: 'footer',
    })
    expect(manager.state.contextMenu).toBeNull()

    const tplRenderer = manager.state.availableRenderers.find((item) => item.rendererName === 'tpl')!
    manager.addChild(rootId, 'footer', { type: 'tpl' }, undefined, tplRenderer)
    expect(manager.value.footer).toHaveLength(1)
    expect((manager.value.footer[0] as SchemaObject).type).toBe('tpl')
    manager.closeInsertPanel()
    expect(manager.state.insertPanelRequest).toBeNull()

    class SingleBoxPlugin extends BasePlugin {
      name = '单区容器'
      rendererName = 'test-box'
      scaffold = { type: 'test-box', body: [] }
      regions = [{ key: 'body', label: '内容区' }]
    }
    const singleManager = new EditorManager(
      { disableBultinPlugin: true, plugins: [BasicToolbarPlugin, SingleBoxPlugin, LeafPlugin] },
      { type: 'test-box', body: [] },
    )
    const singleRootId = String(singleManager.schema.$$id)
    singleManager.openContextMenu(singleRootId, '', { x: 10, y: 10 })
    const singleInsert = menuItem(singleManager.state.contextMenu!.menus, 'insert')
    expect(singleInsert.disabled).toBe(false)
    expect(singleInsert.children).toBeUndefined()
    singleInsert.onSelect?.()
    expect(singleManager.state.insertPanelRequest).toMatchObject({
      mode: 'insert',
      targetId: singleRootId,
      region: 'body',
    })

    manager.openContextMenu(rootId, '', { x: 10, y: 10 })
    expect(menuItem(manager.state.contextMenu!.menus, 'replace').disabled).toBe(true)

    const freshLeaf = manager.getNodeByPath('body.0')!
    manager.openContextMenu(freshLeaf.id, '', { x: 10, y: 10 })
    const replace = menuItem(manager.state.contextMenu!.menus, 'replace')
    expect(replace.disabled).toBe(false)
    expect(replace.children).toBeUndefined()
    replace.onSelect?.()
    expect(manager.state.subRendererPanelRequest).toMatchObject({
      mode: 'replace',
      originId: freshLeaf.id,
      region: 'body',
    })
    expect(manager.state.insertPanelRequest).toBeNull()

    expect(manager.replaceChild(freshLeaf.id, { type: 'tpl', tpl: '替换后' }, tplRenderer)).toBe(true)
    expect(schemaItems(manager.value.body)[0]?.tpl).toBe('替换后')

    manager.setSchema({ type: 'test-box', body: [], footer: [] })
    const boxId = String(manager.schema.$$id)
    manager.openContextMenu(boxId, '', { x: 10, y: 10 })
    const build = menuItem(manager.state.contextMenu!.menus, 'build')
    expect(build.label).toContain('快速构建')
    build.onSelect?.()
    expect(manager.state.scaffoldRequest?.form.canRebuild).toBe(true)
  })

  it('moves the context-menu target node rather than a previously active node', () => {
    const manager = createMenuManager()
    const first = manager.getNodeByPath('body.0')!
    const second = manager.getNodeByPath('body.1')!
    manager.setActiveId(first.id)
    manager.openContextMenu(second.id, '', { x: 20, y: 20 })
    expect(manager.activeId).toBe(first.id)
    menuItem(manager.state.contextMenu!.menus, 'move-up').onSelect?.()
    expect(schemaItems(manager.value.body).map((item) => item.name)).toEqual(['second', 'first'])
  })

  it('collects pointer chain fallback from node ancestors when no DOM element is hit', () => {
    const manager = createMenuManager()
    const leaf = manager.getNodeByPath('body.0')!
    const chain = collectPointerChain(undefined, undefined, undefined, manager, leaf)
    expect(chain.map((node: EditorNode) => node.type)).toEqual(['tpl', 'test-box'])
  })

  it('keeps right-click target separate from active selection until level item runs', () => {
    const manager = createMenuManager()
    const first = manager.getNodeByPath('body.0')!
    const root = manager.getNodeByPath('')!
    manager.setActiveId(first.id)
    const contextTarget = { nodeType: 1, closest: () => null } as unknown as HTMLElement
    expect(manager.getNodeByPath('body.1')?.id).toBeTruthy()
    manager.openContextMenu(root.id, '', {
      x: 30,
      y: 40,
      clientX: 10,
      clientY: 12,
      target: contextTarget,
    })
    expect(manager.activeId).toBe(first.id)
    const select = menuItem(manager.state.contextMenu!.menus, 'select')
    expect(select.disabled).toBe(false)
    select.onSelect?.()
    expect(manager.activeId).toBe(root.id)
  })

  it('registers non-palette panel plugins without adding them to the palette and supports form quick scaffold', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          {
            type: 'form',
            title: '资料表单',
            mode: 'horizontal',
            body: [{ type: 'input-email', name: 'email', label: 'Email' }],
          },
        ],
      },
    )
    const email = manager.getNodeByPath('body.0.body.0')!
    expect(email.info?.name).toBe('邮箱输入')
    expect(email.info?.plugin.panelBody?.length).toBeGreaterThan(0)
    expect(manager.state.availableRenderers.some((item) => item.rendererName === 'input-email')).toBe(false)
    expect(manager.state.availableRenderers.filter((item) => item.rendererName === 'form')).toHaveLength(1)

    const formRenderer = manager.state.availableRenderers.find((item) => item.rendererName === 'form')!
    expect(formRenderer.scaffoldForm).toMatchObject({ canRebuild: true, canSkip: false })
    manager.setActiveId(manager.getNodeByPath('body.0')!.id)
    expect(manager.addElem(formRenderer)).toBeNull()
    expect(manager.state.scaffoldRequest?.form.title).toBe('表单创建向导')
    manager.cancelScaffold()
    expect(manager.addElem(formRenderer, { skipScaffold: true })).not.toBeNull()

    manager.setActiveId(manager.getNodeByPath('body.0')!.id)
    manager.reScaffold()
    const request = manager.state.scaffoldRequest!
    expect(request.form.canRebuild).toBe(true)
    expect(manager.state.scaffoldRequest).not.toBeNull()
    manager.completeScaffold({ ...request.value, title: '快速构建后的表单' })
    const nextForm = schemaItems(manager.value.body)[0]
    expect(nextForm?.title).toBe('快速构建后的表单')
    expect(nextForm?.mode).toBe('horizontal')
    expect(schemaItems(nextForm?.body)[0]?.type).toBe('input-email')
  })
})

describe('toolbarNodeLabel', () => {
  const base = (overrides: Record<string, unknown>) =>
    ({ id: 'n1', path: 'body.0', children: [], label: '', type: 'tpl', schema: {}, ...overrides }) as never

  it('returns plugin Chinese name without title or form item label path', () => {
    expect(toolbarNodeLabel(base({ type: 'page', label: '页面标题甲', schema: { type: 'page', title: '页面标题甲' }, info: { name: '页面' } }))).toBe('页面')
    expect(toolbarNodeLabel(base({ type: 'form', label: '表单标题乙', schema: { type: 'form', title: '表单标题乙' }, info: { name: '表单' } }))).toBe('表单')
    expect(toolbarNodeLabel(base({ type: 'input-text', label: '用户名', schema: { type: 'input-text', label: '用户名' }, info: { name: '文本框' } }))).toBe('文本框')
    expect(toolbarNodeLabel(base({ type: 'input-text', label: 'username', schema: { type: 'input-text', name: 'username' }, info: { name: '文本框' } }))).toBe('文本框')
    expect(toolbarNodeLabel(base({ type: 'tpl', label: 'tpl', schema: { type: 'tpl', tpl: '正文' }, info: { name: '文字' } }))).toBe('文字')
    expect(toolbarNodeLabel(base({ type: 'container', label: 'container', schema: { type: 'container' }, info: { name: '容器' } }))).toBe('容器')
  })

  it('prefers instance label only for button family with Chinese fallback', () => {
    expect(toolbarNodeLabel(base({ type: 'button', schema: { type: 'button', label: '按钮甲' }, info: { name: '按钮' } }))).toBe('按钮甲')
    expect(toolbarNodeLabel(base({ type: 'button', schema: { type: 'button' }, info: { name: '按钮' } }))).toBe('按钮')
    expect(toolbarNodeLabel(base({ type: 'submit', label: '提交', schema: { type: 'submit', label: '提交' } }))).toBe('提交')
    expect(toolbarNodeLabel(base({ type: 'submit', label: 'submit', schema: { type: 'submit' }, info: { name: 'submit' } }))).toBe('提交')
    expect(toolbarNodeLabel(base({ type: 'reset', label: 'reset', schema: { type: 'reset' } }))).toBe('重置')
  })

  it('keeps table column label', () => {
    expect(toolbarNodeLabel(base({ region: 'columns', label: '姓名列', schema: { type: 'text', label: '姓名' } }))).toBe('姓名列')
  })
})
