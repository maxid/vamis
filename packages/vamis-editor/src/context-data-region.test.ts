import { beforeAll, describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'

class BoxPlugin extends BasePlugin {
  name = '测试容器'
  description = '多区域测试容器'
  rendererName = 'test-box'
  type = 'test-box'
  tags = ['布局容器']
  scaffold = { type: 'test-box', body: [], actions: [] }
  regions = [
    { key: 'body', label: '内容区' },
    {
      key: 'actions',
      label: '操作区',
      preferTag: '按钮',
      accept: (json: SchemaObject) => json.type === 'button' || json.actionType === 'dialog',
    },
    {
      key: 'featured',
      label: '优先区',
      preferTag: '功能',
    },
  ]

  buildSubRenderers() {}
}

class ButtonPlugin extends BasePlugin {
  name = '按钮'
  description = '触发操作按钮'
  rendererName = 'button'
  type = 'button'
  tags = ['功能', '按钮']
  scaffold = { type: 'button', label: '按钮' }
  order = 20
}

class InputPlugin extends BasePlugin {
  name = '文本框'
  description = '输入文本'
  rendererName = 'input-text'
  type = 'input-text'
  tags = ['表单项']
  scaffold = { type: 'input-text', name: 'field' }
  order = 10
}

class DialogButtonPlugin extends BasePlugin {
  name = '弹窗按钮'
  description = '带标记按钮'
  rendererName = 'dialog-btn'
  tags = ['按钮']
  scaffold = { type: 'dialog-btn', actionType: 'dialog' }
  order = 30
}

beforeAll(() => {
  registerRenderer({ type: 'test-box', component: { render: () => null } })
})

function createManager() {
  return new EditorManager(
    {
      disableBultinPlugin: true,
      autoFocus: false,
      plugins: [BoxPlugin, ButtonPlugin, InputPlugin, DialogButtonPlugin],
    },
    {
      type: 'page',
      body: [{ type: 'test-box', body: [], actions: [] }],
    },
  )
}

describe('contextData state', () => {
  it('opens, closes, clears contextMenu and resets on setSchema', () => {
    const manager = createManager()
    const box = manager.getNodeByPath('body.0')!

    expect(manager.state.contextDataNodeId).toBe('')

    manager.state.contextMenu = { id: box.id, region: 'body', x: 1, y: 2, menus: [{ label: '测试' }] }
    manager.openContextData(box.id)
    expect(manager.state.contextDataNodeId).toBe(box.id)
    expect(manager.state.contextMenu).toBeNull()

    manager.closeContextData()
    expect(manager.state.contextDataNodeId).toBe('')

    manager.openContextData(box.id)
    manager.setSchema({ type: 'page', body: [] })
    expect(manager.state.contextDataNodeId).toBe('')
  })
})

describe('getRenderersForRegion', () => {
  it('returns [] for missing target or non-container without regions', () => {
    const manager = createManager()
    expect(manager.getRenderersForRegion('missing-id', 'body')).toEqual([])
    const root = manager.getNodeByPath('')!
    const canInsertRoot = manager.getRenderersForRegion(root.id, 'body')
    expect(Array.isArray(canInsertRoot)).toBe(true)
  })

  it('filters candidates by region accept and keeps availableRenderers untouched', () => {
    const manager = createManager()
    const box = manager.getNodeByPath('body.0')!
    const beforeRef = manager.state.availableRenderers
    const beforeSnapshot = [...beforeRef]

    const actionsItems = manager.getRenderersForRegion(box.id, 'actions')
    const types = actionsItems.map((item) => item.scaffold?.type || item.type || item.rendererName)
    expect(types).toContain('button')
    expect(types).toContain('dialog-btn')
    expect(types).not.toContain('input-text')

    expect(manager.state.availableRenderers).toBe(beforeRef)
    expect(manager.state.availableRenderers).toEqual(beforeSnapshot)
  })

  it('sorts preferTag matches first with stable intra-group order', () => {
    const manager = createManager()
    const box = manager.getNodeByPath('body.0')!

    const bodyItems = manager.getRenderersForRegion(box.id, 'body')
    expect(bodyItems.map((item) => item.name)).toEqual(['文本框', '按钮', '弹窗按钮'])

    const featuredItems = manager.getRenderersForRegion(box.id, 'featured')
    expect(featuredItems.map((item) => item.name)).toEqual(['按钮', '文本框', '弹窗按钮'])
  })
})
