// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { INPUT_TEXT_EVENTS } from '@maxid-open/vamis/contracts'
import { eventsForType, flattenEventVariables } from './event-actions'
import { makeTranslator } from '@maxid-open/vamis-core'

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

function mountSchema(schema: SchemaObject, notify = vi.fn(), extraEnv: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    render: () => h(VamisRoot, { schema, env: { notify, parseLocation: false, ...extraEnv } }),
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return { host, notify }
}

function setNativeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function schemaPropMap(eventName: string, type = 'input-text') {
  const menuSchema = eventName === 'click' || eventName === 'enter' ? { type, options: [{ label: 'A', value: 'a' }] } : undefined
  const opt = eventsForType(type, makeTranslator('zh-CN'), menuSchema).find((item) => item.name === eventName)!
  const root = (opt.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, unknown>; title?: string }> }>)[0]
  return { props: root.properties, hints: flattenEventVariables(opt.dataSchema) }
}

describe('P-IT InputText runtime events match contract dataSchema', () => {
  it('fires change/focus/blur/clear once per real action with event.data.value, [name] and nativeEvent matching declared dataSchema', async () => {
    const notify = vi.fn()
    const { host } = mountSchema(
      {
        type: 'form',
        body: [{
        type: 'input-text',
        name: 'textA',
        label: '文本A',
        clearable: true,
        resetValue: 'DEF',
        value: 'start',
        onEvent: {
          focus: { actions: [{ actionType: 'toast', msg: 'focus|${event.data.value}|${event.data.textA}|${event.context.nativeEvent.type}' }] },
          blur: { actions: [{ actionType: 'toast', msg: 'blur|${event.data.value}|${event.data.textA}|${event.context.nativeEvent.type}' }] },
          change: { actions: [{ actionType: 'toast', msg: 'change|${event.data.value}|${event.data.textA}|${event.type}' }] },
          clear: { actions: [{ actionType: 'toast', msg: 'clear|${event.data.value}|${event.data.textA}|${event.type}' }] },
        },
        }],
      },
      notify,
    )
    await flush()

    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native')!
    input.dispatchEvent(new FocusEvent('focus'))
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(1))
    expect(String(notify.mock.calls[0][1])).toBe('focus|start|start|focus')

    setNativeInput(input, 'typed')
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(2))
    expect(String(notify.mock.calls[1][1])).toBe('change|typed|typed|change')
    await new Promise((resolve) => setTimeout(resolve, 320))
    await flush()

    input.dispatchEvent(new FocusEvent('blur'))
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(3))
    expect(String(notify.mock.calls[2][1])).toBe('blur|typed|typed|blur')

    host.querySelector<HTMLButtonElement>('button.vamis-select__clear')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(5))
    expect(notify.mock.calls.slice(3).map((c) => String(c[1])).sort()).toEqual(['change|DEF|DEF|change', 'clear|DEF|DEF|clear'])
    expect(notify.mock.calls).toHaveLength(5)

    for (const name of ['change', 'clear']) {
      const { props, hints } = schemaPropMap(name)
      expect(Object.keys(props)).toEqual(['data'])
      expect(props.data.properties).toHaveProperty('value')
      expect(hints.map((h) => h.path)).toEqual(['data', 'data.value'])
    }
    for (const name of ['focus', 'blur']) {
      const { props, hints } = schemaPropMap(name)
      expect(Object.keys(props).sort()).toEqual(['context', 'data'])
      expect(props.context.properties).toHaveProperty('nativeEvent')
      expect(hints.map((h) => h.path)).toContain('context.nativeEvent.type')
    }
  })
})

describe('P-IT password review/encrypt runtime events', () => {
  it('toggles native input type via reveal button and fires review then encrypt exactly once with value and no nativeEvent in dataSchema', async () => {
    const notify = vi.fn()
    const { host } = mountSchema(
      {
        type: 'form',
        body: [{
          type: 'input-password',
          name: 'pwd',
          label: '密码',
          value: 's3cr3t',
          onEvent: {
            review: { actions: [{ actionType: 'toast', msg: 'review|${event.data.value}|${event.data.pwd}|${event.type}' }] },
            encrypt: { actions: [{ actionType: 'toast', msg: 'encrypt|${event.data.value}|${event.data.pwd}|${event.type}' }] },
          },
        }],
      },
      notify,
    )
    await flush()

    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native')!
    expect(input.type).toBe('password')
    host.querySelector<HTMLButtonElement>('.vamis-text-control__reveal')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(1))
    await flush()
    expect(input.type).toBe('text')
    expect(String(notify.mock.calls[0][1])).toBe('review|s3cr3t|s3cr3t|review')

    host.querySelector<HTMLButtonElement>('.vamis-text-control__reveal')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(2))
    await flush()
    expect(input.type).toBe('password')
    expect(String(notify.mock.calls[1][1])).toBe('encrypt|s3cr3t|s3cr3t|encrypt')
    expect(notify.mock.calls).toHaveLength(2)

    for (const name of ['review', 'encrypt']) {
      const { props } = schemaPropMap(name, 'input-password')
      expect(Object.keys(props)).toEqual(['data'])
      expect(props.data.properties).toHaveProperty('value')
    }
    expect(eventsForType('input-text', makeTranslator('zh-CN')).map((e) => e.name)).not.toContain('review')
  })
})

describe('P-IT suggest click/enter runtime scenario events', () => {
  it('emits suggest click once and creatable enter once with native context while plain non-suggest Enter emits no enter event', async () => {
    const notify = vi.fn()
    const { host } = mountSchema(
      {
        type: 'form',
        body: [
          {
            type: 'input-text',
            name: 'q',
            options: [{ label: 'Alpha', value: 'alpha' }],
            onEvent: {
              click: { actions: [{ actionType: 'toast', msg: 'click|${event.context.nativeEvent.type}|${event.type}' }] },
              enter: { actions: [{ actionType: 'toast', msg: 'enter|${event.data.value}|${event.context.nativeEvent.type}|${event.type}' }] },
            },
          },
          {
            type: 'input-text',
            name: 'plain',
            onEvent: {
              enter: { actions: [{ actionType: 'toast', msg: 'PLAIN-ENTER-SHOULD-NOT-FIRE' }] },
            },
          },
        ],
      },
      notify,
    )
    await flush()

    const inputs = host.querySelectorAll<HTMLInputElement>('input.vamis-text-control__native')
    const suggestInput = inputs[0]
    suggestInput.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(1))
    expect(String(notify.mock.calls[0][1])).toBe('click|click|click')

    setNativeInput(suggestInput, 'zzz-unmatched')
    await flush()
    suggestInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.length).toBe(2))
    expect(String(notify.mock.calls[1][1])).toBe('enter|zzz-unmatched|keydown|enter')

    const plainInput = inputs[1]
    plainInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    expect(notify.mock.calls.filter((c) => String(c[1]).includes('PLAIN-ENTER'))).toHaveLength(0)
    expect(notify.mock.calls).toHaveLength(2)

    for (const name of ['click', 'enter']) {
      const { hints } = schemaPropMap(name)
      expect(hints.map((h) => h.path)).toContain('context.nativeEvent.type')
      expect(hints.map((h) => h.path)).toContain('data.value')
    }
  })
})
