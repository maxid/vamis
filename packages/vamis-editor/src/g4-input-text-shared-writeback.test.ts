// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => ({
    editor: { getValue: () => String(opts?.value ?? ''), setValue() {} },
    monaco: { editor: {} },
    dispose() {},
  })),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

async function switchTab(el: HTMLElement, labels: string[]) {
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${labels.join('/')}`).toBeTruthy()
  btn!.click()
  await flush()
}

describe('G4 InputText shared FormItem field writeback on real VamisEditor', () => {
  it('writes label/description/required/size/labelWidth via real panel controls to FormItem canvas with exact undo/redo without writing defaultValue hints or stringifying validations', async () => {
    const initial: SchemaObject = {
      type: 'input-text',
      id: 'it-g4-fi-wb',
      name: 'user',
      label: '原业务标签',
      description: '原业务描述',
      size: 'sm',
      labelWidth: '90px',
      required: false,
      validations: { isEmail: true, matchRegexp1: 'abc' },
      unknownKeep: { nested: [1, false, null] },
      themeCss: { descriptionClassName: { 'font-size:default': '13px' } },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))
    const el = document.createElement('div')
    document.body.appendChild(el)
    let exposed: { manager: EditorManager } | null = null
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => {
            exposed = instance as { manager: EditorManager } | null
          },
          value: JSON.parse(JSON.stringify(initial)),
          autoFocus: true,
          vamisEnv: reactive({ locale: 'zh-CN' }),
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()
    const m = exposed!.manager

    expect(m.value).toEqual(initialSnapshot)
    expect(m.canUndo).toBe(false)
    expect('joinValues' in m.schema).toBe(false)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="validations"]')).toHaveLength(1)
    expect(el.textContent).not.toContain('[object Object]')

    const single = (name: string) => {
      const items = Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
      expect(items, `panel field ${name}`).toHaveLength(1)
      return items[0]
    }
    const setInput = async (name: string, value: string) => {
      const input = single(name).querySelector<HTMLInputElement>('input')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()
    }
    const labelText = () => el.querySelector('[data-editor-canvas] .vamis-form-item__label-text')?.textContent
    const descText = () => el.querySelector('[data-editor-canvas] .vamis-form-description')?.textContent
    const labelEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item__label')!

    await setInput('label', '新表单标签')
    expect(labelText()).toBe('新表单标签')
    m.undo()
    await flush()
    expect(labelText()).toBe('原业务标签')
    m.redo()
    await flush()
    expect(labelText()).toBe('新表单标签')

    await setInput('description', '新描述内容')
    expect(descText()).toBe('新描述内容')
    m.undo()
    await flush()
    expect(descText()).toBe('原业务描述')

    const requiredSw = single('required').querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(requiredSw.checked).toBe(false)
    requiredSw.click()
    await flush()
    expect(m.schema.required).toBe(true)
    expect(el.querySelector('[data-editor-canvas] .vamis-form-item__star')).toBeTruthy()
    m.undo()
    await flush()
    expect(m.schema.required).toBe(false)
    expect(el.querySelector('[data-editor-canvas] .vamis-form-item__star')).toBeNull()

    await switchTab(el, ['外观', 'Appearance'])
    await setInput('labelWidth', '140px')
    expect(m.schema.labelWidth).toBe('140px')
    expect(labelEl().style.width).toBe('140px')
    m.undo()
    await flush()
    expect(m.schema.labelWidth).toBe('90px')
    expect(labelEl().style.width).toBe('90px')

    const sizeItem = single('size')
    sizeItem.querySelector<HTMLElement>('.vamis-select__input')!.click()
    await flush()
    const lgOption = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => o.textContent?.trim() === '大')
    expect(lgOption, 'lg option in size select').toBeTruthy()
    lgOption!.click()
    await flush()
    expect(m.schema.size).toBe('lg')
    expect(el.querySelector('[data-editor-canvas] .vamis-control--lg')).toBeTruthy()
    m.undo()
    await flush()
    expect(m.schema.size).toBe('sm')

    expect(cleanNodeSourceValue(m.schema)).toEqual({ ...initialSnapshot, label: '新表单标签' })
    expect('joinValues' in m.schema).toBe(false)
  }, 60000)
})
