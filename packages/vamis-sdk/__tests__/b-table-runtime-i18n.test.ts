// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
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

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown>; locale?: string } = {},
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
  const current = makeValue(locale, key)
  restorePairs.push({ locale, key, value: current })
  extendLocale(locale, { [key]: `HOST_OVERRIDE_${key}` })
}

function makeValue(locale: 'zh-CN' | 'en-US', key: string) {
  const value = makeTranslator(locale)(key)
  return value === key ? '' : String(value)
}

describe('B-TABLE runtime i18n and host overrides', () => {
  it('table switches placeholder, index header and column toggler aria live on one SDK instance', async () => {
    const { host, scoped } = mount(
      {
        type: 'table',
        id: 'btable-i18n',
        source: '${items}',
        title: '业务标题保持',
        showIndex: true,
        columnsTogglable: true,
        columns: [{ name: 'id', label: 'ID' }, { name: 'name', label: 'Name' }],
      },
      { locale: 'zh-CN', data: { items: [] } },
    )
    await flush()
    expect(host.textContent).toContain('业务标题保持')
    expect(host.textContent).toContain('暂无数据')
    expect(host.textContent).toContain('序号')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('列显示')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('No data')
    expect(host.textContent).not.toContain('暂无数据')
    expect(host.textContent).toContain('Index')
    expect(host.textContent).toContain('业务标题保持')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('Columns')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.textContent).toContain('暂无数据')
    expect(host.textContent).toContain('序号')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('列显示')
  })

  it('table2 switches pagination, placeholder and column toggler aria live on one SDK instance', async () => {
    const { host, scoped } = mount(
      {
        type: 'table2',
        id: 'btable2-i18n',
        source: '${items}',
        columnsTogglable: true,
        columns: [{ name: 'id', label: 'ID' }, { name: 'name', label: 'Name' }],
        perPage: 1,
        title: '业务标题2保持',
      },
      { locale: 'zh-CN', data: { items: [{ id: 1, name: 'Alpha' }, { id: 2, name: 'Beta' }] } },
    )
    await flush()
    expect(host.textContent).toContain('业务标题2保持')
    expect(host.querySelector('.vamis-table2-pager')?.textContent).toContain('上一页')
    expect(host.querySelector('.vamis-table2-pager')?.textContent).toContain('下一页')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('列显示')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.querySelector('.vamis-table2-pager')?.textContent).toContain('Previous page')
    expect(host.querySelector('.vamis-table2-pager')?.textContent).toContain('Next page')
    expect(host.textContent).toContain('业务标题2保持')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('Columns')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.querySelector('.vamis-table2-pager')?.textContent).toContain('上一页')
    expect(host.querySelector('.vamis-column-toggler__btn')?.getAttribute('aria-label')).toBe('列显示')
  })

  it('table and table2 empty placeholder switch languages and honor VamisRoot translate overrides', async () => {
    const root = mountRoot(
      {
        type: 'table',
        id: 'btable-root-i18n',
        source: '${items}',
        columns: [{ name: 'id', label: 'ID' }],
      },
      {
        locale: 'zh-CN',
        translate: (key) => (key === 'placeholder.noData' ? 'HOST_NO_DATA' : key),
      },
    )
    await flush()
    expect(root.textContent).toContain('HOST_NO_DATA')
    expect(root.textContent).not.toContain('暂无数据')

    const root2 = mountRoot(
      {
        type: 'table2',
        id: 'btable2-root-i18n',
        source: '${items}',
        perPage: 1,
        data: [{ id: 1 }, { id: 2 }],
        columns: [{ name: 'id', label: 'ID' }],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'Pagination.next' ? 'HOST_NEXT' : key),
      },
    )
    await flush()
    expect(root2.textContent).toContain('HOST_NEXT')
  })

  it('late extendLocale overrides win on the next locale switch for runtime copy', async () => {
    overrideLocale('en-US', 'Pagination.next')
    overrideLocale('en-US', 'placeholder.noData')
    overrideLocale('en-US', 'Table.runtime.indexColumn')
    const { host, scoped } = mount(
      {
        type: 'table',
        id: 'btable-host-i18n',
        source: '${items}',
        showIndex: true,
        columns: [{ name: 'id', label: 'ID' }],
        perPage: 1,
      },
      { locale: 'zh-CN', data: { items: [] } },
    )
    await flush()
    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('HOST_OVERRIDE_Table.runtime.indexColumn')
    expect(host.textContent).toContain('HOST_OVERRIDE_placeholder.noData')

    const table2 = mount(
      {
        type: 'table2',
        id: 'btable2-host-i18n',
        source: '${items}',
        perPage: 1,
        columns: [{ name: 'id', label: 'ID' }],
      },
      { locale: 'en-US', data: { items: [{ id: 1 }, { id: 2 }] } },
    )
    await flush()
    expect(table2.host.textContent).toContain('HOST_OVERRIDE_Pagination.next')
  })

  it('table, table2 and table-view do not mount themeCss/wrapperCustomStyle and leave business strings untouched', async () => {
    const styleSchema = (type: string, extra: Record<string, unknown> = {}) => ({
      type,
      id: `btable-style-${type}`,
      source: '${items}',
      columns: [{ name: 'id', label: 'ID' }],
      caption: '业务标题不翻译',
      title: '业务标题不翻译',
      themeCss: {
        baseControlClassName: { background: 'rgb(1, 2, 3)' },
        tableHeadClassname: { background: 'rgb(4, 5, 6)' },
        tableBodyClassname: { color: 'rgb(7, 8, 9)' },
      },
      wrapperCustomStyle: { root: { 'letter-spacing': '9px' } },
      ...extra,
    })
    for (const type of ['table', 'table2', 'table-view']) {
      const { host, scoped } = mount(styleSchema(type), {
        locale: 'zh-CN',
        data: { items: [{ id: 1 }] },
      })
      await flush()
      expect(document.getElementById(`amis-btable-style-${type}`), type).toBeNull()
      expect(document.getElementById(`amis-wrapperCustomStyle-btable-style-${type}`), type).toBeNull()
      expect(host.innerHTML).not.toContain('baseControlClassName-btable-style')
      expect(host.innerHTML).not.toContain('wrapperCustomStyle-btable-style')
      expect(host.innerHTML).not.toContain('tableHeadClassname-btable-style')
      expect(host.textContent).toContain('业务标题不翻译')
      scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(host.textContent).toContain('业务标题不翻译')
    }
  })
})
