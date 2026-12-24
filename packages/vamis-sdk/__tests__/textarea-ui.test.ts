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

describe('Textarea UI', () => {
  it('mirrors Amis browser attributes, readonly chrome and counter hooks', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: [
        { type: 'textarea', name: 'plain', value: 'text' },
        { type: 'textarea', name: 'locked', value: 'locked', readOnly: true, clearable: true },
        { type: 'textarea', name: 'counted', value: 'abc', showCounter: true, maxLength: 30 },
      ],
    })

    await nextTick()
    const [plain, locked, counted] = [...host.querySelectorAll<HTMLTextAreaElement>('textarea')]
    expect(plain.autocomplete).toBe('off')
    expect(plain.getAttribute('autocorrect')).toBe('off')
    expect(plain.getAttribute('spellcheck')).toBe('false')

    const readonlyControl = locked.closest('.vamis-textarea-control')
    expect(readonlyControl?.classList.contains('is-disabled')).toBe(true)
    expect(readonlyControl?.querySelector('.vamis-textarea-control__clear')).not.toBeNull()
    expect(locked.readOnly).toBe(true)
    expect(locked.disabled).toBe(false)

    const counter = counted
      .closest('.vamis-textarea-control')
      ?.querySelector('.vamis-textarea-control__counter')
    expect(counter?.classList.contains('is-empty')).toBe(false)
    expect(counter?.classList.contains('is-clearable')).toBe(false)
    expect(counter?.textContent?.trim()).toBe('3/30')
  })

  it('focuses the textarea after a reset action', async () => {
    const { host, scoped } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'textarea',
        id: 'reset-area',
        name: 'text',
        value: 'initial',
      },
    })

    await nextTick()
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')
    await scoped.doAction({
      actionType: 'setValue',
      componentId: 'reset-area',
      args: { value: 'changed' },
    })
    await nextTick()
    expect(textarea?.value).toBe('changed')

    await scoped.doAction({ actionType: 'reset', componentId: 'reset-area' })
    await vi.waitFor(() => expect(textarea?.value).toBe('initial'))
    expect(document.activeElement).toBe(textarea)
  })
})
