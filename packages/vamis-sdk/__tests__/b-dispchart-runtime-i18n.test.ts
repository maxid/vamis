// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []

afterEach(async () => {
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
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

describe('B-DispChart runtime i18n, host overrides and locale switching', () => {
  it('localizes chart missing config copy and honors host preset, late extendLocale override and updateProps switching', async () => {
    try {
      const chart = mount({ type: 'chart' }, { locale: 'zh-CN' })
      await flush()
      expect(chart.host.textContent?.trim()).toBe(
        'chart 需要 spec.config 或 spec.api 返回 ECharts option，当前未配置。',
      )
      chart.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(chart.host.textContent?.trim()).toBe(
        'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
      )

      registerLocale('zh-CN', { 'Chart.runtime.configMissing': 'HOST_CHART_MISSING' })
      const preset = mount({ type: 'chart' }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('HOST_CHART_MISSING')
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe(
        'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
      )

      extendLocale('en-US', { 'Chart.runtime.configMissing': 'LATE_CHART_MISSING' })
      preset.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('LATE_CHART_MISSING')
    } finally {
      registerLocale('zh-CN', {
        'Chart.runtime.configMissing': 'chart 需要 spec.config 或 spec.api 返回 ECharts option，当前未配置。',
      })
      registerLocale('en-US', {
        'Chart.runtime.configMissing':
          'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
      })
    }
  })

  it('lets VamisRoot translate override chart runtime copy and falls back to built-in locale text', async () => {
    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: {
                type: 'page',
                body: [{ type: 'chart' }],
              },
              locale: 'zh-CN',
              translate: (key: string) =>
                key === 'Chart.runtime.configMissing' ? 'HOST_ROOT_CHART_MISSING' : key,
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.querySelector('.vamis-chart__empty')?.textContent?.trim()).toBe('HOST_ROOT_CHART_MISSING')

    const enHost = document.createElement('div')
    document.body.appendChild(enHost)
    const enApp = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'page', body: [{ type: 'chart' }] },
              locale: 'en-US',
            })
        },
      }),
    )
    enApp.mount(enHost)
    rootMounts.push({ unmount: () => enApp.unmount(), remove: () => enHost.remove() })
    await flush()
    expect(enHost.querySelector('.vamis-chart__empty')?.textContent?.trim()).toBe(
      'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
    )
  })

  it('switches calendar core weekday/title labels on one mounted instance without mutating the value', async () => {
    const calendar = mount(
      {
        type: 'calendar',
        value: '2026-12-28',
        name: 'date',
        valueFormat: 'YYYY-MM-DD',
        schedules: [{ startTime: '2026-12-28', content: '会议' }],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const switchTexts = () =>
      Array.from(calendar.host.querySelectorAll('.vamis-cal-switch')).map((node) => node.textContent?.trim())
    expect(switchTexts()).toEqual(['2026年', '12月'])
    const enabledBefore = calendar.host.querySelectorAll('.vamis-cal-day').length
    calendar.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(switchTexts()).toEqual(['2026', 'Dec'])
    expect(calendar.host.querySelectorAll('.vamis-cal-day').length).toBe(enabledBefore)
    expect(calendar.host.querySelectorAll('.vamis-cal-day').length).toBeGreaterThan(0)
    calendar.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(switchTexts()).toEqual(['2026年', '12月'])
  })

  it('honors VamisRoot translate overrides for calendar core keys and keeps missing keys as fallback text', async () => {
    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'page', body: [{ type: 'calendar', value: '2026-12-28' }] },
              locale: 'zh-CN',
              translate: (key: string) =>
                key === 'Calendar.year' ? 'HOST_YEAR' : key === 'Calendar.month' ? 'YYYY/MM' : key,
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    const texts = Array.from(rootHost.querySelectorAll('.vamis-cal-switch')).map((node) => node.textContent?.trim())
    expect(texts).toEqual(['HOST_YEAR', '2026/12'])
  })
})
