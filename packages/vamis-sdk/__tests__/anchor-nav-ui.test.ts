import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function installObserver() {
  const instances: Array<{ callback: IntersectionObserverCallback; targets: Element[]; disconnected: boolean }> = []
  class FakeIO {
    record: { callback: IntersectionObserverCallback; targets: Element[]; disconnected: boolean }
    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, targets: [], disconnected: false }
      instances.push(this.record)
    }
    observe(el: Element) {
      this.record.targets.push(el)
    }
    unobserve() {}
    disconnect() {
      this.record.disconnected = true
    }
    takeRecords() {
      return []
    }
    root = null
    rootMargin = ''
    thresholds = [0]
  }
  vi.stubGlobal('IntersectionObserver', FakeIO)
  return instances
}

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  mounts.push(embed(host, schema))
  return host
}

const basic = {
  type: 'page',
  body: [
    {
      type: 'anchor-nav',
      links: [
        {
          title: '基本信息',
          href: 'base',
          body: { type: 'tpl', tpl: '基本信息内容' },
        },
        {
          title: '工作信息',
          href: 'work',
          body: { type: 'tpl', tpl: '工作信息内容' },
          children: [{ title: '工作信息-1', body: { type: 'tpl', tpl: '工作信息-1内容' } }],
        },
        { title: '兴趣爱好', href: 'interest', body: { type: 'tpl', tpl: '兴趣爱好内容' } },
      ],
    },
  ],
}

describe('AnchorNav layout and scroll spy', () => {
  it('renders Amis-aligned link list / sections and child indent class', async () => {
    const instances = installObserver()
    const host = mount(basic)
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-anchor-nav__section').length).toBe(4))
    const root = host.querySelector<HTMLElement>('.vamis-anchor-nav')!
    expect(root.classList.contains('vamis-anchor-nav--vertical')).toBe(true)
    const links = [...host.querySelectorAll<HTMLLIElement>('.vamis-anchor-nav__link')]
    expect(links.map((li) => li.textContent?.trim())).toEqual([
      '基本信息',
      '工作信息',
      '工作信息-1',
      '兴趣爱好',
    ])
    expect(links.map((li) => li.classList.contains('is-child'))).toEqual([false, false, true, false])
    expect(links[0].classList.contains('is-active')).toBe(true)
    const sections = [...host.querySelectorAll<HTMLElement>('.vamis-anchor-nav__section')]
    expect(sections.map((el) => el.dataset.id)).toEqual(['base', 'work', '1-0', 'interest'])
    // 不再把 title 渲染成内容区的 h3
    expect(host.querySelector('.vamis-anchor-nav__title')).toBeNull()
    await vi.waitFor(() => expect(instances.at(-1)?.targets.length).toBe(4))
  })

  it('click selects the link and scrolls the section', async () => {
    installObserver()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const host = mount(basic)
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-anchor-nav__section').length).toBe(4))
    const links = [...host.querySelectorAll<HTMLLIElement>('.vamis-anchor-nav__link')]
    links[1].click()
    await nextTick()
    expect(links[1].classList.contains('is-active')).toBe(true)
    expect(links[0].classList.contains('is-active')).toBe(false)
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' })
  })

  it('auto-highlights the first visible section when scrolling', async () => {
    const instances = installObserver()
    const host = mount(basic)
    await vi.waitFor(() => expect(instances.length).toBeGreaterThan(0))
    // 初始 first-href 自动定位会设 fromSelect 300ms（Amis componentDidMount → scrollToSection）。
    await new Promise((resolve) => setTimeout(resolve, 350))
    const record = instances.at(-1)!
    const sections = [...host.querySelectorAll<HTMLElement>('.vamis-anchor-nav__section')]
    const linkFor = (key: string) =>
      [...host.querySelectorAll<HTMLLIElement>('.vamis-anchor-nav__link')].find((li) =>
        li.textContent?.trim() === ({ base: '基本信息', work: '工作信息', '1-0': '工作信息-1', interest: '兴趣爱好' } as Record<string, string>)[key],
      )!
    const fire = (entries: Array<{ el: Element; isIntersecting: boolean }>) =>
      record.callback(
        entries.map(({ el, isIntersecting }) => ({ target: el, isIntersecting })) as IntersectionObserverEntry[],
        {} as IntersectionObserver,
      )
    fire([{ el: sections[0], isIntersecting: false }, { el: sections[3], isIntersecting: true }])
    await nextTick()
    expect(linkFor('interest').classList.contains('is-active')).toBe(true)
    expect(linkFor('base').classList.contains('is-active')).toBe(false)
    // 多个可见时取 DOM 顺序里第一个
    fire([{ el: sections[0], isIntersecting: true }, { el: sections[3], isIntersecting: true }])
    await nextTick()
    expect(linkFor('base').classList.contains('is-active')).toBe(true)
  })

  it('scrolls to an initial active href on mount and supports horizontal direction', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    installObserver()
    const host = mount({
      type: 'page',
      body: [
        {
          type: 'anchor-nav',
          direction: 'horizontal',
          active: 'work',
          links: [
            { title: '基本信息', href: 'base', body: { type: 'tpl', tpl: 'A' } },
            { title: '工作信息', href: 'work', body: { type: 'tpl', tpl: 'B' } },
          ],
        },
      ],
    })
    await vi.waitFor(() =>
      expect(host.querySelector('.vamis-anchor-nav')?.classList.contains('vamis-anchor-nav--horizontal')).toBe(true),
    )
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalled()
    const active = host.querySelector<HTMLLIElement>('.vamis-anchor-nav__link.is-active')
    expect(active?.textContent?.trim()).toBe('工作信息')
  })
})
