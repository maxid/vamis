// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager, EditorManagerKey } from './manager'
import { BasePlugin, type RendererPluginAction } from './plugin'
import { eventsForType } from './event-actions'
import SchemaControls from './SchemaControls.vue'
import './builtins'

const mounted: Array<{ app: App; el: HTMLElement }> = []

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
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
  mounted.push({ app, el })
  return { el, model }
}

async function menuOptions(el: HTMLElement): Promise<string[]> {
  if (!el.querySelector('[data-event-menu]')) {
    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
  }
  return Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map((node) =>
    node.getAttribute('data-event-option') || '',
  )
}

describe('shared editor event resolver chain', () => {
  it('shares host > contract > legacy resolution across Manager and eventsForType, honors [] and dynamic events, keeps prefill out of host map and actions intact', async () => {
    const noBuiltin = new EditorManager({ disableBultinPlugin: true, autoFocus: false }, { type: 'button' })
    expect(noBuiltin.getPluginEvents('button', { type: 'button' })?.map((item) => item.eventName)).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(noBuiltin.getPluginEvents('button', { type: 'button' })?.map((item) => item.eventName)).toEqual(
      eventsForType('button').map((item) => item.name),
    )

    const builtinManager = new EditorManager({ autoFocus: false }, { type: 'input-text' })
    expect(builtinManager.pluginEvents['button']).toBeUndefined()
    expect(builtinManager.pluginEvents['input-text']).toBeUndefined()
    expect(builtinManager.getPluginEvents('input-text', { type: 'input-text' })?.map((item) => item.eventName)).toEqual(
      eventsForType('input-text').map((item) => item.name),
    )

    const hostActions: RendererPluginAction[] = [{ actionType: 'hostOnly', actionLabel: '宿主动作' }]

    class HostButtonPlugin extends BasePlugin {
      rendererName = 'button'
      events = (schema: SchemaObject) =>
        schema.mode === 'empty'
          ? []
          : [{ eventName: 'hostDynamic', eventLabel: '宿主动态事件' }]
      actions = hostActions
    }

    const hostManager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false, plugins: [HostButtonPlugin] },
      { type: 'button', mode: 'empty' },
    )
    expect(hostManager.getPluginEvents('button', { type: 'button', mode: 'empty' })).toEqual([])
    expect(hostManager.getPluginEvents('button', { type: 'button', mode: 'pro' })?.map((item) => item.eventName)).toEqual([
      'hostDynamic',
    ])

    const { el, model } = mountEventPanel(hostManager, { type: 'button', mode: 'empty' })
    await flush()
    expect(await menuOptions(el)).toEqual([])
    expect(hostManager.getPluginActions('button')).toEqual(hostActions)

    model.mode = 'pro'
    await flush()
    expect(await menuOptions(el)).toEqual(['hostDynamic'])
  })

  it('checks canonical host events before shared contract while preserving submit/reset panel fallbacks', async () => {
    class CanonicalHostPlugin extends BasePlugin {
      rendererName = 'action'
      events = [{ eventName: 'canonicalHostEvt', eventLabel: '规范宿主事件' }]
    }

    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false, plugins: [CanonicalHostPlugin] },
      { type: 'button', label: 'B' },
    )
    expect(manager.getPluginEvents('button', { type: 'button' })?.map((item) => item.eventName)).toEqual([
      'canonicalHostEvt',
    ])
    expect(manager.getPluginEvents('submit', { type: 'submit' })?.map((item) => item.eventName)).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])

    const submitPanel = mountEventPanel(manager, { type: 'submit' })
    await flush()
    expect(submitPanel.el.querySelector('[data-event-name="click"]')).toBeTruthy()
    expect(await menuOptions(submitPanel.el)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const resetManager = new EditorManager({ autoFocus: false }, { type: 'reset' })
    const resetNoHost = mountEventPanel(undefined, { type: 'reset' })
    const resetWithHost = mountEventPanel(resetManager, { type: 'reset' })
    await flush()
    expect(resetNoHost.el.querySelector('[data-event-name="click"]')).toBeNull()
    expect(resetWithHost.el.querySelector('[data-event-name="click"]')).toBeNull()
    expect(await menuOptions(resetNoHost.el)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(await menuOptions(resetWithHost.el)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })
})
