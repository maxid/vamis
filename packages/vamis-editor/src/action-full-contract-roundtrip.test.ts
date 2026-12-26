// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import type { FullActionRoundtripVariant } from './action-full-roundtrip-fixtures'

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
    editor: {
      getValue: () => String(opts?.value ?? ''),
      setValue() {},
      getModel: () => null,
      layout() {},
      focus() {},
      onDidChangeModelContent: () => ({ dispose() {} }),
      onDidBlurEditorText: () => ({ dispose() {} }),
    },
    monaco: { editor: { defineTheme() {}, setTheme() {}, setModelLanguage() {} } },
    dispose() {},
  })),
  mountDiffEditor: vi.fn(),
}))

interface Generation {
  VamisEditor: unknown
}

async function loadGeneration(mode: FullActionRoundtripVariant): Promise<Generation> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./action-full-roundtrip-fixtures')
    return {
      ...actual,
      ...fixtures.createFullActionRoundtripContracts(mode, actual.createComponentContractQuery),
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

async function mountEditor(
  gen: Generation,
  value: SchemaObject,
  vamisEnv: Record<string, unknown>,
) {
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

function readonlyItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`[data-contract-readonly][data-field-name="${name}"]`))
}

async function setLabel(el: HTMLElement, value: string) {
  expect(fieldItems(el, 'label')).toHaveLength(1)
  const input = fieldItems(el, 'label')[0].querySelector<HTMLInputElement>('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchTab(el: HTMLElement, which: 'properties' | 'appearance') {
  const candidates = which === 'properties' ? ['属性', 'Properties'] : ['外观', 'Appearance']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && candidates.includes(b.textContent?.trim() || ''),
  )
  expect(btn).toBeTruthy()
  btn!.click()
  await flush()
}

function canvasButton(el: HTMLElement): HTMLButtonElement {
  const btn = el.querySelector<HTMLButtonElement>('[data-editor-canvas] [data-vamis-action] button[data-slot="button"]')
  expect(btn, 'real Action.vue button on canvas').toBeTruthy()
  return btn!
}

