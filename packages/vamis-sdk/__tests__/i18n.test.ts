import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import { registerLocale } from '../src/index'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, props?: Parameters<typeof embed>[2], env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, env)
  mounts.push(scoped)
  return { host, scoped }
}

describe('SDK i18n', () => {
  it('translates built-in form, select and date copy and updates locale without remounting', async () => {
    const { host, scoped } = mount({
      type: 'form',
      reset: true,
      body: [
        { type: 'input-date', name: 'date', label: 'Date' },
        { type: 'select', name: 'choice', label: 'Choice', options: [] },
      ],
    }, { locale: 'en-US' })
    await nextTick()
    expect(host.textContent).toContain('Form')
    expect(host.textContent).toContain('Submit')
    expect(host.textContent).toContain('Reset')
    expect(host.querySelector('input[placeholder="Select Date"]')).toBeTruthy()
    expect(host.textContent).toContain('Select')

    scoped.updateProps({ locale: 'zh-CN' })
    await nextTick()
    expect(host.textContent).toContain('表单')
    expect(host.textContent).toContain('提交')
    expect(host.textContent).toContain('重置')
    expect(host.querySelector('input[placeholder="请选择日期"]')).toBeTruthy()
  })

  it('applies locale schema overrides before replaceText', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: [
        {
          type: 'input-text',
          name: 'name',
          label: '姓名：',
          'en-US': { label: 'username: ' },
        },
        { type: 'tpl', tpl: 'VAMIS_HOST', 'en-US': { tpl: 'Docs: VAMIS_HOST' } },
      ],
    }, { locale: 'en' }, {
      replaceText: { VAMIS_HOST: 'https://maxid.github.io/vamis/' },
    })
    await nextTick()
    expect(host.textContent).toContain('username:')
    expect(host.textContent).toContain('Docs: https://maxid.github.io/vamis/')
    expect(host.textContent).not.toContain('VAMIS_HOST')

    scoped.updateProps({ locale: 'zh-CN' })
    await nextTick()
    expect(host.textContent).toContain('姓名：')
    expect(host.textContent).not.toContain('username:')
  })

  it('localizes schemaApi responses with the same replaceText pipeline', async () => {
    const { host } = mount({
      type: 'service',
      schemaApi: '/api/schema',
    }, { locale: 'en-US' }, {
      fetcher: async () => ({
        status: 0,
        data: {
          type: 'tpl',
          tpl: 'VAMIS_HOST',
          'en-US': { tpl: 'Remote VAMIS_HOST' },
        },
      }),
      replaceText: { VAMIS_HOST: 'https://maxid.github.io/vamis/' },
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(host.textContent).toContain('Remote https://maxid.github.io/vamis/')
  })

  it('exposes registerLocale and falls back untranslated built-in copy to Chinese', async () => {
    registerLocale('ja-JP', { 'Form.submit': '送信' })
    const { host } = mount({ type: 'form', body: [] }, { locale: 'ja-JP' })
    await nextTick()
    expect(host.textContent).toContain('送信')
    expect(host.textContent).toContain('表单')
  })

  it('switches dayjs display formats, relative time and date shortcuts with locale without remounting', async () => {
    const { host, scoped } = mount({
      type: 'page',
      data: { created: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
      body: [
        {
          type: 'input-date',
          name: 'date',
          label: 'Date',
          value: '2026-06-11',
          format: 'YYYY-MM-DD',
          displayFormat: 'MMMM D, YYYY',
        },
        {
          type: 'input-date',
          name: 'embedded',
          label: 'Embedded',
          embed: true,
          shortcuts: ['yesterday', 'today', 'tomorrow'],
        },
        {
          type: 'input-date',
          name: 'withShortcuts',
          label: 'With shortcuts',
          value: '2026-06-11',
          shortcuts: ['yesterday', 'today', 'tomorrow'],
        },
        { type: 'tpl', tpl: '${created|fromNow}' },
      ],
    }, { locale: 'en-US', data: { date: '2026-06-11' } })
    await nextTick()
    const input = host.querySelector('input[name="date"]') as HTMLInputElement
    expect(input.value).toBe('June 11, 2026')
    const embedRoot = host.querySelector('.vamis-date-picker.is-embed[data-slot="input-date"]')
    expect(embedRoot).toBeTruthy()
    expect(embedRoot!.querySelector('.vamis-date-picker__popover.is-embed .vamis-cal')).toBeTruthy()
    expect(embedRoot!.querySelector('.vamis-date-picker__shortcuts')).toBeNull()
    expect(embedRoot!.querySelectorAll('.vamis-date-picker__shortcut')).toHaveLength(0)
    expect(document.querySelectorAll('.vamis-date-picker__shortcut')).toHaveLength(0)
    const shortcutInput = host.querySelector('input[name="withShortcuts"]') as HTMLInputElement
    shortcutInput.click()
    await nextTick()
    await nextTick()
    const shortcutLabels = () =>
      [...document.querySelectorAll('.vamis-date-picker__shortcut')].map((el) => el.textContent?.trim())
    expect(shortcutLabels()).toEqual(['Yesterday', 'Today', 'Tomorrow'])
    expect(embedRoot!.querySelectorAll('.vamis-date-picker__shortcut')).toHaveLength(0)
    expect(host.textContent).toContain('3 days ago')

    scoped.updateProps({ locale: 'zh-CN' })
    await nextTick()
    expect(input.value).toBe('六月 11, 2026')
    expect(shortcutLabels()).toEqual(['昨天', '今天', '明天'])
    expect(host.textContent).toMatch(/3\s*天前/)
  })
})
