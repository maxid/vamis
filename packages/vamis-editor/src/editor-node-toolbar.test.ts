// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import EditorNodeToolbar from './EditorNodeToolbar.vue'

let app: App | null = null
let host: HTMLElement | null = null
let canvas: HTMLElement | null = null

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0) as unknown as number)
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
})

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  canvas?.remove()
  canvas = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

async function mountToolbar(node: Record<string, unknown>, toolbars: Array<Record<string, unknown>> = []) {
  canvas = document.createElement('div')
  canvas.innerHTML = `<div data-editor-path="${node.path}" data-editor-id="${node.id}" style="width:200px;height:40px"></div>`
  document.body.appendChild(canvas)
  const el = canvas.firstElementChild as HTMLElement
  el.getBoundingClientRect = () => ({
    x: 300, y: 200, left: 300, top: 200, right: 500, bottom: 240, width: 200, height: 40, toJSON: () => ({}),
  })
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver

  const activeId = ref(node.id as string)
  const manager = {
    state: { toolbars, activeId: node.id, version: 0, contextMenu: null },
    setActiveId: vi.fn((id: string) => {
      activeId.value = id
    }),
  }

  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    setup() {
      return () => h(EditorNodeToolbar, {
        node: node as never,
        manager: manager as never,
        canvas: canvas!,
      })
    },
  })
  app.mount(host)
  await nextTick()
  await new Promise((r) => setTimeout(r, 30))
  return { manager }
}

describe('EditorNodeToolbar header', () => {
  it('shows only current label for button and keeps action button order with more last', async () => {
    const { manager } = await mountToolbar(
      {
        id: 'b1',
        path: 'body.0.body.0',
        type: 'button',
        label: '按钮甲',
        schema: { type: 'button', label: '按钮甲' },
        info: { name: '按钮' },
        parent: { id: 'page1', label: '页面标题', info: { name: '页面' } },
        children: [],
      },
      [
        { id: 'copy', label: '复制', icon: 'copy', tooltip: '复制' },
        { id: 'delete', label: '删除', icon: 'delete', tooltip: '删除' },
      ],
    )
    const current = document.querySelector('.vamis-editor-toolbar-current')!
    const nav = document.querySelector('.vamis-editor-toolbar-nav')!
    expect(current.textContent).toBe('按钮甲')
    expect(current.getAttribute('data-nav')).toBe('current')
    expect(nav.textContent?.trim()).toBe('按钮甲')
    expect(document.querySelector('.vamis-editor-toolbar-parent')).toBeNull()
    expect(document.querySelector('.vamis-editor-toolbar-child')).toBeNull()
    expect(document.querySelector('[data-nav="parent"]')).toBeNull()
    expect(document.querySelector('[data-nav="child"]')).toBeNull()

    const actionIds = Array.from(document.querySelectorAll('.vamis-editor-toolbar-actions > button')).map(
      (el) => el.getAttribute('data-id'),
    )
    expect(actionIds).toEqual(['copy', 'delete', 'more'])
    expect(manager.setActiveId).not.toHaveBeenCalled()
  })

  it('does not render parent or firstChild segments for container-like form node', async () => {
    await mountToolbar({
      id: 'f1',
      path: 'body.0',
      type: 'form',
      label: '表单标题乙',
      schema: { type: 'form', title: '表单标题乙' },
      info: { name: '表单' },
      parent: { id: 'page1', label: '页面标题甲', info: { name: '页面' } },
      children: [{ id: 'c1', path: 'body.0.body.0', label: '文本框', schema: { type: 'input-text' } }],
    })
    const navTexts = Array.from(document.querySelectorAll('.vamis-editor-toolbar-nav > *')).map((n) =>
      n.textContent?.trim(),
    )
    expect(navTexts).toEqual(['表单'])
  })

  it.each([
    [
      'page ignores title',
      { type: 'page', title: '页面标题甲' },
      '页面标题甲',
      '页面',
      '页面',
    ],
    [
      'input-text ignores instance label',
      { type: 'input-text', name: 'a', label: '用户名' },
      '用户名',
      '文本框',
      '文本框',
    ],
    [
      'submit with label',
      { type: 'submit', label: '提交' },
      '提交',
      undefined,
      '提交',
    ],
    [
      'default submit without label or plugin name',
      { type: 'submit' },
      'submit',
      'submit',
      '提交',
    ],
    [
      'tpl uses plugin name instead of fallback label',
      { type: 'tpl', tpl: '正文' },
      'tpl',
      '文字',
      '文字',
    ],
    [
      'container uses plugin name',
      { type: 'container' },
      'container',
      '容器',
      '容器',
    ],
  ])('renders %s header as single current label', async (_name, schema, label, infoName, expected) => {
    await mountToolbar({
      id: `n-${expected}`,
      path: 'body.0',
      type: schema.type,
      label,
      schema,
      info: infoName ? { name: infoName } : undefined,
      parent: { id: 'root', label: '页面', info: { name: '页面' } },
      children: [{ id: 'child', label: '子组件', schema: { type: 'tpl' } }],
    })
    expect(document.querySelector('.vamis-editor-toolbar-current')?.textContent).toBe(expected)
    expect(document.querySelector('.vamis-editor-toolbar-nav')?.textContent?.trim()).toBe(expected)
  })
})
