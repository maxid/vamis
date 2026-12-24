// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import EditorContextMenu from './EditorContextMenu.vue'
import type { EditorManager } from './manager'
import type { ContextMenuEntry } from './plugin'

const cleanups: Array<() => void> = []

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

function domRect(left: number, top: number, width = 200, height = 30): DOMRect {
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

describe('EditorContextMenu submenu placement', () => {
  it('applies anchor-relative positions on open and keeps the parent submenu open on nested items', async () => {
    const entries: ContextMenuEntry[] = [
      {
        id: 'regions',
        label: '插入区域',
        children: [
          { id: 'toolbar', label: '工具栏' },
          { id: 'nested', label: '嵌套区域', children: [{ id: 'item', label: '内容项' }] },
        ],
      },
      { id: 'other', label: '其他操作' },
    ]
    const state = reactive({
      menu: { id: 'node-1', region: '', x: 100, y: 80, menus: entries } as {
        id: string
        region: string
        x: number
        y: number
        menus: ContextMenuEntry[]
      } | null,
    })
    const manager = {
      closeContextMenu: vi.fn(() => {
        state.menu = null
      }),
    } as unknown as EditorManager
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () => h(EditorContextMenu, { menu: state.menu, manager }),
    })
    app.mount(el)
    cleanups.push(() => app.unmount())

    const rootEntry = document.body.querySelector('.vamis-editor-context-menu > .vamis-editor-context-items > .vamis-editor-context-entry') as HTMLElement
    expect(rootEntry).toBeTruthy()
    rootEntry.getBoundingClientRect = () => domRect(100, 80, 158, 30)
    const trigger = rootEntry.querySelector('button') as HTMLButtonElement
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    await nextTick()

    const submenu = document.body.querySelector('.vamis-editor-context-submenu') as HTMLElement
    expect(submenu).toBeTruthy()
    expect(submenu.style.display).not.toBe('none')
    expect(submenu.style.left).toBe('260px')
    expect(submenu.style.top).toBe('76px')

    const childEntries = submenu.querySelectorAll('.vamis-editor-context-entry')
    const nestedEntry = childEntries[1] as HTMLElement
    nestedEntry.getBoundingClientRect = () => domRect(260, 110, 158, 30)
    const nestedButton = nestedEntry.querySelector('button') as HTMLButtonElement
    nestedButton.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    await nextTick()

    const submenus = [...document.body.querySelectorAll('.vamis-editor-context-submenu')] as HTMLElement[]
    const visibleSubmenus = submenus.filter((node) => node.style.display !== 'none')
    expect(visibleSubmenus).toHaveLength(2)
    expect(visibleSubmenus[0].style.left).toBe('260px')
    expect(visibleSubmenus[1].style.left).toBe('420px')
  })
})


describe('EditorContextMenu hover intent', () => {
  it('keeps the open submenu during diagonal crossing and cancels pending opens when leaving root', async () => {
    vi.useFakeTimers()
    const entries: ContextMenuEntry[] = [
      { id: 'a', label: '父项 A', children: [{ id: 'a1', label: '子项 A1' }] },
      { id: 'b', label: '父项 B', children: [{ id: 'b1', label: '子项 B1' }] },
    ]
    const state = reactive({
      menu: { id: 'node', region: '', x: 10, y: 10, menus: entries } as {
        id: string
        region: string
        x: number
        y: number
        menus: ContextMenuEntry[]
      } | null,
    })
    const manager = { closeContextMenu: vi.fn(() => { state.menu = null }) } as unknown as EditorManager
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({ render: () => h(EditorContextMenu, { menu: state.menu, manager }) })
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      vi.useRealTimers()
    })

    const rootMenu = document.body.querySelector('.vamis-editor-context-menu') as HTMLElement
    const rootEntries = rootMenu.querySelectorAll(':scope > .vamis-editor-context-items > .vamis-editor-context-entry')
    ;(rootEntries[0].querySelector('button') as HTMLButtonElement).click()
    await nextTick()
    expect((rootEntries[0].querySelector('.vamis-editor-context-submenu') as HTMLElement).style.display).not.toBe('none')

    rootEntries[1].dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(30)
    const firstSubmenu = rootEntries[0].querySelector('.vamis-editor-context-submenu') as HTMLElement
    firstSubmenu.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(400)
    expect(firstSubmenu.style.display).not.toBe('none')
    expect((rootEntries[1].querySelector('.vamis-editor-context-submenu') as HTMLElement).style.display).toBe('none')

    rootEntries[1].dispatchEvent(new MouseEvent('mouseenter'))
    rootMenu.dispatchEvent(new MouseEvent('mouseleave'))
    rootMenu.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.advanceTimersByTimeAsync(500)
    expect((rootEntries[1].querySelector('.vamis-editor-context-submenu') as HTMLElement).style.display).toBe('none')
  })
})
