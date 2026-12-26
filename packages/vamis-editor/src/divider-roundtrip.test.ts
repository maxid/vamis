// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import {
  DIVIDER_ROUNDTRIP_A_PROPERTY_NAMES,
  type DividerRoundtripVariant,
} from './divider-roundtrip-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => ({
    editor: { getValue: () => String(opts?.value ?? ''), setValue() {} },
    monaco: { editor: {} },
    dispose() {},
  })),
  mountDiffEditor: vi.fn(),
}))

interface Generation {
  VamisEditor: unknown
}

async function loadGeneration(mode: DividerRoundtripVariant): Promise<Generation> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./divider-roundtrip-fixtures')
    return {
      ...actual,
      ...fixtures.createDividerRoundtripContracts(mode, actual.createComponentContractQuery),
    }
  })
  await import('@maxid-open/vamis')
  const { default: VamisEditor } = await import('./VamisEditor.vue')
  return { VamisEditor }
}

const mountedCleanups: Array<() => void> = []

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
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

async function setInputValue(el: HTMLElement, name: string, value: string, selector = 'input') {
  const items = fieldItems(el, name)
  expect(items, `field ${name}`).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>(selector)!
  expect(input).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchAppearance(el: HTMLElement, targetAppearance: boolean) {
  const labels = targetAppearance ? ['外观', 'Appearance'] : ['属性', 'Properties']
  const active = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || '') && b.classList.contains('text-primary'),
  )
  if (active) return
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${labels.join('/')}`).toBeTruthy()
  btn!.click()
  await flush()
}

function canvasDivider(el: HTMLElement): HTMLElement {
  const node = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-divider]')
  expect(node).toBeTruthy()
  return node!
}

describe('P-DIV Divider contract A/B and B->A->B upgrade fidelity with real Divider.vue', () => {
  it('adds rotate/titleClassName auto fields and titleWrapperControlClassName style in B from contract+locales only, preserves all through A title-only edit and restores in reopened B', async () => {
    const initial: SchemaObject = {
      type: 'divider',
      id: 'div-ab-roundtrip',
      title: '初始分割线标题',
      lineStyle: 'solid',
      direction: 'horizontal',
      titlePosition: 'right',
      titleClassName: 'keep-title-cls',
      rotate: 25,
      color: '#336699',
      themeCss: {
        titleControlClassName: { 'font-size:default': '18px', 'color:default': '#112233', unknownTokenKeep: { nested: 'KEEP-TC' } },
        titleWrapperControlClassName: { 'border-bottom-width:default': '3px' },
        unknownRegionKeep: { 'font-size:default': '11px' },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '1px' }, '.unknown-sub': { color: 'rgb(1, 2, 3)' } },
      unknownCustomField: { deep: [1, 2, { ok: true }], text: 'KEEP-FIELD' },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'DIV-CLICK' }] },
        mouseenter: { actions: [{ actionType: 'toast', msg: 'DIV-ENTER:${event.context.nativeEvent.type}', args: { tag: 'KEEP-EVT' } }] },
        bizCustomEvent: { actions: [{ actionType: 'toast', msg: 'CUSTOM-EVT-KEEP' }] },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const notifyB1 = vi.fn()
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN', notify: notifyB1 }))
    const mB1 = b1.manager()
    expect(mB1.getPluginProperties('divider')!.map((p) => p.name)).toHaveLength(7)
    expect(mB1.getPluginStyles('divider')!.map((s) => s.className)).toEqual(['titleWrapperControlClassName', 'titleControlClassName'])
    expect(mB1.getPropertyContractDiagnostics()).toEqual([])
    expect(mB1.getStyleContractDiagnostics()).toEqual([])
    expect(mB1.getEventContractDiagnostics()).toEqual([])
    expect(mB1.value).toEqual(initialSnapshot)
    expect(mB1.canUndo).toBe(false)

    expect(fieldItems(b1.el, 'rotate')).toHaveLength(1)
    expect(fieldItems(b1.el, 'titleClassName')).toHaveLength(1)
    await switchAppearance(b1.el, true)
    expect(b1.el.querySelectorAll('.vamis-theme-base-fields[data-classname="titleWrapperControlClassName"]')).toHaveLength(1)
    expect(b1.el.querySelectorAll('.vamis-theme-base-fields[data-classname="titleControlClassName"]')).toHaveLength(1)
    await switchAppearance(b1.el, false)

    await setInputValue(b1.el, 'rotate', '30', 'input.vamis-number__native')
    expect(mB1.schema.rotate).toBe(30)
    expect(canvasDivider(b1.el).style.transform).toContain('rotate(30deg)')

    const beforeB1Events = JSON.stringify(mB1.value)
    canvasDivider(b1.el).click()
    await vi.waitFor(() => expect(notifyB1.mock.calls.some((c) => c[1] === 'DIV-CLICK')).toBe(true), { timeout: 3000 })
    canvasDivider(b1.el).dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(
      () => expect(notifyB1.mock.calls.filter((c) => c[1] === 'DIV-ENTER:mouseenter')).toHaveLength(1),
      { timeout: 3000 },
    )
    expect(notifyB1.mock.calls.filter((c) => c[1] === 'DIV-CLICK')).toHaveLength(1)
    expect(JSON.stringify(mB1.value)).toBe(beforeB1Events)

    const exportedB1 = JSON.parse(JSON.stringify(mB1.value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager()
    expect(mA.getPluginProperties('divider')!.map((p) => p.name)).toEqual([...DIVIDER_ROUNDTRIP_A_PROPERTY_NAMES])
    expect(mA.value).toEqual(exportedB1)
    expect(mA.canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'rotate')).toHaveLength(0)
    expect(fieldItems(editorA.el, 'titleClassName')).toHaveLength(0)
    await switchAppearance(editorA.el, true)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="titleWrapperControlClassName"]')).toHaveLength(0)
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="titleControlClassName"]')).toHaveLength(1)
    await switchAppearance(editorA.el, false)

    await setInputValue(editorA.el, 'title', 'A降级只改标题')
    const expectedAfterA: SchemaObject = { ...exportedB1, title: 'A降级只改标题' }
    expect(JSON.parse(JSON.stringify(mA.value))).toEqual(expectedAfterA)
    expect(mA.schema.rotate).toBe(30)
    expect(mA.schema.titleClassName).toBe('keep-title-cls')
    expect(cleanNodeSourceValue(mA.schema)).toEqual(expectedAfterA)

    mA.undo()
    await flush()
    expect(mA.value).toEqual(exportedB1)
    expect(mA.schema.title).toBe('初始分割线标题')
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
    expect(fieldItems(b2.el, 'rotate')).toHaveLength(1)
    expect(Number(fieldItems(b2.el, 'rotate')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!.value)).toBe(30)
    expect(fieldItems(b2.el, 'titleClassName')[0].querySelector<HTMLInputElement>('input')!.value).toBe('keep-title-cls')
    await switchAppearance(b2.el, true)
    expect(b2.el.querySelectorAll('.vamis-theme-base-fields[data-classname="titleWrapperControlClassName"]')).toHaveLength(1)
    await switchAppearance(b2.el, false)
    expect(canvasDivider(b2.el).style.transform).toContain('rotate(30deg)')
    expect(canvasDivider(b2.el).textContent).toContain('A降级只改标题')

    const beforeB2Events = JSON.stringify(mB2.value)
    canvasDivider(b2.el).click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.filter((c) => c[1] === 'DIV-CLICK')).toHaveLength(1), { timeout: 3000 })
    canvasDivider(b2.el).dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(
      () => expect(notifyB2.mock.calls.filter((c) => c[1] === 'DIV-ENTER:mouseenter')).toHaveLength(1),
      { timeout: 3000 },
    )
    expect(JSON.stringify(mB2.value)).toBe(beforeB2Events)
  }, 60000)
})
