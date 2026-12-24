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

const twoTabs = (extra: Record<string, unknown> = {}) => ({
  type: 'page',
  body: [
    {
      type: 'portlet',
      ...extra,
      toolbar: [{ label: '固定操作' }],
      tabs: [
        { title: 'Tab 1', tab: 'Content 1', icon: 'fa fa-home' },
        { title: 'Tab 2', body: 'Content 2', icon: '/img/diamond.svg' },
      ],
    },
  ],
})

describe('Portlet gaps: tabsMode / icon / scrollable / tabs toolbar', () => {
  it('applies Tabs mode skins through the shared vamis-tabs classes', async () => {
    for (const mode of ['line', 'card', 'radio', 'vertical', 'tiled']) {
      const { host } = mount({ type: 'page', body: [{ type: 'portlet', tabsMode: mode, tabs: [{ title: 'A', body: 'a' }, { title: 'B', body: 'b' }] }] })
      await nextTick()
      const tabs = host.querySelector('.vamis-tabs')!
      expect(tabs.classList.contains(`vamis-tabs--${mode}`)).toBe(true)
      expect(tabs.querySelectorAll('.vamis-tabs__link').length).toBe(2)
      expect(tabs.querySelectorAll('.vamis-tabs__pane').length).toBe(2)
    }
  })

  it('renders fontawesome class icons and image icons at Tabs icon size', async () => {
    const { host } = mount(twoTabs())
    await nextTick()
    const icon = host.querySelector<HTMLElement>('.vamis-tabs__link i.fa.fa-home')
    expect(icon).toBeTruthy()
    expect(icon!.classList.contains('vamis-tabs__icon')).toBe(true)
    const img = host.querySelector<HTMLImageElement>('.vamis-tabs__link img.vamis-tabs__icon')!
    expect(img.getAttribute('src')).toBe('/img/diamond.svg')
    // description + toolbar coexist
    expect(host.querySelector('[data-vamis-portlet-toolbar]')?.textContent).toContain('固定操作')
  })

  it('renders description and tab toolbar; toolbar switches with active tab', async () => {
    const { host } = mount({
      type: 'page',
      data: { desc: '描述文案' },
      body: [
        {
          type: 'portlet',
          description: '${desc}',
          toolbar: [{ label: '全局操作' }],
          tabs: [
            { title: 'Tab 1', body: 'C1', toolbar: [{ label: '本页操作' }] },
            { title: 'Tab 2', body: 'C2' },
          ],
        },
      ],
    })
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-portlet-desc]')?.textContent).toContain('描述文案'))
    expect(host.querySelector('[data-vamis-portlet-toolbar]')?.textContent).toContain('全局操作')
    expect(host.querySelector('[data-vamis-portlet-toolbar]')?.textContent).toContain('本页操作')
    const links = [...host.querySelectorAll<HTMLElement>('.vamis-tabs__link')]
    links[1].click()
    await vi.waitFor(() => expect(links[1].classList.contains('is-active')).toBe(true))
    expect(host.querySelector('[data-vamis-portlet-toolbar]')?.textContent).toContain('全局操作')
    expect(host.querySelector('[data-vamis-portlet-toolbar]')?.textContent).not.toContain('本页操作')
  })

  it('keeps scrollable as a no-op (Amis 6.13 Tabs marks it deprecated) and still renders all tabs', async () => {
    const { host } = mount(twoTabs({ scrollable: true }))
    await nextTick()
    expect(host.querySelectorAll('.vamis-tabs__link').length).toBe(2)
    expect(host.querySelectorAll('.vamis-tabs__pane').length).toBe(2)
  })

  it('supports per-tab unmountOnExit / reload overrides and global unmountOnExit', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'portlet',
          tabs: [
            { title: 'One', tab: 'One content', unmountOnExit: true },
            { title: 'Two', tab: 'Two content' },
            { title: 'Three', tab: 'Three content', reload: true },
          ],
        },
      ],
    })
    await nextTick()
    const links = () => [...host.querySelectorAll<HTMLElement>('.vamis-tabs__link')]
    const panes = () => [...host.querySelectorAll<HTMLElement>('.vamis-tabs__pane')].map((p) => p.textContent?.trim())
    expect(panes()).toEqual(['One content', 'Two content', 'Three content'])
    links()[1].click()
    await nextTick()
    expect(links()[1].classList.contains('is-active')).toBe(false) // click is async (change event await)
    await vi.waitFor(() => expect(links()[1].classList.contains('is-active')).toBe(true))
    await vi.waitFor(() => expect(panes()).not.toContain('One content'))
    links()[2].click()
    await vi.waitFor(() => expect(links()[2].classList.contains('is-active')).toBe(true))
    expect(panes()).toContain('Three content')
    links()[1].click()
    await vi.waitFor(() => expect(links()[1].classList.contains('is-active')).toBe(true))
    // tab.reload: true → leaving tab 3 unmounts it; tab 2 stays mounted; tab 1 (already unmounted) stays gone.
    await vi.waitFor(() => expect(panes()).not.toContain('Three content'))
    expect(panes()).toEqual(['Two content'])
  })

  it('hides header with hideHeader, removes divider line class, and keeps only active content', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'portlet',
          hideHeader: true,
          divider: false,
          tabs: [{ title: 'Only', body: 'Solo content' }],
        },
      ],
    })
    await nextTick()
    expect(host.querySelector('.vamis-tabs__nav')).toBeNull()
    expect(host.querySelector('[data-vamis-portlet]')?.getAttribute('data-header')).toBe('hidden')
    expect(host.querySelector('[data-vamis-portlet]')?.getAttribute('data-divider')).toBe('none')
    expect(host.textContent).toContain('Solo content')
  })

  it('applies schema.style on the Portlet root (not duplicated on the node wrapper)', async () => {
    const { host } = mount({
      type: 'page',
      body: [{ type: 'portlet', style: { borderColor: '#333', borderRadius: '6px' }, tabs: [{ title: 'A', tab: 'a' }] }],
    })
    await nextTick()
    const root = host.querySelector<HTMLElement>('[data-vamis-portlet]')!
    expect(['#333', 'rgb(51, 51, 51)']).toContain(root.style.borderColor)
    expect(root.style.borderRadius).toBe('6px')
    const wrapper = root.closest<HTMLElement>('.vamis-node')
    expect(wrapper?.style.borderColor || '').toBe('')
  })
})
