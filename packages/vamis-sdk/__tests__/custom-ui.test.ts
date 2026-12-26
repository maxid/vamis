import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiObject } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) {
    try {
      mounts.pop()?.unmount()
    } catch {
      /* already unmounted */
    }
  }
  document.body.innerHTML = ''
  delete (globalThis as Record<string, unknown>).__vamisCustomExecuted
})

function mount(
  schema: unknown,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function unmount(scoped: ReturnType<typeof embed>) {
  scoped.unmount()
  const index = mounts.indexOf(scoped)
  if (index >= 0) mounts.splice(index, 1)
}

describe('Custom renderer DOM contract', () => {
  it('renders html directly on the root with id / class / style and no extra wrapper skin', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'custom',
          id: 'c-html',
          className: 'custom-extra',
          style: { color: 'rgb(1, 2, 3)' },
          html: '<i id="inner">hello</i>',
        },
        { type: 'custom', id: 'c-inline', inline: true, html: '<b>x</b>' },
        { type: 'custom', id: 'c-wrapper', wrapperComponent: 'section', html: 'w' },
        { type: 'custom', id: 'c-empty' },
        {
          type: 'custom',
          id: 'c-body',
          body: [{ type: 'tpl', tpl: 'body text' }],
        },
        {
          type: 'custom',
          id: 'c-both',
          html: '<span id="html-wins">html</span>',
          body: [{ type: 'tpl', tpl: 'body loses' }],
        },
      ],
    })
    await flush()

    const root = host.querySelector('#c-html')!
    expect(root.tagName).toBe('DIV')
    expect(root.className).toBe('custom-extra')
    expect(root.getAttribute('style')).toContain('color: rgb(1, 2, 3)')
    expect(root.querySelector('#inner')?.textContent).toBe('hello')
    expect(root.parentElement?.classList.contains('vamis-node')).toBe(false)
    expect(root.classList.contains('vamis-node')).toBe(false)
    expect(root.classList.contains('vamis-html')).toBe(false)

    expect(host.querySelector('#c-inline')?.tagName).toBe('SPAN')
    expect(host.querySelector('#c-wrapper')?.tagName).toBe('SPAN')
    const empty = host.querySelector('#c-empty')!
    expect(empty.tagName).toBe('DIV')
    expect(empty.textContent).toBe('')

    const body = host.querySelector('#c-body')!
    expect(body.tagName).toBe('DIV')
    expect(body.textContent).toContain('body text')
    expect(body.querySelector('.vamis-node')).toBeTruthy()

    const both = host.querySelector('#c-both')!
    expect(both.textContent).toContain('html')
    expect(both.textContent).not.toContain('body loses')
  })
})

