// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp, nextTick, type App } from 'vue'
import { cloneSchema, registerRenderer, resetToasts, useToastState, type SchemaObject } from '@maxid-open/vamis-core'
import './builtins'
import { EditorManager, primaryRegionKey, resolveTabsActiveBodyInsert } from './manager'
import { injectRegionPlaceholders, shouldInjectTabsToolbarPlaceholder } from './preview'
import { filterRegionHighlightCandidates } from './region-highlight'
import SchemaTreeNav from './SchemaTreeNav.vue'
import type { OutlineNode } from './tree'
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

function lastToastBodies(count = 3): string[] {
  return useToastState().items.slice(-count).map((item) => item.body)
}

beforeAll(() => {
  for (const type of ['page', 'tabs', 'crud', 'crud2', 'table', 'form', 'textarea', 'button', 'panel', 'tpl', 'input-text']) {
    registerRenderer({ type, component: { render: () => null } })
  }
})

beforeEach(() => resetToasts())

describe('ED-NP1-15 复制/剪切/粘贴通知与菜单禁用', () => {
  it('copy/cut 各自只弹一条对应 toast，paste 支持区域插入与原地替换并正确撤销重做', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          { type: 'textarea', label: '多行甲', name: 't1' },
          { type: 'button', label: '外部按钮' },
        ],
      },
    )
    const textAreaNode = manager.getNodeByPath('body.0')!
    const buttonNode = manager.getNodeByPath('body.1')!
    const pageNode = manager.getNodeByPath('')!

    manager.copy(textAreaNode.id)
    expect(lastToastBodies(1)).toEqual(['配置项已复制'])
    expect(manager.hasClipboard).toBe(true)

    manager.paste(pageNode.id, 'body')
    let body = manager.value.body as SchemaObject[]
    expect(body).toHaveLength(3)
    expect(body[2]).toMatchObject({ type: 'textarea', label: '多行甲' })
    expect(body[2].$$id).toBeUndefined()
    expect(manager.value.type).toBe('page')

    manager.undo()
    expect((manager.value.body as SchemaObject[])).toHaveLength(2)
    manager.redo()
    expect((manager.value.body as SchemaObject[])).toHaveLength(3)

    manager.cut(manager.getNodeByPath('body.0')!.id)
    expect(lastToastBodies(2)).toEqual(['配置项已复制', '配置项已剪切'])
    body = manager.value.body as SchemaObject[]
    expect(body).toHaveLength(2)
    expect((body[0] as SchemaObject).type).toBe('button')

    const targetButton = manager.getNodeByPath('body.0')!
    const beforeLen = (manager.value.body as SchemaObject[]).length
    manager.paste(targetButton.id)
    body = manager.value.body as SchemaObject[]
    expect(body).toHaveLength(beforeLen)
    expect((body[0] as SchemaObject).type).toBe('textarea')
    manager.undo()
    expect((manager.value.body as SchemaObject[])[0].type).toBe('button')

    manager.openContextMenu(manager.getNodeByPath('body.0')!.id, '', { x: 1, y: 2 })
    expect(findMenu(manager.state.contextMenu!.menus, 'paste-config').label).toBe('粘贴配置')
    void buttonNode
  })

  it('空剪贴板点击粘贴配置与区域粘贴均提示「剪切板内容为空」且 Schema 不变、菜单不禁用', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'button', label: 'B1' }] },
    )
    const btn = manager.getNodeByPath('body.0')!
    const page = manager.getNodeByPath('')!
    const before = JSON.stringify(manager.value)

    manager.openContextMenu(btn.id, '', { x: 1, y: 2 })
    const pasteConfig = findMenu(manager.state.contextMenu!.menus, 'paste-config')
    expect(pasteConfig.disabled).toBeFalsy()
    pasteConfig.onSelect?.()
    expect(lastToastBodies(1)).toEqual(['剪切板内容为空'])
    expect(JSON.stringify(manager.value)).toBe(before)

    manager.openContextMenu(page.id, 'body', { x: 1, y: 2 })
    const regionPaste = findMenu(manager.state.contextMenu!.menus, 'paste')
    expect(regionPaste.disabled).toBeFalsy()
    regionPaste.onSelect?.()
    expect(lastToastBodies(1)).toEqual(['剪切板内容为空'])
    expect(JSON.stringify(manager.value)).toBe(before)
  })

  it('paste-config 对非数组父属性子节点禁用，对普通数组子节点启用', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          {
            type: 'panel',
            title: '面板',
            body: { type: 'tpl', tpl: '非数组body' } as unknown as SchemaObject[],
          },
        ],
      },
    )
    const nonArrayChild = manager.getNodeByPath('body.0.body.0')!
    expect(nonArrayChild.parent).toBeTruthy()
    expect(Array.isArray(nonArrayChild.parent!.schema.body)).toBe(false)

    manager.openContextMenu(nonArrayChild.id, '', { x: 1, y: 2 })
    expect(findMenu(manager.state.contextMenu!.menus, 'paste-config').disabled).toBe(true)

    const arrChild = manager.getNodeByPath('')!.children[0]
    void arrChild
    const normalManager = new EditorManager({}, { type: 'page', body: [{ type: 'button', label: 'x' }] })
    const normalChild = normalManager.getNodeByPath('body.0')!
    normalManager.openContextMenu(normalChild.id, '', { x: 1, y: 2 })
    expect(findMenu(normalManager.state.contextMenu!.menus, 'paste-config').disabled).toBeFalsy()
  })

  it('画布右键普通节点仍弹节点菜单；region 分支菜单顺序为插入组件/清空/粘贴', () => {
    const manager = new EditorManager({}, { type: 'page', body: [{ type: 'button', label: 'x' }] })
    const page = manager.getNodeByPath('')!
    manager.openContextMenu(page.id, 'body', { x: 1, y: 2 })
    const labels = manager.state.contextMenu!.menus
      .filter((e): e is ContextMenuItem => e !== '|')
      .slice(0, 3)
      .map((e) => e.label)
    expect(labels).toEqual(['插入组件', '清空', '粘贴'])
  })
})

