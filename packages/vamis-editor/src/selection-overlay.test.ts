// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue'
import {
  EDITOR_PATH_MIME,
  EditorSelectionKey,
  EnvKey,
  SchemaRenderer,
  createDefaultEnv,
  registerRenderer,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import EditorSelectionOverlay from './EditorSelectionOverlay.vue'
import {
  findOverlayNodeElement,
  resolveOverlayHoverPath,
  shouldRenderHoverOverlay,
  toHostViewportRect,
} from './selection-overlay'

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

describe('selection overlay pure helpers', () => {
  it('skips shared-path placeholder wrappers and maps placeholder hover to host node', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <div class="vamis-node vamis-editor-region-placeholder-wrap" data-editor-path="body.0" data-editor-placeholder="true">
        <div class="vamis-editor-region-placeholder" data-editor-region="body">内容区</div>
      </div>
      <div class="vamis-node real-node" data-editor-path="body.0" data-editor-id="n1">真实节点</div>
    `
    const found = findOverlayNodeElement(root, 'body.0', 'n1')
    expect(found?.classList.contains('real-node')).toBe(true)
    expect(findOverlayNodeElement(root, 'body.0')?.classList.contains('real-node')).toBe(true)
    const placeholderInner = root.querySelector('.vamis-editor-region-placeholder')
    expect(resolveOverlayHoverPath(placeholderInner)).toBeNull()
    expect(shouldRenderHoverOverlay('body.0', 'body.0')).toBe(false)
    expect(shouldRenderHoverOverlay('body.0', null)).toBe(true)
    expect(shouldRenderHoverOverlay(null, 'body.0')).toBe(false)
  })

  it('converts iframe local rects to host viewport coordinates with scale', () => {
    expect(
      toHostViewportRect(
        { left: 10, top: 20, width: 100, height: 50 },
        { left: 300, top: 100, width: 400, height: 600, clientWidth: 200, clientHeight: 600 },
      ),
    ).toEqual({ left: 320, top: 120, width: 200, height: 50 })
  })

  it('keeps exact Amis selected/hover overlay CSS values in editor.css', () => {
    const css = readFileSync(resolve(__dirname, './editor.css'), 'utf8')
    const selected = css.match(/\.vamis-editor-hlbox-selected\s*\{([^}]+)\}/)?.[1] || ''
    const hover = css.match(/\.vamis-editor-hlbox-hover\s*\{([^}]+)\}/)?.[1] || ''
    expect(selected).toContain('border: 2px solid rgb(32, 93, 217)')
    expect(selected).toContain('background: rgba(32, 93, 217, 0.05)')
    expect(selected).toContain('pointer-events: none')
    expect(hover).toContain('border: 1px dashed rgba(32, 93, 217, 0.75)')
    expect(hover).toContain('pointer-events: none')
    expect(css).not.toContain('拖动节点')
  })
})

describe('SchemaRenderer editor selection and EditorSelectionOverlay', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.()
    document.body.innerHTML = ''
  })

  it('never paints ring classes on node wrappers, keeps placeholders non-draggable, and renders independent overlay boxes', async () => {
    const BoxComp = defineComponent({
      name: 'OverlayTestBox',
      props: { schema: { type: Object, required: true } },
      setup(props) {
        return () =>
          h(
            'div',
            { class: 'overlay-test-box' },
            ((props.schema.body || []) as SchemaObject[]).map((child, index) =>
              h(SchemaRenderer, { key: index, schema: child }),
            ),
          )
      },
    })
    registerRenderer({ type: 'overlay-test-box', name: 'OverlayTestBox', component: BoxComp })
    registerRenderer({
      type: 'overlay-leaf',
      name: 'OverlayLeaf',
      component: defineComponent({
        props: { schema: { type: Object, required: true } },
        setup(props) {
          return () => h('span', { class: 'overlay-leaf-text' }, String(props.schema.label || ''))
        },
      }),
    })

    const schema: SchemaObject = {
      type: 'overlay-test-box',
      __editorPath: '',
      body: [
        { type: 'overlay-leaf', label: 'A', __editorPath: 'body.0' },
        {
          type: 'overlay-leaf',
          label: '内容区',
          tpl: '内容区',
          className: 'vamis-editor-region-placeholder-wrap',
          __editorPlaceholder: true,
          __editorPath: 'body.0',
          __editorRegion: 'body',
        },
      ],
    } as SchemaObject

    const selectedPath = ref<string | null>('body.0')
    const hoverPath = ref<string | null>(null)
    const selectionApi = {
      selectedPath,
      dropPath: ref<string | null>(''),
      select: (path: string) => {
        selectedPath.value = path
      },
      enabled: ref(true),
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const app: App = createApp({
      render: () =>
        h('div', { 'data-editor-canvas': '' }, [
          h(SchemaRenderer, { schema }),
          h(EditorSelectionOverlay, {
            manager: {
              state: { activeId: 'active', version: 1, selections: [] },
              getNodeByPath: (path: string) => ({ id: `id-${path}`, path }),
              getNodeById: () => undefined,
            } as never,
            selectedPath: selectedPath.value,
            hoverPath: hoverPath.value,
          }),
        ]),
    })
    app.provide(EnvKey, createDefaultEnv({ parseLocation: false }))
    app.provide(EditorSelectionKey, selectionApi)
    app.mount(host)
    cleanups.push(() => app.unmount())
    await nextTick()
    await nextTick()

    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.vamis-node'))
    expect(nodes.length).toBeGreaterThanOrEqual(3)
    for (const node of nodes) {
      expect(node.className).not.toContain('ring-primary')
      expect(node.className).not.toContain('ring-2')
      expect(node.className).not.toContain('ring-offset')
    }
    const rootNode = document.querySelector<HTMLElement>('.vamis-node[data-editor-path=""]')!
    expect(rootNode).toBeTruthy()
    expect(rootNode.getAttribute('draggable')).not.toBe('true')

    const placeholderWrap = document.querySelector<HTMLElement>('.vamis-node.vamis-editor-region-placeholder-wrap')!
    expect(placeholderWrap.getAttribute('data-editor-placeholder')).toBe('true')
    expect(placeholderWrap.getAttribute('draggable')).not.toBe('true')
    expect(document.querySelectorAll('button[aria-label="拖动节点"]')).toHaveLength(0)

    const realBodyNode = Array.from(document.querySelectorAll<HTMLElement>('.vamis-node[data-editor-path="body.0"]'))
      .find((el) => !el.classList.contains('vamis-editor-region-placeholder-wrap'))!
    expect(realBodyNode.getAttribute('draggable')).toBe('true')
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }
    const dragStart = new Event('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(dragStart, 'dataTransfer', { value: dataTransfer })
    realBodyNode.dispatchEvent(dragStart)
    expect(dataTransfer.setData).toHaveBeenCalledWith(EDITOR_PATH_MIME, 'body.0')
    expect(selectedPath.value).toBe('body.0')
    realBodyNode.getBoundingClientRect = () => domRect(140, 260, 720, 90)
    window.dispatchEvent(new Event('resize'))
    await new Promise((r) => setTimeout(r, 30))

    let selected = document.querySelectorAll<HTMLElement>('.vamis-editor-hlbox-selected')
    expect(selected).toHaveLength(1)
    expect(selected[0].style.position).toBe('fixed')
    expect(selected[0].style.left).toBe('140px')
    expect(selected[0].style.top).toBe('260px')
    expect(selected[0].style.width).toBe('720px')
    expect(selected[0].style.height).toBe('90px')

    selectedPath.value = null
    hoverPath.value = 'body.0'
    await nextTick()
    await new Promise((r) => setTimeout(r, 30))
    expect(document.querySelectorAll('.vamis-editor-hlbox-selected')).toHaveLength(0)
    expect(document.querySelectorAll('.vamis-editor-hlbox-hover')).toHaveLength(1)

    hoverPath.value = null
    await nextTick()
    await new Promise((r) => setTimeout(r, 30))
    expect(document.querySelectorAll('.vamis-editor-hlbox-hover')).toHaveLength(0)
  })
})
