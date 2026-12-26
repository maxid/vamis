// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import VamisEditor from './VamisEditor.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

describe('P-DIV real canvas Divider host events dispatch and payload', () => {
  it('triggers click/mouseenter/mouseleave onEvent exactly once per real DOM dispatch with matching nativeEvent payload, preserving unknown onEvent and Schema', async () => {
    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizCustomDividerEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-KEEP-${value}' }] },
    }
    const initial: SchemaObject = { type: 'divider', title: '事件分割线', onEvent }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const el = document.createElement('div')
    document.body.appendChild(el)
    let exposed: { manager: EditorManager } | null = null
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => {
            exposed = instance as { manager: EditorManager } | null
          },
          value: JSON.parse(JSON.stringify(initial)),
          autoFocus: true,
          vamisEnv,
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const m = exposed!.manager
    expect(m.getPluginEvents('divider')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    expect(m.canUndo).toBe(false)

    const root = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-divider]')!
    expect(root).toBeTruthy()

    const steps = [
      { name: 'click', fire: () => root.click() },
      { name: 'mouseenter', fire: () => root.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })) },
      { name: 'mouseleave', fire: () => root.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true })) },
    ]
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i]
      const before = notify.mock.calls.length
      step.fire()
      await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(before), { timeout: 3000 })
      await flush()
      expect(notify.mock.calls.length, `${step.name} fires once`).toBe(before + 1)
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    const beforeEn = notify.mock.calls.length
    root.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe('click|click|click')
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
  }, 30000)
})
