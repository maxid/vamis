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
  excludeProps: ['name'],
  excludeEvents: ['mouseenter'],
  excludeSelectors: { titleControlClassName: ['.vamis-tabs__text'] },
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
      ...fixtures.buildBl01ContractMock(actual, 'tabs', variant, A_FILTER),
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

async function writeInput(el: HTMLElement, selector: string, value: string) {
  const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!
  expect(input, `input ${selector}`).toBeTruthy()
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchTabView(el: HTMLElement, kind: 'properties' | 'appearance') {
  const labels = kind === 'properties' ? ['属性', 'Properties'] : ['外观', 'Appearance']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )!
  expect(btn).toBeTruthy()
  btn.click()
  await flush()
}

async function chooseTabsMode(el: HTMLElement, label: string) {
  const trigger = fieldItems(el, 'tabsMode')[0].querySelector<HTMLElement>('.vamis-select__input')!
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const target = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => (o.textContent || '').trim() === label)
  expect(target).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

describe('B-L02 tabs contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds name property, mouseenter event and .vamis-tabs__text selector in B only, preserves all plus unknown/complex blocks through A tabsMode-only edit and undo/redo, and restores working controls in B2', async () => {
    const initial: SchemaObject = {
      type: 'tabs',
      id: 'tabs-rt-style-1',
      tabsMode: 'line',
      closable: true,
      activeKey: 'k1',
      tabs: [
        { title: 'B1标签一', key: 'k1', body: [{ type: 'tpl', tpl: 'B1正文一' }] },
        { title: 'B1标签二', key: 'k2', body: [{ type: 'tpl', tpl: 'B1正文二' }] },
      ],
      themeCss: { unknownTabsTheme: { fontSize: '19px', nested: [1, 2] } },
      wrapperCustomStyle: { '.keep-tabs-rt': { color: 'red' } },
      unknownTabsField: { arr: [0, false, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-TAB-ENTER|${event.context.nativeEvent.type}' }] },
        bizTabsRtEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-TAB-EVT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('tabs')).toHaveLength(24)
    expect(mB1.getPluginProperties('tabs')?.map((p) => p.name)).toContain('name')
    expect(mB1.getPluginStyles('tabs')?.map((s) => s.className)).toEqual([
      'titleControlClassName', 'toolbarControlClassName', 'contentControlClassName',
    ])
    expect(mB1.getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(['change', 'delete', 'click', 'mouseenter', 'mouseleave'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect('name' in mB1.schema).toBe(false)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'name')).toHaveLength(1)
    await writeInput(b1.el, '.vamis-editor-right-panel .vamis-form-item[data-name="name"] input', 'activeTabField')
    expect(mB1.schema.name).toBe('activeTabField')
    mB1.undo()
    await flush()
    expect('name' in mB1.schema).toBe(false)
    mB1.redo()
    await flush()
    expect(mB1.schema.name).toBe('activeTabField')

    await switchTabView(b1.el, 'appearance')
    expect(b1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(3)
    const textCssField = 'wrapperCustomStyle[.vamis-tabs__text]'
    expect(b1.el.querySelectorAll(`.vamis-css-code-field[data-name="${textCssField}"]`)).toHaveLength(1)
    await writeInput(b1.el, `.vamis-css-code-field[data-name="${textCssField}"] textarea[data-field="css-fallback"]`, 'letter-spacing: 6px;')
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle)).toEqual({
      '.keep-tabs-rt': { color: 'red' },
      '.vamis-tabs__text': { 'letter-spacing': '6px' },
    })
    const styleTag = document.querySelector('style[id*="wrapperCustomStyle-tabs-rt-style-1"]') as HTMLStyleElement | null
    expect(styleTag?.textContent || '').toContain('letter-spacing: 6px')
    expect(styleTag?.textContent || '').toContain('.vamis-tabs__text')
    mB1.undo()
    await flush()
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle)).toEqual({ '.keep-tabs-rt': { color: 'red' } })
    mB1.redo()
    await flush()
    expect(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle) && (cleanNodeSourceValue(mB1.schema.wrapperCustomStyle) as Record<string, unknown>)['.vamis-tabs__text']).toEqual({ 'letter-spacing': '6px' })

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    await switchTabView(b1.el, 'properties')

    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('tabs')).toHaveLength(23)
    expect(mA.getPluginProperties('tabs')?.map((p) => p.name)).not.toContain('name')
    expect(mA.getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(['change', 'delete', 'click', 'mouseleave'])
    expect(mA.getPluginStyles('tabs')?.find((s) => s.className === 'titleControlClassName')?.selectors?.map((s) => s.selector)).toEqual(['root'])
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'name')).toHaveLength(0)
    expect(editorA.el.querySelector('[data-contract-readonly][data-field-name="name"]')).toBeNull()

    await switchTabView(editorA.el, 'appearance')
    expect(editorA.el.querySelectorAll(`.vamis-css-code-field[data-name="${textCssField}"]`)).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')).toHaveLength(1)
    expect(editorA.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(3)
    await switchTabView(editorA.el, 'properties')

    await chooseTabsMode(editorA.el, '卡片')
    const expectedAfterA: SchemaObject = { ...exportedB1, tabsMode: 'card' }
    expect(mA.schema.tabsMode).toBe('card')
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(mA.schema.name).toBe('activeTabField')
    expect(cleanNodeSourceValue(mA.schema.tabs)).toEqual(initial.tabs)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(mB1.schema.wrapperCustomStyle))
    expect(cleanNodeSourceValue(mA.schema.unknownTabsField)).toEqual(initial.unknownTabsField)
    expect(cleanNodeSourceValue(mA.schema.onEvent)).toEqual(initial.onEvent)
    expect(editorA.el.querySelector('[data-editor-canvas] [data-vamis-tabs]')?.getAttribute('class')).toContain('vamis-tabs--card')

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
    expect(mB2.getPluginProperties('tabs')).toHaveLength(24)
    expect(mB2.getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(['change', 'delete', 'click', 'mouseenter', 'mouseleave'])
    expect(mB2.getPluginStyles('tabs')?.flatMap((s) => s.selectors || [])).toHaveLength(4)
    expect(mB2.getPropertyContractDiagnostics()).toEqual([])
    expect(mB2.getStyleContractDiagnostics()).toEqual([])
    expect(mB2.getEventContractDiagnostics()).toEqual([])
    expect(fieldItems(b2.el, 'name')).toHaveLength(1)
    expect(fieldItems(b2.el, 'name')[0].querySelector<HTMLInputElement>('input')!.value).toBe('activeTabField')
    await switchTabView(b2.el, 'appearance')
    expect(b2.el.querySelectorAll(`.vamis-css-code-field[data-name="${textCssField}"]`)).toHaveLength(1)
    await switchTabView(b2.el, 'properties')

    const hostB2 = b2.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostB2.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'RT-TAB-ENTER|mouseenter').length).toBe(1), { timeout: 5000 })
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
