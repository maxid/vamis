// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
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
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

async function mountEditor(value: SchemaObject, vamisEnv: Record<string, unknown> = reactive({ locale: 'zh-CN' })) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value: JSON.parse(JSON.stringify(value)),
        autoFocus: true,
        vamisEnv,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await flush()
  return { el, manager: () => exposed!.manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

function singleField(el: HTMLElement, name: string): HTMLElement {
  const items = fieldItems(el, name)
  expect(items, `field ${name}`).toHaveLength(1)
  return items[0]
}

function switchInput(el: HTMLElement, name: string): HTMLInputElement {
  const input = singleField(el, name).querySelector<HTMLInputElement>('input.vamis-switch__input')
  expect(input, `switch ${name}`).toBeTruthy()
  return input!
}

async function setInput(el: HTMLElement, name: string, value: string, selector = 'input') {
  const input = singleField(el, name).querySelector<HTMLInputElement>(selector)!
  expect(input).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

describe('P-IT real VamisEditor InputText property writeback', () => {
  it('writes strings/booleans/numbers once through real controls with canvas sync, exact undo/redo and preserves false/0/empty/null/unknown enum/complex values and default hints', async () => {
    const initial: SchemaObject = {
      type: 'input-text',
      id: 'it-wb-1',
      name: 'city',
      label: '业务城市标签',
      placeholder: '原占位',
      clearable: false,
      maxLength: 8,
      borderMode: 'legacy-weird-mode',
      prefix: null,
      clearValueOnEmpty: false,
      options: [{ label: '选项甲', value: 'A' }],
      transform: { lowerCase: true },
      addOn: { label: '元', position: 'right' },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject
    const { el, manager } = await mountEditor(initial)
    const m = manager()

    expect(m.value).toEqual(initialSnapshot)
    expect(m.canUndo).toBe(false)
    expect(switchInput(el, 'trimContents').checked).toBe(true)
    expect('trimContents' in m.schema).toBe(false)
    expect(m.schema.trimContents).toBeUndefined()
    expect(m.schema.revealPassword).toBeUndefined()
    expect(fieldItems(el, 'revealPassword')).toHaveLength(0)
    expect(fieldItems(el, 'prefix')).toHaveLength(0)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="prefix"]')).toHaveLength(1)
    for (const f of ['options', 'transform', 'addOn']) {
      expect(el.querySelectorAll(`[data-contract-readonly][data-field-name="${f}"]`), `readonly card ${f}`).toHaveLength(1)
    }
    expect(el.textContent).not.toContain('[object Object]')

    await setInput(el, 'placeholder', '新占位提示')
    expect(m.schema.placeholder).toBe('新占位提示')
    expect(m.value).toEqual({ ...initialSnapshot, placeholder: '新占位提示' })
    const canvasInput = () => el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-text-control__native')!
    expect(canvasInput().placeholder).toBe('新占位提示')
    expect(m.canUndo).toBe(true)
    m.undo()
    await flush()
    expect(m.value).toEqual(initialSnapshot)
    m.redo()
    await flush()
    expect(m.value).toEqual({ ...initialSnapshot, placeholder: '新占位提示' })

    const clearableSw = switchInput(el, 'clearable')
    expect(clearableSw.checked).toBe(false)
    clearableSw.click()
    await flush()
    expect(m.schema.clearable).toBe(true)
    switchInput(el, 'clearable').click()
    await flush()
    expect(m.schema.clearable).toBe(false)
    m.undo()
    await flush()
    expect(m.schema.clearable).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.clearable).toBe(false)

    await setInput(el, 'maxLength', '0', 'input.vamis-number__native')
    expect(m.schema.maxLength).toBe(0)
    m.undo()
    await flush()
    expect(m.schema.maxLength).toBe(8)
    m.redo()
    await flush()
    expect(m.schema.maxLength).toBe(0)

    await setInput(el, 'suffix', '尾')
    expect(m.schema.suffix).toBe('尾')
    await setInput(el, 'suffix', '')
    expect(m.schema.suffix).toBe('')
    m.undo()
    await flush()
    expect(m.schema.suffix).toBe('尾')

    expect(m.schema.borderMode).toBe('legacy-weird-mode')
    expect(m.schema.prefix).toBeNull()
    expect(m.value.options).toEqual([{ label: '选项甲', value: 'A' }])
    expect(m.value.transform).toEqual({ lowerCase: true })
    expect(m.value.addOn).toEqual({ label: '元', position: 'right' })
    expect('trimContents' in m.schema).toBe(false)
  })
})


describe('P-IT real VamisEditor input-password revealPassword scenario field', () => {
  it('shows revealPassword once with dynamic true hint, toggles it false to hide canvas reveal button and restores via undo/redo', async () => {
    const initial: SchemaObject = { type: 'input-password', id: 'ip-wb-1', name: 'pwd', label: '密码' }
    const { el, manager } = await mountEditor(initial)
    const m = manager()

    expect(m.value).toEqual(initial)
    expect(m.canUndo).toBe(false)
    expect(fieldItems(el, 'revealPassword')).toHaveLength(1)
    expect(switchInput(el, 'revealPassword').checked).toBe(true)
    const revealBtn = () => el.querySelector<HTMLButtonElement>('[data-editor-canvas] .vamis-text-control__reveal')
    expect(revealBtn()).toBeTruthy()

    switchInput(el, 'revealPassword').click()
    await flush()
    expect(m.schema.revealPassword).toBe(false)
    expect(m.value.revealPassword).toBe(false)
    expect(revealBtn()).toBeNull()

    m.undo()
    await flush()
    expect('revealPassword' in m.value).toBe(false)
    expect(revealBtn()).toBeTruthy()

    m.redo()
    await flush()
    expect(m.value.revealPassword).toBe(false)
    expect(revealBtn()).toBeNull()

    switchInput(el, 'readOnly').click()
    await flush()
    expect(m.schema.readOnly).toBe(true)
    expect(el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-text-control__native')!.readOnly).toBe(true)
    m.undo()
    await flush()
    expect('readOnly' in m.value).toBe(false)
    expect(el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-text-control__native')!.readOnly).toBe(false)
  })
})
