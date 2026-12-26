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
  excludeProps: ['ellipsisPageGap'],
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
      ...fixtures.buildBl01ContractMock(actual, 'pagination-wrapper', variant, A_FILTER),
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
  expect(target).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

describe('B-L02 pagination-wrapper contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds ellipsisPageGap auto property and mouseenter contract event in B only, preserves them and unknown/complex fields through A position-only edit and undo/redo, and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'pagination-wrapper',
      perPage: 2,
      position: 'top',
      inputName: 'rows',
      outputName: 'pageItems',
      ellipsisPageGap: 7,
      body: [{ type: 'tpl', tpl: 'RT行内容' }, { type: 'button', label: 'RT业务按钮' }],
      themeCss: { unknownPwTheme: { fontSize: '18px' } },
      wrapperCustomStyle: { '.keep-pw-rt': { padding: '2px' } },
      unknownPwRtField: { keep: [false, 0, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-PW-CLICK' }] },
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-PW-ENTER' }] },
        bizPwRtEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-PW-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('pagination-wrapper')).toHaveLength(9)
    expect(mB1.getPluginStyles('pagination-wrapper')).toEqual([])
    expect(mB1.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'ellipsisPageGap')).toHaveLength(1)
    const gapInput = fieldItems(b1.el, 'ellipsisPageGap')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(Number(gapInput.value)).toBe(7)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(gapInput, '9')
    gapInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(mB1.schema.ellipsisPageGap).toBe(9)
    mB1.undo()
    await flush()
    expect(mB1.schema.ellipsisPageGap).toBe(7)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    expect(exportedB1).toEqual(initialSnapshot)

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('pagination-wrapper')).toHaveLength(8)
    expect(mA.getPluginProperties('pagination-wrapper')?.map((p) => p.name)).not.toContain('ellipsisPageGap')
    expect(mA.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseleave'])
    expect(mA.getPluginStyles('pagination-wrapper')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'ellipsisPageGap')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-editor-canvas] [data-vamis-pagination-wrapper]')).toBeTruthy()

    await chooseSelect(editorA.el, 'position', '底部')
    const expectedAfterA: SchemaObject = { ...exportedB1, position: 'bottom' }
    expect(mA.schema.position).toBe('bottom')
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema.ellipsisPageGap)).toBe(7)
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(initial.body)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownPwRtField)).toEqual(initial.unknownPwRtField)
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
    expect(mB2.getPluginProperties('pagination-wrapper')).toHaveLength(9)
    expect(mB2.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'ellipsisPageGap')).toHaveLength(1)
    const gapB2 = fieldItems(b2.el, 'ellipsisPageGap')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(Number(gapB2.value)).toBe(7)
    const rootB2 = b2.el.querySelector('[data-editor-canvas] [data-vamis-pagination-wrapper]')!
    expect(rootB2.lastElementChild?.hasAttribute('data-vamis-pagination-wrapper-pager')).toBe(true)

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]) === 'RT-PW-ENTER').length).toBe(1), { timeout: 5000 })
    expect(notifyB2.mock.calls.filter((c) => String(c[1]) === 'RT-PW-ENTER')).toHaveLength(1)
    expect(JSON.parse(JSON.stringify(mB2.value))).toEqual(expectedAfterA)
  }, 90000)
})