describe('SchemaTreeNav 大纲区域行右键传 region', () => {
  let app: App<Element> | null = null
  afterEach(() => {
    app?.unmount()
    app = null
    document.body.innerHTML = ''
  })

  it('虚拟区域行右键 emit (parentPath, event, regionKey)，普通行不带 region', async () => {
    const nodes: OutlineNode[] = [
      {
        id: 'root',
        path: '',
        label: '页面',
        type: 'page',
        children: [
          {
            id: 'root::region:body',
            path: '::region:body',
            label: '内容区',
            type: '',
            isRegion: true,
            regionKey: 'body',
            parentPath: '',
            children: [
              { id: 'c0', path: 'body.0', label: '按钮', type: 'button', children: [] },
            ],
          },
        ],
      },
    ]
    const calls: Array<[string, string | undefined]> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    app = createApp(SchemaTreeNav, {
      nodes,
      selectedPath: '',
      onContextmenu: (path: string, _event: MouseEvent, region?: string) => {
        calls.push([path, region])
      },
    })
    app.mount(el)
    await nextTick()

    const regionRow = el.querySelector<HTMLElement>('[data-region-key="body"]')!
    expect(regionRow.getAttribute('data-node-region')).toBe('body')
    regionRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    const childRow = el.querySelector<HTMLElement>('[data-outline-path="body.0"]')!
    childRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))

    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual(['', 'body'])
    expect(calls[1]).toEqual(['body.0', undefined])
  })
})

