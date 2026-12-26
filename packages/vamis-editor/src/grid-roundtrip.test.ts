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
      ...fixtures.buildBl01ContractMock(actual, 'grid', variant, A_FILTER),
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

async function switchRightTab(el: HTMLElement, targetAppearance: boolean) {
  const labels = targetAppearance ? ['外观', 'Appearance'] : ['属性', 'Properties']
  const active = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || '') && b.classList.contains('text-primary'),
  )
  if (active) return
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn).toBeTruthy()
  btn!.click()
  await flush()
}

describe('B-L01 Grid contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds valign and child selector in B from contract alone, drops them in A without diagnostics, preserves all plus nested column themeCss/unknown theme/wrapperCustomStyle/onEvent through A gap edit and undo/redo, and restores in B2', async () => {
    const columns = [
      { id: 'col-r1', md: 6, body: [{ type: 'tpl', tpl: 'Grid保留列一' }], themeCss: { baseControlClassName: { 'font:default': { fontSize: '17px' } } } },
      { id: 'col-r2', md: 6, body: [{ type: 'tpl', tpl: 'Grid保留列二' }] },
    ]
    const initial: SchemaObject = {
      type: 'grid',
      id: 'g-rt-1',
      gap: 'sm',
      align: 'center',
      columns,
      themeCss: {
        baseControlClassName: { 'font:default': { fontSize: '15px' } },
        unknownGridTheme: { 'fontSize:default': '20px', extra: { k: 1 } },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '3px' }, '.unknown-grid-sel': { 'padding-left': '9px' } },
      unknownGridField: { nested: [false, 0, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-GRID-CLICK:${event.context.nativeEvent.type}' }] },
        bizGridRtEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-GRID-RT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('grid')).toHaveLength(5)
    expect(mB1.getPluginProperties('grid')?.map((p) => p.name)).toEqual(['gap', 'align', 'columns', 'body', 'valign'])
    expect(mB1.getPluginStyles('grid')).toHaveLength(1)
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'valign')).toHaveLength(1)
    await chooseSelect(b1.el, 'valign', '垂直居中')
    expect(mB1.schema.valign).toBe('middle')
    const gridRoot = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!
    expect(gridRoot().getAttribute('data-valign')).toBe('middle')
    mB1.undo()
    await flush()
    expect('valign' in mB1.schema).toBe(false)
    expect(gridRoot().hasAttribute('data-valign')).toBe(false)
    mB1.redo()
    await flush()
    expect(mB1.schema.valign).toBe('middle')

    await switchRightTab(b1.el, true)
    expect(b1.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(1)
    await switchRightTab(b1.el, false)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('grid')).toHaveLength(4)
    expect(mA.getPluginProperties('grid')?.map((p) => p.name)).toEqual(['gap', 'align', 'columns', 'body'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'valign')).toHaveLength(0)
    await switchRightTab(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')).toHaveLength(1)
    await switchRightTab(editorA.el, false)

    await chooseSelect(editorA.el, 'gap', '大')
    const expectedAfterA: SchemaObject = { ...exportedB1, gap: 'lg' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.valign).toBe('middle')
    expect(cleanNodeSourceValue(mA.schema.columns)).toEqual(columns)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownGridField)).toEqual(initial.unknownGridField)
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
    expect(fieldItems(b2.el, 'valign')[0].textContent).toContain('垂直居中')
    expect(fieldItems(b2.el, 'gap')[0].textContent).toContain('大')
    const gridB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!
    expect(gridB2.getAttribute('data-valign')).toBe('middle')
    expect(gridB2.getAttribute('data-gap')).toBe('lg')
    expect(b2.el.querySelector('[data-editor-canvas] [data-col="md6"]')?.classList.contains('baseControlClassName-col-r1')).toBe(true)

    const hostNode = gridB2.closest<HTMLElement>('.vamis-node')!
    hostNode.click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-GRID-CLICK:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-GRID-CLICK:click')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
