// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, createApp, h, nextTick, reactive, ref, type App } from 'vue'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorTranslateKey } from './editor-i18n'
import EditorNodeToolbar from './EditorNodeToolbar.vue'
import GlobalVariablesPanel from './GlobalVariablesPanel.vue'
import EditorOutlineDrop from './EditorOutlineDrop.vue'
import ContextJsonTree from './ContextJsonTree.vue'
import { EditorManager, type EditorNode } from './manager'
import { applyActivePageRegionPlaceholders, injectRegionPlaceholders } from './preview'

const cleanups: Array<() => void> = []

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0) as unknown as number)
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
})

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function mountLocalized(renderRoot: () => unknown, initialLocale = 'zh-CN') {
  const state = reactive({ locale: initialLocale })
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp({ setup: () => () => renderRoot() })
  app.provide(EditorTranslateKey, computed(() => makeTranslator(state.locale)))
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return state
}

describe('G3D-c public chrome i18n', () => {
  it('localizes EditorNodeToolbar more tooltip and aria-label across live locale changes', async () => {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
    const canvas = document.createElement('div')
    canvas.innerHTML = '<div data-editor-path="" data-editor-id="root" style="width:200px;height:40px"></div>'
    document.body.appendChild(canvas)
    cleanups.push(() => canvas.remove())
    const target = canvas.firstElementChild as HTMLElement
    target.getBoundingClientRect = () => ({
      x: 300, y: 200, left: 300, top: 200, right: 500, bottom: 240, width: 200, height: 40, toJSON: () => ({}),
    })
    const node = {
      id: 'root',
      path: '',
      type: 'page',
      label: '业务页面标题',
      schema: { type: 'page' },
      children: [],
    }
    const manager = {
      state: reactive({ toolbars: [], activeId: 'root', version: 0, contextMenu: null }),
      getNodeByPath: () => node,
    }
    const state = mountLocalized(() =>
      h(EditorNodeToolbar, { node: node as never, manager: manager as never, canvas }),
    )
    await flush()
    const more = document.querySelector<HTMLButtonElement>('[data-editor-toolbar] [data-id="more"]')!
    expect(more).toBeTruthy()
    expect(more.getAttribute('aria-label')).toBe('更多')
    expect(more.getAttribute('data-tooltip')).toBe('更多')

    state.locale = 'en-US'
    await flush()
    expect(more.getAttribute('aria-label')).toBe('More')
    expect(more.getAttribute('data-tooltip')).toBe('More')
  })

  it('localizes GlobalVariablesPanel copy and keeps add-focus/remove behavior in English', async () => {
    const managerState = reactive({ schema: { type: 'page', data: {} as Record<string, unknown> }, version: 0 })
    const manager = {
      state: managerState,
      setRootDataValue: vi.fn((key: string, value: unknown) => { managerState.schema.data[key] = value }),
      replaceRootData: vi.fn((next: Record<string, unknown>) => {
        managerState.schema.data = { ...next }
      }),
      removeRootDataValue: vi.fn((key: string) => { delete managerState.schema.data[key] }),
    }
    const state = mountLocalized(() => h(GlobalVariablesPanel, { manager: manager as never }))
    await flush()
    expect(document.body.textContent).toContain('变量列表')
    expect(document.body.textContent).toContain('暂无')
    expect(document.querySelector('[data-add-global-var]')?.textContent?.trim()).toBe('新增全局变量')

    state.locale = 'en-US'
    await flush()
    expect(document.body.textContent).toContain('Variables')
    expect(document.body.textContent).toContain('No variables')
    expect(document.body.textContent).not.toContain('变量列表')
    const addBtn = document.querySelector<HTMLButtonElement>('[data-add-global-var]')!
    expect(addBtn.textContent?.trim()).toBe('Add global variable')

    addBtn.click()
    await flush()
    const keyInput = document.querySelector<HTMLInputElement>('input[data-var-name="var1"]')!
    expect(keyInput.placeholder).toBe('Variable name')
    expect(keyInput.getAttribute('aria-label')).toBe('Variable name')
    expect(document.activeElement).toBe(keyInput)
    const valueInput = document.querySelector<HTMLInputElement>('input[data-var-value="var1"]')!
    expect(valueInput.getAttribute('aria-label')).toBe('Variable value')
    const removeBtn = document.querySelector<HTMLButtonElement>('[data-remove-var]')!
    expect(removeBtn.textContent?.trim()).toBe('Delete')
    expect(removeBtn.getAttribute('aria-label')).toBe('Remove global variable var1')
  })

  it('localizes EditorOutlineDrop fixed tip while leaving region row labels untouched', async () => {
    const manager = new EditorManager(
      { disableBultinPlugin: true },
      { type: 'page', body: [{ type: 'tpl', tpl: '业务文本' }] },
    )
    const state = mountLocalized(() => h(EditorOutlineDrop, { manager }))
    await flush()
    const tip = document.querySelector<HTMLElement>('[data-outline-drop-tip]')!
    expect(tip.textContent).toBe('可拖入以下区域固定拖入容器')
    const rowsBefore = Array.from(document.querySelectorAll('[data-drop-row]')).map((n) => n.textContent)

    state.locale = 'en-US'
    await flush()
    expect(tip.textContent).toBe('Drop into one of the areas below')
    expect(Array.from(document.querySelectorAll('[data-drop-row]')).map((n) => n.textContent)).toEqual(rowsBefore)
  })

  it('localizes ContextJsonTree toggle aria labels and collapsed item count', async () => {
    const state = mountLocalized(() => h(ContextJsonTree, { data: { alpha: { beta: 1 } }, collapsedDepth: 1 }))
    await flush()
    const toggle = document.querySelector<HTMLButtonElement>('.vamis-json-tree-toggle')!
    expect(toggle.getAttribute('aria-label')).toBe('展开节点')
    expect(document.querySelector('.vamis-json-tree-count')?.textContent?.trim()).toBe('1 项')

    state.locale = 'en-US'
    await flush()
    expect(toggle.getAttribute('aria-label')).toBe('Expand node')
    expect(document.querySelector('.vamis-json-tree-count')?.textContent?.trim()).toBe('1 item')

    toggle.click()
    await nextTick()
    expect(toggle.getAttribute('aria-label')).toBe('Collapse node')
  })

  it('localizes built-in canvas placeholder labels via optional translate without touching custom labels or legacy Chinese calls', () => {
    const legacy: SchemaObject = { type: 'page', body: [] }
    applyActivePageRegionPlaceholders(legacy, { activePath: '' })
    expect(legacy.toolbar?.[0]?.tpl).toContain('工具栏')
    expect(legacy.aside?.[0]?.tpl).toContain('边栏内容')
    expect((legacy.title as Record<string, unknown>)?.tpl).toBe('页面标题')

    const enPage: SchemaObject = { type: 'page', body: [] }
    applyActivePageRegionPlaceholders(enPage, { activePath: '' }, makeTranslator('en-US'))
    expect(enPage.toolbar?.[0]?.tpl).toContain('Toolbar')
    expect(enPage.aside?.[0]?.tpl).toContain('Sidebar content')
    expect((enPage.title as Record<string, unknown>)?.tpl).toBe('Page title')

    const tabsSchema = { type: 'tabs', tabs: [{ title: 'Tab A', body: [] }] }
    const tabsClone: SchemaObject = JSON.parse(JSON.stringify(tabsSchema))
    const managerStub = {
      getNodeByPath: (path: string): EditorNode | undefined =>
        path === '' ? ({ info: { regions: [] } } as unknown as EditorNode) : undefined,
    }
    const inserted = injectRegionPlaceholders(tabsClone, managerStub, { activePath: '' }, makeTranslator('en-US'))
    expect(inserted.find((item) => item.region === 'toolbar')?.label).toBe('Toolbar')
    expect(tabsClone.toolbar[0].tpl).toContain('Toolbar')
    expect(JSON.stringify(tabsSchema)).not.toContain('__editorPlaceholder')

    const customSchema: SchemaObject = { type: 'page', body: [] }
    const customManager = {
      getNodeByPath: (): EditorNode => ({
        info: {
          regions: [
            { key: 'body', label: '定制业务区域', placeholder: '定制投放提示' },
          ],
        },
      } as unknown as EditorNode),
    }
    injectRegionPlaceholders(customSchema, customManager, {}, makeTranslator('en-US'))
    expect(JSON.stringify(customSchema.body)).toContain('定制投放提示')
    expect(JSON.stringify(customSchema.body)).not.toContain('Content area')
  })
})