describe('Full Action contract A/B and B->A->B roundtrip with real Action.vue runtime', () => {
  it('discovers B-only field and iconClassName style from contract/locales only, preserves all new auto/custom/style/event values through A label edit and restores runtime behavior in reopened B', async () => {
    const initial: SchemaObject = {
      type: 'button',
      id: 'full-roundtrip-btn',
      name: 'fullBtn',
      label: '初始按钮文案',
      icon: 'fa fa-check',
      active: true,
      primary: false,
      activeClassName: '',
      countDown: 0,
      countDownTpl: '自定义 ${timeLeft} 倒计时',
      hotKey: 'ctrl+k',
      loading: false,
      loadingOn: '${busy === 1}',
      redirect: '/after/${id}',
      downloadFileName: 'report.xlsx',
      fileName: 'saved.pdf',
      blank: true,
      copyFormat: 'text/html',
      title: '回退标题文案',
      iconOnly: false,
      tooltipRootClose: true,
      vendor: 'fa',
      popOverContainerSelector: '#custom-tip-root',
      body: [],
      feedback: { title: '反馈标题', body: '反馈 ${result}' },
      dialog: { title: '弹框', body: [{ type: 'input-text', name: 'inner' }] },
      drawer: { title: '抽屉', width: 520 },
      toast: { position: 'top-center', timeout: 2500, items: [{ msg: '第一条' }] },
      required: ['bizFieldA', 'bizFieldB'],
      nextCondition: '${row.enabled}',
      close: 'outer-dialog-name',
      tooltipTrigger: ['click'],
      reload: 'crudTarget_${id}',
      args: { nested: { flag: true, list: [1, 'two', null] }, url: 'https://example.com/${id}' },
      messages: { success: '自定义成功', failed: '自定义失败' },
      onClick: 'return true',
      link: '/legacy-link/${id}',
      copy: 'copy-text-${id}',
      content: 'content-keep',
      target: 'gridTarget',
      themeCss: {
        className: { 'font-size:default': '15px', customTokenKeep: { nested: 'KEEP-CLS' } },
        iconClassName: { 'font-size:default': '19px', 'font-size:hover': '23px' },
      },
      wrapperCustomStyle: {
        root: { 'outline-offset': '3px' },
        i: { 'letter-spacing': '2px' },
      },
      onEvent: {
        click: {
          actions: [{ actionType: 'toast', msg: 'CLICK-RUNTIME-OK' }],
        },
        mouseenter: {
          actions: [
            {
              actionType: 'toast',
              msg: 'HOVER:${event.context.nativeEvent.type}',
              args: { nestedTag: 'KEEP-EVT-ARG', deep: { list: [9, 8] } },
              data: { mergeKeep: 'MERGE-KEEP-1' },
            },
          ],
        },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const notifyB1 = vi.fn()
    const b1 = await mountEditor(genB1, initialSnapshot, reactive({ locale: 'zh-CN', notify: notifyB1 }))
    const mB1 = b1.manager
    const bPropNames = mB1().getPluginProperties('button')!.map((p) => p.name)
    expect(bPropNames).toHaveLength(49)
    expect(bPropNames.at(-1)).toBe('betaActionHint')
    expect(mB1().getPropertyContractDiagnostics()).toEqual([])
    expect(mB1().getStyleContractDiagnostics()).toEqual([])
    expect(mB1().value).toEqual(initialSnapshot)
    expect(mB1().canUndo).toBe(false)

    expect(fieldItems(b1.el, 'countDown')).toHaveLength(1)
    expect(readonlyItems(b1.el, 'body')).toHaveLength(1)
    expect(fieldItems(b1.el, 'betaActionHint')).toHaveLength(1)
    const betaInput = fieldItems(b1.el, 'betaActionHint')[0].querySelector<HTMLInputElement>('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(betaInput, 'BETA-KEEP-99')
    betaInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(mB1().schema.betaActionHint).toBe('BETA-KEEP-99')
    const b1WithBeta = { ...initialSnapshot, betaActionHint: 'BETA-KEEP-99' }
    expect(JSON.parse(JSON.stringify(mB1().value))).toEqual(b1WithBeta)
    await switchTab(b1.el, 'appearance')
    expect(b1.el.querySelectorAll('.vamis-theme-base-fields[data-classname="iconClassName"]')).toHaveLength(1)
    await switchTab(b1.el, 'properties')

    canvasButton(b1.el).click()
    await vi.waitFor(
      () => expect(notifyB1.mock.calls.some((call) => call[1] === 'CLICK-RUNTIME-OK')).toBe(true),
      { timeout: 3000 },
    )

    const exportedB1 = JSON.parse(JSON.stringify(mB1().value)) as SchemaObject
    const genA = await loadGeneration('A')
    const editorA = await mountEditor(genA, exportedB1, reactive({ locale: 'zh-CN' }))
    const mA = editorA.manager
    expect(mA().getPluginProperties('button')!.map((p) => p.name)).toEqual([... (await import('./action-full-roundtrip-fixtures')).FULL_ROUNDTRIP_A_NAMES ])
    expect(mA().value).toEqual(exportedB1)
    expect(mA().canUndo).toBe(false)
    expect(fieldItems(editorA.el, 'countDown')).toHaveLength(0)
    expect(fieldItems(editorA.el, 'betaActionHint')).toHaveLength(0)
    expect(readonlyItems(editorA.el, 'body')).toHaveLength(0)
    await switchTab(editorA.el, 'appearance')
    expect(editorA.el.querySelectorAll('.vamis-theme-base-fields[data-classname="iconClassName"]')).toHaveLength(0)
    await switchTab(editorA.el, 'properties')

    await setLabel(editorA.el, 'A降级只改label')
    const expectedAfterA = { ...exportedB1, label: 'A降级只改label' }
    expect(JSON.parse(JSON.stringify(mA().value))).toEqual(expectedAfterA)
    expect(mA().schema.activeClassName).toBe('')
    expect(mA().schema.countDown).toBe(0)
    expect(mA().schema.close).toBe('outer-dialog-name')
    mA().undo()
    await flush()
    expect(mA().value).toEqual(exportedB1)
    mA().redo()
    await flush()
    expect(mA().value).toEqual(expectedAfterA)
    const exportedA = JSON.parse(JSON.stringify(mA().value)) as SchemaObject

    const notifyB2 = vi.fn()
    const genB2 = await loadGeneration('B')
    const b2 = await mountEditor(genB2, exportedA, reactive({ locale: 'zh-CN', notify: notifyB2 }))
    const mB2 = b2.manager
    expect(mB2().value).toEqual(expectedAfterA)
    expect(mB2().canUndo).toBe(false)
    expect(fieldItems(b2.el, 'countDown')).toHaveLength(1)
    expect(fieldItems(b2.el, 'betaActionHint')).toHaveLength(1)
    expect(fieldItems(b2.el, 'betaActionHint')[0].querySelector<HTMLInputElement>('input')!.value).toBe('BETA-KEEP-99')
    expect(readonlyItems(b2.el, 'body')).toHaveLength(1)
    expect(readonlyItems(b2.el, 'close')).toHaveLength(1)
    await switchTab(b2.el, 'appearance')
    expect(b2.el.querySelectorAll('.vamis-theme-base-fields[data-classname="iconClassName"]')).toHaveLength(1)
    await switchTab(b2.el, 'properties')

    const beforeEvents = JSON.stringify(mB2().value)
    canvasButton(b2.el).click()
    await vi.waitFor(() => expect(notifyB2.mock.calls.length).toBeGreaterThanOrEqual(1), { timeout: 3000 })
    const canvasActionSpan = b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action]')!
    canvasActionSpan.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(
      () => expect(notifyB2.mock.calls.some((call) => String(call[1]).startsWith('HOVER:'))).toBe(true),
      { timeout: 3000 },
    )
    const hoverCall = notifyB2.mock.calls.find((call) => String(call[1]).startsWith('HOVER:'))!
    expect(hoverCall[1]).toBe('HOVER:mouseenter')
    expect(JSON.stringify(mB2().value)).toBe(beforeEvents)
  }, 30000)
})
