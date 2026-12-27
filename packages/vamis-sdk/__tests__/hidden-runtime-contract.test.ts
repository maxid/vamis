import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function flush(rounds = 6) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB1 hidden runtime field owner and zero DOM/events', () => {
  it('seeds/submits value through Form store, clears on hidden with clearValueOnHidden and renders zero elements/events', async () => {
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'hiddenForm',
        actions: [],
        data: { hideIt: false },
        body: [
          {
            type: 'hidden',
            name: 'secretToken',
            value: 'tok-123',
            clearValueOnHidden: true,
            hiddenOn: '${hideIt}',
            onEvent: {
              click: { actions: [{ actionType: 'toast', msg: 'HID-CLICK' }] },
              mouseenter: { actions: [{ actionType: 'toast', msg: 'HID-ENTER' }] },
              change: { actions: [{ actionType: 'toast', msg: 'HID-CHANGE' }] },
            },
          },
          { type: 'hidden', name: 'numericSecret', value: 42 },
          { type: 'input-text', name: 'shown', label: 'Visible field' },
          { type: 'button', label: 'Hide secret', actionType: 'setValue', componentName: 'hiddenForm', args: { value: { hideIt: true } }, body: 'Hide' } as Record<string, unknown>,
        ],
      },
      undefined,
      { notify } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('hiddenForm') as { getData?: () => Record<string, unknown>; doAction?: (a: unknown) => Promise<void> }
    expect(form?.getData?.().secretToken).toBe('tok-123')
    expect(form?.getData?.().numericSecret).toBe(42)

    const formEl = host.querySelector('form') || host.querySelector('.vamis-form') || host
    expect(formEl.querySelector('[data-name="secretToken"]')).toBeNull()
    expect(formEl.querySelectorAll('input')).toHaveLength(1)
    const wrapperNodes = host.querySelectorAll('.vamis-node')
    expect(wrapperNodes.length).toBe(4)

    for (const node of wrapperNodes) {
      node.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      node.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
      node.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    }
    await flush(3)
    expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).includes('HID-'))).toHaveLength(0)

    await scoped.doAction([{ actionType: 'setValue', componentName: 'hiddenForm', args: { hideIt: true } }])
    await flush()
    expect('secretToken' in form.getData!()).toBe(false)
    expect(form.getData!().numericSecret).toBe(42)

    const lookup = getComponentContract('hidden')
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') expect(lookup.contract.events).toEqual([])
  })
})
