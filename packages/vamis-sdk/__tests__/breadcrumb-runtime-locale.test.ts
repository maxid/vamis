import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

describe('B-F01 Breadcrumb runtime i18n and real dropdown/truncation tooltip interactions', () => {
  it('localizes caret fallback aria with host preset/extend priority and opens real dropdown and truncated tooltip', async () => {
    const key = 'Breadcrumb.dropdown'
    const jumpTo = vi.fn()
    const notify = vi.fn()
    try {
      registerLocale('zh-CN', { [key]: '宿主预置下拉' })
      registerLocale('en-US', { [key]: 'Host preset dropdown' })
      const schema = {
        type: 'breadcrumb',
        labelMaxLength: 6,
        itemClassName: 'biz-item-cls',
        separatorClassName: 'biz-sep-cls',
        dropdownClassName: 'biz-drop-cls',
        dropdownItemClassName: 'biz-drop-item-cls',
        items: [
          { label: '', dropdown: [{ label: '子项甲', href: '/child-a' }, { label: '子项乙' }] },
          { label: '中间层超长面包屑文本内容' },
          { label: '末级' },
        ],
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'CRUMB-HOST-CLICK' }] },
        },
      }
      const host = document.createElement('div')
      document.body.appendChild(host)
      const scoped = embed(host, schema, { locale: 'zh-CN' }, { jumpTo, notify } as never)
      mounts.push(scoped)
      await flush()

      const caret = host.querySelector<HTMLElement>('.vamis-breadcrumb__caret')!
      expect(caret.getAttribute('aria-label')).toBe('宿主预置下拉')

      caret.click()
      await vi.waitFor(() => expect(document.querySelector('ul.vamis-breadcrumb__dropdown')).toBeTruthy())
      const ul = document.querySelector<HTMLElement>('ul.vamis-breadcrumb__dropdown')!
      expect(ul.classList.contains('biz-drop-cls')).toBe(true)
      expect(ul.querySelector('.vamis-breadcrumb__item-dropdown')?.classList.contains('biz-drop-item-cls')).toBe(true)
      expect(caret.getAttribute('aria-expanded')).toBe('true')
      expect(notify).not.toHaveBeenCalledWith('info', 'CRUMB-HOST-CLICK', expect.anything())

      ul.querySelector<HTMLAnchorElement>('a.vamis-breadcrumb__item-dropdown')!.click()
      await flush()
      expect(jumpTo).toHaveBeenCalled()
      expect(jumpTo.mock.calls.some((c) => String(c[0]).includes('/child-a'))).toBe(true)
      await vi.waitFor(() => expect(document.querySelector('ul.vamis-breadcrumb__dropdown')).toBeNull())

      extendLocale('en-US', { [key]: 'Host extended dropdown' })
      scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(caret.getAttribute('aria-label')).toBe('Host extended dropdown')
      expect(host.textContent).toContain('末级')

      registerLocale('zh-CN', { [key]: '下拉菜单' })
      registerLocale('en-US', { [key]: 'Dropdown menu' })
      const cleanHost = document.createElement('div')
      document.body.appendChild(cleanHost)
      const cleanScoped = embed(cleanHost, schema, { locale: 'zh-CN' }, { jumpTo, notify } as never)
      mounts.push(cleanScoped)
      await flush()
      const cleanCaret = cleanHost.querySelector<HTMLElement>('.vamis-breadcrumb__caret')!
      expect(cleanCaret.getAttribute('aria-label')).toBe('下拉菜单')
      cleanScoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(cleanCaret.getAttribute('aria-label')).toBe('Dropdown menu')
      cleanScoped.updateProps({ locale: 'zh-CN' })
      await flush()

      const middle = cleanHost.querySelectorAll<HTMLElement>('.vamis-breadcrumb__item-default')[1]
      expect(middle.textContent?.trim()).toContain('...')
      expect(middle.textContent?.trim()).not.toContain('中间层超长面包屑文本内容')
      middle.dispatchEvent(new MouseEvent('mouseenter'))
      await vi.waitFor(() => {
        const tip = document.querySelector('.vamis-tooltip')
        expect(tip?.textContent).toContain('中间层超长面包屑文本内容')
      }, { timeout: 2000 })
      middle.dispatchEvent(new MouseEvent('mouseleave'))
      await vi.waitFor(() => {
        const tips = [...document.querySelectorAll<HTMLElement>('.vamis-tooltip')].filter((el) => el.textContent?.includes('中间层超长面包屑文本内容') && el.offsetParent !== null)
        expect(tips.length === 0 || tips.every((t) => getComputedStyle(t).opacity === '0' || t.closest('[style*="display: none"]'))).toBe(true)
      }, { timeout: 2000 })
    } finally {
      registerLocale('zh-CN', { [key]: '下拉菜单' })
      registerLocale('en-US', { [key]: 'Dropdown menu' })
    }
  }, 20000)
})
