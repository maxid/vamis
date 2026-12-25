// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import './builtins'
import EditorRegionHighlight from './EditorRegionHighlight.vue'
import {
  filterRegionHighlightCandidates,
  isRegionHit,
  shouldShowRegionBox,
  unionRects,
} from './region-highlight'
import { EditorManager } from './manager'

const cleanups: Array<() => void> = []

const StubNode = defineComponent({
  name: 'StubNode',
  template: '<div class="stub-node"></div>',
})
for (const type of ['page', 'form', 'container', 'input-text', 'button', 'panel']) {
  registerRenderer({ type, name: type, component: StubNode })
}

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

function domRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON() {
      return this
    },
  } as DOMRect
}

describe('unionRects', () => {
  it('computes the smallest bounding rect for multiple rects and rounds to integers', () => {
    expect(
      unionRects([
        { left: 10, top: 20, width: 30, height: 40 },
        { left: 25.2, top: 60.1, width: 40.2, height: 20 },
      ]),
    ).toEqual({ left: 10, top: 20, width: 55, height: 60 })
  })

  it('ignores zero or negative width/height entries', () => {
    expect(
      unionRects([
        { left: 100, top: 100, width: 0, height: 50 },
        { left: 200, top: 200, width: 50, height: 0 },
        { left: -50, top: -50, width: -20, height: 30 },
        { left: 10, top: 12, width: 20, height: 30 },
      ]),
    ).toEqual({ left: 10, top: 12, width: 20, height: 30 })
  })

  it('returns null for empty array or all invalid rects', () => {
    expect(unionRects([])).toBeNull()
    expect(
      unionRects([
        { left: 5, top: 5, width: 0, height: 0 },
        { left: 1, top: 2, width: 0, height: 10 },
      ]),
    ).toBeNull()
  })

  it('preserves negative left/top without clamping', () => {
    expect(
      unionRects([
        { left: -40, top: -20, width: 30, height: 25 },
        { left: 10, top: 10, width: 10, height: 10 },
      ]),
    ).toEqual({ left: -40, top: -20, width: 60, height: 40 })
  })
})

describe('region highlight visibility rules', () => {
  it('filters non-region metadata keys and hiddenOn regions', () => {
    const filtered = filterRegionHighlightCandidates(
      [
        { key: 'tabs', label: 'tabs' },
        { key: 'columns', label: 'columns' },
        { key: 'toolbar', label: '工具栏' },
        { key: 'body', label: '内容区', hiddenOn: (s) => s.hideBody === true },
      ],
      { type: 'tabs', hideBody: true },
    )
    expect(filtered.map((item) => item.key)).toEqual(['toolbar'])
  })

  it('matches specific region hits and hides multi-region hosts when activeRegion is empty', () => {
    expect(isRegionHit({ path: 'body.0', region: 'body' }, 'body.0', 'body')).toBe(true)
    expect(isRegionHit({ path: 'body.0', region: 'body' }, '', 'body')).toBe(false)
    expect(isRegionHit(null, 'body.0', 'body')).toBe(false)

    const form = { ownerPath: 'body.0', candidateCount: 2, activeRegion: null, hoverRegion: null, dropRegion: null }
    expect(shouldShowRegionBox({ ...form, regionKey: 'body', hostActive: true })).toBe(false)
    expect(shouldShowRegionBox({ ...form, regionKey: 'actions', hostActive: true })).toBe(false)
    expect(
      shouldShowRegionBox({
        ...form,
        regionKey: 'body',
        hostActive: true,
        activeRegion: { path: 'body.0', region: 'body' },
      }),
    ).toBe(true)
    expect(
      shouldShowRegionBox({
        ...form,
        regionKey: 'actions',
        hostActive: true,
        activeRegion: { path: 'body.0', region: 'body' },
      }),
    ).toBe(false)
  })

  it('keeps isOnlyChildRegion only for active host and never falls back on inactive owner', () => {
    expect(
      shouldShowRegionBox({ regionKey: 'body', ownerPath: '', candidateCount: 1, hostActive: true }),
    ).toBe(true)
    expect(
      shouldShowRegionBox({ regionKey: 'body', ownerPath: '', candidateCount: 1, hostActive: false }),
    ).toBe(false)
  })
})

