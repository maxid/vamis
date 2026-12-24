import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearValuePipes, registerValuePipe } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const scopes = new WeakMap<HTMLElement, ReturnType<typeof embed>>()

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  clearValuePipes()
  vi.useRealTimers()
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  scopes.set(host, scoped)
  return { host, scoped }
}

function formOf(scoped: ReturnType<typeof embed>, name: string) {
  return scoped.getComponentByName(name) as {
    getData?: () => Record<string, unknown>
    setData?: (values: Record<string, unknown>, replace?: boolean) => void
  }
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('shared pipeIn / pipeOut field pipeline', () => {
  it('pipes InputText reads through pipeIn and writes through pipeOut', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'pipeForm',
      actions: [],
      body: {
        type: 'input-text',
        name: 'title',
        label: '标题',
        pipeIn: (value: unknown) => String(value ?? '').toUpperCase(),
        pipeOut: (value: unknown) => String(value ?? '').trim().toLowerCase(),
      },
    })
    await nextTick()
    const form = formOf(scoped, 'pipeForm')
    form.setData?.({ title: 'abc' })
    await nextTick()
    const input = host.querySelector('.vamis-text-control__native') as HTMLInputElement
    expect(input.value).toBe('ABC')

    vi.useFakeTimers()
    setInput(input, '  HeLLo  ')
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    await nextTick()
    expect(form.getData?.().title).toBe('hello')
    expect(input.value).toBe('HELLO')
  })

  it('keeps string pipe bodies inert until env.trusted', async () => {
    const schema = {
      type: 'form',
      name: 'stringPipeForm',
      actions: [],
      body: {
        type: 'input-text',
        name: 'title',
        label: '标题',
        pipeIn: 'return String(value ?? "").toUpperCase()',
        pipeOut: 'return String(value).toLowerCase()',
      },
    }
    const untrusted = mount(schema, { trusted: false })
    await nextTick()
    const target = untrusted.scoped.getComponentByName('stringPipeForm') as {
      getData?: () => Record<string, unknown>
      setData?: (values: Record<string, unknown>) => void
    }
    target.setData?.({ title: 'abc' })
    await nextTick()
    expect(untrusted.host.querySelector<HTMLInputElement>('.vamis-text-control__native')?.value).toBe('abc')

    untrusted.scoped.unmount()
    mounts.splice(mounts.indexOf(untrusted.scoped), 1)
    document.body.innerHTML = ''

    const trusted = mount(schema, { trusted: true })
    await nextTick()
    const trustedForm = formOf(trusted.scoped, 'stringPipeForm')
    trustedForm.setData?.({ title: 'abc' })
    await nextTick()
    expect(trusted.host.querySelector<HTMLInputElement>('.vamis-text-control__native')?.value).toBe('ABC')
  })

  it('resolves registered pipe names without trusted schema strings', async () => {
    registerValuePipe('upperIn', (value) => String(value ?? '').toUpperCase())
    registerValuePipe('lowerOut', (value) => String(value ?? '').toLowerCase())
    const { host, scoped } = mount(
      {
        type: 'form',
        name: 'namedPipeForm',
        actions: [],
        body: {
          type: 'input-text',
          name: 'title',
          label: '标题',
          pipeIn: 'upperIn',
          pipeOut: 'lowerOut',
        },
      },
      { trusted: false },
    )
    await nextTick()
    const form = formOf(scoped, 'namedPipeForm')
    form.setData?.({ title: 'abc' })
    await nextTick()
    const input = host.querySelector('.vamis-text-control__native') as HTMLInputElement
    expect(input.value).toBe('ABC')
    vi.useFakeTimers()
    setInput(input, 'XYZ')
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    await nextTick()
    expect(form.getData?.().title).toBe('xyz')
  })

  it('pipes Combo through the shared field API instead of a private copy', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'comboPipeForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'user',
        items: [{ type: 'input-text', name: 'name', label: '名字' }],
        pipeIn: (value: unknown) =>
          typeof value === 'string' ? { name: value } : value,
        pipeOut: (value: unknown) =>
          value && typeof value === 'object' ? (value as { name?: unknown }).name : value,
      },
    })
    await nextTick()
    const form = formOf(scoped, 'comboPipeForm')
    form.setData?.({ user: 'Alice' })
    await nextTick()
    const input = host.querySelector<HTMLInputElement>('.vamis-combo-item input')!
    expect(input.value).toBe('Alice')
    vi.useFakeTimers()
    setInput(input, 'Bob')
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    await nextTick()
    expect(form.getData?.().user).toBe('Bob')
  })

  it('keeps input-kv object <-> rows conversion on the shared pipeline', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'kvForm',
      actions: [],
      data: { kv: { a: '1' } },
      body: { type: 'input-kv', name: 'kv' },
    })
    await nextTick()
    await nextTick()
    const form = formOf(scoped, 'kvForm')
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')]
    expect(inputs.map((input) => input.value)).toEqual(['a', '1'])
    const valueInput = inputs[1]!
    vi.useFakeTimers()
    setInput(valueInput, '2')
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    await nextTick()
    expect(form.getData?.().kv).toEqual({ a: '2' })
  })
})
