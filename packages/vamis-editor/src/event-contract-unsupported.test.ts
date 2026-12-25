// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  const unsupportedFor = (requestedType: string) => ({
    status: 'unsupported' as const,
    requestedType,
    canonicalType: requestedType,
    diagnostics: [
      {
        type: requestedType,
        path: 'contract.protocol',
        reason: `Unsupported contract protocol 2 for ${requestedType}; expected protocol 1`,
      },
    ],
  })
  return {
    ...actual,
    getComponentContract: (type: string) => {
      const key = type.toLowerCase()
      if (key === 'crud2' || key === 'tpl') return unsupportedFor(key)
      return actual.getComponentContract(type)
    },
    getComponentContractLocales: (type: string) => {
      const key = type.toLowerCase()
      if (key === 'crud2' || key === 'tpl') return unsupportedFor(key)
      return actual.getComponentContractLocales(type)
    },
  }
})

import { EditorManager, EditorManagerKey } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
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

function mountPanel(manager: EditorManager | undefined, value: SchemaObject) {
  const model = reactive<SchemaObject>(JSON.parse(JSON.stringify(value)))
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp({
    render: () =>
      h(SchemaControls, {
        nodes: [{ type: 'event-editor', name: 'onEvent' }],
        value: model,
        onPatch: (name: string, next: unknown) => Object.assign(model, setByPathCopy({}, name, next)),
      }),
  })
  if (manager) app.provide(EditorManagerKey, manager)
  app.mount(el)
  mounted.push({ app, el })
  return el
}

describe('unsupported component contract in editor event resolution', () => {
  it('blocks legacy/generic fake events, exposes type/path/reason diagnostics, and leaves other components working', async () => {
    expect(eventsForType('crud2')).toEqual([])
    expect(eventsForType('tpl')).toEqual([])
    expect(eventsForType('button').map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const pure = resolveEditorEvents({ type: 'crud2', includeGeneric: true })
    expect(pure.events).toEqual([])
    expect(pure.diagnostics[0]).toMatchObject({ type: 'crud2', path: 'contract.protocol' })

    const manager = new EditorManager({ autoFocus: false }, { type: 'crud2' })
    expect(manager.getPluginEvents('crud2', { type: 'crud2' })).toEqual([])
    expect(manager.getEventContractDiagnostics()).toContainEqual(
      expect.objectContaining({ type: 'crud2', path: 'contract.protocol', reason: expect.stringContaining('protocol') }),
    )

    const crudEl = mountPanel(manager, { type: 'crud2' })
    const tplNoManagerEl = mountPanel(undefined, { type: 'tpl' })
    const buttonEl = mountPanel(manager, { type: 'button' })
    await flush()

    expect(crudEl.querySelectorAll('[data-event-name]').length).toBe(0)
    expect(crudEl.querySelector('[data-add-event]')).toBeTruthy()
    crudEl.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(crudEl.querySelectorAll('[data-event-option]').length).toBe(0)

    tplNoManagerEl.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(tplNoManagerEl.querySelectorAll('[data-event-option]').length).toBe(0)

    buttonEl.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(
      Array.from(buttonEl.querySelectorAll('[data-event-option]')).map((n) => n.getAttribute('data-event-option')),
    ).toEqual(['click', 'mouseenter', 'mouseleave'])
  })
})
