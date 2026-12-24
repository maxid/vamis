import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

const base = (extra: Record<string, unknown> = {}) => ({
  type: 'page',
  body: [
    {
      type: 'breadcrumb',
      ...extra,
      items: [
        { label: '首页', href: '/home', icon: 'fa fa-home' },
        { label: '上级页面', href: '/up' },
        { label: '当前页面', href: '/current' },
      ],
    },
  ],
})

describe('Breadcrumb gaps: tooltip / fontawesome / dropdown', () => {
  it('renders fontawesome class icons and URL icons via shared IconMark', async () => {
    const { host } = mount(base())
    await nextTick()
    const icon = host.querySelector<HTMLElement>('.vamis-breadcrumb__icon')
    expect(icon?.tagName).toBe('I')
    expect(icon?.classList.contains('fa')).toBe(true)
    expect(icon?.classList.contains('fa-home')).toBe(true)
    const items = [...host.querySelectorAll('.vamis-breadcrumb__item')]
    expect(items.length).toBe(3)
    expect(items[0].querySelector('a.vamis-breadcrumb__item-default')?.getAttribute('href')).toBe('/home')
    // last item with href renders as span (not clickable), Amis BreadcrumbItem renderBreadcrumbNode.
    expect(items[2].querySelector('a')).toBeNull()
    expect(items[2].querySelector('span.vamis-breadcrumb__item-default')).toBeTruthy()
    expect(host.querySelectorAll('.vamis-breadcrumb__separator').length).toBe(2)
  })

  it('renders URL icon in base and dropdown items', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'breadcrumb',
          items: [
            { label: 'Home', href: '/', icon: '/img/home.svg' },
            {
              label: 'Parent',
              dropdown: [{ label: 'Child', href: '/child', icon: 'https://cdn.example/child.svg' }],
            },
            { label: 'Current' },
          ],
        },
      ],
    })
    await nextTick()
    const img = host.querySelector<HTMLImageElement>('.vamis-breadcrumb__icon')
    expect(img?.tagName).toBe('IMG')
    expect(img?.getAttribute('src')).toBe('/img/home.svg')
    host.querySelector<HTMLElement>('.vamis-breadcrumb__caret')!.click()
    const dropImg = await vi.waitFor(() => {
      const found = document.querySelector<HTMLImageElement>('.vamis-breadcrumb__item-dropdown img.vamis-breadcrumb__icon')
      expect(found).toBeTruthy()
      return found
    })
    expect(dropImg?.getAttribute('src')).toBe('https://cdn.example/child.svg')
  })

  it('truncates only middle labels, shows real tooltip after 300ms hover with full plain label', async () => {
    vi.useFakeTimers()
    try {
      const long = '<b>上级页面上级页面上级页面上级页面上级页面</b>'
      const { host } = mount({
        type: 'page',
        body: [
          {
            type: 'breadcrumb',
            tooltipPosition: 'bottom',
            labelMaxLength: 16,
            items: [{ label: long }, { label: long }, { label: long }],
          },
        ],
      })
      await nextTick()
      const items = [...host.querySelectorAll<HTMLElement>('.vamis-breadcrumb__item-default')]
      expect(items[0].textContent).toBe(long.replace(/<[^>]+>/g, ''))
      expect(items[1].textContent).toBe(Array.from('上级页面上级页面上级页面上级页面上级页面').slice(0, 16).join('') + '...')
      expect(items[2].textContent).toBe(long.replace(/<[^>]+>/g, ''))
      // 不再写原生 title
      expect(items[1].getAttribute('title')).toBeNull()
      items[1].dispatchEvent(new MouseEvent('mouseenter'))
      await nextTick()
      expect(document.querySelector('.vamis-tooltip')).toBeNull()
      vi.advanceTimersByTime(300)
      await nextTick()
      await nextTick()
      const tip = document.querySelector<HTMLElement>('.vamis-tooltip')
      expect(tip?.textContent?.trim()).toBe('上级页面上级页面上级页面上级页面上级页面')
      expect(tip?.getAttribute('data-place')).toBe('bottom')
      items[1].dispatchEvent(new MouseEvent('focusin', { bubbles: true }))
      vi.advanceTimersByTime(300)
      await nextTick()
      expect(document.querySelector('.vamis-tooltip')?.getAttribute('data-place')).toBe('bottom')
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps native untruncated label at endpoints and no tooltip for short middle labels', async () => {
    vi.useFakeTimers()
    try {
      const { host } = mount(base())
      await nextTick()
      const item = host.querySelector<HTMLElement>('.vamis-breadcrumb__item-default')!
      item.dispatchEvent(new MouseEvent('mouseenter'))
      vi.advanceTimersByTime(500)
      await nextTick()
      expect(document.querySelector('.vamis-tooltip')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('opens dropdown only via caret, renders anchors/spans with classes and closes on item click', async () => {
    const jumpTo = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'breadcrumb',
            separator: '/',
            itemClassName: 'it',
            separatorClassName: 'sep',
            dropdownClassName: 'dd',
            dropdownItemClassName: 'dd-item',
            items: [
              {
                label: 'Parent',
                dropdown: [
                  { label: '选项一', href: '/one', icon: 'fa fa-star' },
                  { label: '选项二' },
                ],
              },
              {
                label: 'Parent 2',
                dropdown: [{ label: '选项三', href: '/three' }],
              },
              { label: 'Current' },
            ],
          },
        ],
      },
      { jumpTo },
    )
    await nextTick()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-breadcrumb__item')]
    expect(host.querySelector('.vamis-breadcrumb__dropdown')).toBeNull()
    // 点 label 不展开（Amis 只有 caret 绑定 toggle）
    items[0].querySelector<HTMLElement>('.vamis-breadcrumb__item-default')!.click()
    await nextTick()
    expect(host.querySelector('.vamis-breadcrumb__dropdown')).toBeNull()
    const caret = items[0].querySelector<HTMLElement>('.vamis-breadcrumb__caret')!
    expect(caret.querySelector('svg')).toBeTruthy()
    caret.click()
    const menu = await vi.waitFor(() => {
      const found = document.querySelector<HTMLElement>('ul.vamis-breadcrumb__dropdown')
      expect(found).toBeTruthy()
      return found!
    })
    expect(menu.classList.contains('dd')).toBe(true)
    const links = [...menu.querySelectorAll<HTMLElement>('li')]
    expect(links.length).toBe(2)
    expect(links[0].querySelector('a.vamis-breadcrumb__item-dropdown.dd-item')?.getAttribute('href')).toBe('/one')
    expect(links[0].querySelector('i.fa.fa-star.vamis-breadcrumb__icon')).toBeTruthy()
    expect(links[1].querySelector('span.vamis-breadcrumb__item-dropdown.dd-item')).toBeTruthy()
    await vi.waitFor(() => expect(items[0].classList.contains('is-opened')).toBe(true))
    links[1].querySelector<HTMLElement>('.vamis-breadcrumb__item-dropdown')!.click()
    await vi.waitFor(() => expect(document.querySelector('.vamis-breadcrumb__dropdown')).toBeNull())
    caret.click()
    await vi.waitFor(() => expect(document.querySelector('ul.vamis-breadcrumb__dropdown')).toBeTruthy())
    document.querySelector<HTMLElement>('ul.vamis-breadcrumb__dropdown a.vamis-breadcrumb__item-dropdown')!.click()
    expect(jumpTo).toHaveBeenCalledWith('/one', undefined)
    await vi.waitFor(() => expect(document.querySelector('.vamis-breadcrumb__dropdown')).toBeNull())
    // separator / item classes
    expect(host.querySelector<HTMLElement>('.vamis-breadcrumb__separator')?.classList.contains('sep')).toBe(true)
    expect(items[0].querySelector<HTMLElement>('.vamis-breadcrumb__item-default')?.classList.contains('it')).toBe(true)
  })

  it('applies schema.style to the Breadcrumb root and not its node wrapper', async () => {
    const { host } = mount({
      type: 'page',
      body: [{ type: 'breadcrumb', style: { color: '#123456' }, items: [{ label: 'A' }] }],
    })
    await nextTick()
    const root = host.querySelector<HTMLElement>('[data-vamis-breadcrumb]')!
    expect(['#123456', 'rgb(18, 52, 86)']).toContain(root.style.color)
    const wrapper = root.closest<HTMLElement>('.vamis-node')
    expect(wrapper?.style.color || '').toBe('')
  })

  it('navigates non-last href base item through env.jumpTo and does not navigate last span', async () => {
    const jumpTo = vi.fn()
    const { host } = mount(base(), { jumpTo })
    await nextTick()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-breadcrumb__item')]
    items[0].querySelector<HTMLElement>('a.vamis-breadcrumb__item-default')!.click()
    expect(jumpTo).toHaveBeenCalledWith('/home', undefined)
    items[2].querySelector<HTMLElement>('.vamis-breadcrumb__item-default')!.click()
    expect(jumpTo).toHaveBeenCalledTimes(1)
  })
})
