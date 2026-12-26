// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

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

function labelFormItem(el: HTMLElement): HTMLElement {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="label"]')
  expect(items).toHaveLength(1)
  return items[0]
}

function labelInput(el: HTMLElement): HTMLInputElement {
  return labelFormItem(el).querySelector<HTMLInputElement>('input')!
}

function labelFieldTitle(el: HTMLElement): string {
  return (labelFormItem(el).querySelector('.vamis-form-item__label')?.textContent || '').trim()
}

function canvasLabelSpan(el: HTMLElement): HTMLSpanElement | null {
  const button = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action] button[data-slot="button"]')
  expect(button).toBeTruthy()
  return button!.querySelector<HTMLSpanElement>('span')
}

async function setInputValue(el: HTMLElement, value: string) {
  const input = labelInput(el)
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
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

describe('Button label property contract on real VamisEditor and Action runtime', () => {
  it('shows empty input for label:false without writing Schema and keeps false across locale switch and other-field edits', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: false, title: '不应显示的回退', level: 'primary' },
      { vamisEnv, onChange },
    )
    await flush()

    const m = manager()
    expect(labelFieldTitle(el)).toContain('按钮文案')
    expect(labelFieldTitle(el)).not.toContain('Action.property.label')
    expect(labelInput(el).value).toBe('')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(true)
    expect(m.schema.label).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasLabelSpan(el)).toBeNull()

    const schemaBeforeLocale = JSON.parse(JSON.stringify(m.value))
    vamisEnv.locale = 'en-US'
    await flush()
    expect(m.value).toEqual(schemaBeforeLocale)
    expect(labelFieldTitle(el)).toContain('Button text')
    expect(labelInput(el).value).toBe('')
    expect(m.schema.label).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    m.updateField(m.activeId, 'level', 'success')
    await flush()
    expect(m.value).toMatchObject({ label: false, level: 'success', title: '不应显示的回退' })
    expect(labelInput(el).value).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()
  })

  it('keeps missing label empty in input with title fallback on canvas and writes/restores string, empty string and missing via undo/redo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', title: '回退标题' }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    expect(labelInput(el).value).toBe('')
    expect(canvasLabelSpan(el)?.textContent).toBe('回退标题')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    await setInputValue(el, '第一段文案')
    expect(m.schema.label).toBe('第一段文案')
    expect(labelInput(el).value).toBe('第一段文案')
    expect(canvasLabelSpan(el)?.textContent).toBe('第一段文案')

    await setInputValue(el, '')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(true)
    expect(m.schema.label).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()

    m.undo()
    await flush()
    expect(m.schema.label).toBe('第一段文案')
    expect(labelInput(el).value).toBe('第一段文案')
    expect(canvasLabelSpan(el)?.textContent).toBe('第一段文案')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(false)
    expect(labelInput(el).value).toBe('')
    expect(canvasLabelSpan(el)?.textContent).toBe('回退标题')

    m.redo()
    await flush()
    expect(m.schema.label).toBe('第一段文案')
    m.redo()
    await flush()
    expect(m.schema.label).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()

    const changesBeforeLocale = onChange.mock.calls.length
    const schemaBeforeLocale = JSON.parse(JSON.stringify(m.value))
    vamisEnv.locale = 'en-US'
    await flush()
    expect(m.value).toEqual(schemaBeforeLocale)
    expect(labelFieldTitle(el)).toContain('Button text')
    expect(m.schema.label).toBe('')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(true)
    expect(canvasLabelSpan(el)).toBeNull()
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
  })

  it('keeps initial label empty string across open, locale switch and other-field edits while suppressing title fallback', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '', title: '空串时不应出现的回退' },
      { vamisEnv, onChange },
    )
    await flush()

    const m = manager()
    expect(m.schema.label).toBe('')
    expect(labelInput(el).value).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    vamisEnv.locale = 'en-US'
    await flush()
    expect(labelFieldTitle(el)).toContain('Button text')
    expect(m.schema.label).toBe('')

    m.updateField(m.activeId, 'level', 'warning')
    await flush()
    expect(m.value).toMatchObject({ label: '', level: 'warning' })
    expect(m.schema.label).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()
  })

  it('restores label:false business state on undo after replacing it with typed string and reapplies on redo', async () => {
    const { el, manager } = mountEditor({ type: 'button', label: false, title: '回退标题' })
    await flush()

    const m = manager()
    expect(m.schema.label).toBe(false)
    expect(labelInput(el).value).toBe('')

    await setInputValue(el, '临时文案')
    expect(m.schema.label).toBe('临时文案')
    expect(canvasLabelSpan(el)?.textContent).toBe('临时文案')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'label')).toBe(true)
    expect(m.schema.label).toBe(false)
    expect(labelInput(el).value).toBe('')
    expect(canvasLabelSpan(el)).toBeNull()

    m.redo()
    await flush()
    expect(m.schema.label).toBe('临时文案')
    expect(labelInput(el).value).toBe('临时文案')
    expect(canvasLabelSpan(el)?.textContent).toBe('临时文案')
  })

  it('edits raw template expression in panel while canvas renders evaluated label from data', async () => {
    const { el, manager } = mountEditor({
      type: 'page',
      data: { name: 'Ada' },
      body: [{ type: 'button', label: 'Hello ${name}' }],
    })
    await flush()

    const m = manager()
    m.setActivePath('body.0')
    await flush()
    expect(m.activeNode?.type).toBe('button')
    expect(labelInput(el).value).toBe('Hello ${name}')
    expect(canvasLabelSpan(el)?.textContent).toBe('Hello Ada')

    await setInputValue(el, 'Hi ${name}')
    expect(m.getSchema(m.activeNode!.id).label).toBe('Hi ${name}')
    expect(labelInput(el).value).toBe('Hi ${name}')
    expect(canvasLabelSpan(el)?.textContent).toBe('Hi Ada')
  })
})
