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
  excludeSelectors: { baseControlClassName: ['.vamis-switch-container__body'] },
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
      ...fixtures.buildBl01ContractMock(actual, 'switch-container', variant, A_FILTER),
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

async function setInputValue(el: HTMLElement, selector: string, value: string, tag: 'input' | 'textarea' = 'input') {
  const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)
  expect(input, `element ${selector}`).toBeTruthy()
  const proto = tag === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input!, value)
  input!.dispatchEvent(new Event('input', { bubbles: true }))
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

describe('B-L01 SwitchContainer contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds state-body CSS selector and mouseenter event in B relative to A from contract alone, preserves both and complex/unknown keys through A className edit and undo/redo, and restores in B2 with real mouseenter toast', async () => {
    const items = [
      { title: '主态', body: [{ type: 'tpl', tpl: '主态复杂内容', className: 'inner-keep' }] },
      { title: '备态', body: [{ type: 'tpl', tpl: '备态内容' }] },
    ]
    const initial: SchemaObject = {
      type: 'switch-container',
      id: 'sc-rt-1',
      className: 'init-cls',
      items,
      themeCss: {
        baseControlClassName: { 'font:default': { fontSize: '15px' } },
        unknownScTheme: { 'fontSize:default': '22px', meta: { keep: true } },
      },
      wrapperCustomStyle: { '.keep-sc-rt': { 'outline-width': '1px' } },
      unknownScField: { k: [0, null, false] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-SC-CLICK:${event.context.nativeEvent.type}' }] },
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-SC-ENTER:${event.context.nativeEvent.type}' }] },
        bizCustomScRt: { actions: [{ actionType: 'toast', msg: 'KEEP-SC-BIZ' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('switch-container')).toHaveLength(1)
    expect(mB1.getPluginProperties('switch-container')?.[0].name).toBe('items')
    expect(mB1.getPluginStyles('switch-container')?.map((s) => s.className)).toEqual(['baseControlClassName'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    await switchRightTab(b1.el, true)
    const bodySelKey = '.vamis-switch-container__body'
    const bodySelField = `wrapperCustomStyle[${bodySelKey}]`
    expect(b1.el.querySelectorAll(`.vamis-css-code-field[data-name="${bodySelField}"]`)).toHaveLength(1)
    const bodyTextarea = `.vamis-css-code-field[data-name="${bodySelField}"] textarea[data-field="css-fallback"]`
    await setInputValue(b1.el, bodyTextarea, 'letter-spacing: 7px;', 'textarea')
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle)).toEqual({
      '.keep-sc-rt': { 'outline-width': '1px' },
      [bodySelKey]: { 'letter-spacing': '7px' },
    })
    const wrapTag = () => document.getElementById('amis-wrapperCustomStyle-sc-rt-1') as HTMLStyleElement | null
    expect(wrapTag()?.textContent || '').toContain('letter-spacing: 7px')
    expect(wrapTag()?.textContent || '').toContain('.vamis-switch-container__body')
    mB1.undo()
    await flush()
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle)).toEqual({ '.keep-sc-rt': { 'outline-width': '1px' } })
    mB1.redo()
    await flush()
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle)).toMatchObject({
      '.vamis-switch-container__body': { 'letter-spacing': '7px' },
      '.keep-sc-rt': { 'outline-width': '1px' },
    })
    await switchRightTab(b1.el, false)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('switch-container')).toHaveLength(1)
    expect(mA.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['click', 'mouseleave'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)

    await switchRightTab(editorA.el, true)
    expect(editorA.el.querySelectorAll(`.vamis-css-code-field[data-name="${bodySelField}"]`)).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')).toHaveLength(1)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="baseControlClassName"]')).toHaveLength(1)
    await setInputValue(editorA.el, '.vamis-editor-right-panel .vamis-form-item[data-name="className"] input', 'a-downgrade-cls')
    await switchRightTab(editorA.el, false)

    const expectedAfterA: SchemaObject = { ...exportedB1, className: 'a-downgrade-cls' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema.items)).toEqual(items)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(exportedB1.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownScField)).toEqual(initial.unknownScField)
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
    expect(mB2.getStyleContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(mB2.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(b2.el.querySelectorAll('[data-contract-readonly][data-field-name="items"]')).toHaveLength(1)

    await switchRightTab(b2.el, true)
    expect(b2.el.querySelectorAll(`.vamis-css-code-field[data-name="${bodySelField}"]`)).toHaveLength(1)
    expect(b2.el.querySelector<HTMLTextAreaElement>(bodyTextarea)?.value).toContain('letter-spacing: 7px')
    await switchRightTab(b2.el, false)

    const scBox = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-switch-container]')!
    expect(scBox.querySelector('.vamis-switch-container__body')?.textContent).toContain('主态复杂内容')
    const hostNode = scBox.closest<HTMLElement>('.vamis-node')!
    hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-SC-ENTER:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-SC-ENTER:mouseenter')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
