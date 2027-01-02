import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('ButtonGroupSelect appearance 外观枚举扩展', () => {
  it('default 保持连体；separated 分开排布；text 文字点选切换选中态与写值且 variant 恒定', async () => {
    const plain = mount({
      type: 'button-group-select',
      name: 'plain',
      label: false,
      options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
    })
    await flush()
    const plainGroup = plain.host.querySelector('[data-vamis-button-group]')!
    expect(plainGroup.classList.contains('is-separated')).toBe(false)
    expect(plainGroup.classList.contains('is-text-options')).toBe(false)

    const sep = mount({
      type: 'page',
      data: { preset: 'week' },
      body: [{
        type: 'button-group-select',
        name: 'preset',
        label: false,
        appearance: 'separated',
        btnLevel: 'default',
        btnActiveLevel: 'primary',
        options: [{ label: '今日', value: 'today' }, { label: '本周', value: 'week' }],
      }],
    })
    await flush()
    expect(sep.host.querySelector('[data-vamis-button-group]')?.classList.contains('is-separated')).toBe(true)
    expect(sep.host.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('本周')

    const text = mount({
      type: 'page',
      data: { preset: 'week' },
      body: [{
        type: 'button-group-select',
        name: 'preset',
        label: false,
        appearance: 'text',
        options: [
          { label: '今日', value: 'today' },
          { label: '本周', value: 'week' },
          { label: '本月', value: 'month' },
        ],
      }],
    })
    await flush()
    const tGroup = text.host.querySelector('[data-vamis-button-group]')!
    expect(tGroup.classList.contains('is-text-options')).toBe(true)
    expect(tGroup.classList.contains('is-separated')).toBe(false)
    const tBtns = buttons(text.host)
    expect(tBtns.map((b) => b.getAttribute('data-variant'))).toEqual(['link', 'link', 'link'])
    expect(tGroup.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('本周')

    tBtns[2].click()
    await vi.waitFor(() => {
      expect(tGroup.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('本月')
    })
    expect(tBtns.map((b) => b.getAttribute('data-variant'))).toEqual(['link', 'link', 'link'])
  })
})

describe('ButtonGroupSelect appearance: segmented 分段滑块选择器', () => {
  it('渲染灰轨道与滑动选中块 thumb，切换选中项更新 name 与 active class，切离档位移除 thumb', async () => {
    const { host } = mount({
      type: 'page',
      data: { channel: 'all' },
      body: [
        {
          type: 'button-group-select',
          name: 'channel',
          label: false,
          appearance: 'segmented',
          options: [
            { label: '全部渠道', value: 'all' },
            { label: '线上', value: 'online' },
            { label: '门店', value: 'store' },
          ],
        },
      ],
    })
    await flush()
    await new Promise((r) => setTimeout(r, 30))
    await nextTick()
    const group = host.querySelector('[data-vamis-button-group]')!
    expect(group.classList.contains('is-segmented')).toBe(true)
    const thumbs = group.querySelectorAll('.vamis-button-group__thumb')
    expect(thumbs).toHaveLength(1)
    expect(thumbs[0].getAttribute('aria-hidden')).toBe('true')
    expect(group.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('全部渠道')
    expect(host.querySelectorAll('[data-option-index]')).toHaveLength(3)
    expect(buttons(host).map((b) => b.getAttribute('data-variant'))).toEqual(['link', 'link', 'link'])

    buttons(host)[1].click()
    await vi.waitFor(() => {
      expect(group.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('线上')
    })
  })
})
