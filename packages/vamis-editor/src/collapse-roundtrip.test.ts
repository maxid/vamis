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
      ...fixtures.buildBl01ContractMock(actual, 'collapse', variant, A_FILTER),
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

async function toggleFieldSwitch(el: HTMLElement, name: string) {
  const sw = fieldItems(el, name)[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')
  expect(sw, `switch ${name}`).toBeTruthy()
  sw!.click()
  await flush()
}

describe('B-L02 collapse contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds unmountOnExit switch and mouseenter event in B only, preserves unmount state, key:0, right icon and unknown fields through A title-only edit and undo/redo, and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'collapse',
      title: 'RT折叠标题',
      body: [{ type: 'tpl', tpl: 'RT正文' }, { type: 'button', label: 'RT子按钮' }],
      active: true,
      key: 0,
      expandIconPosition: 'right',
      headingClassName: 'rt-heading-cls',
      themeCss: { unknownColTheme: { fontSize: '19px' } },
      wrapperCustomStyle: { '.keep-col-rt': { padding: '4px' } },
      unknownColField: { keep: [false, 0, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-COL-ENTER|${event.context.nativeEvent.type}' }] },
        bizColEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-COL-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('collapse')).toHaveLength(16)
    expect(mB1.getPluginStyles('collapse')).toEqual([])
    expect(mB1.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(['change', 'expand', 'collapse', 'click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])

    expect(fieldItems(b1.el, 'unmountOnExit')).toHaveLength(1)
    expect('unmountOnExit' in mB1.schema).toBe(false)
    await toggleFieldSwitch(b1.el, 'unmountOnExit')
    expect(mB1.schema.unmountOnExit).toBe(true)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeTruthy()

    await toggleFieldSwitch(b1.el, 'active')
    expect(mB1.schema.active).toBe(false)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-collapse__header')?.getAttribute('aria-expanded')).toBe('false')
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeNull()
    mB1.undo()
    await flush()
    expect(mB1.schema.active).toBe(true)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeTruthy()
    mB1.redo()
    await flush()
    expect(mB1.schema.active).toBe(false)
    expect(b1.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeNull()

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    expect(exportedB1).toMatchObject({ unmountOnExit: true, active: false })

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('collapse')).toHaveLength(15)
    expect(mA.getPluginProperties('collapse')?.map((p) => p.name)).not.toContain('unmountOnExit')
    expect(mA.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(['change', 'expand', 'collapse', 'click', 'mouseleave'])
    expect(mA.getPluginStyles('collapse')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'unmountOnExit')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-contract-readonly][data-field-name="unmountOnExit"]')).toBeNull()
    expect(editorA.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeNull()

    const titleInput = editorA.el.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="title"] input')!
    expect(titleInput).toBeTruthy()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(titleInput, 'A降级标题修改')
    titleInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    const expectedAfterA: SchemaObject = { ...exportedB1, title: 'A降级标题修改' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(mA.schema.key).toBe(0)
    expect(typeof mA.schema.key).toBe('number')
    expect(mA.schema.expandIconPosition).toBe('right')
    expect(editorA.el.querySelector('[data-editor-canvas] .vamis-collapse__header')?.classList.contains('is-icon-right')).toBe(true)
    expect(editorA.el.querySelector('[data-editor-canvas] .vamis-collapse__title')?.textContent).toContain('A降级标题修改')
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(initial.body)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownColField)).toEqual(initial.unknownColField)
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
    expect(mB2.getPluginProperties('collapse')).toHaveLength(16)
    expect(mB2.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(['change', 'expand', 'collapse', 'click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'unmountOnExit')).toHaveLength(1)
    expect(fieldItems(b2.el, 'unmountOnExit')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!.checked).toBe(true)
    expect(b2.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeNull()

    await toggleFieldSwitch(b2.el, 'active')
    expect(mB2.schema.active).toBe(true)
    expect(b2.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')?.textContent).toContain('RT正文')
    mB2.undo()
    await flush()
    expect(mB2.schema.active).toBe(false)

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'RT-COL-ENTER|mouseenter').length).toBe(1), { timeout: 5000 })
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
