import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const scopes = new WeakMap<HTMLElement, ReturnType<typeof embed>>()

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, trusted = true) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { trusted })
  mounts.push(scoped)
  scopes.set(host, scoped)
  return host
}

function formOf(host: HTMLElement, name: string) {
  return scopes.get(host)?.getComponentByName(name) as {
    validate?: (extra?: string[]) => boolean
    validateAsync?: (extra?: string[]) => Promise<boolean>
    submit?: () => Promise<boolean>
    getData?: () => Record<string, unknown>
    getErrors?: () => Record<string, string>
    setData?: (values: Record<string, unknown>, replace?: boolean) => void
  }
}

describe('Form async custom validation', () => {
  it('keeps form.validate() synchronous even when schema.validate is async', async () => {
    const host = mount({
      type: 'form',
      name: 'asyncForm',
      actions: [],
      body: {
        type: 'input-text',
        name: 'city',
        label: '城市',
        validate: 'return new Promise((resolve) => resolve("只能填北京"))',
      },
    })
    await nextTick()
    const form = formOf(host, 'asyncForm')
    expect(form.validate?.()).toBe(true)
    expect(form.getErrors?.()).toEqual({})
  })

  it('awaits FormItem validate on validateAsync / submit', async () => {
    const host = mount({
      type: 'form',
      name: 'cityForm',
      wrapWithPanel: false,
      body: {
        type: 'input-text',
        name: 'city',
        label: '城市',
        validate: 'if (value === "北京") return true; return "只能填北京"',
      },
    })
    await nextTick()
    const form = formOf(host, 'cityForm')
    expect(await form.validateAsync?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe('只能填北京')
    expect(form.getErrors?.()?.city).toBe('只能填北京')

    form.setData?.({ city: '北京' })
    await nextTick()
    expect(await form.submit?.()).toBe(true)
    expect(form.getErrors?.()?.city).toBeUndefined()
  })

  it('ignores string validate bodies when the env is not trusted', async () => {
    const host = mount(
      {
        type: 'form',
        name: 'unsafeForm',
        actions: [],
        body: {
          type: 'input-text',
          name: 'city',
          label: '城市',
          validate: 'return "不该出现"',
        },
      },
      false,
    )
    await nextTick()
    const form = formOf(host, 'unsafeForm')
    expect(await form.validateAsync?.()).toBe(true)
    expect(form.getErrors?.()).toEqual({})
  })

  it('maps Form onValidate object results onto fields', async () => {
    const host = mount({
      type: 'form',
      name: 'pairForm',
      actions: [],
      data: { a: '1', b: '2' },
      onValidate: 'if (values.a === values.b) return true; return { a: "a 必须等于 b" }',
      body: [
        { type: 'input-text', name: 'a', label: 'A' },
        { type: 'input-text', name: 'b', label: 'B' },
      ],
    })
    await nextTick()
    const form = formOf(host, 'pairForm')
    expect(await form.validateAsync?.()).toBe(false)
    await nextTick()
    expect(form.getErrors?.()?.a).toBe('a 必须等于 b')
    expect(host.querySelector('.vamis-form-item.is-error')?.textContent).toContain('a 必须等于 b')
  })
})
