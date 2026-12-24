import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  localStorage.clear()
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

interface FormHandle {
  setValue: (name: string, value: unknown) => void
}

function formHandle(scoped: ReturnType<typeof embed>): FormHandle {
  const handle = scoped.getComponentByName('profileForm') as FormHandle | undefined
  expect(handle?.setValue).toBeTypeOf('function')
  return handle!
}

async function setFieldValue(scoped: ReturnType<typeof embed>, value: string) {
  formHandle(scoped).setValue('username', value)
  await flush()
}

describe('Form persistData dynamic schema updates', () => {
  it('starts persisting current values when persistData key is enabled and stops after removal', async () => {
    localStorage.clear()
    const key = 'vamis-sdk-dynamic-persist-test'
    const host = document.createElement('div')
    document.body.appendChild(host)
    const formSchema = (persistData?: string) => ({
      type: 'page',
      body: {
        type: 'form',
        name: 'profileForm',
        ...(persistData ? { persistData } : {}),
        body: [{ type: 'input-text', name: 'username', label: '用户名', value: 'initial' }],
      },
    })
    const scoped = embed(host, formSchema())
    mounts.push(scoped)
    await flush()

    await setFieldValue(scoped, 'typed-before-enable')
    expect(localStorage.getItem(key)).toBeNull()

    scoped.updateSchema(formSchema(key))
    await flush()
    const saved = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, unknown>
    expect(saved.username).toBe('typed-before-enable')

    await setFieldValue(scoped, 'typed-while-enabled')
    const updated = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, unknown>
    expect(updated.username).toBe('typed-while-enabled')

    scoped.updateSchema(formSchema(undefined))
    await flush()
    await setFieldValue(scoped, 'typed-after-disable')
    const afterDisable = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, unknown>
    expect(afterDisable.username).toBe('typed-while-enabled')
  })
})
