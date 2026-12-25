import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ACTION_EVENT, ACTION_EVENTS, type ActionEventContext, type ActionEventName } from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function waitFor(check: () => boolean, timeout = 3000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

describe('Button events contract shared by runtime and editor', () => {
  it('dispatches contract event names from real Button user interactions and exposes matching context data', async () => {
    const eventNames: ActionEventName[] = ACTION_EVENTS.map((item) => item.eventName)
    expect(ACTION_EVENT).toEqual({ click: 'click', mouseenter: 'mouseenter', mouseleave: 'mouseleave' })
    expect(eventNames).toEqual([ACTION_EVENT.click, ACTION_EVENT.mouseenter, ACTION_EVENT.mouseleave])

    const notify = vi.fn()
    const onEvent = Object.fromEntries(
      ACTION_EVENTS.map((item) => [
        item.eventName,
        {
          actions: [
            {
              actionType: 'toast',
              msg: `${item.eventName}|${'${event.context|json}'}`,
            },
          ],
        },
      ]),
    )
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, { type: 'button', label: '契约按钮', onEvent }, undefined, { notify } as Parameters<typeof embed>[3])
    mounts.push(scoped)
    for (let i = 0; i < 6; i++) await nextTick()

    const trigger = host.querySelector<HTMLElement>('[data-vamis-action]')!
    expect(trigger).toBeTruthy()

    for (const item of ACTION_EVENTS) {
      const before = notify.mock.calls.length
      if (item.eventName === ACTION_EVENT.click) {
        host.querySelector<HTMLButtonElement>('button')!.click()
      } else {
        trigger.dispatchEvent(new MouseEvent(item.eventName))
      }
      await waitFor(() => notify.mock.calls.length > before)

      const msg = String(notify.mock.calls.at(-1)?.[1] || '')
      const [prefix, contextJson] = msg.split('|')
      expect(prefix).toBe(item.eventName)
      const context = JSON.parse(contextJson) as ActionEventContext
      expect(context.nativeEvent?.type).toBe(item.eventName)
      expect(typeof context.nativeEvent?.target?.className).toBe('string')

      const rootSchema = (item.dataSchema?.[0] || {}) as {
        properties?: { context?: { properties?: Record<string, unknown> } }
      }
      expect(rootSchema.properties?.context?.properties).toHaveProperty('nativeEvent')
      expect(Object.keys(context)).toContain('nativeEvent')
    }
  })
})
