// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { cleanNodeSourceValue } from './node-source'
import type { EditorManager } from './manager'
import type { Bl01VariantFilter } from './bl01-roundtrip-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const A_FILTER: Bl01VariantFilter = {
  excludeProps: ['wrapperBody'],
  excludeSelectors: { baseControlClassName: ['.vamis-node'] },
}

interface Generation {
  VamisEditor: unknown
}

async function loadGeneration(variant: 'A' | 'B'): Promise<Generation> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./bl01-roundtrip-fixtures')
    return {
      ...actual,
      ...fixtures.buildBl01ContractMock(actual, 'container', variant, A_FILTER),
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
  const input = items[0].querySelector<HTMLInputElement>('input:not(.vamis-switch__input)') || items[0].querySelector<HTMLInputElement>('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchRightTab(el: HTMLElement, targetAppearance: boolean) {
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

describe('B-L01 Container contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds wrapperBody property and child selector in B from contract alone, removes them in A while preserving all complex and unknown data through A wrapperComponent edit and undo/redo, and restores in reopened B', async () => {
    const initial: SchemaObject = {
      type: 'container',
      id: 'c-rt-1',
      wrapperComponent: 'article',
      body: [
        { type: 'tpl', tpl: '保留体一', className: 'keep-c' },
        { type: 'input-text', name: 'keepInner', label: '保留标签' },
      ],
      themeCss: {
        baseControlClassName: { 'font:default': { fontSize: '16px' } },
        unknownThemeRegion: { 'fontSize:default': '21px', extraToken: { keep: true } },
      },
      wrapperCustomStyle: {
        root: { 'letter-spacing': '2px' },
        '.unknown-wrap-sel': { 'padding-top': '7px' },
      },
      unknownContainerField: { nested: [0, false, '', null], map: { k: 'v' } },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-CLICK:${event.context.nativeEvent.type}' }] },
        bizCustomRtEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-RT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('container')).toHaveLength(4)
    expect(mB1.getPluginProperties('container')?.map((p) => p.name)).toEqual([
      'wrapperComponent',
      'body',
      'bodyClassName',
      'wrapperBody',
    ])
    expect(mB1.getPluginStyles('container')).toHaveLength(1)
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    const wbSwitch = fieldItems(b1.el, 'wrapperBody')[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')
    expect(wbSwitch, 'wrapperBody switch appears once via auto-collect in B').toBeTruthy()
    expect(wbSwitch!.checked).toBe(true)
    expect(mB1.schema.wrapperBody).toBeUndefined()
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-container-body')).toBeTruthy()

    wbSwitch!.click()
    await flush()
    expect(mB1.schema.wrapperBody).toBe(false)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-container-body')).toBeNull()
    mB1.undo()
    await flush()
    expect('wrapperBody' in mB1.schema).toBe(false)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-container-body')).toBeTruthy()
    mB1.redo()
    await flush()
    expect(mB1.schema.wrapperBody).toBe(false)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-container-body')).toBeNull()

    await switchRightTab(b1.el, true)
    expect(b1.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(1)
    expect(b1.el.querySelectorAll('.vamis-theme-base-fields[data-classname="baseControlClassName"]')).toHaveLength(1)
    await switchRightTab(b1.el, false)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('container')).toHaveLength(3)
    expect(mA.getPluginProperties('container')?.map((p) => p.name)).toEqual(['wrapperComponent', 'body', 'bodyClassName'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'wrapperBody')).toHaveLength(0)
    await switchRightTab(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')).toHaveLength(1)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="baseControlClassName"]')).toHaveLength(1)
    await switchRightTab(editorA.el, false)

    await setInputValue(editorA.el, 'wrapperComponent', 'main')
    const expectedAfterA: SchemaObject = { ...exportedB1, wrapperComponent: 'main' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema.wrapperBody)).toBe(false)
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(initial.body)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.onEvent)).toEqual(initial.onEvent)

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
    expect(fieldItems(b2.el, 'wrapperBody')).toHaveLength(1)
    expect(fieldItems(b2.el, 'wrapperBody')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!.checked).toBe(false)
    expect(fieldItems(b2.el, 'wrapperComponent')[0].querySelector<HTMLInputElement>('input')!.value).toBe('main')
    await switchRightTab(b2.el, true)
    expect(b2.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(1)
    await switchRightTab(b2.el, false)

    const hostNode = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostNode.click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-CLICK:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-CLICK:click')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
