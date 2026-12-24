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

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function buttons(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>('[data-vamis-button-group] [data-slot="button"]')]
}

describe('ButtonGroupSelect', () => {
  it('writes the selected option into the form and highlights it', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'button-group-select',
          name: 'type',
          label: '选项',
          options: [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
            { label: 'Option C', value: 'c' },
          ],
        },
        { type: 'tpl', tpl: '值:${type}' },
      ],
    })

    await flush()
    const items = buttons(host)
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Option A', 'Option B', 'Option C'])
    expect(items[0].getAttribute('data-variant')).toBe('outline')

    items[1].click()
    await flush()

    expect(host.textContent).toContain('值:b')
    expect(items[1].getAttribute('data-variant')).toBe('default')
    expect(items[0].getAttribute('data-variant')).toBe('outline')
  })

  it('supports multiple values with joinValues', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'button-group-select',
          name: 'type',
          multiple: true,
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
            { label: 'C', value: 'c' },
          ],
        },
        { type: 'tpl', tpl: '值:${type}' },
      ],
    })

    await flush()
    const items = buttons(host)
    items[0].click()
    await flush()
    items[2].click()
    await flush()

    expect(host.textContent).toContain('值:a,c')
    expect(items[0].getAttribute('data-variant')).toBe('default')
    expect(items[2].getAttribute('data-variant')).toBe('default')
    expect(items[1].getAttribute('data-variant')).toBe('outline')
  })

  it('accepts source options and applies vertical/tiled/level flags', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'button-group-select',
            name: 'type',
            source: '${opts}',
            vertical: true,
            tiled: true,
            btnLevel: 'warning',
            btnActiveLevel: 'success',
            badge: { mode: 'text', level: 'danger' },
            options: [],
          },
        ],
      },
      {
        opts: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b', badge: 'HOT' },
        ],
      },
    )

    await flush()
    const group = host.querySelector<HTMLElement>('[data-vamis-button-group]')
    expect(group?.classList.contains('is-vertical')).toBe(true)
    expect(group?.classList.contains('is-tiled')).toBe(true)
    const items = buttons(host)
    expect(items.map((item) => item.textContent?.trim())).toEqual(['A', 'B'])
    expect(items[0].getAttribute('data-variant')).toBe('warning')
    expect(host.textContent).toContain('HOT')
  })
})

describe('ButtonGroupSelect extended contract', () => {
  it('renders buttons action group when options are absent', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'button-group-select',
          name: 'type',
          btnLevel: 'light',
          buttons: [
            { type: 'button', label: 'Action A', level: 'primary' },
            { label: 'Action B', icon: 'fa fa-star' },
          ],
        },
      ],
    })
    await flush()
    const items = buttons(host)
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Action A', 'Action B'])
    expect(items[0]?.getAttribute('data-variant')).toBe('default')
    expect(items[1]?.getAttribute('data-variant')).toBe('light')
    expect(items[1]?.querySelector('i.fa, i[class*="star"]')).toBeTruthy()
    expect(host.querySelector('.vamis-button-group__placeholder')).toBeNull()
  })

  it('filters option labels and renders option icons', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'button-group-select',
            name: 'type',
            options: [
              { label: '前缀-${title}', value: 'a', icon: 'fa fa-star' },
              { label: '普通', value: 'b' },
            ],
          },
        ],
      },
      { title: 'Hi' },
    )
    await flush()
    const items = buttons(host)
    expect(items[0]?.textContent?.trim()).toBe('前缀-Hi')
    expect(items[0]?.querySelector('i')).toBeTruthy()
    expect(items[1]?.querySelector('i')).toBeNull()
  })

  it('derives level from btnClassName / btnActiveClassName like Amis', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'button-group-select',
          name: 'type',
          btnClassName: 'btn-success',
          btnActiveClassName: 'text-danger',
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
          ],
        },
      ],
    })
    await flush()
    const items = buttons(host)
    expect(items[0]?.getAttribute('data-variant')).toBe('success')
    expect(items[0]?.className).toContain('btn-success')
    items[0]?.click()
    await flush()
    expect(items[0]?.getAttribute('data-variant')).toBe('destructive')
    expect(items[0]?.className).toContain('ButtonGroup-button--active')
    expect(items[0]?.className).not.toContain('text-danger')
  })
})
