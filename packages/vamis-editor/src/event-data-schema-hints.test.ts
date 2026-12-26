// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, createApp, h, nextTick, reactive, ref, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { createDefaultEnv, makeTranslator, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import Select from '../../vamis/src/renderers/form/Select.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'
import { ACTION_EVENTS } from '@maxid-open/vamis/contracts'
import { editorEventOptionsFromPlugin, eventsForType, flattenEventVariables, type EditorEventOption } from './event-actions'
import type { RendererPluginEvent } from './plugin'
import { EditorTranslateKey } from './editor-i18n'
import { EditorManager } from './manager'
import EventEditor from './EventEditor.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => {
  const normalizeEditorValue = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''))
  return {
    mountCodeEditor: vi.fn(),
    mountDiffEditor: vi.fn(),
    editorHeight: () => '220px',
    normalizeEditorValue,
    syncEditorPlaceholder: vi.fn(),
    syncOverflowHostTheme: vi.fn(),
    applyEditorTheme: vi.fn(),
    mountFormEditor: vi.fn(),
  }
})

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'select', isFormItem: true, component: Select })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function setNativeTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(textarea, value)
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
}

function openDialogEl(): HTMLElement {
  const dialogs = Array.from(document.body.querySelectorAll<HTMLElement>('[data-event-action-dialog]'))
  const found = dialogs.at(-1)
  if (!found) throw new Error('expected open EventActionDialog')
  return found
}

function variableSnapshot(dialog: HTMLElement) {
  const section = dialog.querySelector<HTMLElement>('[data-event-variables]')
  if (!section) return null
  return {
    heading: section.querySelector('.vamis-event-variables-title')?.textContent?.trim(),
    items: Array.from(section.querySelectorAll<HTMLElement>('[data-event-variable-path]')).map((row) => ({
      path: row.getAttribute('data-event-variable-path'),
      title: row.querySelector('.vamis-event-variable-title')?.textContent?.trim(),
    })),
  }
}

function mountEditorEventPanel(options: {
  initial: SchemaObject
  componentType?: string
  events?: EditorEventOption[]
  locale?: string
}) {
  const manager = new EditorManager({ autoFocus: true }, options.initial)
  const localeState = reactive({ locale: options.locale || 'zh-CN' })
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp({
    render() {
      void manager.state.version
      return h(EventEditor, {
        value: manager.state.schema.onEvent as Record<string, any> | undefined,
        componentType: options.componentType || 'button',
        events: options.events,
        onChange: (next: Record<string, any>) => {
          manager.updateField(String(manager.state.schema.$$id), 'onEvent', next)
        },
      })
    },
  })
  app.provide(EditorTranslateKey, computed(() => makeTranslator(localeState.locale)))
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { manager, localeState, el }
}

describe('G3D-c EditorEventOption dataSchema mapping', () => {
  it('maps contract event dataSchema with deep-cloned recursively localized titles without mutating source metadata', () => {
    const zh = eventsForType('button', makeTranslator('zh-CN')).find((item) => item.name === 'click')!
    const en = eventsForType('button', makeTranslator('en-US')).find((item) => item.name === 'click')!

    expect(zh.dataSchema).toBeInstanceOf(Array)
    const zhRoot = (zh.dataSchema as unknown[])[0] as Record<string, any>
    const enRoot = (en.dataSchema as unknown[])[0] as Record<string, any>
    expect(zhRoot.properties.context.title).toBe('上下文')
    expect(zhRoot.properties.context.properties.nativeEvent.title).toBe('鼠标事件对象')
    expect(enRoot.properties.context.title).toBe('Context')
    expect(enRoot.properties.context.properties.nativeEvent.title).toBe('Mouse event object')
    expect(zhRoot.properties).toHaveProperty('context')
    expect(zhRoot.properties.context.properties).toHaveProperty('nativeEvent')
    expect(zh.name).toBe('click')
    expect((ACTION_EVENTS[0].dataSchema?.[0] as Record<string, any>).properties.context.title).toBe('Action.event.data.context')

    expect(zh.dataSchema).not.toBe(en.dataSchema)
    zhRoot.properties.context.title = 'MUTATED'
    expect(enRoot.properties.context.title).toBe('Context')
    const clickAgain = eventsForType('button', makeTranslator('zh-CN')).find((item) => item.name === 'click')!
    expect(((clickAgain.dataSchema as unknown[])[0] as Record<string, any>).properties.context.title).toBe('上下文')
  })

  it('deep-clones and recursively translates arbitrary nested dataSchema titles including array items only', () => {
    const pluginEvents: RendererPluginEvent[] = [
      {
        eventName: 'custom',
        eventLabel: 'Custom',
        dataSchema: [
          {
            type: 'object',
            title: 'Root title',
            description: 'plain description stays',
            properties: {
              payload: {
                type: 'array',
                title: 'Action.event.data.context',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string', title: '自定义标题', default: '示例值' },
                  },
                },
              },
            },
          },
        ],
      },
    ]
    const translate = (key: string) => `T:${key}`
    const mapped = editorEventOptionsFromPlugin(pluginEvents, translate)
    const schema = (mapped[0].dataSchema as unknown[])[0] as Record<string, any>
    expect(schema.title).toBe('T:Root title')
    expect(schema.properties.payload.title).toBe('T:Action.event.data.context')
    expect(schema.properties.payload.items.properties.label.title).toBe('T:自定义标题')
    expect(schema.properties.payload.items.properties.label.default).toBe('示例值')
    expect(schema.description).toBe('plain description stays')
    expect(Object.keys(schema.properties)).toEqual(['payload'])
    expect(((pluginEvents[0].dataSchema as unknown[])[0] as Record<string, any>).title).toBe('Root title')
  })

  it('keeps legacy function dataSchema(manager) reference without invoking it without manager context', () => {
    const factory = vi.fn(() => [{ type: 'object' }])
    const mapped = editorEventOptionsFromPlugin(
      [{ eventName: 'legacyFn', eventLabel: 'Legacy', dataSchema: factory }],
      makeTranslator('en-US'),
    )
    expect(factory).not.toHaveBeenCalled()
    expect(mapped[0].dataSchema).toBe(factory)
  })
})

