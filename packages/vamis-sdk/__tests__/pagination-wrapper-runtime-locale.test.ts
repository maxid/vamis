import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, extendLocale, makeTranslator, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []
const appCleanups: Array<() => void> = []

afterEach(async () => {
  while (appCleanups.length) appCleanups.pop()?.()
  while (mounted.length) mounted.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mountEmbed(schema: unknown, locale: string, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale, data }, env as never)
  mounted.push(scoped)
  return { host, scoped }
}

describe('B-L02 pagination-wrapper runtime empty-state i18n and inner pagination boundary', () => {
  it('localizes 请配置内容 zh/en with host preset/extend/custom translate priority and updates slices via inner page-change without emitting wrapper change', async () => {
    const key = 'PaginationWrapper.placeholder'
    try {
      registerLocale('zh-CN', { [key]: '宿主预置空态' })
      registerLocale('en-US', { [key]: 'Host preset empty' })

      const emptySchema = { type: 'pagination-wrapper', body: [] }
      const first = mountEmbed(emptySchema, 'zh-CN')
      await flush()
      const spanText = (h: HTMLElement) => h.querySelector('[data-vamis-pagination-wrapper] > span')?.textContent?.trim()
      expect(spanText(first.host)).toBe('宿主预置空态')

      first.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(spanText(first.host)).toBe('Host preset empty')

      extendLocale('en-US', { [key]: 'Host extended empty' })
      first.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      first.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(spanText(first.host)).toBe('Host extended empty')

      const customHost = document.createElement('div')
      document.body.appendChild(customHost)
      const customApp: App = createApp({
        render: () =>
          h(VamisRoot as never, {
            schema: emptySchema,
            locale: 'zh-CN',
            translate: (k: string, d?: Record<string, unknown>) => (k === key ? 'HOST-CUSTOM-EMPTY' : makeTranslator('zh-CN')(k, d)),
          }),
      })
      customApp.use(createPinia())
      customApp.mount(customHost)
      appCleanups.push(() => {
        customApp.unmount()
        customHost.remove()
      })
      await flush()
      expect(spanText(customHost)).toBe('HOST-CUSTOM-EMPTY')

      const parallelEn = mountEmbed(emptySchema, 'en-US')
      const parallelZh = mountEmbed(emptySchema, 'zh-CN')
      await flush()
      expect(spanText(parallelEn.host)).toBe('Host extended empty')
      expect(spanText(parallelZh.host)).toBe('宿主预置空态')

      registerLocale('zh-CN', { [key]: '请配置内容' })
      registerLocale('en-US', { [key]: 'Please configure content' })
      const defaultZh = mountEmbed(emptySchema, 'zh-CN')
      await flush()
      expect(spanText(defaultZh.host)).toBe('请配置内容')
      defaultZh.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(spanText(defaultZh.host)).toBe('Please configure content')
      defaultZh.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      expect(spanText(defaultZh.host)).toBe('请配置内容')
      expect(spanText(parallelEn.host)).toBe('Host extended empty')

      const notify = vi.fn()
      const sliceSchema = {
        type: 'pagination-wrapper',
        perPage: 2,
        inputName: 'rows',
        outputName: 'pageRows',
        position: 'bottom',
        body: [{ type: 'tpl', tpl: 'CUR:${currentPage}/${lastPage}|FIRST:${pageRows[0].label}' }],
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'WRAPPER-CHANGE-SHOULD-NOT-FIRE' }] },
        },
      }
      const { host } = mountEmbed(sliceSchema, 'zh-CN', { rows: [
        { label: '甲' }, { label: '乙' }, { label: '丙' }, { label: '丁' }, { label: '戊' },
      ] }, { notify })
      await flush()
      const textOf = () => host.textContent || ''
      expect(textOf()).toContain('CUR:1/3|FIRST:甲')
      const root = host.querySelector('[data-vamis-pagination-wrapper]')!
      expect(root.lastElementChild?.hasAttribute('data-vamis-pagination-wrapper-pager')).toBe(true)

      const page2 = Array.from(root.querySelectorAll<HTMLElement>('li[data-pager="page"]')).find(
        (li) => li.textContent?.trim() === '2',
      )!
      expect(page2).toBeTruthy()
      page2.click()
      await flush()
      expect(textOf()).toContain('CUR:2/3|FIRST:丙')
      expect(notify.mock.calls.map((c) => String(c[1]))).not.toContain('WRAPPER-CHANGE-SHOULD-NOT-FIRE')
    } finally {
      registerLocale('zh-CN', { [key]: '请配置内容' })
      registerLocale('en-US', { [key]: 'Please configure content' })
    }
  })
})
