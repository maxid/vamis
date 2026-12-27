import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB1 uuid runtime generation and bare wrap:false boundary', () => {
  it('generates length-truncated uuid on empty, preserves seeded value, regenerates after clear and has zero wrapper DOM/host mouse events', async () => {
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'uuidForm',
        actions: [],
        body: [
          {
            type: 'uuid',
            name: 'uid',
            length: 8,
            onEvent: {
              click: { actions: [{ actionType: 'toast', msg: 'UUID-CLICK' }] },
              mouseenter: { actions: [{ actionType: 'toast', msg: 'UUID-ENTER' }] },
              mouseleave: { actions: [{ actionType: 'toast', msg: 'UUID-LEAVE' }] },
            },
          },
          { type: 'uuid', name: 'preset', value: 'KEEP-PRESET' },
          { type: 'input-text', name: 'shown', label: 'Shown' },
        ],
      },
      undefined,
      { notify } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('uuidForm') as { getData?: () => Record<string, unknown> }
    const firstUid = String(form.getData!().uid || '')
    expect(firstUid).toHaveLength(8)
    expect(form.getData!().preset).toBe('KEEP-PRESET')

    expect(host.querySelector('.vamis-uuid')).toBeNull()
    expect(host.querySelectorAll('input')).toHaveLength(1)
    const wrappers = host.querySelectorAll('.vamis-node')
    expect(wrappers.length).toBe(2)
    for (const w of wrappers) {
      w.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      w.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
      w.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    }
    await flush(3)
    expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).includes('UUID-'))).toHaveLength(0)

    await scoped.doAction([{ actionType: 'setValue', componentName: 'uuidForm', args: { uid: '' } }])
    await flush()
    const nextUid = String(form.getData!().uid || '')
    expect(nextUid).toHaveLength(8)
    expect(nextUid).not.toBe(firstUid)
    expect(form.getData!().preset).toBe('KEEP-PRESET')
  })
})
