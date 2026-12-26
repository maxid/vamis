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
  excludeProps: ['headerControlClassName'],
  excludeOptionValues: { subFormMode: ['horizontal'] },
  excludeEvents: ['mouseenter'],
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
      ...fixtures.buildBl01ContractMock(actual, 'panel', variant, A_FILTER),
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

async function setInputValue(el: HTMLElement, name: string, value: string) {
  const items = fieldItems(el, name)
  expect(items, `field ${name}`).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>('input:not(.vamis-switch__input)') || items[0].querySelector<HTMLInputElement>('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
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

describe('B-L01 Panel contract-only A/B upgrade and B->A->B fidelity', () => {
  it('adds property/enum/event/selector capabilities from B contract alone with same layout, drops them in A without diagnostics, preserves all through A title-only edit and undo/redo, and restores in B2 with real mouseenter toast', async () => {
    const body = [{ type: 'tpl', tpl: 'Panel保留正文', className: 'body-keep-cls' }]
    const footer = [{ type: 'tpl', tpl: 'Panel保留底部' }]
    const actions = [{ type: 'button', label: '动作按钮', level: 'primary' }]
    const initial: SchemaObject = {
      type: 'panel',
      id: 'p-rt-1',
      title: '初始Panel标题',
      collapsible: true,
      affixFooter: 'always',
      subFormMode: 'normal',
      panelClassName: 'Panel--info',
      body,
      footer,
      actions,
      themeCss: {
        baseControlClassName: { 'font:default': { fontSize: '15px' } },
        titleControlClassName: { 'font:default': { fontSize: '18px' } },
        unknownPanelTheme: { 'fontSize:default': '21px', token: { keep: true } },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '1px' }, '.keep-panel-rt': { 'padding-left': '6px' } },
      unknownPanelField: { arr: [0, false, null, ''] },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'RT-PANEL:${event.context.nativeEvent.type}' }] },
        mouseenter: { actions: [{ actionType: 'toast', msg: 'RT-PANEL-ENTER:${event.context.nativeEvent.type}' }] },
        bizPanelRtEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-PANEL-RT' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))

    const genB1 = await loadGeneration('B')
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN' }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('panel')).toHaveLength(20)
    expect(mB1.getPluginProperties('panel')?.map((p) => p.name)).toEqual([
      'collapsible',
      'affixFooter',
      'subFormMode',
      'title',
      'header',
      'body',
      'footer',
      'actions',
      'subFormHorizontal',
      'headerClassName',
      'bodyClassName',
      'footerClassName',
      'footerWrapClassName',
      'actionsClassName',
      'headerControlClassName',
      'bodyControlClassName',
      'headerTitleControlClassName',
      'actionsControlClassName',
      'panelClassName',
      'mobileUI',
    ])
    expect(mB1.getPluginStyles('panel')?.map((s) => s.className)).toEqual([
      'baseControlClassName',
      'headerControlClassName',
      'bodyControlClassName',
      'titleControlClassName',
      'footerControlClassName',
    ])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.getPluginEvents('panel')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'headerControlClassName')).toHaveLength(1)
    await setInputValue(b1.el, 'headerControlClassName', 'b-only-header-cls')
    expect(mB1.schema.headerControlClassName).toBe('b-only-header-cls')
    expect(b1.el.querySelector('[data-editor-canvas] [data-vamis-panel-heading]')!.classList.contains('b-only-header-cls')).toBe(true)
    mB1.undo()
    await flush()
    expect('headerControlClassName' in mB1.schema).toBe(false)
    mB1.redo()
    await flush()
    expect(mB1.schema.headerControlClassName).toBe('b-only-header-cls')

    await chooseSelect(b1.el, 'subFormMode', '水平')
    expect(mB1.schema.subFormMode).toBe('horizontal')
    mB1.undo()
    await flush()
    expect(mB1.schema.subFormMode).toBe('normal')
    mB1.redo()
    await flush()
    expect(mB1.schema.subFormMode).toBe('horizontal')

    await switchRightTab(b1.el, true)
    expect(b1.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(1)
    await switchRightTab(b1.el, false)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('panel')).toHaveLength(19)
    expect(mA.getPluginProperties('panel')?.map((p) => p.name)).not.toContain('headerControlClassName')
    expect(mA.getPluginProperties('panel')?.find((p) => p.name === 'subFormMode')?.options?.map((o) => o.value)).toEqual(['', 'normal', 'inline'])
    expect(mA.getPluginEvents('panel')?.map((e) => e.eventName)).toEqual(['click', 'mouseleave'])
    expect(mA.getPluginStyles('panel')).toHaveLength(5)
    expect(mA.getPropertyContractDiagnostics()).toEqual([])
    expect(mA.getStyleContractDiagnostics()).toEqual([])
    expect(mA.getEventContractDiagnostics()).toEqual([])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'headerControlClassName')).toHaveLength(0)
    await switchRightTab(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')).toHaveLength(1)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="baseControlClassName"]')).toHaveLength(1)
    await switchRightTab(editorA.el, false)

    await setInputValue(editorA.el, 'title', 'A降级修改标题')
    const expectedAfterA: SchemaObject = { ...exportedB1, title: 'A降级修改标题' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)
    expect(mA.schema.headerControlClassName).toBe('b-only-header-cls')
    expect(mA.schema.subFormMode).toBe('horizontal')
    expect(mA.schema.affixFooter).toBe('always')
    expect(cleanNodeSourceValue(mA.schema.body)).toEqual(body)
    expect(cleanNodeSourceValue(mA.schema.footer)).toEqual(footer)
    expect(cleanNodeSourceValue(mA.schema.actions)).toEqual(actions)
    expect(cleanNodeSourceValue(mA.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(mA.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(mA.schema.unknownPanelField)).toEqual(initial.unknownPanelField)
    expect(cleanNodeSourceValue(mA.schema.onEvent)).toEqual(initial.onEvent)
    expect(editorA.el.querySelector('[data-editor-canvas] [data-vamis-panel-title]')!.textContent).toBe('A降级修改标题')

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
    expect(mB2.getPluginProperties('panel')).toHaveLength(20)
    expect(fieldItems(b2.el, 'headerControlClassName')[0].querySelector<HTMLInputElement>('input')!.value).toBe('b-only-header-cls')
    expect(fieldItems(b2.el, 'title')[0].querySelector<HTMLInputElement>('input')!.value).toBe('A降级修改标题')
    expect(fieldItems(b2.el, 'subFormMode')[0].textContent).toContain('水平')
    await switchRightTab(b2.el, true)
    expect(b2.el.querySelectorAll('.vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]')).toHaveLength(1)
    await switchRightTab(b2.el, false)

    const panelHost = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel]')!.closest<HTMLElement>('.vamis-node')!
    panelHost.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => String(c[1]).startsWith('RT-PANEL-ENTER:')).length).toBe(1), { timeout: 3000 })
    expect(String(notifyB2.mock.calls.at(-1)?.[1])).toBe('RT-PANEL-ENTER:mouseenter')
    expect(JSON.stringify(mB2.value)).toBe(JSON.stringify(expectedAfterA))
  }, 90000)
})
