import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Sortable from 'sortablejs'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  const form = scoped.getComponentByName(name) as {
    getData?: () => Record<string, unknown>
  }
  return form?.getData?.() || {}
}

function click(element: Element | null) {
  if (!(element instanceof HTMLElement)) throw new Error('element not found')
  element.click()
}

function forceOverflow(element: Element | null) {
  if (!(element instanceof HTMLElement)) throw new Error('scroll host not found')
  Object.defineProperties(element, {
    clientHeight: { configurable: true, value: 120 },
    scrollHeight: { configurable: true, value: 480 },
    scrollTop: { configurable: true, writable: true, value: 0 },
  })
  element.dispatchEvent(new Event('scroll'))
  return element
}

describe('Transfer list UI', () => {
  it('renders Amis-style available and selected headers with option checkboxes', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferListUi',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
        ],
      },
    })

    await nextTick()
    const titles = [...host.querySelectorAll('.vamis-transfer__title-main')].map(
      (item) => (item.textContent || '').replace(/\s+/g, ''),
    )
    expect(titles).toContain('可选项（2/2）')
    expect(titles).toContain('已选项（0）')
    expect(
      host.querySelector('.vamis-transfer__title [data-slot="checkbox"]'),
    ).toBeTruthy()
    expect(
      host.querySelectorAll('.vamis-transfer__item [data-slot="checkbox"]'),
    ).toHaveLength(2)
    expect(
      [...host.querySelectorAll('button')].some(
        (button) => (button.textContent || '').trim() === '全部 >',
      ),
    ).toBe(false)
  })

  it('keeps group labels and moves a leaf into the removable result list', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'transferGroupedUiForm',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferGroupedUi',
        options: [
          {
            label: '前端',
            children: [
              { label: 'Vue', value: 'vue' },
              { label: 'React', value: 'react' },
            ],
          },
          {
            label: '后端',
            children: [{ label: 'Node', value: 'node' }],
          },
        ],
      },
    })

    await nextTick()
    expect(
      [...host.querySelectorAll('.vamis-transfer__group')].map((item) =>
        (item.textContent || '').trim(),
      ),
    ).toEqual(['前端', '后端'])

    click(
      [...host.querySelectorAll('.vamis-transfer__item')].find(
        (item) => (item.textContent || '').trim() === 'Vue',
      ) || null,
    )
    await vi.waitFor(() =>
      expect(host.querySelectorAll('.vamis-transfer__result-item')).toHaveLength(1),
    )
    expect(formData(scoped, 'transferGroupedUiForm').transferGroupedUi).toBe('vue')
    expect(host.querySelector('.vamis-transfer__result-item')?.textContent).toContain('Vue')

    click(host.querySelector('[aria-label="移除 Vue"]'))
    await vi.waitFor(() =>
      expect(formData(scoped, 'transferGroupedUiForm').transferGroupedUi).toBe(''),
    )
  })

  it('keeps selected leaves in the left list with a checked state', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'transferCheckedListForm',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferCheckedList',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
        ],
      },
    })

    await nextTick()
    const leftItem = () =>
      [...host.querySelectorAll('.vamis-transfer__item')].find(
        (item) => (item.textContent || '').trim() === 'A',
      ) || null

    click(leftItem())
    await vi.waitFor(() =>
      expect(leftItem()?.querySelector('[data-state="checked"]')).toBeTruthy(),
    )
    expect(formData(scoped, 'transferCheckedListForm').transferCheckedList).toBe('a')

    click(leftItem())
    await vi.waitFor(() =>
      expect(formData(scoped, 'transferCheckedListForm').transferCheckedList).toBe(''),
    )
  })

  it('renders table mode columns and keeps selected rows checked', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'transferTableUiForm',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferTableUi',
        selectMode: 'table',
        columns: [
          { name: 'label', label: '英雄' },
          { name: 'position', label: '位置' },
        ],
        options: [
          { label: '诸葛亮', value: 'zhugeliang', position: '中单' },
          { label: '曹操', value: 'caocao', position: '上单' },
        ],
      },
    })

    await nextTick()
    const headerText = host.querySelector('.vamis-select__table thead')?.textContent || ''
    expect(headerText).toContain('英雄')
    expect(headerText).toContain('位置')
    expect(headerText).not.toContain('值')
    expect(host.querySelector('.vamis-transfer__result thead')).toBeNull()

    const firstRow = host.querySelector(
      '.vamis-select__table tbody tr',
    ) as HTMLElement | null
    expect(firstRow?.textContent).toContain('中单')
    click(firstRow)
    await vi.waitFor(() =>
      expect(formData(scoped, 'transferTableUiForm').transferTableUi).toBe('zhugeliang'),
    )
    expect(firstRow?.querySelector('[data-state="checked"]')).toBeTruthy()
  })

  it('renders tree mode with node checkboxes and keeps the selected leaf visible', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'transferTreeUiForm',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferTreeUi',
        selectMode: 'tree',
        searchable: true,
        initiallyOpen: true,
        options: [
          {
            label: '前端',
            children: [
              { label: 'Vue', value: 'vue' },
              { label: 'React', value: 'react' },
            ],
          },
        ],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-select__tree-pane')).toBeTruthy()
    expect(
      host.querySelector('.vamis-transfer__search')?.getAttribute('placeholder'),
    ).toBe('请输入关键字')
    expect(host.querySelectorAll('.vamis-transfer__search')).toHaveLength(1)
    expect(host.querySelectorAll('.vamis-transfer__search-icon')).toHaveLength(1)
    expect(host.querySelectorAll('.vamis-tree__check').length).toBeGreaterThanOrEqual(3)
    const vue = [...host.querySelectorAll('.vamis-tree__item')].find(
      (item) => (item.querySelector('.vamis-tree__text')?.textContent || '').trim() === 'Vue',
    ) as HTMLElement | undefined
    expect(vue).toBeTruthy()

    click(vue?.querySelector('.vamis-tree__content') || null)
    await vi.waitFor(() =>
      expect(formData(scoped, 'transferTreeUiForm').transferTreeUi).toBe('vue'),
    )
    expect(
      vue?.querySelector('.vamis-tree__check')?.classList.contains('is-checked'),
    ).toBe(true)
    expect(host.querySelector('.vamis-transfer__result-item')?.textContent).toContain('Vue')

    const parent = [...host.querySelectorAll('.vamis-tree__item')].find(
      (item) => (item.querySelector('.vamis-tree__text')?.textContent || '').trim() === '前端',
    ) as HTMLElement | undefined
    expect(
      parent?.querySelector('.vamis-tree__check')?.classList.contains('is-partial'),
    ).toBe(true)

    const react = [...host.querySelectorAll('.vamis-tree__item')].find(
      (item) => (item.querySelector('.vamis-tree__text')?.textContent || '').trim() === 'React',
    ) as HTMLElement | undefined
    click(react?.querySelector('.vamis-tree__content') || null)
    await vi.waitFor(() =>
      expect(formData(scoped, 'transferTreeUiForm').transferTreeUi).toBe('vue,react'),
    )
    expect(
      parent?.querySelector('.vamis-tree__check')?.classList.contains('is-checked'),
    ).toBe(true)
    expect(
      parent?.querySelector('.vamis-tree__check')?.classList.contains('is-partial'),
    ).toBe(false)
  })

  it('renders an explicit scrollbar for overflowing list, table and tree hosts', async () => {
    const options = Array.from({ length: 30 }, (_, index) => ({
      label: `选项 ${index + 1}`,
      value: `value-${index + 1}`,
    }))

    const list = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferListScrollbar',
        options,
      },
    })
    await nextTick()
    const listHost = forceOverflow(list.host.querySelector('.vamis-transfer__list'))
    await nextTick()
    expect(
      listHost
        .closest('.vamis-transfer__scroll-shell')
        ?.querySelector('[data-vamis-scrollbar].is-visible'),
    ).toBeTruthy()
    list.scoped.unmount()
    mounts.splice(mounts.indexOf(list.scoped), 1)

    const table = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferTableScrollbar',
        selectMode: 'table',
        options,
      },
    })
    await nextTick()
    const tableHost = forceOverflow(table.host.querySelector('.vamis-select__table-pane'))
    await nextTick()
    expect(
      tableHost
        .closest('.vamis-transfer__table-selection')
        ?.querySelector('[data-vamis-scrollbar].is-visible'),
    ).toBeTruthy()
    table.scoped.unmount()
    mounts.splice(mounts.indexOf(table.scoped), 1)

    const tree = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferTreeScrollbar',
        selectMode: 'tree',
        initiallyOpen: true,
        options: [{ label: '分组', children: options }],
      },
    })
    await nextTick()
    const treeHost = forceOverflow(tree.host.querySelector('.vamis-select__tree-pane'))
    await nextTick()
    expect(
      treeHost
        .closest('.vamis-transfer__tree-selection')
        ?.querySelector('[data-vamis-scrollbar].is-visible'),
    ).toBeTruthy()
  })

  it('renders showArrow and custom menu/value templates', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferTemplates',
        showArrow: true,
        menuTpl: {
          type: 'tpl',
          tpl: '${label} · ${tag}',
        },
        valueTpl: {
          type: 'tpl',
          tpl: '${label} (${value})',
        },
        options: [
          {
            label: '选项 A',
            value: 'a',
            tag: '热门',
          },
        ],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-transfer__arrow')).toBeTruthy()
    expect(host.querySelector('.vamis-transfer__item')?.textContent).toContain(
      '选项 A · 热门',
    )

    click(host.querySelector('.vamis-transfer__item'))
    await vi.waitFor(() =>
      expect(host.querySelector('.vamis-transfer__result-item')?.textContent).toContain(
        '选项 A (a)',
      ),
    )
  })

  it('keeps unmatched values and only marks them invalid when showInvalidMatch is enabled', async () => {
    const marked = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferInvalidMarked',
        showInvalidMatch: true,
        value: 'missing,a',
        options: [{ label: '选项 A', value: 'a' }],
      },
    })

    await nextTick()
    const markedItems = [...marked.host.querySelectorAll('.vamis-transfer__result-item')]
    expect(markedItems.map((item) => (item.textContent || '').trim())).toContain('missing')
    expect(
      markedItems.find((item) => (item.textContent || '').trim() === 'missing')
        ?.classList.contains('is-invalid'),
    ).toBe(true)

    const plain = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferInvalidPlain',
        value: 'missing,a',
        options: [{ label: '选项 A', value: 'a' }],
      },
    })

    await nextTick()
    const plainItems = [...plain.host.querySelectorAll('.vamis-transfer__result-item')]
    expect(plainItems.map((item) => (item.textContent || '').trim())).toContain('missing')
    expect(
      plainItems.find((item) => (item.textContent || '').trim() === 'missing')
        ?.classList.contains('is-invalid'),
    ).toBe(false)
  })

  it('uses the Amis Sortable ghost and handle contract for result reordering', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'transferSortableForm',
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferSortable',
        sortable: true,
        value: 'a,b,c',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
          { label: 'C', value: 'c' },
        ],
      },
    })

    await nextTick()
    const list = host.querySelector('.vamis-transfer__result .vamis-transfer__list')
    expect(list).toBeTruthy()
    await vi.waitFor(() =>
      expect(Sortable.get(list as HTMLElement)).toBeTruthy(),
    )
    const sortable = Sortable.get(list as HTMLElement)
    expect(sortable?.options.animation).toBe(150)
    expect(sortable?.options.handle).toBe('.vamis-transfer__dragbar')
    expect(sortable?.options.ghostClass).toBe(
      'vamis-transfer__result-row--dragging',
    )

    const rows = [...host.querySelectorAll('.vamis-transfer__result-row')]
    const moved = rows[2] as HTMLElement
    list?.insertBefore(moved, rows[0])
    sortable?.options.onEnd?.({
      item: moved,
      from: list,
      to: list,
      oldIndex: 2,
      newIndex: 0,
    } as never)

    await vi.waitFor(() =>
      expect(formData(scoped, 'transferSortableForm').transferSortable).toBe(
        'c,a,b',
      ),
    )
    expect(
      [...host.querySelectorAll('.vamis-transfer__result-item')].map((item) =>
        (item.textContent || '').trim(),
      ),
    ).toEqual(['C', 'A', 'B'])
  })

  it('renders source pagination and preserves selected option objects across pages', async () => {
    const options = Array.from({ length: 23 }, (_, index) => ({
      label: `选项 ${index + 1}`,
      value: String(index + 1),
    }))
    const { host } = mount({
      type: 'form',
      name: 'transferPaginationForm',
      data: { paginatedOptions: options },
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferPagination',
        joinValues: false,
        extractValue: false,
        source: '${paginatedOptions}',
        value: [options[20]],
        pagination: {
          enable: true,
          layout: ['pager', 'perpage', 'total'],
          perPageAvailable: [10, 20],
        },
        options: [],
      },
    })

    await vi.waitFor(() => {
      expect(host.querySelector('[data-vamis-pagination]')).toBeTruthy()
      expect(host.querySelector('[data-pagination="total"]')?.textContent).toContain(
        '23',
      )
      expect(host.querySelector('[data-pagination="perpage"]')?.textContent).toContain(
        '10条/页',
      )
      expect(host.querySelector('.vamis-transfer__result-item')?.textContent).toContain(
        '选项 21',
      )
    })

    expect(
      [...host.querySelectorAll('.vamis-transfer__result-item')].map((item) =>
        (item.textContent || '').trim(),
      ),
    ).not.toContain('[object Object]')

    click(host.querySelector('[data-pager="next"]'))
    await vi.waitFor(() =>
      expect(
        [...host.querySelectorAll('.vamis-transfer__item')].map((item) =>
          (item.textContent || '').trim(),
        ),
      ).toContain('选项 11'),
    )
  })

  it('keeps a selection made on one page after changing the page', async () => {
    const options = Array.from({ length: 23 }, (_, index) => ({
      label: `选项 ${index + 1}`,
      value: String(index + 1),
    }))
    const { host } = mount({
      type: 'form',
      name: 'transferPaginationSelectionForm',
      data: { paginatedOptions: options },
      actions: [],
      body: {
        type: 'transfer',
        name: 'transferPaginationSelection',
        source: '${paginatedOptions}',
        pagination: {
          enable: true,
          layout: ['pager', 'perpage', 'total'],
          perPageAvailable: [10, 20],
        },
        options: [],
      },
    })

    await vi.waitFor(() =>
      expect(host.querySelectorAll('.vamis-transfer__item')).toHaveLength(10),
    )
    click(
      [...host.querySelectorAll('.vamis-transfer__item')].find(
        (item) => item.textContent?.includes('选项 1'),
      ) || null,
    )
    await vi.waitFor(() =>
      expect(
        host.querySelector('.vamis-transfer__result-item')?.textContent,
      ).toContain('选项 1'),
    )

    click(host.querySelector('[data-pager="next"]'))
    await vi.waitFor(() =>
      expect(
        [...host.querySelectorAll('.vamis-transfer__item')].map((item) =>
          item.textContent?.trim(),
        ),
      ).toContain('选项 11'),
    )
    expect(
      host.querySelector('.vamis-transfer__result-item')?.textContent,
    ).toContain('选项 1')
  })

  it('keeps API pagination selections as option objects after a page request', async () => {
    const options = Array.from({ length: 23 }, (_, index) => ({
      label: `选项 ${index + 1}`,
      value: String(index + 1),
    }))
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = new URL(String(api.url || ''), 'http://vamis.local')
      const page = Number(url.searchParams.get('page') || 1)
      const perPage = Number(url.searchParams.get('perPage') || 10)
      return {
        status: 0,
        data: {
          options: options.slice((page - 1) * perPage, page * perPage),
          page,
          perPage,
          total: options.length,
        },
      }
    })
    const { host } = mount(
      {
        type: 'form',
        name: 'transferApiPaginationForm',
        actions: [],
        body: {
          type: 'transfer',
          name: 'transferApiPagination',
          joinValues: false,
          extractValue: false,
          source: '/api/mock2/options/transfer?page=${page}&perPage=${perPage}',
          pagination: {
            enable: true,
            layout: ['pager', 'perpage', 'total'],
            perPageAvailable: [10, 20],
          },
          options: [],
        },
      },
      { fetcher },
    )

    await vi.waitFor(() =>
      expect(host.querySelectorAll('.vamis-transfer__item')).toHaveLength(10),
    )
    click(
      [...host.querySelectorAll('.vamis-transfer__item')].find(
        (item) => item.textContent?.includes('选项 1'),
      ) || null,
    )
    await vi.waitFor(() =>
      expect(
        host.querySelector('.vamis-transfer__result-item')?.textContent,
      ).toContain('选项 1'),
    )

    click(host.querySelector('[data-pager="next"]'))
    await vi.waitFor(() => {
      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('page=2'),
        }),
        expect.anything(),
      )
      expect(
        [...host.querySelectorAll('.vamis-transfer__item')].map((item) =>
          item.textContent?.trim(),
        ),
      ).toContain('选项 11')
    })
    expect(
      host.querySelector('.vamis-transfer__result-item')?.textContent,
    ).toContain('选项 1')
  })
})
