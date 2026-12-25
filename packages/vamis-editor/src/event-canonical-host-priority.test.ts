// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'

const contractScenario = vi.hoisted(() => ({ mode: 'unsupported' as 'unsupported' | 'absent' }))

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  return {
    ...actual,
    getComponentContract: (type: string) => {
      const key = type.toLowerCase()
      if (key === 'button' || key === 'action') {
        if (contractScenario.mode === 'unsupported') {
          return {
            status: 'unsupported' as const,
            requestedType: type,
            canonicalType: 'action',
            diagnostics: [
              {
                type: key,
                path: 'contract.protocol',
                reason: `Unsupported contract protocol 9 for ${key}; expected protocol 1`,
              },
            ],
          }
        }
        return { status: 'absent' as const, requestedType: type }
      }
      return actual.getComponentContract(type)
    },
  }
})

import { EditorManager, EditorManagerKey } from './manager'
import { BasePlugin } from './plugin'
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

function mountPanel(manager: EditorManager, value: SchemaObject) {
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
  app.provide(EditorManagerKey, manager)
  app.mount(el)
  mounted.push({ app, el })
  return { el, model }
}

async function menuNames(el: HTMLElement): Promise<string[]> {
  if (!el.querySelector('[data-event-menu]')) {
    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
  }
  return Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]')).map(
    (node) => node.getAttribute('data-event-option') || '',
  )
}

class CanonicalDynamicHostPlugin extends BasePlugin {
  rendererName = 'action'
  events = (schema: SchemaObject) => {
    if (schema.mode === 'empty') return []
    if (schema.variant === 'pro') return [{ eventName: 'proEvt', eventLabel: '专业宿主事件' }]
    return [{ eventName: 'baseEvt', eventLabel: '基础宿主事件' }]
  }
}

describe('canonical host events priority over broken or absent built-in contract', () => {
  it('returns dynamic canonical host events before unsupported/absent contract and keeps explicit [] takeover', async () => {
    class NoButtonEventsPlugin extends BasePlugin {
      rendererName = 'button'
      // 故意不声明 events，确保 button 请求自身没有宿主覆盖
    }

    for (const mode of ['unsupported', 'absent'] as const) {
      contractScenario.mode = mode
      const manager = new EditorManager(
        { disableBultinPlugin: true, autoFocus: false, plugins: [CanonicalDynamicHostPlugin, NoButtonEventsPlugin] },
        { type: 'button' },
      )

      const namesOf = (schema: SchemaObject) => manager.getPluginEvents('button', schema)?.map((item) => item.eventName)
      expect(namesOf({ type: 'button', variant: 'basic' })).toEqual(['baseEvt'])
      expect(namesOf({ type: 'button', variant: 'pro' })).toEqual(['proEvt'])
      expect(namesOf({ type: 'button', mode: 'empty' })).toEqual([])

      const { el, model } = mountPanel(manager, { type: 'button', variant: 'basic' })
      await flush()
      expect(await menuNames(el)).toEqual(['baseEvt'])

      model.variant = 'pro'
      await flush()
      expect(await menuNames(el)).toEqual(['proEvt'])

      model.mode = 'empty'
      await flush()
      expect(await menuNames(el)).toEqual([])
    }
  })
})
