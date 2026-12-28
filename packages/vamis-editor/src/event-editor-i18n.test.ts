// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))
import {
  SchemaRenderer,
  createDefaultEnv,
  makeTranslator,
  provideData,
  provideEnv,
  provideValueHost,
  registerRenderer,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'
import { EditorManager, EditorManagerKey } from './manager'
import VamisEditor from './VamisEditor.vue'
import type { EditorProps } from './types'
import { eventsForType } from './event-actions'
import './builtins'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await flush()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountRendererEventPanel(
  manager: EditorManager,
  initial: SchemaObject,
  envOverrides: Partial<RendererEnv> = { locale: 'zh-CN' },
) {
  const model = ref<SchemaObject>(JSON.parse(JSON.stringify(initial)))
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp(
    defineComponent({
      setup() {
        provideEnv(createDefaultEnv({ ...envOverrides, parseLocation: false }))
        provideData(model)
        provideValueHost({
          setValue(name, value) {
            model.value = { ...model.value, [name]: value }
          },
        })
        return () => h(SchemaRenderer, { schema: { type: 'event-editor', name: 'onEvent' } })
      },
    }),
  )
  app.provide(EditorManagerKey, manager)
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, model }
}

describe('event editor contract i18n', () => {
  it('renders Button events in English through EventEditorRenderer while event options and written onEvent keys stay canonical', async () => {
    const initial: SchemaObject = {
      type: 'button',
      label: 'B',
      onEvent: { click: { actions: [{ actionType: 'toast', msg: 'hi' }] } },
    }
    const manager = new EditorManager({ autoFocus: true }, initial)
    const { el, model } = mountRendererEventPanel(manager, initial, { locale: 'en-US' })
    await flush()

    const clickItem = el.querySelector<HTMLElement>('[data-event-name="click"]')!
    expect(clickItem.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('Click')
    expect(clickItem.querySelector('.vamis-event-item-title')?.getAttribute('title')).toBe('Triggered on click')

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const options = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]'))
    expect(options.map((item) => item.getAttribute('data-event-option'))).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(options.map((item) => item.querySelector('.vamis-event-menu-link')?.textContent?.trim())).toEqual([
      'Click',
      'Mouse enter',
      'Mouse leave',
    ])

    el.querySelector<HTMLElement>('[data-event-option="mouseenter"]')!.click()
    await flush()
    expect(Object.keys(model.value.onEvent as Record<string, unknown>)).toEqual(['click', 'mouseenter'])
    expect(el.querySelector('[data-event-name="mouseenter"] .vamis-event-item-title')?.textContent?.trim()).toBe('Mouse enter')
    expect(manager.getPluginEvents('button', initial)?.map((item) => item.eventLabel)).toEqual([
      'Action.event.click',
      'Action.event.mouseenter',
      'Action.event.mouseleave',
    ])
  })

  it('honors host custom env.translate and keeps plain custom event strings verbatim without translating eventName', async () => {
    const initial: SchemaObject = { type: 'button', label: 'B' }
    const manager = new EditorManager({ autoFocus: true }, initial)
    manager.pluginEvents.button = [
      { eventName: 'click', eventLabel: 'Action.event.click', description: 'Action.event.click.description', defaultShow: true },
      { eventName: 'hostPing', eventLabel: '宿主 Ping', description: '宿主 Ping 时触发' },
    ]
    const baseTranslate = createDefaultEnv({ locale: 'en-US', parseLocation: false }).translate
    const { el, model } = mountRendererEventPanel(manager, initial, {
      locale: 'en-US',
      translate: (str, data) => (str === 'Action.event.click' ? '宿主自定义 Click' : baseTranslate(str, data)),
    })
    await flush()

    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('宿主自定义 Click')

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const hostOption = el.querySelector<HTMLElement>('[data-event-option="hostPing"]')!
    expect(hostOption.textContent?.trim()).toBe('宿主 Ping')
    hostOption.click()
    await flush()

    expect(Object.keys(model.value.onEvent as Record<string, unknown>)).toEqual(['click', 'hostPing'])
    expect(el.querySelector('[data-event-name="hostPing"] .vamis-event-item-title')?.textContent?.trim()).toBe('宿主 Ping')
    expect(el.querySelector('[data-event-name="hostPing"] .vamis-event-item-title')?.getAttribute('title')).toBe('宿主 Ping 时触发')
  })

  it('renders English Button events on real VamisEditor with vamisEnv.locale taking precedence over amisEnv.locale', async () => {
    const schema: SchemaObject = {
      type: 'button',
      label: 'B',
      onEvent: { click: { actions: [{ actionType: 'toast', msg: 'hi' }] } },
    }
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () =>
        h(VamisEditor, {
          value: schema,
          amisEnv: { locale: 'zh-CN' },
          vamisEnv: { locale: 'en-US' },
        } satisfies Partial<EditorProps>),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const eventTab = Array.from(el.querySelectorAll<HTMLButtonElement>('aside.vamis-editor-right-panel button')).find(
      (btn) => btn.textContent?.trim() === '事件' || btn.textContent?.trim() === 'Events',
    )
    expect(eventTab).toBeTruthy()
    eventTab!.click()
    await flush()

    const clickItem = el.querySelector<HTMLElement>('[data-event-name="click"]')!
    expect(clickItem.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('Click')
    expect(clickItem.querySelector('.vamis-event-item-title')?.getAttribute('title')).toBe('Triggered on click')

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const options = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]'))
    expect(options.map((item) => item.getAttribute('data-event-option'))).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(options.map((item) => item.querySelector('.vamis-event-menu-link')?.textContent?.trim())).toEqual([
      'Click',
      'Mouse enter',
      'Mouse leave',
    ])
  })

  it('re-translates real VamisEditor event panel on reactive vamisEnv.locale changes without rebuilding Manager or mutating Schema/onEvent', async () => {
    const schema: SchemaObject = {
      type: 'button',
      label: 'B',
      onEvent: { click: { actions: [{ actionType: 'toast', msg: 'hi' }], debounce: { wait: 200 } } },
    }
    const schemaSnapshot = JSON.stringify(schema)
    const vamisEnv = reactive({ locale: 'en-US' })
    const modelChanges = vi.fn()
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () =>
        h(VamisEditor, {
          value: schema,
          vamisEnv,
          'onUpdate:modelValue': modelChanges,
        } satisfies Partial<EditorProps> & Record<string, unknown>),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const eventTab = Array.from(el.querySelectorAll<HTMLButtonElement>('aside.vamis-editor-right-panel button')).find(
      (btn) => btn.textContent?.trim() === '事件' || btn.textContent?.trim() === 'Events',
    )!
    eventTab.click()
    await flush()

    const panelBefore = el.querySelector('[data-editor-event-designer]')
    const headerBefore = el.querySelector('[data-event-header="click"]')
    expect(panelBefore?.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('Click')

    vamisEnv.locale = 'zh-CN'
    await flush()

    expect(el.querySelector('[data-editor-event-designer]')).toBe(panelBefore)
    expect(el.querySelector('[data-event-header="click"]')).toBe(headerBefore)
    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('点击')
    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(el.querySelector('[data-event-option="mouseenter"] .vamis-event-menu-link')?.textContent?.trim()).toBe('鼠标移入')
    expect(el.querySelector('[data-event-option="mouseenter"]')?.getAttribute('data-event-option')).toBe('mouseenter')

    vamisEnv.locale = 'en'
    await flush()
    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('Click')
    expect(modelChanges).not.toHaveBeenCalled()
    expect(JSON.stringify(schema)).toBe(schemaSnapshot)
    expect(Object.keys((schema.onEvent as Record<string, unknown>) || {})).toEqual(['click'])
  })

  it('falls back to amisEnv.locale when vamisEnv.locale is unset and follows reactive amisEnv updates until vamisEnv takes precedence', async () => {
    const vamisEnv = reactive<{ locale?: string }>({ locale: undefined })
    const amisEnv = reactive({ locale: 'en-US' })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () =>
        h(VamisEditor, {
          value: { type: 'button', label: 'B', onEvent: { mouseenter: { actions: [] } } },
          vamisEnv,
          amisEnv,
        } satisfies Partial<EditorProps>),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const eventTab = Array.from(el.querySelectorAll<HTMLButtonElement>('aside.vamis-editor-right-panel button')).find(
      (btn) => btn.textContent?.trim() === '事件' || btn.textContent?.trim() === 'Events',
    )!
    eventTab.click()
    await flush()
    expect(el.querySelector('[data-event-name="mouseenter"] .vamis-event-item-title')?.textContent?.trim()).toBe('Mouse enter')

    amisEnv.locale = 'zh-CN'
    await flush()
    expect(el.querySelector('[data-event-name="mouseenter"] .vamis-event-item-title')?.textContent?.trim()).toBe('鼠标移入')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(el.querySelector('[data-event-name="mouseenter"] .vamis-event-item-title')?.textContent?.trim()).toBe('Mouse enter')
  })

  it('uses contract en-US labels for migrated crud events while form, page and input-text keep contract en-US', () => {
    const translate = makeTranslator('en-US')
    expect(eventsForType('input-text', translate).map((item) => item.label)).toEqual([
      'Value change',
      'Focus',
      'Blur',
      'Clear',
    ])
    expect(eventsForType('form', translate).slice(0, 3).map((item) => item.label)).toEqual([
      'Form initialized',
      'Value change',
      'Form item validation succeeded',
    ])
    expect(eventsForType('form', translate).at(-1)?.label).toBe('Mouse leave')
    expect(eventsForType('crud', translate).slice(0, 2).map((item) => item.label)).toEqual([
      'Selection changed',
      'Column toggled',
    ])
    expect(eventsForType('page', translate).map((item) => item.label)).toEqual([
      'Init',
      'Init API finished',
      'Pull refresh',
      'Click',
      'Mouse enter',
      'Mouse leave',
    ])
  })
})
