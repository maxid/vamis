// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { bEditorFakeSessions } from '../../vamis-editor/src/b-editor-code-highlight-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('../../vamis-editor/src/b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(async () => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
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
  bEditorFakeSessions.form.length = 0
  bEditorFakeSessions.diff.length = 0
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(
  schema: Record<string, unknown>,
  options: { locale?: string; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    options.locale ? { locale: options.locale } : undefined,
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string) {
  const value = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: value === key ? '' : String(value) })
  extendLocale(locale, { [key]: `HOST_OVERRIDE_${key}` })
}

function fullscreenButton(host: HTMLElement): HTMLButtonElement {
  // 全屏后按钮随 Teleport 进入 body；优先取当前实例 host 内的按钮。
  const button =
    host.querySelector<HTMLButtonElement>('.vamis-monaco__full') ||
    document.body.querySelector<HTMLButtonElement>('.vamis-monaco__full')
  if (!button) throw new Error('fullscreen button missing')
  return button
}

describe('B-Editor runtime i18n', () => {
  it('switches editor fullscreen button text live, honors host overrides and falls back for unknown locales', async () => {
    const { host, scoped } = mount(
      {
        type: 'editor',
        id: 'editor-i18n',
        name: 'code',
        label: '业务标签不翻译',
        value: 'const a = 1',
        allowFullscreen: true,
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(fullscreenButton(host).textContent?.trim()).toBe('全屏')
    expect(host.textContent).toContain('业务标签不翻译')

    fullscreenButton(host).click()
    await flush(4)
    expect(fullscreenButton(host).textContent?.trim()).toBe('退出全屏')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(fullscreenButton(host).textContent?.trim()).toBe('Exit fullscreen')
    expect(host.textContent).toContain('业务标签不翻译')

    fullscreenButton(host).click()
    await flush(4)
    expect(fullscreenButton(host).textContent?.trim()).toBe('Fullscreen')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(fullscreenButton(host).textContent?.trim()).toBe('全屏')

    scoped.updateProps({ locale: 'fr-FR' })
    await flush()
    expect(fullscreenButton(host).textContent?.trim()).toBe('全屏')

    overrideLocale('en-US', 'Editor.runtime.fullscreen')
    const overridden = mount(
      {
        type: 'editor',
        id: 'editor-i18n-host',
        name: 'code',
        label: 'Host',
        value: 'const b = 2',
        allowFullscreen: true,
      },
      { locale: 'en-US' },
    )
    await flush()
    expect(fullscreenButton(overridden.host).textContent?.trim()).toBe('HOST_OVERRIDE_Editor.runtime.fullscreen')
  })

  it('switches rich-text fallback placeholder/hint live while keeping explicit placeholder and honors host translate', async () => {
    const { host, scoped } = mount(
      { type: 'input-rich-text', id: 'rich-i18n', name: 'rich', label: '业务富文本标签' },
      { locale: 'zh-CN' },
    )
    await flush()
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea.vamis-rich-text')!
    const hint = host.querySelector<HTMLElement>('.vamis-rich-text__hint')!
    expect(textarea.getAttribute('placeholder')).toBe('输入 HTML / 纯文本（精简富文本，未引入 TinyMCE）')
    expect(hint.textContent?.trim()).toBe('精简实现：多行文本，不加载 TinyMCE / Froala。')
    expect(host.textContent).toContain('业务富文本标签')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(textarea.getAttribute('placeholder')).toBe('Enter HTML / plain text (lightweight rich text, no TinyMCE)')
    expect(hint.textContent?.trim()).toBe('Lightweight implementation: multi-line text without TinyMCE / Froala.')
    expect(host.textContent).toContain('业务富文本标签')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(textarea.getAttribute('placeholder')).toBe('输入 HTML / 纯文本（精简富文本，未引入 TinyMCE）')

    const explicit = mount(
      {
        type: 'input-rich-text',
        id: 'rich-i18n-explicit',
        name: 'rich',
        label: '富文本',
        placeholder: '业务占位不翻译',
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(explicit.host.querySelector('textarea')?.getAttribute('placeholder')).toBe('业务占位不翻译')
    explicit.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(explicit.host.querySelector('textarea')?.getAttribute('placeholder')).toBe('业务占位不翻译')
    expect(explicit.host.querySelector('.vamis-rich-text__hint')?.textContent?.trim()).toBe(
      'Lightweight implementation: multi-line text without TinyMCE / Froala.',
    )

    overrideLocale('zh-CN', 'InputRichText.runtime.hint')
    const overridden = mount(
      { type: 'input-rich-text', id: 'rich-i18n-host', name: 'rich', label: '富文本' },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(overridden.host.querySelector('.vamis-rich-text__hint')?.textContent?.trim()).toBe(
      'HOST_OVERRIDE_InputRichText.runtime.hint',
    )

    const root = mountRoot(
      { type: 'input-rich-text', id: 'rich-i18n-root', name: 'rich', label: '富文本' },
      {
        locale: 'en-US',
        translate: (key) => (key === 'InputRichText.runtime.hint' ? 'HOST_ROOT_RICH_HINT' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-rich-text__hint')?.textContent?.trim()).toBe('HOST_ROOT_RICH_HINT')
  })

  it('leaves diff-editor free of invented runtime copy', async () => {
    const { host } = mount(
      {
        type: 'diff-editor',
        id: 'diff-i18n-empty',
        name: 'diff',
        label: '业务对比标签',
        diffValue: 'original',
        value: 'modified',
      },
      { locale: 'en-US' },
    )
    await flush()
    expect(host.textContent).toContain('业务对比标签')
    expect(host.querySelector('.vamis-monaco')).toBeTruthy()
    expect(host.textContent).not.toContain('Editor.runtime.')
    expect(host.textContent).not.toContain('DiffEditor.runtime.')
    await waitFor(() => Boolean(bEditorFakeSessions.diff.length))
  })
})
