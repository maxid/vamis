// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { CONTROL_CONTRACT, selectContractEvents } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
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

describe('G4 Control real host events on SchemaRenderer wrapper', () => {
  it('dispatches click/mouseenter/mouseleave from Control host once per DOM event with nativeEvent payload matching dataSchema and keeps eventName stable across locale switches and host overrides', async () => {
    expect(selectContractEvents(CONTROL_CONTRACT, 'control').map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const hostEmpty = resolveEditorEvents({ type: 'control', includeGeneric: true, getHostEvents: () => [] })
    expect(hostEmpty.source).toBe('host')
    expect(hostEmpty.events).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizCustomControlEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-BIZ' }] },
    }
    const initial: SchemaObject = {
      type: 'control',
      id: 'g4-ctrl-events',
      label: '事件外壳',
      body: { type: 'tpl', tpl: '内部文本' },
      onEvent,
    }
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
    expect(m.getPluginEvents('control')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('control', makeTranslator('zh-CN')).map((e) => e.label)).toEqual(['点击', '鼠标移入', '鼠标移出'])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    expect(m.canUndo).toBe(false)

    const shell = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!
    const controlHost = shell?.closest<HTMLElement>('.vamis-node')!
    expect(shell).toBeTruthy()
    expect(controlHost).toBeTruthy()
    const steps = [
      { name: 'click', fire: () => controlHost.click() },
      { name: 'mouseenter', fire: () => controlHost.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false })) },
      { name: 'mouseleave', fire: () => controlHost.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false })) },
    ]
    for (const step of steps) {
      const before = notify.mock.calls.length
      step.fire()
      await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(before), { timeout: 3000 })
      await flush()
      expect(notify.mock.calls.length, `${step.name} dispatch count`).toBe(before + 1)
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    expect(eventsForType('control', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    expect(eventsForType('control', makeTranslator('en-US')).map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const beforeEn = notify.mock.calls.length
    controlHost.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe('click|click|click')
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
  }, 30000)
})
