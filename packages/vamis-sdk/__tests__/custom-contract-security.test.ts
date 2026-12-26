import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  delete (window as unknown as Record<string, unknown>).__bfCustomUnmount
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mount(schema: Record<string, unknown>, env: Record<string, unknown> = {}, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, env as never)
  mounts.push(scoped)
  return { host, scoped }
}

describe('B-F01 Custom trusted/untrusted hooks, D8 diagnostics and wrap:false self events', () => {
  it('skips untrusted string hooks with one D8 Chinese diagnostic, runs trusted hooks, never stringifies fn, and self-dispatches 3 events once on root DOM owner', async () => {
    const onDiagnostic = vi.fn()
    const untrusted = mount(
      {
        type: 'custom',
        name: 'fA',
        html: '<b>安全内容</b>',
        onMount: 'dom.setAttribute("data-bad-ran", "1");',
        onUnmount: 'dom.setAttribute("data-bad-unmount", "1");',
      },
      { trusted: false, onDiagnostic },
    )
    await flush()
    const uRoot = untrusted.host.querySelector('[data-bad-ran]') || untrusted.host.firstElementChild
    expect(uRoot?.getAttribute('data-bad-ran')).toBeNull()
    const skipMsgs = () => onDiagnostic.mock.calls.map((c) => c[0]?.message).filter((m) => String(m).includes('需要 env.trusted，已跳过'))
    expect(skipMsgs()).toContain('custom onMount 字符串函数体需要 env.trusted，已跳过')
    expect(skipMsgs().length).toBe(1)
    untrusted.scoped.updateProps({ data: { tick: 2 } })
    await flush()
    expect(skipMsgs().length).toBe(1)

    const invalidDiag = vi.fn()
    const badSyntax = mount(
      { type: 'custom', onMount: 'function broken( {{{' },
      { trusted: true, onDiagnostic: invalidDiag },
    )
    await flush()
    expect(invalidDiag.mock.calls.some((c) => c[0]?.message === 'custom onMount 函数体无法编译')).toBe(true)
    expect(badSyntax.host.textContent).toBeDefined()

    const win = window as unknown as Record<string, number>
    const trusted = mount(
      {
        type: 'custom',
        value: 'init-42',
        className: 'biz-custom-cls',
        style: { color: 'rgb(12, 34, 56)' },
        cssVars: { '--biz-custom-var': '9px' },
        inline: true,
        onMount: 'dom.setAttribute("data-trusted-value", String(value));',
        onUpdate: 'dom.setAttribute("data-update-called", String(data.seed));',
        onUnmount: 'window.__bfCustomUnmount = (window.__bfCustomUnmount || 0) + 1;',
      },
      { trusted: true, onDiagnostic },
      { seed: 1 },
    )
    await flush()
    expect(trusted.host.querySelector('.vamis-node')).toBeNull()
    const root = trusted.host.querySelector<HTMLElement>('.biz-custom-cls')!
    expect(root.tagName).toBe('SPAN')
    expect(root.getAttribute('data-trusted-value')).toBe('init-42')
    expect(root.style.getPropertyValue('--biz-custom-var')).toBe('9px')
    expect(root.style.color).toBe('rgb(12, 34, 56)')

    trusted.scoped.updateProps({ data: { seed: 2 } })
    await flush()
    expect(root.getAttribute('data-update-called')).toBe('2')

    const notify = vi.fn()
    const evHost = mount(
      {
        type: 'custom',
        html: '<span>事件区</span>',
        className: 'ev-custom-root',
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'CU-CLICK|${event.context.nativeEvent.type}' }] },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'CU-ENTER|${event.context.nativeEvent.type}' }] },
          mouseleave: { actions: [{ actionType: 'toast', msg: 'CU-LEAVE|${event.context.nativeEvent.type}' }] },
        },
      },
      { notify },
    )
    await flush()
    expect(evHost.host.querySelector('.vamis-node')).toBeNull()
    const evRoot = evHost.host.querySelector<HTMLElement>('.ev-custom-root')!
    evRoot.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    evRoot.dispatchEvent(new MouseEvent('mouseenter'))
    evRoot.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.waitFor(() => {
      expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('CU-')).length).toBe(3)
    }, { timeout: 4000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-CLICK|click')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-ENTER|mouseenter')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-LEAVE|mouseleave')).toHaveLength(1)

    trusted.scoped.unmount()
    expect(win.__bfCustomUnmount).toBe(1)
  }, 20000)
})
