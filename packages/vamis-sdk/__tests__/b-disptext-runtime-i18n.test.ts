// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; locale?: string; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    { notify: () => {}, ...(options.env || {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-DispText runtime i18n, host overrides and locale switching', () => {
  it('localizes JSON controls, keeps host preset precedence and supports late overrides', async () => {
    try {
      registerLocale('zh-CN', { 'Json.runtime.addItem': 'HOST_ADD_ZH' })
      const { host, scoped } = mount(
        {
          type: 'json',
          name: 'doc',
          value: { a: 1 },
          mutable: true,
          searchable: true,
          enableClipboard: true,
          enablePathCopy: true,
        },
        { locale: 'zh-CN' },
      )
      await flush()
      const search = host.querySelector<HTMLInputElement>('.vamis-json__search')!
      expect(search.placeholder).toBe('搜索 key / 值')
      expect(search.getAttribute('aria-label')).toBe('搜索 key / 值')
      setInputValue(search, 'a')
      await flush()
      expect(host.querySelector('.vamis-json__search-clear')?.getAttribute('aria-label')).toBe('清空')
      const root = host.querySelector<HTMLElement>('.vamis-json-node')!
      root.dispatchEvent(new MouseEvent('mouseenter'))
      await flush()
      expect(host.querySelector('.vamis-json-node__add')?.getAttribute('title')).toBe('HOST_ADD_ZH')
      expect(host.querySelector('.vamis-json-node__copy')?.getAttribute('title')).toBe('复制到剪贴板')
      expect(host.querySelector('.vamis-json-node__copy-path')?.getAttribute('title')).toBe('复制路径')
      expect(root.textContent).toContain('1 项')

      scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(search.placeholder).toBe('Search key / value')
      expect(host.querySelector('.vamis-json__search-clear')?.getAttribute('aria-label')).toBe('Clear')
      expect(host.querySelector('.vamis-json-node__add')?.getAttribute('title')).toBe('Add Item')
      expect(host.querySelector('.vamis-json-node__copy')?.getAttribute('title')).toBe('Copy to clipboard')
      expect(host.querySelector('.vamis-json-node__copy-path')?.getAttribute('title')).toBe('Copy path')
      expect(root.textContent).toContain('1 item')

      registerLocale('en-US', { 'Json.runtime.addItem': 'LATE_ADD_EN' })
      scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(host.querySelector('.vamis-json-node__add')?.getAttribute('title')).toBe('LATE_ADD_EN')
    } finally {
      registerLocale('zh-CN', { 'Json.runtime.addItem': '新增项' })
      registerLocale('en-US', { 'Json.runtime.addItem': 'Add Item' })
    }
  })

  it('honors host preset and late overrides for Link fallback and Markdown load failure', async () => {
    try {
      registerLocale('zh-CN', { 'Link.runtime.label': 'HOST_LINK_ZH' })
      const link = mount({ type: 'link' }, { locale: 'zh-CN' })
      await flush()
      expect(link.host.textContent?.trim()).toBe('HOST_LINK_ZH')
      link.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(link.host.textContent?.trim()).toBe('Link')
      extendLocale('en-US', { 'Link.runtime.label': 'LATE_LINK_EN' })
      link.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      link.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(link.host.textContent?.trim()).toBe('LATE_LINK_EN')

      const markdown = mount(
        { type: 'markdown', src: '/api/fail-md' },
        {
          locale: 'zh-CN',
          env: {
            fetcher: async () => {
              throw 'offline-markdown'
            },
          },
        },
      )
      await flush(12)
      expect(markdown.host.textContent).toContain('Markdown 加载失败')
      markdown.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(markdown.host.textContent).toContain('Failed to load Markdown')
      extendLocale('zh-CN', { 'Markdown.runtime.loadFailed': 'HOST_MD_FAIL_ZH' })
      markdown.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      expect(markdown.host.textContent).toContain('HOST_MD_FAIL_ZH')
    } finally {
      registerLocale('zh-CN', { 'Link.runtime.label': '链接', 'Markdown.runtime.loadFailed': 'Markdown 加载失败' })
      registerLocale('en-US', { 'Link.runtime.label': 'Link', 'Markdown.runtime.loadFailed': 'Failed to load Markdown' })
    }
  })

  it('localizes date display invalid copy and SearchBox core fallback copy without remounting', async () => {
    const date = mount(
      { type: 'page', body: [{ type: 'date', value: 'not-a-date', placeholder: '' }] },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(date.host.querySelector('.vamis-date-field .text-danger')?.textContent?.trim()).toBe('日期无效')
    date.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(date.host.querySelector('.vamis-date-field .text-danger')?.textContent?.trim()).toBe('Invalid date')

    const searchBox = mount(
      {
        type: 'search-box',
        name: 'keywords',
        history: { enable: true, key: 'b-disptext-runtime-history', limit: 3 },
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(searchBox.host.querySelector('input')?.getAttribute('placeholder')).toBe('请输入')
    expect(searchBox.host.textContent).toContain('搜索历史')
    searchBox.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(searchBox.host.querySelector('input')?.getAttribute('placeholder')).toBe('Enter')
    expect(searchBox.host.textContent).toContain('Search history')
    expect(searchBox.host.textContent).toContain('Clear')
  })
})