describe('EditorRegionHighlight component', () => {
  function mountHighlight(manager: EditorManager, initialSelectedId: string, canvas: HTMLElement) {
    const state = reactive({
      selectedId: initialSelectedId,
      activeRegion: null as { path: string; region: string } | null,
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () => {
        void state.selectedId
        void state.activeRegion
        return h(EditorRegionHighlight, {
          manager,
          canvas,
          selected: manager.getNodeById(state.selectedId) || null,
          activeRegion: state.activeRegion,
        })
      },
    })
    app.mount(el)
    cleanups.push(() => app.unmount())
    return state
  }

  function buildDomNode(path: string, id: string, rect: [number, number, number, number]): HTMLElement {
    const el = document.createElement('div')
    el.setAttribute('data-editor-path', path)
    el.setAttribute('data-editor-id', id)
    el.getBoundingClientRect = () => domRect(...rect)
    return el
  }

  it('renders no boxes for multi-region Form or child nodes, highlights only active region without ownerRoot fallback', async () => {
    const manager = new EditorManager(
      { autoFocus: false },
      {
        type: 'page',
        body: [
          {
            type: 'form',
            title: 'F',
            body: [{ type: 'input-text', name: 'a' }],
            actions: [{ type: 'button', label: '确定' }],
          },
        ],
      },
    )
    const formNode = manager.getNodeByPath('body.0')!
    const inputNode = manager.getNodeByPath('body.0.body.0')!
    manager.setActiveId(formNode.id)

    const canvas = document.createElement('div')
    canvas.setAttribute('data-editor-canvas', '')
    document.body.appendChild(canvas)
    const rootEl = buildDomNode('', manager.state.schema.$$id as string, [0, 0, 1000, 800])
    const formEl = buildDomNode(formNode.path, formNode.id, [20, 40, 900, 500])
    const inputEl = buildDomNode(inputNode.path, inputNode.id, [40, 120, 800, 60])
    formEl.appendChild(inputEl)
    rootEl.appendChild(formEl)
    canvas.appendChild(rootEl)

    const state = mountHighlight(manager, formNode.id, canvas)
    await nextTick()
    await nextTick()
    expect(document.body.querySelectorAll('.vamis-editor-region-box')).toHaveLength(0)

    state.activeRegion = { path: formNode.path, region: 'body' }
    await nextTick()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 30))
    let boxes = document.body.querySelectorAll<HTMLElement>('.vamis-editor-region-box')
    expect(boxes).toHaveLength(1)
    expect(boxes[0].style.width).toBe('800px')
    expect(boxes[0].style.height).toBe('60px')
    expect(boxes[0].style.left).toBe('40px')
    expect(boxes[0].style.top).toBe('120px')
    expect(document.body.querySelectorAll('.vamis-editor-region-tip')).toHaveLength(1)

    state.selectedId = inputNode.id
    manager.setActiveId(inputNode.id)
    state.activeRegion = null
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(document.body.querySelectorAll('.vamis-editor-region-box')).toHaveLength(0)
    manager.dispose()
  })

  it('never falls back to ownerRoot box when region has neither children nor placeholder DOM', async () => {
    const manager = new EditorManager({ autoFocus: false }, { type: 'container', body: [] })
    const containerNode = manager.getNodeByPath('')!
    manager.setActiveId(containerNode.id)
    const canvas = document.createElement('div')
    canvas.setAttribute('data-editor-canvas', '')
    document.body.appendChild(canvas)
    canvas.appendChild(buildDomNode(containerNode.path, containerNode.id, [0, 0, 600, 300]))

    mountHighlight(manager, containerNode.id, canvas)
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(document.body.querySelectorAll('.vamis-editor-region-box')).toHaveLength(0)
    manager.dispose()
  })

  it('shows isOnlyChildRegion box on placeholder rect, clears region without stealing selection, and undo restores', async () => {
    const schema: SchemaObject = {
      type: 'container',
      body: [{ type: 'input-text', name: 'a' }],
    }
    const manager = new EditorManager({ autoFocus: false }, schema)
    const containerNode = manager.getNodeByPath('')!
    manager.setActiveId(containerNode.id)

    const canvas = document.createElement('div')
    canvas.setAttribute('data-editor-canvas', '')
    document.body.appendChild(canvas)
    const ownerEl = buildDomNode(containerNode.path, containerNode.id, [0, 0, 800, 500])
    const childEl = buildDomNode('body.0', containerNode.children[0].id, [30, 40, 700, 50])
    ownerEl.appendChild(childEl)
    canvas.appendChild(ownerEl)

    mountHighlight(manager, containerNode.id, canvas)
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 30))

    const boxes = document.body.querySelectorAll<HTMLElement>('.vamis-editor-region-box')
    expect(boxes).toHaveLength(1)
    expect(boxes[0].style.width).toBe('700px')
    expect(boxes[0].style.height).toBe('50px')

    const clearButton = document.body.querySelector<HTMLButtonElement>('[data-region-clear="body"]')
    expect(clearButton).toBeTruthy()
    clearButton!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await nextTick()
    expect((manager.schema.body as unknown[]).length).toBe(0)
    expect(manager.state.activeId).toBe(containerNode.id)

    manager.undo()
    await nextTick()
    expect((manager.schema.body as unknown[]).length).toBe(1)
    manager.dispose()
  })
})

describe('manager.emptyRegion', () => {
  it('clears the region array and restores it on undo', () => {
    const manager = new EditorManager(
      { autoFocus: false },
      {
        type: 'page',
        body: [{ type: 'form', title: 'F', body: [{ type: 'input-text' }] }],
      },
    )
    const formNode = manager.getNodeByPath('body.0')
    expect(formNode).toBeTruthy()

    manager.emptyRegion(formNode!.id, 'body')
    const cleared = (manager.schema.body as Array<Record<string, unknown>>)[0]
    expect(cleared.body).toEqual([])
    expect(cleared.title).toBe('F')

    manager.undo()
    const restored = (manager.schema.body as Array<Record<string, unknown>>)[0]
    expect((restored.body as unknown[]).length).toBe(1)
    manager.dispose()
  })

  it('preserves explicit empty activeId across undo and redo', () => {
    const manager = new EditorManager(
      { autoFocus: true },
      { type: 'page', body: [{ type: 'input-text', label: 'A' }] },
    )
    const inputNode = manager.getNodeByPath('body.0')!
    manager.setActiveId(inputNode.id)
    manager.updateField(inputNode.id, 'label', 'B')
    manager.setActiveId('')
    manager.undo()
    expect(manager.state.activeId).toBe('')
    manager.redo()
    expect(manager.state.activeId).toBe('')
    manager.dispose()
  })
})