describe('ED-NP1-17 Tabs 区域元数据、激活占位与插入目标', () => {
  const tabsSchema = (): SchemaObject => ({
    type: 'tabs',
    tabs: [
      { title: '标签一', body: [{ type: 'button', label: '子按钮' }] },
      { title: '标签二', body: [] },
    ],
  })

  function createTabsManager(extraBody: SchemaObject[] = []) {
    return new EditorManager(
      {},
      {
        type: 'page',
        body: [tabsSchema(), { type: 'button', label: '外部兄弟' }, ...extraBody],
      },
    )
  }

  it('tabs 插件 regions 只有中文工具栏 region，不再用 tabs 作为 region key', () => {
    const manager = createTabsManager()
    const tabsNode = manager.getNodeByPath('body.0')!
    expect(tabsNode.info?.regions).toEqual([
      expect.objectContaining({ key: 'toolbar', label: '工具栏' }),
    ])
    expect(primaryRegionKey(tabsNode)).toBe('body')
    const candidates = filterRegionHighlightCandidates(tabsNode.info?.regions, tabsNode.schema)
    expect(candidates.map((r) => r.label)).toEqual(['工具栏'])
    expect(candidates.map((r) => r.label)).not.toContain('tabs')
  })

  it('选中 tabs 时预览克隆体注入工具栏占位，选子项/兄弟时不注入，导出 Schema 无污染', () => {
    const manager = createTabsManager()
    const tabsNode = manager.getNodeByPath('body.0')!
    expect(shouldInjectTabsToolbarPlaceholder(tabsNode.schema, 'body.0', { activePath: 'body.0' })).toBe(true)
    expect(shouldInjectTabsToolbarPlaceholder(tabsNode.schema, 'body.0', { activePath: 'body.0.tabs.0.body.0' })).toBe(false)

    const cloneActive = cloneSchema(manager.state.schema)
    const inserted = injectRegionPlaceholders(cloneActive, manager, { activePath: 'body.0' })
    expect(inserted).toEqual(expect.arrayContaining([{ path: 'body.0', region: 'toolbar', label: '工具栏' }]))
    expect(cloneActive.toolbar).toBeUndefined()

    const cloneChild = cloneSchema(manager.state.schema)
    injectRegionPlaceholders(cloneChild, manager, { activePath: 'body.0.tabs.0.body.0' })
    expect(arr(cloneChild.body)[0].toolbar).toBeUndefined()

    const cloneSibling = cloneSchema(manager.state.schema)
    injectRegionPlaceholders(cloneSibling, manager, { activePath: 'body.1' })
    expect(arr(cloneSibling.body)[0].toolbar).toBeUndefined()

    expect(arr(manager.value.body)[0].toolbar).toBeUndefined()
    expect(arr(manager.value.body)[0].tabs).toHaveLength(2)
  })

  it('纯函数 resolveTabsActiveBodyInsert 与 manager.addChild 插入当前激活 tabs[N].body', () => {
    expect(resolveTabsActiveBodyInsert(tabsSchema(), 1)).toEqual({
      tabIndex: 1,
      relativePath: 'tabs.1.body',
      region: 'body',
    })
    expect(resolveTabsActiveBodyInsert(tabsSchema(), 99).tabIndex).toBe(1)
    expect(resolveTabsActiveBodyInsert(tabsSchema(), -2).tabIndex).toBe(0)

    const manager = createTabsManager()
    const tabsNode = manager.getNodeByPath('body.0')!
    manager.setActiveId(tabsNode.id)

    const first = manager.addChild(tabsNode.id, 'body', { type: 'input-text', label: '默认页字段' })
    expect(first).toBeTruthy()
    expect(arr(manager.value.body)[0].tabs[0].body).toHaveLength(2)
    expect(arr(manager.value.body)[0].tabs[1].body).toHaveLength(0)

    manager.setTabsActiveIndex('body.0', 1)
    const second = manager.addChild(tabsNode.id, '', { type: 'input-text', label: '第二页字段' })
    expect(second).toBeTruthy()
    const exportedTabs = arr(manager.value.body)[0].tabs as SchemaObject[]
    expect(exportedTabs).toHaveLength(2)
    expect(exportedTabs[1].body).toHaveLength(1)
    expect((exportedTabs[1].body as SchemaObject[])[0]).toMatchObject({ type: 'input-text', label: '第二页字段' })
    expect(arr(manager.value.body)[0].toolbar).toBeUndefined()

    manager.undo()
    expect((arr(manager.value.body)[0].tabs[1].body as SchemaObject[])).toHaveLength(0)
    manager.redo()
    expect((arr(manager.value.body)[0].tabs[1].body as SchemaObject[])).toHaveLength(1)

    manager.openContextMenu(tabsNode.id, '', { x: 1, y: 2 })
    const insertMenu = findMenu(manager.state.contextMenu!.menus, 'insert')
    expect(insertMenu.label).toBe('插入组件')
    expect(insertMenu.children?.map((c) => (c === '|' ? '|' : c.label))).toEqual(['内容区', '工具栏'])
    insertMenu.children?.forEach((child) => {
      if (child !== '|' && child.label === '内容区') child.onSelect?.()
    })
    expect(manager.state.insertPanelRequest).toMatchObject({ targetId: tabsNode.id, region: 'body' })
  })
})
