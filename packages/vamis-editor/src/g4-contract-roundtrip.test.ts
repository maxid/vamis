// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import type { G4RoundtripVariant } from './g4-contract-roundtrip-fixtures'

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

async function loadGeneration(mode: G4RoundtripVariant): Promise<Generation> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./g4-contract-roundtrip-fixtures')
    return {
      ...actual,
      ...fixtures.createG4RoundtripContracts(mode, actual.createComponentContractQuery),
    }
  })
  await import('@maxid-open/vamis')
  const { default: VamisEditor } = await import('./VamisEditor.vue')
  return { VamisEditor }
}

const mountedCleanups: Array<() => void> = []

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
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

describe('G4 shared fragment contract-only A/B and B->A->B fidelity with real VamisEditor', () => {
  it('surfaces B-only shared properties/enum option/style region from contract alone, preserves all plus unknown themeCss/wrapperCustomStyle/onEvent/complex body through A label-only edit and restores in reopened B', async () => {
    const initial: SchemaObject = {
      type: 'control',
      id: 'g4-ctrl-ab',
      name: 'itemPath',
      label: '原外壳标签',
      description: '保留描述内容',
      mode: 'row',
      size: 'lg',
      body: [{ type: 'tpl', tpl: '保留体一' }, { type: 'input-text', name: 'innerKeep' }],
      themeCss: {
        descriptionClassName: { 'font-size:default': '15px' },
        unknownCtrlTheme: { 'color:default': 'rgb(1,2,3)', extraToken: { keep: true } },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '2px' }, '.unknown-ctrl-sel': { 'padding-top': '5px' } },
      unknownCtrlField: { list: [0, false, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'CTRL-CLICK:${event.context.nativeEvent.type}' }] },
        bizCustomCtrlEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-CTRL-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const notifyB1 = vi.fn()
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN', notify: notifyB1 }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('control')).toHaveLength(37)
    expect(mB1.getPluginStyles('control')?.map((s) => s.className)).toEqual(['descriptionClassName'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)
    expect(fieldItems(b1.el, 'labelOverflow')).toHaveLength(1)
    expect(fieldItems(b1.el, 'size')).toHaveLength(1)
    const modeContractB = mB1.getPluginProperties('control')!.find((p) => p.name === 'mode')!
    expect(modeContractB.options?.map((o) => o.value)).toContain('row')
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-form-item--row')).toBeTruthy()

    await setInputValue(b1.el, 'labelOverflow', 'ellipsis')
    expect(mB1.schema.labelOverflow).toBe('ellipsis')
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-form-item__label')?.classList.contains('vamis-form-item__label--ellipsis')).toBe(true)
    mB1.undo()
    await flush()
    expect(mB1.schema.labelOverflow).toBeUndefined()
    mB1.redo()
    await flush()
    expect(mB1.schema.labelOverflow).toBe('ellipsis')

    await switchAppearance(b1.el, true)
    expect(b1.el.querySelectorAll('.vamis-theme-base-fields[data-classname="descriptionClassName"]')).toHaveLength(1)
    await switchAppearance(b1.el, false)

    const canvasHostB1 = b1.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!.closest<HTMLElement>('.vamis-node')!
    canvasHostB1.click()
    await vi.waitFor(() => expect(notifyB1.mock.calls.filter((c) => String(c[1]).startsWith('CTRL-CLICK:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB1.mock.calls.at(-1)?.[1])).toBe('CTRL-CLICK:click')

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('control')).toHaveLength(35)
    expect(mA.getPluginStyles('control')).toEqual([])
    expect(mA.getPluginProperties('control')!.find((p) => p.name === 'mode')?.options?.map((o) => o.value)).not.toContain('row')
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'labelOverflow')).toHaveLength(0)
    expect(fieldItems(editorA.el, 'size')).toHaveLength(0)
    await switchAppearance(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="descriptionClassName"]')).toHaveLength(0)
    await switchAppearance(editorA.el, false)
    expect(editorA.el.querySelector('[data-editor-canvas] .vamis-form-item--row')).toBeTruthy()

    await setInputValue(editorA.el, 'label', 'A降级只改标签')
    const expectedAfterA: SchemaObject = { ...exportedB1, label: 'A降级只改标签' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.value.themeCss).toEqual(exportedB1.themeCss)
    expect(mA.value.wrapperCustomStyle).toEqual(exportedB1.wrapperCustomStyle)
    expect(mA.value.body).toEqual(exportedB1.body)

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
    expect(fieldItems(b2.el, 'labelOverflow')).toHaveLength(1)
    expect(fieldItems(b2.el, 'labelOverflow')[0].querySelector<HTMLInputElement>('input')!.value).toBe('ellipsis')
    expect(fieldItems(b2.el, 'size')).toHaveLength(1)
    expect(b2.el.querySelector<HTMLInputElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="label"] input`)!.value).toBe('A降级只改标签')
    await switchAppearance(b2.el, true)
    expect(b2.el.querySelectorAll('.vamis-theme-base-fields[data-classname="descriptionClassName"]')).toHaveLength(1)
    await switchAppearance(b2.el, false)
    expect(b2.el.querySelector('[data-editor-canvas] .vamis-form-item--row')).toBeTruthy()
    expect(b2.el.querySelector('[data-editor-canvas] .vamis-form-item__label')?.classList.contains('vamis-form-item__label--ellipsis')).toBe(true)

    const canvasHostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!.closest<HTMLElement>('.vamis-node')!
    canvasHostB2.click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('CTRL-CLICK:')).length).toBe(1), { timeout: 3000 })
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
