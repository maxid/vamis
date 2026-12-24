import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

describe('schema.data reactive scope updates', () => {
  it('merges added, changed and removed schema.data keys into scope without wiping user form input', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const baseBody = [
      { type: 'form', name: 'f', body: [{ type: 'input-text', name: 'username', value: 'initial' }] },
      { type: 'tpl', tpl: '问候:${greet}' },
    ]
    const scoped = embed(host, { type: 'page', body: baseBody })
    mounts.push(scoped)
    await flush()
    expect(host.textContent).not.toContain('你好')

    scoped.updateSchema({ type: 'page', data: { greet: '你好' }, body: baseBody })
    await flush()
    expect(host.textContent).toContain('问候:你好')

    scoped.updateSchema({ type: 'page', data: { greet: '更新值' }, body: baseBody })
    await flush()
    expect(host.textContent).toContain('问候:更新值')

    const formHandle = scoped.getComponentByName('f') as { setValue: (n: string, v: unknown) => void; getData: () => Record<string, unknown> } | undefined
    expect(formHandle).toBeTruthy()
    formHandle!.setValue('username', '用户手输内容')
    await flush()

    scoped.updateSchema({ type: 'page', data: { greet: '更新值', extra: '新增键' }, body: baseBody })
    await flush()
    expect(formHandle!.getData().username).toBe('用户手输内容')

    scoped.updateSchema({ type: 'page', body: baseBody })
    await flush()
    expect(host.textContent).not.toContain('更新值')
  })
})
