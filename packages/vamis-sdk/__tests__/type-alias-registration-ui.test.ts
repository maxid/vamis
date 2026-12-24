import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveRenderer } from '@maxid-open/vamis'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(env || {}),
  } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

const regionOptions = [
  {
    label: '华北',
    value: 'north',
    children: [
      { label: '北京', value: 'bj' },
      { label: '天津', value: 'tj' },
    ],
  },
  {
    label: '华东',
    value: 'east',
    children: [{ label: '上海', value: 'sh' }],
  },
]

describe('遗漏的 Amis type / alias 注册', () => {
  it('cascader-select 按 type 解析且复用 NestedSelect 渲染器', () => {
    const nested = resolveRenderer('nested-select')
    const cascader = resolveRenderer('cascader-select')
    expect(nested).toBeTruthy()
    expect(cascader?.type).toBe('cascader-select')
    expect(cascader?.component).toBe(nested?.component)
    expect(cascader?.isFormItem).toBe(true)
    expect(resolveRenderer('cascader-select')?.type).not.toBe('nested-select')
  })

  it('cascader-select 支持多列级联选择并回写表单值', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'cascader-select',
          name: 'region',
          label: '地区',
          placeholder: '请选择',
          onlyLeaf: true,
          options: regionOptions,
        },
        { type: 'tpl', tpl: '值:${region}' },
      ],
    })

    await flush()
    const trigger = host.querySelector<HTMLButtonElement>('.vamis-nested-select__hint')?.closest('button')
    expect(trigger).toBeTruthy()
    expect(trigger?.textContent).toContain('请选择')
    trigger?.click()

    const columns = await vi.waitFor(() => {
      const cols = [...document.querySelectorAll<HTMLElement>('.vamis-nested-select__col')]
      expect(cols.length).toBeGreaterThan(0)
      return cols
    })
    expect(columns[0].textContent).toContain('华北')

    const north = [...document.querySelectorAll<HTMLButtonElement>('.vamis-nested-select__option')].find((item) =>
      item.textContent?.includes('华北'),
    )
    north?.click()
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.vamis-nested-select__col')).toHaveLength(2)
    })

    const beijing = [...document.querySelectorAll<HTMLButtonElement>('.vamis-nested-select__option')].find((item) =>
      item.textContent?.includes('北京'),
    )
    beijing?.click()

    await vi.waitFor(() => {
      expect(host.textContent).toContain('值:bj')
      expect(trigger?.textContent).toContain('华北 / 北京')
      expect(document.querySelector('.vamis-overlay .vamis-nested-select__menu')).toBeNull()
    })
  })

  it('card-item-field / cell-field 作为 cell 别名渲染同样的单元格内容', async () => {
    const cell = resolveRenderer('cell')
    for (const alias of ['card-item-field', 'cell-field']) {
      const resolved = resolveRenderer(alias)
      expect(resolved?.type).toBe(alias)
      expect(resolved?.component).toBe(cell?.component)
    }
    expect(resolveRenderer('cell')?.component).toBe(cell?.component)

    const { host } = mount(
      {
        type: 'table2',
        columns: [
          { name: 'id', label: 'ID' },
          { type: 'cell', tpl: 'cell:${name}', label: 'cell' },
          { type: 'cell-field', tpl: 'cell-field:${name}', label: 'cell-field' },
          { type: 'card-item-field', tpl: 'card-item-field:${name}', label: 'card-item-field' },
          { type: 'cell-field', name: 'name', label: 'name' },
        ],
      },
      { items: [{ id: 1, name: 'Ada' }] },
    )

    await flush()
    const values = [...host.querySelectorAll('tbody tr td')].map((td) => td.textContent?.trim())
    expect(values).toEqual([
      '1',
      'cell:Ada',
      'cell-field:Ada',
      'card-item-field:Ada',
      'Ada',
    ])
  })

  it('vamis 是 Schema 内嵌渲染器主 type，amis 是兼容别名', async () => {
    const primary = resolveRenderer('vamis')
    const alias = resolveRenderer('amis')
    expect(primary?.type).toBe('vamis')
    expect(alias?.type).toBe('amis')
    expect(alias?.component).toBe(primary?.component)

    const { host } = mount({
      type: 'vamis',
      schema: { type: 'tpl', tpl: 'vamis render' },
    })
    await flush()
    expect(host.textContent).toContain('vamis render')
    expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()

    const aliasHost = mount({
      type: 'amis',
      schema: { type: 'tpl', tpl: 'alias render' },
    }).host
    await flush()
    expect(aliasHost.textContent).toContain('alias render')
    expect(aliasHost.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  })

  it('navigation 作为 nav 别名渲染，并支持展开、跳转与单次 click 事件', async () => {
    expect(resolveRenderer('navigation')?.type).toBe('navigation')
    expect(resolveRenderer('navigation')?.component).toBe(resolveRenderer('nav')?.component)

    const notify = vi.fn()
    const jumpTo = vi.fn()
    const { host } = mount(
      {
        type: 'navigation',
        stacked: false,
        links: [
          { label: '首页', to: '/home', active: true },
          { label: '文档', children: [{ label: '组件', to: '/components' }] },
        ],
        onEvent: {
          click: {
            actions: [{ actionType: 'toast', args: { msg: '点击:${event.data.item.label}' } }],
          },
        },
      },
      undefined,
      { notify, jumpTo },
    )

    await flush()
    expect(host.querySelector('.vamis-nav')).toBeTruthy()
    const labels = [...host.querySelectorAll<HTMLButtonElement>('.vamis-nav__link')].map((item) =>
      item.textContent?.trim(),
    )
    expect(labels).toEqual(['首页', '文档'])
    expect(host.querySelector('.vamis-nav__item.is-active')?.textContent?.trim()).toBe('首页')

    host.querySelector<HTMLButtonElement>('.vamis-nav__link')?.click()
    await vi.waitFor(() => {
      expect(jumpTo).toHaveBeenCalledWith('/home', undefined)
      expect(notify).toHaveBeenCalledTimes(1)
      expect(notify.mock.calls[0]?.[1]).toBe('点击:首页')
    })

    const docs = [...host.querySelectorAll<HTMLButtonElement>('.vamis-nav__link')].find(
      (item) => item.textContent?.trim() === '文档',
    )
    docs?.click()
    await vi.waitFor(() => {
      // 横排子菜单与 Amis 一致走 Teleport 浮层，不再把子项扁平行内渲染。
      expect(document.body.querySelector('.vamis-nav__popup .vamis-nav__label')?.textContent?.trim()).toBe(
        '组件',
      )
    })
  })
})
