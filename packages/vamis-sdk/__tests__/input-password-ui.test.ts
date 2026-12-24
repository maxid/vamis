import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed, type VamisScoped } from '../src/embed'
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

function formField(scoped: VamisScoped, formName: string, field: string): unknown {
  const form = scoped.getComponentByName(formName) as
    | { getData?: () => Record<string, unknown> }
    | undefined
  return form?.getData?.()[field]
}

describe('InputPassword UI', () => {
  it('marks the native input readonly while keeping the reveal control available', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-password',
        name: 'password',
        value: 'secret',
        readOnly: true,
        clearable: true,
      },
    })

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('input')!
    const control = input.closest('.vamis-text-control')

    expect(input.readOnly).toBe(true)
    expect(input.disabled).toBe(false)
    expect(control?.classList.contains('is-disabled')).toBe(true)
    expect(control?.querySelector('.vamis-text-control__reveal')).not.toBeNull()
    expect(control?.querySelector('.vamis-select__clear')).toBeNull()
  })

  it('supports review and encrypt as component actions', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'passwordForm',
      actions: [],
      body: {
        type: 'input-password',
        id: 'password',
        name: 'password',
        value: 'secret',
        revealPassword: false,
      },
    })

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('input')!
    expect(host.querySelector('.vamis-text-control__reveal')).toBeNull()
    expect(input.type).toBe('password')

    await scoped.doAction({ actionType: 'review', componentId: 'password' })
    await nextTick()
    expect(input.type).toBe('text')

    await scoped.doAction({ actionType: 'encrypt', componentId: 'password' })
    await nextTick()
    expect(input.type).toBe('password')
  })

  it('does not reveal when the review event stops propagation', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-password',
        name: 'password',
        value: 'secret',
        onEvent: {
          review: {
            actions: [{ actionType: 'stopPropagation' }],
          },
        },
      },
    })

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('input')!
    host.querySelector<HTMLElement>('.vamis-text-control__reveal')?.click()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()

    expect(input.type).toBe('password')
  })

  it('writes normal input through the field API', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'passwordForm',
      actions: [],
      body: {
        type: 'input-password',
        name: 'password',
      },
    })

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('input')!
    input.value = 'secret'
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await vi.waitFor(() => expect(formField(scoped, 'passwordForm', 'password')).toBe('secret'))
  })

  it('defers form writes until IME composition ends', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'passwordForm',
      actions: [],
      body: {
        type: 'input-password',
        name: 'password',
      },
    })

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('input')!
    input.dispatchEvent(new Event('compositionstart', { bubbles: true }))
    input.value = '密'
    input.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        data: '密',
        inputType: 'insertCompositionText',
        isComposing: true,
      }),
    )
    await nextTick()
    expect(formField(scoped, 'passwordForm', 'password')).toBeUndefined()

    input.value = '密'
    input.dispatchEvent(new Event('compositionend', { bubbles: true }))
    await vi.waitFor(() => expect(formField(scoped, 'passwordForm', 'password')).toBe('密'))
  })
})
