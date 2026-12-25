// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EditorManager, EditorNode } from './manager'
import { breadcrumbSiblings, collectPointerChain, editorNodeLabel } from './interactions'
import { EDITOR_SHORTCUTS, shortcutKeysFor } from './shortcut-items'

const originalElementsFromPoint = (document as unknown as Record<string, unknown>).elementsFromPoint

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  if (originalElementsFromPoint) {
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: originalElementsFromPoint,
    })
  } else {
    delete (document as unknown as Record<string, unknown>).elementsFromPoint
  }
})

function makeNode(id: string, label: string, type = 'button', region = 'body'): EditorNode {
  const node = {
    id,
    path: id === 'page' ? '' : `body.${id}`,
    schema: { type, label, $$id: id },
    label,
    type,
    region,
    index: 0,
    children: [],
    removable: true,
    draggable: true,
    moveable: true,
    duplicatable: true,
    replaceable: true,
  } as unknown as EditorNode
  return node
}

function makeManager(nodes: EditorNode[]): Pick<EditorManager, 'getNodeById' | 'getNodeByPath'> {
  return {
    getNodeById: (id: string) => nodes.find((node) => node.id === id),
    getNodeByPath: (path: string) => nodes.find((node) => node.path === path),
  }
}

function domFor(node: EditorNode, parent?: HTMLElement): HTMLElement {
  const el = document.createElement('div')
  el.setAttribute('data-editor-id', node.id)
  el.setAttribute('data-editor-path', node.path)
  if (parent) parent.appendChild(el)
  else document.body.appendChild(el)
  return el
}

describe('select level hit stack and breadcrumb siblings', () => {
  it('uses all elementsFromPoint hits in z order including non-ancestor overlapping siblings and dedupes', () => {
    const page = makeNode('page', '页面', 'page')
    const a = makeNode('a', '重叠甲', 'container')
    const b = makeNode('b', '重叠乙', 'container')
    a.parent = page
    b.parent = page
    page.children = [a, b]
    const nodes = [page, a, b]
    const manager = makeManager(nodes)
    const pageEl = domFor(page)
    const aEl = domFor(a, pageEl)
    const aInner = document.createElement('span')
    aEl.appendChild(aInner)
    const bEl = domFor(b, pageEl)
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [bEl, aInner, aEl, pageEl, pageEl]),
    })

    const chain = collectPointerChain(bEl, 50, 50, manager, a)
    expect(chain.map((node) => node.id)).toEqual(['b', 'a', 'page'])
    expect(chain.map((node) => editorNodeLabel(node))).toEqual(['重叠乙', '重叠甲', '页面'])
  })

  it('converts host coordinates into iframe viewport coordinates for elementsFromPoint', () => {
    const page = makeNode('page', '页面', 'page')
    const button = makeNode('btn', '按钮甲', 'button')
    button.parent = page
    page.children = [button]
    const manager = makeManager([page, button])
    const pageEl = domFor(page)
    const btnEl = domFor(button, pageEl)

    const frameRect = { left: 320, top: 180, width: 375, height: 667 }
    const frameEl = { getBoundingClientRect: () => frameRect, clientWidth: 375, clientHeight: 667 }
    const elementsFromPoint = vi.fn((x: number, y: number) => (x === 45 && y === 25 ? [btnEl, pageEl] : []))
    const fakeDoc = {
      nodeType: 9,
      documentElement: { clientWidth: 375 },
      defaultView: { frameElement: frameEl },
      elementsFromPoint,
    } as unknown as Document
    const target = { nodeType: 1, ownerDocument: fakeDoc, closest: () => btnEl } as unknown as EventTarget

    const chain = collectPointerChain(target, 320 + 45, 180 + 25, manager, button)
    expect(chain.map((node) => node.label)).toEqual(['按钮甲', '页面'])
    expect(elementsFromPoint).toHaveBeenLastCalledWith(45, 25)
  })

  it('computes same-region breadcrumb siblings and instance labels', () => {
    const root = makeNode('root', '根', 'page', '')
    const form = makeNode('form', '表单', 'form')
    const one = makeNode('one', '按钮甲')
    const two = makeNode('two', '按钮乙')
    const other = makeNode('footer', '底部按钮')
    other.region = 'footer'
    root.children = [form]
    form.parent = root
    form.children = [one, two, other]
    one.parent = form
    two.parent = form
    other.parent = form
    expect(breadcrumbSiblings(one).map((node) => node.label)).toEqual(['按钮甲', '按钮乙'])
    expect(breadcrumbSiblings(root)).toEqual([])
    expect(editorNodeLabel(one)).toBe('按钮甲')
  })

  it('only advertises shortcuts with concrete key combinations', () => {
    expect(EDITOR_SHORTCUTS.length).toBeGreaterThanOrEqual(8)
    for (const item of EDITOR_SHORTCUTS) {
      expect(item.title.length).toBeGreaterThan(0)
      expect(shortcutKeysFor(item, true).length).toBeGreaterThan(0)
      expect(shortcutKeysFor(item, false).length).toBeGreaterThan(0)
    }
    expect(EDITOR_SHORTCUTS.map((item) => item.id)).toEqual(
      expect.arrayContaining(['undo', 'redo', 'preview', 'delete', 'move-up', 'move-down']),
    )
  })
})
