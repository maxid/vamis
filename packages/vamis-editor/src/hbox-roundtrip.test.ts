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
  excludeProps: ['valign'],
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
      ...fixtures.buildBl01ContractMock(actual, 'hbox', variant, A_FILTER),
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

async function chooseSelect(el: HTMLElement, name: string, optionLabel: string) {
  const items = fieldItems(el, name)
  expect(items, `select field ${name}`).toHaveLength(1)
  items[0].querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((o) => (o.textContent || '').trim() === optionLabel)
  expect(target, `option ${optionLabel}`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

describe('B-L01 HBox contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds auto valign select in B from contract alone (absent in A), preserves valign/columns/subFormHorizontal/unmounted style keys and unknown fields through A gap edit and undo/redo, and restores in B2 with mouseenter toast', async () => {
    const columns = [
      { width: 160, columnClassName: 'hbox-keep-col', body: [{ type: 'tpl', tpl: 'HBox保留列' }] },
      { body: [{ type: 'tpl', tpl: 'HBox第二列' }] },
    ]
    const subFormHorizontal = { label: { width: 88 }, input: { width: 'auto' } }
    const initial: SchemaObject = {
      type: 'hbox',
      gap: 'md',
      columns,
      subFormHorizontal,
      themeCss: { unknownHboxTheme: { 'fontSize:default': '18px', keep: { z: 1 } } },
      wrapperCustomStyle: { root: { 'letter-spacing': '2px' }, '.keep-hbox-css': { 'padding-left': '5px' } },
      unknownHBoxField: { list: [0, false, null, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-HBOX:${event.context.nativeEvent.type}' }] },
        bizHBoxRtEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-HBOX' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('hbox')).toHaveLength(7)
    expect(mB1.getPluginProperties('hbox')?.map((p) => p.name)).toEqual([
      'gap',
      'align',
      'columns',
      'body',
      'subFormHorizontal',
      'subFormMode',
      'valign',
    ])
    expect(mB1.getPluginStyles('hbox')).toEqual([])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    const root = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-hbox]')!
    expect(root().hasAttribute('data-valign')).toBe(false)
    expect(fieldItems(b1.el, 'valign')).toHaveLength(1)
    await chooseSelect(b1.el, 'valign', '底部')
    expect(mB1.schema.valign).toBe('bottom')
    expect(root().getAttribute('data-valign')).toBe('bottom')
    mB1.undo()
    await flush()
    expect('valign' in mB1.schema).toBe(false)
    expect(root().hasAttribute('data-valign')).toBe(false)
    mB1.redo()
    await flush()
    expect(mB1.schema.valign).toBe('bottom')

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('hbox')).toHaveLength(6)
    expect(mA.getPluginProperties('hbox')?.map((p) => p.name)).toEqual([
      'gap',
      'align',
      'columns',
      'body',
      'subFormHorizontal',
      'subFormMode',
    ])
    expect(mA.getPluginStyles('hbox')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'valign')).toHaveLength(0)

    await chooseSelect(editorA.el, 'gap', '极小')
    const expectedAfterA: SchemaObject = { ...exportedB1, gap: 'xs' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.valign).toBe('bottom')
    expect(cleanNodeSourceValue(mA.schema.columns)).toEqual(columns)
    expect(cleanNodeSourceValue(mA.schema.subFormHorizontal)).toEqual(subFormHorizontal)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownHBoxField)).toEqual(initial.unknownHBoxField)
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
    expect(fieldItems(b2.el, 'valign')).toHaveLength(1)
    expect(fieldItems(b2.el, 'valign')[0].textContent).toContain('底部')
    const rootB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-hbox]')!
    expect(rootB2.getAttribute('data-valign')).toBe('bottom')
    expect(rootB2.getAttribute('data-gap')).toBe('xs')
    expect(b2.el.querySelector('[data-editor-canvas] .hbox-keep-col')?.getAttribute('data-hbox-width')).toBe('custom')

    const hostNode = rootB2.closest<HTMLElement>('.vamis-node')!
    hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-HBOX:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-HBOX:mouseenter')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
