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
  excludeProps: ['unmountOnExit'],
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
      ...fixtures.buildBl01ContractMock(actual, 'portlet', variant, A_FILTER),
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

async function setDescInput(el: HTMLElement, value: string) {
  const input = el.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="description"] input')!
  expect(input).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

describe('B-L02 portlet contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds unmountOnExit auto switch driving real pane unmount in B, preserves it and unknown fields through A description-only edit and undo/redo, and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'portlet',
      tabsMode: 'line',
      description: 'RT栏目描述',
      activeKey: 't1',
      tabs: [
        { title: 'RT栏一', hash: 't1', body: [{ type: 'tpl', tpl: 'RT一正文' }] },
        { title: 'RT栏二', hash: 't2', body: [{ type: 'tpl', tpl: 'RT二正文' }] },
      ],
      themeCss: { unknownPortTheme: { fontSize: '16px' } },
      wrapperCustomStyle: { '.keep-port-rt': { padding: '3px' } },
      unknownPortField: { arr: [0, false, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-PO-ENTER|${event.context.nativeEvent.type}' }] },
        bizPortEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-PO-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('portlet')).toHaveLength(12)
    expect(mB1.getPluginStyles('portlet')).toEqual([])
    expect(mB1.getPluginEvents('portlet')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])

    expect(fieldItems(b1.el, 'unmountOnExit')).toHaveLength(1)
    const sw = fieldItems(b1.el, 'unmountOnExit')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(sw.checked).toBe(false)
    sw.click()
    await flush()
    expect(mB1.schema.unmountOnExit).toBe(true)
    const links = () => Array.from(b1.el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-portlet] .vamis-tabs__link'))
    expect(b1.el.querySelectorAll('[data-editor-canvas] [data-vamis-portlet] .vamis-tabs__pane')).toHaveLength(2)
    links()[1].click()
    await flush(8)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    const panesB1 = b1.el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-portlet] .vamis-tabs__pane')
    expect(panesB1).toHaveLength(1)
    expect(panesB1[0].textContent).toContain('RT二正文')

    mB1.undo()
    await flush()
    expect(mB1.schema.unmountOnExit).toBeUndefined()
    mB1.redo()
    await flush()
    expect(mB1.schema.unmountOnExit).toBe(true)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    expect(exportedB1).toMatchObject({ unmountOnExit: true })

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('portlet')).toHaveLength(11)
    expect(mA.getPluginProperties('portlet')?.map((p) => p.name)).not.toContain('unmountOnExit')
    expect(mA.getPluginEvents('portlet')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseleave'])
    expect(mA.getPluginStyles('portlet')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'unmountOnExit')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-contract-readonly][data-field-name="unmountOnExit"]')).toBeNull()

    await setDescInput(editorA.el, 'A降级描述修改')
    const expectedAfterA: SchemaObject = { ...exportedB1, description: 'A降级描述修改' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(mA.schema.unmountOnExit).toBe(true)
    expect(editorA.el.querySelector('[data-editor-canvas] [data-vamis-portlet-desc]')?.textContent?.trim()).toBe('A降级描述修改')
    expect(cleanNodeSourceValue(mA.schema.tabs)).toEqual(initial.tabs)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownPortField)).toEqual(initial.unknownPortField)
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
    expect(mB2.getPluginProperties('portlet')).toHaveLength(12)
    expect(mB2.getPluginEvents('portlet')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'unmountOnExit')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!.checked).toBe(true)
    expect(b2.el.querySelector('[data-editor-canvas] [data-vamis-portlet-desc]')?.textContent?.trim()).toBe('A降级描述修改')

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'RT-PO-ENTER|mouseenter').length).toBe(1), { timeout: 5000 })
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
