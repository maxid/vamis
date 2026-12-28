// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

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
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 6000) {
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
  options: { locale?: string; data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string, data?: Record<string, unknown>) => string } = {},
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

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string) {
  const original = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: original === key ? '' : String(original) })
  extendLocale(locale, { [key]: value })
}

describe('B-Combo runtime i18n, host overrides and style boundaries', () => {
  it('combo switches built-in copy live, keeps business text and honors host overrides/translate', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'combo-i18n-form',
        actions: [],
        body: [
          {
            type: 'combo',
            id: 'combo-i18n',
            name: 'rows',
            label: '业务标签不翻译',
            multiple: true,
            addable: true,
            removable: true,
            items: [{ type: 'input-text', name: 'label', label: '名称' }],
            themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
            wrapperCustomStyle: { root: { 'letter-spacing': '9px' } },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<空>')
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('新增')
    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<Empty>')
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('Add')
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((node) =>
        (node.textContent || '').includes('.keep-combo'),
      ),
    ).toBe(false)
    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await flush(8)
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('删除')
    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('Delete')

    overrideLocale('zh-CN', 'Combo.add', 'HOST_COMBO_ADD')
    const preset = mount(
      {
        type: 'form',
        id: 'combo-host-form',
        actions: [],
        body: [
          {
            type: 'combo',
            id: 'combo-host',
            name: 'rows',
            multiple: true,
            items: [{ type: 'input-text', name: 'label', label: '名称' }],
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_COMBO_ADD')

    const root = mountRoot(
      {
        type: 'form',
        id: 'combo-root-form',
        actions: [],
        body: [
          {
            type: 'combo',
            id: 'combo-root',
            name: 'rows',
            multiple: true,
            items: [{ type: 'input-text', name: 'label', label: '名称' }],
          },
        ],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'Combo.add' ? 'HOST_ROOT_COMBO_ADD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_ROOT_COMBO_ADD')
  }, 60000)

  it('input-table switches built-in copy live, shows retry/loadFailed in both languages and honors host overrides', async () => {
    const fetcher = vi.fn(async () => ({ status: 1, msg: '', data: {} }))
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'table-i18n-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-i18n',
            name: 'list',
            label: '业务表格标签',
            showIndex: true,
            addable: true,
            deferApi: '/api/table/defer-fail',
            columns: [
              { name: 'name', label: '名称', sortable: true, quickEdit: false },
            ],
            themeCss: { toolbarClassName: { background: 'rgb(1, 2, 3)' } },
          },
        ],
      },
      { locale: 'zh-CN', data: { list: [{ name: 'a', defer: true }] }, env: { fetcher, notify } },
    )
    await flush()
    expect(host.textContent).toContain('业务表格标签')
    expect(host.querySelector('.vamis-table__index-cell')?.textContent?.trim()).toContain('序号')
    expect(host.querySelector('.vamis-table__sort-btn')?.getAttribute('aria-label')).toBe('排序名称')
    expect(host.querySelector('.vamis-input-table-add')?.textContent?.trim()).toContain('新增')

    const expand = host.querySelector<HTMLElement>('.vamis-input-table-expand')
    expect(expand).toBeTruthy()
    expand!.click()
    await waitFor(() => host.querySelector('.vamis-table__retry-btn') !== null)
    await flush(6)
    expect(notify.mock.calls.some((call) => call[1] === '加载失败')).toBe(true)
    expect(host.querySelector('.vamis-table__retry-btn')?.getAttribute('aria-label')).toBe('重试')
    expect(host.querySelector('.vamis-table__retry-btn')?.getAttribute('data-tooltip')).toBe(
      '加载失败，点击重试（加载失败）',
    )

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-table__index-cell')?.textContent?.trim()).toContain('Index')
    expect(host.querySelector('.vamis-table__sort-btn')?.getAttribute('aria-label')).toBe('Sort 名称')
    expect(host.querySelector('.vamis-table__retry-btn')?.getAttribute('aria-label')).toBe('Retry')
    expect(host.querySelector('.vamis-table__retry-btn')?.getAttribute('data-tooltip')).toContain(
      'Failed to load, click to retry',
    )
    expect(host.textContent).toContain('业务表格标签')
    expect(host.innerHTML).not.toContain('toolbarClassName')

    overrideLocale('zh-CN', 'InputTable.runtime.index', 'HOST_TABLE_INDEX')
    const preset = mount(
      {
        type: 'form',
        id: 'table-host-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-host',
            name: 'list',
            showIndex: true,
            columns: [{ name: 'name', label: '名称', quickEdit: false }],
          },
        ],
      },
      { locale: 'zh-CN', data: { list: [{ name: 'a' }] } },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-table__index-cell')?.textContent?.trim()).toContain('HOST_TABLE_INDEX')

    const root = mountRoot(
      {
        type: 'form',
        id: 'table-root-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-root',
            name: 'list',
            showIndex: true,
            columns: [{ name: 'name', label: '名称', quickEdit: false }],
          },
        ],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'InputTable.runtime.index' ? 'HOST_ROOT_TABLE_INDEX' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-table__index-cell')?.textContent?.trim()).toContain('HOST_ROOT_TABLE_INDEX')
  }, 60000)

  it('wizard switches default labels and step titles live, honors host overrides/translate and fo-FR fallback', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'wizard-i18n-host',
        actions: [],
        body: [
          {
            type: 'wizard',
            id: 'wizard-i18n',
            name: 'flow',
            steps: [
              { body: [{ type: 'input-text', name: 'a', label: '业务字段' }] },
              { title: '业务步骤', body: [{ type: 'input-text', name: 'b', label: '业务字段2' }] },
            ],
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(host.textContent).toContain('业务字段')
    expect(host.querySelector('.vamis-steps__ell')?.textContent?.trim()).toBe('步骤 1')
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('下一步')
    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-steps__ell')?.textContent?.trim()).toBe('Step 1')
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('Next')
    ;(host.querySelector('.vamis-wizard__footer button') as HTMLElement).click()
    await flush(14)
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('Previous')
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('Finish')
    scoped.updateProps({ locale: 'fr-FR' })
    await flush(14)
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('上一步')
    expect(host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('完成')
    expect(host.textContent).toContain('业务步骤')

    overrideLocale('zh-CN', 'Wizard.runtime.finish', 'HOST_WIZARD_FINISH')
    const preset = mount(
      {
        type: 'form',
        id: 'wizard-host-form',
        actions: [],
        body: [
          {
            type: 'wizard',
            id: 'wizard-host',
            steps: [{ title: '步骤', body: [] }],
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('HOST_WIZARD_FINISH')

    const root = mountRoot(
      {
        type: 'form',
        id: 'wizard-root-form',
        actions: [],
        body: [
          {
            type: 'wizard',
            id: 'wizard-root',
            steps: [{ title: '步骤', body: [] }],
          },
        ],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'Wizard.runtime.finish' ? 'HOST_ROOT_WIZARD_FINISH' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-wizard__footer')?.textContent?.trim()).toContain('HOST_ROOT_WIZARD_FINISH')
  }, 60000)
})
