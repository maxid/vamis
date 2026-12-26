// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import {
  createDefaultEnv,
  resetToasts,
  runAction,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { cleanNodeSourceValue } from './node-source'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  resetToasts()
  localStorage.clear()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
}

function mountEditor(value: SchemaObject, extraProps: Record<string, unknown> = {}) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value,
        ...extraProps,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, manager: () => exposed!.manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

function textInput(el: HTMLElement, name: string): HTMLInputElement {
  const items = fieldItems(el, name)
  expect(items, `input form item ${name}`).toHaveLength(1)
  return items[0].querySelector<HTMLInputElement>('input')!
}

function switchInput(el: HTMLElement, name: string): HTMLInputElement {
  const items = fieldItems(el, name)
  expect(items, `switch form item ${name}`).toHaveLength(1)
  return items[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
}

async function setText(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

function canvasButton(el: HTMLElement): HTMLButtonElement {
  const btn = el.querySelector<HTMLButtonElement>('[data-editor-canvas] [data-vamis-action] button[data-slot="button"]')
  expect(btn).toBeTruthy()
  return btn!
}

describe('P-ACT remaining auto fields real VamisEditor + Action.vue behavior', () => {
  it('writes primary/active/activeClassName with no default writes, empty string fallback and undo/redo on canvas', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '状态' }, { vamisEnv })
    await flush()
    const m = manager()
    expect(switchInput(el, 'primary').checked).toBe(false)
    expect(switchInput(el, 'active').checked).toBe(false)
    expect(textInput(el, 'activeClassName').value).toBe('')
    expect(m.schema).not.toHaveProperty('primary')
    expect(m.schema).not.toHaveProperty('active')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('outline')

    switchInput(el, 'primary').click()
    await flush()
    expect(m.schema.primary).toBe(true)
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')
    m.undo()
    await flush()
    expect(m.schema.primary).toBeUndefined()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('outline')

    switchInput(el, 'active').click()
    await flush()
    expect(m.schema.active).toBe(true)
    expect(canvasButton(el).classList.contains('is-active')).toBe(true)

    await setText(textInput(el, 'activeClassName'), 'my-active-cls')
    expect(m.schema.activeClassName).toBe('my-active-cls')
    expect(canvasButton(el).classList.contains('my-active-cls')).toBe(true)
    expect(canvasButton(el).classList.contains('is-active')).toBe(false)

    await setText(textInput(el, 'activeClassName'), '')
    expect(m.schema.activeClassName).toBe('')
    expect(canvasButton(el).classList.contains('is-active')).toBe(true)

    m.undo()
    await flush()
    expect(m.schema.activeClassName).toBe('my-active-cls')
    expect(canvasButton(el).classList.contains('my-active-cls')).toBe(true)
    m.redo()
    await flush()
    expect(m.schema.activeClassName).toBe('')

    const beforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'active')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Active state')
    expect(fieldItems(el, 'activeClassName')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Active class name')
    expect(JSON.stringify(m.value)).toBe(beforeLocale)
  })

  it('writes countDown/countDownTpl via number and string auto controls and drives real countdown label with zh/en default template', async () => {
    const vamisEnv = reactive({ locale: 'en-US' })
    const { el, manager } = mountEditor({ type: 'button', label: '验证码', actionType: 'toast', msg: 'sent' }, { vamisEnv })
    await flush()
    const m = manager()
    expect(textInput(el, 'countDown').value).toBe('')
    expect(m.schema.countDown).toBeUndefined()
    expect(m.canUndo).toBe(false)

    await setText(textInput(el, 'countDown'), '12')
    expect(m.schema.countDown).toBe(12)
    m.undo()
    await flush()
    expect(m.schema.countDown).toBeUndefined()
    m.redo()
    await flush()
    expect(m.schema.countDown).toBe(12)

    canvasButton(el).click()
    await flush()
    expect(canvasButton(el).disabled).toBe(true)
    expect(canvasButton(el).textContent).toContain('Wait for 12s')

    await setText(textInput(el, 'countDownTpl'), '作者 ${timeLeft} 秒后')
    expect(m.schema.countDownTpl).toBe('作者 ${timeLeft} 秒后')
    expect(canvasButton(el).textContent).toContain('作者 12 秒后')

    await setText(textInput(el, 'countDownTpl'), '')
    expect(m.schema.countDownTpl).toBe('')
    expect(canvasButton(el).textContent).toContain('Wait for 12s')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(canvasButton(el).textContent).toContain('12 秒')
    expect(fieldItems(el, 'countDown')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('倒计时长（秒）')
    expect(fieldItems(el, 'countDownTpl')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('倒计时文案')
  })

  it('writes loading/loadingOn/iconOnly and toggles real spinner, disabled state and label visibility', async () => {
    const { el, manager } = mountEditor(
      { type: 'button', label: '可图标化', icon: 'fa fa-check', loadingOn: '1 === 2' },
    )
    await flush()
    const m = manager()
    expect(m.schema.loading).toBeUndefined()
    expect(canvasButton(el).querySelector('.animate-spin')).toBeNull()

    await setText(textInput(el, 'loadingOn'), '1 === 1')
    expect(m.schema.loadingOn).toBe('1 === 1')
    expect(canvasButton(el).querySelector('.animate-spin')).toBeTruthy()
    expect(canvasButton(el).disabled).toBe(true)

    switchInput(el, 'loading').click()
    await flush()
    expect(m.schema.loading).toBe(true)
    switchInput(el, 'loading').click()
    await flush()
    expect(m.schema.loading).toBe(false)
    expect(canvasButton(el).querySelector('.animate-spin')).toBeNull()

    expect(canvasButton(el).textContent).toContain('可图标化')
    switchInput(el, 'iconOnly').click()
    await flush()
    expect(m.schema.iconOnly).toBe(true)
    expect(canvasButton(el).textContent).not.toContain('可图标化')
    m.undo()
    await flush()
    expect(m.schema.iconOnly).toBeUndefined()
    expect(canvasButton(el).textContent).toContain('可图标化')
  })

  it('writes blank/copyFormat auto controls and consumes them in real url jump and clipboard copy runtimes', async () => {
    const jumpTo = vi.fn()
    const { el, manager } = mountEditor({
      type: 'button',
      label: '外链复制',
      actionType: 'url',
      url: 'https://example.com/docs/${id}',
      copy: 'payload-${id}',
    })
    await flush()
    const m = manager()

    switchInput(el, 'blank').click()
    await flush()
    expect(m.schema.blank).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.blank).toBeUndefined()
    m.redo()
    await flush()
    expect(m.schema.blank).toBe(true)

    const jumpEnv = { ...createDefaultEnv({ parseLocation: false }), jumpTo }
    await runAction(m.schema, { env: jumpEnv, data: { id: 7 } } as Parameters<typeof runAction>[1])
    expect(jumpTo).toHaveBeenCalledTimes(1)
    expect(jumpTo.mock.calls[0]?.[0]).toBe('https://example.com/docs/7')
    expect(jumpTo.mock.calls[0]?.[1]).toMatchObject({ blank: true })

    const writeText = vi.fn(async () => undefined)
    const write = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText, write } })
    const prevClipboardItem = (globalThis as Record<string, unknown>).ClipboardItem
    ;(globalThis as Record<string, unknown>).ClipboardItem = class FakeClipboardItem {
      constructor(public items: unknown) {}
    }
    cleanups.push(() => {
      ;(globalThis as Record<string, unknown>).ClipboardItem = prevClipboardItem
    })

    await runAction({ ...m.schema, actionType: 'copy' }, { env: jumpEnv, data: { id: 7 } } as Parameters<typeof runAction>[1])
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(write).not.toHaveBeenCalled()

    await setText(textInput(el, 'copyFormat'), 'text/html')
    expect(m.schema.copyFormat).toBe('text/html')
    await runAction({ ...m.schema, actionType: 'copy' }, { env: jumpEnv, data: { id: 7 } } as Parameters<typeof runAction>[1])
    expect(write).toHaveBeenCalledTimes(1)

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'copyFormat')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.copyFormat).toBe('text/html')
  })

  it('writes title fallback string and routes object title to readonly without stringifying', async () => {
    const { el, manager } = mountEditor({ type: 'button', title: '回退标题' })
    await flush()
    const m = manager()
    expect(canvasButton(el).textContent).toContain('回退标题')
    await setText(textInput(el, 'title'), '新回退标题')
    expect(m.schema.title).toBe('新回退标题')
    expect(canvasButton(el).textContent).toContain('新回退标题')
    m.undo()
    await flush()
    expect(m.schema.title).toBe('回退标题')

    const objTitle = { type: 'tpl', tpl: 'ObjectTitleRaw' }
    const objEditor = mountEditor({ type: 'button', label: '有标题', title: objTitle })
    await flush()
    const om = objEditor.manager()
    expect(fieldItems(objEditor.el, 'title')).toHaveLength(0)
    const readonly = objEditor.el.querySelectorAll<HTMLElement>('[data-contract-readonly][data-field-name="title"]')
    expect(readonly).toHaveLength(1)
    expect(readonly[0].textContent).not.toContain('ObjectTitleRaw')
    expect(cleanNodeSourceValue(om.schema.title)).toEqual(objTitle)
  })
})
