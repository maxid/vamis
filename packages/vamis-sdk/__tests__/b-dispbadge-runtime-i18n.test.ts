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

describe('B-DispBadge runtime i18n, host overrides and locale switching', () => {
  it('localizes the Icon missing fallback, honors host preset and late overrides', async () => {
    try {
      const icon = mount({ type: 'icon', icon: 123 }, { locale: 'zh-CN' })
      await flush()
      expect(icon.host.textContent?.trim()).toBe('没有 icon 123')
      icon.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(icon.host.textContent?.trim()).toBe('No icon 123')

      registerLocale('zh-CN', { 'Icon.runtime.missing': 'HOST_NO_ICON {{icon}}' })
      const preset = mount({ type: 'icon', icon: 456 }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('HOST_NO_ICON 456')
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('No icon 456')

      extendLocale('en-US', { 'Icon.runtime.missing': 'LATE_NO_ICON {{icon}}' })
      preset.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('LATE_NO_ICON 456')
    } finally {
      registerLocale('zh-CN', { 'Icon.runtime.missing': '没有 icon {{icon}}' })
      registerLocale('en-US', { 'Icon.runtime.missing': 'No icon {{icon}}' })
    }
  })

  it('localizes Status default labels while keeping business labelMap/source copy untouched', async () => {
    try {
      const status = mount(
        {
          type: 'page',
          body: [
            { type: 'status', value: 'success' },
            { type: 'status', value: 'pending' },
            { type: 'status', value: 'fail' },
            { type: 'status', value: 'queue' },
            { type: 'status', value: 'schedule' },
          ],
        },
        { locale: 'zh-CN' },
      )
      await flush()
      const labels = () => Array.from(status.host.querySelectorAll('.vamis-status')).map((node) => node.textContent?.trim())
      expect(labels()).toEqual(['成功', '运行中', '失败', '排队中', '调度中'])
      status.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(labels()).toEqual(['Success', 'Running', 'Failed', 'Queued', 'Scheduling'])

      const custom = mount(
        {
          type: 'page',
          body: [
            { type: 'status', value: 'success', labelMap: { success: '业务标签' } },
            { type: 'status', value: 'fail', source: { fail: { label: '自定义失败', icon: 'svg-fail', color: '#ff0000' } } },
          ],
        },
        { locale: 'zh-CN' },
      )
      await flush()
      expect(custom.host.textContent).toContain('业务标签')
      expect(custom.host.textContent).toContain('自定义失败')
      custom.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(custom.host.textContent).toContain('业务标签')
      expect(custom.host.textContent).toContain('自定义失败')

      registerLocale('zh-CN', { 'Status.runtime.success': 'HOST_SUCCESS' })
      const preset = mount({ type: 'status', value: 'success' }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('HOST_SUCCESS')
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('Success')

      extendLocale('en-US', { 'Status.runtime.success': 'LATE_SUCCESS' })
      preset.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.textContent?.trim()).toBe('LATE_SUCCESS')
    } finally {
      registerLocale('zh-CN', {
        'Status.runtime.success': '成功',
        'Status.runtime.pending': '运行中',
        'Status.runtime.fail': '失败',
        'Status.runtime.queue': '排队中',
        'Status.runtime.schedule': '调度中',
      })
      registerLocale('en-US', {
        'Status.runtime.success': 'Success',
        'Status.runtime.pending': 'Running',
        'Status.runtime.fail': 'Failed',
        'Status.runtime.queue': 'Queued',
        'Status.runtime.schedule': 'Scheduling',
      })
    }
  })

  it('localizes QRCode too-long copy and number-invalid copy via core keys with host translate priority', async () => {
    const qr = mount({ type: 'qrcode', value: 'a'.repeat(3000) }, { locale: 'zh-CN' })
    await flush()
    expect(qr.host.textContent).toContain('二维码值过长，请设置2953个字符以下的文本')
    qr.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(qr.host.textContent).toContain('QRCode value is too long, please set text within 2953 characters')

    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: {
                type: 'page',
                body: [
                  { type: 'qrcode', value: 'a'.repeat(3000) },
                  { type: 'status', value: 'success' },
                ],
              },
              locale: 'zh-CN',
              translate: (key: string, data?: Record<string, unknown>) =>
                key === 'QRCode.tooLong' ? `HOST_QR_LIMIT_${data?.max}` : key,
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.textContent).toContain('HOST_QR_LIMIT_2953')
    // 宿主 translate 未命中时回退内建 locale 词包（Status.runtime.* 已由 SFC setup 注册）。
    expect(rootHost.querySelector('.vamis-status')?.textContent?.trim()).toBe('成功')

    const number = mount({ type: 'number', value: 'not-a-number' }, { locale: 'zh-CN' })
    await flush()
    expect(number.host.textContent?.trim()).toBe('数字无效')
    number.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(number.host.textContent?.trim()).toBe('Invalid number')

    try {
      registerLocale('en-US', { 'Number.invalid': 'HOST_INVALID_NUMBER' })
      number.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      number.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(number.host.textContent?.trim()).toBe('HOST_INVALID_NUMBER')
    } finally {
      registerLocale('en-US', { 'Number.invalid': 'Invalid number' })
    }
  })
})
