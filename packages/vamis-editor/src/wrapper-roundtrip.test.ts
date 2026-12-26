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
  excludeProps: ['wrap'],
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
      ...fixtures.buildBl01ContractMock(actual, 'wrapper', variant, A_FILTER),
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

describe('B-L01 Wrapper contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds wrap boolean switch with non-polluting true hint in B (absent in A), preserves wrap:false and complex/unknown fields through A size-only edit and undo/redo, and restores working control in B2', async () => {
    const initial: SchemaObject = {
      type: 'wrapper',
      size: 'sm',
      innerClassName: 'keep-inner-cls',
      body: [{ type: 'tpl', tpl: 'Wrap保留内容' }, { type: 'button', label: 'Wrap按钮' }],
      themeCss: { unknownWrapTheme: { 'fontSize:default': '19px', extra: [1, 2] } },
      wrapperCustomStyle: { root: { 'letter-spacing': '2px' }, '.keep-wrap-sel': { 'margin-top': '3px' } },
      unknownWrapField: { arr: [0, false, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-WRAP:${event.context.nativeEvent.type}' }] },
        bizWrapRtEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-WRAP' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('wrapper')).toHaveLength(4)
    expect(mB1.getPluginProperties('wrapper')?.map((p) => p.name)).toEqual(['size', 'body', 'innerClassName', 'wrap'])
    expect(mB1.getPluginStyles('wrapper')).toEqual([])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect('wrap' in mB1.schema).toBe(false)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'wrap')).toHaveLength(1)
    const wrapSwitch = fieldItems(b1.el, 'wrap')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(wrapSwitch.checked).toBe(true)
    const innerWrap = () => b1.el.querySelector('[data-editor-canvas] [data-vamis-wrapper]')
    expect(innerWrap()).toBeTruthy()

    wrapSwitch.click()
    await flush()
    expect(mB1.schema.wrap).toBe(false)
    expect(innerWrap()).toBeNull()
    expect(b1.el.querySelector('[data-editor-canvas]')!.textContent).toContain('Wrap保留内容')
    mB1.undo()
    await flush()
    expect('wrap' in mB1.schema).toBe(false)
    expect(innerWrap()).toBeTruthy()
    mB1.redo()
    await flush()
    expect(mB1.schema.wrap).toBe(false)
    expect(innerWrap()).toBeNull()

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('wrapper')).toHaveLength(3)
    expect(mA.getPluginProperties('wrapper')?.map((p) => p.name)).toEqual(['size', 'body', 'innerClassName'])
    expect(mA.getPluginStyles('wrapper')).toEqual([])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'wrap')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-editor-canvas] [data-vamis-wrapper]')).toBeNull()

    await chooseSelect(editorA.el, 'size', '中')
    const expectedAfterA: SchemaObject = { ...exportedB1, size: 'md' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.wrap).toBe(false)
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(initial.body)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownWrapField)).toEqual(initial.unknownWrapField)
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
    expect(fieldItems(b2.el, 'wrap')).toHaveLength(1)
    const wrapSwitchB2 = fieldItems(b2.el, 'wrap')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(wrapSwitchB2.checked).toBe(false)

    wrapSwitchB2.click()
    await flush()
    expect(mB2.schema.wrap).toBe(true)
    expect(b2.el.querySelector('[data-editor-canvas] [data-vamis-wrapper]')).toBeTruthy()
    mB2.undo()
    await flush()
    expect(mB2.schema.wrap).toBe(false)
    expect(b2.el.querySelector('[data-editor-canvas] [data-vamis-wrapper]')).toBeNull()

    const hostNode = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostNode.click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-WRAP:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-WRAP:click')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
