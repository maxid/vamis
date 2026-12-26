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
  excludeProps: ['buttonType'],
  excludeEvents: ['mouseenter'],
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
      ...fixtures.buildBl01ContractMock(actual, 'pagination', variant, A_FILTER),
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
  expect(items).toHaveLength(1)
  items[0].querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const target = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => (o.textContent || '').trim() === optionLabel)
  expect(target, `option ${optionLabel}`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

describe('B-L02 pagination contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds buttonType auto select and mouseenter event in B only without panel code change, preserves buttonType:text and unknown/complex fields through A mode-only edit, and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'pagination',
      mode: 'normal',
      size: 'md',
      perPage: 10,
      total: 100,
      layout: ['pager', 'total'],
      activePage: 1,
      maxButtons: 7,
      mobileUI: false,
      buttonType: 'icon',
      themeCss: { unknownPgTheme: { fontSize: '17px' } },
      wrapperCustomStyle: { '.keep-pg-rt': { letterSpacing: '2px' } },
      unknownPgField: { list: [0, false, '', null] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-PG-ENTER|${event.context.nativeEvent.type}' }] },
        bizPgRtEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-PG-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('pagination')).toHaveLength(19)
    expect(mB1.getPluginProperties('pagination')?.map((p) => p.name)).toEqual([
      'mode', 'size', 'perPage', 'total', 'lastPage', 'activePage', 'value', 'showPerPage', 'showPageInput', 'hasNext',
      'layout', 'perPageAvailable', 'disabled', 'mobileUI', 'maxButtons', 'ellipsisPageGap', 'name', 'popOverContainerSelector', 'buttonType',
    ])
    expect(mB1.getPluginStyles('pagination')).toEqual([])
    expect(mB1.getPluginEvents('pagination')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])

    const pgBox = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    expect(pgBox().getAttribute('data-button-type')).toBe('icon')
    await chooseSelect(b1.el, 'buttonType', '文字按钮')
    expect(mB1.schema.buttonType).toBe('text')
    expect(pgBox().getAttribute('data-button-type')).toBe('text')
    expect(pgBox().querySelector('li[data-pager="prev"] span span')?.textContent?.trim()).toBe('上一页')
    mB1.undo()
    await flush()
    expect(mB1.schema.buttonType).toBe('icon')
    expect(pgBox().getAttribute('data-button-type')).toBe('icon')
    mB1.redo()
    await flush()
    expect(mB1.schema.buttonType).toBe('text')

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('pagination')).toHaveLength(18)
    expect(mA.getPluginProperties('pagination')?.map((p) => p.name)).not.toContain('buttonType')
    expect(mA.getPluginEvents('pagination')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseleave'])
    expect(mA.getPluginStyles('pagination')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'buttonType')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-contract-readonly][data-field-name="buttonType"]')).toBeNull()
    const pgBoxA = () => editorA.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    expect(pgBoxA().getAttribute('data-button-type')).toBe('text')

    await chooseSelect(editorA.el, 'mode', '简约分页')
    const expectedAfterA: SchemaObject = { ...exportedB1, mode: 'simple' }
    expect(mA.schema.mode).toBe('simple')
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(pgBoxA().getAttribute('data-mode')).toBe('simple')
    expect(pgBoxA().getAttribute('data-button-type')).toBe('text')
    expect(mA.schema.mobileUI).toBe(false)
    expect(cleanNodeSourceValue(mA.schema.layout)).toEqual(['pager', 'total'])
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownPgField)).toEqual(initial.unknownPgField)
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
    expect(mB2.getPluginProperties('pagination')).toHaveLength(19)
    expect(mB2.getPluginEvents('pagination')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'buttonType')).toHaveLength(1)
    const boxB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    expect(boxB2.getAttribute('data-mode')).toBe('simple')
    expect(boxB2.getAttribute('data-button-type')).toBe('text')

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'RT-PG-ENTER|mouseenter').length).toBe(1), { timeout: 5000 })
    expect(JSON.parse(JSON.stringify(mB2.value))).toEqual(expectedAfterA)
  }, 90000)
})
