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
  excludeProps: ['enableFieldSetStyle'],
  excludeEvents: ['mouseenter'],
  excludeOptionValues: { expandIconPosition: ['right'] },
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
      ...fixtures.buildBl01ContractMock(actual, 'collapse-group', variant, A_FILTER),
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

describe('B-L02 collapse-group contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds mouseenter event plus enableFieldSetStyle and right enum value in B only, preserves all through A accordion-only edit and undo/redo, and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'collapse-group',
      activeKey: ['a'],
      accordion: false,
      expandIconPosition: 'right',
      body: [
        { type: 'collapse', key: 'a', title: 'RT子甲', body: [{ type: 'tpl', tpl: 'RT甲内容' }] },
        { type: 'collapse', key: 'b', title: 'RT子乙', body: [{ type: 'tpl', tpl: 'RT乙内容' }] },
      ],
      themeCss: { unknownGTheme: { fontSize: '20px' } },
      wrapperCustomStyle: { '.keep-g-rt': { margin: '2px' } },
      unknownGroupField: { nested: [0, false, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-G-ENTER|${event.context.nativeEvent.type}' }] },
        bizGroupEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-G-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('collapse-group')).toHaveLength(7)
    expect(mB1.getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPluginStyles('collapse-group')).toEqual([])
    expect(mB1.getPluginProperties('collapse-group')?.find((p) => p.name === 'expandIconPosition')?.options?.map((o) => o.value)).toEqual(['left', 'right'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])

    const fsSwitch = fieldItems(b1.el, 'enableFieldSetStyle')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(fsSwitch.checked).toBe(true)
    expect('enableFieldSetStyle' in mB1.schema).toBe(false)
    fsSwitch.click()
    await flush()
    expect(mB1.schema.enableFieldSetStyle).toBe(false)
    mB1.undo()
    await flush()
    expect('enableFieldSetStyle' in mB1.schema).toBe(false)
    fsSwitch.click()
    await flush()
    expect(mB1.schema.enableFieldSetStyle).toBe(false)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    expect(exportedB1).toMatchObject({ enableFieldSetStyle: false, expandIconPosition: 'right' })

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('collapse-group')).toHaveLength(6)
    expect(mA.getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseleave'])
    expect(mA.getPluginStyles('collapse-group')).toEqual([])
    expect(mA.getPluginProperties('collapse-group')?.find((p) => p.name === 'expandIconPosition')?.options?.map((o) => o.value)).toEqual(['left'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'enableFieldSetStyle')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-contract-readonly][data-field-name="enableFieldSetStyle"]')).toBeNull()

    const accSw = fieldItems(editorA.el, 'accordion')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(accSw.checked).toBe(false)
    accSw.click()
    await flush()

    const expectedAfterA: SchemaObject = { ...exportedB1, accordion: true }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(mA.schema.enableFieldSetStyle).toBe(false)
    expect(mA.schema.expandIconPosition).toBe('right')
    expect(cleanNodeSourceValue(mA.schema.activeKey)).toEqual(['a'])
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(initial.body)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownGroupField)).toEqual(initial.unknownGroupField)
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
    expect(mB2.getPluginProperties('collapse-group')).toHaveLength(7)
    expect(mB2.getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPluginProperties('collapse-group')?.find((p) => p.name === 'expandIconPosition')?.options?.map((o) => o.value)).toEqual(['left', 'right'])
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'enableFieldSetStyle')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!.checked).toBe(false)

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'RT-G-ENTER|mouseenter').length).toBe(1), { timeout: 5000 })
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
