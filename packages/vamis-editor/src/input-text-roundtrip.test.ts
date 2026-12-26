// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import {
  INPUT_TEXT_ROUNDTRIP_A_PROPERTY_NAMES,
  type InputTextRoundtripVariant,
} from './input-text-roundtrip-fixtures'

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

interface Generation {
  VamisEditor: unknown
}

async function loadGeneration(mode: InputTextRoundtripVariant): Promise<Generation> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./input-text-roundtrip-fixtures')
    return {
      ...actual,
      ...fixtures.createInputTextRoundtripContracts(mode, actual.createComponentContractQuery),
    }
  })
  await import('@maxid-open/vamis')
  const { default: VamisEditor } = await import('./VamisEditor.vue')
  return { VamisEditor }
}

const mountedCleanups: Array<() => void> = []

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

async function unmountAll() {
  while (mountedCleanups.length) mountedCleanups.pop()?.()
  await flush(3)
}

afterEach(async () => {
  await unmountAll()
  document.body.innerHTML = ''
  vi.doUnmock('@maxid-open/vamis/contracts')
})

async function mountEditor(gen: Generation, value: SchemaObject, vamisEnv: Record<string, unknown>) {
  await unmountAll()
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(gen.VamisEditor as never, {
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
  mountedCleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await flush()
  return { el, manager: () => exposed!.manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

async function setInputValue(el: HTMLElement, name: string, value: string) {
  const items = fieldItems(el, name)
  expect(items, `field ${name}`).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>('input')!
  expect(input).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchAppearance(el: HTMLElement, targetAppearance: boolean) {
  const labels = targetAppearance ? ['外观', 'Appearance'] : ['属性', 'Properties']
  const active = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || '') && b.classList.contains('text-primary'),
  )
  if (active) return
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${labels.join('/')}`).toBeTruthy()
  btn!.click()
  await flush()
}

describe('P-IT InputText contract A/B and B->A->B fidelity with unchanged editor code', () => {
  it('auto-surfaces B-only real fields and style regions from contract+locales alone, preserves all through A placeholder-only edit and restores in reopened B', async () => {
    const initial: SchemaObject = {
      type: 'input-text',
      id: 'it-ab-roundtrip',
      name: 'city',
      label: '业务输入标题',
      placeholder: '初始占位',
      inputControlClassName: 'keep-input-cls',
      nativeInputClassName: 'keep-native-cls',
      readOnly: false,
      maxLength: 18,
      themeCss: {
        inputControlClassName: { 'font-size:default': '16px', unknownKeep: { nested: 'KEEP-IC' } },
        labelClassName: { 'font-size:default': '13px', unknownLabelToken: { a: 1 } },
        addOnClassName: { 'font-size:default': '12px' },
        unknownRegionKeep: { color: 'rgb(1,2,3)' },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '1px' }, '.unknown-keep': { color: 'rgb(3,4,5)' } },
      unknownCustomInputField: { list: [1, false, null], text: 'KEEP-IT' },
      onEvent: {
        focus: { actions: [{ actionType: 'toast', msg: 'IT-FOCUS:${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'IT-CHANGE:${event.data.value}' }] },
        bizCustomInputEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const notifyB1 = vi.fn()
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN', notify: notifyB1 }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('input-text')!).toHaveLength(64)
    expect(mB1.getPluginProperties('input-password')!).toHaveLength(65)
    expect(mB1.getPluginStyles('input-text')!.map((s) => s.className)).toEqual([
      'inputControlClassName',
      'labelClassName',
      'addOnClassName',
    ])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)
    expect(fieldItems(b1.el, 'inputControlClassName')).toHaveLength(1)
    expect(fieldItems(b1.el, 'nativeInputClassName')).toHaveLength(1)
    await switchAppearance(b1.el, true)
    for (const cn of ['inputControlClassName', 'labelClassName', 'addOnClassName']) {
      expect(b1.el.querySelectorAll(`.vamis-theme-base-fields[data-classname="${cn}"]`)).toHaveLength(1)
    }
    await switchAppearance(b1.el, false)

    await setInputValue(b1.el, 'inputControlClassName', 'new-input-cls')
    expect(mB1.schema.inputControlClassName).toBe('new-input-cls')
    const canvasWrap = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-text-control__input')!
    expect(canvasWrap().classList.contains('new-input-cls')).toBe(true)
    mB1.undo()
    await flush()
    expect(mB1.schema.inputControlClassName).toBe('keep-input-cls')
    mB1.redo()
    await flush()
    expect(mB1.schema.inputControlClassName).toBe('new-input-cls')

    const beforeB1Events = JSON.stringify(mB1.value)
    b1.el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-text-control__native')!
      .dispatchEvent(new FocusEvent('focus'))
    await vi.waitFor(() => expect(notifyB1.mock.calls.filter((c) => String(c[1]).startsWith('IT-FOCUS:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB1.mock.calls.find((c) => String(c[1]).startsWith('IT-FOCUS:'))?.[1])).toBe('IT-FOCUS:focus')
    expect(JSON.stringify(mB1.value)).toBe(beforeB1Events)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('input-text')!.map((p) => p.name)).toHaveLength(INPUT_TEXT_ROUNDTRIP_A_PROPERTY_NAMES.filter((n) => n !== 'revealPassword').length)
    expect(mA.getPluginStyles('input-text')!.map((s) => s.className)).toEqual(['inputControlClassName'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'inputControlClassName')).toHaveLength(0)
    expect(fieldItems(editorA.el, 'nativeInputClassName')).toHaveLength(0)
    await switchAppearance(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="labelClassName"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="addOnClassName"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="inputControlClassName"]')).toHaveLength(1)
    await switchAppearance(editorA.el, false)

    await setInputValue(editorA.el, 'placeholder', 'A降级只改占位')
    const expectedAfterA: SchemaObject = { ...exportedB1, placeholder: 'A降级只改占位' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.value.themeCss).toEqual(exportedB1.themeCss)
    expect(mA.value.wrapperCustomStyle).toEqual(exportedB1.wrapperCustomStyle)

    mA.undo()
    await flush()
    expect(mA.value).toEqual(exportedB1)
    mA.redo()
    await flush()
    expect(mA.value).toEqual(expectedAfterA)

    const exportedA = JSON.parse(JSON.stringify(mA.value)) as SchemaObject
    const genB2 = await loadGeneration('B')
    const notifyB2 = vi.fn()
    const b2 = await mountEditor(genB2, exportedA, reactive({ locale: 'zh-CN', notify: notifyB2 }))
    const mB2 = b2.manager()
    expect(mB2.value).toEqual(expectedAfterA)
    expect(mB2.canUndo).toBe(false)
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getStyleContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'inputControlClassName')).toHaveLength(1)
    expect(fieldItems(b2.el, 'nativeInputClassName')).toHaveLength(1)
    expect(fieldItems(b2.el, 'placeholder')[0].querySelector<HTMLInputElement>('input')!.value).toBe('A降级只改占位')
    await switchAppearance(b2.el, true)
    expect(b2.el.querySelectorAll('.vamis-theme-base-fields[data-classname="labelClassName"]')).toHaveLength(1)
    expect(b2.el.querySelectorAll('.vamis-theme-base-fields[data-classname="addOnClassName"]')).toHaveLength(1)
    await switchAppearance(b2.el, false)
    expect(b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-text-control__input')!.classList.contains('new-input-cls')).toBe(true)

    b2.el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-text-control__native')!
      .dispatchEvent(new FocusEvent('focus'))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('IT-FOCUS:')).length).toBe(1), { timeout: 3000 })
  }, 60000)
})
