// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { registerRenderer, setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_EVENTS } from '@maxid-open/vamis/contracts'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'
import { EditorManager, EditorManagerKey } from './manager'
import {
  BasePlugin,
  type RendererInfoResolveEventContext,
  type RendererPluginAction,
  type RendererPluginEvent,
} from './plugin'
import { eventsForType } from './event-actions'
import { panelTabTitlesForBody } from './panels'
import SchemaControls from './SchemaControls.vue'
import './builtins'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })
registerRenderer({ type: 'host-widget', component: { render: () => null } })
registerRenderer({ type: 'host-alias', component: { render: () => null } })

const mountedApps: Array<{ app: App; el: HTMLElement }> = []

afterEach(async () => {
  while (mountedApps.length) {
    const item = mountedApps.pop()!
    item.app.unmount()
    item.el.remove()
  }
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountEventPanel(manager: EditorManager | undefined, value: SchemaObject) {
  const model = reactive<SchemaObject>(JSON.parse(JSON.stringify(value)))
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp({
    render: () =>
      h(SchemaControls, {
        nodes: [{ type: 'event-editor', name: 'onEvent' }],
        value: model,
        onPatch: (name: string, next: unknown) => {
          Object.assign(model, setByPathCopy({}, name, next))
          if (next === undefined) delete model[name]
        },
      }),
  })
  if (manager) app.provide(EditorManagerKey, manager)
  app.mount(el)
  mountedApps.push({ app, el })
  return { el, model }
}

describe('plugin event/action metadata', () => {
  it('indexes declared plugin events and actions by rendererName', () => {
    const events: RendererPluginEvent[] = [{ eventName: 'ready', eventLabel: '就绪' }]
    const actions: RendererPluginAction[] = [{ actionType: 'hostAction', actionLabel: '宿主动作' }]

    class HostPlugin extends BasePlugin {
      rendererName = 'host-widget'
      events = events
      actions = actions
    }

    class NoMetaPlugin extends BasePlugin {
      rendererName = 'no-meta-widget'
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false, plugins: [HostPlugin, NoMetaPlugin] },
      { type: 'host-widget' },
    )

    expect(manager.pluginEvents['host-widget']).toBe(events)
    expect(manager.pluginActions['host-widget']).toBe(actions)
    expect(manager.pluginEvents['no-meta-widget']).toBeUndefined()
    expect(manager.pluginActions['no-meta-widget']).toBeUndefined()
  })

  it('resolves array or schema-driven function events for a rendererName and leaves unregistered names unresolved', () => {
    class DynamicPlugin extends BasePlugin {
      rendererName = 'dynamic-widget'
      events = (schema: SchemaObject) => [
        { eventName: schema.mode === 'pro' ? 'proReady' : 'ready', eventLabel: schema.mode === 'pro' ? '专业就绪' : '就绪' },
      ]
    }

    class StaticPlugin extends BasePlugin {
      rendererName = 'static-widget'
      events = [{ eventName: 'change', eventLabel: '变化' }]
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false, plugins: [DynamicPlugin, StaticPlugin] },
      { type: 'dynamic-widget' },
    )

    expect(manager.getPluginEvents('dynamic-widget', { type: 'dynamic-widget', mode: 'pro' })?.map((item) => item.eventName)).toEqual([
      'proReady',
    ])
    expect(manager.getPluginEvents('dynamic-widget', { type: 'dynamic-widget', mode: 'basic' })?.map((item) => item.eventName)).toEqual([
      'ready',
    ])
    expect(manager.getPluginEvents('static-widget', { type: 'static-widget' })).toEqual([
      { eventName: 'change', eventLabel: '变化' },
    ])
    expect(manager.getPluginEvents('missing-widget', { type: 'missing-widget' })).toBeUndefined()
  })

  it('declares button events on the existing palette plugin without creating duplicate material plugins', () => {
    const manager = new EditorManager({ autoFocus: false }, { type: 'button', body: [] })
    const buttonPlugins = manager.plugins.filter((plugin) => plugin.rendererName === 'button')

    expect(buttonPlugins).toHaveLength(1)
    expect(manager.getPluginEvents('button', { type: 'button' })).toEqual([
      { eventName: 'click', eventLabel: 'Action.event.click', description: 'Action.event.click.description', defaultShow: true, dataSchema: expect.any(Array) },
      { eventName: 'mouseenter', eventLabel: 'Action.event.mouseenter', description: 'Action.event.mouseenter.description', dataSchema: expect.any(Array) },
      { eventName: 'mouseleave', eventLabel: 'Action.event.mouseleave', description: 'Action.event.mouseleave.description', dataSchema: expect.any(Array) },
    ])
  })

  it('serves built-in button plugin and real event panel options from the shared component contract', async () => {
    const manager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    expect(manager.getPluginEvents('button', { type: 'button' })).toEqual(
      ACTION_EVENTS.map((item) => ({ ...item })),
    )

    const { el } = mountEventPanel(manager, { type: 'button', label: 'B' })
    await flush()

    const defaultItem = el.querySelector<HTMLElement>('[data-event-name="click"]')
    expect(defaultItem?.textContent).toContain('点击')
    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const options = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map((item) =>
      item.getAttribute('data-event-option'),
    )
    expect(options).toEqual(ACTION_EVENTS.map((item) => item.eventName))
  })

  it('moves form/page to contract events without plugin events while crud stays on the pre-migration list', () => {
    const manager = new EditorManager({ autoFocus: false }, { type: 'page', body: [] })

    const inputOwner = manager.plugins.find((plugin) => plugin.rendererName === 'input-text' && plugin.events !== undefined)
    expect(inputOwner).toBeUndefined()
    expect(manager.getPluginEvents('input-text', { type: 'input-text' })?.map((item) => item.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
    ])

    const formOwner = manager.plugins.find((plugin) => plugin.rendererName === 'form' && plugin.events !== undefined)
    expect(formOwner).toBeUndefined()
    const formManagerEvents = manager.getPluginEvents('form', { type: 'form' }) || []
    expect(formManagerEvents.map((e) => e.eventName)).toEqual(eventsForType('form').map((e) => e.name))
    expect(formManagerEvents.find((e) => e.eventName === 'formItemValidateError')?.dataSchema).toBeTruthy()

    const pageOwner = manager.plugins.find((plugin) => plugin.rendererName === 'page' && plugin.events !== undefined)
    expect(pageOwner).toBeUndefined()
    expect(manager.getPluginEvents('page', { type: 'page' })?.map((event) => event.eventName)).toEqual([
      'init',
      'inited',
      'pullRefresh',
      'click',
      'mouseenter',
      'mouseleave',
    ])

    for (const type of ['crud']) {
      const expected = eventsForType(type).map(({ name, label, description, defaultShow, strongDesc }) => ({
        eventName: name,
        eventLabel: label,
        ...(description !== undefined ? { description } : {}),
        ...(defaultShow !== undefined ? { defaultShow } : {}),
        ...(strongDesc !== undefined ? { strongDesc } : {}),
      }))
      const owner = manager.plugins.find((plugin) => plugin.rendererName === type && plugin.events !== undefined)
      expect(owner, `${type} plugin owns events`).toBeTruthy()
      expect(manager.getPluginEvents(type, { type })).toEqual(expected)
    }
  })

  it('renders button events from plugin metadata through the public event-editor path without stacking fallback events', async () => {
    const manager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    manager.pluginEvents.button = [
      { eventName: 'click', eventLabel: '插件点击', description: '插件点击说明', defaultShow: true },
      { eventName: 'hostPing', eventLabel: '宿主 Ping' },
    ]
    const { el } = mountEventPanel(manager, { type: 'button', label: 'B' })
    await flush()

    const defaultItem = el.querySelector<HTMLElement>('[data-event-name="click"]')
    expect(defaultItem).toBeTruthy()
    expect(defaultItem!.textContent).toContain('插件点击')

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const options = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map((item) =>
      item.getAttribute('data-event-option'),
    )
    expect(options).toEqual(['click', 'hostPing'])
    expect(el.querySelector('[data-event-option="mouseenter"]')).toBeNull()
  })

  it('lets a host plugin user select its declared events and actions and writes clean onEvent schema', async () => {
    class HostPlugin extends BasePlugin {
      name = '宿主组件'
      rendererName = 'host-widget'
      events = [{ eventName: 'hostReady', eventLabel: '宿主就绪', description: '宿主就绪时触发' }]
      actions: RendererPluginAction[] = [
        {
          actionType: 'hostNotify',
          actionLabel: '宿主通知',
          description: '调用宿主通知能力',
          fields: [{ key: 'text', label: '通知内容', control: 'text', defaultValue: '默认通知' }],
        },
      ]
      panelBody = [{ type: 'event-editor', name: 'onEvent' }]
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: true, plugins: [HostPlugin] },
      { type: 'host-widget' },
    )
    const { el, model } = mountEventPanel(manager, { type: 'host-widget' })
    await flush()

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const eventOptions = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map((item) =>
      item.getAttribute('data-event-option'),
    )
    expect(eventOptions).toEqual(['hostReady'])
    el.querySelector<HTMLElement>('[data-event-option="hostReady"]')!.click()
    await flush()

    const item = el.querySelector<HTMLElement>('[data-event-name="hostReady"]')!
    expect(item.textContent).toContain('宿主就绪')
    item.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()

    const dialog = document.body.querySelector<HTMLElement>('[data-event-action-dialog]')!
    expect(dialog).toBeTruthy()
    const actionOption = dialog.querySelector<HTMLElement>('[data-action-type-option="hostNotify"]')
    expect(actionOption, 'host action option visible').toBeTruthy()
    actionOption!.click()
    await flush()
    ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
    await flush()

    expect(model.onEvent).toEqual({
      hostReady: { actions: [{ actionType: 'hostNotify', text: '默认通知' }] },
    })
    expect(item.textContent).toContain('宿主通知')
  })

  it('does not auto-add an event tab for panels without an event-editor node even when plugin events exist', () => {
    class HostPlugin extends BasePlugin {
      name = '纯属性宿主组件'
      description = '宿主组件'
      rendererName = 'host-widget'
      events = [{ eventName: 'hostReady', eventLabel: '宿主就绪' }]
      panelBody = [{ type: 'input-text', name: 'title', label: '标题' }]
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: true, plugins: [HostPlugin] },
      { type: 'host-widget' },
    )
    const panels = manager.buildPanels()
    const body = panels[0]?.body

    expect(body).toEqual([{ type: 'input-text', name: 'title', label: '标题' }])
    expect(panelTabTitlesForBody(body)).toEqual(['属性', '外观'])
    expect(panelTabTitlesForBody([{ type: 'event-editor', name: 'onEvent' }])).toEqual(['属性', '外观', '事件'])
  })

  it('still serves event-actions fallback events for unmigrated types through the renderer path', async () => {
    const manager = new EditorManager({ disableBultinPlugin: true, autoFocus: false }, { type: 'crud2' })
    for (const type of ['crud2', 'action', 'tpl']) {
      const { el } = mountEventPanel(manager, { type })
      await flush()
      el.querySelector<HTMLElement>('[data-add-event]')!.click()
      await flush()
      const options = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map((item) =>
        item.getAttribute('data-event-option'),
      )
      expect(options).toEqual(eventsForType(type).map((item) => item.name))
    }
  })

  it('serves action alias plugin events from contract and keeps no-manager button/submit/reset fallbacks on baseline', async () => {
    const manager = new EditorManager({ autoFocus: false }, { type: 'action', label: 'A' })
    expect(manager.getPluginEvents('action', { type: 'action' })).toEqual(
      ACTION_EVENTS.map((item) => ({ ...item })),
    )

    const actionPanel = mountEventPanel(manager, { type: 'action', label: 'A' })
    await flush()
    actionPanel.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(Array.from(actionPanel.el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual(
      ACTION_EVENTS.map((item) => item.eventName),
    )

    for (const type of ['button', 'action', 'submit']) {
      const { el } = mountEventPanel(undefined, { type })
      await flush()
      expect(el.querySelector('[data-event-name="click"]')?.textContent).toContain('点击')
      el.querySelector<HTMLElement>('[data-add-event]')!.click()
      await flush()
      expect(Array.from(el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual(
        ACTION_EVENTS.map((item) => item.eventName),
      )
    }

    const resetPanel = mountEventPanel(undefined, { type: 'reset' })
    await flush()
    expect(resetPanel.el.querySelector('[data-event-name="click"]')).toBeNull()
    resetPanel.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(Array.from(resetPanel.el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])
  })

  it('evaluates schema-driven plugin event functions against the live panel schema', async () => {
    class DynamicHostPlugin extends BasePlugin {
      rendererName = 'dynamic-host'
      events = (schema: SchemaObject) => [
        schema.variant === 'pro'
          ? { eventName: 'proEvent', eventLabel: '专业事件' }
          : { eventName: 'basicEvent', eventLabel: '基础事件' },
      ]
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false, plugins: [DynamicHostPlugin] },
      { type: 'dynamic-host' },
    )
    const { el, model } = mountEventPanel(manager, { type: 'dynamic-host', variant: 'basic' })
    await flush()

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(Array.from(el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual([
      'basicEvent',
    ])

    model.variant = 'pro'
    await flush()
    expect(Array.from(el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual([
      'proEvent',
    ])
  })

  it('keeps manager onEvent writes and undo/redo contracts when events come from plugin metadata', async () => {
    const manager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render() {
        void manager.state.version
        return h(SchemaControls, {
          nodes: [{ type: 'event-editor', name: 'onEvent' }],
          value: manager.activeNode?.schema || {},
          onPatch: (name: string, next: unknown) => {
            manager.updateField(manager.activeId, name, next)
          },
        })
      },
    })
    app.provide(EditorManagerKey, manager)
    app.mount(el)
    mountedApps.push({ app, el })
    await flush()

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    el.querySelector<HTMLElement>('[data-event-option="mouseenter"]')!.click()
    await flush()

    const written = JSON.parse(JSON.stringify(manager.value.onEvent || {}))
    expect(written.mouseenter).toEqual({ actions: [] })
    expect(JSON.stringify(written)).not.toContain('$$id')

    manager.undo()
    expect(manager.value.onEvent).toBeUndefined()
    manager.redo()
    expect(manager.value.onEvent).toEqual(written)
  })

  it('resolves plugin metadata by the active node rendererName when it differs from schema type', async () => {
    class AliasPlugin extends BasePlugin {
      name = '别名组件'
      rendererName = 'custom-renderer'
      events = [{ eventName: 'aliasReady', eventLabel: '别名就绪' }]
      getRendererInfo(context: RendererInfoResolveEventContext) {
        if (context.schema.type !== 'host-alias' || !context.schema.$$id) return
        return { name: this.name, rendererName: this.rendererName, isBaseComponent: true }
      }
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: true, plugins: [AliasPlugin] },
      { type: 'host-alias' },
    )
    expect(manager.activeNode?.info?.rendererName).toBe('custom-renderer')
    const { el } = mountEventPanel(manager, manager.activeNode!.schema)
    await flush()

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(Array.from(el.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option'))).toEqual([
      'aliasReady',
    ])
  })
})
