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
  excludeProps: ['cols'],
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
      ...fixtures.buildBl01ContractMock(actual, 'grid-2d', variant, A_FILTER),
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

async function setInput(el: HTMLElement, name: string, value: string, selector = 'input') {
  const items = fieldItems(el, name)
  expect(items, `field ${name}`).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>(selector)
  expect(input, `input for ${name}`).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input!, value)
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

describe('B-L01 Grid2D contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds auto cols input-number in B from contract alone (absent in A), preserves cols 0 and all complex/unknown fields through A rowHeight edit and undo/redo, and restores in B2 with real click toast', async () => {
    const grids = [{ x: 1, y: 1, w: 2, h: 1, gridClassName: 'g2d-cell-keep', body: [{ type: 'tpl', tpl: 'G2D保留格子' }] }]
    const initial: SchemaObject = {
      type: 'grid-2d',
      gap: '10',
      rowHeight: '40',
      width: '500',
      grids,
      themeCss: { unknownG2DTheme: { 'fontSize:default': '18px', token: { x: 1 } } },
      wrapperCustomStyle: { root: { 'letter-spacing': '2px' }, '.keep-g2d-css': { 'margin-top': '6px' } },
      unknownG2DField: { list: [0, false, null, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-G2D:${event.context.nativeEvent.type}' }] },
        bizG2DEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-G2D' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('grid-2d')).toHaveLength(7)
    expect(mB1.getPluginProperties('grid-2d')?.map((p) => p.name)).toEqual([
      'gap',
      'rowHeight',
      'width',
      'gapRow',
      'grids',
      'rowGap',
      'cols',
    ])
    expect(mB1.getPluginStyles('grid-2d')).toEqual([])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)
    expect('cols' in mB1.schema).toBe(false)

    const gridRoot = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="grid-template-columns"]')!
    expect(gridRoot().style.gridTemplateColumns.split(' ')).toHaveLength(12)
    expect(fieldItems(b1.el, 'cols')).toHaveLength(1)
    await setInput(b1.el, 'cols', '8', 'input.vamis-number__native')
    expect(mB1.schema.cols).toBe(8)
    expect(gridRoot().style.gridTemplateColumns.split(' ')).toHaveLength(8)
    mB1.undo()
    await flush()
    expect('cols' in mB1.schema).toBe(false)
    expect(gridRoot().style.gridTemplateColumns.split(' ')).toHaveLength(12)
    mB1.redo()
    await flush()
    expect(mB1.schema.cols).toBe(8)

    await setInput(b1.el, 'cols', '0', 'input.vamis-number__native')
    expect(mB1.schema.cols).toBe(0)
    expect(gridRoot().style.gridTemplateColumns.split(' ')).toHaveLength(12)

    await setInput(b1.el, 'gap', '0')
    expect(mB1.schema.gap).toBe(0)
    mB1.undo()
    await flush()
    expect(mB1.schema.gap).toBe('10')

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    expect(exportedB1.cols).toBe(0)

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('grid-2d')).toHaveLength(6)
    expect(mA.getPluginProperties('grid-2d')?.map((p) => p.name)).toEqual([
      'gap',
      'rowHeight',
      'width',
      'gapRow',
      'grids',
      'rowGap',
    ])
    expect(mA.getPluginStyles('grid-2d')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'cols')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-editor-canvas] div[style*="grid-template-columns"]')!.getAttribute('style')).toContain('1fr 1fr 1fr')

    await setInput(editorA.el, 'rowHeight', '64px')
    const expectedAfterA: SchemaObject = { ...exportedB1, rowHeight: '64px' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.cols).toBe(0)
    expect(cleanNodeSourceValue(mA.schema.grids)).toEqual(grids)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownG2DField)).toEqual(initial.unknownG2DField)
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
    expect(fieldItems(b2.el, 'cols')).toHaveLength(1)
    expect(Number(fieldItems(b2.el, 'cols')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!.value)).toBe(0)
    expect(mB2.schema.cols).toBe(0)
    const gridB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="grid-template-columns"]')!
    expect(gridB2.style.gridTemplateRows).toContain('64px')
    expect(b2.el.querySelector('[data-editor-canvas] .g2d-cell-keep')?.textContent).toContain('G2D保留格子')

    const hostNode = gridB2.closest<HTMLElement>('.vamis-node')!
    hostNode.click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-G2D:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-G2D:click')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
