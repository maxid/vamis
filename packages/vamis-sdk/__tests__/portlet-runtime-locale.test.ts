import { afterEach, describe, expect, it } from 'vitest'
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

function mountEmbed(schema: unknown, locale: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale })
  mounted.push(scoped)
  return { host, scoped }
}

describe('B-L02 Portlet default untitled tab label runtime i18n', () => {
  it('localizes missing-title Tab N via Portlet.defaultTabTitle with host preset/extend/custom translate priority and keeps business title untranslated', async () => {
    const key = 'Portlet.defaultTabTitle'
    try {
      registerLocale('zh-CN', { [key]: '宿主Tab {{index}}' })
      registerLocale('en-US', { [key]: 'HostTab {{index}}' })

      const schema = {
        type: 'portlet',
        tabs: [
          { body: [{ type: 'tpl', tpl: '无标题正文' }] },
          { title: '业务栏目标题不翻译', body: [{ type: 'tpl', tpl: '第二栏正文' }] },
        ],
      }
      const first = mountEmbed(schema, 'zh-CN')
      await flush()
      const labels = (h: HTMLElement) => Array.from(h.querySelectorAll('.vamis-tabs__text')).map((el) => el.textContent?.trim())
      expect(labels(first.host)[0]).toBe('宿主Tab 1')
      expect(labels(first.host)[1]).toBe('业务栏目标题不翻译')

      first.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(labels(first.host)[0]).toBe('HostTab 1')

      extendLocale('en-US', { [key]: 'ExtTab {{index}}' })
      first.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      first.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(labels(first.host)[0]).toBe('ExtTab 1')

      const parallelZh = mountEmbed(schema, 'zh-CN')
      await flush()
      expect(labels(first.host)[0]).toBe('ExtTab 1')
      expect(labels(parallelZh.host)[0]).toBe('宿主Tab 1')

      const customHost = document.createElement('div')
      document.body.appendChild(customHost)
      const customApp: App = createApp({
        render: () =>
          h(VamisRoot as never, {
            schema,
            locale: 'en-US',
            translate: (k: string, d?: Record<string, unknown>) =>
              k === key ? `CUSTOM-TAB-${String(d?.index)}` : makeTranslator('en-US')(k, d),
          }),
      })
      customApp.use(createPinia())
      customApp.mount(customHost)
      appCleanups.push(() => {
        customApp.unmount()
        customHost.remove()
      })
      await flush()
      expect(labels(customHost)[0]).toBe('CUSTOM-TAB-1')
      expect(labels(customHost)[1]).toBe('业务栏目标题不翻译')

      registerLocale('zh-CN', { [key]: 'Tab {{index}}' })
      const defaultZh = mountEmbed(schema, 'zh-CN')
      await flush()
      expect(labels(defaultZh.host)[0]).toBe('Tab 1')
    } finally {
      registerLocale('zh-CN', { [key]: 'Tab {{index}}' })
      registerLocale('en-US', { [key]: 'Tab {{index}}' })
    }
  })
})