describe('Custom lifecycle JS', () => {
  it('runs function onMount / onUpdate / onUnmount, onChange writes the form field, and submit carries it', async () => {
    const calls: {
      mount: Array<{ dom: HTMLElement; value: unknown; onChange: unknown; props: any }>
      update: Array<{ dom: HTMLElement; data: any; prevData: any; props: any }>
      unmount: any[]
    } = { mount: [], update: [], unmount: [] }
    const notify = vi.fn()
    const fetcher = vi.fn(async (_api: ApiObject) => ({ status: 0, data: {} }))

    const onMount = vi.fn((dom: HTMLElement, value: unknown, onChange: any, props: any) => {
      calls.mount.push({ dom, value, onChange, props })
      const button = document.createElement('button')
      button.id = 'custom-change'
      button.type = 'button'
      button.textContent = '点击修改'
      button.addEventListener('click', (event) => {
        event.preventDefault()
        onChange('changed', 'myName')
      })
      dom.appendChild(button)
    })
    const onUpdate = vi.fn((dom: HTMLElement, data: any, prevData: any, props: any) => {
      calls.update.push({ dom, data: { ...data }, prevData: { ...prevData }, props })
    })
    const onUnmount = vi.fn((props: any) => {
      calls.unmount.push(props)
    })

    const { host, scoped } = mount(
      {
        type: 'form',
        data: { email: 'a@b.c', myName: 'init' },
        api: { method: 'post', url: '/api/custom/save' },
        body: [
          { type: 'input-text', name: 'email', label: '邮箱' },
          {
            type: 'custom',
            id: 'custom-root',
            name: 'myName',
            html: '<i id="inner">html</i>',
            onMount,
            onUpdate,
            onUnmount,
          },
          { type: 'tpl', tpl: '当前值：${myName}' },
        ],
      },
      { notify, fetcher },
    )
    await flush()

    const root = host.querySelector('#custom-root') as HTMLElement
    expect(calls.mount).toHaveLength(1)
    expect(calls.mount[0].dom).toBe(root)
    expect(calls.mount[0].value).toBe('init')
    expect(typeof calls.mount[0].onChange).toBe('function')
    expect(calls.mount[0].props.env.notify).toBe(notify)
    expect(typeof calls.mount[0].props.onAction).toBe('function')
    expect(calls.mount[0].props.data).toMatchObject({ email: 'a@b.c', myName: 'init' })
    expect(calls.update).toHaveLength(0)
    expect(root.querySelector('#inner')?.textContent).toBe('html')
    expect(root.querySelector('#custom-change')).toBeTruthy()
    expect(host.textContent).toContain('当前值：init')

    ;(root.querySelector('#custom-change') as HTMLButtonElement).click()
    await flush()
    expect(host.textContent).toContain('当前值：changed')
    expect(calls.update).toHaveLength(1)
    expect(calls.update[0].dom).toBe(root)
    expect(calls.update[0].data).toMatchObject({ email: 'a@b.c', myName: 'changed' })
    expect(calls.update[0].prevData).toMatchObject({ email: 'a@b.c', myName: 'init' })
    expect(calls.update[0].props.data).toMatchObject({ myName: 'changed' })

    // onUpdate must keep the DOM node and custom children added by onMount when html did not change.
    expect(host.querySelector('#custom-root')).toBe(root)
    expect(root.querySelector('#custom-change')).toBeTruthy()

    const form = host.querySelector('form')!
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    const request = fetcher.mock.calls[0]?.[0]
    expect(request?.url).toContain('/api/custom/save')
    expect(request?.data).toMatchObject({ myName: 'changed', email: 'a@b.c' })

    unmount(scoped)
    await flush()
    expect(calls.unmount).toHaveLength(1)
    expect(calls.unmount[0].data).toMatchObject({ myName: 'changed' })
    expect(calls.unmount[0].env).toBeTruthy()
  })

  it('updates when another form field changes and passes current / previous public data', async () => {
    const updates: Array<{ data: any; prevData: any }> = []
    const onUpdate = vi.fn((_dom: HTMLElement, data: any, prevData: any) => {
      updates.push({ data: { ...data }, prevData: { ...prevData } })
    })
    const { host } = mount({
      type: 'form',
      data: { email: 'a@b.c', username: 'alice' },
      body: [
        { type: 'input-text', name: 'email', label: '邮箱' },
        { type: 'input-text', name: 'username', label: '用户名' },
        { type: 'custom', id: 'custom-update', onUpdate },
      ],
    })
    await flush()
    expect(updates).toHaveLength(0)

    const email = host.querySelector('input[name="email"]') as HTMLInputElement
    email.value = 'next@b.c'
    email.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(updates.length).toBeGreaterThan(0), { timeout: 2000 })
    const first = updates.at(-1)!
    expect(first.data).toMatchObject({ email: 'next@b.c', username: 'alice' })
    expect(first.prevData).toMatchObject({ email: 'a@b.c', username: 'alice' })
    expect(first.data).not.toHaveProperty('__scoped')
    expect(first.data).not.toHaveProperty('__env')
  })

  it('compiles string bodies only with env.trusted and reports a diagnostic when inert', async () => {
    const notify = vi.fn()
    const trusted = mount(
      {
        type: 'page',
        body: {
          type: 'custom',
          id: 'trusted-custom',
          html: '<i>initial</i>',
          onMount: "dom.dataset.mounted = 'yes'; dom.appendChild(document.createElement('hr'))",
          onUnmount: "props.env.notify('info', 'unmounted')",
        },
      },
      { trusted: true, notify },
    )
    await flush()
    const trustedRoot = trusted.host.querySelector('#trusted-custom')!
    expect(trustedRoot.getAttribute('data-mounted')).toBe('yes')
    expect(trustedRoot.querySelector('hr')).toBeTruthy()
    unmount(trusted.scoped)
    expect(notify).toHaveBeenCalledWith('info', 'unmounted')

    const onDiagnostic = vi.fn()
    const untrusted = mount(
      {
        type: 'page',
        body: {
          type: 'custom',
          id: 'untrusted-custom',
          onMount: 'globalThis.__vamisCustomExecuted = true',
        },
      },
      { onDiagnostic },
    )
    await flush()
    expect((globalThis as Record<string, unknown>).__vamisCustomExecuted).toBeUndefined()
    expect(untrusted.host.querySelector('#untrusted-custom')?.hasAttribute('data-mounted')).toBe(false)
    expect(onDiagnostic).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'renderer',
        message: expect.stringContaining('env.trusted'),
        detail: expect.objectContaining({ component: 'custom', hook: 'onMount' }),
      }),
    )
  })

  it('isolates hook errors and supports props.onAction and env.notify', async () => {
    const notify = vi.fn()
    const onDiagnostic = vi.fn()
    const onMount = vi.fn((dom: HTMLElement, _value: unknown, _onChange: unknown, props: any) => {
      props.env.notify('success', 'hello')
      const button = document.createElement('button')
      button.id = 'action-btn'
      button.type = 'button'
      button.addEventListener('click', (event) => {
        props.onAction(
          event,
          { actionType: 'toast', args: { msg: 'action ok', level: 'success' } },
          {},
        )
      })
      dom.appendChild(button)
    })
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'custom',
          id: 'action-custom',
          onMount,
          onEvent: {
            click: { actions: [{ actionType: 'toast', args: { msg: 'host click', level: 'info' } }] },
          },
        },
      },
      { notify, onDiagnostic },
    )
    await flush()
    expect(notify).toHaveBeenCalledWith('success', 'hello')

    const root = host.querySelector('#action-custom') as HTMLElement
    ;(root.querySelector('#action-btn') as HTMLButtonElement).click()
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledWith('success', 'action ok', expect.anything()),
    )
    expect(onDiagnostic).not.toHaveBeenCalled()

    root.click()
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledWith('info', 'host click', expect.anything()),
    )

    const broken = mount({
      type: 'page',
      body: {
        type: 'custom',
        id: 'broken-custom',
        html: '<b>still alive</b>',
        onMount() {
          throw new Error('boom')
        },
      },
    }, { onDiagnostic })
    await flush()
    expect(broken.host.querySelector('#broken-custom')?.textContent).toBe('still alive')
    expect(onDiagnostic).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'renderer',
        message: 'custom onMount 执行失败',
        error: expect.objectContaining({ name: 'Error', message: 'boom' }),
      }),
    )
  })
})