describe('G3D-c event dataSchema variable flattening', () => {
  it('flattens nested object properties and array items into stable paths with translated titles', () => {
    const zhClick = eventsForType('button', makeTranslator('zh-CN')).find((item) => item.name === 'click')!
    expect(flattenEventVariables(zhClick.dataSchema)).toEqual([
      { path: 'context', title: '上下文' },
      { path: 'context.nativeEvent', title: '鼠标事件对象' },
    ])

    const complex = [
      {
        type: 'object',
        properties: {
          payload: {
            type: 'object',
            properties: { value: { type: 'string', title: '值标题' } },
          },
          rows: {
            type: 'array',
            title: '行标题',
            items: { type: 'object', properties: { name: { type: 'string', title: '名称' } } },
          },
        },
      },
      { type: 'object', properties: { extra: { type: 'number', title: 'Extra' } } },
    ]
    expect(flattenEventVariables(complex)).toEqual([
      { path: 'payload.value', title: '值标题' },
      { path: 'rows', title: '行标题' },
      { path: 'rows[].name', title: '名称' },
      { path: 'extra', title: 'Extra' },
    ])
  })

  it('returns no hints for missing, non-array or function dataSchema', () => {
    expect(flattenEventVariables(undefined)).toEqual([])
    expect(flattenEventVariables({ type: 'object' })).toEqual([])
    expect(flattenEventVariables(() => [{ properties: { x: { title: 'X' } } }])).toEqual([])
  })
})

