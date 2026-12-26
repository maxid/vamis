// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'
import type { EditorProps } from './types'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function blockFormItem(el: HTMLElement): HTMLElement {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="block"]')
  expect(items).toHaveLength(1)
  return items[0]
}

function blockInput(el: HTMLElement): HTMLInputElement {
  return blockFormItem(el).querySelector<HTMLInputElement>('input.vamis-switch__input')!
}

function blockLabelText(el: HTMLElement): string {
  const item = blockFormItem(el)
  return (item.querySelector('.vamis-form-item__label')?.textContent || item.textContent || '').trim()
}

function canvasButtonNodes(el: HTMLElement): { wrapper: HTMLElement; button: HTMLElement } {
  const canvas = el.querySelector<HTMLElement>('[data-editor-canvas]')!
  const wrapper = canvas.querySelector<HTMLElement>('[data-vamis-action]')!
  const button = wrapper.querySelector<HTMLElement>('button[data-slot="button"]') || wrapper.querySelector<HTMLElement>('button')!
  expect(wrapper).toBeTruthy()
  expect(button).toBeTruthy()
  return { wrapper, button }
}

function expectCanvasBlock(el: HTMLElement, on: boolean) {
  const { wrapper, button } = canvasButtonNodes(el)
  expect(wrapper.classList.contains('w-full')).toBe(on)
  expect(button.classList.contains('w-full')).toBe(on)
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

describe('Button block property contract on real VamisEditor and Action runtime', () => {
  it('shows default hint without writing Schema, writes true/false via switch, updates canvas layout and undo/redo and locale labels', async () => {
    const initial: SchemaObject = { type: 'button', label: '业务按钮', level: 'primary' }
    const initialSnapshot = JSON.stringify(initial)
    const vamisEnv = reactive<Record<string, unknown>>({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(initial, { vamisEnv, onChange })
    await flush()

    const m = manager()
    expect(m.activeNode?.type).toBe('button')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'block')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(JSON.stringify(initial)).toBe(initialSnapshot)
    expect(blockInput(el).checked).toBe(false)
    expect(blockLabelText(el)).toContain('块状显示')
    expect(blockLabelText(el)).not.toContain('Action.property.block')
    expectCanvasBlock(el, false)

    blockInput(el).click()
    await flush()
    expect(m.schema.block).toBe(true)
    expect(m.schema.label).toBe('业务按钮')
    expect(m.schema.level).toBe('primary')
    expect(blockInput(el).checked).toBe(true)
    expectCanvasBlock(el, true)

    blockInput(el).click()
    await flush()
    expect(m.schema.block).toBe(false)
    expect(blockInput(el).checked).toBe(false)
    expectCanvasBlock(el, false)

    m.undo()
    await flush()
    expect(m.schema.block).toBe(true)
    expect(blockInput(el).checked).toBe(true)
    expectCanvasBlock(el, true)

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'block')).toBe(false)
    expect(blockInput(el).checked).toBe(false)
    expectCanvasBlock(el, false)

    m.redo()
    await flush()
    expect(m.schema.block).toBe(true)
    expect(blockInput(el).checked).toBe(true)
    expectCanvasBlock(el, true)

    const groupBefore = blockFormItem(el).closest('.vamis-collapse')
    const changesBeforeLocale = onChange.mock.calls.length
    vamisEnv.locale = 'en-US'
    await flush()

    expect(blockLabelText(el)).toContain('Block')
    expect(blockFormItem(el).closest('.vamis-collapse')).toBe(groupBefore)
    expect(m.schema.block).toBe(true)
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'Action.property.block')).toBe(false)
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    expectCanvasBlock(el, true)

    vamisEnv.locale = 'en'
    await flush()
    expect(blockLabelText(el)).toContain('Block')

    vamisEnv.translate = (str: string) => (str === 'Action.property.block' ? '宿主Block' : makeTranslator('en-US')(str))
    await flush()
    expect(blockLabelText(el)).toContain('宿主Block')
    expect(m.schema.block).toBe(true)

    vamisEnv.translate = undefined
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(blockLabelText(el)).toContain('块状显示')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'block')).toBe(false)
    expect(m.canUndo).toBe(false)
  })

  it('keeps explicit block:false unchanged on open and restores false (not missing) on undo', async () => {
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: 'B2', block: false }, { onChange })
    await flush()

    const m = manager()
    expect(m.schema.block).toBe(false)
    expect(blockInput(el).checked).toBe(false)
    expectCanvasBlock(el, false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    blockInput(el).click()
    await flush()
    expect(m.schema.block).toBe(true)
    expectCanvasBlock(el, true)

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'block')).toBe(true)
    expect(m.schema.block).toBe(false)
    expect(blockInput(el).checked).toBe(false)
    expectCanvasBlock(el, false)
  })
})
