// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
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

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(schema: Record<string, unknown>, options: { locale?: string; data?: Record<string, unknown> } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    {},
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function clickButtonByText(host: HTMLElement, text: string) {
  const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((node) =>
    node.textContent?.includes(text),
  )
  if (!button) throw new Error(`Button not found: ${text}`)
  button.click()
}

describe('B-Feed1 runtime i18n, core key reuse and host overrides', () => {
  it('localizes Alert close aria via core Alert.close on the same mounted instance and keeps business content unchanged', async () => {
    const alert = mount(
      {
        type: 'alert',
        body: '业务内容 Content',
        title: '业务标题',
        showCloseButton: true,
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const closeAria = () => alert.host.querySelector('.vamis-alert__close')?.getAttribute('aria-label')
    expect(closeAria()).toBe('关闭提示')
    expect(alert.host.textContent).toContain('业务内容 Content')
    alert.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(closeAria()).toBe('Close alert')
    expect(alert.host.textContent).toContain('业务内容 Content')
    expect(alert.host.textContent).toContain('业务标题')
    alert.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(closeAria()).toBe('关闭提示')
  })

  it('honors host preset and subsequent locale overrides for Alert.close', async () => {
    try {
      registerLocale('zh-CN', { 'Alert.close': 'HOST_PRESET_CLOSE' })
      const preset = mount({ type: 'alert', body: '预设', showCloseButton: true }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.querySelector('.vamis-alert__close')?.getAttribute('aria-label')).toBe('HOST_PRESET_CLOSE')
    } finally {
      registerLocale('zh-CN', { 'Alert.close': '关闭提示' })
    }
    try {
      extendLocale('en-US', { 'Alert.close': 'LATE_HOST_CLOSE' })
      const late = mount({ type: 'alert', body: '后续', showCloseButton: true }, { locale: 'en-US' })
      await flush()
      expect(late.host.querySelector('.vamis-alert__close')?.getAttribute('aria-label')).toBe('LATE_HOST_CLOSE')
    } finally {
      registerLocale('en-US', { 'Alert.close': 'Close alert' })
    }
  })

  it('lets VamisRoot translate override runtime copy and falls back to built-in locale packs', async () => {
    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'alert', body: '根节点正文', showCloseButton: true },
              locale: 'zh-CN',
              translate: (key: string) => (key === 'Alert.close' ? 'ROOT_CLOSE_ARIA' : key),
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.querySelector('.vamis-alert__close')?.getAttribute('aria-label')).toBe('ROOT_CLOSE_ARIA')
    expect(rootHost.textContent).toContain('根节点正文')

    const fallbackHost = document.createElement('div')
    document.body.appendChild(fallbackHost)
    const fallbackApp = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'alert', body: '回退正文', showCloseButton: true },
              locale: 'en-US',
            })
        },
      }),
    )
    fallbackApp.mount(fallbackHost)
    rootMounts.push({ unmount: () => fallbackApp.unmount(), remove: () => fallbackHost.remove() })
    await flush()
    expect(fallbackHost.querySelector('.vamis-alert__close')?.getAttribute('aria-label')).toBe('Close alert')
  })

  it('localizes the Toast fallback through core Toast.fallback and honors host override without leaking runtime keys', async () => {
    const { host, scoped } = mount(
      {
        type: 'page',
        body: { type: 'button', label: '空提示', actionType: 'toast', toast: {} },
      },
      { locale: 'zh-CN' },
    )
    await flush()
    clickButtonByText(host, '空提示')
    await flush(16)
    expect(
      Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast__body')).some(
        (node) => node.textContent?.trim() === '提示',
      ),
    ).toBe(true)

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    clickButtonByText(host, '空提示')
    await flush(16)
    expect(
      Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast__body')).some(
        (node) => node.textContent?.trim() === 'Notice',
      ),
    ).toBe(true)

    try {
      extendLocale('en-US', { 'Toast.fallback': 'HOST_NOTICE' })
      clickButtonByText(host, '空提示')
      await flush(16)
      expect(
        Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast__body')).some(
          (node) => node.textContent?.trim() === 'HOST_NOTICE',
        ),
      ).toBe(true)
    } finally {
      registerLocale('en-US', { 'Toast.fallback': 'Notice' })
    }
    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    clickButtonByText(host, '空提示')
    await flush(16)
    expect(
      Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast__body')).some(
        (node) => node.textContent?.trim() === '提示',
      ),
    ).toBe(true)
  })

  it('keeps Spinner/Avatar/Badge free of invented runtime keys while letting business content pass through untouched', async () => {
    for (const type of ['spinner', 'avatar', 'toast', 'badge']) {
      const lookup = ns.getComponentContractLocales(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      for (const locale of ['zh-CN', 'en-US']) {
        for (const key of Object.keys(lookup.locales[locale] || {})) {
          expect(key.includes('.runtime.'), `${type} ${key}`).toBe(false)
        }
      }
    }
    const avatar = mount(
      { type: 'avatar', text: '业务文字', badge: { mode: 'text', text: '业务角标' } },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(avatar.host.textContent).toContain('业务文字')
    expect(avatar.host.textContent).toContain('业务角标')
    avatar.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(avatar.host.textContent).toContain('业务文字')
    expect(avatar.host.textContent).toContain('业务角标')
    const spinner = mount({ type: 'spinner', show: true, tip: '业务提示' }, { locale: 'zh-CN' })
    await flush()
    expect(spinner.host.textContent).toContain('业务提示')
    spinner.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(spinner.host.textContent).toContain('业务提示')
  })
})