describe('G3D-c EventEditor event dataSchema variable hints UI', () => {
  it('shows Action click variable hints on add dialog and updates locale immediately without touching draft, schema or undo', async () => {
    const { manager, localeState } = mountEditorEventPanel({
      initial: { type: 'button', label: '业务按钮标题', onEvent: { click: { actions: [] } } },
    })
    await flush()

    document.querySelector<HTMLElement>('[data-event-name="click"] [data-event-add-action]')!.click()
    await flush()
    let dialog = openDialogEl()
    expect(variableSnapshot(dialog)).toEqual({
      heading: '可用事件变量',
      items: [
        { path: 'context', title: '上下文' },
        { path: 'context.nativeEvent', title: '鼠标事件对象' },
      ],
    })

    dialog.querySelector<HTMLElement>('[data-action-type-option="toast"]')!.click()
    await flush()
    const textarea = dialog.querySelector<HTMLTextAreaElement>('.vamis-form-item[data-name="msg"] textarea')!
    expect(textarea).toBeTruthy()
    setNativeTextareaValue(textarea, '未提交草稿消息')
    await flush()
    expect(textarea.value).toBe('未提交草稿消息')

    const schemaBefore = JSON.stringify(manager.state.schema)
    expect(manager.canUndo).toBe(false)
    localeState.locale = 'en-US'
    await flush()

    dialog = openDialogEl()
    expect(variableSnapshot(dialog)).toEqual({
      heading: 'Available event variables',
      items: [
        { path: 'context', title: 'Context' },
        { path: 'context.nativeEvent', title: 'Mouse event object' },
      ],
    })
    expect(dialog.querySelector<HTMLTextAreaElement>('.vamis-form-item[data-name="msg"] textarea')?.value).toBe('未提交草稿消息')
    expect(JSON.stringify(manager.state.schema)).toBe(schemaBefore)
    expect(manager.canUndo).toBe(false)
    expect((manager.state.schema as SchemaObject).label).toBe('业务按钮标题')

    dialog.querySelector<HTMLButtonElement>('[data-dialog-cancel]')!.click()
    await flush()
    expect(document.querySelector('[data-event-action-dialog]')).toBeNull()
    expect(JSON.stringify(manager.state.schema)).toBe(schemaBefore)
    expect(manager.canUndo).toBe(false)
  })

  it('uses current draftEventName dataSchema in edit dialog and keeps real confirm write-back plus undo/redo intact', async () => {
    const customEvents: EditorEventOption[] = [
      { name: 'click', label: 'Click' },
      {
        name: 'customEvt',
        label: 'CustomEvt',
        dataSchema: [
          { type: 'object', properties: { customPayload: { type: 'object', title: '自定义负载' } } },
        ],
      },
    ]
    const { manager } = mountEditorEventPanel({
      initial: {
        type: 'button',
        label: '业务标签',
        onEvent: { customEvt: { actions: [{ actionType: 'toast', msg: '初始文案' }] } },
      },
      events: customEvents,
    })
    await flush()

    document.querySelector<HTMLElement>('[data-event-name="customEvt"] [data-action-edit]')!.click()
    await flush()
    const dialog = openDialogEl()
    expect(variableSnapshot(dialog)).toEqual({
      heading: '可用事件变量',
      items: [{ path: 'customPayload', title: '自定义负载' }],
    })

    const textarea = dialog.querySelector<HTMLTextAreaElement>('.vamis-form-item[data-name="msg"] textarea')!
    setNativeTextareaValue(textarea, '修改后文案')
    await flush()
    dialog.querySelector<HTMLButtonElement>('[data-dialog-confirm]')!.click()
    await flush()

    const afterConfirm = manager.state.schema.onEvent as Record<string, any>
    expect(afterConfirm.customEvt.actions[0]).toMatchObject({ actionType: 'toast', msg: '修改后文案' })
    expect(manager.state.schema.label).toBe('业务标签')
    expect(manager.canUndo).toBe(true)

    manager.undo()
    await flush()
    expect(((manager.state.schema.onEvent as Record<string, any>).customEvt.actions[0] as SchemaObject).msg).toBe('初始文案')
    manager.redo()
    await flush()
    expect(((manager.state.schema.onEvent as Record<string, any>).customEvt.actions[0] as SchemaObject).msg).toBe('修改后文案')
  })

  it('keeps legacy function dataSchema and missing dataSchema compatible without rendering an empty hint box', async () => {
    const factory = vi.fn(() => [{ type: 'object', properties: { x: { title: 'X' } } }])
    const events: EditorEventOption[] = [
      { name: 'fnEvt', label: 'FnEvt', dataSchema: factory },
      { name: 'plainEvt', label: 'PlainEvt' },
    ]
    mountEditorEventPanel({
      initial: { type: 'button', label: 'B', onEvent: { fnEvt: { actions: [] }, plainEvt: { actions: [] } } },
      events,
    })
    await flush()

    document.querySelector<HTMLElement>('[data-event-name="fnEvt"] [data-event-add-action]')!.click()
    await flush()
    expect(openDialogEl()).toBeTruthy()
    expect(document.querySelector('[data-event-variables]')).toBeNull()
    expect(factory).not.toHaveBeenCalled()

    openDialogEl().querySelector<HTMLButtonElement>('[data-dialog-cancel]')!.click()
    await flush()
    document.querySelector<HTMLElement>('[data-event-name="plainEvt"] [data-event-add-action]')!.click()
    await flush()
    expect(openDialogEl()).toBeTruthy()
    expect(document.querySelector('[data-event-variables]')).toBeNull()
  })

  it('resolves real runtime Action click payload at event.context.nativeEvent.type matching hinted context path', async () => {
    const option = eventsForType('button', makeTranslator('en-US')).find((item) => item.name === 'click')!
    const hints = flattenEventVariables(option.dataSchema)
    const nativeHint = hints.find((hint) => hint.path === 'context.nativeEvent')!
    expect(nativeHint).toBeTruthy()

    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const schema: SchemaObject = {
      type: 'button',
      label: '真实契约按钮',
      onEvent: {
        click: {
          actions: [
            {
              actionType: 'toast',
              msg: `\${event.${nativeHint.path}.type}`,
            },
          ],
        },
      },
    }
    const app: App = createApp({
      render: () => h(VamisRoot, { schema, env: { notify, parseLocation: false } }),
    })
    app.use(createPinia())
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    await flush()

    const button = host.querySelector<HTMLButtonElement>('button')!
    expect(button).toBeTruthy()
    button.click()

    const started = Date.now()
    while (!notify.mock.calls.length && Date.now() - started < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      await nextTick()
    }
    expect(notify).toHaveBeenCalled()
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('click')
    expect(hints.map((hint) => hint.path)).toEqual(['context', 'context.nativeEvent'])
  })
})
