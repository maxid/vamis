import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  mounts.push(embed(host, schema))
  await nextTick()
  return host
}

describe('Collapse mountOnEnter / unmountOnExit', () => {
  it('delays mounting with mountOnEnter and keeps the body after the first open', async () => {
    const host = await mount({
      type: 'page',
      body: [{ type: 'collapse', header: '延迟挂载', body: '懒加载内容', mountOnEnter: true }],
    })
    expect(host.querySelector('.vamis-collapse__wrapper')).toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-collapse__header')!.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-collapse__wrapper')).toBeTruthy())
    expect(host.querySelector('.vamis-collapse__body')?.textContent).toContain('懒加载内容')

    host.querySelector<HTMLButtonElement>('.vamis-collapse__header')!.click()
    await vi.waitFor(() =>
      expect(host.querySelector('.vamis-collapse__header')?.getAttribute('aria-expanded')).toBe('false'),
    )
    expect(host.querySelector('.vamis-collapse__wrapper')).toBeTruthy()
  })

  it('keeps the body mounted by default and unmounts it with unmountOnExit', async () => {
    const defaultHost = await mount({
      type: 'page',
      body: [{ type: 'collapse', header: '默认', body: '默认内容' }],
    })
    expect(defaultHost.querySelector('.vamis-collapse__wrapper')).toBeTruthy()
    expect(
      defaultHost.querySelector('.vamis-collapse__wrapper')?.classList.contains('is-collapsed'),
    ).toBe(true)

    const exitHost = await mount({
      type: 'page',
      body: [
        {
          type: 'collapse',
          header: '销毁',
          body: '退出后销毁',
          active: true,
          unmountOnExit: true,
        },
      ],
    })
    expect(exitHost.querySelector('.vamis-collapse__wrapper')).toBeTruthy()
    exitHost.querySelector<HTMLButtonElement>('.vamis-collapse__header')!.click()
    await vi.waitFor(() => expect(exitHost.querySelector('.vamis-collapse__wrapper')).toBeNull())
  })
})

describe('Collapse FieldSet skin', () => {
  it('applies FieldSet styling only inside a Form and follows enableFieldSetStyle', async () => {
    const host = await mount({
      type: 'page',
      body: {
        type: 'form',
        body: [
          { type: 'switch', name: 'enableFieldSetStyle', label: '切换展示方式', value: true },
          {
            type: 'collapse-group',
            enableFieldSetStyle: '${enableFieldSetStyle}',
            activeKey: ['1'],
            body: [
              { type: 'collapse', key: '1', header: '标题1', body: '内容1' },
              { type: 'collapse', key: '2', header: '标题2', body: '内容2' },
            ],
          },
        ],
      },
    })
    const collapse = () => host.querySelector('.vamis-collapse')!
    expect(collapse().classList.contains('vamis-collapse--fieldset')).toBe(true)

    const checkbox = host.querySelector<HTMLInputElement>('.vamis-switch__input')!
    checkbox.click()
    await vi.waitFor(() =>
      expect(collapse().classList.contains('vamis-collapse--fieldset')).toBe(false),
    )
    checkbox.click()
    await vi.waitFor(() =>
      expect(collapse().classList.contains('vamis-collapse--fieldset')).toBe(true),
    )
  })

  it('uses the base Collapse skin outside a Form', async () => {
    const host = await mount({
      type: 'page',
      body: [
        { type: 'collapse', header: '独立', body: '独立内容' },
        {
          type: 'container',
          body: [{ type: 'collapse', header: '容器里', body: '容器内容' }],
        },
      ],
    })
    for (const node of host.querySelectorAll('.vamis-collapse')) {
      expect(node.classList.contains('vamis-collapse--fieldset')).toBe(false)
    }
  })
})
