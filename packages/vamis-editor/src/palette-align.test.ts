// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import EditorInsertDrawer from './EditorInsertDrawer.vue'
import EditorPaletteItem from './EditorPaletteItem.vue'
import { EditorManager } from './manager'
import type { SubRendererInfo } from './plugin'
import './builtins'
import './editor.css'

let app: App | null = null
let host: HTMLElement | null = null

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  document.body.innerHTML = ''
})

function cssBlock(selector: string) {
  const css = readFileSync(resolve(__dirname, './editor.css'), 'utf8')
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] || ''
}

const sampleItem = {
  id: 'tpl-item',
  name: '一个特别长的组件名称用于省略号测试',
  type: 'tpl',
  rendererName: 'tpl',
  description: '用于物料左对齐测试的长名称组件描述',
  icon: 'editor-help',
  isBaseComponent: true,
  scaffold: { type: 'tpl', tpl: '测试' },
} as unknown as SubRendererInfo

describe('palette material left alignment', () => {
  it('keeps vamis-ui Button main action with flex-start / text-left classes and independent fixed help button', async () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    const inserted: SubRendererInfo[] = []
    const dragged: Array<[DragEvent, SubRendererInfo]> = []
    let dragEnded = 0
    app = createApp({
      render: () =>
        h(EditorPaletteItem, {
          item: sampleItem,
          onInsert: (item: SubRendererInfo) => inserted.push(item),
          onDragstart: (event: DragEvent, item: SubRendererInfo) => dragged.push([event, item]),
          onDragend: () => { dragEnded += 1 },
        }),
    })
    app.mount(host)
    await nextTick()

    const card = host.querySelector<HTMLElement>('.vamis-editor-palette-item')!
    const mainBtn = card.querySelector<HTMLButtonElement>('.vamis-editor-palette-main')!
    const helpBtn = card.querySelector<HTMLButtonElement>('.vamis-editor-palette-help')!
    const icon = mainBtn.querySelector<HTMLElement>('.vamis-editor-palette-icon')!
    const label = mainBtn.querySelector<HTMLElement>('.vamis-editor-palette-label')!

    expect(mainBtn.getAttribute('data-slot')).toBe('button')
    expect(mainBtn.tagName).toBe('BUTTON')
    expect(mainBtn.classList.contains('justify-start')).toBe(true)
    expect(mainBtn.classList.contains('text-left')).toBe(true)
    expect(mainBtn.classList.contains('justify-center')).toBe(false)
    expect(mainBtn.classList.contains('truncate')).toBe(false)
    expect(label.classList.contains('truncate')).toBe(true)
    expect(mainBtn.firstElementChild).toBe(icon)
    expect(mainBtn.contains(helpBtn)).toBe(false)
    expect(helpBtn.getAttribute('aria-label')).toBe(`${sampleItem.name}详情`)

    mainBtn.click()
    await nextTick()
    expect(inserted).toEqual([sampleItem])

    helpBtn.click()
    await nextTick()
    expect(inserted).toEqual([sampleItem])

    const dragstart = new Event('dragstart', { bubbles: true, cancelable: true })
    mainBtn.dispatchEvent(dragstart)
    await nextTick()
    expect(dragged).toHaveLength(1)
    expect(dragged[0][0]).toBe(dragstart)
    expect(dragged[0][1]).toEqual(sampleItem)

    mainBtn.dispatchEvent(new Event('dragend', { bubbles: true }))
    await nextTick()
    expect(dragEnded).toBe(1)
  })

  it('declares explicit left alignment, 8px icon-text gap, ellipsis and fixed 16px help rules in editor.css', () => {
    const main = cssBlock('.vamis-editor-palette-main')
    expect(main).toContain('justify-content: flex-start')
    expect(main).toContain('text-align: left')
    expect(main).toContain('gap: 8px')
    expect(main).toContain('padding: 0')

    const label = cssBlock('.vamis-editor-palette-label')
    expect(label).toContain('min-width: 0')
    expect(label).toContain('max-width: 80px')
    expect(cssBlock('.vamis-editor-palette-item:hover .vamis-editor-palette-label')).toContain('max-width: 64px')

    const help = cssBlock('.vamis-editor-palette-help')
    expect(help).toContain('flex: 0 0 16px')
    expect(help).toContain('width: 16px')
    expect(help).toContain('min-width: 16px')

    const drawerItem = cssBlock('.vamis-editor-insert-drawer__item')
    expect(drawerItem).toContain('justify-content: flex-start')
    expect(drawerItem).toContain('text-align: left')
    expect(drawerItem).toContain('height: 34px')
    expect(drawerItem).toContain('padding: 0 8px')
    expect(cssBlock('.vamis-editor-insert-drawer__grid')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))')
    expect(cssBlock('.vamis-editor-palette-grid')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
  })

  it('keeps insert drawer items left aligned with working search, custom presets and click insert', async () => {
    const manager = new EditorManager({}, { type: 'page', title: '页面', body: [] })
    const rootId = String(manager.schema.$$id)
    manager.openInsertPanel({ mode: 'insert', targetId: rootId, region: 'body' })

    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () => h(EditorInsertDrawer, { request: manager.state.insertPanelRequest, manager }),
    })
    app.mount(host)
    await nextTick()

    await new Promise((r) => setTimeout(r, 60))
    await nextTick()
    const buttons = () => Array.from(document.body.querySelectorAll<HTMLButtonElement>('.vamis-editor-insert-drawer__item'))
    expect(buttons().length).toBeGreaterThan(0)

    const initialCount = buttons().length
    const searchInput = document.body.querySelector<HTMLInputElement>('[aria-label="搜索插入组件"]')!
    searchInput.value = '文本框'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(buttons().length).toBeGreaterThan(0)
    expect(buttons().length).toBeLessThan(initialCount)
    expect(buttons().some((b) => b.textContent?.trim() === '文本框')).toBe(true)
    expect(buttons().some((b) => b.textContent?.trim() === 'Flex 布局')).toBe(false)

    searchInput.value = ''
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    const beforeBody = JSON.stringify(manager.schema.body)
    const targetBtn = buttons().find((b) => b.textContent?.trim() === '容器')
    expect(targetBtn).toBeTruthy()
    targetBtn!.click()
    await nextTick()
    expect(JSON.stringify(manager.schema.body)).not.toBe(beforeBody)
    expect(JSON.stringify(manager.schema.body)).toContain('container')

    const customTrigger = document.body.querySelector<HTMLElement>('[data-scope-tab="custom"]')!
    customTrigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    customTrigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
    customTrigger.click()
    await nextTick()
    await new Promise((r) => setTimeout(r, 30))
    await nextTick()
    expect(customTrigger.getAttribute('data-state')).toBe('active')
    const customLabels = buttons().map((b) => b.textContent?.trim())
    expect(customLabels).toContain('左右均分')
  })
})
