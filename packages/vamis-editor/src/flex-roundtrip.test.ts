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
  excludeProps: ['alignContent'],
  excludeOptionValues: { justify: ['space-evenly'] },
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
      ...fixtures.buildBl01ContractMock(actual, 'flex', variant, A_FILTER),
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
  const trigger = items[0].querySelector<HTMLElement>('.vamis-select__input')!
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((o) => (o.textContent || '').trim() === optionLabel)
  expect(target, `option ${optionLabel} in [${options.map((o) => o.textContent?.trim()).join(',')}]`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

describe('B-L01 Flex contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds alignContent and justify space-evenly option in B from contract alone, preserves them and unknown/complex fields through A direction-only edit and undo/redo, and restores in B2 with real mouseenter toast', async () => {
    const initial: SchemaObject = {
      type: 'flex',
      id: 'f-rt-1',
      direction: 'column',
      items: [{ type: 'tpl', tpl: 'Flex保留项一' }, { type: 'button', label: '保留按钮' }],
      mobile: { direction: 'column', justify: 'flex-end' },
      themeCss: {
        baseControlClassName: { 'font:default': { fontSize: '16px' } },
        unknownFlexTheme: { 'fontSize:default': '19px', keepToken: { a: 1 } },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '3px' }, '.keep-flex-sel': { 'margin-top': '4px' } },
      unknownFlexField: { arr: [1, false, null] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-FLEX-ENTER:${event.context.nativeEvent.type}' }] },
        bizFlexRtEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-FLEX-KEEP' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('flex')).toHaveLength(7)
    expect(mB1.getPluginProperties('flex')?.map((p) => p.name)).toEqual([
      'direction',
      'justify',
      'alignItems',
      'items',
      'body',
      'mobile',
      'alignContent',
    ])
    expect(mB1.getPluginStyles('flex')).toHaveLength(1)
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)
    expect(mB1.getPluginProperties('flex')?.find((p) => p.name === 'justify')?.options?.map((o) => o.value)).toContain('space-evenly')

    expect(fieldItems(b1.el, 'alignContent')).toHaveLength(1)
    await chooseSelect(b1.el, 'alignContent', '两端对齐')
    expect(mB1.schema.alignContent).toBe('space-between')
    const innerFlex = () => b1.el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="flex-direction"]')!
    expect(innerFlex().style.alignContent).toBe('space-between')
    mB1.undo()
    await flush()
    expect('alignContent' in mB1.schema).toBe(false)
    expect(innerFlex().style.alignContent).toBe('center')
    mB1.redo()
    await flush()
    expect(mB1.schema.alignContent).toBe('space-between')

    await chooseSelect(b1.el, 'justify', '等距分布')
    expect(mB1.schema.justify).toBe('space-evenly')
    expect(innerFlex().style.justifyContent).toBe('space-evenly')

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('flex')).toHaveLength(6)
    expect(mA.getPluginProperties('flex')?.map((p) => p.name)).toEqual(['direction', 'justify', 'alignItems', 'items', 'body', 'mobile'])
    expect(mA.getPluginProperties('flex')?.find((p) => p.name === 'justify')?.options?.map((o) => o.value)).not.toContain('space-evenly')
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'alignContent')).toHaveLength(0)

    await chooseSelect(editorA.el, 'direction', '横向')
    const expectedAfterA: SchemaObject = { ...exportedB1, direction: 'row' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.alignContent).toBe('space-between')
    expect(mA.schema.justify).toBe('space-evenly')
    expect(cleanNodeSourceValue(mA.schema.mobile)).toEqual(initial.mobile)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownFlexField)).toEqual(initial.unknownFlexField)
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
    expect(fieldItems(b2.el, 'alignContent')).toHaveLength(1)
    expect(fieldItems(b2.el, 'alignContent')[0].textContent).toContain('两端对齐')
    expect(fieldItems(b2.el, 'justify')[0].textContent).toContain('等距分布')
    const flexB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="flex-direction"]')!
    expect(flexB2.style.alignContent).toBe('space-between')
    expect(flexB2.style.justifyContent).toBe('space-evenly')
    expect(flexB2.style.flexDirection).toBe('row')

    const hostNode = flexB2.closest<HTMLElement>('.vamis-node')!
    hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-FLEX-ENTER:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-FLEX-ENTER:mouseenter')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
