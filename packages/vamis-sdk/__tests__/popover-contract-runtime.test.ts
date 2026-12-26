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

function mount(schema: Record<string, unknown>, locale = 'zh-CN', data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale, data }, {} as never)
  mounts.push(scoped)
  return { host, scoped }
}

const layers = () => [...document.querySelectorAll<HTMLElement>('[data-vamis-popover-layer]')]

describe('B-F01 PopOverHost attribute contract runtime i18n and local/fixed/hover/ellipsis behavior', () => {
  it('localizes view-detail aria with host override priority and verifies nested-vs-top-level ownership, local class owner, fixed outside, hover and ellipsis/noWrap', async () => {
    const key = 'PopOver.viewDetail'
    try {
      registerLocale('zh-CN', { [key]: '宿主预置详情' })
      registerLocale('en-US', { [key]: 'Host preset detail' })

      const first = mount({
        type: 'tpl',
        tpl: '业务文本',
        trigger: 'hover',
        showIcon: false,
        popOver: { body: '嵌套浮层正文', title: '嵌套标题', trigger: 'click', popOverClassName: 'nested-layer-cls' },
      })
      await flush()
      const btn = first.host.querySelector<HTMLElement>('.vamis-popover-btn')!
      expect(btn, 'top-level showIcon:false must not hide nested popOver.showIcon default true').toBeTruthy()
      expect(btn.getAttribute('aria-label')).toBe('宿主预置详情')

      first.host.querySelector<HTMLElement>('.vamis-popover-host')!.dispatchEvent(new MouseEvent('mouseenter'))
      await flush()
      expect(layers()).toHaveLength(0)

      btn.click()
      await vi.waitFor(() => expect(layers()).toHaveLength(1))
      expect(layers()[0].textContent).toContain('嵌套浮层正文')
      expect(layers()[0].querySelector('.vamis-popover-layer__title')?.textContent).toBe('嵌套标题')
      expect(layers()[0].classList.contains('nested-layer-cls')).toBe(true)
      expect(layers()[0].parentElement?.classList.contains('nested-layer-cls')).toBe(false)

      extendLocale('en-US', { [key]: 'Host extended detail' })
      first.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(btn.getAttribute('aria-label')).toBe('Host extended detail')

      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      await vi.waitFor(() => expect(layers()).toHaveLength(0))

      registerLocale('zh-CN', { [key]: '查看详情' })
      registerLocale('en-US', { [key]: 'View details' })
      const def = mount({ type: 'tpl', tpl: '默认详情', popOver: { body: '默认内容' } })
      await flush()
      expect(def.host.querySelector('.vamis-popover-btn')?.getAttribute('aria-label')).toBe('查看详情')
      def.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(def.host.querySelector('.vamis-popover-btn')?.getAttribute('aria-label')).toBe('View details')
      def.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      expect(def.host.querySelector('.vamis-popover-btn')?.getAttribute('aria-label')).toBe('查看详情')

      const fixed = mount({ type: 'tpl', tpl: '固定定位宿主', popOver: { position: 'fixed-left-top', body: '固定详情', trigger: 'click' } })
      await flush()
      fixed.host.querySelector<HTMLElement>('.vamis-popover-btn')!.click()
      await vi.waitFor(() => expect(document.querySelector('.vamis-popover-fixed[data-vamis-popover-layer]')).toBeTruthy())
      expect(document.querySelector('.vamis-popover-fixed')?.classList.contains('vamis-popover-fixed--fixed-left-top')).toBe(true)
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      await vi.waitFor(() => expect(document.querySelector('.vamis-popover-fixed')).toBeNull())

      const hover = mount({ type: 'tpl', tpl: '悬停宿主', popOver: { trigger: 'hover', showIcon: false, body: '悬停详情' } })
      await flush()
      const hoverHost = hover.host.querySelector<HTMLElement>('.vamis-popover-host')!
      hoverHost.dispatchEvent(new MouseEvent('mouseenter'))
      await vi.waitFor(() => expect(layers()).toHaveLength(1))
      expect(layers()[0].textContent).toContain('悬停详情')
      hoverHost.dispatchEvent(new MouseEvent('mouseleave'))
      await vi.waitFor(() => expect(layers()).toHaveLength(0), { timeout: 1500 })

      const ell = mount(
        { type: 'tpl', tpl: '长文本省略', textOverflow: 'ellipsis', name: 'longText' },
        'zh-CN',
        { longText: '省略展开全文甲' },
      )
      await flush()
      const wrap = ell.host.querySelector<HTMLElement>('.vamis-popover-wrap')!
      Object.defineProperty(wrap, 'clientWidth', { value: 40, configurable: true })
      Object.defineProperty(wrap, 'scrollWidth', { value: 200, configurable: true })
      const ellHost = ell.host.querySelector<HTMLElement>('.vamis-popover-host')!
      ellHost.dispatchEvent(new MouseEvent('mouseenter'))
      await vi.waitFor(() => expect(layers().some((l) => l.textContent?.includes('省略展开全文甲'))).toBe(true))

      const fitEll = mount({ type: 'tpl', tpl: '短文本不弹', textOverflow: 'ellipsis' })
      await flush()
      const fitWrap = fitEll.host.querySelector<HTMLElement>('.vamis-popover-wrap')!
      Object.defineProperty(fitWrap, 'clientWidth', { value: 200, configurable: true })
      Object.defineProperty(fitWrap, 'scrollWidth', { value: 40, configurable: true })
      fitEll.host.querySelector<HTMLElement>('.vamis-popover-host')!.dispatchEvent(new MouseEvent('mouseenter'))
      await new Promise((r) => setTimeout(r, 50))

      const nowrap = mount({ type: 'tpl', tpl: '不换行宿主', textOverflow: 'noWrap', popOver: { body: '不换行不弹' } })
      await flush()
      expect(nowrap.host.querySelector('.vamis-popover-wrap--nowrap')).toBeTruthy()
      nowrap.host.querySelector<HTMLElement>('.vamis-popover-btn')?.click()
      nowrap.host.querySelector<HTMLElement>('.vamis-popover-wrap')!.click()
      await new Promise((r) => setTimeout(r, 50))
      expect(layers().every((l) => !l.textContent?.includes('不换行不弹'))).toBe(true)
    } finally {
      registerLocale('zh-CN', { [key]: '查看详情' })
      registerLocale('en-US', { [key]: 'View details' })
    }
  }, 20000)
})
