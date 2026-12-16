import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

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

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function button(host: HTMLElement, text: string) {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === text,
  )
}

function inputs(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLInputElement>('[data-vamis-input-array] input')]
}

describe('InputArray', () => {
  it('adds a row with scaffold and keeps flat values', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'input-array',
            name: 'colors',
            label: '颜色集合',
            scaffold: 'blue',
            items: { type: 'input-text' },
          },
          { type: 'tpl', tpl: '值:${colors|json}' },
        ],
      },
      { colors: ['red'] },
    )

    await flush()
    expect(inputs(host).map((input) => input.value)).toEqual(['red'])

    button(host, '新增')?.click()
    await flush()

    expect(inputs(host).map((input) => input.value)).toEqual(['red', 'blue'])
    expect(host.textContent).toContain('"blue"')
  })

  it('honors addable/removable and forwards disabled to the item', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'input-array',
          name: 'colors',
          disabled: true,
          addable: false,
          removable: false,
          items: { type: 'input-text' },
        },
      ],
    })

    await flush()
    expect(button(host, '新增')).toBeUndefined()
    expect(button(host, '删')).toBeUndefined()
    expect(inputs(host)[0]?.disabled).toBe(true)
  })

  it('stops add/remove at maxLength/minLength', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'input-array',
            name: 'colors',
            minLength: 1,
            maxLength: 2,
            items: { type: 'input-text' },
          },
        ],
      },
      { colors: ['red', 'green'] },
    )

    await flush()
    expect(inputs(host).length).toBe(2)
    expect(button(host, '新增')).toBeUndefined()

    button(host, '删')?.click()
    await flush()
    expect(inputs(host).map((input) => input.value)).toEqual(['green'])
    expect(button(host, '删')).toBeUndefined()
    expect(button(host, '新增')).toBeDefined()
  })

  it('clears the value when the last row is removed', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'input-array',
            name: 'colors',
            items: { type: 'input-text' },
          },
          { type: 'tpl', tpl: '值:${colors|json}' },
        ],
      },
      { colors: ['red'] },
    )

    await flush()
    button(host, '删')?.click()
    await flush()

    expect(inputs(host).map((input) => input.value)).toEqual([''])
    expect(host.textContent).toContain('值:[]')
  })
})
