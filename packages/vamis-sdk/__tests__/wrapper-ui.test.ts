import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

describe('Wrapper layout', () => {
  it('forwards disabled to nested body schema', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'wrapper',
        disabled: true,
        body: [
          { type: 'input-text', name: 'a', label: 'A' },
          {
            type: 'wrapper',
            body: { type: 'input-text', name: 'b', label: 'B' },
          },
        ],
      },
    })

    await nextTick()
    const inputs = [...host.querySelectorAll('input')]
    expect(inputs).toHaveLength(2)
    expect(inputs.every((input) => input.disabled)).toBe(true)
  })

  it('drops the box on wrap false and keeps size padding otherwise', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'wrapper',
          wrap: false,
          body: { type: 'tpl', tpl: '裸内容' },
          size: 'lg',
        },
        { type: 'wrapper', size: 'xs', body: '极小' },
        { type: 'wrapper', size: 'none', body: '无内边距' },
      ],
    })

    await nextTick()
    const boxes = [...host.querySelectorAll<HTMLElement>('[data-vamis-wrapper]')]
    expect(boxes).toHaveLength(2)
    expect(host.textContent).toContain('裸内容')
    expect(boxes[0].dataset.size).toBe('xs')
    expect(boxes[0].getAttribute('style')).toContain('var(--gap-xs)')
    expect(boxes[1].dataset.size).toBe('none')
    expect(boxes[1].getAttribute('style') || '').not.toContain('padding')
  })
})
