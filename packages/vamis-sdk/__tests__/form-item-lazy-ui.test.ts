import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return { host, scoped }
}

function formDataOf(scoped: ReturnType<typeof embed>, name: string) {
  return (
    scoped.getComponentByName(name) as {
      getData?: () => Record<string, unknown>
      submit?: () => Promise<boolean>
    }
  )
}

describe('shared wrapControl lazy write', () => {
  it('debounces InputText form data the same way as InputNumber', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'textForm',
        actions: [],
        body: { type: 'input-text', name: 'title', label: '标题' },
      },
    })
    await nextTick()

    const form = formDataOf(scoped, 'textForm')
    const input = host.querySelector('.vamis-text-control__native') as HTMLInputElement
    expect(input).toBeTruthy()

    vi.useFakeTimers()
    try {
      input.value = 'hello'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
      expect(form.getData?.()?.title).toBeUndefined()
      await vi.advanceTimersByTimeAsync(249)
      expect(form.getData?.()?.title).toBeUndefined()
      await vi.advanceTimersByTimeAsync(1)
      await nextTick()
      expect(form.getData?.()?.title).toBe('hello')
    } finally {
      vi.useRealTimers()
    }
  })

  it('flushes pending writes before submit', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'textForm',
        wrapWithPanel: false,
        body: { type: 'input-text', name: 'title', label: '标题' },
      },
    })
    await nextTick()

    const form = formDataOf(scoped, 'textForm')
    const input = host.querySelector('.vamis-text-control__native') as HTMLInputElement

    vi.useFakeTimers()
    try {
      input.value = 'saved'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
      await Promise.resolve()
      await Promise.resolve()
      expect(form.getData?.()?.title).toBeUndefined()
      await form.submit?.()
      expect(form.getData?.()?.title).toBe('saved')
    } finally {
      vi.useRealTimers()
    }
  })
})
