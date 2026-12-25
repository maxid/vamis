// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import EditorQuickEditPopover from './EditorQuickEditPopover.vue'
import { EditorManager } from './manager'

let app: App | null = null
let host: HTMLElement | null = null

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  document.body.innerHTML = ''
})

async function flush(times = 4) {
  for (let i = 0; i < times; i += 1) await nextTick()
}

describe('EditorQuickEditPopover', () => {
  it('renders non-modal anchored popover, writes tpl live with coalesced undo and closes on outside/Escape', async () => {
    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false },
      { type: 'page', body: [{ type: 'tpl', tpl: '原文' }] },
    )
    const node = manager.getNodeByPath('body.0')!
    manager.openNodePopOverForm(node.id)

    const canvas = document.createElement('div')
    canvas.innerHTML = `<div data-editor-path="body.0" data-editor-id="${node.id}">原文</div>`
    document.body.appendChild(canvas)
    const anchorEl = canvas.firstElementChild as HTMLElement
    anchorEl.getBoundingClientRect = () => ({
      x: 100, y: 200, left: 100, top: 200, right: 500, bottom: 240, width: 400, height: 40, toJSON: () => ({}),
    } as unknown as DOMRect)

    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () => {
        void manager.state.version
        return h(EditorQuickEditPopover, {
          node: manager.state.quickEditId ? manager.getNodeByPath('body.0') : undefined,
          manager,
          canvas,
        })
      },
    })
    app.mount(host)
    await flush(6)

    const pop = document.querySelector<HTMLElement>('.vamis-editor-quick-popover')!
    expect(pop).toBeTruthy()
    expect(pop.getAttribute('aria-modal')).toBe('false')
    expect(pop.style.top).toBe('244px')
    expect(pop.style.left).toBe('100px')
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeNull()
    const buttonTexts = Array.from(pop.querySelectorAll('button')).map((b) => b.textContent?.trim())
    expect(buttonTexts).not.toContain('完成')
    expect(buttonTexts).not.toContain('确认')
    expect(buttonTexts).not.toContain('取消')
    expect(pop.querySelector('[data-quick-field="tpl-rich"]')).toBeTruthy()

    const textarea = pop.querySelector<HTMLTextAreaElement>('textarea[data-field="tpl"]')!
    textarea.value = '原文加'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    textarea.value = '原文加字'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    expect(manager.getNodeByPath('body.0')!.schema.tpl).toBe('原文加字')
    expect(document.querySelector('.vamis-editor-quick-popover')).toBeTruthy()

    manager.undo()
    await flush()
    expect(manager.getNodeByPath('body.0')!.schema.tpl).toBe('原文')
    manager.redo()
    await flush()
    expect(manager.getNodeByPath('body.0')!.schema.tpl).toBe('原文加字')

    manager.updateField(node.id, 'wrapperComponent', 'p')
    await flush()
    expect(document.querySelector('[data-quick-field="tpl-text"]')).toBeTruthy()
    expect(document.querySelector('[data-quick-field="tpl-rich"]')).toBeNull()
    expect(document.querySelector('.vamis-editor-quick-popover')?.textContent).toContain('文字内容')

    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(manager.state.quickEditId).toBe('')
    expect(document.querySelector('.vamis-editor-quick-popover')).toBeNull()

    manager.openNodePopOverForm(node.id)
    await flush()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(manager.state.quickEditId).toBe('')
  })

  it('wraps selected tpl text via vamis-ui Button and Textarea ref', async () => {
    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false },
      { type: 'page', body: [{ type: 'tpl', tpl: 'hello world' }] },
    )
    const node = manager.getNodeByPath('body.0')!
    manager.openNodePopOverForm(node.id)

    const canvas = document.createElement('div')
    canvas.innerHTML = `<div data-editor-path="body.0" data-editor-id="${node.id}">hello world</div>`
    document.body.appendChild(canvas)
    const anchorEl = canvas.firstElementChild as HTMLElement
    anchorEl.getBoundingClientRect = () => ({
      x: 100, y: 200, left: 100, top: 200, right: 500, bottom: 240, width: 400, height: 40, toJSON: () => ({}),
    } as unknown as DOMRect)

    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () => {
        void manager.state.version
        return h(EditorQuickEditPopover, {
          node: manager.state.quickEditId ? manager.getNodeByPath('body.0') : undefined,
          manager,
          canvas,
        })
      },
    })
    app.mount(host)
    await flush(6)

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[data-field="tpl"]')!
    textarea.focus()
    textarea.setSelectionRange(0, 5)
    const bold = document.querySelector<HTMLButtonElement>('[data-quick-format="bold"]')!
    bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    bold.click()
    await flush(4)

    expect(manager.getNodeByPath('body.0')!.schema.tpl).toBe('<b>hello</b> world')
    expect(document.querySelector<HTMLTextAreaElement>('textarea[data-field="tpl"]')?.value).toBe('<b>hello</b> world')
  })
})
